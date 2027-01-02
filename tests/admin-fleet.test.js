/* admin-fleet.js — სუფთა ლოგიკის შემოწმება ბრაუზერისა და Firebase-ის გარეშე.
   ═══════════════════════════════════════════════════════════════════════

   პანელი წყვეტს, რა ჩაიწერება fleet/{slug}-ში — ანუ რას ნახავს კლიენტი
   საიტზე. მთავარი დაპირება: ველებში ის წერია, რასაც საიტი ახლა აჩვენებს, და
   „შენახვა" ზუსტად იმას წერს, რასაც პატრონი ხედავს (ADM-01, CT-04).

   ნდობის წესის შედარება საიტის კოდთან ცალკეა: fleet-trust-contract.test.js. */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const read = (f) => fs.readFileSync(__dirname + '/../static/' + f, 'utf8');

const CFG = {
  firebase: { apiKey: 'x', projectId: 'p' },
  cars: [
    { slug: 'toyota-rav4', name: 'Toyota RAV4', cat: 'suv', p1: 145, p7: 130, p30: 109, dep: 600 },
    { slug: 'hyundai-tucson', name: 'Hyundai Tucson', cat: 'suv', p1: 130, p7: 117, p30: 98, dep: 600 },
  ],
  cats: { economy: 'ეკონომი', suv: 'კროსოვერი / SUV' },
  specs: { gear: { automatic: 'ავტომატი' }, fuel: { petrol: 'ბენზინი', electric: 'ელექტრო' }, drive: { awd: 'სრული' } },
  labels: {},
};

function api() {
  const sandbox = { window: { FH_FLEET_ADMIN: CFG }, document: { getElementById: () => null }, console, setTimeout, clearTimeout };
  vm.createContext(sandbox);
  vm.runInContext(read('admin-common.js'), sandbox);
  vm.runInContext(read('admin-fleet.js'), sandbox);
  return sandbox.window.FH_FLEET_ADMIN_API;
}

const NOW = Date.now();
const iso = (msAgo) => new Date(NOW - msAgo).toISOString();
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
const ON = { phoneLive: true }, OFF = null;
const F = { serverTimestamp: () => ({ __ts: true }), deleteField: () => ({ __del: true }) };
const isTs = (v) => !!v && v.__ts === true;
const BY = 'panel';   /* fleet ყველასთვის ღიაა — ელფოსტა იქ არ იწერება */

/* რაც 2026-12-26-ს მართლა იდო Firestore-ში. */
const TUCSON = (age, over) => Object.assign({ _slug: 'hyundai-tucson', name: 'Hyundai Tucson', p1: 100, p7: 100, p30: 100, dep: 0, units: 1, year: 2018, updatedAt: iso(age) }, over);
const AUDI = (age, over) => Object.assign({ _slug: 'audi-q5', name: 'Audi Q5', p1: 130, p7: 130, p30: 130, dep: 0, units: 1, year: 2014, updatedAt: iso(age) }, over);
/* ძველი ფორმის ხელით ჩანაწერი (webAt = updatedAt ზედა დონეზე). */
const hand = (age) => ({ updatedAt: iso(age), webAt: iso(age) });
/* ახალი: პანელის საკუთარი `web` შრე. */
const web = (age, over) => ({ web: Object.assign({ name: 'Hyundai Tucson', cat: 'suv', p1: 120, p7: 110, p30: 90, dep: 550, retired: false, at: iso(age), by: BY }, over) });

const rowsOf = (A, docs, settings) => A.mergeRows(CFG.cars, docs, settings, NOW);
const one = (A, docs, settings, slug) => rowsOf(A, docs, settings).filter((r) => r.slug === slug)[0];
const prices = (r) => [r.p1, r.p7, r.p30, r.dep].join('/');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }

/* ── რას აჩვენებს რიგი ─────────────────────────────────────────────── */

test('სია: საიტის მანქანები თავისი რიგით, მერე უგვერდოები სახელით; „_"-იანი დოკუმენტი მანქანა არ არის', () => {
  const A = api();
  const rows = rowsOf(A, [AUDI(HOUR), { _slug: '_probe', updatedAt: iso(HOUR) }, { _slug: '_settings', phoneLive: true }, TUCSON(HOUR)], OFF);
  assert.strictEqual(rows.map((r) => r.slug).join(','), 'toyota-rav4,hyundai-tucson,audi-q5');
  assert.strictEqual(rows[1].inYaml, true);
  assert.strictEqual(rows[2].inYaml, false);
});

test('დოკუმენტის გარეშე: საიტის ფასი', () => {
  const A = api(), r = one(A, [], OFF, 'toyota-rav4');
  assert.strictEqual(prices(r), '145/130/109/600');
  assert.strictEqual(r.shown, true);
  assert.strictEqual(A.sourceLabel(r), 'საიტის ფასი');
});

test('ტელეფონი, გამორთული: ველებში საიტის ფასია, ტელეფონისა — მხოლოდ ტექსტად', () => {
  const A = api(), r = one(A, [TUCSON(HOUR)], OFF, 'hyundai-tucson');
  assert.strictEqual(prices(r), '130/117/98/600');
  assert.strictEqual(A.sourceLabel(r), 'ტელეფონი — საიტი არ იყენებს');
  assert.ok(/100 \/ 100 \/ 100 ₾/.test(A.phoneNote(r)), A.phoneNote(r));
  assert.strictEqual(A.sourceLabel(one(A, [TUCSON(HOUR)], { phoneLive: 'true' }, 'hyundai-tucson')), 'ტელეფონი — საიტი არ იყენებს', 'ტექსტი "true" ჩართვა არ არის');
});

test('ტელეფონი, ჩართული: 71 სთ — მისი ფასი; 73 სთ — საიტის ფასი და „ძველი"', () => {
  const A = api();
  const a = one(A, [TUCSON(71 * HOUR, { dep: 500 })], ON, 'hyundai-tucson');
  assert.strictEqual(prices(a), '100/100/100/500');
  assert.strictEqual(A.sourceLabel(a), 'ტელეფონი');
  assert.strictEqual(A.phoneNote(a), '', 'გამოყენებული ფასი მეორედ არ იწერება');
  const b = one(A, [TUCSON(73 * HOUR)], ON, 'hyundai-tucson');
  assert.strictEqual(prices(b), '130/117/98/600');
  assert.strictEqual(A.sourceLabel(b), 'ტელეფონი — ძველი');
});

test('ტელეფონის 0 დეპოზიტი საიტის მანქანაზე: საიტი საწყის დეპოზიტს აჩვენებს, პანელიც', () => {
  const A = api();
  assert.strictEqual(prices(one(A, [TUCSON(HOUR)], ON, 'hyundai-tucson')), '100/100/100/600');
});

