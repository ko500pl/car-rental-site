/* მგზავრობის დამგეგმავი და /app/ — „მანქანის დაჯავშნა" მიდის თუ არა სადმე.
   ═══════════════════════════════════════════════════════════════════════
   static/workspace.js-ისა და static/app-mobile.js-ის ნამდვილი ტექსტი სრულდება
   `vm`-ში, ყალბი DOM-ით. აქამდე ორივე მკვდარ მისამართზე აგზავნიდა და
   „გაიგზავნა"-ს წერდა, ამიტომ ყოველი ტესტი fetch-ს ითვლის.
     1. დამგეგმავი სტანდარტულ დიალოგს ხსნის: არჩეული მანქანა + მარშრუტი
     2. დიალოგმა დამგეგმავის თარიღები უნდა აიღოს
     3. დიალოგის გარეშე ღილაკი WhatsApp-ის ბმულია იმავე ტექსტით
     4. იგივე, როცა open() false-ს აბრუნებს
     5. /app/: „გაგზავნა" WhatsApp-ის ბმულია, მოთხოვნა არსად იგზავნება
     6. ბარათის დღეები და ჯამი = დიალოგის წესი იმავე თარიღებზე (ღამეები, მინ. 1)
     7. დამგეგმავი შენახული თარიღებით იწყებს, თუ ისინი ვარგისია
     8. ბმული შენიშვნაში გაჩერებებამდეა — 1500 სიმბოლოზე ჭრა მას არ ტეხს
     9. დამალულ მანქანას (`fh:fleet-hidden`) დამგეგმავი აღარ გვთავაზობს
    10. /app/: „+ დღე" 14 დღეზე გრძელ ტურს არ კვეცს */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const src = (name) => fs.readFileSync(__dirname + '/../static/' + name, 'utf8');

// ── ყალბი DOM ───────────────────────────────────────────────────────────
function el(id) {
  const kids = {}, attrs = {}, on = {};
  const e = {
    id: id, value: '', textContent: '', innerHTML: '', hidden: false, checked: false,
    dataset: {}, options: [], selectedIndex: 0, children: [], childNodes: [], offsetTop: 0,
    style: { setProperty() {}, removeProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    querySelector(sel) { return kids[sel] || (kids[sel] = el(sel)); },
    querySelectorAll() { return Array.from({ length: 8 }, (_, i) => kids['#' + i] || (kids['#' + i] = el('' + i))); },
    appendChild(c) { return c; }, insertBefore(c) { return c; }, removeChild() {}, remove() {},
    setAttribute(k, v) { attrs[k] = String(v); if (k === 'href') e.href = String(v); },
    getAttribute(k) { return k in attrs ? attrs[k] : null; },
    removeAttribute(k) { delete attrs[k]; },
    addEventListener(t, fn) { (on[t] = on[t] || []).push(fn); },
    removeEventListener() {}, closest() { return null; }, contains() { return false; },
    getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }; },
    focus() {}, scrollIntoView() {}, click() {},
    fire(t, ev) { (on[t] || []).forEach((fn) => fn(ev)); },
  };
  return e;
}
// Leaflet: ყველა გამოძახება თავისსავე თავს აბრუნებს.
function chain() {
  const p = new Proxy(function () {}, {
    get(_t, k) { return k === Symbol.toPrimitive ? () => 0 : (k === 'then' ? undefined : p); },
    apply() { return p; }, construct() { return p; }, set() { return true; },
  });
  return p;
}

const PTS = [
  { s: 'gergeti', n: 'გერგეტის სამება', gn: 'მცხეთა', g: 'kazbegi', la: 42.66, lo: 44.62, hh: 2, r: 4.9, t: 'x', names: [] },
  { s: 'ananuri', n: 'ანანური', gn: 'დუშეთი', g: 'kazbegi', la: 42.16, lo: 44.70, hh: 1, r: 4.7, t: 'x', names: [] },
];
const FLEET = [
  { s: 'toyota-prius', n: 'Toyota Prius', cat: 'economy', cat_n: 'x', seats: 5, price: 75, price7: 68, price30: 56, cl: 145 },
  { s: 'audi-q5', n: 'Audi Q5', cat: 'suv', cat_n: 'x', seats: 5, price: 150, price7: 140, price30: 120, cl: 200 },
];

