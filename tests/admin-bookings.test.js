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
const SRC = fs.readFileSync(__dirname + '/../static/admin-bookings.js', 'utf8');

function load(rates) {
  const sandbox = { window: { FH_ADMIN_CFG: { apiKey: 'x', projectId: 'p', rates: rates } },
                    document: { getElementById: function () { return null; } }, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(COMMON, sandbox);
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
  const TEXT = '⚠ ფასი ამ მანქანის ყველაზე დაბალ ტარიფზე ნაკლებია — გადაამოწმეთ';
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
  const TEXT = '⚠ ფასი ამ მანქანის ყველაზე დაბალ ტარიფზე ნაკლებია — გადაამოწმეთ';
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

(function () {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { fn(); console.log('  ✓ ' + name); }
    catch (e) { failed += 1; console.log('  ✗ ' + name + '\n      ' + e.message); }
  }
  console.log(failed ? `\n${failed} / ${tests.length} ჩავარდა` : `\nყველა ${tests.length} გავიდა`);
  process.exit(failed ? 1 : 0);
})();
