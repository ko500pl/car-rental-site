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
   (და manual/fresh, თუ აქვს) მთელ ცხრილზე მასთან მოწმდება. */
const IMPLS = {
  'admin-fleet.js': PANEL,
  /* booking.js-ის შერწყმის მერე აქ ერთი სტრიქონი ემატება. */
};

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
      if (I.manual) same(label + ' · ' + name + ' manual', I.manual(mine), SITE.manual(seen));
      if (I.fresh) [PRICE, CARD].forEach((ms) => same(label + ' · ' + name + ' fresh ' + ms / HOUR + 'h', I.fresh(mine, ms, cfg), SITE.fresh(seen, ms, cfg)));
    });
    const price = SITE.fresh(seen, PRICE, cfg), card = SITE.fresh(seen, CARD, cfg);

    /* რიგი, რომელსაც პატრონი ხედავს: გვერდიანი მანქანა… */
    const page = PANEL.mergeRows([BUILT], [Object.assign({ _slug: BUILT.slug }, doc)], cfg, Date.now())[0];
    const hidden = !!seen.retired && (SITE.manual(seen) || !!(cfg && cfg.phoneLive === true));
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

console.log(failed ? `\n${failed} / ${checked} ჩავარდა` : `\nყველა ${checked} გავიდა`);
process.exit(failed ? 1 : 0);