const CARS = { 'toyota-prius': { p1: 75, p7: 68, p30: 56, dep: 300 }, 'audi-q5': { p1: 150, p7: 140, p30: 120, dep: 700 } };

function boot(file, opts) {
  opts = opts || {};
  const doc = el('document');
  const els = {}, made = [], fetched = [], store = Object.assign({}, opts.store);
  const get = (id) => els[id] || (els[id] = el(id));
  get(file === 'workspace.js' ? 'dowtransport' : 'doatransport').options = [{ text: 'მანქანა შემომთავაზეთ' }];
  const words = new Proxy({}, { get(_t, k) { return k === 'tripUrl' ? '/ka/trip/' : (typeof k === 'string' ? k : undefined); } });
  const w = {
    EXP: { pts: PTS, towns: [{ s: 'town:tbilisi', n: 'თბილისი', k: 'city', t: '', la: 41.7, lo: 44.8, names: [] }], chunks: {} },
    PLANNER_DATA: { fleet: (opts.fleet || FLEET).slice(), standardTours: opts.tours || [] },
    DOWT: words, DOAT: words, TRIPT: words, WX: null, L: chain(), innerWidth: 390,
    FH_CFG: Object.assign({ whatsapp: '995597555565', cars: Object.assign({}, CARS) }, opts.cfg), addEventListener() {}, matchMedia() { return { matches: false, addEventListener() {} }; },
  };
  Object.keys(opts.page || {}).forEach((id) => Object.assign(get(id), opts.page[id]));
  if (opts.booking) w.FH_BOOKING = opts.booking;
  if (opts.hidden) w.FH_CATALOGUE_API = { hiddenSlugs: () => opts.hidden };
  const sandbox = Object.assign(w, {
    document: {
      getElementById: get, documentElement: Object.assign(el('html'), { dir: opts.dir || 'ltr' }), body: el('body'), head: el('head'),
      createElement: (t) => { const e = el(t); made.push(e); return e; }, createDocumentFragment: () => el('frag'), createTextNode: () => el('t'),
      querySelector: () => null, querySelectorAll: () => [], addEventListener: doc.addEventListener, dispatchEvent() {},
    },
    location: { href: 'https://rentup.ge/ka/map/', origin: 'https://rentup.ge', hostname: 'rentup.ge', search: '', hash: opts.hash || '' },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } },
    navigator: {}, history: { replaceState() {} }, console: console,
    fetch(url, o) { fetched.push((o && o.method || 'GET') + ' ' + url); return new Promise(function () {}); },
    AbortController: AbortController, URLSearchParams: URLSearchParams, CustomEvent: function () {},
    setTimeout() { return 0; }, clearTimeout() {}, setInterval() { return 0; }, clearInterval() {},
    requestAnimationFrame() { return 0; }, MutationObserver: undefined,
  });
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src(file), sandbox);
  return { w: sandbox, doc: doc, made: made, $: get, store: store, posts: () => fetched.filter((u) => /^POST|netlify/i.test(u)) };
}

/* დაჭერა [data-dow-book] ბმულზე ისე, როგორც ბრაუზერი აკეთებს. */
function pressBook(p) {
  const a = el('book');
  a.href = '/ka/contact/';
  a.setAttribute('data-dow-book', '');
  a.closest = (sel) => (sel.indexOf('data-dow-book') >= 0 ? a : null);
  const ev = { target: a, stopped: false, preventDefault() { this.stopped = true; } };
  p.$('dow').fire('click', ev);
  a.stopped = ev.stopped;
  return a;
}