test('ხელით: ყოველთვის დოკუმენტი, ასაკის და გადამრთველის მიუხედავად; ტელეფონის გადაწერის მერე — აღარ', () => {
  const A = api();
  const m = one(A, [TUCSON(400 * DAY, Object.assign({ p1: 120, p7: 110, p30: 90, dep: 550 }, hand(400 * DAY)))], OFF, 'hyundai-tucson');
  assert.strictEqual(prices(m), '120/110/90/550');
  assert.strictEqual(A.sourceLabel(m), 'ხელით');
  const over = one(A, [TUCSON(HOUR, { webAt: iso(2 * HOUR) })], OFF, 'hyundai-tucson');
  assert.strictEqual(prices(over), '130/117/98/600');
});

test('უგვერდო მანქანა ტელეფონიდან, გამორთული: ველები ცარიელია, საიტზე არ ჩანს', () => {
  const A = api(), r = one(A, [AUDI(HOUR)], OFF, 'audi-q5');
  assert.strictEqual(r.shown, false);
  const f = A.formOf(r);
  assert.deepStrictEqual([f.p1, f.p7, f.p30, f.dep, f.name, f.year, f.shown], ['', '', '', '', '', '', false]);
  assert.ok(/Audi Q5/.test(A.phoneNote(r)) && /130 \/ 130 \/ 130 ₾/.test(A.phoneNote(r)), A.phoneNote(r));
  assert.strictEqual(A.titleOf(r), 'Audi Q5');
});

test('უგვერდო მანქანა ტელეფონიდან, ჩართული: 1 სთ — ფასით; 5 დღე — ბარათი ფასის გარეშე; 31 დღე — არ ჩანს', () => {
  const A = api();
  const a = one(A, [AUDI(HOUR)], ON, 'audi-q5');
  assert.deepStrictEqual([a.shown, a.p1, a.name, a.year], [true, 130, 'Audi Q5', 2014]);
  const b = one(A, [AUDI(5 * DAY)], ON, 'audi-q5');
  assert.deepStrictEqual([b.shown, b.p1, b.name], [true, null, 'Audi Q5']);
  const c = one(A, [AUDI(31 * DAY)], ON, 'audi-q5');
  assert.deepStrictEqual([c.shown, c.p1, c.name], [false, null, '']);
});

test('დამალვა: ხელით — ყოველთვის; ტელეფონით — მხოლოდ ჩართულზე', () => {
  const A = api();
  assert.strictEqual(one(A, [TUCSON(9 * DAY, Object.assign({ retired: true }, hand(9 * DAY)))], OFF, 'hyundai-tucson').shown, false);
  assert.strictEqual(one(A, [TUCSON(9 * DAY, { retired: true })], OFF, 'hyundai-tucson').shown, true);
  assert.strictEqual(one(A, [TUCSON(9 * DAY, { retired: true })], ON, 'hyundai-tucson').shown, false);
});

test('სხვანაირად დაწერილი მისამართი იგივე მანქანაა, ხელით ჩაწერილი იმარჯვებს, ჩაწერა კი საიტის მისამართზე მიდის', () => {
  const A = api();
  const rows = rowsOf(A, [TUCSON(HOUR, { _slug: 'Hyundai_Tucson ', p1: 90 }), TUCSON(HOUR, Object.assign({ p1: 125 }, hand(HOUR)))], ON);
  assert.strictEqual(rows.length, 2);
  assert.strictEqual(rows[1].slug, 'hyundai-tucson');
  assert.strictEqual(rows[1].p1, 125);
});

/* ── რიცხვები და შემოწმება ──────────────────────────────────────────── */

test('parseNumber: 99,5 არის 99.5 და არა 995; გაურკვეველი — NaN', () => {
  const A = api();
  assert.strictEqual(A.parseNumber('99,5'), 99.5);
  assert.strictEqual(A.parseNumber(' 99.5 '), 99.5);
  assert.strictEqual(A.parseNumber('600,00'), 600);
  assert.strictEqual(A.parseNumber('1 200'), 1200);
  assert.strictEqual(A.parseNumber(''), null);
  ['1e3', '-10', '1,200', 'abc', '1.2.3', '12 ₾x'].forEach((s) => assert.ok(Number.isNaN(A.parseNumber(s)), s));
});

const form = (A, row, over) => Object.assign(A.formOf(row), over);

test('ზღვრები: ფასი 0–5000, დეპოზიტი 0–20000, სახელი, წელი', () => {
  const A = api();
  const rav = one(A, [], OFF, 'toyota-rav4');
  const bad = (row, over, field) => {
    const r = A.buildPayload(form(A, row, over), row, F);
    assert.ok(r.error && r.web === null, JSON.stringify(over));
    assert.strictEqual(r.field, field, JSON.stringify(over));
  };
  const good = (row, over) => { const r = A.buildPayload(form(A, row, over), row, F); assert.strictEqual(r.error, '', JSON.stringify(over)); return r.web; };
  ['', '0', '0,4', '-5', '5001', '1e3', 'x'].forEach((v) => bad(rav, { p1: v }, 'p1'));
  assert.strictEqual(good(rav, { p1: '1', p7: '1', p30: '1' }).p1, 1);
  assert.strictEqual(good(rav, { p1: '5000' }).p1, 5000);
  assert.strictEqual(good(rav, { p1: '99,5', p7: '90', p30: '80' }).p1, 99.5);
  ['0', '0.4', '-10', '5001', 'x'].forEach((v) => { bad(rav, { p7: v }, 'p7'); bad(rav, { p30: v }, 'p30'); });
  ['', '-100', '20001'].forEach((v) => bad(rav, { dep: v }, 'dep'));
  assert.strictEqual(good(rav, { dep: '20000' }).dep, 20000);
  /* საიტი თავის მანქანაზე 0-ს ვერ აჩვენებს (catalogue.js overlay) — ვეუბნებით და არ ვინახავთ ტყუილს. */
  bad(rav, { dep: '0' }, 'dep');
  const own = one(A, [AUDI(HOUR, hand(HOUR))], OFF, 'audi-q5');
  assert.strictEqual(good(own, { dep: '0' }).dep, 0);
  bad(own, { name: '   ' }, 'name');
  bad(own, { year: '20175' }, 'year');
});

test('კვირის ან თვის ფასი დღიურზე მეტი — გაფრთხილება და არა აკრძალვა', () => {
  const A = api(), rav = one(A, [], OFF, 'toyota-rav4');
  assert.strictEqual(A.buildPayload(form(A, rav, {}), rav, F).warnings.length, 0);
  const r = A.buildPayload(form(A, rav, { p1: '100' }), rav, F);
  assert.strictEqual(r.error, '');
  assert.strictEqual(r.warnings.length, 2);
});

/* ── რა იწერება ─────────────────────────────────────────────────────── */

test('ცვლილების ამოცნობა: ხელუხლებელი რიგი არ ინახება', () => {
  const A = api();
  const t = one(A, [TUCSON(100 * DAY)], OFF, 'hyundai-tucson');
  assert.strictEqual(A.changedKeys(A.formOf(t), t).join(), '');
  assert.strictEqual(A.changedKeys(form(A, t, { p1: '130,0' }), t).join(), '', 'იგივე რიცხვი სხვანაირად');
  assert.strictEqual(A.changedKeys(form(A, t, { dep: '500' }), t).join(), 'dep');
  assert.strictEqual(A.changedKeys(form(A, t, { shown: false }), t).join(), 'shown');
  assert.strictEqual(A.changedKeys(form(A, t, { p1: 'abc' }), t).join(), 'p1');
});

