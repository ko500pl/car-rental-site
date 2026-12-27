/* პანელი და საიტი ერთ ნდობის წესს უნდა იყენებდნენ.
   ═══════════════════════════════════════════════════════════════════════

   catalogue.js წყვეტს, რას ხედავს კლიენტი; admin-fleet.js იმავეს უნდა
   ეუბნებოდეს პატრონს. ფაილები ცალკე იტვირთება და წესი ორივეგან წერია — აქ
   ყველა კომბინაცია (ასაკი × webAt × retired × phoneLive) ორივეს ერთდროულად
   ეკითხება. ერთის შეცვლა მეორის გარეშე ამ ტესტს აგდებს. */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const read = (f) => fs.readFileSync(__dirname + '/../static/' + f, 'utf8');
function load(files) {
  const sandbox = { window: {}, document: { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} }, console, setTimeout, clearTimeout };
  vm.createContext(sandbox);
  files.forEach((f) => vm.runInContext(read(f), sandbox));
  return sandbox.window;
}
const SITE = load(['catalogue.js']).FH_CATALOGUE_API;
const PANEL = load(['admin-common.js', 'admin-fleet.js']).FH_FLEET_ADMIN_API;
/* ვინც ამ წესს ცალკე წერს. SITE ეტალონია; აქ დამატებული ყველა `layered`
   და manual, fresh, hidden, slugKey მთელ ცხრილზე მასთან მოწმდება. */
const RULE = ['layered', 'manual', 'fresh', 'hidden', 'slugKey', 'pick'];
const IMPLS = {
  'catalogue.js': SITE,
  'admin-fleet.js': PANEL,
  'booking.js': load(['booking.js']).FH_BOOKING,
};

/* აკლია ერთი ფუნქცია მაინც — ცხრილი მას ვეღარ ადარებს, ამიტომ ეს თავიდანვე ვარდება. */
Object.keys(IMPLS).forEach((name) => RULE.forEach((fn) => assert.strictEqual(typeof IMPLS[name][fn], 'function', name + ': ' + fn + ' არ არის ექსპორტირებული')));

const HOUR = 3600 * 1000, DAY = 24 * HOUR, PRICE = 72 * HOUR, CARD = 30 * DAY;
const NOW = Date.now();
const iso = (ago) => new Date(NOW - ago).toISOString();
const BUILT = { slug: 'hyundai-tucson', name: 'Hyundai Tucson', cat: 'suv', p1: 130, p7: 117, p30: 98, dep: 600 };

const updated = { '1h': iso(HOUR), '71h': iso(71 * HOUR), '73h': iso(73 * HOUR), '29d': iso(29 * DAY), '31d': iso(31 * DAY), 'none': undefined, 'broken': 'x' };
const web = {
  'no webAt': () => undefined, 'webAt = updatedAt': (u) => u,
  'webAt later': () => iso(0), 'webAt earlier': () => iso(400 * DAY), 'webAt broken': () => 'x',
};
const settings = {
  'no _settings': null, 'no field': {}, 'false': { phoneLive: false },
  '"true"': { phoneLive: 'true' }, '1': { phoneLive: 1 }, 'true': { phoneLive: true },
};

let checked = 0, failed = 0;
function same(label, a, b) {
  checked += 1;
  try { assert.strictEqual(a, b); }
  catch (e) { failed += 1; if (failed < 15) console.log('  ✗ ' + label + ' — საიტი: ' + b + ', პანელი: ' + a); }
}

/* პანელის შრე. Firestore-ის დრო ორივეგან ISO სტრიქონადაა გახსნილი. */
const VALUES = { name: 'W', cat: 'suv', p1: 120, p7: 110, p30: 95, dep: 550, seats: 5 };
const layer = {
  'no web': () => undefined,
  'web newer': () => Object.assign({ retired: false, at: iso(0), by: 'a' }, VALUES),
  'web = updatedAt': (u) => Object.assign({ retired: false, at: u, by: 'a' }, VALUES),
  'web older': () => Object.assign({ retired: false, at: iso(400 * DAY), by: 'a' }, VALUES),
  'web newer, retired': () => Object.assign({ at: iso(0) }, VALUES, { retired: true }),
  'web older, retired': () => Object.assign({ at: iso(400 * DAY) }, VALUES, { retired: true }),
  'web without at': () => Object.assign({}, VALUES),
  'web.at broken': () => Object.assign({ at: 'x' }, VALUES),
  'web is text': () => 'x',
  'web is null': () => null,
};
/* პასუხი, რომელიც სკრიპტებს არ ეკითხება: წესი პირდაპირ ნედლ დოკუმენტზე, როგორც
   გეგმაში წერია. სამივე ერთნაირად შეცდომით — ეს ცხრილი მაინც დაიჭერს. */