const tests = [];
const test = (n, fn) => tests.push([n, fn]);

test('დამგეგმავი სტანდარტულ დიალოგს ხსნის არჩეული მანქანითა და მარშრუტით', () => {
  const calls = [];
  const p = boot('workspace.js', { booking: { open(o) { calls.push(o); return true; } } });
  assert.strictEqual(p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri', 'gergeti'], { days: 3 }), true);
  const a = pressBook(p);
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].car, 'toyota-prius');
  assert.ok(calls[0].notes.includes('ანანური') && calls[0].notes.includes('გერგეტის სამება'), calls[0].notes);
  assert.ok(calls[0].notes.includes('3 day'), calls[0].notes);
  assert.ok(calls[0].notes.includes('https://rentup.ge/ka/trip/#trip='), calls[0].notes);
  assert.strictEqual(a.stopped, true, 'დიალოგი გაიხსნა — ბმული აღარსად უნდა წავიდეს');
  assert.strictEqual(a.href, '/ka/contact/', 'WhatsApp-ის ბმული ანალიტიკაში ყალბ შეხებად ჩაითვლებოდა');
  assert.deepStrictEqual(p.posts(), []);
});

test('დიალოგი დამგეგმავის თარიღებით იხსნება', () => {
  let seen = null;
  const p = boot('workspace.js', { booking: { open() { seen = p.store['fh-rental-dates']; return true; } } });
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri', 'gergeti'], { days: 3 });
  pressBook(p);
  const d = JSON.parse(seen);
  assert.strictEqual((Date.parse(d.end) - Date.parse(d.start)) / 864e5, 2);
  // ერთდღიანი ტური: ქირა ერთ ღამეზე ნაკლები არ არის, დასასრულს დიალოგი ირჩევს.
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 1 });
  pressBook(p);
  assert.strictEqual(JSON.parse(seen).end, '');
});

[['დიალოგის გარეშე', undefined], ['open() false-ს აბრუნებს', { open() { return false; } }]].forEach(([name, booking]) => {
  test(name + ': ღილაკი WhatsApp-ის ბმულია იმავე ტექსტით, მოთხოვნა არ იგზავნება', () => {
    const p = boot('workspace.js', { booking: booking });
    p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri', 'gergeti'], { days: 3 });
    const a = pressBook(p);
    assert.ok(a.href.startsWith('https://wa.me/995597555565?text='), a.href);
    const text = decodeURIComponent(a.href.split('?text=')[1]);
    assert.ok(text.includes('Toyota Prius') && text.includes('ანანური') && text.includes('3 day'), text);
    assert.strictEqual(a.target, '_blank');
    assert.strictEqual(a.rel, 'noopener');
    assert.strictEqual(a.stopped, false, 'ბმულმა თავად უნდა იმუშაოს');
    assert.deepStrictEqual(p.posts(), []);
  });
});

test('/app/: „გაგზავნა" WhatsApp-ის ბმულია და არაფერი იგზავნება', () => {
  const p = boot('app-mobile.js', { hash: '#trip=' + encodeURIComponent('ananuri,gergeti;d=3') });
  p.$('doabook').onclick();
  const a = p.$('doabksend');
  assert.ok(a.href.startsWith('https://wa.me/995597555565?text='), a.href);
  const text = decodeURIComponent(a.href.split('?text=')[1]);
  assert.ok(text.includes('Toyota Prius') && text.includes('ანანური') && text.includes('3 day'), text);
  assert.strictEqual(a.onclick, undefined, 'ბმულმა თავად უნდა იმუშაოს');
  assert.deepStrictEqual(p.posts(), []);
  assert.strictEqual(p.store['do-bk-sent'], undefined);
});

