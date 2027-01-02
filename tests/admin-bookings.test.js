/* admin-common.js + admin-bookings.js — სუფთა ლოგიკის შემოწმება ბრაუზერისა და
   Firebase-ის გარეშე.
   ═══════════════════════════════════════════════════════════════════════

   /admin/bookings.html არის ერთადერთი ადგილი, სადაც პატრონი საიტიდან მოსულ
   მოთხოვნას ტელეფონის აპის გარეშე ხედავს. 2026-12-26-მდე გვერდი ნამდვილ
   ადმინს არ უშვებდა (მხოლოდ custom claim, მხოლოდ Google) და ეს არცერთ ტესტს
   არ დაუჭერია. აქ მოწმდება ის, რისი შეცდომაც დაკარგული კლიენტია:

     1. ტელეფონის ნომერი: სპარსული/არაბული ციფრები, tel: ბმული, WhatsApp ბმული
     2. მოთხოვნის ბარათი: სტატუსი, მანქანა, თარიღები, ფასი და მისი წყარო
     3. მანქანის გარეშე ('any') და ფასის გარეშე ('none') მოთხოვნა
     4. ახალი/ყველა მთვლელი და დალაგება (ახალი ზემოთ)
     5. სტუმრის (ანონიმური) სესია ადმინი არ არის
     6. შეცდომების ტექსტი ქართულად; უფლების უქონლობა UID-ს ასახელებს
     7. ახლად მოსული მოთხოვნის ამოცნობა (სიგნალი მხოლოდ ახალზე) */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const COMMON = fs.readFileSync(__dirname + '/../static/admin-common.js', 'utf8');
const MATH = fs.readFileSync(__dirname + '/../static/agent-math.js', 'utf8');
const RATES = fs.readFileSync(__dirname + '/../static/catalogue.js', 'utf8') + '\n' + (fs.existsSync(__dirname + '/../static/admin-rates.js') ? fs.readFileSync(__dirname + '/../static/admin-rates.js', 'utf8') : '');
const SRC = fs.readFileSync(__dirname + '/../static/admin-bookings.js', 'utf8');

