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
function del(tok, path) { return commit(tok, [{ delete: `${DB}/documents/${path}` }]); }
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

  console.log(failed ? `\n${failed} / ${n} ჩავარდა` : `\nყველა ${n} გავიდა`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(2); });