// ── ქირის დღეები ───────────────────────────────────────────────────────
const plus = (ymd, n) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);
const YEAR = new Date().getFullYear() + 1;
const saved = (start, end) => ({ store: { 'fh-rental-dates': JSON.stringify({ start: start, end: end }) } });
/* რას უჩვენებს დიალოგი: თარიღებს იღებს როგორც sourceDates (ცარიელი
   დასასრული → მომდევნო დღე) და ითვლის ღამეებს, როგორც quoteFor. */
function dialogDays(p) {
  const d = JSON.parse(p.store['fh-rental-dates']);
  return Math.round((Date.parse(d.end || plus(d.start, 1)) - Date.parse(d.start)) / 864e5);
}
const card = (p) => p.$('dowcar').querySelector('.dow-car-p').textContent;

[[2, 1, 75], [1, 1, 75], [3, 2, 150], [8, 7, 476], [7, 6, 450]].forEach(([tour, days, total]) => {
  test(tour + '-დღიანი ტური: ბარათზე ' + days + ' ქირის დღე და ' + total + ' ₾, როგორც დიალოგში', () => {
    const p = boot('workspace.js', Object.assign(saved(YEAR + '-05-10', ''), { booking: { open() { return true; } } }));
    p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri', 'gergeti'], { days: tour });
    pressBook(p);
    assert.strictEqual(dialogDays(p), days);
    const rate = total / days;
    assert.ok(card(p).startsWith(rate + ' ₾ / day1 · ' + days + ' ' + (days === 1 ? 'day1' : 'day') + ' · sum ' + total + ' ₾'), card(p));
    assert.ok(p.$('dowmctatxt').textContent.endsWith(' · ' + total + ' ₾'), p.$('dowmctatxt').textContent);
  });
});

test('სეზონი ჯამში ითვლება და ბარათი მცდარ გამრავლებას არ წერს', () => {
  // 30 ივნისი → 3 ივლისი: 3 ღამე, აქედან 2 პიკური. 225 + 15% × 150 = 247.5 → 248.
  const p = boot('workspace.js', Object.assign(saved(YEAR + '-06-30', ''), { cfg: { season: { peakMonths: [7, 8], peakPercent: 15 } } }));
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 4 });
  assert.ok(card(p).startsWith('3 day · sum 248 ₾'), card(p));
});

test('ცოცხალი ფასი ბარათსაც იმავე ციფრს აძლევს, რასაც დიალოგს', () => {
  const p = boot('workspace.js', saved(YEAR + '-05-10', ''));
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 3 });
  p.w.FH_CFG.cars['toyota-prius'] = { p1: 80, p7: 70, p30: 60, dep: 300 };
  p.doc.fire('fh:live-availability', {});
  assert.ok(card(p).includes('sum 160 ₾'), card(p));
});

test('/app/: ქირის დღეები იმავე წესით ითვლება', () => {
  const p = boot('app-mobile.js', { hash: '#trip=' + encodeURIComponent('ananuri,gergeti;s=' + YEAR + '-05-10;d=2') });
  assert.strictEqual(p.$('doacarprice').textContent, '1 day · 75 ₾');
  const q = boot('app-mobile.js', { cfg: { season: { peakMonths: [7, 8], peakPercent: 15 } },
    hash: '#trip=' + encodeURIComponent('ananuri;s=' + YEAR + '-06-30;d=4') });
  assert.strictEqual(q.$('doacarprice').textContent, '3 day · 248 ₾');
  // 30 დღიდან თვის ტარიფია, და ბარათი მას ასახელებს.
  const m = boot('app-mobile.js', { hash: '#trip=' + encodeURIComponent('ananuri,gergeti;s=' + YEAR + '-05-10;d=2') });
  m.$('doaend').value = YEAR + '-06-24';
  m.$('doaend').onchange.call(m.$('doaend'));
  assert.strictEqual(m.$('doacarprice').textContent, '45 day · 2520 ₾');
  assert.ok(m.$('doacartiers').textContent.includes('30+: 56 ₾'), m.$('doacartiers').textContent);
});