function load(rates) {
  const sandbox = { window: { FH_ADMIN_CFG: { apiKey: 'x', projectId: 'p', rates: rates } },
                    document: { getElementById: function () { return null; } }, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(COMMON, sandbox);
  vm.runInContext(MATH, sandbox);
  vm.runInContext(RATES, sandbox);
  vm.runInContext(SRC, sandbox);
  return { C: sandbox.window.FH_ADMIN, B: sandbox.window.FH_BOOKINGS_ADMIN_API };
}

const tests = [];
function test(name, fn) { tests.push([name, fn]); }

function doc(over) {
  return Object.assign({
    uid: 'u1', carSlug: 'toyota-prius', carName: 'Toyota Prius', start: '2027-01-25', end: '2027-01-28', days: 3,
    drivers: 1, dailyRateGel: 75, rentalGel: 225, depositGel: 300, paymentDueGel: 525, priceSource: 'built',
    currency: 'GEL', status: 'pending', paymentStatus: 'required', created: '2026-12-26T19:07:00.000Z',
    name: 'TEST Claude', phone: '+995 000 000 000', email: '', pickup: '', dropoff: '', withDriver: false,
    notes: '', lang: 'ka', source: 'site', pageUrl: 'https://rentup.ge/ka/',
  }, over || {});
}

test('ნომრის ციფრები: სპარსული და არაბული ციფრები ლათინურად, + რჩება', () => {
  const { B } = load();
  assert.strictEqual(B.digits('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.strictEqual(B.digits('٠٥٠١٢٣٤٥٦٧'), '0501234567');
  assert.strictEqual(B.digits('+995 (597) 55-55-65'), '+995597555565');
  assert.strictEqual(B.digits('call me later'), '');
});

test('tel: ბმული მხოლოდ მაშინ, როცა ნომერი ნომერს ჰგავს', () => {
  const { B } = load();
  assert.strictEqual(B.telHref('+995 597 55 55 65'), 'tel:+995597555565');
  assert.strictEqual(B.telHref('۰۹۱۲۳۴۵۶۷۸۹'), 'tel:09123456789');
  assert.strictEqual(B.telHref('call me later'), '');
  assert.strictEqual(B.telHref('1234'), '', '5 ციფრზე ნაკლები ნომერი არ არის');
});

test('WhatsApp ბმული: საერთაშორისო ფორმატი ან ქართული მობილური; გაურკვეველზე — არაფერი', () => {
  const { B } = load();
  assert.strictEqual(B.waHref('+972 50 123 4567'), 'https://wa.me/972501234567');
  assert.strictEqual(B.waHref('00972501234567'), 'https://wa.me/972501234567');
  assert.strictEqual(B.waHref('599 12 34 56', 'ka'), 'https://wa.me/995599123456');
  assert.strictEqual(B.waHref('995599123456', 'ka'), 'https://wa.me/995599123456');
  assert.strictEqual(B.waHref('09123456789'), '', 'ქვეყნის კოდის გარეშე უცხო ნომერს არ ვიგონებთ');
  assert.strictEqual(B.waHref(''), '');
});

test('ქვეყნის კოდის გარეშე: 995 მხოლოდ ქართულ მოთხოვნაზე; სხვაზე — შენიშვნა და არა უცხო ადამიანის WhatsApp', () => {
  const { B } = load();
  const at = (phone, lang) => B.view('x', doc({ phone: phone, lang: lang }), Date.now());
  for (const [lang, phone, tel] of [
    ['he', '050-123-4567', 'tel:0501234567'],
    ['he', '50 123 4567', 'tel:501234567'],
    ['ar', '50 123 4567', 'tel:501234567'],
    ['fa', '۰۹۱۲۳۴۵۶۷۸۹', 'tel:09123456789'],
    ['ru', '8 916 123-45-67', 'tel:89161234567'],
    ['en', '995599123456', 'tel:995599123456'],
    /* ენა აკლია: მინიმალური ჩანაწერი ნებისმიერი გვერდიდან მოდის — ქვეყანა უცნობია. */
    [undefined, '50 123 4567', 'tel:501234567'],
    ['', '599 12 34 56', 'tel:599123456'],
  ]) {
    const v = at(phone, lang);
    assert.strictEqual(v.wa, '', lang + ' ' + phone);
    assert.strictEqual(v.tel, tel, 'ზარის ბმული აკრეფილის მიხედვით რჩება');
    assert.strictEqual(v.noCode, true, lang + ' ' + phone);
    assert.ok(B.phoneHtml(v).includes('ქვეყნის კოდი აკლია'), B.phoneHtml(v));
  }
  for (const lang of ['ka']) {
    const v = at('599 12 34 56', lang);
    assert.strictEqual(v.wa, 'https://wa.me/995599123456', String(lang));
    assert.strictEqual(v.noCode, false);
    assert.ok(!B.phoneHtml(v).includes('ქვეყნის კოდი აკლია'));
  }
  for (const phone of ['+972 50 123 4567', '00972501234567', '+٩٧٢ ٥٠ ١٢٣ ٤٥٦٧']) {
    const v = at(phone, 'he');
    assert.strictEqual(v.wa, 'https://wa.me/972501234567', phone);
    assert.strictEqual(v.noCode, false, phone);
  }
  assert.strictEqual(at('call me', 'he').noCode, false, 'ნომერი საერთოდ არ არის');
  assert.ok(!B.phoneHtml(at('<img src=x>', 'he')).includes('<img'), 'ნომერი ტექსტია');
});

test('ბარათი: სტატუსი, მანქანა, თარიღები, ფასი და მისი წყარო', () => {
  const { B } = load();
  const v = B.view('id1', doc(), Date.parse('2026-12-26T20:00:00Z'));
  assert.strictEqual(v.id, 'id1');
  assert.strictEqual(v.isNew, true);
  assert.strictEqual(v.statusLabel, 'ახალი');
  assert.strictEqual(v.car, 'Toyota Prius');
  assert.strictEqual(v.dates, '25.01.2027 → 28.01.2027 · 3 დღე');
  assert.strictEqual(v.price, '225 ₾ ქირა + 300 ₾ დეპოზიტი');
  assert.strictEqual(v.priceSource, 'საიტის ფასი');
  assert.strictEqual(v.langLabel, 'ქართული');
  assert.strictEqual(v.tel, 'tel:+995000000000');
  assert.ok(/\d{2}:\d{2}$/.test(v.createdText), v.createdText);
  assert.strictEqual(B.view('x', doc({ priceSource: 'live' }), Date.now()).priceSource, 'ცოცხალი ფასი (აპიდან/პანელიდან)');
  assert.strictEqual(B.view('x', doc({ status: 'confirmed' }), Date.now()).statusLabel, 'დადასტურებული');
  assert.strictEqual(B.view('x', doc({ status: 'cancelled' }), Date.now()).statusLabel, 'გაუქმებული');
  assert.strictEqual(B.view('x', doc({ status: 'completed' }), Date.now()).statusLabel, 'დასრულებული');
  assert.strictEqual(B.view('x', doc({ status: 'weird' }), Date.now()).statusLabel, 'weird');
});

test("მანქანის გარეშე ('any') და ფასის გარეშე ('none') მოთხოვნა გასაგებად იწერება", () => {
  const { B } = load();
  const v = B.view('id2', doc({ carSlug: 'any', carName: '', dailyRateGel: 0, rentalGel: 0, depositGel: 0,
                               paymentDueGel: 0, priceSource: 'none', days: 1, start: '2027-02-01', end: '2027-02-01' }), Date.now());
  assert.strictEqual(v.car, 'მოდელი არ არის არჩეული');
  assert.strictEqual(v.price, 'ფასი არ იყო ნაჩვენები');
  assert.strictEqual(v.priceSource, '');
  assert.strictEqual(v.dates, '01.02.2027 → 01.02.2027 · 1 დღე');
  const w = B.view('id3', doc({ carName: '', carSlug: 'audi-q5', days: undefined }), Date.now());
  assert.strictEqual(w.car, 'audi-q5');
  assert.strictEqual(w.dates, '25.01.2027 → 28.01.2027');
});

test('ენის გარეშე მოთხოვნა: ბარათზე „ქვეყანა უცნობია" წერია', () => {
  const { B } = load();
  assert.ok(B.view('x', doc({ lang: undefined }), Date.now()).langLabel.includes('ქვეყანა უცნობია'));
  assert.strictEqual(B.view('x', doc({ lang: 'he' }), Date.now()).langLabel, 'עברית');
});

test('დაბალი ფასი: გაფრთხილება მხოლოდ მაშინ, როცა დღიური ფასი ჩაშენებულ უმცირესზე ნაკლებია', () => {
  const { B } = load({ 'toyota-prius': 56 });
  const low = (o) => B.view('x', doc(o), Date.now()).lowPrice;
  const TEXT = '⚠ ფასი ამ მანქანის ყველაზე დაბალ ტარიფზე ნაკლებია — გადაამოწმეთ (შედარება დღევანდელ ფასთანაა, მოთხოვნის მერე ის შეიძლება შეცვლილიყო)';
  assert.strictEqual(low({ dailyRateGel: 1 }), TEXT);
  assert.strictEqual(low({ dailyRateGel: 55.9 }), TEXT);
  assert.strictEqual(low({ dailyRateGel: 56 }), '');
  assert.strictEqual(low({ dailyRateGel: 75 }), '');
  assert.strictEqual(low({ carSlug: 'any', dailyRateGel: 1 }), '', 'მანქანის გარეშე');
  assert.strictEqual(low({ carSlug: 'constructor', dailyRateGel: 1 }), '');
  assert.strictEqual(low({ carSlug: 'audi-q5', dailyRateGel: 1 }), '', 'ამ მანქანის ტარიფი არ ვიცით');
  assert.strictEqual(low({ dailyRateGel: 0, rentalGel: 0, priceSource: 'none' }), '', 'ფასის გარეშე');
  assert.strictEqual(low({ dailyRateGel: undefined, rentalGel: undefined }), '', 'მინიმალური ჩანაწერი');
  assert.strictEqual(load().B.view('x', doc({ dailyRateGel: 1 }), Date.now()).lowPrice, '', 'ტარიფები გვერდზე არ არის');
});

test('დაბალი ჯამი: ნორმალური დღიური ფასი პატარა ჯამს ვერ მალავს', () => {
  const { B } = load({ 'toyota-prius': 56 });
  const low = (o) => B.view('x', doc(Object.assign({ dailyRateGel: 75 }, o)), Date.now()).lowPrice;
  const TEXT = '⚠ ფასი ამ მანქანის ყველაზე დაბალ ტარიფზე ნაკლებია — გადაამოწმეთ (შედარება დღევანდელ ფასთანაა, მოთხოვნის მერე ის შეიძლება შეცვლილიყო)';
  assert.strictEqual(low({ days: 3, rentalGel: 1 }), TEXT);
  assert.strictEqual(low({ days: 30, rentalGel: 1679 }), TEXT);
  assert.strictEqual(low({ days: 30, rentalGel: 1680 }), '');
  assert.strictEqual(low({ days: 3, rentalGel: 225 }), '');
  assert.strictEqual(low({ days: 3, rentalGel: 1, dailyRateGel: undefined }), TEXT, 'დღიური ფასი საერთოდ არ წერია');
  for (const o of [{ carSlug: 'any' }, { carSlug: undefined }, { carSlug: null }, { carSlug: 'constructor' },
    { carSlug: 'audi-q5' }, { days: undefined }, { days: 0 }, { days: -3 }, { days: 'x' }, { days: null }, { days: {} }]) {
    assert.strictEqual(low(Object.assign({ days: 3, rentalGel: 1 }, o)), '', JSON.stringify(o));
  }
  assert.strictEqual(low({ days: 3, rentalGel: 0, priceSource: 'none' }), '', 'ფასის გარეშე');
  assert.strictEqual(low({ days: 3, rentalGel: undefined }), '', 'ჯამის გარეშე');
  assert.strictEqual(load().B.view('x', doc({ days: 3, rentalGel: 1 }), Date.now()).lowPrice, '', 'ტარიფები გვერდზე არ არის');
  // განაკვეთი მთელი რიცხვი შეიძლება არ იყოს: დიალოგი ჯამს ამრგვალებს.
  const f = load({ 'toyota-prius': 56.1 }).B;
  assert.strictEqual(f.view('x', doc({ dailyRateGel: 56.1, days: 3, rentalGel: 168 }), Date.now()).lowPrice, '');
});

test('created: Firestore Timestamp, {seconds}, ISO სტრიქონი და არარსებული', () => {
  const { C } = load();
  assert.strictEqual(C.iso({ toDate: function () { return new Date('2026-12-26T19:07:00Z'); } }), '2026-12-26T19:07:00.000Z');
  assert.strictEqual(C.iso({ seconds: 1798312020 }), new Date(1798312020000).toISOString());
  assert.strictEqual(C.iso('2026-12-26T19:07:00.000Z'), '2026-12-26T19:07:00.000Z');
  assert.strictEqual(C.iso(null), '');
  assert.strictEqual(C.iso({ toDate: 1 }), '', 'გატეხილი ველი გვერდს არ აგდებს');
});

test('მთვლელები და რიგი: ახალი მოთხოვნები ზემოთ, მერე თარიღით', () => {
  const { B } = load();
  const list = [
    B.view('a', doc({ status: 'confirmed', created: '2026-12-26T10:00:00Z' }), Date.now()),
    B.view('b', doc({ status: 'pending', created: '2026-12-25T10:00:00Z' }), Date.now()),
    B.view('c', doc({ status: 'pending', created: '2026-12-26T12:00:00Z' }), Date.now()),
    B.view('d', doc({ status: 'cancelled', created: '2026-12-26T13:00:00Z' }), Date.now()),
  ];
  assert.strictEqual(JSON.stringify(B.counts(list)), JSON.stringify({ fresh: 2, all: 4 }));
  assert.strictEqual(B.sorted(list).map((x) => x.id).join(''), 'cbda');
  assert.strictEqual(B.sorted(list, 'fresh').map((x) => x.id).join(''), 'cb');
});

test('ახლად მოსული მოთხოვნა: სიგნალი მხოლოდ იმაზე, რაც პირველი ჩატვირთვის მერე გაჩნდა', () => {
  const { B } = load();
  const seen = B.tracker();
  assert.strictEqual(seen.arrivals(['a', 'b']).length, 0, 'პირველი ჩატვირთვა სიგნალს არ იძლევა');
  assert.strictEqual(seen.arrivals(['a', 'b']).join(','), '');
  assert.strictEqual(seen.arrivals(['c', 'a', 'b']).join(','), 'c');
  assert.strictEqual(seen.arrivals(['c', 'a']).join(','), '', 'წაშლა სიგნალი არ არის');
});

test('სტუმრის (ანონიმური) სესია ადმინი არ არის', () => {
  const { C } = load();
  assert.strictEqual(C.isGuest(null), true);
  assert.strictEqual(C.isGuest({ isAnonymous: true, uid: 'x' }), true);
  assert.strictEqual(C.isGuest({ isAnonymous: false, uid: 'x', email: 'a@b.c' }), false);
});

test('შეცდომები ქართულად', () => {
  const { C } = load();
  assert.strictEqual(C.errorText({ code: 'auth/invalid-credential' }), 'ელფოსტა ან პაროლი არასწორია.');
  assert.strictEqual(C.errorText({ code: 'auth/wrong-password' }), 'ელფოსტა ან პაროლი არასწორია.');
  assert.strictEqual(C.errorText({ code: 'auth/too-many-requests' }), 'ძალიან ბევრი მცდელობა — სცადეთ რამდენიმე წუთში.');
  assert.strictEqual(C.errorText({ code: 'auth/network-request-failed' }), 'ქსელი არ არის — შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.');
  assert.strictEqual(C.errorText({ code: 'unavailable' }), 'ქსელი არ არის — შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.');
  assert.strictEqual(C.errorText({ code: 'auth/popup-closed-by-user' }), 'შესვლის ფანჯარა დაიხურა — სცადეთ თავიდან.');
  assert.strictEqual(C.errorText({ code: 'permission-denied' }), 'ამ ანგარიშს ადმინისტრატორის უფლება არ აქვს.');
  assert.strictEqual(C.errorText({ code: 'timeout' }), 'პასუხი არ მოვიდა — შეამოწმეთ ინტერნეტი; ცვლილება შეიძლება არ შენახულიყო.');
  assert.strictEqual(C.errorText({ message: 'boom' }), 'boom');
});

test('escape: HTML და ბრჭყალები', () => {
  const { C } = load();
  assert.strictEqual(C.esc('<img src=x onerror="a">&\''), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;');
});

/* ── აგენტის გაყიდვა ბარათზე ─────────────────────────────────────────── */
const AT = { seconds: 1798312020, nanoseconds: 5 };
const SALE = (o) => Object.assign({ uid: 'a1', agentName: 'ნინო', agentPlace: 'სასტუმრო <b>ივერია</b>', carSlug: 'toyota-prius', carName: 'Toyota Prius', start: '2027-01-25', end: '2027-01-28',
  days: 3, stdGel: 300, soldGel: 360, basePct: 10, markupPct: 50, created: AT }, o);
const BOOKED = (o) => doc(Object.assign({ uid: 'a1', dailyRateGel: 120, rentalGel: 360, status: 'confirmed', created: AT }, o));

test('აგენტის ხაზი: ვინ, სად, სტანდარტული, აღებული და საკომისიო, თუ ითვლება', () => {
  const { B } = load({ 'toyota-prius': 56 });
  const v = B.saleView(SALE(), BOOKED());
  assert.strictEqual(v.agent, 'აგენტი: ნინო — სასტუმრო <b>ივერია</b>');
  assert.strictEqual(v.sums, 'სტანდარტული ფასი 300 ₾ · სტუმარს 360 ₾');
  assert.strictEqual(v.commission, 'საკომისიო: 60 ₾');
  assert.strictEqual(v.warnings.length, 0);
  const html = B.saleHtml(v);
  assert.ok(html.includes('აგენტი: ნინო') && html.includes('60 ₾') && !html.includes('<b>ივერია'), html);
  assert.ok(B.saleView(SALE(), BOOKED({ status: 'pending' })).commission.includes('დადასტურების მერე'));
  assert.ok(!/\d ₾/.test(B.saleView(SALE(), BOOKED({ status: 'cancelled' })).commission));
  assert.strictEqual(B.saleView(null, BOOKED()), null, 'საიტის ჩვეულებრივი მოთხოვნა');
  assert.strictEqual(B.saleHtml(null), '');
});

test('აგენტის ხაზი: შეცვლილი ჯავშანი საკომისიოს არ იძლევა და გაფრთხილება ჩანს', () => {
  const { B } = load({ 'toyota-prius': 56 });
  for (const o of [{ created: { seconds: AT.seconds, nanoseconds: 6 } }, { rentalGel: 200, dailyRateGel: 66.67 }]) {
    const v = B.saleView(SALE(), BOOKED(o));
    assert.ok(!v.commission.includes('60 ₾') && v.warnings.some((w) => w.includes('შეიცვალა')), JSON.stringify(v));
  }
});

test('აგენტის ხაზი: სტანდარტული ფასი უმცირეს ტარიფზე ნაკლებია', () => {
  const { B } = load({ 'toyota-prius': 56 });
  const low = (std, o) => B.saleView(SALE(Object.assign({ stdGel: std }, o)), BOOKED()).warnings.filter((w) => w.includes('სტანდარტული ფასი')).length;
  assert.strictEqual(low(167), 1);
  assert.strictEqual(low(168), 0);
  assert.strictEqual(B.saleView(SALE(), BOOKED()).hint, '');
});

test('აგენტის ხაზი: დღიური ფასი × დღეები ჯამს არ ემთხვევა (1 ₾-ზე მეტი დღეზე)', () => {
  const { B } = load({ 'toyota-prius': 56 });
  const off = (o) => B.saleView(SALE(), BOOKED(o)).warnings.filter((w) => w.includes('დღიური')).length;
  assert.strictEqual(off({}), 0);
  assert.strictEqual(off({ dailyRateGel: 121 }), 0, 'ზუსტად 1 ₾ დღეზე დამრგვალებაა');
  assert.strictEqual(off({ dailyRateGel: 121.01 }), 1);
  assert.strictEqual(off({ dailyRateGel: 200 }), 1);
  assert.strictEqual(off({ dailyRateGel: undefined }), 1);
});

/* ── მთელი გვერდი: ნამდვილი draw / bind / agentLine, ხელოვნური DOM და SDK ── */
const tick = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
function consolePage(o) {
  o = Object.assign({ math: MATH, rates: { 'toyota-prius': 56 }, sales: {}, fleet: {}, docs: {} }, o);
  const reads = [], updates = [], el = () => ({ innerHTML: '', textContent: '', onclick: null, style: {}, classList: { toggle() {} }, querySelector: () => el(), getAttribute: () => '', remove() {} });
  const box = { _h: '', cards: [], get innerHTML() { return this._h; }, set innerHTML(h) {
    this._h = h; this.cards = h.split('<article').slice(1).map((part) => {
      const id = part.match(/data-id="([^"]+)"/)[1], sets = [...part.matchAll(/data-set="(\w+)"/g)].map((m) => ({ onclick: null, getAttribute: () => m[1] }));
      const slots = { '[data-wa]': part.includes('data-wa') ? { gone: false, remove() { this.gone = true; } } : null, '[data-err]': el(), '[data-del]': el(), '[data-low]': Object.assign(el(), { innerHTML: (part.match(/data-low>(.*?)<\/div>/) || [])[1] }), '[data-sale]': { innerHTML: '', again: null, querySelector() { this.again = this.again && this.html === this.innerHTML ? this.again : { onclick: null }; this.html = this.innerHTML; return this.innerHTML.includes('data-sale-again') ? this.again : null; } } };
      return { id, sets, slots, getAttribute: () => id, querySelector: (q) => slots[q] || null, querySelectorAll: (q) => (q === '[data-set]' ? sets : sets), classList: { toggle() {} } };
    });
  }, querySelectorAll() { return this.cards; } };
  const memo = {}, root = { innerHTML: '', querySelector: (q) => (q === '#admin-list' ? box : q === '[data-notify]' ? null : memo[q] = memo[q] || el()), querySelectorAll: (q) => (q === '.bk' ? box.cards : []) };
  const asked = [], win = { confirm: (t) => { asked.push(t); return false; }, FH_ADMIN_CFG: { apiKey: 'x', rates: o.rates } }, doc2 = { title: 't', hidden: false, addEventListener() {}, getElementById: () => root };
  const sb = { window: win, document: doc2, console, setTimeout, clearTimeout };
  vm.createContext(sb); vm.runInContext(COMMON, sb);
  const snapOf = (d) => ({ exists: () => !!d, data: () => d });
  let fire = null;
  const D = { doc: (_d, c, id) => ({ c, id }), collection: (_d, c) => ({ c }), query: (c) => c, orderBy() {}, limit() {}, serverTimestamp: () => 'T', updateDoc: async (r, d) => { updates.push([r.id, d.status]); },
    getDocFromServer: async (r) => { reads.push(r.id); if (o.saleFails) throw Object.assign(new Error('x'), { code: 'unavailable' }); return snapOf(o.sales[r.id]); },
    getDocsFromServer: async (c) => { reads.push(c.c); if (o.fleetFails) throw Object.assign(new Error('x'), { code: 'unavailable' }); return { docs: Object.keys(o.fleet).map((id) => ({ id, data: () => o.fleet[id] })) }; },
    onSnapshot: (_q, _o, f) => { fire = () => f({ metadata: {}, forEach: (g) => Object.keys(o.docs).forEach((id) => g({ id, data: () => o.docs[id] })) }); fire(); return () => {}; } };
  win.FH_ADMIN.boot = async () => ({ A: { onAuthStateChanged: (_a, f) => f({ uid: 'o', email: 'o@x' }) }, D, auth: {}, db: {} });
  if (o.math) vm.runInContext(o.math, sb);
  vm.runInContext(o.noRates ? '' : RATES, sb);
  vm.runInContext(SRC, sb);
  return { o, asked, box, reads, updates, fire: () => fire(), card: (id) => box.cards.find((c) => c.id === id), slot: (id) => box.cards.find((c) => c.id === id).slots['[data-sale]'], saleReads: () => reads.filter((r) => r !== 'fleet') };
}
const PEND = (o) => BOOKED(Object.assign({ status: 'pending' }, o));
async function buttonsWork(p, ids) {
  for (const id of ids) { const b = p.card(id).sets.find((x) => x.getAttribute() === 'confirmed'); assert.ok(b.onclick, id + ': მკვდარი ღილაკი'); b.onclick(); assert.ok(p.card(id).slots['[data-del]'].onclick, id); }
  await tick(); assert.strictEqual(JSON.stringify(p.updates.splice(0)), JSON.stringify(ids.map((id) => [id, 'confirmed'])));
}

test('კონსოლი: agent-math.js არ ჩაიტვირთა — ყველა ღილაკი მუშაობს და აგენტის ადგილას ითქმის', async () => {
  const p = consolePage({ math: '', sales: { a: SALE(), b: SALE() }, docs: { a: PEND(), b: PEND(), c: PEND() } });
  await tick(); await buttonsWork(p, ['a', 'b', 'c']);
  assert.ok(p.slot('a').innerHTML.includes('ვერ შემოწმდა') && p.slot('b').innerHTML.includes('ვერ შემოწმდა')); assert.strictEqual(p.slot('c').innerHTML, '');
  p.fire(); await tick(); await buttonsWork(p, ['a', 'b', 'c']);           /* მეორე ხატვაზე ჩანაწერი უკვე ქეშშია: აქ კვდებოდა */
});
test('კონსოლი: აგენტის ხაზი ვარდება — დანარჩენი ბარათები ცოცხალია', async () => {
  const p = consolePage({ sales: { a: Object.defineProperty(SALE(), 'agentName', { get() { throw new Error('boom'); } }), b: SALE() }, docs: { a: PEND(), b: PEND() } });
  await tick(); p.fire(); await tick(); await buttonsWork(p, ['a', 'b']);
  assert.ok(p.slot('a').innerHTML.includes('ვერ შემოწმდა')); assert.ok(p.slot('b').innerHTML.includes('აგენტი: ნინო'));
});
test('კონსოლი: თითო ჯავშანზე ერთი წაკითხვა; ჩავარდნილი ღილაკითაც მეორდება და ახალ სიაზეც', async () => {
  const p = consolePage({ saleFails: true, sales: { a: SALE() }, docs: { a: PEND(), b: PEND() } });
  await tick(); assert.strictEqual(p.saleReads().join(), 'a,b'); assert.ok(p.slot('a').innerHTML.includes('ვერ შემოწმდა')); await buttonsWork(p, ['a', 'b']);
  p.o.saleFails = false; p.slot('a').querySelector('[data-sale-again]').onclick(); await tick(); assert.ok(p.slot('a').innerHTML.includes('აგენტი: ნინო')); assert.strictEqual(p.saleReads().join(), 'a,b,a');
  p.fire(); await tick(); assert.strictEqual(p.saleReads().join(), 'a,b,a,b', 'ჩავარდნილი b თავიდან, a ქეშიდან'); assert.ok(p.slot('a').innerHTML.includes('აგენტი: ნინო')); assert.strictEqual(p.slot('b').innerHTML, '');
  p.fire(); p.fire(); await tick(); assert.strictEqual(p.saleReads().length, 4);
  p.o.docs.a = PEND({ created: { seconds: AT.seconds + 5, nanoseconds: 0 } }); p.fire(); await tick(); assert.strictEqual(p.saleReads().length, 5, 'თავიდან შექმნილი ახლიდან მოწმდება'); assert.ok(p.slot('a').innerHTML.includes('შეიცვალა'));
  assert.ok(!p.slot('a').innerHTML.includes('360 ₾ წერია'), 'ერთნაირ თანხაზე თანხები არ იწერება');
});
test('კონსოლი: ცოცხალი ფლოტის ფასით მოწმდება მანქანა, რომელსაც გვერდი არ აქვს; fleet ერთხელ იკითხება', async () => {
  const web = (o) => ({ web: Object.assign({ at: '2026-12-01T00:00:00Z', by: 'panel', name: 'Kia', p1: 100, p7: 90, p30: 80 }, o) });
  const low = { carSlug: 'kia-rio', dailyRateGel: 50, rentalGel: 150 };
  const o = { fleet: { 'kia-rio': web() }, sales: { a: SALE({ carSlug: 'kia-rio', stdGel: 200 }), n: SALE({ carSlug: 'gone' }) }, docs: { a: PEND({ carSlug: 'kia-rio' }), n: PEND({ carSlug: 'gone' }), site: PEND(low) } };
  const p = consolePage(o); await tick(); p.fire(); await tick();
  assert.ok(/300 ₾ გამოდის/.test(p.slot('a').innerHTML) && p.slot('a').innerHTML.includes('დღევანდელ'), p.slot('a').innerHTML); assert.ok(p.slot('n').innerHTML.includes('ფასი არ აქვს'));
  assert.ok(p.card('site').slots['[data-low]'].innerHTML.includes('⚠ ფასი')); assert.strictEqual(p.reads.filter((r) => r === 'fleet').length, 1);
  const q = consolePage(Object.assign({ fleetFails: true }, o)); await tick(); assert.ok(q.slot('a').innerHTML.includes('ვერ მოხერხდა') && q.slot('a').innerHTML.includes('აგენტი: ნინო')); await buttonsWork(q, ['a', 'n', 'site']);
  const r = consolePage(Object.assign({ noRates: true }, o)); await tick(); assert.ok(r.slot('a').innerHTML.includes('ვერ მოხერხდა')); await buttonsWork(r, ['a', 'n', 'site']);
});

test('კონსოლი: აგენტის ჯავშანზე უკოდო ნომერს 995 არ ეწერება; საიტის ჯავშანზე ისევ', async () => {
  const no = { phone: '599 12 34 56', lang: 'ka' }, p = consolePage({ sales: { a: SALE(), b: SALE() }, docs: { a: PEND(no), b: PEND({ phone: '+44 7700 900123', lang: undefined }), site: PEND(no) } });
  await tick(); const wa = (id) => p.card(id).slots['[data-wa]']; assert.strictEqual(wa('a').gone, true); assert.strictEqual(wa('b').gone, false); assert.strictEqual(wa('site').gone, false); assert.ok(p.slot('a').innerHTML.includes('ქვეყნის კოდი აკლია'));
  const { B } = load(), v = B.view('x', BOOKED({ phone: '599123456', lang: undefined }), Date.now()); assert.strictEqual(v.wa, ''); assert.ok(v.langLabel.includes('უცნობია'));
});
test('კონსოლი: აგენტის ჯავშნის წაშლა საკომისიოზე აფრთხილებს', async () => {
  const p = consolePage({ sales: { a: SALE() }, docs: { a: PEND(), site: PEND() } }); await tick();
  p.card('a').slots['[data-del]'].onclick(); p.card('site').slots['[data-del]'].onclick(); assert.ok(p.asked[0].includes('საკომისიო') && p.asked[0].includes('ნინო')); assert.ok(!p.asked[1].includes('საკომისიო'));
  const q = consolePage({ saleFails: true, docs: { a: PEND() } }); await tick(); q.card('a').slots['[data-del]'].onclick(); assert.ok(q.asked[0].includes('თუ აგენტის')); const r = consolePage({ math: '', sales: { a: SALE() }, docs: { a: PEND() } }); await tick(); r.card('a').slots['[data-del]'].onclick(); assert.ok(r.asked[0].includes('საკომისიო'));
});

test('სხვა ქალაქში დატოვება: თანხა ან „შესათანხმებელია", ქალაქით; ჩვეულებრივი ჯავშანი უცვლელია', async () => {
  const { B } = load(), way = (o) => B.view('x', doc(o), Date.now()).oneWay;
  assert.strictEqual(way({ oneWay: true, oneWayGel: 150, dropoff: 'ბათუმი' }), '+150 ₾ · ბათუმი');
  assert.strictEqual(way({ oneWay: true, oneWayGel: 99.5, dropoff: 'ბათუმი' }), '+99.50 ₾ · ბათუმი');
  [undefined, 0, '150', NaN].forEach((v) => assert.strictEqual(way({ oneWay: true, oneWayGel: v, dropoff: 'ბათუმი' }), 'თანხა შესათანხმებელია · ბათუმი'));
  [undefined, false, 'true', 1].forEach((v) => assert.strictEqual(way({ oneWay: v, oneWayGel: 150, dropoff: 'ბათუმი' }), ''));
  const p = consolePage({ docs: { a: PEND({ oneWay: true, oneWayGel: 150, dropoff: '<b>Batumi</b>' }), b: PEND({ dropoff: 'Batumi' }) } });
  await tick();
  const [a, b] = p.box.innerHTML.split('<article').slice(1);
  assert.ok(a.includes('<span>სხვა ქალაქში დატოვება</span><b>+150 ₾ · &lt;b&gt;Batumi&lt;/b&gt;</b>') && !a.includes('<span>დაბრუნება</span>'), a);
  assert.ok(b.includes('<span>დაბრუნება</span><b>Batumi</b>') && !b.includes('სხვა ქალაქში'));
});

test('კონსოლი: სხვა ქალაქის საფასური დღევანდელს ედარება; დაბრუნების ადგილი არჩევანის გარეშე — წყნარი შენიშვნა', async () => {
  const at = new Date().toISOString(), docs = { same: PEND({ oneWay: true, oneWayGel: 150, dropoff: 'Batumi' }), old: PEND({ oneWay: true, oneWayGel: 100, dropoff: 'Batumi' }), ask: PEND({ oneWay: true, dropoff: 'Batumi' }), typed: PEND({ dropoff: ' Batumi ' }), none: PEND({ dropoff: '' }) };
  const NOTE = 'დაბრუნების ადგილი მითითებულია — შეამოწმეთ, თბილისშია თუ არა';
  const p = consolePage({ docs, fleet: { _fees: { web: { oneWayGel: 150, at, by: 'panel' } } } }); await tick();
  const low = (q, id) => q.card(id).slots['[data-low]'].innerHTML || '';
  assert.ok(low(p, 'old').includes('⚠') && low(p, 'old').includes('100 ₾') && low(p, 'old').includes('150 ₾') && low(p, 'old').includes('შეიძლება შეცვლილიყო'), low(p, 'old'));
  ['same', 'ask', 'typed', 'none'].forEach((id) => assert.ok(!low(p, id).includes('საფასური'), id + low(p, id)));
  const html = (q, id) => q.box.innerHTML.split('<article').find((x) => x.includes('data-id="' + id + '"'));
  assert.ok(html(p, 'typed').includes(NOTE)); ['same', 'old', 'ask', 'none'].forEach((id) => assert.ok(!html(p, id).includes(NOTE), id));
  const unset = consolePage({ docs }); await tick(); assert.ok(low(unset, 'same').includes('150 ₾') && low(unset, 'same').includes('დაყენებული არ არის')); assert.ok(!low(unset, 'ask').includes('საფასური'));
  for (const o of [{ fleetFails: true }, { noRates: true }]) { const q = consolePage(Object.assign({ docs }, o)); await tick(); Object.keys(docs).forEach((id) => assert.ok(!low(q, id).includes('საფასური'), id)); await buttonsWork(q, Object.keys(docs)); }
});

(async function () {
  let failed = 0;
  process.exitCode = 1;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('  ✓ ' + name); }
    catch (e) { failed += 1; console.log('  ✗ ' + name + '\n      ' + e.message); }
  }
  console.log(failed ? `\n${failed} / ${tests.length} ჩავარდა` : `\nყველა ${tests.length} გავიდა`);
  process.exit(failed ? 1 : 0);
})();
