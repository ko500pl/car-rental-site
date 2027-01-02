// აგენტის გვერდის ნამდვილი ჩანაწერი ნამდვილ წესებზე (Firestore-ის ლოკალური ემულატორი).
// ═══════════════════════════════════════════════════════════════════════
// rules_emulator_test.mjs წესებს ხელით დაწერილი დოკუმენტებით ამოწმებს. ეს სკრიპტი კი
// static/agent.js-ს ტვირთავს და FH_AGENT_API.buildBatch-ის ნამდვილ შედეგს აგზავნის: თუ გვერდსა და
// წესებს ველი ან მნიშვნელობა აცდა, აგენტის ყველა ჯავშანი დავარდებოდა და აქ ჩანს. ველების სიას აქ
// ნუ გადმოწერთ — აზრი სწორედ ის არის, რომ დოკუმენტს გვერდი აწყობს.
//
// გაშვება (production-ს არ ეხება; პროექტი demo-rentup-agents):
//   java -jar <cloud-firestore-emulator.jar> --port=8088 --rules=firestore.rules &
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8088 node scripts/agent_batch_emulator_test.mjs
// ემულატორის გარეშე სკრიპტი ამბობს SKIP-ს და 0-ით გამოდის.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ROOT = new URL('../', import.meta.url);
const HOSTNAME = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(HOSTNAME)) throw new Error('მხოლოდ ლოკალური ემულატორი: ' + HOSTNAME);
const HOST = 'http://' + HOSTNAME, PROJECT = 'demo-rentup-agents';
const DB = `projects/${PROJECT}/databases/(default)`, DOCS = `${HOST}/v1/${DB}/documents`;

/* ── გვერდი ── */
const source = (f) => fs.readFileSync(new URL('static/' + f, ROOT), 'utf8');
const win = {};
const box = vm.createContext({ window: win, console, setTimeout, clearTimeout,
  document: { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} } });
['booking.js', 'admin-common.js', 'agent-math.js', 'agent.js'].forEach((f) => vm.runInContext(source(f), box));
const { buildBatch, SERVER_TIME } = win.FH_AGENT_API;