test('დამგეგმავი შენახული თარიღებით იწყებს', () => {
  let p = boot('workspace.js', saved(YEAR + '-05-10', YEAR + '-05-14'));
  assert.strictEqual(p.$('dowstart').value, YEAR + '-05-10');
  assert.strictEqual(p.$('dowend').value, YEAR + '-05-14');
  assert.strictEqual(p.$('dowdays').textContent, '5 day');
  // დამგეგმავის ერთდღიანი ჩანაწერი: დასასრული ცარიელია.
  p = boot('workspace.js', saved(YEAR + '-05-10', ''));
  assert.strictEqual(p.$('dowend').value, YEAR + '-05-10');
  // თვეზე გრძელი ქირა: კლიენტის დასასრული არ იკვეცება.
  p = boot('workspace.js', saved(YEAR + '-05-01', YEAR + '-06-15'));
  assert.strictEqual(p.$('dowend').value, YEAR + '-06-15');
});

test('თვეზე გრძელი ქირა: დღეების მთვლელი და ბმული ნამდვილ რიცხვს წერს', () => {
  const p = boot('workspace.js', saved(YEAR + '-05-01', YEAR + '-06-15'));
  assert.strictEqual(p.$('dowdays').textContent, '46 day');
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 3 });
  p.$('dowend').value = YEAR + '-06-15';
  p.$('dowend').onchange.call(p.$('dowend'));
  assert.strictEqual(p.$('dowend').value, YEAR + '-06-15', 'კლიენტის თარიღი არ იკვეცება');
  assert.strictEqual(p.$('dowdays').textContent, '46 day');
  assert.ok(decodeURIComponent(p.$('dowtrip').href).includes(';d=46;'), p.$('dowtrip').href);
  assert.ok(card(p).includes('45 day · sum 2520 ₾'), card(p));
  p.$('dowdaysplus').onclick();
  assert.strictEqual(p.$('dowend').value, YEAR + '-06-16');
  // იგივე ბმული დამგეგმავშიც იგივე თარიღებით იხსნება.
  const q = boot('workspace.js', { hash: '#trip=' + encodeURIComponent('ananuri;s=' + YEAR + '-05-01;d=46') });
  assert.strictEqual(q.$('dowend').value, YEAR + '-06-15');
});

test('თვეზე გრძელი ტურის ბმული იმავე თარიღებით იხსნება /trip/-ზე და /app/-ზე', () => {
  const hash = '#trip=' + encodeURIComponent('ananuri;o=თბილისი;s=' + YEAR + '-05-01;d=46;h=8;p=2');
  const t = boot('trip.js', { hash: hash });
  assert.ok(t.$('triplead').textContent.includes(YEAR + '-05-01 – ' + YEAR + '-06-15 · 46 '), t.$('triplead').textContent);
  const a = boot('app-mobile.js', { hash: hash });
  assert.strictEqual(a.$('doaend').value, YEAR + '-06-15');
  assert.strictEqual(a.$('doadays').textContent, '46 day');
  // უაზროდ დიდი რიცხვი ისევ იკვეცება, დამგეგმავის ზღვარზე.
  assert.ok(boot('trip.js', { hash: hash.replace('46', '9999') }).$('triplead').textContent.includes(' · 366 '));
});

test('გაუქმება თარიღებსაც აბრუნებს, არა მხოლოდ დღეების რიცხვს', () => {
  const p = boot('workspace.js', saved(YEAR + '-05-01', YEAR + '-05-05'));
  let undo = null;
  const make = p.w.document.createElement;
  p.w.document.createElement = (t) => { const e = make(t); if (t === 'button') undo = e; return e; };
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 9 });
  assert.strictEqual(p.$('dowend').value, YEAR + '-05-09');
  undo.onclick();
  assert.strictEqual(p.$('dowend').value, YEAR + '-05-05');
  assert.strictEqual(p.$('dowdays').textContent, '5 day');
});