test('ძველი ტელეფონის დოკუმენტი, შეიცვალა მხოლოდ დეპოზიტი: იწერება საიტის ფასები, მხოლოდ web-ში', () => {
  const A = api(), t = one(A, [TUCSON(117 * DAY)], OFF, 'hyundai-tucson');
  const p = A.buildPayload(form(A, t, { dep: '500' }), t, F).web;
  assert.deepStrictEqual([p.p1, p.p7, p.p30, p.dep, p.retired, p.name, p.cat, p.by], [130, 117, 98, 500, false, 'Hyundai Tucson', 'suv', BY]);
  assert.ok(isTs(p.at));
  const args = A.saveArgs(p);
  assert.strictEqual(JSON.stringify(Object.keys(args[0])), '["web"]', 'ზედა დონის ველს პანელი არ წერს');
  assert.strictEqual(args[0].web, p);
  assert.strictEqual(JSON.stringify(args[1]), '{"mergeFields":["web"]}');
});

test('web ჩანაწერი: მხოლოდ მისი ცვლილება ემატება შენახულს', () => {
  const A = api(), t = one(A, [TUCSON(HOUR, web(DAY))], OFF, 'hyundai-tucson');
  const p = A.buildPayload(form(A, t, { p30: '95' }), t, F).web;
  assert.deepStrictEqual([p.p1, p.p7, p.p30, p.dep, p.retired], [120, 110, 95, 550, false]);
});

test('უგვერდო: ტელეფონის უხილავი ველი web-ში არ გადადის, ცარიელი ველი საერთოდ არ იწერება', () => {
  const A = api(), r = one(A, [AUDI(117 * DAY, { seats: 5 })], OFF, 'audi-q5');
  const p = A.buildPayload(form(A, r, { name: 'Audi Q5', p1: '140', dep: '0', shown: true }), r, F).web;
  assert.strictEqual(Object.keys(p).sort().join(), 'at,by,dep,name,p1,p30,p7,retired');
  assert.deepStrictEqual([p.name, p.p1, p.p7, p.p30, p.dep, p.retired], ['Audi Q5', 140, 140, 140, 0, false]);
});

test('ელექტრო: გარბენი იწერება, ხარჯი — არა; ბენზინი — პირიქით', () => {
  const A = api(), r = one(A, [AUDI(HOUR, hand(HOUR))], OFF, 'audi-q5');
  const ev = A.buildPayload(form(A, r, { fuel: 'electric', range: '400', l100: '7' }), r, F).web;
  assert.strictEqual(ev.range, 400);
  assert.ok(!('l100' in ev));
  const ice = A.buildPayload(form(A, r, { fuel: 'petrol', range: '400', l100: '7,5', shown: false }), r, F).web;
  assert.strictEqual(ice.l100, 7.5);
  assert.ok(!('range' in ice));
  assert.strictEqual(ice.retired, true);
});

test('შენახული გარბენი და ხარჯი არ იკარგება, თუ პატრონმა არ შეცვალა — რა საწვავიც არ უნდა იყოს', () => {
  const A = api();
  const car = (over) => one(A, [Object.assign({ _slug: 'audi-q5' }, web(DAY, Object.assign({ name: 'Audi Q5' }, over)))], OFF, 'audi-q5');
  ['phev', 'hybrid', 'petrol', 'electric', undefined].forEach((fuel) => {
    const r = car({ fuel, range: 60, l100: 5.5 });
    const p = A.buildPayload(form(A, r, { p1: '125' }), r, F).web;
    assert.deepStrictEqual([p.range, p.l100], [60, 5.5], String(fuel));
    assert.ok(A.specShown('range', form(A, r, {}), r) && A.specShown('l100', form(A, r, {}), r), 'რაც ინახება, ის ჩანს კიდეც');
  });
  /* საწვავის შეცვლაც სხვის ველს არ შლის; თვითონ ველის გასუფთავება — შლის. */
  let r = car({ fuel: 'petrol', l100: 7 });
  assert.strictEqual(A.buildPayload(form(A, r, { fuel: 'electric', range: '400' }), r, F).web.l100, 7);
  r = car({ fuel: 'phev', range: 60 });
  assert.ok(!('range' in A.buildPayload(form(A, r, { range: '' }), r, F).web));
  /* ახალი დატენვადი ჰიბრიდი: ორივე ველი. */
  r = car({});
  const p = A.buildPayload(form(A, r, { fuel: 'phev', range: '60', l100: '2' }), r, F).web;
  assert.deepStrictEqual([p.range, p.l100], [60, 2]);
});

test('შენახული, პატრონის მიერ უცვლელი მნიშვნელობა შენახვას არ აჩერებს და არ იცვლება', () => {
  const A = api();
  const r = one(A, [AUDI(HOUR, { year: 0, engine: 1.998, p7: 43.333 })], ON, 'audi-q5');
  const res = A.buildPayload(form(A, r, { p1: '125' }), r, F);
  assert.strictEqual(res.error, '');
  assert.deepStrictEqual([res.web.p1, res.web.p7, res.web.year, res.web.engine], [125, 43.333, 0, 1.998]);
  assert.strictEqual(A.buildPayload(form(A, r, { year: '20175' }), r, F).field, 'year', 'შეცვლილი ისევ მოწმდება');
});

test('შენახული მახასიათებელი, რომელიც რიცხვი არ არის: უცვლელი ისე რჩება, NaN არასოდეს იწერება', () => {
  const A = api();
  const r = one(A, [AUDI(HOUR, { seats: '5+', bags: NaN, l100: '7.5' })], ON, 'audi-q5');
  const res = A.buildPayload(form(A, r, { p1: '125' }), r, F);
  assert.strictEqual(res.error, '');
  assert.strictEqual(res.web.seats, '5+');
  assert.strictEqual(res.web.l100, 7.5, 'რიცხვად ჩაწერილი ტექსტი ისევ რიცხვია');
  assert.ok(!('bags' in res.web), 'NaN-ის შესანახი არაფერია');
  assert.ok(!Object.keys(res.web).some((k) => Number.isNaN(res.web[k])), JSON.stringify(res.web));
  assert.strictEqual(A.buildPayload(form(A, r, { seats: '7' }), r, F).web.seats, 7, 'შეცვლილი იწერება');
  assert.strictEqual(A.buildPayload(form(A, r, { seats: '6+' }), r, F).field, 'seats', 'შეცვლილი ისევ მოწმდება');
  assert.ok(!('seats' in A.buildPayload(form(A, r, { seats: '' }), r, F).web), 'გასუფთავებული იშლება');
});

