/* static/admin-rates.js: მანქანის დღევანდელი უმცირესი ტარიფი საიტის ნდობის წესით.
   შედეგი agent.js-ის fleetOf-ს ედარება, რომელიც თვითონ ნამდვილ /fleet/-თანაა შედარებული. */
const assert = require('assert'), fs = require('fs'), vm = require('vm');
const src = (f) => fs.readFileSync(__dirname + '/../static/' + f, 'utf8');
const touched = [], doc = new Proxy({ readyState: 'complete' }, { get: (t, k) => { if (k in t) return t[k]; touched.push(String(k)); return () => null; } });
function load(files, document) { const w = {}, sb = { window: w, document, console, setTimeout, clearTimeout, fetch: () => { touched.push('fetch'); } }; vm.createContext(sb); files.forEach((f) => vm.runInContext(src(f), sb)); return w; }
const HOUR = 3600e3, ago = (h) => new Date(Date.now() - h * HOUR).toISOString();
const W = load(['catalogue.js', 'admin-common.js', 'agent-math.js', 'admin-rates.js'], doc), R = W.FH_RATES;
const plainDoc = { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
const AG = load(['booking.js', 'admin-common.js', 'agent-math.js', 'agent.js'], plainDoc).FH_AGENT;
const enc = (v) => (v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : typeof v === 'number' ? { doubleValue: v } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v });
const BUILT = { 'toyota-corolla': { name: 'C', p1: 100, p7: 90, p30: 80, dep: 0 }, 'hyundai-tucson': { name: 'T', p1: 130, p7: 120, p30: 100, dep: 0 } };
const web = (o) => ({ web: Object.assign({ at: ago(2000), by: 'panel' }, o) });
const DOCS = { 'Toyota_Corolla': { p1: 95, p7: 85, p30: 75, updatedAt: ago(2) }, 'hyundai-tucson': web({ p1: 110, p7: 105, p30: 95 }), 'kia-rio': web({ p1: 70, p7: 65, p30: 50 }), onlyp1: web({ p1: 60 }), gone: web({ p1: 60, retired: true }),
  stale: { p1: 50, updatedAt: ago(73) }, edge: { p1: 51, updatedAt: ago(71) }, dead: { p1: 50, updatedAt: ago(800) }, zero: web({ p1: 0 }), _probe: { p1: 1, updatedAt: ago(0) } };