test('უვარგისი შენახული თარიღები უგულებელყოფილია', () => {
  const def = boot('workspace.js').$('dowstart').value;
  [['2020-01-01', '2020-01-05'], [YEAR + '-05-10', YEAR + '-05-01'], ['', ''], [YEAR + '-02-31', ''], [YEAR + '-05-10', 'x']].forEach((d) => {
    assert.strictEqual(boot('workspace.js', saved(d[0], d[1])).$('dowstart').value, def, d.join(' – '));
  });
  assert.strictEqual(boot('workspace.js', { store: { 'fh-rental-dates': 'null' } }).$('dowstart').value, def);
  // გაზიარებული მარშრუტის თარიღი შენახულზე მნიშვნელოვანია.
  const o = saved(YEAR + '-05-10', YEAR + '-05-14');
  o.hash = '#trip=' + encodeURIComponent('ananuri;s=' + YEAR + '-09-01;d=2');
  assert.strictEqual(boot('workspace.js', o).$('dowend').value, YEAR + '-09-02');
});

test('ბმული შენიშვნაში გაჩერებებამდეა', () => {
  let notes = '';
  const p = boot('workspace.js', { booking: { open(o) { notes = o.notes; return true; } } });
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri', 'gergeti'], { days: 3 });
  pressBook(p);
  assert.ok(notes.indexOf('/ka/trip/#trip=') > 0 && notes.indexOf('/ka/trip/#trip=') < notes.indexOf('ანანური'), notes);
});

// ── დამალული მანქანა ────────────────────────────────────────────────────
const hide = (p, slugs) => p.doc.fire('fh:fleet-hidden', { detail: { slugs: slugs } });
const named = (p) => p.$('dowcar').querySelector('.dow-car-n').textContent;
/* სიაში ჩამატებული მანქანები, ბოლო შევსებით. */
function options(p) {
  const sel = p.$('dowcar').querySelector('.dow-car-sel'), got = [];
  sel.appendChild = (o) => { got.push(o.value); return o; };
  return got;
}

test('დამალული მანქანა: დამგეგმავი სხვას გვთავაზობს, სიიდანაც ქრება, დიალოგსაც სხვა მიდის', () => {
  const calls = [];
  const p = boot('workspace.js', { booking: { open(o) { calls.push(o.car); return true; } } });
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 3 });
  assert.strictEqual(named(p), 'Toyota Prius');
  const refill = options(p);
  hide(p, ['toyota-prius']);
  assert.strictEqual(named(p), 'Audi Q5');
  assert.deepStrictEqual(refill, ['audi-q5']);
  assert.ok(p.$('dowmctatxt').textContent.startsWith('Audi Q5'));
  pressBook(p);
  assert.deepStrictEqual(calls, ['audi-q5']);
});

test('კლიენტის არჩეული მანქანა დამალულია ⇒ არჩევანი იხსნება', () => {
  const p = boot('workspace.js');
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 3 });
  const sel = p.$('dowcar').querySelector('.dow-car-sel');
  sel.onchange.call({ value: 'audi-q5' });
  assert.strictEqual(named(p), 'Audi Q5');
  hide(p, ['audi-q5']);
  assert.strictEqual(named(p), 'Toyota Prius');
});

test('სია კატალოგმა უკვე იცის (დამგეგმავი გვიან ჩაიტვირთა) ⇒ პირველივე შეთავაზება სხვა მანქანაა', () => {
  const p = boot('workspace.js', { hidden: ['toyota-prius'] });
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 3 });
  assert.strictEqual(named(p), 'Audi Q5');
});

test('ცარიელი სია არაფერს ცვლის; ყველა დამალულია ⇒ შეთავაზება აღარ არის', () => {
  const p = boot('workspace.js');
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 3 });
  hide(p, []);
  assert.strictEqual(named(p), 'Toyota Prius');
  hide(p, ['toyota-prius', 'audi-q5']);
  assert.strictEqual(p.$('dowcar').hidden, true);
  assert.strictEqual(p.$('dowmcta').hidden, true);
});

