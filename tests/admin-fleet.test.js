/* admin-fleet.js — სუფთა ლოგიკის შემოწმება ბრაუზერისა და Firebase-ის გარეშე.
   ═══════════════════════════════════════════════════════════════════════

   პანელი წყვეტს, რა ჩაიწერება fleet/{slug}-ში — ანუ რას ნახავს კლიენტი
   საიტზე. ამიტომ წმინდა ფუნქციები window.FH_FLEET_ADMIN_API-ზეა გამოტანილი
   და აქ იმავე მნიშვნელობებით მოწმდება, რაც დიზაინშია.

     1. YAML და Firestore ერთ სიაშია, YAML-ის რიგით, მერე სხვები სახელით; _probe არა
     2. წყარო: ტელეფონი / ხელით / YAML, ძველი, დამალული
     3. დეპოზიტი ყოველთვის იწერება (ტელეფონის dep:0 „ჩაშენებულს" ნიშნავს)
     4. p7/p30 ცარიელი → p1; ცარიელი ადგილები → deleteField
     5. ელექტრო: range იწერება, l100 იშლება; ბენზინი — პირიქით
     6. p1 ნული → შეცდომა, არაფერი იწერება
     7. slug: წარმოება, არსებულის უარყოფა, ქართულის უარყოფა
     8. უფლების გარეშე — ტექსტი FIREBASE.md-ს ასახელებს */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const SRC = fs.readFileSync(__dirname + '/../static/admin-fleet.js', 'utf8');

const CFG = {
  firebase: { apiKey: 'x', projectId: 'p' },
  cars: [
    { slug: 'toyota-rav4', name: 'Toyota RAV4', cat: 'suv', p1: 145, p7: 130, p30: 109, dep: 600 },
    { slug: 'hyundai-tucson', name: 'Hyundai Tucson', cat: 'suv', p1: 130, p7: 117, p30: 98, dep: 600 },
  ],
  cats: { economy: 'ეკონომი', suv: 'კროსოვერი / SUV', business: 'ბიზნესი', offroad: '4x4', minivan: 'მინივენი', van: 'ვენი' },
  specs: { gear: { automatic: 'ავტომატი', manual: 'მექანიკა' }, fuel: { petrol: 'ბენზინი', electric: 'ელექტრო' }, drive: { awd: 'სრული' } },
  labels: {},
};