const tests = {
  'catalogue.js ამ გვერდებზე მხოლოდ წესს აძლევს: არც DOM, არც ქსელი, არც FH_CFG'() {
    assert.strictEqual(typeof W.FH_CATALOGUE_API.layered, 'function'); assert.deepStrictEqual(touched, []); assert.ok(!('FH_CFG' in W));
  },
  'უმცირესი ტარიფი ზუსტად იმ ფასიდან, რასაც საიტი აჩვენებს'() {
    for (const phone of [true, false]) for (const retired of [false, true]) {
      const docs = Object.assign({}, DOCS, { _settings: { phoneLive: phone } }, retired ? { 'toyota-corolla': web({ p1: 1, retired: true, at: ago(0) }) } : {});
      const prices = R.make({ 'toyota-corolla': 80, 'hyundai-tucson': 100 }, docs), raw = Object.entries(docs).map(([id, f]) => ({ name: 'x/fleet/' + id, fields: enc(f).mapValue.fields })), list = AG.fleetOf(BUILT, raw).list;
      const want = (slug) => { const c = list.find((x) => x.slug === slug); return c && c.price ? Math.min(c.price.p1, c.price.p7, c.price.p30) : 0; };
      Object.keys(BUILT).concat(Object.keys(DOCS).filter((k) => !/^(_|Toyota)/.test(k)), 'nothing', 'constructor').forEach((s) => assert.strictEqual(prices.least(s), want(s), [phone, retired, s].join()));
    }
    const on = R.make({ 'toyota-corolla': 80 }, Object.assign({ _settings: { phoneLive: true } }, DOCS)); assert.strictEqual(on.least('toyota-corolla'), 75); assert.strictEqual(on.least('Toyota_Corolla'), 75); assert.strictEqual(on.least('stale'), 0); assert.strictEqual(on.least('kia-rio'), 50);
  },
  'SDK-ის Timestamp იგივეა, რაც ტექსტი'() { const t = (h) => ({ toDate: () => new Date(Date.now() - h * HOUR) }); assert.strictEqual(R.make({}, { a: { web: { at: t(5000), p1: 9 } } }).least('a'), 9); assert.strictEqual(R.make({}, { _settings: { phoneLive: true }, a: { p1: 9, updatedAt: t(73) }, b: { p1: 9, updatedAt: t(71) } }).least('a'), 0); },
  'საფასური: იგივე პასუხი, რასაც დიალოგი იძლევა'() {
    const B = load(['booking.js'], plainDoc).FH_BOOKING, t = (h) => ({ toDate: () => new Date(Date.now() - h * HOUR) }), iso = (d) => JSON.parse(JSON.stringify(d, (k, v) => (v && v.toDate ? v.toDate().toISOString() : v)));
    const docs = [undefined, {}, { oneWayGel: 150, updatedAt: t(2) }, { oneWayGel: 150, updatedAt: t(73) }, { oneWayGel: 150, updatedAt: t(2), web: { oneWayGel: 80, at: t(9) } }, { oneWayGel: 150, updatedAt: t(9), web: { oneWayGel: 80.5, at: t(2) } }, { web: { oneWayGel: 0, at: t(2) } }, { oneWayGel: '150', updatedAt: t(2) }, { oneWayGel: 100001, updatedAt: t(2) }, { oneWayGel: 150, updatedAt: t(2), retired: true }];
    for (const s of [undefined, { phoneLive: false }, { phoneLive: true }]) docs.forEach((d, i) => assert.strictEqual(JSON.stringify(R.fee(Object.assign({}, s ? { _settings: s } : {}, d ? { _fees: d } : {}))), JSON.stringify(B.oneWayFrom(d ? iso(d) : null, s || null)), i + JSON.stringify(s)));
  },
  'შედარება გაყიდვის ვადის ტარიფს ეხება და არა უმცირესს'() {
    const f = (o) => ({ car: web(o) }), low = (fleet, days, std) => R.check({ carSlug: 'car', start: '2027-03-01', end: new Date(Date.parse('2027-03-01') + days * 864e5).toISOString().slice(0, 10), days, stdGel: std }, R.make({}, fleet)).warnings;
    const P = f({ p1: 100, p7: 90, p30: 60 }), w = low(P, 3, 180);         /* ნამდვილი სტანდარტული 300: ყალბი 180 საკომისიოს 30-დან 78-მდე ზრდიდა */
    assert.strictEqual(w.length, 1); assert.ok(w[0].includes('300 ₾'), w[0]);
    for (const [days, rate] of [[1, 100], [6, 100], [7, 90], [29, 90], [30, 60], [45, 60]]) { assert.strictEqual(low(P, days, rate * days).length, 0, days); assert.strictEqual(low(P, days, rate * days - 1).length, 1, days); }
    assert.strictEqual(low(f({ p1: 100 }), 30, 2999).length, 1); assert.strictEqual(low(f({ p1: 100, p7: 80 }), 30, 2400).length, 0); assert.strictEqual(low(f({ p1: 100, p7: 80 }), 30, 2399).length, 1);
    const built = R.make({ c: { p1: 100, p7: 90, p30: 60 } }, {}); assert.strictEqual(built.tier('c', 3), 100); assert.strictEqual(built.least('c'), 60); assert.strictEqual(built.tier('zz', 3), 0);
  },
  'შემოწმება: დაბალი, დღეები, ფასი არ არის, ვერ წაიკითხა'() {
    const P = R.make({ x: 100 }, {}), s = (o) => Object.assign({ carSlug: 'x', start: '2027-01-10', end: '2027-01-13', days: 3, stdGel: 300 }, o), w = (o, p) => R.check(s(o), p || P);
    assert.strictEqual(w({}).warnings.length, 0); assert.strictEqual(w({ stdGel: 299 }).warnings.length, 1); assert.ok(/დღევანდელ/.test(w({ stdGel: 299 }).warnings[0]) && /შეცვლილიყო/.test(w({ stdGel: 299 }).warnings[0]));
    /* დღეების შემცირება ფასს ვერ მალავს */
    assert.strictEqual(w({ days: 1, stdGel: 100 }).warnings.length, 2); assert.strictEqual(w({ end: '2027-01-10', days: 1, stdGel: 100 }).warnings.length, 0); assert.strictEqual(w({ end: '2027-01-10', days: 2, stdGel: 200 }).warnings.length, 1);
    assert.ok(w({ carSlug: 'y' }).hint.includes('ფასი არ აქვს')); assert.strictEqual(w({}).hint, '');
    const F = R.make({ x: 100 }, null, true); assert.ok(w({ carSlug: 'y' }, F).hint.includes('ვერ მოხერხდა')); assert.strictEqual(w({ stdGel: 1 }, F).warnings.length, 1, 'ჩაშენებულ მანქანას ძველებურად ამოწმებს'); assert.strictEqual(w({ carSlug: 'y' }, R.make({}, null)).hint, '', 'ჯერ იტვირთება');
  },
  '`_fees` ტარიფს არ ცვლის'() {
    const d = Object.assign({ _settings: { phoneLive: true } }, DOCS), a = R.make({ x: 100 }, d), b = R.make({ x: 100 }, Object.assign({ _fees: { oneWayGel: 150, p1: 1, updatedAt: ago(1) } }, d));
    Object.keys(DOCS).concat('x', '_fees', 'fees').forEach((s) => assert.strictEqual(b.least(s), a.least(s), s)); assert.strictEqual(b.least('_fees'), 0);
  },
};
let failed = 0;
Object.keys(tests).forEach((n) => { try { tests[n](); console.log('  ✓ ' + n); } catch (e) { failed += 1; console.log('  ✗ ' + n + '\n    ' + e.message); } });
console.log(failed ? `\n${failed} ჩავარდა` : `\nყველა ${Object.keys(tests).length} გავიდა`); process.exit(failed ? 1 : 0);
