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
  function batch(uid, c, start, end, daily, profile) {
    const q = win.FH_BOOKING.quote(c.slug, start, end);
    const form = { name: 'John O’Neil', phone: '+44 7700 900123', pickup: 'Hotel lobby', note: 'baby seat\nლიფტთან', daily: String(daily === undefined ? win.FH_AGENT_MATH.round2(q.rental / q.days) : daily) };
    return buildBatch(Object.assign({}, profile || AGENTS[uid], { uid }), c, form, q, 'ab' + (++made));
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
  const spaced = batch('agentOdd', kia, '2027-05-10', '2027-05-13', '150');
  assert.equal(spaced.sale.agentName, AGENTS.agentOdd.name); assert.equal(spaced.sale.agentPlace, AGENTS.agentOdd.place);
  await check('პროფილი ზღვრული ჰარეებით, ბრჭყალებით, წილადი პროცენტით — სიტყვასიტყვით', true, send(ODD, spaced));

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
  report('…მხოლოდ საკუთარი 7 გაყიდვა', ids.length === 7 && ids.includes(first.id) && !ids.includes(spaced.id), 'DATA ', ids);
  await check('agentSales ფილტრის გარეშე', false, sales(P, ''));
  const booking = await check('საკუთარი ჯავშანი', true, get(P, 'bookings/' + first.id));
  report('…სტუმრის სახელით', booking.ok && JSON.parse(booking.body).fields.name.stringValue === first.booking.name, 'DATA ', booking.body);
  /* აგენტი, რომელსაც დოკუმენტი არ აქვს: წაკითხვა ნებადართულია და „არ არსებობს"-ს აბრუნებს. */
  const none = await get(token('nobody'), 'agents/nobody');
  report('არარსებული საკუთარი პროფილი: 404 და არა უარი', none.status === 404, none.status + '  ', none.body);

  console.log(failed ? `\n${failed} / ${n} ჩავარდა` : `\nყველა ${n} გავიდა`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error('HARNESS ERROR', e); process.exitCode = 2; });