function wantHidden(doc, cfg) {
  const on = !!cfg && cfg.phoneLive === true, u = Date.parse(doc.updatedAt);
  const at = doc.web && typeof doc.web === 'object' ? Date.parse(doc.web.at) : NaN;
  if (!isNaN(at) && !(on && u > at)) return doc.web.retired === true;
  const byHand = !isNaN(Date.parse(doc.webAt)) && !isNaN(u) && Date.parse(doc.webAt) >= u;
  return (byHand || on) && doc.retired === true;
}
const flat = (v) => JSON.stringify(v && Object.keys(v).sort().map((k) => [k, v[k]]));

Object.keys(updated).forEach((u) => Object.keys(web).forEach((w) => [undefined, false, true].forEach((retired) => Object.keys(layer).forEach((l) => [true, false].forEach((phone) => {
  /* phone = false: დოკუმენტში მხოლოდ web არის (პანელში შექმნილი მანქანა). */
  if (!phone && (u !== 'none' || w !== 'no webAt' || retired !== undefined)) return;
  const doc = phone ? { p1: 100, p7: 90, p30: 80, dep: 500, name: 'X', updatedAt: updated[u], webAt: web[w](updated[u]), retired } : {};
  const map = layer[l](updated[u]);
  if (map !== undefined) doc.web = map;
  const at = [phone ? u : 'web only', w, 'retired=' + retired, l].join(' · ');
  Object.keys(settings).forEach((s) => {
    const cfg = settings[s], label = at + ' · ' + s;
    const seen = SITE.layered(doc, cfg);
    Object.keys(IMPLS).forEach((name) => {
      const I = IMPLS[name];
      const mine = I.layered(doc, cfg);
      same(label + ' · ' + name + ' layered', flat(mine), flat(seen));
      same(label + ' · ' + name + ' hidden', I.hidden(mine, cfg), wantHidden(doc, cfg));
      same(label + ' · ' + name + ' manual', I.manual(mine), SITE.manual(seen));
      [PRICE, CARD].forEach((ms) => same(label + ' · ' + name + ' fresh ' + ms / HOUR + 'h', I.fresh(mine, ms, cfg), SITE.fresh(seen, ms, cfg)));
    });
    const price = SITE.fresh(seen, PRICE, cfg), card = SITE.fresh(seen, CARD, cfg);

    /* რიგი, რომელსაც პატრონი ხედავს: გვერდიანი მანქანა… */
    const page = PANEL.mergeRows([BUILT], [Object.assign({ _slug: BUILT.slug }, doc)], cfg, Date.now())[0];
    const hidden = wantHidden(doc, cfg);
    same(label + ' · გვერდიანი ჩანს', page.shown, !hidden);
    if (page.shown) same(label + ' · გვერდიანის ფასი', page.p1, price ? seen.p1 : 130);
    /* …და უგვერდო. */
    const own = PANEL.mergeRows([], [Object.assign({ _slug: 'audi-q5' }, doc)], cfg, Date.now())[0];
    if (!own) { same(label + ' · რიგის გარეშე არც საიტზეა', card, false); return; }
    same(label + ' · უგვერდო ჩანს', own.shown, card);
    if (own.shown) same(label + ' · უგვერდოს ფასი', own.p1, price ? seen.p1 : null);
  });
})))));

/* ცხრილი ბრმად არ უნდა ემთხვეოდეს: წესის ოთხი საყრდენი ეტალონზეც მოწმდება. */
const doc = (phoneAgo, webAgo) => ({ p1: 100, updatedAt: iso(phoneAgo), web: Object.assign({ at: iso(webAgo) }, VALUES) });
same('გამორთული: web იმარჯვებს ახალ ტელეფონზეც', SITE.layered(doc(0, 9 * DAY), null).p1, 120);
same('ჩართული: ახალი ტელეფონი იმარჯვებს', SITE.layered(doc(0, 9 * DAY), { phoneLive: true }).p1, 100);
same('ჩართული: ახალი web იმარჯვებს', SITE.layered(doc(9 * DAY, 0), { phoneLive: true }).p1, 120);
const T = iso(HOUR);
same('ჩართული, ერთი და იგივე დრო: web იმარჯვებს', SITE.layered({ p1: 100, updatedAt: T, web: Object.assign({ at: T }, VALUES) }, { phoneLive: true }).p1, 120);
same('ჩართული: web-ის დოკუმენტი ხელითაა', SITE.manual(SITE.layered(doc(9 * DAY, 0), { phoneLive: true })), true);