test('წაშლის კითხვა საიტს მხოლოდ მაშინ ახსენებს, როცა მანქანა იქ ჩანს', () => {
  const A = api();
  const ask = (docs, s) => A.deleteQuestion(one(A, docs, s, 'audi-q5'));
  assert.ok(!/საიტიდან/.test(ask([AUDI(DAY)], OFF)) && /Audi Q5/.test(ask([AUDI(DAY)], OFF)), ask([AUDI(DAY)], OFF));
  assert.ok(/საიტიდან/.test(ask([AUDI(DAY, web(HOUR))], OFF)));
});

test('შენახვის ტექსტი სიმართლეს ამბობს', () => {
  const A = api();
  const page = A.savedText(one(A, [TUCSON(HOUR, web(DAY, { retired: true }))], OFF, 'hyundai-tucson'));
  assert.strictEqual(page, '✓ შენახულია. მანქანა აღარ ჩანს მთავარ გვერდზე და ავტოპარკში; მის საკუთარ გვერდზე წერია, რომ მიუწვდომელია, და საიტიდან მისი დაჯავშნა აღარ შეიძლება. ' +
    'მარშრუტებისა და „მანქანის ქირაობის" გვერდებზე და მოგზაურობის დამგეგმავში მისი სახელი და ფასი ჯერ ისევ ჩანს.');
  assert.ok(/საიტზე აღარ ჩანს/.test(A.savedText(one(A, [AUDI(HOUR, web(DAY, { retired: true }))], OFF, 'audi-q5'))));
  assert.ok(/ახალი მონაცემები/.test(A.savedText(one(A, [TUCSON(HOUR, web(DAY))], OFF, 'hyundai-tucson'))));
  assert.ok(/ტელეფონის აპის მონაცემებს/.test(A.savedText(one(A, [TUCSON(HOUR, web(DAY))], ON, 'hyundai-tucson'))));
});

test('ტელეფონის უმოქმედო უგვერდო მანქანა ცალკე ჯგუფშია', () => {
  const A = api(), group = (docs, s, slug) => A.groupOf(one(A, docs, s, slug));
  assert.strictEqual(group([TUCSON(HOUR)], OFF, 'hyundai-tucson'), 'site');
  assert.strictEqual(group([AUDI(HOUR)], OFF, 'audi-q5'), 'idle');
  assert.strictEqual(group([AUDI(HOUR)], ON, 'audi-q5'), 'own');
  assert.strictEqual(group([AUDI(40 * DAY)], ON, 'audi-q5'), 'idle');
  assert.strictEqual(group([AUDI(HOUR, web(DAY, { retired: true }))], OFF, 'audi-q5'), 'own', 'პატრონის დამალული მანქანა არ უნდა დაიკარგოს');
});

test('კონფლიქტი: web.at ან updatedAt შეიცვალა, გაჩნდა ან გაქრა', () => {
  const A = api(), seen = TUCSON(DAY, web(DAY));
  assert.strictEqual(A.conflict(seen, TUCSON(DAY, web(DAY))), false);
  assert.strictEqual(A.conflict(null, null), false);
  assert.strictEqual(A.conflict(seen, TUCSON(HOUR, web(DAY))), true, 'ტელეფონმა გამოაქვეყნა');
  assert.strictEqual(A.conflict(seen, TUCSON(DAY, web(HOUR))), true, 'სხვა ფანჯარამ შეინახა');
  assert.strictEqual(A.conflict(seen, TUCSON(DAY)), true);
  assert.strictEqual(A.conflict(null, seen), true);
  assert.strictEqual(A.conflict(seen, null), true);
});

/* ── web შრე: წესის თითო სტრიქონი ───────────────────────────────────── */

test('web + გამორთული ⇒ ხელით, თუნდაც ტელეფონმა მერე გამოაქვეყნოს', () => {
  const A = api(), r = one(A, [TUCSON(0, web(40 * DAY))], OFF, 'hyundai-tucson');
  assert.strictEqual(prices(r), '120/110/90/550');
  assert.strictEqual(A.sourceLabel(r), 'ხელით');
  assert.ok(/ტელეფონში: 100 \/ 100 \/ 100 ₾/.test(A.phoneNote(r)) && !/გადაწერა/.test(A.phoneNote(r)), A.phoneNote(r));
});

test('web.retired + გამორთული ⇒ დამალული რჩება ტელეფონის retired:false-ის მერეც', () => {
  const A = api(), r = one(A, [TUCSON(0, Object.assign({ retired: false }, web(DAY, { retired: true })))], OFF, 'hyundai-tucson');
  assert.strictEqual(r.shown, false);
  assert.strictEqual(prices(r), '120/110/90/550');
});

test('web + ჩართული + ტელეფონი ახალი ⇒ ტელეფონის მნიშვნელობა; ხელით შეტანილი ტექსტად ჩანს და ↩ აქვს', () => {
  const A = api(), r = one(A, [TUCSON(HOUR, web(DAY))], ON, 'hyundai-tucson');
  assert.strictEqual(prices(r), '100/100/100/600');
  assert.strictEqual(A.sourceLabel(r), 'ტელეფონი');
  assert.ok(/120 \/ 110 \/ 90 ₾/.test(A.phoneNote(r)) && /არ იყენებს/.test(A.phoneNote(r)), A.phoneNote(r));
  assert.strictEqual(A.canReset(r), true);
  const old = one(A, [TUCSON(73 * HOUR, web(9 * DAY))], ON, 'hyundai-tucson');
  assert.strictEqual(prices(old), '130/117/98/600', '72 საათის წესი');
});

test('web + ჩართული + ტელეფონი ძველი ⇒ ხელით', () => {
  const A = api(), r = one(A, [TUCSON(9 * DAY, web(DAY))], ON, 'hyundai-tucson');
  assert.deepStrictEqual([prices(r), A.sourceLabel(r)], ['120/110/90/550', 'ხელით']);
});

test('მხოლოდ web ⇒ ხელით ორივე მდგომარეობაში, სახელიც და მახასიათებელიც', () => {
  const A = api();
  [OFF, ON].forEach((s) => {
    const r = one(A, [Object.assign({ _slug: 'audi-q5' }, web(400 * DAY, { name: 'Audi Q5', seats: 5 }))], s, 'audi-q5');
    assert.deepStrictEqual([r.shown, r.p1, r.name, r.seats, A.sourceLabel(r), A.phoneNote(r)], [true, 120, 'Audi Q5', 5, 'ხელით', '']);
  });
});

test('web at-ის გარეშე ⇒ არ ითვლება', () => {
  const A = api(), r = one(A, [TUCSON(HOUR, web(DAY, { at: undefined }))], OFF, 'hyundai-tucson');
  assert.deepStrictEqual([prices(r), A.sourceLabel(r)], ['130/117/98/600', 'ტელეფონი — საიტი არ იყენებს']);
});

test('ძველი ფორმის ხელით ჩანაწერი ისევ ხელითაა, შენახვა კი web-ს წერს', () => {
  const A = api(), t = one(A, [TUCSON(DAY, Object.assign({ p1: 125, p7: 115, p30: 95, dep: 500 }, hand(DAY)))], OFF, 'hyundai-tucson');
  assert.strictEqual(A.sourceLabel(t), 'ხელით');
  const p = A.buildPayload(form(A, t, { p1: '126' }), t, F).web;
  assert.deepStrictEqual([p.p1, p.p7, p.p30, p.dep], [126, 115, 95, 500]);
});