test('/app/: დამალულ მანქანას არც აპი გვთავაზობს', () => {
  const hash = '#trip=' + encodeURIComponent('ananuri;d=3');
  const p = boot('app-mobile.js', { hash: hash });
  assert.strictEqual(p.$('doacarname').textContent, 'Toyota Prius');
  hide(p, ['toyota-prius']);
  assert.strictEqual(p.$('doacarname').textContent, 'Audi Q5');
  assert.strictEqual(boot('app-mobile.js', { hash: hash, hidden: ['toyota-prius'] }).$('doacarname').textContent, 'Audi Q5');
});

test('/app/: „+ დღე" 14 დღეზე გრძელ ტურს არ კვეცს, ზღვარი 366-ია', () => {
  const at = (d) => boot('app-mobile.js', { hash: '#trip=' + encodeURIComponent('ananuri;s=' + YEAR + '-05-01;d=' + d) });
  let p = at(46);
  p.$('doadaysup').onclick();
  assert.strictEqual(p.$('doadays').textContent, '47 day');
  assert.strictEqual(p.$('doaend').value, YEAR + '-06-16');
  p = at(366);
  p.$('doadaysup').onclick();
  assert.strictEqual(p.$('doadays').textContent, '366 day');
});

// ── /trip/ ──────────────────────────────────────────────────────────────
const TRIP = '#trip=' + encodeURIComponent('ananuri;s=' + YEAR + '-05-01;d=3');
function tripPage(o) {
  const p = boot('trip.js', Object.assign({ hash: TRIP }, o));
  return { p: p, book: () => p.$('tripbook') };
}
test('/trip/: დამალულ მანქანას ღილაკი აღარ ასახელებს — შემდეგი შესაფერისი, მერე მანქანის გარეშე', () => {
  const t = tripPage({ page: { tripbook: { textContent: 'დაჯავშნა', href: '/ka/contact/' } } });
  assert.strictEqual(t.book().textContent, 'დაჯავშნა — Toyota Prius');
  hide(t.p, ['toyota-prius']);
  assert.strictEqual(t.book().textContent, 'დაჯავშნა — Audi Q5');
  assert.strictEqual(t.book().getAttribute('data-car-name'), 'Audi Q5');
  hide(t.p, ['toyota-prius', 'audi-q5']);
  assert.strictEqual(t.book().textContent, 'დაჯავშნა');
  assert.strictEqual(t.book().getAttribute('data-car-name'), null);
  assert.strictEqual(t.book().href, '/ka/contact/');
  assert.ok(t.p.$('tripfacts').innerHTML.includes('<dd class="v">—</dd>'));
});
test('/trip/: სია უკვე ცნობილია ⇒ დამალული თავიდანვე არ ჩნდება', () => {
  const t = tripPage({ hidden: ['toyota-prius'], page: { tripbook: { textContent: 'დაჯავშნა', href: '/ka/contact/' } } });
  assert.strictEqual(t.book().textContent, 'დაჯავშნა — Audi Q5');
});

