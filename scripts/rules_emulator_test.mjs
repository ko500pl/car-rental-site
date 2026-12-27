// firestore.rules — ქცევის ტესტი Firestore-ის ლოკალურ ემულატორზე.
// ═══════════════════════════════════════════════════════════════════════
// რატომ არსებობს: 2026-10-18 → 12-26 საიტიდან ყველა ჯავშანი ვარდებოდა, რადგან
// საიტი ახალ ველს წერდა, გამოქვეყნებული წესები კი ძველი იყო. რეპოს ტესტები
// მხოლოდ ტექსტს ამოწმებდა. ეს სკრიპტი ნამდვილ წესების ძრავას ეკითხება:
// „რასაც booking.js წერს, გადის?" და „რაც არ უნდა გავიდეს, იჭრება?".
//
// გაშვება (არაფერი ეხება production-ს; პროექტი demo-rentup):
//   java -jar <cloud-firestore-emulator.jar> --port=8085 --rules=firestore.rules &
//   node scripts/rules_emulator_test.mjs
// ემულატორის გარეშე სკრიპტი ამბობს SKIP-ს და 0-ით გამოდის.
const HOST = process.env.FIRESTORE_EMULATOR_HOST ? `http://${process.env.FIRESTORE_EMULATOR_HOST}` : 'http://127.0.0.1:8085';
const PROJECT = 'demo-rentup';
const DB = `projects/${PROJECT}/databases/(default)`;
const DOCS = `${HOST}/v1/${DB}/documents`;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid, extra = {}, provider = 'anonymous') {
  const now = Math.floor(Date.now() / 1000);
  const payload = Object.assign({
    iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, iat: now, exp: now + 3600,
    auth_time: now, sub: uid, user_id: uid, firebase: { sign_in_provider: provider, identities: {} },
  }, extra);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64(payload)}.`;
}
function val(v) {
  if (v === null) return { nullValue: null };
  if (v && v.__ts) return { timestampValue: v.__ts };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  if (typeof v === 'object') return { mapValue: { fields: fields(v) } };
  throw new Error('type');
}
function fields(o) { const f = {}; for (const k of Object.keys(o)) f[k] = val(o[k]); return f; }
const hdr = (tok) => Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: `Bearer ${tok}` } : {});
async function commit(tok, writes) {
  const r = await fetch(`${DOCS}:commit`, { method: 'POST', headers: hdr(tok), body: JSON.stringify({ writes }) });
  return { ok: r.ok, status: r.status, body: (await r.text()).slice(0, 200).replace(/\s+/g, ' ') };
}
function create(tok, path, data, serverTs = []) {
  const w = { update: { name: `${DB}/documents/${path}`, fields: fields(data) }, currentDocument: { exists: false } };
  if (serverTs.length) w.updateTransforms = serverTs.map((f) => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' }));
  return commit(tok, [w]);
}
function update(tok, path, data, mask) {
  return commit(tok, [{ update: { name: `${DB}/documents/${path}`, fields: fields(data) },
    updateMask: { fieldPaths: mask || Object.keys(data) }, currentDocument: { exists: true } }]);
}
/* setDoc(merge) როგორც ტელეფონი და პანელი წერს: არსებობის პირობის გარეშე. */
function upsert(tok, path, data) {
  return commit(tok, [{ update: { name: `${DB}/documents/${path}`, fields: fields(data) }, updateMask: { fieldPaths: Object.keys(data) } }]);
}
/* setDoc(…, {merge:true}) serverTimestamp()-ით — როგორც საიტი წერს userPlaces, users და conversations-ს. */
function merge(tok, path, data, serverTs = []) {
  return commit(tok, [{ update: { name: `${DB}/documents/${path}`, fields: fields(data) }, updateMask: { fieldPaths: Object.keys(data) },
    updateTransforms: serverTs.map((f) => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' })) }]);
}
function del(tok, path) { return commit(tok, [{ delete: `${DB}/documents/${path}` }]); }
async function read(tok, path) {
  const r = await fetch(`${DOCS}/${path}`, { headers: hdr(tok) });
  return { ok: r.ok, status: r.status, body: (await r.text()).slice(0, 120).replace(/\s+/g, ' ') };
}
/* `Bearer owner` მხოლოდ ემულატორს ესმის: წესების გვერდის ავლით ჩაწერა. */
async function seed(path, data) {
  const r = await upsert('owner', path, data);
  if (!r.ok) throw new Error('seed: ' + r.body);
}
async function list(tok, col) {
  const r = await fetch(`${DOCS}/${col}?pageSize=5`, { headers: hdr(tok) });
  return { ok: r.ok, status: r.status, body: (await r.text()).slice(0, 120).replace(/\s+/g, ' ') };
}

const PHONE = 'SZHCDCDUxXRLWrr5AxL0EeqiEbh2';      // app@rentup.ge
const OWNER = 'C6F3Z6rHjLhPP8WrOwk4pVMko6D3';      // მფლობელის Google ანგარიში
const A = 'anonCustomer0001', O = 'otherUser000001';
const tA = token(A), tO = token(O);
const tPhone = token(PHONE, {}, 'password'), tOwner = token(OWNER, {}, 'google.com');
const tPlaceholder = token('CHEMI-UID-AQ-CHASVI', {}, 'password');

/* ზუსტად ის, რასაც static/booking.js → sendToCloud წერს. */
function booking(uid, over = {}) {
  return Object.assign({
    uid, carSlug: 'toyota-prius', carName: 'Toyota Prius', start: '2027-01-25', end: '2027-01-28', days: 3, drivers: 1,
    dailyRateGel: 75, rentalGel: 225, depositGel: 300, paymentDueGel: 525, priceSource: 'built', currency: 'GEL',
    status: 'pending', paymentStatus: 'required', name: 'Test Customer', phone: '+995500000000', email: '',
    pickup: '', dropoff: '', withDriver: false, notes: '', lang: 'ka', source: 'site', pageUrl: 'https://rentup.ge/ka/',
  }, over);
}
function without(o, ...keys) { const c = Object.assign({}, o); keys.forEach((k) => delete c[k]); return c; }

let failed = 0, n = 0;
async function check(label, expectAllow, p) {
  const r = await p; n += 1;
  const good = r.ok === expectAllow;
  if (!good) failed += 1;
  console.log(`${good ? '  ✓' : '  ✗'} ${String(n).padStart(2)}. ${r.ok ? 'ALLOW' : 'DENY '} ${label}${good ? '' : '   ← მოსალოდნელი იყო ' + (expectAllow ? 'ALLOW' : 'DENY') + ' ' + r.body}`);
  return r;
}

(async () => {
  try { await fetch(HOST + '/'); } catch (e) { console.log('SKIP: Firestore ემულატორი არ პასუხობს ' + HOST + ' (' + e.message + ')'); process.exit(0); }

  /* ჩანაწერების სახელები მუდმივია და create „არ არსებობს"-ს ითხოვს: წინა გაშვების
     ნარჩენი ALREADY_EXISTS-ს იძლეოდა და წესების შეცდომას ჰგავდა. ვასუფთავებთ.
     ეს მისამართი მხოლოდ ემულატორს აქვს და მხოლოდ demo-rentup-ს ეხება. */
  const wiped = await fetch(`${HOST}/emulator/v1/${DB}/documents`, { method: 'DELETE' });
  if (!wiped.ok) throw new Error('ემულატორის ბაზა ვერ გასუფთავდა: HTTP ' + wiped.status);

  console.log('— ჯავშანი: რასაც საიტი წერს, უნდა გადიოდეს');
  await check('ზუსტად booking.js-ის ჩანაწერი (created = სერვერის დრო)', true, create(tA, 'bookings/b1', booking(A), ['created']));
  await check('იგივე priceSource-ის გარეშე (ძველი, ქეშირებული გვერდი)', true, create(tA, 'bookings/b2', without(booking(A), 'priceSource'), ['created']));
  for (const l of ['en', 'ru', 'fa', 'he', 'ar']) await check('ენა ' + l, true, create(tA, 'bookings/b_' + l, booking(A, { lang: l }), ['created']));
  await check("ფასის გარეშე მოთხოვნა (carSlug 'any', priceSource 'none', 0 ₾)", true, create(tA, 'bookings/b3', booking(A, { carSlug: 'any', carName: '', dailyRateGel: 0, rentalGel: 0, depositGel: 0, paymentDueGel: 0, priceSource: 'none' }), ['created']));
  await check("ცოცხალი ფასი (priceSource 'live', ათწილადი 99.5)", true, create(tA, 'bookings/b4', booking(A, { priceSource: 'live', dailyRateGel: 99.5, rentalGel: 298.5, paymentDueGel: 598.5 }), ['created']));
  await check('არალათინური სახელი, გრძელი შენიშვნა, მძღოლით', true, create(tA, 'bookings/b5', booking(A, { name: 'محمد العلي', notes: 'შ'.repeat(1900), withDriver: true, pickup: 'נמל התעופה', dropoff: 'ქუთაისი' }), ['created']));

  /* მინიმალური ჩანაწერი: booking.js მას ერთხელ, იმავე id-ით გზავნის, თუ წესებმა სრული უარყო. */
  const least = (uid) => ({ uid, carSlug: 'toyota-prius', start: '2027-01-25', end: '2027-01-28', days: 3, name: 'Test Customer', phone: '+995500000000', status: 'pending', paymentStatus: 'required' });
  await check('მინიმალური ჩანაწერი (მხოლოდ სავალდებულო ველები + created)', true, create(tA, 'bookings/m1', least(A), ['created']));
  for (const l of ['ka', 'en', 'ru', 'fa', 'he', 'ar']) await check('მინიმალური, ენით (' + l + ') — როგორც booking.js წერს', true, create(tA, 'bookings/ml_' + l, Object.assign(least(A), { lang: l }), ['created']));
  await check('მინიმალური, უცნობი ენით', false, create(tA, 'bookings/ml_x', Object.assign(least(A), { lang: 'xx' }), ['created']));
  await check('მინიმალური, ერთი და იგივე დღე (days 1)', true, create(tA, 'bookings/m2', Object.assign(least(A), { end: '2027-01-25', days: 1 }), ['created']));
  await check('მინიმალური, სხვისი uid', false, create(tA, 'bookings/m3', least(O), ['created']));
  await check('მინიმალური, შესვლის გარეშე', false, create(null, 'bookings/m4', least(A), ['created']));
  await check('მინიმალური, არსებულ id-ზე ხელახლა (მეორე ჯავშანი არ ჩნდება)', false, commit(tA, [{ update: { name: `${DB}/documents/bookings/m1`, fields: fields(least(A)) }, updateTransforms: [{ fieldPath: 'created', setToServerValue: 'REQUEST_TIME' }] }]));
  await check('იგივე ჩაწერა ახალ id-ზე გადის (ანუ ზემოთ მხოლოდ განახლების წესი კრძალავს)', true, commit(tA, [{ update: { name: `${DB}/documents/bookings/m5`, fields: fields(least(A)) }, updateTransforms: [{ fieldPath: 'created', setToServerValue: 'REQUEST_TIME' }] }]));

  console.log('— ჯავშანი: რაც არ უნდა გავიდეს');
  await check('შესვლის გარეშე', false, create(null, 'bookings/x1', booking(A), ['created']));
  await check('სხვისი uid', false, create(tA, 'bookings/x2', booking(O), ['created']));
  await check('created მომავლის თარიღით (2099)', false, create(tA, 'bookings/x3', booking(A, { created: { __ts: '2099-01-01T00:00:00Z' } })));
  await check('created-ის გარეშე', false, create(tA, 'bookings/x4', booking(A)));
  await check('created 300 KB ტექსტი', false, create(tA, 'bookings/x5', booking(A, { created: 'x'.repeat(300000) })));
  await check('start თარიღი არ არის', false, create(tA, 'bookings/x6', booking(A, { start: '<img src=x' }), ['created']));
  await check('end start-ზე ადრე', false, create(tA, 'bookings/x7', booking(A, { start: '2027-03-10', end: '2027-03-01' }), ['created']));
  await check("ვალუტა 'USD'", false, create(tA, 'bookings/x8', booking(A, { currency: 'USD' }), ['created']));
  await check('ენა 300 KB ტექსტი', false, create(tA, 'bookings/x9', booking(A, { lang: 'x'.repeat(300000) }), ['created']));
  await check("source 'bot'", false, create(tA, 'bookings/x10', booking(A, { source: 'bot' }), ['created']));
  await check("status 'confirmed' შექმნისას", false, create(tA, 'bookings/x11', booking(A, { status: 'confirmed' }), ['created']));
  await check("paymentStatus 'paid' შექმნისას", false, create(tA, 'bookings/x12', booking(A, { paymentStatus: 'paid' }), ['created']));
  await check("priceSource 'hacked'", false, create(tA, 'bookings/x13', booking(A, { priceSource: 'hacked' }), ['created']));
  await check('უცნობი დამატებითი ველი', false, create(tA, 'bookings/x14', booking(A, { isAdmin: true }), ['created']));
  await check('366 დღე', false, create(tA, 'bookings/x15', booking(A, { days: 366 }), ['created']));
  await check('1-ასოიანი სახელი', false, create(tA, 'bookings/x16', booking(A, { name: 'a' }), ['created']));

  console.log('— ჯავშანი: ვინ კითხულობს და ვინ ცვლის');
  await check('ტელეფონის ანგარიში კითხულობს სიას', true, list(tPhone, 'bookings'));
  await check('მფლობელის Google ანგარიში კითხულობს სიას', true, list(tOwner, 'bookings'));
  await check('უცხო მომხმარებელი სიას ვერ კითხულობს', false, list(tO, 'bookings'));
  await check('შესვლის გარეშე სიას ვერ კითხულობს', false, list(null, 'bookings'));
  await check('ძველი ჩანაცვლების ნიშანი (CHEMI-UID-AQ-CHASVI) ადმინი აღარ არის', false, list(tPlaceholder, 'bookings'));
  await check('ტელეფონი ადასტურებს (status, assignedPlate)', true, update(tPhone, 'bookings/b1', { status: 'confirmed', assignedPlate: 'AA-001-AA' }));
  await check('მფლობელი ცვლის სტატუსს', true, update(tOwner, 'bookings/b2', { status: 'cancelled' }));
  await check('კლიენტი ფასს ვერ ცვლის', false, update(tA, 'bookings/b3', { rentalGel: 1 }));
  await check('კლიენტი საკუთარ მოლოდინში მყოფ მოთხოვნას აუქმებს', true, update(tA, 'bookings/b3', { status: 'cancelled' }));
  await check('კლიენტი სხვის ჯავშანს ვერ ცვლის', false, update(tO, 'bookings/b4', { status: 'cancelled' }));
  await check('მფლობელი შლის სპამს', true, del(tOwner, 'bookings/b_en'));
  await check('უცხო მომხმარებელი ვერ შლის', false, del(tO, 'bookings/b_ru'));

  console.log('— ავტოპარკი და კალენდარი');
  await check('ყველა კითხულობს fleet-ს', true, list(null, 'fleet'));
  await check('ტელეფონი აქვეყნებს fleet/x', true, upsert(tPhone, 'fleet/toyota-prius', { p1: 75, updatedAt: { __ts: new Date().toISOString() } }));
  await check('მფლობელი (პანელი) წერს fleet/x', true, upsert(tOwner, 'fleet/toyota-prius', { p1: 80 }));
  await check('მფლობელი წერს fleet/_settings', true, upsert(tOwner, 'fleet/_settings', { phoneLive: false }));
  await check('მფლობელი შლის fleet/x', true, del(tOwner, 'fleet/toyota-prius'));
  await check('უცხო მომხმარებელი ფასს ვერ ცვლის', false, upsert(tA, 'fleet/toyota-prius', { p1: 1 }));
  await check('უცხო მომხმარებელი _settings-ს ვერ ცვლის', false, upsert(tA, 'fleet/_settings', { phoneLive: true }));
  await check('შესვლის გარეშე availability-ს ვერ წერს', false, upsert(null, 'availability/toyota-prius', { units: 9 }));

  console.log('— ჯგუფები და შეფასებები');
  await check('ჯგუფის შექმნა (memberIds სია)', true, create(tA, 'groups/g1', { uid: A, name: 'n', memberIds: [A] }));
  await check('memberIds ობიექტად (XSS ვექტორი)', false, update(tA, 'groups/g1', { memberIds: { length: '<img src=x onerror=alert(1)>' } }));
  await check('პატრონი სახელს ცვლის', true, update(tA, 'groups/g1', { name: 'renamed' }));
  await check('სხვა წევრიანდება', true, update(tO, 'groups/g1', { memberIds: [A, O] }));
  await check('ადმინი შლის ჯგუფს', true, del(tOwner, 'groups/g1'));
  await check('შეფასების შექმნა', true, create(tA, 'reviews/r1', { uid: A, rating: 5, text: 'ok' }));
  await check('ადმინი შლის შეფასებას', true, del(tOwner, 'reviews/r1'));

  /* ── ზომები და ფორმა (2026-12-27, აუდიტის S15) ──────────────────────────
     თითო ზღვარზე: ALLOW — უდიდესი რეალისტური ჩანაწერი, რასაც საიტი წერს;
     DENY — ის, რაც მანამდე გადიოდა. */
  const big = 'x'.repeat(300000);
  const now = { __ts: new Date().toISOString() };
  const slug = (i) => ('place-' + i + '-').padEnd(40, 'a');            // უგრძესი slug დღეს 40 სიმბოლოა

  console.log('— გაზიარებული მარშრუტი (sharedTrips): static/auth.js → shareTrip');
  const stops200 = Array.from({ length: 200 }, (_, i) => ({ s: slug(i), n: 'ადგილი ' + 'ა'.repeat(58) }));
  const longUrl = 'https://rentup.ge/ka/trip/#trip=' + encodeURIComponent(stops200.map((x) => x.s).join(',') + ';o=' + 'თ'.repeat(120) + ';la=41.7151;lo=44.8271;s=2027-01-25;d=30;h=8;p=4');
  const shared = (over = {}) => Object.assign({ uid: A, tripId: 'AbCdEfGhIjKlMnOpQrSt', title: 'თბილისი · 3 დღე', date: '2027-01-25', days: 3,
    stops: [{ n: 'მცხეთა' }, { n: 'ყაზბეგი' }], km: 0, url: 'https://rentup.ge/ka/trip/#trip=mtskheta%2Ckazbegi', created: now }, over);
  const share = (id, over) => { const d = shared(over); if (over && 'created' in over) return create(tA, 'sharedTrips/' + id, d); return create(tA, 'sharedTrips/' + id, without(d, 'created'), ['created']); };
  await check('ჩვეულებრივი გაზიარება (workspace.js-ის მარშრუტი)', true, share('s1'));
  await check('უდიდესი: 200 გაჩერება, 120-ასოიანი სათაური, ' + longUrl.length + '-სიმბოლოიანი ბმული', true, share('s2', { title: 'მ'.repeat(120), stops: stops200, url: longUrl, km: 2140, days: 30 }));
  await check('ცარიელი ველები (სათაურის, თარიღის და ბმულის გარეშე მარშრუტი)', true, share('s3', { title: '', date: '', stops: [], url: '', days: 1 }));
  await check('km ათწილადი (ძველი ჩანაწერიდან)', true, share('s4', { km: 312.4 }));
  await check('არაბული სათაური', true, share('s5', { title: 'رحلة '.repeat(24) }));
  await check('სათაური 300 KB', false, share('sx1', { title: big }));
  await check('თარიღის ველში 300 KB', false, share('sx2', { date: big }));
  await check('ბმულში 300 KB', false, share('sx3', { url: big }));
  await check('tripId 300 KB', false, share('sx4', { tripId: big }));
  await check('501 გაჩერება', false, share('sx5', { stops: Array.from({ length: 501 }, () => ({ n: 'x' })) }));
  await check('stops სია არ არის', false, share('sx6', { stops: { length: big } }));
  await check('უცნობი ველი 300 KB', false, share('sx7', { payload: big }));
  await check('created ტექსტად', false, share('sx8', { created: big }));
  await check('days ტექსტად', false, share('sx9', { days: big }));
  await check('km ტექსტად', false, share('sx9b', { km: big }));
  await check('სხვისი uid', false, share('sx10', { uid: O }));
  await check('შემდეგ გაბერვა (update): სათაური 300 KB', false, update(tA, 'sharedTrips/s1', { title: big }));
  await check('პატრონი სათაურს ცვლის', true, update(tA, 'sharedTrips/s1', { title: 'ახალი სახელი' }));
  await check('ბმულით ყველა კითხულობს', true, list(null, 'sharedTrips'));
  await check('პატრონი შლის', true, del(tA, 'sharedTrips/s3'));

  console.log('— ნანახი ადგილები (userPlaces): static/explorer.js → persistVisited');
  const seen = (count) => ({ uid: A, slugs: Array.from({ length: count }, (_, i) => slug(i)), visits: Array.from({ length: count }, (_, i) => ({ slug: slug(i), visitedAt: '2027-01-25' })) });
  await check('პირველი მონიშვნა (დოკუმენტი ჯერ არ არის)', true, merge(tA, 'userPlaces/' + A, seen(1), ['updatedAt']));
  await check('ყველა ადგილი ერთად: 1000 (საიტზე დღეს ~500-ია)', true, merge(tA, 'userPlaces/' + A, seen(1000), ['updatedAt']));
  await check('ყველაფრის მოხსნა (ცარიელი სიები)', true, merge(tA, 'userPlaces/' + A, seen(0), ['updatedAt']));
  await check('2026-08-14-ის ვერსია: visits ველის გარეშე, სხვა მომხმარებელი', true, merge(tO, 'userPlaces/' + O, { uid: O, slugs: ['mtskheta'] }, ['updatedAt']));
  await check('პატრონი კითხულობს', true, read(tA, 'userPlaces/' + A));
  await check('3001 ადგილი', false, merge(tA, 'userPlaces/' + A, { uid: A, slugs: Array.from({ length: 3001 }, () => 'a'), visits: [] }, ['updatedAt']));
  await check('3001 ვიზიტი', false, merge(tA, 'userPlaces/' + A, { uid: A, slugs: [], visits: Array.from({ length: 3001 }, () => ({ slug: 'a' })) }, ['updatedAt']));
  await check('სია ტექსტით ჩანაცვლებული (300 KB)', false, merge(tA, 'userPlaces/' + A, { uid: A, slugs: big, visits: [] }, ['updatedAt']));
  await check('slugs სია არ არის', false, merge(tA, 'userPlaces/' + A, { uid: A, slugs: 'abc', visits: [] }, ['updatedAt']));
  await check('visits სია არ არის', false, merge(tA, 'userPlaces/' + A, { uid: A, slugs: [], visits: { a: big } }, ['updatedAt']));
  await check('უცნობი ველი 300 KB', false, merge(tA, 'userPlaces/' + A, Object.assign(seen(1), { payload: big }), ['updatedAt']));
  await check('updatedAt ტექსტად 300 KB', false, merge(tA, 'userPlaces/' + A, Object.assign(seen(1), { updatedAt: big })));
  await check('მეორე დოკუმენტი იმავე ანგარიშიდან (საცავად გამოყენება)', false, merge(tA, 'userPlaces/junk-0001', seen(1), ['updatedAt']));

  console.log('— პროფილი (users): static/auth.js → saveProfile');
  await check('ჩვეულებრივი პროფილი', true, merge(tA, 'users/' + A, { name: 'ნინო ბერიძე', phone: '+995500000000', email: 'nino@example.com' }, ['updated']));
  await check('ანონიმური სტუმარი: ცარიელი ელფოსტა', true, merge(tO, 'users/' + O, { name: 'محمد العلي', phone: '+966500000000', email: '' }, ['updated']));
  await check('უგრძესი ნამდვილი ელფოსტა (254 სიმბოლო)', true, merge(tA, 'users/' + A, { name: 'მ'.repeat(120), phone: '1'.repeat(32), email: 'a'.repeat(64) + '@' + 'b'.repeat(185) + '.com' }, ['updated']));
  await check('მხოლოდ სახელი (scripts/check_live_booking_rules.py-ის სინჯი)', true, update(tA, 'users/' + A, { name: 'probe' }));
  await check('ელფოსტის ველში 300 KB', false, merge(tA, 'users/' + A, { name: 'a', phone: '1', email: big }, ['updated']));
  await check('ელფოსტა ტექსტი არ არის', false, merge(tA, 'users/' + A, { name: 'a', phone: '1', email: { a: big } }, ['updated']));
  await check('updated ტექსტად 300 KB', false, merge(tA, 'users/' + A, { name: 'a', phone: '1', email: '', updated: big }));
  await check('სხვისი პროფილი', false, merge(tO, 'users/' + A, { name: 'a', phone: '1', email: '' }, ['updated']));

  console.log('— მიმოწერა (conversations): static/community.js → bindMessages');
  const ids = [A, O].sort(), cid = ids.join('_'), Z = 'thirdUser0000001', tZ = token(Z);
  const conv = (uid, over = {}) => Object.assign({ uid, memberIds: ids, kind: 'private', lastMessage: 'გამარჯობა!' }, over);
  await check('პირველი წერილი ხსნის მიმოწერას', true, merge(tA, 'conversations/' + cid, conv(A), ['updatedAt']));
  await check('წერილი თავად', true, create(tA, 'conversations/' + cid + '/messages/m1', { uid: A, text: 'გამარჯობა!' }, ['created']));
  await check('მეორე მხარე იმავე მიმოწერაში პასუხობს', true, merge(tO, 'conversations/' + cid, conv(O, { lastMessage: 'مرحبا' }), ['updatedAt']));
  await check('უგრძესი წერილი: 2000 ქართული ასო', true, merge(tA, 'conversations/' + cid, conv(A, { lastMessage: 'შ'.repeat(2000) }), ['updatedAt']));
  await check('უგრძესი წერილი ახალ მიმოწერას ხსნის', true, merge(tZ, 'conversations/' + [A, Z].sort().join('_'), { uid: Z, memberIds: [A, Z].sort(), kind: 'private', lastMessage: 'ش'.repeat(2000) }, ['updatedAt']));
  await check('2026-08-14-ის ვერსია (updated, lastMessage-ის გარეშე)', true, merge(tZ, 'conversations/' + [O, Z].sort().join('_'), { uid: Z, memberIds: [O, Z].sort() }, ['updated']));
  /* ზემოთ Z-მა ძველი ფორმით გახსნა (uid, memberIds, updated); ახლა მეორე წევრი დღევანდელი community.js-ით წერს. */
  await check('ძველ (აგვისტოს) მიმოწერაში მეორე წევრი დღევანდელი ფორმით წერს', true, merge(tO, 'conversations/' + [O, Z].sort().join('_'), { uid: O, memberIds: [O, Z].sort(), kind: 'private', lastMessage: 'პასუხი' }, ['updatedAt']));
  await check('…და პირველიც პასუხობს', true, merge(tZ, 'conversations/' + [O, Z].sort().join('_'), { uid: Z, memberIds: [O, Z].sort(), kind: 'private', lastMessage: 'გმადლობთ' }, ['updatedAt']));
  await check('სხვის მიმოწერას უცხო ვერ ხსნის', false, merge(tZ, 'conversations/cx0', conv(Z), ['updatedAt']));
  await check('სხვისი სახელით გახსნა (uid სხვისია)', false, merge(tA, 'conversations/cx1', conv(O), ['updatedAt']));
  await check('lastMessage 300 KB', false, merge(tA, 'conversations/cx2', conv(A, { lastMessage: big }), ['updatedAt']));
  await check('title 300 KB', false, merge(tA, 'conversations/cx3', conv(A, { title: big }), ['updatedAt']));
  await check('title 201 სიმბოლო', false, merge(tA, 'conversations/cx4', conv(A, { title: 'x'.repeat(201) }), ['updatedAt']));
  for (const f of ['groupName', 'otherName', 'preview', 'kind']) await check(f + ' 300 KB', false, merge(tA, 'conversations/cx5' + f, conv(A, { [f]: big }), ['updatedAt']));
  await check('updatedAt ტექსტად 300 KB', false, merge(tA, 'conversations/cx5u', conv(A, { updatedAt: big })));
  await check('updated ტექსტად 300 KB', false, merge(tA, 'conversations/cx5v', conv(A, { updated: big })));
  await check('memberIds-ში 300 KB ტექსტი', false, merge(tA, 'conversations/cx5m', conv(A, { memberIds: [A, big] }), ['updatedAt']));
  await check('memberIds-ში 300 KB ტექსტი პირველ ადგილას', false, merge(tA, 'conversations/cx5n', conv(A, { memberIds: [big, A] }), ['updatedAt']));
  await check('memberIds-ში ობიექტი პირველ ადგილას', false, merge(tA, 'conversations/cx5o', conv(A, { memberIds: [{ a: big }, A] }), ['updatedAt']));
  await check('memberIds-ში ობიექტი მეორე ადგილას', false, merge(tA, 'conversations/cx5p', conv(A, { memberIds: [A, { a: big }] }), ['updatedAt']));
  await check('memberIds ობიექტად', false, merge(tA, 'conversations/cx6', conv(A, { memberIds: { [A]: 1, [O]: big } }), ['updatedAt']));
  await check('უცნობი ველი 300 KB', false, merge(tA, 'conversations/cx7', conv(A, { payload: big }), ['updatedAt']));
  await check('არსებულში title 300 KB (ზარის სიაში ჩანს)', false, merge(tA, 'conversations/' + cid, conv(A, { title: big }), ['updatedAt']));
  await check('არსებულში lastMessage 300 KB', false, merge(tA, 'conversations/' + cid, conv(A, { lastMessage: big }), ['updatedAt']));
  await check('არსებულში უცნობი ველი', false, merge(tA, 'conversations/' + cid, conv(A, { payload: big }), ['updatedAt']));
  await check('არსებულში სხვისი uid', false, merge(tA, 'conversations/' + cid, conv(Z), ['updatedAt']));
  /* ახალ წესებამდე ჩაწერილი უცნაური დოკუმენტი: ადმინის გზით ვდებთ, წესების გვერდის ავლით. */
  await seed('conversations/legacy1', conv(O, { title: big, extra: 'old' }));
  await check('ძველ დოკუმენტში, სადაც უკვე გრძელი title წერია, პასუხი მაინც გადის', true, merge(tA, 'conversations/legacy1', conv(A), ['updatedAt']));

  console.log('— კომპანიები (companies): არც საიტი წერს, არც ტელეფონი');
  const company = { name: 'Alfa Rent', phone: '+995500000001', active: true };
  await check('ნებისმიერი ანგარიში კომპანიას ვერ ქმნის', false, merge(tA, 'companies/' + A, company, ['updatedAt']));
  await check('მფლობელი პარტნიორს ამატებს', true, upsert(tOwner, 'partners/' + O, { name: 'Alfa Rent' }));
  await check('დამატებული პარტნიორი საკუთარ კომპანიას წერს', true, merge(tO, 'companies/' + O, company, ['updatedAt']));
  await check('…და ასწორებს', true, merge(tO, 'companies/' + O, Object.assign({}, company, { name: 'Alfa Rent 2' }), ['updatedAt']));
  await check('პარტნიორი სხვის კომპანიას ვერ წერს', false, merge(tO, 'companies/' + A, company, ['updatedAt']));
  await check('ტელეფონის ანგარიში საკუთარს წერს', true, merge(tPhone, 'companies/' + PHONE, company, ['updatedAt']));

  console.log('— რაც ამ ცვლილებას არ ეხება, ისევ მუშაობს');
  await check('მარშრუტის შენახვა 200 გაჩერებით', true, create(tA, 'trips/t1', { uid: A, ownerName: '', status: 'planned', visibility: 'private', purpose: 'general', title: 'მ'.repeat(120), date: '2027-01-25', days: 30, stops: stops200, url: longUrl }, ['created']));
  await check('მარშრუტის გასაჯაროება', true, update(tA, 'trips/t1', { visibility: 'public' }));
  await check('მოგონებების 80 ფოტო', true, merge(tA, 'tripMemories/' + A + '_t1', { uid: A, tripId: 't1', photoUrls: Array.from({ length: 80 }, () => 'https://firebasestorage.googleapis.com/' + 'x'.repeat(250)) }, ['updated']));
  await check('შეფასება ფოტოთი (community.js)', true, create(tA, 'reviews/r2', { uid: A, authorName: '', subject: 'ყაზბეგი', rating: 5, text: 'შ'.repeat(3000), photoUrl: 'https://firebasestorage.googleapis.com/x' }, ['created']));

  console.log(failed ? `\n${failed} / ${n} ჩავარდა` : `\nყველა ${n} გავიდა`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(2); });