function api() {
  const sandbox = { window: { FH_FLEET_ADMIN: CFG }, document: { getElementById: function () { return null; } }, console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return sandbox.window.FH_FLEET_ADMIN_API;
}

const NOW = Date.now();
const iso = (msAgo) => new Date(NOW - msAgo).toISOString();
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
const F = { serverTimestamp: () => ({ __ts: true }), deleteField: () => ({ __del: true }) };
const isTs = (v) => v && v.__ts === true;
const isDel = (v) => v && v.__del === true;

const tests = [];
function test(name, fn) { tests.push([name, fn]); }

test('YAML და Firestore ერთ სიაშია, YAML-ის რიგით, მერე სხვები სახელით; _probe არა', () => {
  const A = api();
  const rows = A.mergeRows(CFG.cars, [
    { _slug: 'audi-q5', name: 'Audi Q5', p1: 130, updatedAt: iso(HOUR), webAt: null },
    { _slug: '_probe', updatedAt: iso(HOUR) },
    { _slug: 'hyundai-tucson', name: 'Hyundai Tucson', p1: 100, dep: 0, updatedAt: iso(HOUR), webAt: null },
  ], NOW);
  assert.strictEqual(rows.map((r) => r.slug).join(','), 'toyota-rav4,hyundai-tucson,audi-q5');
  const tucson = rows[1];
  assert.strictEqual(tucson.p1, 100, 'Firestore-ის ფასი YAML-ისას ფარავს');
  assert.strictEqual(tucson.dep, 0);
  assert.strictEqual(tucson.hasDoc, true);
  assert.strictEqual(tucson.inYaml, true);
  assert.strictEqual(rows[0].p1, 145);
  assert.strictEqual(rows[0].hasDoc, false);
  assert.strictEqual(rows[2].inYaml, false);
});

test('წყარო: ტელეფონი / ხელით / YAML, ძველი, დამალული', () => {
  const A = api();
  const rows = A.mergeRows(CFG.cars, [
    { _slug: 'hyundai-tucson', p1: 100, updatedAt: iso(5 * DAY), webAt: null },
    { _slug: 'audi-q5', name: 'Audi Q5', p1: 130, updatedAt: iso(5 * DAY), webAt: iso(5 * DAY) },
    { _slug: 'kia-optima', name: 'Kia Optima', p1: 70, retired: true, updatedAt: iso(HOUR), webAt: iso(HOUR) },
    { _slug: 'ford-fusion', name: 'Ford Fusion', p1: 43, updatedAt: iso(HOUR), webAt: iso(2 * HOUR) },
  ], NOW);
  const by = {}; rows.forEach((r) => { by[r.slug] = r; });
  assert.strictEqual(by['toyota-rav4'].source, 'yaml');
  assert.strictEqual(A.sourceLabel(by['toyota-rav4']), 'საიტი (YAML)');
  assert.strictEqual(by['hyundai-tucson'].source, 'phone');
  assert.strictEqual(by['hyundai-tucson'].stale, true);
  assert.ok(/^ტელეფონი · \d{1,2} [ა-ჰ]{3} · ძველი$/.test(A.sourceLabel(by['hyundai-tucson'])), A.sourceLabel(by['hyundai-tucson']));
  assert.strictEqual(by['audi-q5'].source, 'manual');
  assert.strictEqual(by['audi-q5'].stale, false, 'ხელით ჩაწერილი არ ლპება');
  assert.ok(/^ხელით · \d{1,2} [ა-ჰ]{3} \d{2}:\d{2}$/.test(A.sourceLabel(by['audi-q5'])), A.sourceLabel(by['audi-q5']));
  assert.strictEqual(by['kia-optima'].retired, true);
  assert.ok(/ · დამალული$/.test(A.sourceLabel(by['kia-optima'])));
  assert.strictEqual(by['ford-fusion'].source, 'phone', 'webAt < updatedAt — ტელეფონმა გადაწერა');
});

test('დეპოზიტი ყოველთვის იწერება', () => {
  const A = api();
  const row = A.mergeRows(CFG.cars, [], NOW)[0]; // rav4, yaml, dep 600
  const r = A.buildPayload({ p1: '145', p7: '', p30: '', dep: '', units: '', cat: 'suv', name: 'Toyota RAV4', shown: true }, row, F);
  assert.strictEqual(r.error, '');
  assert.strictEqual(r.fields.dep, 600, 'ცარიელი ველი = რიგის დეპოზიტი, არა deleteField და არა 0');
  assert.strictEqual(typeof r.fields.dep, 'number');
});

test('p7/p30 ცარიელი → p1; ცარიელი ადგილები → deleteField; დროის ნიშნები', () => {
  const A = api();
  const row = A.mergeRows(CFG.cars, [], NOW)[0];
  const r = A.buildPayload({ p1: '150', p7: '', p30: '', dep: '500', units: '', cat: 'suv', name: 'Toyota RAV4', shown: true,
                             seats: '', bags: '', clear: '', engine: '', year: '', gear: '', fuel: '', drive: '', l100: '', range: '' }, row, F);
  assert.strictEqual(r.error, '');
  assert.strictEqual(r.fields.p7, 150);
  assert.strictEqual(r.fields.p30, 150);
  assert.strictEqual(r.fields.units, 1);
  assert.strictEqual(r.fields.retired, false);
  assert.strictEqual(r.fields.cat, 'suv');
  assert.strictEqual(r.fields.name, 'Toyota RAV4');
  assert.ok(isTs(r.fields.updatedAt) && isTs(r.fields.webAt));
  ['seats', 'bags', 'clear', 'engine', 'year', 'gear', 'fuel', 'drive', 'l100', 'range'].forEach((k) => {
    assert.ok(isDel(r.fields[k]), k + ' უნდა იშლებოდეს');
  });
});

test('ელექტრო: range იწერება, l100 იშლება; ბენზინი — პირიქით', () => {
  const A = api();
  const row = A.mergeRows(CFG.cars, [], NOW)[0];
  const ev = A.buildPayload({ p1: '200', fuel: 'electric', range: '400', l100: '7', cat: 'suv', name: 'X', shown: true }, row, F);
  assert.strictEqual(ev.fields.range, 400);
  assert.ok(isDel(ev.fields.l100));
  const ice = A.buildPayload({ p1: '200', fuel: 'petrol', range: '400', l100: '7.5', cat: 'suv', name: 'X', shown: false }, row, F);
  assert.strictEqual(ice.fields.l100, 7.5);
  assert.ok(isDel(ice.fields.range));
  assert.strictEqual(ice.fields.retired, true);
});

test('p1 ნული → შეცდომა, არაფერი იწერება', () => {
  const A = api();
  const row = A.mergeRows(CFG.cars, [], NOW)[0];
  const r = A.buildPayload({ p1: '0', cat: 'suv', name: 'X', shown: true }, row, F);
  assert.ok(r.error, 'შეცდომა უნდა იყოს');
  assert.strictEqual(r.fields, null);
  const u = A.buildPayload({ p1: '100', units: '0', cat: 'suv', name: 'X', shown: true }, row, F);
  assert.ok(u.error);
});

test('slug: წარმოება, არსებულის უარყოფა, ქართულის უარყოფა', () => {
  const A = api();
  assert.strictEqual(A.slugify('Mercedes-Benz ML350'), 'mercedes-benz-ml350');
  assert.strictEqual(A.slugify('  Kia  EV6 '), 'kia-ev6');
  const existing = new Set(['toyota-rav4']);
  assert.strictEqual(A.slugError('toyota-rav4', existing), 'მისამართი უკვე არსებობს');
  assert.strictEqual(A.slugError('kia-ev6', existing), '');
  assert.ok(A.slugError('კია', existing));
  assert.ok(A.slugError('_probe', existing));
  assert.ok(A.slugError('a'.repeat(81), existing));
});

test('უფლების გარეშე — ტექსტი FIREBASE.md-ს ასახელებს', () => {
  const A = api();
  assert.strictEqual(A.errorText({ code: 'permission-denied' }), 'ამ ანგარიშს წერის უფლება არ აქვს — იხ. FIREBASE.md, adminUids');
  assert.strictEqual(A.errorText({ code: 'unavailable' }), 'ქსელი არ არის — სცადეთ თავიდან');
  assert.strictEqual(A.errorText({ message: 'boom' }), 'boom');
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