// ── დიაპაზონები RTL გვერდზე ─────────────────────────────────────────────
const TOUR = { s: 't', n: 'Tour', days: 2, km: 100, minPeople: 1, maxPeople: 8, carLabel: 'SUV', wp: [] };
const L = '\u2066', P = '\u2069';
const D1 = YEAR + '-05-01', D3 = YEAR + '-05-03';
[['ltr', (x) => x], ['rtl', (x) => L + x + P]].forEach(([dir, iso]) => {
  test(dir + ': დამგეგმავის დიაპაზონები', () => {
    const p = boot('workspace.js', { dir: dir, tours: [TOUR] });
    p.$('dowtours').onclick();
    assert.ok(p.made.some((e) => e.innerHTML.includes('SUV · ' + iso('1–8') + ' person')));
    const chip = p.made.find((e) => e.textContent === 'ratingAll');
    chip.onclick();
    assert.ok(p.made.some((e) => /^★ ./.test(e.textContent) && e.textContent.endsWith(iso(e.textContent.replace(/[^0-9+]/g, '')))), 'რეიტინგის ღილაკი');
  });
  test(dir + ': /app/-ის დიაპაზონები', () => {
    const p = boot('app-mobile.js', { dir: dir, tours: [TOUR], hash: TRIP });
    assert.ok(p.$('doacartiers').textContent.includes('75 ₾/day · ' + iso('7+') + ': 68 ₾/day · ' + iso('30+') + ': 56 ₾/day'), p.$('doacartiers').textContent);
    p.$('doatoursbtn').onclick();
    assert.ok(p.made.some((e) => e.innerHTML.includes('SUV · ' + iso('1–8') + ' people2')));
    assert.ok(p.made.some((e) => e.textContent === iso('4+') + ' ★'));
    p.$('doabook').onclick();
    assert.ok(p.$('doabksum').textContent.includes(iso(D1) + ' – ' + iso(D3)), p.$('doabksum').textContent);
    assert.ok(!decodeURIComponent(p.$('doabksend').href).includes(L), 'WhatsApp-ის ტექსტი უცვლელია');
  });
  test(dir + ': /trip/-ის თარიღები', () => {
    const p = boot('trip.js', { dir: dir, hash: TRIP });
    assert.ok(p.$('triplead').textContent.includes(' · ' + iso(D1) + ' – ' + iso(D3) + ' · 3 days'), p.$('triplead').textContent);
  });
});

// ── მიმართულების უხილავი ნიშნები ჯავშანში არ მიდის ───────────────────────
const MARKED = '\u2066\u202d7+\u202c\u2069 \u200eადგილი\u200f';
const HIDDEN = /[\u2066-\u2069\u202a-\u202e\u200e\u200f]/;
test('ტრანსპორტის სახელი ნიშნებით: დამგეგმავის შენიშვნა და WhatsApp სუფთაა', () => {
  const calls = [], page = { dowtransport: { options: [{ text: MARKED }] } };
  let p = boot('workspace.js', { dir: 'rtl', page: page, booking: { open(o) { calls.push(o.notes); return true; } } });
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 3 });
  pressBook(p);
  assert.ok(calls[0].includes(' · 7+ ადგილი · '), JSON.stringify(calls[0]));
  assert.ok(!HIDDEN.test(calls[0]), JSON.stringify(calls[0]));
  p = boot('workspace.js', { dir: 'rtl', page: page });
  p.w.FH_TRAVEL_WORKSPACE.applyPlan(['ananuri'], { days: 3 });
  const text = decodeURIComponent(pressBook(p).href);
  assert.ok(text.includes(' · 7+ ადგილი · ') && !HIDDEN.test(text), JSON.stringify(text));
});
test('ტრანსპორტის სახელი ნიშნებით: /app/-ის WhatsApp სუფთაა', () => {
  const p = boot('app-mobile.js', { dir: 'rtl', hash: TRIP, page: { doatransport: { options: [{ text: MARKED }] } } });
  p.$('doabook').onclick();
  const text = decodeURIComponent(p.$('doabksend').href);
  assert.ok(text.includes(' · 7+ ადგილი · ') && !HIDDEN.test(text), JSON.stringify(text));
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log('  ✓ ' + name); } catch (e) { failed += 1; console.log('  ✗ ' + name + '\n      ' + (e.stack || e).split('\n').slice(0, 4).join('\n      ')); }
}
console.log(failed ? `\n${failed} / ${tests.length} ჩავარდა` : `\nყველა ${tests.length} გავიდა`);
process.exit(failed ? 1 : 0);