/* ── ემულატორი ── */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ iss: 'https://securetoken.google.com/' + PROJECT, aud: PROJECT, iat: now, exp: now + 3600,
    auth_time: now, sub: uid, user_id: uid, firebase: { sign_in_provider: 'password', identities: {} } })}.`;
}
function val(v) {
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  if (v && typeof v === 'object') return { mapValue: { fields: fields(v) } };
  throw new Error('უცნობი ტიპი: ' + v);   /* undefined-ს SDK-ც უარყოფს */
}
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
/* batch.set(ref, data): SERVER_TIME ნიშანი → serverTimestamp(). */
function set(path, data) {
  const stamps = Object.keys(data).filter((k) => data[k] === SERVER_TIME), rest = Object.fromEntries(Object.entries(data).filter(([k]) => !stamps.includes(k)));
  return { update: { name: `${DB}/documents/${path}`, fields: fields(rest) }, updateTransforms: stamps.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })) };
}
async function call(who, url, body) {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + who }, body: body && JSON.stringify(body) });
  return { ok: r.ok, status: r.status, body: await r.text() };
}
const commit = (who, writes) => call(who, DOCS + ':commit', { writes });
const get = (who, path) => call(who, `${DOCS}/${path}`);
const sales = (who, uid) => call(who, DOCS + ':runQuery', { structuredQuery: Object.assign({ from: [{ collectionId: 'agentSales' }] },
  uid ? { where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: val(uid) } } } : {}) });
const send = (who, b) => commit(who, [set('bookings/' + b.id, b.booking), set('agentSales/' + b.id, b.sale)]);
/* `Bearer owner` მხოლოდ ემულატორს ესმის: წესების გვერდის ავლით. */
async function seed(path, data) { const r = await commit('owner', [set(path, data)]); if (!r.ok) throw new Error('seed: ' + r.body); }

let failed = 0, n = 0;
function report(label, good, got, body) {
  n += 1; if (!good) failed += 1;
  console.log(`${good ? '  ✓' : '  ✗'} ${String(n).padStart(2)}. ${got} ${label}${good ? '' : '   ← ' + String(body).slice(0, 300).replace(/\s+/g, ' ')}`);
}
async function check(label, allow, p) {
  const r = await p;
  /* უარი მხოლოდ 403-ია: გატეხილი მოთხოვნა (400) წესების უარად არ ჩაითვლება. */
  report(label, allow ? r.ok : r.status === 403, r.ok ? 'ALLOW' : 'DENY ', r.status + ' ' + r.body);
  return r;
}

(async () => {
  try { await fetch(HOST + '/'); } catch (e) { console.log('SKIP: Firestore ემულატორი არ პასუხობს ' + HOST + ' (' + e.message + ')'); return; }
  /* წესები სწორედ ამ რეპოს ფაილიდან, რომ ძველი ემულატორი ძველ წესებზე არ გვპასუხობდეს; ბაზა ცარიელი. */
  const rules = await fetch(`${HOST}/emulator/v1/projects/${PROJECT}:securityRules`, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: fs.readFileSync(new URL('firestore.rules', ROOT), 'utf8') }] } }) });
  if (!rules.ok) throw new Error('წესები ვერ ჩაიტვირთა: ' + await rules.text());
  const wiped = await fetch(`${HOST}/emulator/v1/${DB}/documents`, { method: 'DELETE' });
  if (!wiped.ok) throw new Error('ემულატორის ბაზა ვერ გასუფთავდა: HTTP ' + wiped.status);

  const person = (o) => Object.assign({ name: 'ნინო ბერიძე', place: 'სასტუმრო ივერია', phone: '+995555000111', email: 'nino@example.com', basePct: 10, markupPct: 50, active: true, note: '', updatedBy: 'panel' }, o);
  const AGENTS = {
    agentPlain: person(),
    agentOdd: person({ name: '  ნინო „ნანა“  ბერიძე-Smith, მთ. ', place: '\tHotel "Iveria" & Co. — ბათუმი, 2/3; №5!  ', basePct: 12.5, markupPct: 33.3 }),
    agentOther: person({ name: 'გიორგი', place: 'ჰოსტელი' }),
  };
  for (const uid of Object.keys(AGENTS)) await seed('agents/' + uid, AGENTS[uid]);

  /* მანქანები გვერდის fleetOf-იდან: ერთი ჩაშენებული, ერთი მხოლოდ ცოცხალი. */
  const live = { name: 'x/documents/fleet/kia-sportage', fields: fields({ web: { at: '2026-12-01T00:00:00Z', by: 'panel', name: 'Kia Sportage „GT“', year: 2019, p1: 140, p7: 125, p30: 100, dep: 300 } }) };
  const cars = win.FH_AGENT.fleetOf({ 'toyota-corolla': { name: 'Toyota Corolla', year: '2015', p1: 110, p7: 100, p30: 80, dep: 0 } }, [live]).list;
  const car = (slug) => cars.find((c) => c.slug === slug), built = car('toyota-corolla'), kia = car('kia-sportage');
  assert.ok(built.source === 'built' && kia.source === 'live');
  win.FH_CFG = { cars: Object.fromEntries(cars.map((c) => [c.slug, c.price])), season: { peakMonths: [7, 8], peakPercent: 15 } };

  let made = 0;
  /* daily === undefined — სტანდარტული ფასი, როგორც გვერდი წერს ველში. */
  function batch(uid, c, start, end, daily, profile, way) {
    const q = win.FH_BOOKING.quote(c.slug, start, end);
    const form = { name: 'John O’Neil', phone: '+44 7700 900123', pickup: 'Hotel lobby', note: 'baby seat\nლიფტთან', daily: String(daily === undefined ? win.FH_AGENT_MATH.round2(q.rental / q.days) : daily) };
    if (way) Object.assign(form, { oneWay: '1', dropoff: 'ბათუმი' });
    return buildBatch(Object.assign({}, profile || AGENTS[uid], { uid }), c, form, q, 'ab' + (++made), way);
  }
  const P = token('agentPlain'), ODD = token('agentOdd');

  console.log('— ნამდვილი batch (FH_AGENT_API.buildBatch)');
  const first = batch('agentPlain', built, '2027-05-10', '2027-05-13');
  await check('ჩაშენებული მანქანა, სტანდარტული ფასი', true, send(P, first));
  await check('მხოლოდ ცოცხალი მანქანა', true, send(P, batch('agentPlain', kia, '2027-05-10', '2027-05-20')));
  const raised = batch('agentPlain', kia, '2027-05-10', '2027-05-13', '160.55');
  assert.ok(raised.sale.soldGel > raised.sale.stdGel);
  await check('გაზრდილი ფასი, თეთრებით', true, send(P, raised));
  const odd = batch('agentPlain', built, '2027-06-29', '2027-07-06');
  assert.ok(odd.sale.stdGel % odd.sale.days !== 0 && odd.sale.stdGel === odd.sale.soldGel && odd.sale.stdGel > 700);
  await check(`ივნისი–ივლისი: ${odd.sale.stdGel} ₾ / ${odd.sale.days} დღე უნაშთოდ არ იყოფა`, true, send(P, odd));
  await check('იგივე, გაზრდილი ფასით', true, send(P, batch('agentPlain', built, '2027-06-29', '2027-07-06', '119.99')));
  const day = batch('agentPlain', built, '2027-05-10', '2027-05-10');
  assert.ok(day.sale.days === 1 && day.sale.start === day.sale.end);
  await check('იმავე დღეს დაბრუნება', true, send(P, day));
  /* სხვა ქალაქში დატოვება: თანხა დიალოგის ფუნქციიდან (fleet/_fees); უცნობი თანხა — ველის გარეშე. */
  const fee = win.FH_BOOKING.oneWayFrom({ web: { oneWayGel: 150.5, at: '2026-12-01T00:00:00Z', by: 'panel' } }, null, Date.now());
  const away = batch('agentPlain', built, '2027-05-10', '2027-05-13', undefined, undefined, fee);
  assert.ok(away.booking.oneWay === true && away.booking.oneWayGel === 150.5 && away.booking.paymentDueGel === first.booking.paymentDueGel + 150.5);
  assert.deepEqual({ ...away.sale }, { ...first.sale });
  await check('სხვა ქალაქში დატოვება, თანხით', true, send(P, away));
  const unknown = batch('agentPlain', built, '2027-05-10', '2027-05-13', undefined, undefined, { known: false, gel: 0 });
  assert.ok(unknown.booking.oneWay === true && !('oneWayGel' in unknown.booking));
  await check('სხვა ქალაქში დატოვება, თანხა უცნობია', true, send(P, unknown));
  /* ყველაზე დიდი დოკუმენტი, რომელსაც გვერდი აწყობს: წესის ერთ მოთხოვნაზე 1000 გამოსახულების ზღვარია. */
  const long = (n, c) => (c || 'ა').repeat(n);
  AGENTS.agentMax = person({ name: long(120), place: long(160), basePct: 12.5, markupPct: 33.3 });
  await seed('agents/agentMax', AGENTS.agentMax);
  const maxCar = { slug: long(80, 'a'), name: long(120), price: { p1: 1234.56, p7: 1234.56, p30: 1234.56, dep: 99999.5 }, source: 'live' };
  win.FH_CFG.cars[maxCar.slug] = maxCar.price;
  const phone32 = '+44' + ' '.repeat(18) + '77009001234';
  assert.equal(phone32.length, 32);
  const maxForm = { name: long(120), phone: phone32, pickup: long(160), dropoff: long(160), oneWay: '1', note: long(1500), daily: '2000.55' };
  const maxAgent = (id) => buildBatch({ ...AGENTS.agentMax, uid: 'agentMax' }, maxCar, maxForm, win.FH_BOOKING.quote(maxCar.slug, '2027-07-01', '2028-06-29'), id, { known: true, gel: 99999.99 });
  const big = maxAgent('abMax1'), b = big.booking;
  assert.deepEqual([b.name.length, b.phone.length, b.pickup.length, b.dropoff.length, b.carName.length, b.carSlug.length, b.oneWay, b.oneWayGel], [120, 32, 160, 160, 120, 80, true, 99999.99]);
  assert.equal(big.sale.agentPlace.length, 160);
  assert.ok(b.notes.split('\n')[1].startsWith('სხვა ქალაქში დატოვება: ') && b.notes.length > 1980 && b.notes.length <= 2000, b.notes.length);
  await check(`აგენტის უდიდესი ჯავშანი სხვა ქალაქით: ${Object.keys(b).length} ველი, შენიშვნა ${b.notes.length}`, true, send(token('agentMax'), big));
  const full = maxAgent('abMax2'); full.booking.notes = long(2000);
  await check('იგივე, შენიშვნა წესის ზღვარზე (2000) — გვერდი ამდენს ვერ წერს', true, send(token('agentMax'), full));
  const spaced = batch('agentOdd', kia, '2027-05-10', '2027-05-13', '150');
  assert.equal(spaced.sale.agentName, AGENTS.agentOdd.name); assert.equal(spaced.sale.agentPlace, AGENTS.agentOdd.place);
  await check('პროფილი ზღვრული ჰარეებით, ბრჭყალებით, წილადი პროცენტით — სიტყვასიტყვით', true, send(ODD, spaced));

  console.log('— საჯარო დიალოგის ნამდვილი დოკუმენტი (FH_BOOKING.documentOf / leastOf)');
  const { documentOf, leastOf, quote } = win.FH_BOOKING, V = token('visitor');
  const fd = (o) => ({ get: (k) => (k in o ? o[k] : null) });
  const by = (o) => Object.assign({ uid: 'visitor', created: SERVER_TIME, lang: 'en', pageUrl: 'https://rentup.ge/fleet/' }, o);
  const form = { car_slug: 'toyota-corolla', requested_car: 'Toyota Corolla', start: '2027-05-10', end: '2027-05-13', name: 'Nino', phone: '+44 7700 900123', pickup: '', dropoff: 'Hotel', notes: '', email: '' };
  const q = { ...quote('toyota-corolla', form.start, form.end), priceSource: 'built' };
  const put = (id, doc) => commit(V, [set('bookings/' + id, doc)]);
  const plain = documentOf(fd(form), q, null, by());
  /* რასაც საიტი ამ ცვლილებამდე წერდა — ზუსტად ეს 26 ველი. */
  assert.deepEqual(Object.keys(plain).sort(), ['carName', 'carSlug', 'created', 'currency', 'dailyRateGel', 'days', 'depositGel', 'drivers', 'dropoff', 'email', 'end', 'lang', 'name', 'notes',
    'pageUrl', 'paymentDueGel', 'paymentStatus', 'phone', 'pickup', 'priceSource', 'rentalGel', 'source', 'start', 'status', 'uid', 'withDriver']);
  await check('ჩვეულებრივი ჯავშანი', true, put('web1', plain));
  const city = { city: 'Batumi', known: true, gel: 150.5 };
  const known = documentOf(fd(form), q, city, by());
  assert.deepEqual({ ...known }, { ...plain, dropoff: 'Batumi', oneWay: true, oneWayGel: 150.5, paymentDueGel: plain.paymentDueGel + 150.5, notes: 'სხვა ქალაქში დატოვება: Batumi — +150.50 ₾' });
  await check('სხვა ქალაქი, თანხა ცნობილია', true, put('web2', known));
  const ask = documentOf(fd(form), q, { city: 'Batumi', known: false, gel: 0 }, by());
  assert.deepEqual({ ...ask }, { ...plain, dropoff: 'Batumi', oneWay: true, notes: 'სხვა ქალაქში დატოვება: Batumi — თანხა შესათანხმებელია' });
  await check('სხვა ქალაქი, თანხა უცნობია', true, put('web3', ask));
  const noPrice = documentOf(fd({ ...form, car_slug: 'no-price' }), { ...quote('no-price', form.start, form.end), priceSource: 'none' }, city, by());
  assert.deepEqual([noPrice.priceSource, noPrice.rentalGel, noPrice.paymentDueGel, noPrice.oneWay, noPrice.oneWayGel], ['none', 0, 0, true, 150.5]);
  await check('სხვა ქალაქი, მანქანას ფასი არ აქვს: საფასური ჯამად არ იქცევა', true, put('web9', noPrice));
  const least = leastOf(known);
  assert.deepEqual(Object.keys(least).sort(), ['carSlug', 'created', 'days', 'end', 'lang', 'name', 'paymentStatus', 'phone', 'start', 'status', 'uid']);
  await check('მინიმალური ხელახალი ცდა', true, put('web4', least));
  const fullest = documentOf(fd({ car_slug: maxCar.slug, requested_car: long(130), start: '2027-07-01', end: '2028-06-29', name: long(130), phone: phone32, email: long(150, 'e') + '@aaaaa.com', pickup: long(170), dropoff: long(170), with_driver: '1', notes: long(2100) }),
    { ...quote(maxCar.slug, '2027-07-01', '2028-06-29'), priceSource: 'live' }, { city: long(160), known: true, gel: 99999.99 }, by({ lang: 'ar', pageUrl: 'https://rentup.ge/' + long(500, 'x') }));
  assert.deepEqual(['name', 'phone', 'email', 'pickup', 'dropoff', 'notes', 'carName', 'pageUrl'].map((k) => fullest[k].length), [120, 32, 160, 160, 160, 2000, 120, 400]);
  assert.ok(fullest.days === 364 && fullest.withDriver && fullest.priceSource === 'live' && Object.keys(fullest).length === 28);
  assert.ok(fullest.notes.startsWith('სხვა ქალაქში დატოვება: '));
  await check('დიალოგის უდიდესი დოკუმენტი: 28 ველი, ყველა სიგრძე ზღვარზე', true, put('web5', fullest));
  await check('იგივე + flight (დიალოგს ეს ველი არ აქვს; წესი უშვებს) — ბიუჯეტის მარაგი', true, put('web6', { ...fullest, flight: long(40, 'F') }));
  await check('სხვისი სახელით — არა', false, put('web7', { ...known, uid: 'someone' }));
  await check('oneWayGel oneWay-ს გარეშე — არა', false, put('web8', { ...plain, oneWayGel: 150 }));

  console.log('— ტესტს კბილები აქვს');
  const again = batch('agentPlain', built, '2027-05-10', '2027-05-13');
  await seed('agents/agentPlain', person({ active: false }));
  await check('იგივე batch გამორთული აგენტისგან', false, send(P, again));
  await check('…ჯავშანიც არ დარჩა (batch მთლიანია)', false, get(P, 'bookings/' + again.id));
  await seed('agents/agentPlain', AGENTS.agentPlain);
  for (const k of ['basePct', 'markupPct']) await check('შეცვლილი ' + k, false, send(P, batch('agentPlain', built, '2027-05-10', '2027-05-13', undefined, person({ [k]: AGENTS.agentPlain[k] + 1 }))));
  await check('მოჭრილი ჰარეები სახელში', false, send(ODD, batch('agentOdd', built, '2027-05-10', '2027-05-13', undefined, Object.assign({}, AGENTS.agentOdd, { name: AGENTS.agentOdd.name.trim() }))));
  await check('ისევ ჩართულისგან იგივე batch გადის', true, send(P, again));

  console.log('— რასაც გვერდი კითხულობს');
  const own = await check('საკუთარი პროფილი', true, get(P, 'agents/agentPlain'));
  report('…სრულად მოდის', own.ok && JSON.parse(own.body).fields.name.stringValue === AGENTS.agentPlain.name, 'DATA ', own.body);
  await check('უცხო პროფილი', false, get(P, 'agents/agentOther'));
  const list = await check('agentSales where uid == საკუთარი', true, sales(P, 'agentPlain'));
  const ids = list.ok ? JSON.parse(list.body).filter((r) => r.document).map((r) => r.document.name.split('/').pop()) : [];
  report('…მხოლოდ საკუთარი 9 გაყიდვა', ids.length === 9 && ids.includes(first.id) && !ids.includes(spaced.id), 'DATA ', ids);
  await check('agentSales ფილტრის გარეშე', false, sales(P, ''));
  const booking = await check('საკუთარი ჯავშანი', true, get(P, 'bookings/' + first.id));
  report('…სტუმრის სახელით', booking.ok && JSON.parse(booking.body).fields.name.stringValue === first.booking.name, 'DATA ', booking.body);
  /* აგენტი, რომელსაც დოკუმენტი არ აქვს: წაკითხვა ნებადართულია და „არ არსებობს"-ს აბრუნებს. */
  const none = await get(token('nobody'), 'agents/nobody');
  report('არარსებული საკუთარი პროფილი: 404 და არა უარი', none.status === 404, none.status + '  ', none.body);

  console.log(failed ? `\n${failed} / ${n} ჩავარდა` : `\nყველა ${n} გავიდა`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error('HARNESS ERROR', e); process.exitCode = 2; });