test('↩ მხოლოდ ველს შლის და მხოლოდ ხელით შეტანილზეა; „წაშლა" — უგვერდოზე', () => {
  const A = api();
  const can = (docs, s, slug) => { const r = one(A, docs, s, slug); return [A.canReset(r), A.canDelete(r)].join(); };
  assert.strictEqual(can([], OFF, 'hyundai-tucson'), 'false,false');
  assert.strictEqual(can([TUCSON(DAY)], OFF, 'hyundai-tucson'), 'false,false', 'საიტი უკვე საწყისს აჩვენებს');
  assert.strictEqual(can([TUCSON(DAY)], ON, 'hyundai-tucson'), 'false,false', 'ტელეფონის დოკუმენტს პანელი არ შლის');
  assert.strictEqual(can([TUCSON(DAY, web(DAY))], OFF, 'hyundai-tucson'), 'true,false');
  assert.strictEqual(can([TUCSON(DAY, hand(DAY))], OFF, 'hyundai-tucson'), 'true,false');
  assert.strictEqual(can([AUDI(DAY, web(DAY))], OFF, 'audi-q5'), 'true,true');
  assert.strictEqual(can([Object.assign({ _slug: 'audi-q5' }, web(DAY))], OFF, 'audi-q5'), 'false,true');
  assert.strictEqual(JSON.stringify(A.resetFields(TUCSON(DAY, web(DAY)), F)), '{"web":{"__del":true}}');
  /* ძველი ფორმა: ხელის ნიშანი webAt-ია — ტელეფონის ველებს აქაც არ ვეხებით. */
  assert.strictEqual(JSON.stringify(A.resetFields(TUCSON(DAY, hand(DAY)), F)), '{"web":{"__del":true},"webAt":{"__del":true}}');
});

test('↩-ის მერე: რას აჩვენებს საიტი', () => {
  const A = api();
  const after = (docs, s) => A.afterReset(one(A, docs, s, 'hyundai-tucson'), s, NOW);
  assert.strictEqual(prices(after([TUCSON(DAY, web(DAY))], OFF)), '130/117/98/600');
  assert.strictEqual(prices(after([TUCSON(HOUR, web(DAY))], ON)), '100/100/100/600');
  const empty = one(A, [{ _slug: 'hyundai-tucson' }], OFF, 'hyundai-tucson');
  assert.strictEqual(A.sourceLabel(empty), 'საიტის ფასი', '↩-ის მერე დარჩენილი ცარიელი დოკუმენტი არაფერია');
  assert.strictEqual(A.phoneNote(empty), '');
});

/* ── დანარჩენი ──────────────────────────────────────────────────────── */

test('რა ჩანს ტელეფონის სიაში და რას შეცვლიდა ჩართვა', () => {
  const A = api();
  const list = A.phoneList(CFG.cars, [TUCSON(HOUR), AUDI(5 * DAY), AUDI(40 * DAY, { _slug: 'kia-optima', name: 'Kia Optima' }),
    AUDI(HOUR, Object.assign({ _slug: 'ford-fusion', name: 'Ford Fusion' }, hand(HOUR)))], NOW);
  assert.strictEqual(list.map((x) => x.name).join(), 'Hyundai Tucson,Audi Q5,Kia Optima', 'ხელით ჩაწერილი ტელეფონისა აღარ არის');
  const mine = A.phoneList(CFG.cars, [TUCSON(HOUR, web(DAY))], NOW)[0];
  assert.deepStrictEqual([mine.p1, mine.changes], [100, true], 'ჩართვა ხელით შეტანილს ტელეფონისას ანაცვლებს');
  const kept = A.phoneList(CFG.cars, [TUCSON(DAY, web(HOUR))], NOW)[0];
  assert.strictEqual(kept.changes, false);
  assert.ok(/ხელით/.test(kept.effect), kept.effect);
  assert.strictEqual(list[0].p1, 100);
  assert.ok(/ამ ფასით/.test(list[0].effect), list[0].effect);
  assert.ok(/ფასის გარეშე/.test(list[1].effect), list[1].effect);
  assert.ok(/არ გამოჩნდება/.test(list[2].effect), list[2].effect);
});

test('ახალი მანქანის მისამართი: იგივე ფორმა, რასაც ტელეფონის აპი იღებს', () => {
  const A = api();
  assert.strictEqual(A.slugify('Mercedes-Benz ML350'), 'mercedes-benz-ml350');
  assert.strictEqual(A.slugify('  Kia  EV6 '), 'kia-ev6');
  assert.strictEqual(A.slugify('Škoda Octavia'), 'skoda-octavia');
  const existing = ['toyota-rav4'];
  assert.strictEqual(A.slugError('kia-ev6', existing), '');
  ['toyota-rav4', 'კია', '_probe', 'a'.repeat(81), '5', 'x5', 'vw', '123', ''].forEach((s) => assert.ok(A.slugError(s, existing), s));
});

test('შეცდომები ქართულად და ტექნიკური ტექსტის გარეშე', () => {
  const A = api();
  assert.strictEqual(A.errorText({ code: 'permission-denied' }), 'ამ ანგარიშს ადმინისტრატორის უფლება არ აქვს.');
  assert.ok(/არ ვიცით, შეინახა თუ არა ცვლილება/.test(A.errorText({ code: 'timeout' })));
  const odd = A.errorText({ code: 'aborted', message: 'Transaction aborted' });
  assert.ok(/[ა-ჰ]/.test(odd) && !/Transaction/.test(odd), odd);
});

test('ორი დაწერილობა: პანელი იმავე დოკუმენტს აჩვენებს, რასაც საიტი, და ტყუპს ასახელებს', () => {
  const A = api();
  const old = TUCSON(100 * HOUR, { p1: 90 }), loose = TUCSON(HOUR, { _slug: 'Hyundai_Tucson', p1: 80 });
  [[old, loose], [loose, old]].forEach((docs) => {
    const r = rowsOf(A, docs, ON).filter((x) => x.slug === 'hyundai-tucson')[0];
    assert.strictEqual(r.p1, 80);
    assert.strictEqual(r.exact, old, 'შენახვა ზუსტ მისამართზე მიდის');
  });
  const EV = (ago, id, p1) => ({ _slug: id, name: 'Kia EV6', p1, updatedAt: iso(ago) });
  const rows = rowsOf(A, [EV(5 * HOUR, 'Kia_EV6', 200), EV(HOUR, 'kia-ev6', 210)], ON).filter((x) => !x.inYaml);
  assert.strictEqual(rows.length, 2, 'ორივე ჩანს — ზედმეტს პატრონი თვითონ წაშლის');
  const of = (id) => rows.filter((x) => x.slug === id)[0];
  assert.ok(A.phoneNote(of('Kia_EV6')).includes('kia-ev6'), A.phoneNote(of('Kia_EV6')));
  assert.ok(!/მეორედაც/.test(A.phoneNote(of('kia-ev6'))));
});