/* slugKey და hidden — ხელით დაწერილი პასუხებით, სამივე ფაილში. */
Object.keys(IMPLS).forEach((name) => {
  const I = IMPLS[name], ON = { phoneLive: true };
  [['toyota-corolla', 'toyota-corolla'], ['Toyota_Corolla', 'toyota-corolla'], [' TOYOTA  corolla ', 'toyota-corolla'], ['toyota_-_corolla', 'toyota-corolla'],
    ['toyota-corola', 'toyota-corola'], ['toyotacorolla', 'toyotacorolla'], ['', ''], [5, '5']]
    .forEach(([from, to]) => same(name + ' slugKey ' + JSON.stringify(from), I.slugKey(from), to));
  same(name + ' hidden: დოკუმენტი არ არის', I.hidden(null, ON), false);
  same(name + ' hidden: ხელით', I.hidden({ retired: true, webAt: T, updatedAt: T }, null), true);
  same(name + ' hidden: ტელეფონი, გამორთული', I.hidden({ retired: true, updatedAt: T }, null), false);
  same(name + ' hidden: ტელეფონი, ჩართული', I.hidden({ retired: true, updatedAt: T }, ON), true);
  same(name + ' hidden: ძველი ტელეფონი, ჩართული', I.hidden({ retired: true, updatedAt: iso(400 * DAY) }, ON), true);
  same(name + ' hidden: არ არის დამალული', I.hidden({ retired: false, webAt: T, updatedAt: T }, ON), false);
});

/* pick — ერთი მანქანის რამდენიმე დოკუმენტიდან რომელი მოქმედებს: ვისაც ნდობის წესი
   ენდობა; ორივეს — უფრო ახალი. ყოველი წყვილი ორივე რიგით. */
const P = (id, h, more) => Object.assign({ _slug: id, p1: 100, updatedAt: iso(h * HOUR) }, more);
const M = (id, h, more) => P(id, h, Object.assign({ webAt: iso(h * HOUR) }, more));
const ON = { phoneLive: true };
const PAIRS = [
  ['ჩართული, ორი ახალი ტელეფონი: უფრო ახალი', ON, P('A', 2), P('B', 1), 'B'],
  ['ჩართული, 73-საათიანი და ახალი', ON, P('A', 73), P('B', 1), 'B'],
  ['ჩართული, ძველი ხელით და ახალი ტელეფონი: უფრო ახალი', ON, M('A', 100), P('B', 1), 'B'],
  ['ჩართული, ხელით უფრო ახალია', ON, M('A', 1), P('B', 2), 'A'],
  ['ჩართული, ძველი ხელით და 80-საათიანი ტელეფონი: ფასს მხოლოდ ხელისას ვენდობით', ON, M('A', 1000), P('B', 80), 'A'],
  ['ჩართული, უფასო ახალი და ფასიანი ძველი', ON, P('A', 2), P('B', 1, { p1: 0 }), 'A'],
  ['ჩართული, 10 და 40 დღის: ბარათი', ON, P('A', 240), P('B', 960), 'A'],
  ['ჩართული, ახალი „მოხსნილია" ძველ ფასს ფარავს', ON, P('A', 2), P('B', 1, { retired: true }), 'B'],
  ['ჩართული, ძველი „მოხსნილია" ახალ ფასს არ ფარავს', ON, P('A', 1), P('B', 2, { retired: true }), 'A'],
  ['გამორთული: ტელეფონს არ ვუსმენთ', null, M('A', 1000), P('B', 1), 'A'],
  ['გამორთული, ორი ხელით: უფრო ახალი', null, M('A', 1000), M('B', 1), 'B'],
  ['თანაბარია: საიტის დაწერილობა', ON, P('A', 1, { updatedAt: T }), P('toyota', 1, { updatedAt: T }), 'toyota'],
  ['თანაბარია, საიტზე არ არის: ყოველთვის ერთი და იგივე', ON, P('A', 1, { updatedAt: T }), P('B', 1, { updatedAt: T }), 'A'],
];
Object.keys(IMPLS).forEach((name) => {
  PAIRS.forEach(([label, cfg, a, b, want]) => [[a, b], [b, a]].forEach((list) =>
    same(name + ' pick: ' + label, (IMPLS[name].pick(list, cfg, 'toyota') || {})._slug, want)));
  same(name + ' pick: ცარიელი', IMPLS[name].pick([], ON, 'toyota'), null);
});

console.log(failed ? `\n${failed} / ${checked} ჩავარდა` : `\nყველა ${checked} გავიდა`);
process.exit(failed ? 1 : 0);