/* ── პანელი თავის გვერდზე: ნამდვილი სკრიპტი პატარა DOM-ითა და ყალბი Firestore-ით ──
   მხოლოდ ის, რასაც admin-fleet.js იყენებს: innerHTML-ის გარჩევა, [attr], .class,
   ტეგის სელექტორები, ხის მოძრაობა. */
const VOID = { input: 1, br: 1 };
class Node {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.kids = []; this.parentNode = null; this.text = null; }
  get children() { return this.kids; }
  set innerHTML(html) {
    this.kids = [];
    let at = this;
    for (const m of String(html).matchAll(/<\/(\w+)>|<(\w+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>|([^<]+)/g)) {
      if (m[1]) { while (at !== this && at.tag !== m[1]) at = at.parentNode; if (at !== this) at = at.parentNode; continue; }
      const n = new Node(m[2] || '#text');
      if (m[4]) n.text = unesc(m[4]);
      else for (const a of m[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) n.attrs[a[1]] = unesc(a[2] || '');
      at.appendChild(n);
      if (m[2] && !VOID[m[2]]) at = n;
    }
  }
  get textContent() { return this.text !== null ? this.text : this.kids.map((k) => k.textContent).join(''); }
  set textContent(v) { this.kids = []; const t = new Node('#text'); t.text = String(v); this.appendChild(t); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  all() { return this.kids.reduce((o, k) => (k.tag === '#text' ? o : o.concat(k, k.all())), []); }
  is(sel) {
    return sel.split(',').some((one) => {
      const parts = one.trim().split(/\s+/), last = parts.pop();
      const ok = (last.match(/^\w+|\.[\w-]+|\[[^\]]+\]/g) || []).every((p) => {
        if (p[0] === '.') return (this.attrs.class || '').split(/\s+/).includes(p.slice(1));
        if (p[0] !== '[') return this.tag === p;
        const m = p.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
        return m[1] in this.attrs && (m[2] === undefined || this.attrs[m[1]] === m[2]);
      });
      return ok && (!parts.length || (!!this.parentNode && !!this.parentNode.closest(parts.join(' '))));
    });
  }
  querySelectorAll(sel) { return this.all().filter((n) => n.is(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  closest(sel) { let n = this; while (n && !n.is(sel)) n = n.parentNode; return n; }
  appendChild(n) { return this.insertBefore(n, null); }
  insertBefore(n, ref) { n.remove(); const i = ref ? this.kids.indexOf(ref) : this.kids.length; this.kids.splice(i, 0, n); n.parentNode = this; return n; }
  remove() { if (this.parentNode) { this.parentNode.kids.splice(this.parentNode.kids.indexOf(this), 1); this.parentNode = null; } }
  replaceWith(n) { this.parentNode.insertBefore(n, this); this.remove(); }
  get nextSibling() { return this.parentNode.kids[this.parentNode.kids.indexOf(this) + 1] || null; }
  get classList() {
    const has = (c) => this.is('.' + c), set = (c, on) => { this.attrs.class = (this.attrs.class || '').split(/\s+/).filter((x) => x && x !== c).concat(on ? c : []).join(' '); };
    return { contains: has, toggle: (c, on) => set(c, on === undefined ? !has(c) : on), add: (c) => set(c, true), remove: (c) => set(c, false) };
  }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  get value() {
    if ('value' in this.attrs) return this.attrs.value;
    if (this.tag !== 'select') return '';
    const o = this.querySelector('[selected]') || this.querySelector('option');
    return o ? o.attrs.value : '';
  }
  set value(v) { this.attrs.value = String(v); }
  get offsetParent() { return this.parentNode; }
  focus() {} scrollIntoView() {}
}
['checked', 'disabled', 'hidden', 'open'].forEach((k) => Object.defineProperty(Node.prototype, k, {
  get() { return k in this.attrs; }, set(v) { if (v) this.attrs[k] = ''; else delete this.attrs[k]; } }));
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
/* `store` — fleet/*; h.hang = true: ტრანზაქცია პასუხს არ აბრუნებს. */
async function panel(store) {
  const root = new Node('main'), timers = [], on = {}, asked = [];
  const h = { root, store, asked, hang: false, answer: true, leave: on, writes: [], signedOut: 0 };
  const snap = (id) => ({ id, exists: () => !!store[id], data: () => store[id] });
  const D = {
    collection: (_d, n) => n, query: (c) => c, limit() {}, doc: (_d, _c, id) => id,
    serverTimestamp: () => ({ seconds: Math.floor(Date.now() / 1000) }), deleteField: () => ({ __del: true }),
    getDocsFromServer: (c) => Promise.resolve(c === 'fleet' ? Object.keys(store).map(snap) : []),
    getDocFromServer: (id) => (h.offline ? new Promise(() => {}) : Promise.resolve(snap(id))),
    runTransaction(_db, body) {
      if (h.hang) return new Promise(() => {});
      return body({ get: (id) => Promise.resolve(snap(id)),
        set(id, data, opt) { h.writes.push({ id, data, opt }); store[id] = opt ? Object.assign({}, store[id], data) : data; },
        update(id, data) { h.writes.push({ id, data, update: true }); store[id] = Object.assign({}, store[id]); Object.keys(data).forEach((k) => { if (data[k] && data[k].__del) delete store[id][k]; }); }, delete(id) { delete store[id]; } });
    },
  };
  const sandbox = { window: { FH_FLEET_ADMIN: CFG, confirm(t) { asked.push(t); return h.answer; }, alert() {}, addEventListener(t, fn) { on[t] = fn; } },
    document: { getElementById: () => root, createElement: (t) => new Node(t) }, console,
    setTimeout(fn, ms) { const t = { fn, ms }; timers.push(t); return t; }, clearTimeout(t) { if (timers.includes(t)) timers.splice(timers.indexOf(t), 1); } };
  vm.createContext(sandbox);
  vm.runInContext(read('admin-common.js'), sandbox);
  const user = { uid: 'u', email: 'a@b.ge' };
  sandbox.window.FH_ADMIN.boot = () => Promise.resolve({ D, db: {}, auth: {}, A: { onAuthStateChanged(_a, cb) { cb(user); }, signOut() { h.signedOut += 1; } } });
  vm.runInContext(read('admin-fleet.js'), sandbox);
  await settle();
  h.card = (slug) => root.querySelector('[data-slug="' + slug + '"]');
  h.field = (slug, name) => h.card(slug).querySelector('[name="' + name + '"]');
  h.type = (slug, name, v) => { const el = h.field(slug, name); el.value = v; h.card(slug).oninput({ target: el }); };
  h.press = async (el) => { assert.ok(!el.disabled, 'ღილაკი გათიშულია'); el.onclick({ preventDefault() { h.stopped = true; } }); await settle(); };
  h.save = (slug) => h.press(h.card(slug).querySelector('[data-save]'));
  h.msg = (slug) => h.card(slug).querySelector('[data-msg]').textContent;
  h.toggle = () => root.querySelector('[data-live]');
  h.expire = async (ms) => { timers.filter((t) => t.ms === ms).forEach((t) => { timers.splice(timers.indexOf(t), 1); t.fn(); }); await settle(); };
  h.unload = () => { const ev = { asked: false, preventDefault() { ev.asked = true; } }; on.beforeunload(ev); return ev.asked; };
  return h;
}
const RAV = 'toyota-rav4', TUC = 'hyundai-tucson';

test('გვერდი: ერთი მანქანის შენახვა დანარჩენების აკრეფილს არ ეხება', async () => {
  const h = await panel({});
  h.type(RAV, 'p1', '150'); h.type(TUC, 'p7', '111');
  await h.save(RAV);
  assert.strictEqual(h.writes.length, 1);
  assert.strictEqual(h.writes[0].id, RAV);
  assert.strictEqual(JSON.stringify(h.writes[0].opt), '{"mergeFields":["web"]}');
  assert.strictEqual(h.writes[0].data.web.p1, 150);
  assert.ok(h.msg(RAV).startsWith('✓ შენახულია'), h.msg(RAV));
  assert.strictEqual(h.field(RAV, 'p1').value, '150');
  assert.strictEqual(h.card(RAV).querySelector('[data-save]').disabled, true, 'შესანახი აღარაფერია');
  assert.strictEqual(h.field(TUC, 'p7').value, '111', 'სხვა რიგის აკრეფილი რჩება');
  assert.strictEqual(h.card(TUC).querySelector('[data-save]').disabled, false);
});

test('გვერდი: პასუხი 15 წამში არ მოვიდა — ქართული შეცდომა, ღილაკი და აკრეფილი რჩება', async () => {
  const h = await panel({});
  h.type(RAV, 'p1', '150'); h.hang = true;
  await h.save(RAV);
  assert.strictEqual(h.msg(RAV), 'ინახება…');
  assert.strictEqual(h.field(RAV, 'p1').disabled, true);
  assert.strictEqual(h.toggle().disabled, true, 'შენახვისას გადამრთველი გათიშულია');
  await h.expire(15000);
  assert.ok(h.msg(RAV).startsWith('პასუხი არ მოვიდა. არ ვიცით'), h.msg(RAV));
  assert.ok(!/არ შეინახა/.test(h.msg(RAV)), 'რაც არ ვიცით, იმას არ ვამტკიცებთ');
  assert.strictEqual(h.field(RAV, 'p1').value, '150');
  assert.strictEqual(h.toggle().disabled, false);
  h.hang = false;
  await h.save(RAV);
  assert.strictEqual(h.store[RAV].web.p1, 150, 'მეორე ცდა გადის');
});

test('გვერდი: შეუნახავი ცვლილებით გასვლა ჯერ კითხულობს', async () => {
  const h = await panel({});
  assert.strictEqual(h.unload(), false, 'არაფერი შეცვლილა');
  h.type(RAV, 'p1', '150');
  assert.strictEqual(h.unload(), true);
  h.answer = false;
  const link = h.root.querySelector('.admin-tools a'), reload = h.root.querySelector('[data-refresh]');
  await h.press(link);
  assert.strictEqual(h.stopped, true, '„არა" — გვერდზე ვრჩებით');
  assert.ok(h.asked[0].includes('Toyota RAV4'), h.asked[0]);
  await h.press(reload);
  await h.press(h.root.querySelector('[data-out]'));
  assert.strictEqual(h.signedOut, 0);
  assert.strictEqual(h.field(RAV, 'p1').value, '150');
  h.answer = true;
  await h.press(reload);
  assert.strictEqual(h.field(RAV, 'p1').value, '145', '„დიახ" — სია თავიდან ჩაიტვირთა');
  h.type(RAV, 'p1', '150'); h.stopped = false;
  await h.press(h.root.querySelector('.admin-tools a'));
  assert.strictEqual(h.stopped, false);
  assert.strictEqual(h.unload(), false, 'ბრაუზერი მეორედ აღარ კითხულობს');
});

test('გვერდი: გადამრთველი წერს მხოლოდ _settings-ს, მკაცრი boolean-ით, და აკრეფილს ინახავს', async () => {
  const phone = { name: 'Hyundai Tucson', p1: 100, p7: 90, p30: 80, dep: 500, updatedAt: iso(HOUR) };
  const h = await panel({ [TUC]: phone });
  assert.strictEqual(h.field(TUC, 'p1').value, '130', 'გამორთული: საიტის ფასი');
  h.type(RAV, 'p1', '150');
  h.answer = false;
  await h.press(h.toggle());
  assert.strictEqual(h.writes.length, 0, '„არა" — არაფერი იწერება');
  assert.ok(h.asked[0].includes('1 მანქანა'), h.asked[0]);
  h.answer = true;
  await h.press(h.toggle());
  assert.deepStrictEqual([h.writes.length, h.writes[0].id, h.writes[0].opt], [1, '_settings', undefined]);
  assert.strictEqual(h.writes[0].data.phoneLive, true);
  assert.strictEqual(h.writes[0].data.updatedBy, BY);
  assert.strictEqual(h.toggle().getAttribute('aria-checked'), 'true');
  assert.strictEqual(h.field(TUC, 'p1').value, '100', 'ჩართული: ტელეფონის ფასი');
  assert.strictEqual(h.field(RAV, 'p1').value, '150', 'აკრეფილი რჩება');
  h.hang = true; h.offline = true;
  await h.press(h.toggle());
  await h.expire(15000); await h.expire(5000);
  assert.strictEqual(h.toggle().getAttribute('aria-checked'), 'true', 'პასუხი არ მოვიდა — ძველი მდგომარეობა');
  assert.ok(h.root.querySelector('[data-live-msg]').textContent.startsWith('პასუხი არ მოვიდა'));
  h.hang = h.offline = false;
  await h.press(h.toggle());
  assert.strictEqual(h.store._settings.phoneLive, false);
  assert.strictEqual(h.field(TUC, 'p1').value, '130');
});

test('ტექსტები: მანქანა, რომელსაც გვერდი აქვს, საიტიდან „არ ქრება" — იმალება', async () => {
  const A = api();
  const list = A.phoneList(CFG.cars, [TUCSON(HOUR, { retired: true })], NOW);
  assert.ok(/დაიმალება/.test(list[0].effect) && /დაჯავშნა აღარ შეიძლება/.test(list[0].effect) && !/საიტიდან/.test(list[0].effect), list[0].effect);
  const h = await panel({});
  assert.ok(!/საიტიდან გაქრება/.test(h.root.querySelector('.fa-help').textContent));
});

/* ── სხვა ქალაქში დატოვების საფასური ───────────────────────────────── */
const FEE = (gel, age, more) => Object.assign({ _slug: '_fees', oneWayGel: gel, updatedAt: iso(age) }, more);
const feeWeb = (gel, age) => ({ web: { oneWayGel: gel, at: iso(age), by: BY } });
const clean = (o) => JSON.parse(JSON.stringify(o));

test('საფასური: წყარო, მოქმედი თანხა და საიტის (booking.js) იგივე პასუხი', () => {
  const A = api(), w = {};
  const doc = { readyState: 'complete', querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, getElementById: () => null };
  vm.runInNewContext(read('booking.js'), { window: w, document: doc, console, setTimeout, clearTimeout });
  const rows = [[null, OFF, 'none', 0], [FEE(150, HOUR), ON, 'phone', 150], [FEE(150, 73 * HOUR), ON, 'phone-old', 0], [FEE(150, HOUR), OFF, 'phone-off', 0],
    [FEE(150, HOUR, feeWeb(80, DAY)), OFF, 'manual', 80], [FEE(150, HOUR, feeWeb(80, DAY)), ON, 'phone', 150], [FEE(150, DAY, feeWeb(80.5, HOUR)), ON, 'manual', 80.5],
    [Object.assign({ _slug: '_fees' }, feeWeb(80, 400 * DAY)), OFF, 'manual', 80], [Object.assign({ _slug: '_fees' }, feeWeb(0, DAY)), OFF, 'manual', 0],
    [FEE('150', HOUR), ON, 'none', 0], [FEE(-1, HOUR), ON, 'none', 0], [FEE(0, HOUR), ON, 'phone', 0], [FEE(100001, HOUR), ON, 'none', 0], [{ _slug: '_fees' }, ON, 'none', 0]];
  rows.forEach(([d, s, source, gel], i) => {
    const v = A.feeView(d, s, NOW);
    assert.deepStrictEqual([v.source, v.known, v.gel], [source, gel > 0, gel], String(i));
    assert.deepStrictEqual(clean(w.FH_BOOKING.oneWayFrom(d, s, NOW)), { known: v.known, gel: v.gel }, 'საიტი ' + i);
  });
  assert.strictEqual(A.feeView(null, OFF, NOW).value, '', 'ცარიელი ნული არ არის');
  assert.strictEqual(A.feeView(Object.assign({}, feeWeb(0, DAY)), OFF, NOW).value, '0');
});

test('საფასური: რა იწერება და რა — არა', () => {
  const A = api(), ok = (v) => A.feePayload(v, F);
  assert.deepStrictEqual(Object.keys(ok('150').web).sort(), ['at', 'by', 'oneWayGel']);
  assert.deepStrictEqual([ok('150').web.oneWayGel, ok('99,5').web.oneWayGel, ok('0').web.oneWayGel, ok('100000').web.oneWayGel], [150, 99.5, 0, 100000]);
  assert.ok(isTs(ok('150').web.at) && ok('150').web.by === BY);
  ['', '  ', '-1', '100001', 'abc', '1e3', '1,200', '<b>'].forEach((v) => assert.ok(ok(v).error && ok(v).web === null, v));
  assert.strictEqual(A.feeChanged('150,0', { value: '150' }), false); assert.strictEqual(A.feeChanged('', { value: '150' }), true); assert.strictEqual(A.feeChanged('0', { value: '' }), true);
});

test('`_fees` არც მანქანაა და არც ტელეფონის მანქანების სიაშია', () => {
  const A = api(), docs = [AUDI(HOUR), TUCSON(HOUR)], fees = FEE(150, HOUR, { name: 'Fees', p1: 9 });
  [ON, OFF].forEach((s) => assert.deepStrictEqual(clean(rowsOf(A, docs.concat(fees), s)), clean(rowsOf(A, docs, s))));
  assert.deepStrictEqual(clean(A.phoneList(CFG.cars, docs.concat(fees), NOW)), clean(A.phoneList(CFG.cars, docs, NOW)));
});

test('გვერდი: საფასურის შენახვა, კონფლიქტი, ↩ და შეუნახავის დაცვა', async () => {
  const h = await panel({ _fees: { oneWayGel: 200, updatedAt: iso(HOUR) } });
  const box = () => h.root.querySelector('[data-fee]'), input = () => box().querySelector('[name="oneway"]'), msg = () => box().querySelector('[data-msg]').textContent;
  const type = (v) => { input().value = v; input().oninput(); }, save = () => box().querySelector('[data-fee-save]');
  assert.ok(box().textContent.includes('სხვა ქალაქში დატოვების საფასური') && box().textContent.includes('აპი — საიტი არ იყენებს') && box().textContent.includes('აპში: 200 ₾'), box().textContent);
  assert.strictEqual(input().value, ''); assert.strictEqual(save().disabled, true); assert.strictEqual(box().querySelector('[data-fee-reset]'), null);
  assert.strictEqual(h.root.querySelector('[data-slug="_fees"]'), null);
  type('abc'); await h.press(save()); assert.strictEqual(h.writes.length, 0); assert.ok(/რიცხვი/.test(msg()));
  type('150'); assert.strictEqual(h.unload(), true, 'შეუნახავი საფასურიც იცავს გვერდს');
  await h.press(save());
  assert.strictEqual(h.writes.length, 1); assert.strictEqual(h.writes[0].id, '_fees');
  assert.strictEqual(JSON.stringify(Object.keys(h.writes[0].data)), '["web"]'); assert.strictEqual(JSON.stringify(h.writes[0].opt), '{"mergeFields":["web"]}');
  assert.strictEqual(h.store._fees.oneWayGel, 200, 'აპის ველი ხელუხლებელია');
  assert.ok(msg().includes('+150 ₾') && box().textContent.includes('ხელით'), msg()); assert.strictEqual(h.unload(), false);
  h.store._fees = Object.assign({}, h.store._fees, { updatedAt: iso(0) });      /* აპმა დაგვასწრო */
  type('170'); await h.press(save());
  assert.strictEqual(h.writes.length, 1); assert.ok(/ამასობაში შეიცვალა/.test(msg()) && msg().includes('170'), msg());
  h.answer = false; await h.press(box().querySelector('[data-fee-reset]')); assert.strictEqual(h.writes.length, 1);
  h.answer = true; await h.press(box().querySelector('[data-fee-reset]'));
  assert.ok(h.writes[1].update && JSON.stringify(h.writes[1].data) === '{"web":{"__del":true}}' && !('web' in h.store._fees));
  assert.strictEqual(input().value, ''); assert.ok(msg().startsWith('✓'), msg());
  h.hang = true; type('90'); await h.press(save()); await h.expire(15000);
  assert.ok(msg().startsWith('პასუხი არ მოვიდა') && input().value === '90', msg());
  h.hang = false;
  await h.press(h.toggle()); assert.strictEqual(input().value, '90', 'გადამრთველი აკრეფილს არ შლის'); assert.ok(box().textContent.includes('+200 ₾'));
});

(async function () {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('  ✓ ' + name); }
    catch (e) { failed += 1; console.log('  ✗ ' + name + '\n      ' + e.message); }
  }
  console.log(failed ? `\n${failed} / ${tests.length} ჩავარდა` : `\nყველა ${tests.length} გავიდა`);
  process.exit(failed ? 1 : 0);
})();
