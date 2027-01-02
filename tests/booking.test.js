/* booking.js — გაგზავნის შემოწმება ნამდვილი ბრაუზერის გარეშე.
   ═══════════════════════════════════════════════════════════════════

   ფორმა კლიენტის ფულს ითვლის და ჯავშანში წერს. შეცდომა აქ deploy-ის
   შემდეგ ჩანს — ანუ კლიენტის ჯავშანში, არასწორი ფასით. ეს ჰარნესი
   `static/booking.js`-ს ნამდვილ ტექსტს ასრულებს `vm`-ში, DOM-ის იმ ნაწილით,
   რომელსაც სკრიპტი ეხება, Firestore-ის REST პასუხის ნამდვილი ფორმითა და
   ხელოვნური საათით (რომ 3-წამიანი ლოდინი ტესტს 3 წამით არ აჩერებდეს).

   რას ამოწმებს — ყველა მათგანი რეალური ზიანია, არა სტილი:
     1. გაგზავნა ცოცხალ ფასს ელოდება და სწორედ მას წერს
     2. priceSource არის 'live', როცა ცოცხალი დოკუმენტი გამოიყენეს
     3. priceSource არის 'built', როცა ცოცხალი მოთხოვნა დრომ გადაჭრა
     4. არასოდეს პასუხობადი მოთხოვნა გაგზავნას 3 წამზე მეტხანს არ აყოვნებს
     5. 60 საათის კალენდარი ჯერ კიდევ სანდოა (72-საათიანი ფანჯარა)
     6. 73 საათის კალენდარი უკვე უგულებელყოფილია
     7. „გაგზავნა" ორჯერ ტრანსპორტის შეცდომის შემდეგ ერთ ჯავშანს ქმნის
     8. ოფლაინ გაგზავნა „რიგშია"-თი სრულდება და არა უსასრულოდ, არც „ვერ გაიგზავნა"-თი
     9. Netlify-ს მისამართზე არავითარი მოთხოვნა არ გადის
    13. ცოცხალი ფასი ფორმაში ჩანს და ჩანაწერში 'live'-ია
    14. ჩაშენებული ფასი ფორმაში ჩანს და ჩანაწერში 'built'-ია
    15. ფასის გარეშე მანქანა: ფორმაში ციფრი არ ჩანს, იგზავნება, 'none'-ია
    16. ფიგურა უცვლელია — ერთი დაჭერა საკმარისია, 'live'
    17. ხელახალი დაჭერა: დოკუმენტი მხოლოდ ქეშშია — სერვერის დასტური არ არის
    18. ხელახალი დაჭერა: ქსელი არ არის, ჩანაწერი უკვე არსებობს — წარმატებაა
    19. წესების უარყოფა წარმატებად არ ითვლება, ხელახლაც
    20. ლოდინისას მანქანა შეიცვალა: გაგზავნა ჩერდება, მეორე დაჭერა ახალ მანქანაზეა
    21. რიგში მდგარი ჩანაწერი მოგვიანებით დასტურდება — ფორმა მაშინ სუფთავდება
    22. რიგში მდგარი ჩანაწერი უარყოფილია — კლიენტი ამას გაიგებს
    23. ლოდინისას თარიღები შეიცვალა (იგივე ხანგრძლივობა) — გაგზავნა ჩერდება
    24. ცოცხალ დოკუმენტს p1 აკლია ან ნულია — 'built', არა 'live'
    25. ცოცხალ დოკუმენტს დეპოზიტი აკლია — 'built', არა 'live'
    26. 72 საათზე მეტხანს ღია გვერდი ძველ ფასს 'live'-ად არ აწერს
    27. 366 ღამე: შეტყობინება ფორმის შევსებამდე, არაფერი იგზავნება
    28. 80 სიმბოლოზე გრძელი slug / 120-ზე გრძელი სახელი წესებს არ ეჯახება
    29. ნაწილობრივი ცოცხალი ფასი (დეპოზიტის გარეშე) ვადის გასვლისას იხსნება
    30. რიგში მდგარი ჩანაწერის დასტური გადაწერილ ფორმას „მიღებულია"-ს არ აწერს
    10. ძველი (ნდობის ფანჯრის გარეთ) ფასის დოკუმენტი 'live'-ად არ ითვლება
    31. FH_BOOKING.open: დიალოგი იხსნება, მანქანა არჩეულია, შენიშვნა შევსებულია
    32. FH_BOOKING.open: კლიენტის დაწერილ შენიშვნას მეორე გახსნა არ შლის
    33. FH_BOOKING.open: უცნობი მანქანა არ ირჩევა; გვერდზე დიალოგი არ არის — false
    გაშვების წინა გასწორება: ჩავარდნა ყოველთვის WhatsApp-ით სრულდება, მინიმალური
    ხელახალი ცდა, ხაფანგი, ციფრები, ერთი დღე, ველის შემოწმება, phoneLive, ენები;
    auth.js: საჯარო სახელი და გადახდის წარწერა */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

// The script ships from `static/`; this suite lives in `tests/` so the
// quality gate's unittest discovery can reach it.
const SRC = fs.readFileSync(__dirname + '/../static/booking.js', 'utf8');

/// ენების ცხრილები თვითონ სკრიპტიდან: ტესტი იმავე სტრიქონებს ადარებს, რასაც
/// კლიენტი ხედავს, და არა მათ ასლს.
function tableOf(name) {
  const m = SRC.match(new RegExp('var ' + name + ' = (\\{[\\s\\S]*?\\n  \\});'));
  assert.ok(m, name + ' ცხრილი booking.js-ში ვერ მოიძებნა');
  return vm.runInNewContext('(' + m[1] + ')');
}
const TEXT = tableOf('TEXT');

const HOUR = 3600 * 1000;
const T = Object.assign({}, TEXT.ka, {
  success: 'მოთხოვნა მიღებულია. მალე დაგიკავშირდებით მანქანისა და დეტალების დასადასტურებლად.',
});

// ── თარიღები ───────────────────────────────────────────────────────────
function ymd(offsetDays) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
    '-' + String(d.getDate()).padStart(2, '0');
}
const ago = (ms) => new Date(Date.now() - ms).toISOString();

// ── Firestore REST-ის ნამდვილი ფორმა ───────────────────────────────────
function encode(v) {
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === 'boolean') return { booleanValue: v };
  if (v && typeof v === 'object') {
    const inner = {};
    Object.keys(v).forEach(function (k) { inner[k] = encode(v[k]); });
    return { mapValue: { fields: inner } };
  }
  return { stringValue: String(v) };
}
function fsDocOf(col, slug, fields) {
  const out = {};
  Object.keys(fields).forEach(function (k) { out[k] = encode(fields[k]); });
  return { name: 'projects/p/databases/(default)/documents/' + col + '/' + slug, fields: out };
}

// ── DOM-ის მინიმალური ბაძვა ────────────────────────────────────────────
function makeRoot(fields) {
  const listeners = {};
  const els = {};
  const status = { textContent: '' };
  const quote = { textContent: '', parentNode: { insertBefore() {} } };
  const button = { disabled: false };
  const link = () => ({ href: '', hidden: false, get text() { return decodeURIComponent((this.href.split('?text=')[1] || '')); } });
  const wa = link(), failWa = link();
  const young = { hidden: true, textContent: '' };
  const fail = { hidden: true }, grid = { inert: false }, off = { hidden: true, textContent: '' };
  const errs = {};
  const way = { box: { scrolled: 0, scrollIntoView() { way.box.scrolled += 1; } }, note: { textContent: '', hidden: true }, sum: { textContent: '', hidden: true }, label: { textContent: 'PLACE' } };
  const done = { hidden: true, focused: 0, scrolled: 0, wa: link(), text: { textContent: '' }, car: { textContent: '' }, dates: { textContent: '' }, way: { textContent: '', hidden: true },
    focus() { done.focused += 1; }, scrollIntoView() { done.scrolled += 1; },
    querySelector(sel) { if (root.oldMarkup && sel === '[data-done-oneway]') return null; return { '[data-done-wa]': done.wa, '[data-done-text]': done.text, '[data-done-car]': done.car, '[data-done-dates]': done.dates, '[data-done-oneway]': done.way }[sel] || null; } };
  function field(name) {
    if (!els[name]) {
      const el = { name: name, min: '', on: [], addEventListener(ev, fn) { if (ev === 'input') el.on.push(fn); }, setAttribute() {}, removeAttribute() {}, focus() { root.focused = name; } };
      // `value` reads and writes the same bag FormData reads from, as the
      // real form does.
      Object.defineProperty(el, 'value', {
        get() { return fields[name] === undefined ? '' : fields[name]; },
        set(v) { fields[name] = v; },
      });
      els[name] = el;
    }
    return els[name];
  }
  const root = {
    dataset: { lang: 'ka' },
    fields: fields,
    status: status,
    quote: quote, way: way,
    button: button,
    young: young, wa: wa, grid: grid, off: off, fail: fail, failWa: failWa, errs: errs, done: done, hidden: false,
    parentNode: { querySelector(sel) { return sel === '[data-booking-done]' ? done : null; } },
    querySelector(sel) {
      const e = sel.match(/^\[data-err="(.+)"\]$/);
      if (e) return (errs[e[1]] = errs[e[1]] || { textContent: '' });
      if (sel === '.inquiry-grid') return grid;
      if (sel === '[data-car-off]') return off;
      if (root.oldMarkup && /data-(oneway|dropoff-label)/.test(sel)) return null;
      if (sel === '[data-oneway]') return way.box;
      if (sel === '[data-oneway-note]') return way.note;
      if (sel === '[data-oneway-sum]') return way.sum;
      if (sel === '[data-dropoff-label]') return way.label;
      if (sel === '[data-young-note]') return young;
      if (sel === '[data-booking-choice]') return root.choice || null;
      if (sel === '[data-inquiry-fail]') return fail;
      if (sel === '[data-fail-wa]') return failWa;
      const m = sel.match(/^\[name="(.+)"\]$/);
      if (m) return field(m[1]);
      if (sel === '.inquiry-status') return status;
      if (sel === '[data-quote]') return quote;
      if (sel === '[type="submit"]') return button;
      if (sel === '[data-inquiry-wa]') return Object.assign(wa, { addEventListener() {} });
      return null;
    },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    reportValidity() { return true; },
    reset() { Object.keys(fields).forEach(function (k) { delete fields[k]; }); },
    fire(ev, more) { (listeners[ev] || []).forEach(function (fn) { fn(Object.assign({ preventDefault() {} }, more)); }); },
  };
  return root;
}

/// The tab's session history as browsers do it: pushState is immediate,
/// back() is not (the traversal is a task) and popstate comes with it.
/// `entries` holds the state objects; `left` — Back went past the page.
function makeHistory(entries, at) {
  const h = {
    entries: entries || [null], at: at || 0, listeners: [], left: false, urls: [],
    get state() { return h.entries[h.at]; },
    pushState(state, _title, url) { h.urls.push(url); h.entries = h.entries.slice(0, h.at + 1).concat([state]); h.at += 1; },
    go(n) {
      setImmediate(function () {
        if (h.at + n < 0) { h.left = true; return; }
        if (h.at + n >= h.entries.length) return;
        h.at += n;
        h.listeners.slice().forEach(function (fn) { fn({ state: h.state }); });
      });
    },
    back() { h.go(-1); }, forward() { h.go(1); },
  };
  return h;
}

const settle = async () => { for (let i = 0; i < 25; i++) await new Promise((r) => setImmediate(r)); };

/// Boots the script against one fake form and returns handles on everything
/// the tests look at. `opts`:
///   built      — the price baked into FH_CFG.cars at build time
///   fleet      — fields of the live fleet document (null = 404)
///   avail      — fields of the live availability document (null = 404)
///   cars       — the whole FH_CFG.cars map (default: one baked car, audi-q5)
///   youngDriver — FH_CFG.youngDriver: category → ready sentence
///   carCats    — FH_CFG.carCats: slug → category
///   write      — 'hang' | 'lostAck' | 'denied' | 'deniedFull' (only the
///                minimal document passes) | 'lostDenied' (the first write
///                landed, its answer says denied) (default: accepted)
///   writeAfter — ms (fake clock) before each write is answered
///   sdk        — 'blocked' | 'hang' | 'late' (20 s) | 'absent' (default: loads)
///   anon       — 'hang' | an error code (default: signs in)
///   lang       — the page language (default: ka)
///   dir        — the page direction (default: ltr)
///   settings   — fields of fleet/_settings; default phoneLive: true, so the
///                phone's documents count; null = the document is missing
///   getMode    — 'cache' | 'unavailable' (default: the server answers)
///   fetchAfter — ms (fake clock) before fetch answers; default: at once
///   fetchHangs — fetch never answers (a phone in a tunnel)
///   fleetSlug  — only this slug has live documents; every other one is a 404
///   variants   — documents of the fleet collection by id (the list request);
///                a list request without it is a 404
///   cachedFleet — the same, already in catalogue.js's tab cache
///   fees       — fields of fleet/_fees for the single read; 'down' = 503, 'offline' = no network
///   feesAfter  — ms (fake clock) before that read answers
///   oldMarkup  — a cached page from before the one-way choice existed
///   tab        — object behind sessionStorage (shared by pages of one tab)
///   dialog     — the form sits in the page's booking dialog (h.dialog, h.choice)
///   history    — makeHistory(): the tab's session history (default: the page has none)
///   offlineAfter — every write after the first hangs, like a lost connection
async function start(opts, source) {
  opts = opts || {};
  const fields = Object.assign({
    start: ymd(1), end: ymd(3), car_slug: 'audi-q5', requested_car: 'Audi Q5',
    name: 'Nino Beridze', phone: '+995555123456', page_url: '',
  }, opts.fields || {});
  const root = makeRoot(fields);
  if (opts.lang) root.dataset.lang = opts.lang;
  root.oldMarkup = !!opts.oldMarkup;
  const events = [];

  // ხელოვნური საათი: setTimeout არ ელოდება, advance() ამოქმედებს.
  let now = 0, seq = 0;
  const timers = [];
  const fetched = [];
  const db = { docs: {}, setCalls: 0, writes: [], hung: [] };
  const docListeners = {}, pageshow = [];

  const M = {
    auth: { signInAnonymously() {
      if (opts.anon === 'hang') return new Promise(function () {});
      if (opts.anon) return Promise.reject({ code: opts.anon });
      return Promise.resolve({ user: { uid: 'u1' } });
    } },
    db: {
      serverTimestamp() { return 'TS'; },
      collection(_d, name) { return { col: name }; },
      doc(_d, col, id) { return { col: col, id: id }; },
      setDoc(ref, data) {
        db.setCalls += 1;
        db.writes.push({ id: ref.id, data: data });
        if (opts.writeAfter) {
          return new Promise(function (resolve) { sandbox.setTimeout(resolve, opts.writeAfter); }).then(function () { return answer(ref, data); });
        }
        return answer(ref, data);
        function answer(ref, data) {
        if (opts.write === 'deniedFull' && 'priceSource' in data) return Promise.reject({ code: 'permission-denied' });
        if (opts.write === 'lostDenied' && db.setCalls === 1) {
          db.docs[ref.col + '/' + ref.id] = data;
          return Promise.reject({ code: 'permission-denied' });
        }
        if (opts.write === 'denied') return Promise.reject({ code: 'permission-denied' });
        const key = ref.col + '/' + ref.id;
        // Offline, the real SDK neither resolves nor rejects: the mutation
        // sits in its queue until the server answers. `offlineAfter` models a
        // client that lost its connection after the first (rejected) attempt.
        if (opts.write === 'hang' || (opts.offlineAfter && db.setCalls > 1)) {
          return new Promise(function (resolve, reject) {
            db.hung.push({
              ack() { db.docs[key] = data; resolve(); },
              nack(code) { reject({ code: code }); },
            });
          });
        }
        // The real rules: a second write to an existing id is an update, and
        // a customer may not update a booking.
        if (db.docs[key]) return Promise.reject({ code: 'permission-denied' });
        db.docs[key] = data;
        if (opts.write === 'lostAck' && db.setCalls === 1) {
          return Promise.reject({ code: 'unavailable' });
        }
        return Promise.resolve();
        }
      },
      getDoc(ref) {
        const key = ref.col + '/' + ref.id;
        // `getMode` models what an offline client does: answer from its
        // cache, or fail with `unavailable` when the cache has nothing.
        if (opts.getMode === 'cache') {
          return Promise.resolve({ exists() { return true; }, metadata: { fromCache: true } });
        }
        if (opts.getMode === 'unavailable') return Promise.reject({ code: 'unavailable' });
        // The real rules read `resource.data`, so asking for a document that
        // is not there is itself denied.
        if (!db.docs[key]) return Promise.reject({ code: 'permission-denied' });
        return Promise.resolve({ exists() { return true; }, metadata: { fromCache: false } });
      },
    },
  };

  const cfg = {
    projectId: 'p', whatsapp: '995000000001',
    youngDriver: opts.youngDriver, carCats: opts.carCats,
    cars: opts.cars || { 'audi-q5': opts.built || { p1: 100, p7: 90, p30: 80, dep: 500 } },
  };
  const choice = { hidden: true, name: { textContent: '' }, querySelector() { return choice.name; } };
  root.choice = choice;
  const closeBtn = { focused: 0, focus() { closeBtn.focused += 1; } };
  const dialog = {
    closeBtn: closeBtn,
    hidden: true,
    querySelector(sel) { return sel === '[data-inquiry]' ? root : (sel === '[data-booking-choice]' ? choice : (sel === '[data-booking-done]' ? root.done : (sel === '[data-booking-close]' ? closeBtn : null))); },
  };
  const sandbox = {
    window: {
      sessionStorage: { getItem(k) {
        if (opts.tab && k in opts.tab) return opts.tab[k];
        return opts.cachedFleet && k === 'rentup.fleet.v1' ? JSON.stringify({ at: Date.now(), docs: Object.keys(opts.cachedFleet).map(function (id) { return fsDocOf('fleet', id, opts.cachedFleet[id]); }) }) : null;
      }, setItem(k, v) { if (opts.tab) opts.tab[k] = v; } },
      PLANNER_DATA: { fleet: [{ s: 'toyota-prius', n: 'Toyota Prius' }] },
      FH_CFG: cfg,
      history: opts.history, addEventListener(type, fn) { if (opts.history && type === 'popstate') opts.history.listeners.push(fn); if (type === 'pageshow') pageshow.push(fn); },
      FH: opts.sdk === 'absent' ? undefined : { firebase() {
        // auth.js იმპორტის შეცდომას თავად იჭერს: firebase() არ ვარდება,
        // ცარიელ ობიექტს აბრუნებს.
        if (opts.sdk === 'blocked') return Promise.resolve({ db: undefined, auth: undefined, M: {}, app: undefined });
        if (opts.sdk === 'late') return new Promise(function (ok) { sandbox.setTimeout(function () { ok({ M: M, db: {}, auth: {} }); }, 20000); });
        if (opts.sdk === 'hang') return new Promise(function () {});
        return Promise.resolve({ M: M, db: {}, auth: {} });
      } },
      RentUpAnalytics: { track(name, params) { events.push({ name: name, params: params }); return false; },
        bookingParams() { return { car_id: fields.car_slug }; }, carParams() { return {}; } },
    },
    document: {
      readyState: 'complete',
      querySelectorAll(sel) { return sel === '[data-inquiry]' ? [root] : []; },
      querySelector(sel) { return opts.dialog && sel === '[data-booking-dialog]' ? dialog : null; },
      body: { classList: { add() {}, remove() {} } },
      documentElement: { dir: opts.dir || 'ltr', classList: { add() {}, remove() {} } },
      getElementById() { return null; },
      // The page redraws the quote on `fh:live-availability`; the fake has
      // to deliver it or the calendar tests would look at a stale box.
      addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); },
      dispatchEvent(ev) { (docListeners[ev.type] || []).forEach(function (fn) { fn(ev); }); return true; },
      createElement() { return { setAttribute() {}, style: {} }; },
    },
    location: { href: 'https://rentup.ge/cars/audi-q5/', hostname: 'rentup.ge', search: '', origin: 'https://rentup.ge' },
    FormData: function (r) { this.r = r; },
    URLSearchParams: URLSearchParams,
    CustomEvent: function (name, init) { this.type = name; this.detail = (init || {}).detail; },
    fetch: function (url) {
      fetched.push(String(url));
      if (opts.fetchHangs) return new Promise(function () {});
      if (/documents\/fleet\?/.test(String(url))) {
        const docs = opts.variants && Object.keys(opts.variants).map(function (id) { return fsDocOf('fleet', id, opts.variants[id]); });
        return Promise.resolve(docs ? { ok: true, json() { return Promise.resolve({ documents: docs }); } } : { ok: false });
      }
      const m = String(url).match(/documents\/(fleet|availability)\/(.+)$/);
      if (!m) return Promise.reject(new TypeError('Failed to fetch'));
      if (m[2] === '_fees') {
        const a = opts.fees === 'down' ? { ok: false, status: 503 } : opts.fees ? { ok: true, status: 200, json() { return Promise.resolve(fsDocOf('fleet', '_fees', opts.fees)); } } : { ok: false, status: 404 };
        if (opts.fees === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
        return opts.feesAfter ? new Promise(function (ok) { sandbox.setTimeout(function () { ok(a); }, opts.feesAfter); }) : Promise.resolve(a);
      }
      if (m[2] === '_settings') {
        if (opts.settings === 'down') return Promise.resolve({ ok: false, status: 503 });
        const st = opts.settings === undefined ? { phoneLive: true } : opts.settings;
        return Promise.resolve(st ? { ok: true, json() { return Promise.resolve(fsDocOf('fleet', '_settings', st)); } } : { ok: false, status: 404 });
      }
      const f = (opts.fleetSlug && m[2] !== opts.fleetSlug) ? null
        : opts[m[1] === 'fleet' ? 'fleet' : 'avail'];
      const answer = f
        ? { ok: true, json() { return Promise.resolve(fsDocOf(m[1], m[2], f)); } }
        : { ok: false };
      if (!opts.fetchAfter) return Promise.resolve(answer);
      // A slow answer: still in flight when a quick visitor presses Send.
      return new Promise(function (resolve) {
        sandbox.setTimeout(function () { resolve(answer); }, opts.fetchAfter);
      });
    },
    localStorage: { getItem() { return JSON.stringify(opts.saved || {}); }, setItem() {} },
    setTimeout: function (fn, ms) {
      const id = ++seq;
      timers.push({ id: id, at: now + (ms || 0), fn: fn });
      return id;
    },
    clearTimeout: function (id) {
      const i = timers.findIndex(function (t) { return t.id === id; });
      if (i >= 0) timers.splice(i, 1);
    },
    console: { warn() {}, log: console.log, error: console.error },
  };
  sandbox.FormData.prototype.get = function (k) {
    const v = this.r.fields[k];
    return v === undefined ? null : v;
  };
  sandbox.FormData.prototype.forEach = function (cb) {
    const f = this.r.fields;
    Object.keys(f).forEach(function (k) { cb(f[k], k); });
  };
  // A page left open: `h.skew(ms)` moves the page's clock without touching
  // the timers. Only the zero-argument forms depend on the clock.
  let skew = 0;
  const RealDate = Date;
  function FakeDate() {
    return arguments.length ? new (Function.prototype.bind.apply(RealDate, [null].concat([].slice.call(arguments))))()
      : new RealDate(RealDate.now() + skew);
  }
  FakeDate.now = function () { return RealDate.now() + skew; };
  FakeDate.parse = RealDate.parse;
  FakeDate.UTC = RealDate.UTC;
  FakeDate.prototype = RealDate.prototype;
  sandbox.Date = FakeDate;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source || SRC, sandbox);
  await settle();

  const h = {
    root: root, sandbox: sandbox, dialog: dialog,
    /// The page comes back from the back-forward cache.
    pageshow(persisted) { pageshow.forEach(function (fn) { fn({ persisted: persisted }); }); },
    close() { (docListeners.keydown || []).forEach(function (fn) { fn({ key: 'Escape' }); }); },
    choice: choice, win: sandbox.window, cfg: cfg, db: db, fetched: fetched, events: events,
    named(n) { return events.filter(function (e) { return e.name === n; }); },
    docs() { return Object.keys(db.docs).map(function (k) { return db.docs[k]; }); },
    submit() { root.fire('submit'); },
    type(k, v) { fields[k] = v; root.querySelector('[name="' + k + '"]').on.forEach(function (fn) { fn(); }); root.fire('input', { target: { name: k } }); },
    /// A tap on a page button [data-booking-open].
    tap(car, name) {
      const b = { dataset: { car: car, carName: name }, focus() {}, closest(s) { return s === '[data-booking-open]' ? b : null; } };
      (docListeners.click || []).forEach(function (fn) { fn({ target: b, preventDefault() {} }); });
    },
    skew(ms) { skew += ms; },
    // The server finally answers the writes that were waiting in the queue.
    ack() { db.hung.splice(0).forEach(function (w) { w.ack(); }); },
    nack(code) { db.hung.splice(0).forEach(function (w) { w.nack(code); }); },
    async advance(ms) {
      const until = now + ms;
      for (;;) {
        timers.sort(function (a, b) { return a.at - b.at; });
        if (!timers.length || timers[0].at > until) break;
        // Everything due at the same instant fires in the same tick, as
        // two real timers expiring together would.
        const at = timers[0].at;
        now = at;
        while (timers.length && timers[0].at === at) timers.shift().fn();
        await settle();
      }
      now = until;
      await settle();
    },
  };
  await settle();
  return h;
}

const LIVE_FLEET = () => ({ name: 'Audi Q5', p1: 150, p7: 140, p30: 120, dep: 700, updatedAt: ago(1 * HOUR) });

// ── ტესტები ───────────────────────────────────────────────────────────
const tests = [];
function test(name, fn) { tests.push([name, fn]); }

test('გაგზავნა ცოცხალ ფასს ელოდება; შეცვლილ ფასს კლიენტი ჯერ ხედავს', async () => {
  // 1. ფორმა ივსება წამებში, ცოცხალი მოთხოვნა კი ჯერ გზაშია. ეკრანზე
  // ჩაშენებული ფასია (100). ცოცხალი (150) დღევანდელია, მაგრამ კლიენტმა 100
  // ნახა და ღილაკი მასზე დააჭირა — ჯავშანი ჩუმად 150-ით არ იწერება.
  // ახალი ფასი ეკრანზე გამოდის, ღილაკი იხსნება, და მეორე დაჭერა უკვე
  // ნანახ ფასზეა.
  const r = await start({ fleet: LIVE_FLEET(), fetchAfter: 500 });
  assert.ok(r.root.quote.textContent.includes('100 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  assert.strictEqual(r.docs().length, 0, 'ცოცხალ პასუხამდე არაფერი იწერება');
  await r.advance(500);
  assert.strictEqual(r.docs().length, 0, 'ფასი შეიცვალა — კლიენტმა ჯერ უნდა ნახოს');
  assert.ok(r.root.quote.textContent.includes('150 ₾'), r.root.quote.textContent);
  assert.strictEqual(r.root.button.disabled, false, 'ღილაკი ისევ უნდა გაიხსნას');
  assert.notStrictEqual(r.root.status.textContent, T.sending, '„იგზავნება…" არ უნდა დარჩეს');
  assert.notStrictEqual(r.root.status.textContent, T.success);
  r.submit();
  await settle();
  const doc = r.docs()[0];
  assert.ok(doc, 'მეორე დაჭერაზე ჯავშანი უნდა ჩაწერილიყო');
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(doc.dailyRateGel, 150);
  assert.strictEqual(doc.rentalGel, 150 * 2);
  assert.strictEqual(doc.depositGel, 700);
  assert.strictEqual(doc.paymentDueGel, 150 * 2 + 700);
  assert.strictEqual(r.root.status.textContent, T.success);
});

test("priceSource არის 'live', როცა ცოცხალი დოკუმენტი გამოიყენეს", async () => {
  const r = await start({ fleet: LIVE_FLEET(), fetchAfter: 500 });
  r.submit();
  await r.advance(500);      // ფასი შეიცვალა — პირველი დაჭერა არ წერს
  r.submit();
  await settle();
  assert.strictEqual(r.docs()[0].priceSource, 'live');
});

test("priceSource არის 'built', როცა ცოცხალი მოთხოვნა დრომ გადაჭრა", async () => {
  // 3. ქსელი არ პასუხობს: ჯავშანი ჩაშენებული ფასით იწერება, და ეს ჩანს —
  // გამქირავებელმა იცის, რომ ფასი deploy-ის დღისაა და არა დღევანდელი.
  const r = await start({ fleet: LIVE_FLEET(), fetchHangs: true });
  r.submit();
  await r.advance(3000);
  const doc = r.docs()[0];
  assert.ok(doc, 'ჯავშანი უნდა ჩაწერილიყო');
  assert.strictEqual(doc.priceSource, 'built');
  assert.strictEqual(doc.dailyRateGel, 100, 'დროის გასვლისას ჩაშენებული ფასია');
});

test('არასოდეს პასუხობადი მოთხოვნა გაგზავნას 3 წამზე მეტხანს არ აყოვნებს', async () => {
  const r = await start({ fleet: LIVE_FLEET(), fetchHangs: true });
  r.submit();
  await r.advance(2999);
  assert.strictEqual(r.docs().length, 0, '3 წამამდე ჯერ ელოდება');
  await r.advance(1);
  assert.strictEqual(r.docs().length, 1, '3 წამზე ჩაწერა უნდა მოხდეს');
});

/// Free units per night, starting today; the two nights the form asks for
/// (tomorrow and the day after) are sold out.
const BUSY_CALENDAR = (ageMs) => ({ from: ymd(0), free: [1, 0, 0, 1, 1, 1, 1, 1, 1, 1], updatedAt: ago(ageMs) });

test('60 საათის კალენდარი ჯერ კიდევ სანდოა', async () => {
  // 5. ტელეფონი სამი დღით უსიგნალოდ იყო — ეს ჯერ კიდევ ერთი ციკლია, და
  // დაკავებული ღამე ისევ უნდა ჩანდეს.
  const r = await start({ avail: BUSY_CALENDAR(60 * HOUR) });
  assert.ok(r.root.quote.textContent.includes(T.busy), r.root.quote.textContent);
});

test('73 საათის კალენდარი უკვე უგულებელყოფილია', async () => {
  // 6. ფანჯარას გადაცილებული კალენდარი თავისუფალ მანქანას მალავს — გვერდი
  // ისე იქცევა, როგორც კალენდრის გარეშე.
  const r = await start({ avail: BUSY_CALENDAR(73 * HOUR) });
  assert.ok(!r.root.quote.textContent.includes(T.busy), r.root.quote.textContent);
});

test("ნდობის ფანჯრის გარეთ მყოფი ფასი 'live'-ად არ ითვლება", async () => {
  // 10. 100 საათის წინანდელი დოკუმენტი გამოუსადეგარია: ჩაშენებული ფასი
  // რჩება და ჩანაწერიც ამას ამბობს.
  const r = await start({ fleet: Object.assign(LIVE_FLEET(), { updatedAt: ago(100 * HOUR) }), fetchAfter: 500 });
  r.submit();
  await r.advance(500);
  const doc = r.docs()[0];
  assert.strictEqual(doc.priceSource, 'built');
  assert.strictEqual(doc.dailyRateGel, 100);
});

test("ხელით ჩაწერილი 100 საათის ფასი 'live'-ია", async () => {
  // 31. webAt ≥ updatedAt — პატრონის ხელი; ასეთი ფასი არ ლპება.
  const r = await start({ fleet: Object.assign(LIVE_FLEET(), { updatedAt: ago(100 * HOUR), webAt: ago(100 * HOUR) }), fetchAfter: 500 });
  r.submit();
  await r.advance(500);
  // ფასი 100-დან 150-ზე შეიცვალა — პირველი დაჭერა ჩერდება (ტესტი 1), მეორე წერს.
  assert.ok(r.root.quote.textContent.includes('150 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  const doc = r.docs()[0];
  assert.strictEqual(doc.priceSource, 'live');
  assert.strictEqual(doc.dailyRateGel, 150);
});

test("ტელეფონმა გადაწერა ხელის ფასი — 100 საათის დოკუმენტი 'built'-ია", async () => {
  // 32. webAt < updatedAt — ტელეფონმა გადაწერა, ნიშანი აღარ მოქმედებს.
  const r = await start({ fleet: Object.assign(LIVE_FLEET(), { updatedAt: ago(100 * HOUR), webAt: ago(120 * HOUR) }), fetchAfter: 500 });
  r.submit();
  await r.advance(500);
  assert.strictEqual(r.docs()[0].priceSource, 'built');
});

test('„გაგზავნა" ორჯერ ტრანსპორტის შეცდომის შემდეგ ერთ ჯავშანს ქმნის', async () => {
  // 7. სერვერმა ჩანაწერი მიიღო, პასუხი კი გზაში დაიკარგა. ფორმა სავსე
  // რჩება, კლიენტი ხელახლა აჭერს — და ახალი ჯავშანი არ უნდა შეიქმნას.
  const r = await start({ write: 'lostAck' });
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.failed);
  assert.strictEqual(r.root.button.disabled, false, 'ღილაკი ისევ უნდა გაიხსნას');
  assert.strictEqual(r.docs().length, 1, 'სერვერმა პირველი ჩანაწერი მიიღო');
  r.submit();
  await settle();
  assert.strictEqual(r.docs().length, 1, 'მეორე დაჭერამ დუბლი შექმნა');
  assert.strictEqual(r.root.status.textContent, T.success,
    'ჯავშანი არსებობს — კლიენტს „ვერ გაიგზავნა" არ უნდა ეთქვას');
});

test('ოფლაინ გაგზავნა შეტყობინებით სრულდება და არა უსასრულოდ', async () => {
  // 8. Firestore SDK ოფლაინში ჩაწერას რიგში სვამს და არ ჩავარდება —
  // ღილაკი სამუდამოდ დაბლოკილი რჩებოდა, სტატუსი „იგზავნება…"-ზე. ახლა 20
  // წამის მერე კლიენტი გაიგებს სიმართლეს: ჩანაწერი რიგშია და თავად გაიგზავნება.
  // „ვერ გაიგზავნა" ტყუილი იქნებოდა: რიგში მდგარი ჩანაწერი კავშირის
  // აღდგენისას მაინც მივა, ხოლო ვინც წავიდა, მას დაკარგავდა.
  const r = await start({ write: 'hang' });
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.sending);
  await r.advance(30000);
  assert.strictEqual(r.root.status.textContent, T.queued,
    'ჩანაწერი რიგშია — კლიენტს „ვერ გაიგზავნა" არ უნდა ეთქვას');
  assert.notStrictEqual(r.root.status.textContent, T.failed);
  assert.strictEqual(r.root.button.disabled, false);
  // ხელახლა დაჭერა იმავე რიგში მდგარ ჩაწერას აღარ ელოდება (ახალ 20 წამს) და
  // მეორეს არ სვამს — პასუხი მაშინვე იგივეა.
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.queued, 'მეორე დაჭერას 20 წამი არ უნდა ელოდოს');
  assert.strictEqual(r.db.setCalls, 1, 'რიგში ზუსტად ერთი ჩანაწერი უნდა იყოს; ხელახალმა დაჭერამ მეორე ჩადო');
});

test('რიგში მდგარი ჩანაწერი მოგვიანებით დასტურდება — ფორმა მაშინ სუფთავდება', async () => {
  // 21. კავშირი დაბრუნდა და სერვერმა ჩანაწერი მიიღო. კლიენტი, რომელმაც
  // „შენახულია" ნახა და გვერდი ღია დატოვა, ახლა „მიღებულია"-ს ხედავს.
  const r = await start({ write: 'hang' });
  r.submit();
  await r.advance(30000);
  assert.strictEqual(r.root.status.textContent, T.queued);
  assert.strictEqual(r.docs().length, 0, 'სერვერმა ჯერ არაფერი მიიღო');
  r.ack();
  await settle();
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(r.root.status.textContent, T.success);
  assert.strictEqual(Object.keys(r.root.fields).length, 0, 'ფორმა გასუფთავდა');
});

test('რიგში მდგარი ჩანაწერი უარყოფილია — კლიენტი ამას გაიგებს', async () => {
  // 22. სერვერმა ჩანაწერი უარყო (წესები). „შენახულია" ტყუილად დარჩენილი არ უნდა იყოს.
  const r = await start({ write: 'hang' });
  r.submit();
  await r.advance(30000);
  assert.strictEqual(r.root.status.textContent, T.queued);
  r.nack('permission-denied');
  await settle();
  r.nack('permission-denied');   // მინიმალური ჩანაწერიც
  await settle();
  assert.strictEqual(r.root.status.textContent, T.failed);
  assert.strictEqual(r.docs().length, 0);
});

test('Netlify-ს მისამართზე არავითარი მოთხოვნა არ გადის', async () => {
  // 9. ის მისამართი 404-ს აბრუნებს და no-cors მის წარუმატებლობას მალავდა.
  // fetchAfter + fleet: გვერდი ცოცხალ დოკუმენტებს ნამდვილად კითხულობს, ამიტომ
  // ტესტი ცარიელ სიას არ ამოწმებს — ქვემოთ ვადასტურებთ, რომ fetch მუშაობდა.
  const r = await start({ fleet: LIVE_FLEET() });
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.success);
  assert.ok(r.fetched.length >= 2, 'ჰარნესმა fetch საერთოდ არ დააფიქსირა — ტესტი არაფერს ამოწმებს');
  assert.ok(r.fetched.every(function (u) { return /^https:\/\/firestore\.googleapis\.com\//.test(u); }),
    'მოულოდნელი მისამართი: ' + r.fetched.join(', '));
  const bad = r.fetched.filter(function (u) { return /netlify/i.test(u); });
  assert.deepStrictEqual(bad, [], 'Netlify-ს გაუგზავნია: ' + bad.join(', '));
});

test('წარმატებული ჯავშნის შემდეგ იდენტური გაგზავნა ახალი ჯავშანია', async () => {
  // 11. მოთხოვნის ნომერი ერთ ჯავშანს ეკუთვნის. წარმატების მერე იგივე
  // კლიენტი იგივე მანქანას იგივე თარიღებზე ხელახლა ჯავშნის (სხვა მიზეზით,
  // ან პირველი დაავიწყდა) — ეს ახალი მოთხოვნაა და არა დუბლი. თარიღის
  // შეცვლა აქ არაფერს ამოწმებდა: თითი თვითონ ცვლიდა ნომერს.
  const r = await start();
  const same = Object.assign({}, r.root.fields);
  r.submit();
  await settle();
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(Object.keys(r.root.fields).length, 0, 'ფორმა გასუფთავდა');
  Object.assign(r.root.fields, same);
  r.submit();
  await settle();
  assert.strictEqual(r.docs().length, 2);
});

test('შეცდომის შემდეგ შეცვლილი ფორმა ახალი მოთხოვნაა', async () => {
  // 12. კლიენტმა ჩავარდნის მერე ტელეფონი გაასწორა — ძველ ნომერზე გაგზავნა
  // ძველ ჩანაწერს დაუბრუნებდა პასუხს და გასწორებული ნომერი დაიკარგებოდა.
  // (თარიღის შეცვლა ფასსაც ცვლის და იმ შემთხვევას 1-ლი ტესტი ფარავს.)
  const r = await start({ write: 'lostAck' });
  r.submit();
  await settle();
  r.root.fields.phone = '+995599000111';
  r.submit();
  await settle();
  const phones = r.docs().map(function (d) { return d.phone; }).sort();
  assert.deepStrictEqual(phones, ['+995555123456', '+995599000111'].sort());
  assert.strictEqual(r.root.status.textContent, T.success);
});

test("ცოცხალი ფასი ფორმაში ჩანს და ჩანაწერში 'live'-ია", async () => {
  // 13. ცოცხალი დოკუმენტი ახალია — კლიენტი მას ხედავს და ჯავშანიც მას წერს.
  const r = await start({ fleet: LIVE_FLEET(), fetchAfter: 500 });
  await r.advance(500);
  assert.ok(r.root.quote.textContent.includes('150 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  const doc = r.docs()[0];
  assert.strictEqual(doc.priceSource, 'live');
  assert.strictEqual(doc.dailyRateGel, 150);
});

test("ჩაშენებული ფასი ფორმაში ჩანს და ჩანაწერში 'built'-ია", async () => {
  // 14. გვერდის მქონე მანქანა, ცოცხალი დოკუმენტი არ არის: ისე, როგორც
  // აქამდე — ჩაშენებული ფასი, ოღონდ ახლა ჩანაწერი ამას ამბობს.
  const r = await start({ fleet: null });
  assert.ok(r.root.quote.textContent.includes('100 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  const doc = r.docs()[0];
  assert.strictEqual(doc.priceSource, 'built');
  assert.strictEqual(doc.dailyRateGel, 100);
  assert.strictEqual(doc.rentalGel, 200);
});

test("ფასის გარეშე მანქანა: ციფრი არ ჩანს, იგზავნება, 'none'-ია", async () => {
  // 15. კატალოგის მანქანა, რომლის დოკუმენტი 72 საათზე ძველია და
  // ჩაშენებული ფასი არ აქვს. „0 ₾" უფასო ქირის დაპირებად იკითხება, ამიტომ
  // ფასი არ იწერება; მოთხოვნა კი არ იკარგება.
  const r = await start({
    cars: {},
    fields: { car_slug: 'jaguar-xf', requested_car: 'Jaguar XF' },
    fleet: Object.assign(LIVE_FLEET(), { updatedAt: ago(100 * HOUR) }),
  });
  assert.ok(r.root.quote.textContent.length > 0, 'დღეების რაოდენობა ჩანს');
  assert.ok(!r.root.quote.textContent.includes('₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.success, 'მოთხოვნა არ უნდა დაიკარგოს');
  const doc = r.docs()[0];
  assert.strictEqual(doc.priceSource, 'none');
  assert.strictEqual(doc.carSlug, 'jaguar-xf');
  assert.strictEqual(doc.rentalGel, 0);
});

test("ფიგურა უცვლელია — ერთი დაჭერა საკმარისია, 'live'", async () => {
  // 16. ცოცხალი დოკუმენტი ეკრანზე ნანახ ფასს ემთხვევა (ჩვეულებრივი შემთხვევა:
  // catalogue.js უკვე ჩადო). მეორე დაჭერა არ მოითხოვება.
  const same = { name: 'Audi Q5', p1: 100, p7: 90, p30: 80, dep: 500, updatedAt: ago(HOUR) };
  const r = await start({ fleet: same, fetchAfter: 500 });
  r.submit();
  await r.advance(500);
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(r.docs()[0].priceSource, 'live');
  assert.strictEqual(r.root.status.textContent, T.success);
});

test('ხელახალი დაჭერა: დოკუმენტი მხოლოდ ქეშშია — სერვერის დასტური არ არის', async () => {
  // 17. ოფლაინში ქეშში ჩვენსავე რიგში მდგარი ჩანაწერია. `fromCache` სერვერის
  // დასტური არ არის: „მიღებულია" რომ გვეთქვა, კლიენტი წავიდოდა, ჩანაწერი კი
  // (მუდმივობის გარეშე) ჩანართის დახურვასთან ერთად დაიკარგებოდა. ამიტომ
  // ქეშში ნანახი დოკუმენტი წარმატებად არ ითვლება: ვწერთ ხელახლა (ნომერი
  // იგივეა, დუბლი არ იქმნება) და ოფლაინში ეს „რიგშია"-ს იძლევა.
  const r = await start({ write: 'lostAck', getMode: 'cache', offlineAfter: true });
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.failed);
  r.submit();
  await r.advance(30000);
  assert.notStrictEqual(r.root.status.textContent, T.success,
    'ქეშიდან წაკითხვა სერვერის დასტური არ არის');
  assert.strictEqual(r.root.status.textContent, T.queued);
  assert.strictEqual(r.db.setCalls, 2, 'ქეშის „არსებობა" ჩანაწერის გამოტოვების საფუძველი არ არის');
});

test('ხელახალი დაჭერა: ქსელი არ არის, ჩანაწერი უკვე არსებობს — წარმატებაა', async () => {
  // 18. წაკითხვა „unavailable"-ით ვარდება — არ ვიცით. ვწერთ, წესები
  // განახლებას უარყოფს, და ეს უარყოფა ჯავშნის არსებობაა და არა ჩავარდნა.
  const r = await start({ write: 'lostAck', getMode: 'unavailable' });
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.failed);
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.success);
  assert.strictEqual(r.docs().length, 1);
});

test('წესების უარყოფა წარმატებად არ ითვლება, ხელახლაც', async () => {
  // 19. თუ წესები ჩანაწერსაც უარყოფს, ორი დაჭერის მერეც ჩავარდნაა — ეს
  // „არსებული ჯავშნის" ლოგიკით არ უნდა დაიმალოს.
  const r = await start({ write: 'denied', getMode: 'unavailable' });
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.failed);
  r.submit();
  await settle();
  assert.strictEqual(r.root.status.textContent, T.failed);
  assert.strictEqual(r.docs().length, 0);
});

test('ლოდინისას მანქანა შეიცვალა: ეს უკვე სხვა მოთხოვნაა და გაგზავნა ჩერდება', async () => {
  // 20. ორივე მანქანის ფასი ერთია, ამიტომ ფიგურა არ შეცვლილა — მაგრამ
  // კლიენტმა Audi-ზე დააჭირა გაგზავნას და არა BMW-ზე. ფასის გარდა მანქანაც
  // და თარიღებიც ჯავშნის ნაწილია: შეცვლილი მანქანა ისევე აჩერებს გაგზავნას,
  // როგორც შეცვლილი ფასი. მეორე დაჭერა უკვე BMW-ს ეხება, და მისი ფასი
  // ცოცხალი არ არის — 'live' მისთვის ტყუილი იქნებოდა.
  const base = { p1: 100, p7: 90, p30: 80, dep: 500 };
  const same = { name: 'Audi Q5', p1: 100, p7: 90, p30: 80, dep: 500, updatedAt: ago(HOUR) };
  const r = await start({ cars: { 'audi-q5': base, 'bmw-x5': Object.assign({}, base) },
                          fleet: same, fleetSlug: 'audi-q5', fetchAfter: 500 });
  r.submit();
  r.root.fields.car_slug = 'bmw-x5';
  r.root.fields.requested_car = 'BMW X5';
  await r.advance(500);
  assert.strictEqual(r.docs().length, 0, 'Audi-ზე დაჭერილი გაგზავნა BMW-ს ჯავშანს არ უნდა წერდეს');
  assert.strictEqual(r.root.button.disabled, false, 'ღილაკი ისევ უნდა გაიხსნას');
  assert.notStrictEqual(r.root.status.textContent, T.sending);
  r.submit();
  await r.advance(500);
  const doc = r.docs()[0];
  assert.ok(doc, 'მეორე დაჭერა უკვე BMW-ზეა');
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(doc.carSlug, 'bmw-x5');
  assert.strictEqual(doc.priceSource, 'built');
});

test('ლოდინისას თარიღები შეიცვალა: იმავე ხანგრძლივობის ფასიც არ აშავებს', async () => {
  // 23. თარიღი იმავე ხანგრძლივობით გადაიწია (2 ღამე → 2 ღამე) — ფიგურა
  // იგივეა, ჯავშანი კი სხვა დღეებზე. კლიენტს ეს ჯერ უნდა დაენახა.
  const r = await start({ fleet: LIVE_FLEET(), fetchAfter: 500 });
  await r.advance(500);
  r.submit();
  r.root.fields.start = ymd(10);
  r.root.fields.end = ymd(12);
  await r.advance(500);
  assert.strictEqual(r.docs().length, 0, 'კლიენტს ამ თარიღებზე გაგზავნა არ დაუჭერია');
  assert.strictEqual(r.root.button.disabled, false);
  r.submit();
  await r.advance(500);
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(r.docs()[0].start, ymd(10));
  assert.strictEqual(r.docs()[0].end, ymd(12));
});

test('ცოცხალ დოკუმენტს p1 აკლია ან ნულია — ჩაშენებული ფასი \'live\'-ად არ იწერება', async () => {
  // 24. ნაწილობრივი ღრუბლის დოკუმენტი: ახალია, მაგრამ p1 არ აქვს. ფასი
  // deploy-ის დღისაა, პატრონს ის არ დაუდგენია — ეტიკეტი ამას უნდა ამბობდეს.
  for (const bad of [{ p7: 140, p30: 120, dep: 700 }, { p1: 0, p7: 140, p30: 120, dep: 700 }]) {
    const r = await start({ fleet: Object.assign({ name: 'Audi Q5', updatedAt: ago(HOUR) }, bad), fetchAfter: 500 });
    await r.advance(500);
    r.submit();
    await settle();
    const doc = r.docs()[0];
    assert.ok(doc, 'ფასი არ შეცვლილა — ერთი დაჭერა საკმარისია');
    assert.strictEqual(doc.dailyRateGel, 100, 'ჩაშენებული ფასია');
    assert.strictEqual(doc.priceSource, 'built', JSON.stringify(bad));
  }
});

test('ცოცხალ დოკუმენტს დეპოზიტი აკლია — დეპოზიტი ჩაშენებულია და \'live\' ტყუილია', async () => {
  // 25. p1 ცოცხალია, დეპოზიტი კი deploy-ის დღისაა. ეტიკეტი 'live' ყველა ციფრს
  // აღწერდა, ამიტომ ჩანაწერი ამას 'built'-ად უნდა ამბობდეს.
  const r = await start({ fleet: { name: 'Audi Q5', p1: 150, p7: 140, p30: 120, updatedAt: ago(HOUR) }, fetchAfter: 500 });
  await r.advance(500);
  r.submit();
  await settle();
  const doc = r.docs()[0];
  assert.strictEqual(doc.dailyRateGel, 150);
  assert.strictEqual(doc.depositGel, 500, 'დეპოზიტი ჩაშენებულია');
  assert.strictEqual(doc.priceSource, 'built');
});

test('72 საათზე მეტხანს ღია გვერდი ძველ ცოცხალ ფასს \'live\'-ად არ აწერს', async () => {
  // 26. ცოცხალი დოკუმენტი გვერდის გახსნისას ახალი იყო (70 სთ) და ფორმაში
  // ჩაჯდა. გვერდი კიდევ 3 საათი ღია დარჩა — დოკუმენტი ახლა 73 საათისაა და
  // აღარ სანდოა. ფორმა ისევ 150-ს არ უნდა ეუბნებოდეს კლიენტს 'live'-ად.
  const r = await start({ fleet: Object.assign(LIVE_FLEET(), { updatedAt: ago(70 * HOUR) }) });
  assert.ok(r.root.quote.textContent.includes('150 ₾'), r.root.quote.textContent);
  r.skew(3 * HOUR);
  r.submit();
  await r.advance(3000);
  assert.strictEqual(r.docs().length, 0, 'ფასი შეიცვალა — კლიენტმა ჯერ უნდა ნახოს');
  assert.ok(r.root.quote.textContent.includes('100 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  const doc = r.docs()[0];
  assert.ok(doc);
  assert.strictEqual(doc.dailyRateGel, 100);
  assert.strictEqual(doc.priceSource, 'built');
});

test('366 ღამე: კლიენტი ამას ფორმის შევსებამდე გაიგებს და არაფერი იგზავნება', async () => {
  // 27. წესები days <= 365-ს მოითხოვს. 366 ღამეს ფასი ეწერებოდა, გაგზავნა კი
  // სამუდამოდ „ვერ გაიგზავნა"-ით სრულდებოდა — ხელახალი ცდა ვერაფერს შეცვლიდა.
  const r = await start({ fields: { start: ymd(1), end: ymd(367) } });
  assert.ok(r.root.quote.textContent.includes(T.tooLong), r.root.quote.textContent);
  r.submit();
  await r.advance(5000);
  assert.strictEqual(r.docs().length, 0);
  assert.strictEqual(r.root.errs.end.textContent, T.tooLong);
  assert.strictEqual(r.root.button.disabled, false);
  // 365 ღამე ჯერ კიდევ გადის.
  const ok = await start({ fields: { start: ymd(1), end: ymd(366) } });
  assert.ok(!ok.root.quote.textContent.includes(T.tooLong), ok.root.quote.textContent);
  ok.submit();
  await settle();
  assert.strictEqual(ok.docs().length, 1);
  assert.strictEqual(ok.docs()[0].days, 365);
});

test('80 სიმბოლოზე გრძელი slug და 120-ზე გრძელი სახელი წესებს არ ეჯახება', async () => {
  // 28. წესები carSlug <= 80, carName <= 120. გრძელი მნიშვნელობა სამუდამოდ
  // უარყოფილი იქნებოდა; მოთხოვნა 'any'-ით იგზავნება (მოდელს პატრონი ირჩევს),
  // სახელი კი პირველ 120 სიმბოლომდე ჭრილდება. ტესტი ზუსტ მნიშვნელობებს
  // ამოწმებს და არა მხოლოდ სიგრძეს — ცარიელი ველი სიგრძეს გაივლიდა.
  const r = await start({ fields: { car_slug: 'x'.repeat(81), requested_car: 'Y'.repeat(200) } });
  r.submit();
  await settle();
  const doc = r.docs()[0];
  assert.ok(doc, 'მოთხოვნა არ უნდა დაიკარგოს');
  assert.strictEqual(doc.carSlug, 'any');
  assert.strictEqual(doc.carName, 'Y'.repeat(120));
  // საზღვარი: ზუსტად 80 და 120 უცვლელი რჩება.
  const edge = await start({ fields: { car_slug: 'x'.repeat(80), requested_car: 'Z'.repeat(120) } });
  edge.submit();
  await settle();
  assert.strictEqual(edge.docs()[0].carSlug, 'x'.repeat(80));
  assert.strictEqual(edge.docs()[0].carName, 'Z'.repeat(120));
});

test('ნაწილობრივი ცოცხალი ფასი (დეპოზიტის გარეშე) ვადის გასვლისას ძველი ფასით აღარ იგზავნება', async () => {
  // 29. p1 ცოცხალია, დეპოზიტი ჩაშენებული — d.priced=false, მაგრამ ფასი მაინც
  // დოკუმენტიდან არის FH_CFG.cars-ში. ვადა 'live'-ობის ეტიკეტზე არ
  // არის დამოკიდებული: 72 საათს გადაცილებული დოკუმენტის 150 ₾ ფორმაში არ რჩება.
  const r = await start({ fleet: { name: 'Audi Q5', p1: 150, p7: 140, p30: 120, updatedAt: ago(70 * HOUR) } });
  assert.ok(r.root.quote.textContent.includes('150 ₾'), r.root.quote.textContent);
  r.skew(3 * HOUR);
  r.submit();
  await r.advance(3000);
  assert.strictEqual(r.docs().length, 0, 'ფასი შეიცვალა — კლიენტმა ჯერ უნდა ნახოს');
  assert.ok(r.root.quote.textContent.includes('100 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  assert.strictEqual(r.docs()[0].dailyRateGel, 100);
  assert.strictEqual(r.docs()[0].priceSource, 'built');
});

test('რიგში მდგარი ჩანაწერის დასტური გადაწერილ ფორმას „მიღებულია"-ს არ აწერს', async () => {
  // 30. კლიენტმა „რიგშია" ნახა და ტელეფონი გაასწორა. მერე ძველი ჩანაწერი
  // დადასტურდა. დასტური იმ მოთხოვნას ეკუთვნის, რომელიც რიგში ჩადგა; ახალი
  // ტექსტით სავსე ფორმაზე „მიღებულია" ტყუილი იქნებოდა, ფორმის გასუფთავება
  // კი კლიენტის ახალ ტექსტს წაშლიდა. ამიტომ ფორმას და სტატუსს არ ვეხებით.
  const r = await start({ write: 'hang' });
  r.submit();
  await r.advance(30000);
  assert.strictEqual(r.root.status.textContent, T.queued);
  r.root.fields.phone = '+995599000111';
  r.ack();
  await settle();
  assert.strictEqual(r.docs().length, 1, 'ძველი მოთხოვნა სერვერზე მივიდა');
  assert.notStrictEqual(r.root.status.textContent, T.success, 'ახალი ტექსტი ჯერ არ გაგზავნილა');
  assert.strictEqual(r.root.fields.phone, '+995599000111', 'კლიენტის ახალი ტექსტი არ იშლება');
  assert.strictEqual(r.root.fields.name, 'Nino Beridze');
});

const PRIUS = { 'toyota-prius': { p1: 75, p7: 68, p30: 56, dep: 300 } };

test('FH_BOOKING.open დიალოგს ხსნის, მანქანას ირჩევს და შენიშვნას ავსებს', async () => {
  const r = await start({ dialog: true, cars: PRIUS, fields: { car_slug: '', requested_car: '' } });
  assert.strictEqual(r.win.FH_BOOKING.open({ car: 'toyota-prius', notes: 'x' }), true);
  assert.strictEqual(r.dialog.hidden, false);
  assert.strictEqual(r.root.fields.car_slug, 'toyota-prius');
  assert.strictEqual(r.root.fields.requested_car, 'Toyota Prius');
  assert.strictEqual(r.choice.name.textContent, 'Toyota Prius');
  assert.strictEqual(r.choice.hidden, false);
  assert.strictEqual(r.root.fields.notes, 'x');
  assert.ok(r.root.quote.textContent.includes('75 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(r.docs()[0].carSlug, 'toyota-prius');
  assert.strictEqual(r.docs()[0].notes, 'x');
});

test('FH_BOOKING.open კლიენტის დაწერილ შენიშვნას არ შლის', async () => {
  const r = await start({ dialog: true, cars: PRIUS });
  r.win.FH_BOOKING.open({ notes: 'მარშრუტი 1' });
  // კლიენტს ხელი არ უხლია — მარშრუტი შეიცვალა და შენიშვნაც ახალია.
  r.win.FH_BOOKING.open({ notes: 'მარშრუტი 2' });
  assert.strictEqual(r.root.fields.notes, 'მარშრუტი 2');
  r.root.fields.notes = 'მარშრუტი 2, ბავშვის სავარძელიც მინდა';
  r.win.FH_BOOKING.open({ notes: 'მარშრუტი 3' });
  assert.strictEqual(r.root.fields.notes, 'მარშრუტი 2, ბავშვის სავარძელიც მინდა');
  // ძალიან გრძელი მარშრუტი 1500 სიმბოლომდე იჭრება.
  r.root.fields.notes = '';
  r.win.FH_BOOKING.open({ notes: 'ა'.repeat(4000) });
  assert.strictEqual(r.root.fields.notes.length, 1500);
});

test('FH_BOOKING.open: უცნობი მანქანა არ ირჩევა; დიალოგის გარეშე false', async () => {
  const r = await start({ dialog: true, cars: PRIUS });
  assert.strictEqual(r.win.FH_BOOKING.open({ car: 'no-such-car', notes: 'x' }), true);
  assert.strictEqual(r.root.fields.car_slug, '');
  assert.strictEqual(r.choice.hidden, true);
  assert.strictEqual(r.win.FH_BOOKING.open(), true, 'opts არასავალდებულოა');
  const bare = await start({ cars: PRIUS });
  assert.strictEqual(bare.win.FH_BOOKING.open({ car: 'toyota-prius', notes: 'x' }), false);
});

// ── გაშვების წინა გასწორება (2026-12-27): არავინ იკარგება, ტყუილი არ იწერება ──
const LANGS = ['en', 'ka', 'ru', 'fa', 'he', 'ar'];
const GREETING = {
  en: "Hello! I'd like to rent a car from rentup.ge.",
  ka: 'გამარჯობა! მინდა მანქანის დაქირავება rentup.ge-დან.',
  ru: 'Здравствуйте! Хочу арендовать автомобиль на rentup.ge.',
  he: 'שלום! אני רוצה לשכור רכב דרך rentup.ge.',
  ar: 'مرحبًا! أود استئجار سيارة من rentup.ge.',
  fa: 'سلام! می‌خواهم از rentup.ge خودرو اجاره کنم.',
};
const HOURLESS = { name: 'Audi Q5', p1: 150, p7: 140, p30: 120, dep: 700 };
/// The state every failed send must end in: the form still full, the button
/// alive, a WhatsApp link that carries the request.
function assertFailState(r, fields) {
  assert.strictEqual(r.root.button.disabled, false, 'ღილაკი ისევ უნდა გაიხსნას');
  assert.strictEqual(r.root.fail.hidden, false, 'WhatsApp-ისა და ზარის ბლოკი არ ჩანს');
  assert.strictEqual(r.root.done.hidden, true, 'წარმატების პანელი არ უნდა ჩანდეს');
  assert.ok(r.root.status.textContent.length > 10, 'ტექსტი ცარიელია');
  assert.notStrictEqual(r.root.status.textContent, T.sending);
  assert.ok(r.root.failWa.href.indexOf('https://wa.me/995000000001?text=') === 0, r.root.failWa.href);
  const f = Object.assign({ name: 'Nino Beridze', requested_car: 'Audi Q5', start: ymd(1), end: ymd(3) }, fields || {});
  Object.keys(f).forEach(function (k) {
    assert.ok(r.root.failWa.text.includes(f[k]), k + ' აკლია: ' + r.root.failWa.text);
    assert.strictEqual(r.root.fields[k], f[k], 'ფორმა არ უნდა დაცარიელდეს: ' + k);
  });
}
function assertFailedEvent(r, reason) {
  const ev = r.named('booking_failed');
  assert.strictEqual(ev.length, 1, JSON.stringify(r.events));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ev[0].params)), { reason: reason, car: 'audi-q5', days: 2 });
}

test('შემოწმებული ფორმულირებები', async () => {
  assert.strictEqual(TEXT.ar.errPast, 'هذا التاريخ قد مضى.');
  assert.strictEqual(TEXT.fa.busy, 'به نظر می‌رسد این خودرو در این تاریخ‌ها رزرو شده است — با این حال درخواست شما را بررسی می‌کنیم.');
  assert.strictEqual(TEXT.ru.busy, 'Похоже, на эти даты эта модель занята — мы всё равно рассмотрим ваш запрос.');
  for (const k of ['season', 'seasonPart']) {
    assert.ok(TEXT.he[k].startsWith('תוספת עונתית של {p}% ליולי–אוגוסט כבר כלולה במחיר ההשכרה'), TEXT.he[k]);
    assert.ok(TEXT.ar[k].startsWith('الزيادة الموسمية {p}% لشهري يوليو وأغسطس محتسبة ضمن الإيجار'), TEXT.ar[k]);
  }
});

test('ყველა შეტყობინება ექვსივე ენაზეა და ინგლისურს არ იმეორებს', async () => {
  for (const name of ['TEXT', 'WA_TEXT']) {
    const table = tableOf(name), keys = Object.keys(table.en).sort();
    assert.deepStrictEqual(Object.keys(table).sort(), LANGS.slice().sort());
    for (const l of LANGS) {
      assert.deepStrictEqual(Object.keys(table[l]).sort(), keys, name + '.' + l);
      for (const k of keys) {
        assert.ok(String(table[l][k]).trim(), l + '.' + k);
        if (l !== 'en') assert.notStrictEqual(table[l][k], table.en[k], name + '.' + l + '.' + k + ' ინგლისურია');
      }
    }
  }
  assert.strictEqual(TEXT.ar.deposit, 'الوديعة', 'التأمين დაზღვევაა და არა დეპოზიტი');
});

test('SDK ვერ იტვირთება (Google დაბლოკილია): ჩავარდნა მაშინვე, WhatsApp-ით', async () => {
  const r = await start({ sdk: 'blocked', fields: { pickup: 'აეროპორტი' } });
  r.submit();
  await r.advance(1);
  assertFailState(r, { pickup: 'აეროპორტი' });
  assert.strictEqual(r.root.status.textContent, T.failed);
  assertFailedEvent(r, 'blocked');
  assert.strictEqual(r.docs().length, 0);
});

test('SDK საერთოდ არ პასუხობს: 15 წამში ჩავარდნის მდგომარეობა', async () => {
  // ცოცხალი ფასიც ჩამოკიდებულია — ორივე ლოდინი ერთად 15 წამს არ სცდება.
  const r = await start({ sdk: 'hang', fetchHangs: true });
  r.submit();
  await r.advance(14900);
  assert.strictEqual(r.root.status.textContent, T.sending);
  await r.advance(100);
  assertFailState(r);
  assertFailedEvent(r, 'blocked');
});

test('auth.js საერთოდ არ ჩაიტვირთა: ჩავარდნის მდგომარეობა და არა სიჩუმე', async () => {
  const r = await start({ sdk: 'absent' });
  r.submit();
  await r.advance(1);
  assertFailState(r);
  assertFailedEvent(r, 'blocked');
});

test('ჩაწერა არ დასტურდება: 15 წამში ჩავარდნა; გვიანი დასტური მაინც წარმატებაა', async () => {
  const r = await start({ write: 'hang' });
  r.submit();
  await r.advance(15000);
  assertFailState(r);
  assert.strictEqual(r.root.status.textContent, T.queued);
  assertFailedEvent(r, 'timeout');
  r.ack();
  await settle();
  assert.strictEqual(r.root.done.hidden, false);
  assert.strictEqual(r.docs().length, 1);
});

test('შესვლა ჩამოკიდებულია ან უარყოფილია: ჩავარდნის მდგომარეობა', async () => {
  const hang = await start({ anon: 'hang' });
  hang.submit();
  await hang.advance(15000);
  assertFailState(hang);
  assert.strictEqual(hang.root.status.textContent, T.failed, 'ჩაწერა ჯერ არ დაწყებულა — „თავად გაიგზავნება" ტყუილია');
  assertFailedEvent(hang, 'timeout');
  for (const [code, reason] of [['auth/network-request-failed', 'network'], ['auth/admin-restricted-operation', 'denied']]) {
    const r = await start({ anon: code });
    r.submit();
    await r.advance(1);
    assertFailState(r);
    assertFailedEvent(r, reason);
  }
});

const LEAST = ['carSlug', 'created', 'days', 'end', 'lang', 'name', 'paymentStatus', 'phone', 'start', 'status', 'uid'];

test('permission-denied: ზუსტად ერთი ხელახალი ცდა, იმავე id-ით და მინიმალური ველებით', async () => {
  const r = await start({ write: 'deniedFull' });
  r.submit();
  await settle();
  assert.strictEqual(r.db.writes.length, 2);
  assert.strictEqual(r.db.writes[0].id, r.db.writes[1].id, 'id იგივე უნდა იყოს');
  assert.deepStrictEqual(Object.keys(r.db.writes[1].data).sort(), LEAST);
  assert.strictEqual(r.db.writes[1].data.uid, 'u1');
  assert.strictEqual(r.db.writes[1].data.lang, 'ka', 'ენის გარეშე პატრონი ნომრის ქვეყანას ვერ ხვდება');
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(r.root.done.hidden, false, 'კლიენტი ჩვეულებრივ წარმატებას ხედავს');
  assert.strictEqual(r.named('booking_failed').length, 0);
  assert.strictEqual(r.named('booking_request').length, 1);
});

test('მინიმალური ცდა: ენა, რომელსაც წესები არ იცნობს, ჩანაწერს არ აგდებს', async () => {
  const r = await start({ write: 'deniedFull', lang: 'xx' });
  r.submit();
  await settle();
  assert.strictEqual('lang' in r.db.writes[1].data, false);
});

test('ორივე ცდა უარყოფილია: ჩავარდნის მდგომარეობა, მესამე ცდა არ არის', async () => {
  const r = await start({ write: 'denied' });
  r.submit();
  await settle();
  assert.strictEqual(r.db.writes.length, 2);
  assertFailState(r);
  assertFailedEvent(r, 'denied');
});

test('ორმაგი დაჭერა მინიმალური ცდის დროსაც ერთ დოკუმენტს ქმნის', async () => {
  const r = await start({ write: 'deniedFull', writeAfter: 2000 });
  r.submit();
  r.submit();
  await settle();
  await r.advance(2500);      // პირველი უარყოფილია, მინიმალური გზაშია
  assert.strictEqual(r.db.writes.length, 2);
  r.submit();
  await r.advance(5000);
  assert.strictEqual(r.db.writes.length, 2);
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(r.named('booking_request').length, 1);
});

test('უარყოფა, რომელიც უკვე ჩაწერილ ჯავშანს ეხება, წარმატებაა და არა ჩავარდნა', async () => {
  // SDK დაკარგული დასტურის მერე იმავე ჩანაწერს თავად იმეორებს; წესებისთვის ეს
  // უკვე განახლებაა და უარყოფილია, თუმცა ჯავშანი სერვერზეა.
  const r = await start({ write: 'lostDenied' });
  r.submit();
  await settle();
  assert.strictEqual(r.root.done.hidden, false);
  assert.strictEqual(r.db.writes.length, 1, 'არსებულ ჯავშანზე მეორე ჩაწერა ზედმეტია');
  assert.strictEqual(r.docs().length, 1);
});

test('გვერდის მისამართის # შეიცვალა ჩავარდნის მერე: ხელახალი გაგზავნა დუბლს არ ქმნის', async () => {
  const r = await start({ write: 'lostAck' });
  r.submit();
  await settle();
  r.sandbox.location.href = 'https://rentup.ge/map/#tour=other';
  r.submit();
  await settle();
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(r.root.done.hidden, false);
});

test('ხაფანგი შევსებულია: არაფერი იწერება, ადამიანი WhatsApp-ს იღებს', async () => {
  const r = await start({ fields: { rq_ref7: 'x' } });
  r.submit();
  await r.advance(20000);
  assert.strictEqual(r.db.setCalls, 0);
  assertFailState(r);
  assertFailedEvent(r, 'invalid');
  // `company` აღარ არის ხაფანგი: ბრაუზერი მას თავად ავსებს.
  const ok = await start({ fields: { company: 'ACME' } });
  ok.submit();
  await settle();
  assert.strictEqual(ok.docs().length, 1);
});

test('სპარსული და არაბული ციფრები ლათინურად ინახება', async () => {
  for (const [typed, stored] of [['۰۹۱۲۳۴۵۶۷۸۹', '09123456789'], ['+٩٦٦ ٥٠ ١٢٣ ٤٥٦٧', '+966 50 123 4567'],
    [' \u200e+995 555 12 34 56 ', '+995 555 12 34 56']]) {
    const r = await start({ fields: { phone: typed } });
    r.submit();
    await settle();
    assert.strictEqual((r.docs()[0] || {}).phone, stored);
  }
});

test('ერთი და იგივე დღე: ერთი დღე, ერთდღიანი ტარიფით', async () => {
  const r = await start({ fields: { start: ymd(1), end: ymd(1) } });
  assert.ok(r.root.quote.textContent.includes('100 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  const d = r.docs()[0];
  assert.strictEqual(d.days, 1);
  assert.strictEqual(d.dailyRateGel, 100);
  assert.strictEqual(d.rentalGel, 100);
  assert.strictEqual(d.depositGel, 500);
});

test('ერთი დღე ივლისში სეზონურ დანამატსაც შეიცავს', async () => {
  const r = await start({ dialog: true, fields: { start: '2027-07-10', end: '2027-07-10' } });
  r.cfg.season = { peakMonths: [7, 8], peakPercent: 15 };
  r.win.FH_BOOKING.open({ car: 'audi-q5' });
  assert.ok(r.root.quote.textContent.includes('115 ₾'), r.root.quote.textContent);
});

test('„1 დღე" ყველა ენაზე მხოლობითშია; არაბული მრავლობითი სწორია', async () => {
  const day = { en: '1 day ', he: 'יום אחד', ar: 'يوم واحد', ka: '1 დღე', ru: '1 дн.', fa: 'یک روز' };
  for (const l of LANGS) {
    const r = await start({ lang: l, fields: { start: ymd(1), end: ymd(2) } });
    assert.ok(r.root.quote.textContent.indexOf(day[l]) === 0, l + ': ' + r.root.quote.textContent);
  }
  const he2 = await start({ lang: 'he', fields: { start: ymd(1), end: ymd(3) } });
  assert.ok(he2.root.quote.textContent.indexOf('יומיים ·') === 0, he2.root.quote.textContent);
  for (const [n, txt] of [[2, 'يومان'], [5, '5 أيام'], [14, '14 يومًا']]) {
    const r = await start({ lang: 'ar', fields: { start: ymd(1), end: ymd(1 + n) } });
    assert.ok(r.root.quote.textContent.indexOf(txt) === 0, r.root.quote.textContent);
  }
});

test('წარმატება: ფორმას პანელი ცვლის — ტექსტი, მანქანა, თარიღები, WhatsApp', async () => {
  const want = {
    en: "Request received. We'll contact you shortly to confirm the car and the details.",
    ka: 'მოთხოვნა მიღებულია. მალე დაგიკავშირდებით მანქანისა და დეტალების დასადასტურებლად.',
    ru: 'Заявка получена. Мы скоро свяжемся с вами, чтобы подтвердить автомобиль и детали.',
    he: 'הבקשה התקבלה. ניצור איתך קשר בקרוב כדי לאשר את הרכב והפרטים.',
    ar: 'تم استلام طلبك. سنتواصل معك قريبًا لتأكيد السيارة والتفاصيل.',
    fa: 'درخواست شما دریافت شد. به‌زودی برای تأیید خودرو و جزئیات با شما تماس می‌گیریم.',
  };
  for (const l of LANGS) {
    const r = await start({ lang: l });
    r.submit();
    await settle();
    const d = r.root.done;
    assert.strictEqual(d.hidden, false);
    assert.strictEqual(r.root.hidden, true, 'ფორმა უნდა დაიმალოს');
    assert.strictEqual(d.text.textContent, want[l]);
    assert.strictEqual(d.car.textContent, 'Audi Q5');
    assert.ok(d.dates.textContent.includes(ymd(1)) && d.dates.textContent.includes(ymd(3)));
    assert.ok(d.wa.text.indexOf(GREETING[l]) === 0 && d.wa.text.includes('Audi Q5'), d.wa.text);
    assert.ok(d.focused && d.scrolled, 'პანელი უნდა გამოჩნდეს და ფოკუსი მიიღოს');
  }
});

test('წარმატების მერე დახურული დიალოგი ისევ ფორმით იხსნება', async () => {
  const r = await start({ dialog: true });
  r.win.FH_BOOKING.open({ car: 'audi-q5' });
  Object.assign(r.root.fields, { start: ymd(1), end: ymd(3) });
  r.submit();
  await settle();
  assert.strictEqual(r.root.done.hidden, false);
  r.close();
  assert.strictEqual(r.dialog.hidden, true);
  r.win.FH_BOOKING.open({ car: 'audi-q5' });
  assert.strictEqual(r.root.done.hidden, true);
  assert.strictEqual(r.root.hidden, false);
  assert.strictEqual(r.root.status.textContent, '');
});

test('WhatsApp ბმული თავიდანვე ცოცხალია, გვერდის ენაზე, და ფორმას მიჰყვება', async () => {
  for (const l of LANGS) {
    const r = await start({ lang: l, dialog: true, fields: { start: '', end: '', car_slug: '', requested_car: '', name: '', phone: '' } });
    assert.strictEqual(r.root.wa.href, 'https://wa.me/995000000001?text=' + encodeURIComponent(GREETING[l]));
    r.type('start', ymd(4));
    r.type('end', ymd(6));
    r.win.FH_BOOKING.open({ car: 'audi-q5' });
    const t = r.root.wa.text;
    assert.ok(t.indexOf(GREETING[l]) === 0, t);
    assert.ok(t.includes(ymd(4)) && t.includes(ymd(6)), t);
    assert.ok(/audi-q5/i.test(t), t);
    if (l !== 'en') assert.ok(!/\b(Car|Dates|Name|Pickup|Hello)\b/.test(t), 'ინგლისური: ' + t);
  }
});

test('ფასი გაგზავნისას შეიცვალა: შეტყობინება ჩანს, ღილაკი ცოცხალია', async () => {
  const want = {
    en: 'The price was just updated. Please check it and send again.',
    ka: 'ფასი ახლახან განახლდა. გთხოვთ, გადაამოწმოთ და თავიდან გაგზავნოთ.',
    ru: 'Цена только что обновилась. Проверьте её и отправьте ещё раз.',
    he: 'המחיר התעדכן זה עתה. בדקו אותו ושלחו שוב.',
    ar: 'تم تحديث السعر للتو. يرجى التحقق منه ثم الإرسال مرة أخرى.',
    fa: 'قیمت همین حالا به‌روز شد. لطفاً آن را بررسی کنید و دوباره ارسال کنید.',
  };
  for (const l of LANGS) {
    const r = await start({ lang: l, fleet: LIVE_FLEET(), fetchAfter: 500 });
    r.submit();
    await r.advance(500);
    assert.strictEqual(r.root.status.textContent, want[l]);
    assert.strictEqual(r.root.button.disabled, false);
    assert.strictEqual(r.root.fail.hidden, true, 'ეს ჩავარდნა არ არის');
    assert.strictEqual(r.named('booking_failed').length, 0);
  }
});

test('რასაც წესი უარყოფს, ფორმა გაგზავნამდე ველთან წერს', async () => {
  const cases = [
    [{ name: 'a' }, 'name', 'errName'], [{ name: '  ა ' }, 'name', 'errName'], [{ name: '😀' }, 'name', 'errName'],
    [{ name: 'ა'.repeat(121) }, 'name', 'errLong'],
    [{ phone: '1234' }, 'phone', 'errPhone'], [{ phone: 'call me later' }, 'phone', 'errPhone'],
    [{ phone: '1'.repeat(33) }, 'phone', 'errPhone'],
    [{ email: 'x'.repeat(160) + '@a.ge' }, 'email', 'errEmail'], [{ email: 'nino' }, 'email', 'errEmail'],
    [{ pickup: 'x'.repeat(161) }, 'pickup', 'errLong'], [{ dropoff: 'x'.repeat(161) }, 'dropoff', 'errLong'],
    [{ notes: 'x'.repeat(2001) }, 'notes', 'errLong'],
    [{ start: '' }, 'start', 'choose'], [{ end: '' }, 'end', 'choose'],
    [{ end: '20277-01-01' }, 'end', 'choose'],
    [{ start: ymd(5), end: ymd(2) }, 'end', 'invalid'], [{ start: ymd(-3), end: ymd(2) }, 'start', 'errPast'],
    [{ start: ymd(1), end: ymd(367) }, 'end', 'tooLong'],
  ];
  for (const [f, field, key] of cases) {
    const r = await start({ fields: f });
    r.submit();
    await r.advance(20000);
    const label = JSON.stringify(f).slice(0, 60);
    assert.strictEqual(r.db.setCalls, 0, label);
    assert.strictEqual((r.root.errs[field] || {}).textContent, T[key], label);
    assert.strictEqual(r.root.focused, field, label);
    assert.strictEqual(r.root.button.disabled, false);
  }
  // გასწორების მერე შეტყობინება ქრება და მოთხოვნა მიდის.
  const r = await start({ fields: { phone: '12' } });
  r.submit();
  await settle();
  r.type('phone', '+995555123456');
  r.submit();
  await settle();
  assert.strictEqual(r.root.errs.phone.textContent, '');
  assert.strictEqual(r.docs().length, 1);
});

test('phoneLive გამორთულია: ტელეფონის დოკუმენტი არც ფასს ცვლის და არც „დაკავებულია"-ს წერს', async () => {
  for (const settings of [null, {}, { phoneLive: false }, { phoneLive: 'true' }, { phoneLive: 1 }]) {
    const r = await start({ settings: settings, fleet: LIVE_FLEET(), avail: BUSY_CALENDAR(HOUR) });
    const label = JSON.stringify(settings);
    assert.ok(r.root.quote.textContent.includes('100 ₾'), label + r.root.quote.textContent);
    assert.ok(!r.root.quote.textContent.includes(T.busy), label);
    r.submit();
    await settle();
    assert.strictEqual(r.docs()[0].priceSource, 'built', label);
  }
  const on = await start({ settings: { phoneLive: true }, fleet: LIVE_FLEET(), avail: BUSY_CALENDAR(HOUR) });
  assert.ok(on.root.quote.textContent.includes('150 ₾'));
  assert.ok(on.root.quote.textContent.includes(T.busy));
});

test('phoneLive გამორთულია: პატრონის ხელით დაწერილი ფასი მაინც მოქმედებს', async () => {
  const at = ago(1000 * HOUR);
  const r = await start({ settings: null, fleet: Object.assign({}, HOURLESS, { updatedAt: at, webAt: at }) });
  assert.ok(r.root.quote.textContent.includes('150 ₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  assert.strictEqual(r.docs()[0].priceSource, 'live');
  assert.strictEqual(r.fetched.filter(function (u) { return /fleet\/_settings$/.test(u); }).length, 1, 'ერთხელ იკითხება');
});

test('საათის გადაწევა: მხოლოდ დაბრუნების დღეს დაკავებული მანქანა თავისუფალია', async () => {
  const tz = process.env.TZ;
  try {
    for (const zone of ['Asia/Jerusalem', 'Europe/Berlin', 'Asia/Tbilisi']) {
      process.env.TZ = zone;
      const f = { start: '2027-10-29', end: '2027-11-01' };
      const free = { from: '2027-10-28', free: [1, 1, 1, 1, 0, 1], updatedAt: ago(HOUR) };
      const r = await start({ fields: f, avail: free });
      assert.ok(!r.root.quote.textContent.includes(T.busy), zone);
      const last = await start({ fields: f, avail: Object.assign({}, free, { free: [1, 1, 1, 0, 1, 1] }) });
      assert.ok(last.root.quote.textContent.includes(T.busy), zone + ' ბოლო ღამე');
    }
  } finally { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
});

test('დამახსოვრებული წარსული თარიღი დიალოგში არ ჯდება', async () => {
  const r = await start({ dialog: true, saved: { start: ymd(-9), end: ymd(-6) }, fields: { start: '', end: '' } });
  r.win.FH_BOOKING.open();
  assert.strictEqual(r.root.fields.start, '');
  assert.strictEqual(r.root.fields.end, '');
  const ok = await start({ dialog: true, saved: { start: ymd(9), end: ymd(12) }, fields: { start: '', end: '' } });
  ok.win.FH_BOOKING.open();
  assert.strictEqual(ok.root.fields.start, ymd(9));
  assert.strictEqual(ok.root.fields.end, ymd(12));
});

// ── შემოწმების შენიშვნები (რაუნდი 1) ────────────────────────────────────
const TWO = { 'audi-q5': { p1: 100, p7: 90, p30: 80, dep: 500 }, 'toyota-prius': { p1: 75, p7: 68, p30: 56, dep: 300 } };

test('გაგზავნისას სხვა მანქანის გახსნა გაგზავნილს ვერ ცვლის: პანელიც და მოვლენაც Audi-ზეა', async () => {
  for (const how of ['tap', 'api']) {
    const r = await start({ dialog: true, cars: TWO, writeAfter: 4000 });
    r.tap('audi-q5', 'Audi Q5');
    r.submit();
    await settle();
    r.close();
    if (how === 'tap') r.tap('toyota-prius', 'Toyota Prius');
    else assert.strictEqual(r.win.FH_BOOKING.open({ car: 'toyota-prius', notes: 'სხვა' }), true);
    assert.strictEqual(r.dialog.hidden, false, 'დიალოგი ჩანს — გაგზავნა გრძელდება');
    assert.strictEqual(r.root.fields.car_slug, 'audi-q5');
    await r.advance(5000);
    assert.strictEqual(r.docs().length, 1);
    assert.strictEqual(r.docs()[0].carSlug, 'audi-q5');
    assert.strictEqual(r.root.done.hidden, false);
    assert.strictEqual(r.root.done.car.textContent, 'Audi Q5');
    assert.ok(r.root.done.wa.text.includes('Audi Q5') && !r.root.done.wa.text.includes('Prius'));
    assert.strictEqual(r.named('booking_request')[0].params.car_id, 'audi-q5');
    // დახურვის მერე ახალი მანქანა ჩვეულებრივ იხსნება.
    r.close();
    r.tap('toyota-prius', 'Toyota Prius');
    assert.strictEqual(r.root.fields.car_slug, 'toyota-prius');
    assert.strictEqual(r.root.hidden, false);
  }
});

test('გაგზავნის ჩავარდნაც გაგზავნილ მანქანას ასახელებს', async () => {
  const r = await start({ dialog: true, cars: TWO, sdk: 'hang' });
  r.tap('audi-q5', 'Audi Q5');
  r.submit();
  await settle();
  r.close();
  r.tap('toyota-prius', 'Toyota Prius');
  await r.advance(15000);
  assertFailState(r);
  assertFailedEvent(r, 'blocked');
});

test('გაგზავნისას ველები იკეტება და ნებისმიერი შედეგის მერე იხსნება', async () => {
  for (const o of [{ writeAfter: 2000 }, { writeAfter: 2000, write: 'denied' }]) {
    const r = await start(o);
    assert.strictEqual(r.root.grid.inert, false);
    r.submit();
    await settle();
    assert.strictEqual(r.root.grid.inert, true);
    await r.advance(6000);
    assert.strictEqual(r.root.grid.inert, false);
  }
});

test('„თავად გაიგზავნება" მხოლოდ მაშინ იწერება, როცა ჩაწერა Firestore-ს გადაეცა', async () => {
  const r = await start({ sdk: 'late' });
  r.submit();
  await r.advance(15000);
  assertFailState(r);
  assert.strictEqual(r.root.status.textContent, T.failed);
  r.submit();                 // მეორე დაჭერა იმავე პასუხს იძლევა
  await settle();
  assert.strictEqual(r.root.status.textContent, T.failed);
  await r.advance(10000);     // SDK მაინც ჩაიტვირთა — შედეგი ჩუმად გვაინტერესებდა
  assert.strictEqual(r.docs().length, 1);
  assert.strictEqual(r.root.done.hidden, false);
});

test('ხელახლა გახსნა აკრეფილ თარიღებს არ ცვლის; დამგეგმავის თარიღები კი მოქმედებს', async () => {
  const saved = { start: ymd(9), end: ymd(12) };
  const r = await start({ dialog: true, cars: TWO, saved: saved, write: 'lostAck', fields: { start: '', end: '' } });
  r.tap('audi-q5', 'Audi Q5');
  assert.strictEqual(r.root.fields.start, ymd(9), 'ცარიელ ფორმაში დამახსოვრებული ჯდება');
  r.type('start', ymd(20));
  r.type('end', ymd(22));
  r.submit();
  await settle();
  assert.strictEqual(r.root.fail.hidden, false, 'პირველი გაგზავნა ჩავარდა');
  r.close();
  r.tap('audi-q5', 'Audi Q5');
  assert.deepStrictEqual([r.root.fields.start, r.root.fields.end], [ymd(20), ymd(22)]);
  r.submit();
  await settle();
  assert.strictEqual(r.docs().length, 1, 'ხელახალი გაგზავნა იგივე მოთხოვნაა');
  // დამგეგმავი თავის თარიღებს გვაძლევს — ცხადი არჩევანია.
  r.close();
  r.tap('audi-q5', 'Audi Q5');
  r.type('start', ymd(30));
  r.type('end', ymd(31));
  r.win.FH_BOOKING.open({ notes: 'x' });
  assert.deepStrictEqual([r.root.fields.start, r.root.fields.end], [ymd(9), ymd(12)]);
  // გვერდზე ახალი თარიღები აირჩიეს — ესეც ცხადი არჩევანია.
  r.type('start', ymd(30));
  r.type('end', ymd(31));
  Object.assign(saved, { start: ymd(14), end: ymd(16) });
  r.tap('audi-q5', 'Audi Q5');
  assert.deepStrictEqual([r.root.fields.start, r.root.fields.end], [ymd(14), ymd(16)]);
});

test('ველის შეცდომა შესწორებისას ქრება, ჩავარდნა — სხვა მანქანაზე გადასვლისას', async () => {
  const r = await start({ dialog: true, cars: TWO, sdk: 'blocked' });
  r.tap('audi-q5', 'Audi Q5');
  Object.assign(r.root.fields, { phone: '1', name: 'a', start: ymd(5), end: ymd(2) });
  r.submit();
  await settle();
  assert.ok(r.root.errs.phone.textContent && r.root.errs.name.textContent && r.root.errs.end.textContent);
  r.type('phone', '+995555123456');
  assert.strictEqual(r.root.errs.phone.textContent, '');
  assert.ok(r.root.errs.name.textContent, 'სხვა ველის შეცდომა რჩება');
  r.type('start', ymd(1));
  assert.strictEqual(r.root.errs.end.textContent, '', '„დაბრუნება ადრეა" დაწყების შეცვლამაც მოხსნა');
  r.type('name', 'Nino');
  r.submit();
  await r.advance(1);
  assert.strictEqual(r.root.fail.hidden, false);
  r.close();
  r.tap('audi-q5', 'Audi Q5');
  assert.strictEqual(r.root.fail.hidden, false, 'იგივე მანქანა — შემდეგი ნაბიჯი ისევ ჩანს');
  r.tap('toyota-prius', 'Toyota Prius');
  assert.strictEqual(r.root.fail.hidden, true);
  assert.strictEqual(r.root.wa.hidden, false);
  assert.strictEqual(r.root.status.textContent, '');
});

test('დახურულ დიალოგში დადასტურებული მოთხოვნა ახალ გახსნას ფორმით ხვდება და დასტურსაც ამბობს', async () => {
  for (const [slug, name] of [['audi-q5', 'Audi Q5'], ['toyota-prius', 'Toyota Prius']]) {
    const r = await start({ dialog: true, cars: TWO, write: 'hang' });
    r.tap('audi-q5', 'Audi Q5');
    r.submit();
    await r.advance(15000);
    r.close();
    r.ack();
    await settle();
    r.tap(slug, name);
    assert.strictEqual(r.root.done.hidden, true);
    assert.strictEqual(r.root.hidden, false);
    assert.strictEqual(r.root.fields.car_slug, slug);
    const txt = r.root.status.textContent;
    assert.ok(txt.includes(T.success) && txt.includes('Audi Q5') && txt.includes(ymd(1)), txt);
    r.close();
    r.tap(slug, name);
    assert.strictEqual(r.root.status.textContent, '', 'ერთხელ ითქმის');
  }
});

test('რიგში მდგარი მოთხოვნის მერე ფორმა შეასწორეს: „თავად გაიგზავნება" აღარ წერია', async () => {
  const r = await start({ write: 'hang' });
  r.submit();
  await r.advance(15000);
  assert.strictEqual(r.root.status.textContent, T.queued);
  r.type('phone', '+995599000111');
  assert.strictEqual(r.root.status.textContent, T.failed, 'რიგში ძველი ნომერია — ახალი თავად არ გაიგზავნება');
  assert.strictEqual(r.root.fail.hidden, false, 'WhatsApp და ზარი რჩება');
});

test('რიგში მდგარი მოთხოვნის მანქანა დამალული აღმოჩნდა: „თავად გაიგზავნება" აღარ წერია', async () => {
  const r = await start({ write: 'hang', dialog: true, cars: TWO, settings: null, fleet: HIDDEN[0][2], fleetSlug: 'toyota-prius',
    fetchAfter: 16000, fields: { car_slug: '', requested_car: '' } });
  r.tap('toyota-prius', 'Toyota Prius');
  r.submit();
  await r.advance(15500);
  assert.strictEqual(r.root.status.textContent, T.queued);
  await r.advance(1000);
  assert.strictEqual(r.root.fields.car_slug, '', 'მანქანა მოიხსნა');
  assert.strictEqual(r.root.status.textContent, T.failed, 'ფორმაში უკვე სხვა მოთხოვნაა — ის თავად არ გაიგზავნება');
  assert.strictEqual(r.root.fail.hidden, false, 'WhatsApp და ზარი რჩება');
});

test('analytics-ის შეცდომა წარმატების პანელს ვერ აჩერებს', async () => {
  for (const broken of ['track', 'bookingParams']) {
    const r = await start({});
    r.win.RentUpAnalytics[broken] = function () { throw new Error('analytics'); };
    r.submit();
    await settle();
    assert.strictEqual(r.docs().length, 1, broken);
    assert.strictEqual(r.root.done.hidden, false, broken + ': პანელი უნდა ჩანდეს');
    assert.strictEqual(r.root.hidden, true, broken);
    assert.strictEqual(r.root.status.textContent, T.success, broken);
    assert.strictEqual(r.root.fail.hidden, true, broken);
  }
  // პანელი ჯერ, analytics მერე — მაგრამ მოთხოვნის მონაცემებით და არა დაცარიელებული ფორმისა.
  const ok = await start({});
  let shownFirst = null;
  const track = ok.win.RentUpAnalytics.track;
  ok.win.RentUpAnalytics.track = function (n, p) { if (n === 'booking_request') shownFirst = !ok.root.done.hidden; return track(n, p); };
  ok.submit();
  await settle();
  assert.strictEqual(shownFirst, true);
  assert.strictEqual(JSON.stringify(ok.named('booking_request').map((e) => e.params)), JSON.stringify([{ car_id: 'audi-q5' }]));
});

test('გაგზავნისას ხელახლა გახსნილ დიალოგში ფოკუსი შიგნით გადადის', async () => {
  const r = await start({ dialog: true, cars: TWO, writeAfter: 4000 });
  r.tap('audi-q5', 'Audi Q5');
  r.submit();
  await settle();
  r.close();
  r.tap('toyota-prius', 'Toyota Prius');
  assert.strictEqual(r.dialog.closeBtn.focused, 1);
});

// ── დამალული მანქანა დიალოგით არ იჯავშნება ───────────────────────────────
const OFF_TEXT = {
  en: 'This car is currently unavailable.', ka: 'ეს მანქანა ამჟამად მიუწვდომელია.', ru: 'Этот автомобиль сейчас недоступен.',
  he: 'הרכב הזה אינו זמין כרגע.', ar: 'هذه السيارة غير متاحة حاليًا.', fa: 'این خودرو در حال حاضر در دسترس نیست.',
};
const PRIUS_OFF = (over) => Object.assign({ p1: 75, retired: false, updatedAt: ago(HOUR) }, over);
const HIDDEN = [
  ['web, phoneLive გამორთული', { phoneLive: false }, PRIUS_OFF({ web: { retired: true, at: ago(50 * HOUR) } })],
  ['ძველი ხელის დოკუმენტი', null, PRIUS_OFF({ retired: true, webAt: new Date().toISOString() })],
  ['ტელეფონი, phoneLive ჩართული', { phoneLive: true }, PRIUS_OFF({ retired: true })],
  ['ტელეფონი, phoneLive ჩართული, ძველი დოკუმენტი', { phoneLive: true }, PRIUS_OFF({ retired: true, updatedAt: ago(500 * HOUR) })],
];
const pick = (d) => ['carSlug', 'carName', 'dailyRateGel', 'rentalGel', 'depositGel', 'paymentDueGel', 'priceSource', 'days'].map(function (k) { return d[k]; });
function assertDropped(r, lang) {
  assert.strictEqual(r.root.off.hidden, false, 'შეტყობინება არ ჩანს');
  assert.strictEqual(r.root.off.textContent, OFF_TEXT[lang || 'ka']);
  assert.strictEqual(r.choice.hidden, true, 'არჩეული მანქანის ყუთი ჩანს');
  assert.strictEqual(r.root.fields.car_slug, '');
  assert.strictEqual(r.root.fields.requested_car, '');
  assert.ok(!r.root.quote.textContent.includes('₾'), r.root.quote.textContent);
  assert.ok(!r.root.wa.text.includes('Prius'), r.root.wa.text);
}

test('დამალული მანქანა: შეტყობინება, მანქანა მოხსნილია, ზოგადი მოთხოვნა იგზავნება', async () => {
  const plain = await start({ dialog: true, cars: TWO });
  plain.win.FH_BOOKING.open();
  plain.submit();
  await settle();
  for (const [label, settings, fleet] of HIDDEN) {
    for (const how of ['tap', 'api']) {
      const r = await start({ dialog: true, cars: TWO, settings: settings, fleet: fleet, fleetSlug: 'toyota-prius', fields: { car_slug: '', requested_car: '' } });
      const go = function () { if (how === 'tap') r.tap('toyota-prius', 'Toyota Prius'); else r.win.FH_BOOKING.open({ car: 'toyota-prius', notes: 'x' }); };
      go();
      await settle();
      assertDropped(r);
      r.close();
      go();                       // მეორე გახსნა: პასუხი უკვე ვიცით
      assertDropped(r);
      r.submit();
      await settle();
      assert.strictEqual(r.docs().length, 1, label);
      assert.deepStrictEqual(pick(r.docs()[0]), pick(plain.docs()[0]), label);
      r.close();
      r.tap('audi-q5', 'Audi Q5');
      assert.strictEqual(r.root.off.hidden, true, 'სხვა მანქანაზე შეტყობინება ქრება');
      assert.strictEqual(r.choice.hidden, false);
    }
  }
});

test('თარიღების გარეშეც: დამალული მანქანა გახსნისთანავე ჩანს', async () => {
  const r = await start({ dialog: true, cars: TWO, settings: null, fleet: HIDDEN[0][2], fleetSlug: 'toyota-prius', fields: { start: '', end: '', car_slug: '', requested_car: '' } });
  r.tap('toyota-prius', 'Toyota Prius');
  await settle();
  assertDropped(r);
});

test('დაუმალავი მანქანა და გამორთული ტელეფონის „retired" უცვლელია', async () => {
  for (const [settings, fleet] of [
    [{ phoneLive: false }, PRIUS_OFF({ retired: true })], [null, PRIUS_OFF({ retired: true })],
    [{ phoneLive: true }, PRIUS_OFF()], [null, null],
    [{ phoneLive: false }, PRIUS_OFF({ retired: true, web: { p1: 75, dep: 300, retired: false, at: ago(HOUR) } })],
    [{ phoneLive: true }, PRIUS_OFF({ web: { retired: true, at: ago(9 * HOUR) } })],
  ]) {
    const r = await start({ dialog: true, cars: TWO, settings: settings, fleet: fleet, fleetSlug: 'toyota-prius', fields: { car_slug: '', requested_car: '' } });
    r.tap('toyota-prius', 'Toyota Prius');
    await settle();
    const label = JSON.stringify([settings, fleet]);
    assert.strictEqual(r.root.off.hidden, true, label);
    assert.strictEqual(r.choice.hidden, false, label);
    assert.ok(r.root.quote.textContent.includes('75 ₾'), label);
    r.submit();
    await settle();
    assert.strictEqual(r.docs()[0].carSlug, 'toyota-prius', label);
  }
});

test('დამალულობა გაგზავნის ლოდინისას გაირკვა: გაგზავნა ჩერდება; უკვე გადაცემული კი არ იცვლება', async () => {
  const o = { dialog: true, cars: TWO, settings: null, fleet: HIDDEN[0][2], fleetSlug: 'toyota-prius', fields: { car_slug: '', requested_car: '' } };
  const r = await start(Object.assign({ fetchAfter: 1000 }, o));
  r.tap('toyota-prius', 'Toyota Prius');
  r.submit();
  await r.advance(1000);
  assert.strictEqual(r.docs().length, 0);
  assertDropped(r);
  assert.strictEqual(r.root.status.textContent, T.recheck);
  assert.strictEqual(r.root.button.disabled, false);
  r.submit();
  await settle();
  assert.strictEqual(r.docs()[0].carSlug, 'any');
  // პასუხი 3-წამიანი ლოდინის მერე მოვიდა: მოთხოვნა უკვე Firestore-სთანაა.
  const late = await start(Object.assign({ fetchAfter: 4000, writeAfter: 3000 }, o));
  late.tap('toyota-prius', 'Toyota Prius');
  late.submit();
  await late.advance(4500);
  assert.strictEqual(late.root.fields.car_slug, 'toyota-prius');
  assert.strictEqual(late.root.off.hidden, true);
  await late.advance(3000);
  assert.strictEqual(late.docs()[0].carSlug, 'toyota-prius');
  assert.strictEqual(late.root.done.car.textContent, 'Toyota Prius');
});

test('„მიუწვდომელია" ექვსივე ენაზე ზუსტად ისეა, როგორც კატალოგში', async () => {
  for (const l of LANGS) {
    const r = await start({ lang: l, dialog: true, cars: TWO, settings: null, fleet: HIDDEN[0][2], fleetSlug: 'toyota-prius' });
    r.tap('toyota-prius', 'Toyota Prius');
    await settle();
    assertDropped(r, l);
  }
});

// ── ამოცანა 8: პატრონის ხელი ცალკე `web` ფენაშია, ტელეფონი მას ვერ გადაწერს ──
const WEB = (at, over) => Object.assign({ p1: 130, p7: 120, p30: 110, dep: 600, by: 'owner@x.ge' }, at ? { at: at } : {}, over || {});
/// What one visitor sees and what the booking then stores.
async function quoted(settings, fleet) {
  const r = await start({ settings: settings, fleet: fleet });
  const text = r.root.quote.textContent;
  r.submit();
  await settle();
  const d = r.docs()[0];
  assert.ok(text.includes(d.dailyRateGel + ' ₾'), text);
  return [d.dailyRateGel, d.depositGel, d.priceSource];
}
const OFF = { phoneLive: false }, ON = { phoneLive: true };
const BUILT = [100, 500, 'built'], MANUAL = [130, 600, 'live'], PHONE = [150, 700, 'live'];

test('web + phoneLive გამორთული: ხელის ფასი რჩება, თუნდაც ტელეფონს მერე გამოექვეყნებინა', async () => {
  for (const settings of [OFF, null]) {
    assert.deepStrictEqual(await quoted(settings, Object.assign(LIVE_FLEET(), { web: WEB(ago(900 * HOUR)) })), MANUAL);
  }
});

test('web + phoneLive ჩართული: ტელეფონი უფრო ახალია — მისი ფასი, 72 საათის წესით', async () => {
  assert.deepStrictEqual(await quoted(ON, Object.assign(LIVE_FLEET(), { web: WEB(ago(5 * HOUR)) })), PHONE);
  assert.deepStrictEqual(await quoted(ON, Object.assign(LIVE_FLEET(), { updatedAt: ago(73 * HOUR), web: WEB(ago(80 * HOUR)) })), BUILT);
});

test('web + phoneLive ჩართული: ხელი ტელეფონზე ახალია (ან იმავე წამისაა) — ხელის ფასი', async () => {
  assert.deepStrictEqual(await quoted(ON, Object.assign(LIVE_FLEET(), { updatedAt: ago(200 * HOUR), web: WEB(ago(100 * HOUR)) })), MANUAL);
  const same = ago(100 * HOUR);
  assert.deepStrictEqual(await quoted(ON, Object.assign(LIVE_FLEET(), { updatedAt: same, web: WEB(same) })), MANUAL);
});

test('მხოლოდ web ფენა (პანელში შექმნილი მანქანა) ორივე მდგომარეობაში ხელისაა', async () => {
  for (const settings of [OFF, ON]) assert.deepStrictEqual(await quoted(settings, { web: WEB(ago(900 * HOUR)) }), MANUAL);
});

test('web `at`-ის გარეშე ფენა არ არის', async () => {
  for (const web of [WEB(null), WEB('not a date')]) {
    assert.deepStrictEqual(await quoted(OFF, Object.assign(LIVE_FLEET(), { web: web })), BUILT);
    assert.deepStrictEqual(await quoted(ON, Object.assign(LIVE_FLEET(), { web: web })), PHONE);
  }
});

test('ძველი ხელის დოკუმენტი (webAt, web ფენის გარეშე) ისევ მოქმედებს', async () => {
  const at = ago(900 * HOUR);
  for (const settings of [OFF, ON]) {
    assert.deepStrictEqual(await quoted(settings, Object.assign({}, HOURLESS, { webAt: at, updatedAt: at })), PHONE);
  }
});

test('web.retired: დამალული მანქანის ხელის ფასი არ გამოიყენება, არც ტელეფონისა', async () => {
  // დამალული მანქანა მოთხოვნიდან იხსნება — ჩაშენებული ფასიც აღარ ითქმის.
  const r = await start({ settings: OFF, fleet: Object.assign(LIVE_FLEET(), { web: WEB(ago(5 * HOUR), { retired: true }) }) });
  assert.ok(!r.root.quote.textContent.includes('₾'), r.root.quote.textContent);
  r.submit();
  await settle();
  assert.deepStrictEqual([r.docs()[0].carSlug, r.docs()[0].dailyRateGel, r.docs()[0].priceSource], ['any', 0, 'none']);
});

test('ნდობის ფუნქციები სხვა სკრიპტებთან შესადარებლად ხილულია: layered, manual, fresh', async () => {
  const B = (await start()).win.FH_BOOKING, at = ago(9 * HOUR), H72 = 72 * HOUR;
  const doc = Object.assign(LIVE_FLEET(), { slug: 'audi-q5', web: WEB(at) });
  const off = B.layered(doc, OFF);
  assert.strictEqual(off.p1, 130);
  assert.strictEqual(off.slug, 'audi-q5');
  assert.strictEqual(off.webAt, at);
  assert.strictEqual(off.updatedAt, at);
  assert.strictEqual(off.name, undefined, 'ტელეფონის ველი ხელის ფენაში არ ერევა');
  assert.ok(!('web' in off) && !('at' in off) && !('by' in off));
  assert.strictEqual(B.manual(off), true);
  assert.strictEqual(B.fresh(off, H72, OFF), true);
  const on = B.layered(doc, ON);
  assert.ok(on.p1 === 150 && !('web' in on));
  assert.ok(!B.manual(on) && B.fresh(on, H72, ON) && !B.fresh(on, H72, OFF));
  assert.strictEqual(doc.web.p1, 130, 'დოკუმენტი არ იცვლება');
  assert.strictEqual(B.fresh(B.layered(Object.assign({}, doc, { web: WEB(at, { retired: true }) }), OFF), H72, OFF), false, 'retired — როგორც catalogue.js-ში');
  const plain = LIVE_FLEET();
  assert.strictEqual(B.layered(plain, ON), plain);
  assert.strictEqual(B.layered(null, ON), null);
});

// ── auth.js: „ჩემი ავტომობილები" და საჯარო სახელი ───────────────────────
const AUTH = fs.readFileSync(__dirname + '/../static/auth.js', 'utf8').replace(/\bimport\(SDK \+/g, '__sdk(');
/// Runs the real auth.js signed in as `user`, on an account page that has one
/// rental, and returns the documents it writes and the HTML of the list.
async function account(user, booking) {
  const added = [], boxes = [];
  const checked = { value: '5' }, status = {}, send = {}, area = { value: 'good' };
  const review = { dataset: { reviewBooking: 'b1' }, querySelector(s) {
    return s === 'input:checked' ? checked : (s === '[role="status"]' ? status : (s === 'button' ? send : area)); } };
  function el() {
    const e = { innerHTML: '', style: {}, dataset: {}, classList: { add() {}, remove() {} }, setAttribute() {}, addEventListener() {},
      appendChild() {}, insertBefore() {}, remove() {},
      querySelector(s) { return /^\.acc/.test(s) ? null : el(); },
      querySelectorAll(s) { return s === '.car-review' && /car-review/.test(e.innerHTML) ? [review] : []; } };
    return e;
  }
  const page = el();
  const snap = (rows) => ({ forEach(cb) { rows.forEach(function (d) { cb({ id: d.id, data() { return d; } }); }); } });
  const D = {
    getFirestore() { return {}; }, collection(_d, n) { return n; }, where() {}, query(c) { return c; }, doc() { return {}; },
    serverTimestamp() { return 'TS'; }, getDoc() { return Promise.resolve({ exists() { return false; }, data() { return {}; } }); },
    getDocs(c) { return Promise.resolve(snap(c === 'bookings' ? [Object.assign({ id: 'b1' }, booking)] : [])); },
    addDoc(c, d) { added.push({ col: c, data: d }); return Promise.resolve({ id: 'x' }); },
  };
  const A = { getAuth() { return { currentUser: user }; }, setPersistence() { return Promise.resolve(); },
    getRedirectResult() { return Promise.resolve(null); }, onAuthStateChanged(_a, cb) { cb(user); return function () {}; } };
  const sb = {
    __sdk(f) { return Promise.resolve(/auth/.test(f) ? A : (/firestore/.test(f) ? D : { initializeApp() { return {}; } })); },
    document: { readyState: 'complete', documentElement: { lang: 'en' }, body: el(), addEventListener() {}, dispatchEvent() {},
      getElementById(id) { return id === 'account' ? page : el(); }, querySelector() { return null; }, querySelectorAll() { return []; },
      createElement() { const b = el(); boxes.push(b); return b; } },
    location: { href: 'https://rentup.ge/account/', hostname: 'rentup.ge', search: '', origin: 'https://rentup.ge', pathname: '/account/' },
    localStorage: { getItem() { return null; }, setItem() {} }, navigator: { userAgent: '' }, URLSearchParams: URLSearchParams,
    CustomEvent: function (t) { this.type = t; }, setTimeout: function () { return 0; }, clearTimeout() {}, alert() {},
    console: { warn() {}, log: console.log, error: console.error },
  };
  sb.window = { FH_CFG: { apiKey: 'k', projectId: 'p', t: {}, booking: { extension_enabled: false, extension_min_days: 1, extension_max_days: 2,
    extension_rules: [{ extra_days: 1, discount_percent: 50 }] } }, addEventListener() {}, location: sb.location };
  vm.createContext(sb);
  vm.runInContext(AUTH, sb);
  await settle();
  const list = boxes.map(function (b) { return b.innerHTML; }).find(function (h) { return /booking-card/.test(h); });
  assert.ok(list, 'ჯავშნების სია არ დაიხატა');
  await sb.window.FH.saveTrip({ title: 'T', stops: [] });
  if (review.onsubmit) { review.onsubmit({ preventDefault() {} }); await settle(); }
  return { html: list, added: added };
}
const RENTAL = { carSlug: 'audi-q5', carName: 'Audi Q5', start: '2026-01-02', end: '2026-01-05', days: 3, status: 'confirmed', paymentDueGel: 800 };

test('საჯარო დოკუმენტებში ელფოსტა სახელად არ იწერება', async () => {
  for (const [user, name] of [[{ uid: 'u1', email: 'nino@mail.ge' }, ''], [{ uid: 'u1', email: 'nino@mail.ge', displayName: 'nino@mail.ge' }, ''],
    [{ uid: 'u1', email: 'nino@mail.ge', displayName: 'Nino' }, 'Nino']]) {
    const r = await account(user, Object.assign({ paymentStatus: 'required' }, RENTAL));
    const trip = r.added.find(function (a) { return a.col === 'trips'; }), rev = r.added.find(function (a) { return a.col === 'reviews'; });
    assert.ok(trip && rev, JSON.stringify(r.added));
    assert.strictEqual(trip.data.ownerName, name);
    assert.strictEqual(rev.data.authorName, name);
    assert.ok(!/nino@|mail\.ge/.test(JSON.stringify(r.added)), JSON.stringify(r.added));
  }
});

test('ჩემი ავტომობილები: „required" გადახდის წარწერას არ აჩვენებს, სხვა მნიშვნელობა — კი', async () => {
  const u = { uid: 'u1', email: 'a@b.ge', displayName: 'Nino' };
  const req = await account(u, Object.assign({ paymentStatus: 'required' }, RENTAL));
  assert.ok(!/Payment required/.test(req.html), req.html);
  assert.ok(!/data-extend|booking-ext/.test(req.html), 'გაგრძელების ღილაკი აღარ უნდა იყოს');
  const paid = await account(u, Object.assign({ paymentStatus: 'paid' }, RENTAL));
  assert.ok(/<span>Paid<\/span>/.test(paid.html), paid.html);
  assert.ok(/<span>800 GEL<\/span>/.test(paid.html));
  const least = Object.assign({ paymentStatus: 'required' }, RENTAL);
  delete least.paymentDueGel;
  assert.ok(!/GEL/.test((await account(u, least)).html), 'თანხა უცნობია — „0 GEL" არ იწერება');
  assert.ok(!req.added.concat(paid.added).some(function (a) { return a.col === 'extensionRequests'; }));
});

test('analytics-ის შეცდომა ჩავარდნის ტექსტს ვერ ცვლის', async () => {
  const r = await start({ write: 'hang' });
  r.win.RentUpAnalytics.track = function () { throw new Error('blocked'); };
  r.submit();
  await r.advance(15000);
  assertFailState(r);
  assert.strictEqual(r.root.status.textContent, T.queued, 'ჩანაწერი რიგშია — ეს უნდა ეწეროს');
  assert.strictEqual(r.root.button.disabled, false);
});

test('ჩავარდნის მერე მოსული დასტური მეორე, საწინააღმდეგო მოვლენას არ აგზავნის', async () => {
  const r = await start({ write: 'hang' });
  r.submit();
  await r.advance(15000);
  assert.strictEqual(r.named('booking_failed').length, 1);
  r.ack();
  await settle();
  assert.strictEqual(r.root.done.hidden, false, 'კლიენტი დასტურს ხედავს');
  assert.strictEqual(r.named('booking_request').length, 0);
});

test('ცოცხალი ფასის ვადა გავიდა: გვერდი ამას თვითონ იგებს და ყველას ეუბნება', async () => {
  const r = await start({ fleet: Object.assign(LIVE_FLEET(), { updatedAt: ago(71 * HOUR) }) });
  assert.strictEqual(r.cfg.cars['audi-q5'].p1, 150);
  let told = 0;
  r.sandbox.document.addEventListener('fh:live-availability', function () { told += 1; });
  r.skew(HOUR + 2000);
  await r.advance(HOUR + 2000);
  assert.strictEqual(r.cfg.cars['audi-q5'].p1, 100, 'ჩაშენებული ფასი დაბრუნდა');
  assert.strictEqual(told, 1);
  assert.ok(r.root.quote.textContent.includes('100 ₾'), r.root.quote.textContent);
  // ხელით ჩაწერილს ვადა არ აქვს — არც ტაიმერი.
  const hand = await start({ settings: null, fleet: { web: { p1: 120, dep: 500, at: ago(71 * HOUR) } } });
  hand.skew(100 * HOUR); await hand.advance(100 * HOUR);
  assert.strictEqual(hand.cfg.cars['audi-q5'].p1, 120);
});

// ── slug-ის სხვა დაწერილობა ─────────────────────────────────────────────
const lists = (h) => h.fetched.filter((u) => /documents\/fleet\?/.test(u)).length;

test('სხვა დაწერილობა: ზუსტი დოკუმენტი აკლია — დიალოგი მას slugKey-ით პოულობს, ერთი წაკითხვით', async () => {
  const h = await start({ dialog: true, variants: { _settings: { phoneLive: true }, 'Audi_Q5': LIVE_FLEET(), 'bmw-5-series': { p1: 1, updatedAt: ago(0) } } });
  assert.ok(h.root.quote.textContent.includes('150 ₾'), h.root.quote.textContent);
  assert.strictEqual(lists(h), 1);
  h.tap('toyota-prius', 'Toyota Prius'); await settle();
  h.tap('audi-q5', 'Audi Q5'); await settle();
  assert.strictEqual(lists(h), 1, 'სია გვერდზე ერთხელ იკითხება');
  h.submit(); await settle();
  assert.strictEqual(h.docs()[0].carSlug, 'audi-q5');
  assert.strictEqual(h.docs()[0].dailyRateGel, 150);
  assert.strictEqual(h.docs()[0].priceSource, 'live');
});

test('სხვა დაწერილობა: ზედმეტი წაკითხვა არ არის, თუ ზუსტი დოკუმენტი არსებობს ან ტელეფონი გამორთულია', async () => {
  let h = await start({ fleet: LIVE_FLEET(), variants: {} });
  assert.strictEqual(lists(h), 0);
  h = await start({ settings: null, variants: { 'Audi_Q5': LIVE_FLEET() } });
  assert.strictEqual(lists(h), 0);
  assert.ok(h.root.quote.textContent.includes('100 ₾'), 'გამორთულზე ჩაშენებული ფასი რჩება');
});

test('სხვა დაწერილობა: კატალოგის ტაბის ქეშიდან — ბარათი და დიალოგი ერთ დოკუმენტს ირჩევს', async () => {
  const older = Object.assign(LIVE_FLEET(), { updatedAt: ago(5 * HOUR) }), newer = Object.assign(LIVE_FLEET(), { p1: 160 });
  let h = await start({ cachedFleet: { 'Audi_Q5': newer } });
  assert.ok(h.root.quote.textContent.includes('160 ₾'), h.root.quote.textContent);
  assert.strictEqual(lists(h), 0, 'ქეშში უკვე არის');
  h = await start({ fleet: older, cachedFleet: { 'audi-q5': older, 'Audi_Q5': newer } });
  assert.ok(h.root.quote.textContent.includes('160 ₾'), 'ორივე სანდოა — უფრო ახალი');
  h = await start({ fleet: LIVE_FLEET(), cachedFleet: { 'Audi_Q5': Object.assign(newer, { updatedAt: ago(5 * HOUR) }) } });
  assert.ok(h.root.quote.textContent.includes('150 ₾'));
});

test('სხვა დაწერილობა: სია ვერ იკითხება — მოთხოვნა მაინც იგზავნება ჩაშენებული ფასით', async () => {
  const h = await start({});
  assert.strictEqual(lists(h), 1);
  h.submit(); await settle();
  assert.strictEqual(h.docs().length, 1);
  assert.strictEqual(h.docs()[0].priceSource, 'built');
});

// ── ახალგაზრდა მძღოლის დანამატი: Terms-ის სტრიქონი, კატეგორიის მიხედვით ──
const YOUNG = { suv: 'SUV-ის დანამატი', offroad: '4x4-ის დანამატი' };
const CATS = { 'audi-q5': 'suv', 'toyota-prius': 'economy', 'mitsubishi-pajero': 'offroad' };
const YOUNG_CARS = { 'audi-q5': { p1: 100, p7: 90, p30: 80, dep: 500 }, 'toyota-prius': { p1: 75, p7: 68, p30: 56, dep: 300 },
  'mitsubishi-pajero': { p1: 240, p7: 216, p30: 180, dep: 1200 } };

test('ახალგაზრდა მძღოლი: დიალოგი არჩეული მანქანის კატეგორიის სტრიქონს აჩვენებს', async () => {
  const h = await start({ dialog: true, youngDriver: YOUNG, carCats: CATS, cars: YOUNG_CARS, fields: { car_slug: '', requested_car: '' } });
  const seen = () => (h.root.young.hidden ? '' : h.root.young.textContent);
  assert.strictEqual(seen(), '', 'მანქანის გარეშე არაფერი ჩანს');
  h.tap('audi-q5', 'Audi Q5'); await settle();
  assert.strictEqual(seen(), YOUNG.suv);
  h.tap('mitsubishi-pajero', 'Mitsubishi Pajero'); await settle();
  assert.strictEqual(seen(), YOUNG.offroad);
  h.tap('toyota-prius', 'Toyota Prius'); await settle();
  assert.strictEqual(seen(), '', 'ეკონომს დანამატი არ აქვს');
  h.tap('audi-q5', 'Audi Q5'); await settle();
  h.tap('', ''); await settle();
  assert.strictEqual(seen(), '', 'მანქანა მოიხსნა');
});

test('ახალგაზრდა მძღოლი: დამალული მანქანა სტრიქონსაც ხსნის; უგვერდო — დოკუმენტის კატეგორიით', async () => {
  let h = await start({ dialog: true, youngDriver: YOUNG, carCats: CATS, settings: null, fleet: { web: { name: 'Audi Q5', p1: 100, retired: true, at: ago(HOUR) } }, fields: { car_slug: '', requested_car: '' } });
  h.tap('audi-q5', 'Audi Q5'); await settle();
  assert.strictEqual(h.root.off.hidden, false);
  assert.strictEqual(h.root.young.hidden, true);
  h = await start({ dialog: true, youngDriver: YOUNG, carCats: {}, settings: null, fleet: { web: { name: 'Kia', cat: 'offroad', p1: 100, at: ago(HOUR) } }, fields: { car_slug: '', requested_car: '' } });
  h.tap('kia', 'Kia'); await settle();
  assert.strictEqual(h.root.young.textContent, YOUNG.offroad);
  assert.strictEqual(h.root.young.hidden, false);
  // გამორთული ტელეფონის დოკუმენტს არც კატეგორიაზე ვუსმენთ.
  h = await start({ dialog: true, youngDriver: YOUNG, carCats: {}, settings: null, fleet: Object.assign(LIVE_FLEET(), { cat: 'offroad' }), fields: { car_slug: '', requested_car: '' } });
  h.tap('kia', 'Kia'); await settle();
  assert.strictEqual(h.root.young.hidden, true);
});

test('ახალგაზრდა მძღოლი: ძველი გვერდის პარამეტრი ან მისი არქონა არაფერს აჩვენებს და არ ტეხს', async () => {
  for (const young of [undefined, { underAge: 27, minGel: 15, maxGel: 25 }]) {
    const h = await start({ youngDriver: young });
    assert.strictEqual(h.root.young.hidden, true);
    h.submit(); await settle();
    assert.strictEqual(h.docs().length, 1);
  }
});

test('სხვა დაწერილობა: ზუსტი დოკუმენტიც არის, ქეშში კი უფრო ახალი — ის იმარჯვებს, სია არ იკითხება', async () => {
  const older = Object.assign(LIVE_FLEET(), { updatedAt: ago(5 * HOUR) });
  let h = await start({ fleet: older, cachedFleet: { 'Audi_Q5': Object.assign(LIVE_FLEET(), { p1: 160 }) } });
  assert.ok(h.root.quote.textContent.includes('160 ₾'), h.root.quote.textContent);
  assert.strictEqual(lists(h), 0);
  h = await start({ dialog: true, fleet: older, cachedFleet: { 'Audi_Q5': Object.assign(LIVE_FLEET(), { retired: true }) }, fields: { car_slug: '', requested_car: '' } });
  h.tap('audi-q5', 'Audi Q5'); await settle();
  assert.strictEqual(h.root.off.hidden, false, 'ახალი ვარიანტი მანქანას მალავს');
  assert.strictEqual(lists(h), 0);
});

// ── ტელეფონის „უკან" ღილაკი ─────────────────────────────────────────────
const openAt = async (history, opts) => {
  const h = await start(Object.assign({ dialog: true, history: history }, opts));
  h.tap('audi-q5', 'Audi Q5');
  return h;
};

test('„უკან": დიალოგი იხურება და გვერდი რჩება; მისამართი არ იცვლება', async () => {
  const hist = makeHistory(['before', null], 1);
  const h = await openAt(hist);
  assert.strictEqual(h.dialog.hidden, false);
  assert.strictEqual(hist.entries.length, 3, 'ზუსტად ერთი ჩანაწერი');
  assert.deepStrictEqual(hist.urls, [undefined], '#tour= / #trip= მისამართს არ ვეხებით');
  hist.back(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
  assert.strictEqual(hist.at, 1);
  hist.back(); await settle();
  assert.strictEqual(hist.at, 0, 'მეორე „უკან" უკვე ჩვეულებრივია');
});

test('„უკან": თავისი ღილაკით დახურვა ჩანაწერს ხსნის', async () => {
  const hist = makeHistory(['before', null], 1);
  const h = await openAt(hist);
  h.close(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
  assert.strictEqual(hist.at, 1);
  h.tap('audi-q5', 'Audi Q5'); h.close(); await settle();
  h.tap('audi-q5', 'Audi Q5'); await settle();
  assert.strictEqual(hist.entries.length, 3, 'ჩანაწერები არ გროვდება');
  hist.back(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
});

test('„უკან": დახურვა და მაშინვე გახსნა — დიალოგი ღია რჩება და „უკან" მაინც ხურავს', async () => {
  const hist = makeHistory();
  const h = await openAt(hist);
  h.close();
  h.tap('audi-q5', 'Audi Q5');       // back() ჯერ არ დასრულებულა
  await settle();
  assert.strictEqual(h.dialog.hidden, false, 'დაგვიანებულმა popstate-მა არ უნდა დახუროს');
  assert.strictEqual(hist.at, 1);
  hist.back(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
  assert.strictEqual(hist.left, false);
});

test('„უკან": ღია დიალოგის ხელახლა გახსნა მეორე ჩანაწერს არ ამატებს', async () => {
  const hist = makeHistory();
  const h = await openAt(hist);
  h.tap('audi-q5', 'Audi Q5'); await settle();
  h.win.FH_BOOKING.open({ car: 'audi-q5' }); await settle();
  assert.strictEqual(hist.entries.length, 2);
});

test('„უკან": popstate დიალოგს არასოდეს ხსნის — „წინ" ცარიელ ჩანაწერზე არ ჩერდება', async () => {
  const hist = makeHistory();
  const h = await openAt(hist);
  hist.back(); await settle();
  hist.forward(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
  assert.strictEqual(hist.at, 0);
});

test('„უკან": გვერდის გადატვირთვა ღია დიალოგით — ცარიელი ჩანაწერი არ რჩება', async () => {
  const hist = makeHistory(['before', null], 1);
  await openAt(hist);
  hist.listeners = [];               // ახალი დოკუმენტი, იგივე ისტორია
  const h = await start({ dialog: true, history: hist });
  assert.strictEqual(h.dialog.hidden, true);
  assert.strictEqual(hist.at, 1, 'გვერდის საკუთარ ჩანაწერზე ვდგავართ');
  h.tap('audi-q5', 'Audi Q5'); await settle();
  assert.strictEqual(h.dialog.hidden, false);
  hist.back(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
  assert.strictEqual(hist.at, 1);
});

test('„უკან": ისტორია არ არის ან ისვრის — დიალოგი მაინც იხსნება და იხურება', async () => {
  const broken = makeHistory();
  broken.pushState = function () { throw new Error('SecurityError'); };
  for (const hist of [undefined, broken]) {
    const h = await openAt(hist);
    assert.strictEqual(h.dialog.hidden, false);
    h.close(); await settle();
    assert.strictEqual(h.dialog.hidden, true);
  }
});

test('„უკან" გაგზავნის დროს: დიალოგი იხურება, მოთხოვნა მიდის და დასტური შემდეგ გახსნაზე ჩანს', async () => {
  const hist = makeHistory();
  const h = await openAt(hist, { writeAfter: 2000 });
  h.submit(); await settle();
  hist.back(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
  await h.advance(2000);
  assert.strictEqual(h.docs().length, 1);
  h.tap('audi-q5', 'Audi Q5'); await settle();
  assert.ok(h.root.status.textContent.includes(T.success), h.root.status.textContent);
  hist.back(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
  assert.strictEqual(hist.left, false);
});

test('„უკან": დახურვის back() ბმულმა გადაფარა, გვერდი ქეშიდან დაბრუნდა — „უკან" ისევ პირველივე დაჭერაზე ხურავს', async () => {
  const hist = makeHistory(['before', null], 1);
  const h = await openAt(hist);
  const back = hist.back;
  hist.back = function () {};        // გადასვლამ დაასწრო: back() არასოდეს სრულდება
  h.close(); await settle();
  assert.strictEqual(hist.at, 2);
  hist.back = back;
  h.pageshow(true); await settle();
  assert.strictEqual(hist.at, 1, 'დახურული დიალოგის ჩანაწერი აღარ რჩება');
  h.tap('audi-q5', 'Audi Q5'); await settle();
  hist.back(); await settle();
  assert.strictEqual(h.dialog.hidden, true);
  assert.strictEqual(hist.at, 1);
});

test('„უკან": ქეშიდან დაბრუნებული ღია დიალოგი ღია რჩება', async () => {
  const hist = makeHistory();
  const h = await openAt(hist);
  h.pageshow(true); await settle();
  assert.strictEqual(h.dialog.hidden, false);
  assert.strictEqual(hist.at, 1);
});

test('ახალგაზრდა მძღოლის ასაკი RTL გვერდზე იზოლირებულია, LTR-ზე ტექსტი უცვლელია', async () => {
  const seen = async (dir) => (await start({ dir: dir, youngDriver: { suv: 'x 21–24 y 20 ₾' }, carCats: { 'audi-q5': 'suv' } })).root.young.textContent;
  assert.strictEqual(await seen('ltr'), 'x 21–24 y 20 ₾');
  assert.strictEqual(await seen('rtl'), 'x \u206621–24\u2069 y 20 ₾');
});

/* ── სხვა ქალაქში დატოვება ──────────────────────────────────────────── */
const FEE = (gel, age) => ({ _settings: { phoneLive: true }, _fees: { oneWayGel: gel, updatedAt: ago(age === undefined ? HOUR : age) } });
const byHand = (gel, more) => Object.assign({ web: { oneWayGel: gel, at: ago(90 * 24 * HOUR), by: 'panel' } }, more);
const WAY = { oneway: '1', dropoff: 'ბათუმი' };
const TUNNEL = { fetchHangs: true };   /* ცოცხალი ფასი არ მოდის: მხოლოდ საფასური გვაინტერესებს */
const sentDoc = (h) => h.db.writes[0].data;
const plain = (o) => JSON.parse(JSON.stringify(o));
const ONEWAY_KEYS = ['oneWay', 'oneWayGel'];

/* რასაც 0412448-ის booking.js იმავე შიგთავსზე წერდა (ჩაწერილია იმ ფაილის გაშვებით). */
const ORDINARY = {
  full: [{ start: '2031-05-10', end: '2031-05-13', pickup: 'Hotel ', dropoff: ' Batumi ', notes: 'baby seat', email: 'a@b.ge', with_driver: '1' },
    {"uid": "u1", "carSlug": "audi-q5", "carName": "Audi Q5", "start": "2031-05-10", "end": "2031-05-13", "days": 3, "drivers": 1, "dailyRateGel": 100, "rentalGel": 300, "depositGel": 500, "paymentDueGel": 800, "priceSource": "built", "currency": "GEL", "status": "pending", "paymentStatus": "required", "created": "TS", "name": "Nino Beridze", "phone": "+995555123456", "email": "a@b.ge", "pickup": "Hotel ", "dropoff": " Batumi ", "withDriver": true, "notes": "baby seat", "lang": "ka", "source": "site", "pageUrl": "https://rentup.ge/cars/audi-q5/"}],
  bare: [{ start: '2031-07-30', end: '2031-08-08', car_slug: '', requested_car: '' },
    {"uid": "u1", "carSlug": "any", "carName": "", "start": "2031-07-30", "end": "2031-08-08", "days": 9, "drivers": 1, "dailyRateGel": 0, "rentalGel": 0, "depositGel": 0, "paymentDueGel": 0, "priceSource": "none", "currency": "GEL", "status": "pending", "paymentStatus": "required", "created": "TS", "name": "Nino Beridze", "phone": "+995555123456", "email": "", "pickup": "", "dropoff": "", "withDriver": false, "notes": "", "lang": "ka", "source": "site", "pageUrl": "https://rentup.ge/cars/audi-q5/"}],
};
/* _fees და არჩევანის ველი ჩვეულებრივ მოთხოვნას არ ეხება. */
test('ჩვეულებრივი მოთხოვნა: დოკუმენტი ზუსტად ისეთია, როგორიც ამ ცვლილებამდე', async () => {
  let old = null;
  try { old = require('child_process').execFileSync('git', ['show', '0412448:static/booking.js'], { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).toString(); } catch (e) { /* ისტორიის გარეშე კლონი: ჩაწერილი დოკუმენტი რჩება */ }
  for (const k of Object.keys(ORDINARY)) for (const extra of [{}, { oneway: '' }]) for (const live of [false, true]) {
    const [fields, want] = ORDINARY[k];
    const opts = () => ({ fields: Object.assign({}, fields, extra), cachedFleet: FEE(150), fleet: live ? { p1: 120, p7: 110, p30: 100, dep: 400, updatedAt: ago(HOUR) } : null });
    const h = await start(opts()); h.submit(); await settle();
    if (live && fields.car_slug !== '') { h.submit(); await settle(); }
    const d = plain(h.db.writes[0].data);
    if (!live) assert.deepStrictEqual(d, want);
    ONEWAY_KEYS.forEach((x) => assert.ok(!(x in d), x));
    assert.ok(h.root.way.note.hidden && h.root.way.sum.hidden && h.root.done.way.hidden && h.root.way.label.textContent === 'PLACE');
    assert.ok(!h.root.done.wa.text.includes('სხვა ქალაქში'));
    if (old) {
      const o = await start(opts(), old); o.submit(); await settle();
      if (live && fields.car_slug !== '') { o.submit(); await settle(); }
      assert.strictEqual(JSON.stringify(h.db.writes), JSON.stringify(o.db.writes).split(o.db.writes[0].id).join(h.db.writes[0].id));
      assert.deepStrictEqual(h.fetched, o.fetched, 'ქსელის მოთხოვნებიც იგივეა');
      assert.strictEqual(h.root.done.wa.text, o.root.done.wa.text);
    }
  }
});

test('oneWayFrom: ცნობილი, ძველი, გამორთული, ხელით, ნული, ტექსტი, მოხსნილი', async () => {
  const B = (await start()).win.FH_BOOKING, on = { phoneLive: true }, now = Date.now();
  const phone = (v, age, more) => Object.assign({ oneWayGel: v, updatedAt: ago(age === undefined ? HOUR : age) }, more);
  const see = (d, s, t) => plain(B.oneWayFrom(d, s, t));
  const yes = (v) => ({ known: true, gel: v }), no = { known: false, gel: 0 };
  assert.deepStrictEqual(see(phone(150), on, now), yes(150));
  assert.deepStrictEqual(see(phone(99.5), on), yes(99.5));
  assert.deepStrictEqual(see(phone(150, 71 * HOUR), on, now), yes(150));
  assert.deepStrictEqual(see(phone(150, 73 * HOUR), on, now), no, '72 საათი');
  assert.deepStrictEqual(see(phone(150, HOUR), on, now + 72 * HOUR), no, 'nowMs ფანჯარას წევს');
  for (const off of [null, {}, { phoneLive: false }, { phoneLive: 'true' }]) {
    assert.deepStrictEqual(see(phone(150), off, now), no, 'გამორთული ტელეფონი');
    assert.deepStrictEqual(see(byHand(80, phone(150)), off, now), yes(80), 'ხელით შეტანილს ვადა არ აქვს');
  }
  assert.deepStrictEqual(see(byHand(80, phone(150)), on, now), yes(150), 'ტელეფონი უფრო ახალია');
  assert.deepStrictEqual(see(byHand(80, phone(150, 100 * 24 * HOUR)), on, now), yes(80));
  for (const v of [0, -5, NaN, Infinity, 100001, '150', 'ასი', '', null, undefined, true, [150], { a: 1 }]) assert.deepStrictEqual(see(phone(v), on, now), no, String(v));
  assert.deepStrictEqual(see(phone(150, HOUR, { retired: true }), on, now), no);
  for (const d of [null, undefined, {}]) assert.deepStrictEqual(see(d, on, now), no);
});

test('სხვა ქალაქი, თანხა ცნობილია: ხაზი, ჯამი, ზუსტი დოკუმენტი, დასტური და WhatsApp', async () => {
  const h = await start(Object.assign({ cachedFleet: FEE(150), fields: { dropoff: 'ბათუმი' } }, TUNNEL));
  const before = h.root.quote.textContent;
  h.type('oneway', '1');
  assert.strictEqual(h.root.way.note.textContent, 'სხვა ქალაქში დატოვება: +150 ₾');
  assert.strictEqual(h.root.way.sum.textContent, 'სხვა ქალაქში დატოვება: +150 ₾ · გადასახდელი: 850 ₾');   /* 2 დღე × 100 + 500 + 150 */
  assert.strictEqual(h.root.quote.textContent, before, 'ქირის ხაზი უცვლელია');
  assert.strictEqual(h.root.way.label.textContent, 'ქალაქი');
  assert.ok(h.root.wa.text.endsWith('სხვა ქალაქში დატოვება: ბათუმი (+150 ₾)'), h.root.wa.text);
  h.submit(); await h.advance(3000);
  const o = await start(Object.assign({ fields: { dropoff: 'ბათუმი' } }, TUNNEL)); o.submit(); await o.advance(3000);
  assert.deepStrictEqual(plain(sentDoc(h)), Object.assign(plain(sentDoc(o)), { oneWay: true, oneWayGel: 150, paymentDueGel: 850, notes: 'სხვა ქალაქში დატოვება: ბათუმი — +150 ₾' }));
  assert.strictEqual(h.root.done.way.textContent, 'ბათუმი · სხვა ქალაქში დატოვება: +150 ₾');
  assert.ok(h.root.done.wa.text.includes('სხვა ქალაქში დატოვება: ბათუმი (+150 ₾)'));
  assert.ok(h.root.way.sum.hidden && h.root.way.note.hidden && h.root.way.label.textContent === 'PLACE', 'შემდეგი ფორმა თავიდანაა');
});

test('სხვა ქალაქი, თანხა უცნობია (არ არის, ძველია, გამორთულია, ნული, ტექსტი): ერთი წინადადება, არაფერი ემატება', async () => {
  const off = { _settings: { phoneLive: false }, _fees: { oneWayGel: 150, updatedAt: ago(HOUR) } };
  for (const fleet of [{}, { _settings: { phoneLive: true } }, FEE(150, 73 * HOUR), off, FEE(0), FEE('150')]) {
    const h = await start(Object.assign({ cachedFleet: fleet, settings: fleet === off ? { phoneLive: false } : undefined, fields: Object.assign({}, WAY) }, TUNNEL));
    assert.strictEqual(h.root.way.note.textContent, TEXT.ka.wayAsk);
    assert.ok(h.root.way.sum.hidden && !/\d/.test(h.root.way.note.textContent));
    h.submit(); await h.advance(3000);
    const d = sentDoc(h);
    assert.ok(d.oneWay === true && !('oneWayGel' in d) && d.dropoff === 'ბათუმი');
    assert.strictEqual(d.paymentDueGel, 700);
    assert.ok(h.root.done.wa.text.includes('სხვა ქალაქში დატოვება: ბათუმი (თანხა შესათანხმებელია)'));
    assert.strictEqual(h.root.done.way.textContent, 'ბათუმი · ' + TEXT.ka.wayAsk);
  }
});

test('phoneLive გამორთულია, მაგრამ პანელის `web` არის — თანხა ცნობილია; თეთრებიც ზუსტად', async () => {
  const h = await start(Object.assign({ cachedFleet: { _settings: { phoneLive: false }, _fees: byHand(99.5) }, settings: { phoneLive: false }, fields: Object.assign({}, WAY) }, TUNNEL));
  assert.ok(h.root.way.sum.textContent.includes('+99.50 ₾') && h.root.way.sum.textContent.includes('799.50 ₾'), h.root.way.sum.textContent);
  h.submit(); await h.advance(3000);
  assert.deepStrictEqual([sentDoc(h).oneWayGel, sentDoc(h).paymentDueGel], [99.5, 799.5]);
});

test('თბილისზე დაბრუნება ხაზსაც შლის და ველებსაც', async () => {
  const h = await start(Object.assign({ cachedFleet: FEE(150), fields: Object.assign({}, WAY) }, TUNNEL));
  h.type('oneway', '');
  assert.ok(h.root.way.note.hidden && h.root.way.sum.hidden && h.root.way.label.textContent === 'PLACE');
  assert.ok(!h.root.wa.text.includes('სხვა ქალაქში'));
  h.submit(); await h.advance(3000);
  const d = sentDoc(h);
  assert.ok(!('oneWay' in d) && !('oneWayGel' in d) && d.paymentDueGel === 700 && d.dropoff === 'ბათუმი');
});

test('სხვა ქალაქი: ქალაქი სავალდებულოა (2–160)', async () => {
  for (const [city, err] of [['', 'errCity'], [' ბ ', 'errCity'], ['\u200E\u200E', 'errCity'], ['x'.repeat(161), 'errLong']]) {
    const h = await start(Object.assign({ cachedFleet: FEE(150), fields: { oneway: '1', dropoff: city } }, TUNNEL));
    h.submit(); await h.advance(3000);
    assert.strictEqual(h.db.writes.length, 0);
    assert.strictEqual(h.root.errs.dropoff.textContent, TEXT.ka[err], city);
    h.type('oneway', ''); assert.strictEqual(h.root.errs.dropoff.textContent, '', 'თბილისზე შეცდომა აღარ მართალია');
  }
  const o = await start(TUNNEL); o.submit(); await o.advance(3000); assert.strictEqual(o.db.writes.length, 1, 'ჩვეულებრივ მოთხოვნას ქალაქი არ სჭირდება');
});

test('თანხა ნახვის მერე შეიცვალა ან დაძველდა: ერთხელ ჩერდება, მეორე დაჭერა ახალს წერს', async () => {
  const fleet = FEE(150), h = await start(Object.assign({ cachedFleet: fleet, fields: Object.assign({}, WAY) }, TUNNEL));
  fleet._fees.oneWayGel = 180;
  h.submit(); await h.advance(3000);
  assert.strictEqual(h.db.writes.length, 0); assert.strictEqual(h.root.status.textContent, T.priceChanged);
  assert.ok(h.root.way.sum.textContent.includes('+180 ₾')); assert.strictEqual(h.root.way.box.scrolled, 1);
  h.submit(); await h.advance(3000);
  assert.deepStrictEqual([sentDoc(h).oneWayGel, sentDoc(h).paymentDueGel], [180, 880]);
  const old = FEE(150, 71 * HOUR), g = await start(Object.assign({ cachedFleet: old, fields: Object.assign({}, WAY) }, TUNNEL));
  g.skew(2 * HOUR);
  g.submit(); await g.advance(3000);
  assert.strictEqual(g.db.writes.length, 0); assert.strictEqual(g.root.status.textContent, T.recheck);
  assert.strictEqual(g.root.way.note.textContent, TEXT.ka.wayAsk);
  g.submit(); await g.advance(3000);
  assert.ok(!('oneWayGel' in sentDoc(g)) && sentDoc(g).oneWay === true && sentDoc(g).paymentDueGel === 700);
});

test('წესები ახალ ველებს ჯერ არ იღებს: მინიმალური ჩანაწერი მიდის, დასტური მართალია', async () => {
  const h = await start(Object.assign({ write: 'deniedFull', cachedFleet: FEE(150), fields: Object.assign({}, WAY) }, TUNNEL));
  h.submit(); await h.advance(3000);
  assert.strictEqual(h.db.writes.length, 2);
  assert.ok(h.db.writes[0].data.oneWay);
  assert.deepStrictEqual(Object.keys(h.db.writes[1].data).sort(), LEAST);
  assert.strictEqual(h.root.done.hidden, false); assert.strictEqual(h.root.done.text.textContent, T.success);
  assert.strictEqual(h.root.done.way.textContent, TEXT.ka.wayTell, '„ჩაწერილია" არ ითქმის');
  assert.ok(h.root.done.wa.text.includes('სხვა ქალაქში დატოვება: ბათუმი (+150 ₾)'));
  const o = await start(Object.assign({ write: 'deniedFull' }, TUNNEL)); o.submit(); await o.advance(3000);
  assert.ok(o.root.done.way.hidden && o.root.done.way.textContent === '', 'ჩვეულებრივ მოთხოვნაზე არაფერი ემატება');
});

test('RTL: „+150 ₾" ეკრანზე იზოლირებულია, WhatsApp-სა და დოკუმენტში — არა', async () => {
  for (const lang of ['ar', 'he', 'fa']) {
    const h = await start(Object.assign({ lang, dir: 'rtl', cachedFleet: FEE(150), fields: { oneway: '1', dropoff: '\u2067Batumi\u2069' } }, TUNNEL));
    assert.ok(h.root.way.sum.textContent.includes('\u2066+150\u2069 ₾'), lang);
    h.submit(); await h.advance(3000);
    const line = h.root.done.wa.text.split('\n').pop();
    assert.ok(line.includes('Batumi (+150 ₾)') && !/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/.test(line), line);
    assert.strictEqual(sentDoc(h).dropoff, 'Batumi');
  }
});

test('ექვსივე ენას ახალი სტრიქონები აქვს, ციფრის გარეშე', () => {
  const wa = tableOf('WA_TEXT');
  for (const l of ['ka', 'en', 'ru', 'fa', 'he', 'ar']) {
    ['wayFee', 'wayAsk', 'wayCheck', 'wayTell', 'wayCity', 'errCity'].forEach((k) => assert.ok(TEXT[l][k], l + ' ' + k));
    assert.ok(TEXT[l].wayFee.includes('{s}') && !/\d/.test(TEXT[l].wayFee + TEXT[l].wayAsk + TEXT[l].wayCheck + TEXT[l].wayTell + wa[l].way + wa[l].wayAsk) && wa[l].way && wa[l].wayAsk, l);
  }
});

test('სია გვიან მოვიდა (catalogue.js): თანხა თავისით ჩნდება; `_fees` მანქანა არ არის', async () => {
  const opts = Object.assign({ fields: Object.assign({}, WAY) }, TUNNEL), h = await start(opts);
  assert.strictEqual(h.root.way.note.textContent, TEXT.ka.wayCheck);
  opts.cachedFleet = FEE(150);
  h.sandbox.document.dispatchEvent({ type: 'fh:fleet-hidden', detail: { slugs: [] } });
  assert.ok(h.root.way.note.textContent.includes('+150 ₾') && h.root.wa.text.includes('(+150 ₾)'));
  /* სხვა დაწერილობის ძებნაც და პირდაპირი არჩევაც `_fees`-ს გვერდს უვლის. */
  const v = await start({ fleet: null, fields: { car_slug: '_fees', requested_car: 'x' }, variants: FEE(150) });
  assert.ok(!v.fetched.some((u) => u.includes('/fleet/_fees'))); assert.ok(!('_fees' in v.cfg.cars));
  const w = await start({ fleet: null, fields: { car_slug: 'fees', requested_car: 'x' }, variants: Object.assign({ p: {} }, FEE(150), { _fees: { oneWayGel: 150, p1: 9, updatedAt: ago(HOUR) } }) });
  assert.ok(!('fees' in w.cfg.cars), 'slugKey("_fees") მანქანას არ უნდა დაემთხვეს');
  assert.deepStrictEqual(plain(w.win.FH_BOOKING.oneWayFee()), { known: true, gel: 150 }, 'სიიდან, რომელიც მაინც წაიკითხა');
});

/* ── საფასურის ერთადერთი ზარმაცი წაკითხვა ─────────────────────────── */
const feeReads = (h) => h.fetched.filter((u) => u.endsWith('/fleet/_fees')).length;
const setReads = (h) => h.fetched.filter((u) => u.endsWith('/fleet/_settings')).length;
const PHONE_FEE = (gel, age) => ({ oneWayGel: gel, updatedAt: ago(age === undefined ? HOUR : age) });

test('მოთხოვნების რაოდენობა: სხვა ქალაქი არ აურჩევიათ — ქსელი ზუსტად ისეთია, როგორიც ამ ცვლილებამდე', async () => {
  let old = null;
  try { old = require('child_process').execFileSync('git', ['show', '0412448:static/booking.js'], { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).toString(); } catch (e) { /* ისტორიის გარეშე კლონი */ }
  const live = { p1: 120, p7: 110, p30: 100, dep: 400, updatedAt: ago(HOUR) };
  for (const [car, fleet, want] of [['audi-q5', live, ['fleet/_settings', 'fleet/audi-q5', 'availability/audi-q5']], ['audi-q5', null, ['fleet/_settings', 'fleet/audi-q5', 'availability/audi-q5', 'fleet?pageSize=300']], ['', null, []]]) {
    const run = async (src) => {
      const h = await start({ fleet, fees: PHONE_FEE(150), tab: {}, fields: { car_slug: car, oneway: '', dropoff: 'Batumi' } }, src);
      h.type('dropoff', 'Kutaisi'); h.type('oneway', ''); h.submit(); await settle(); h.submit(); await settle();
      assert.ok(h.docs().length); return h.fetched.map((u) => u.split('/documents/')[1]);
    };
    assert.deepStrictEqual(await run(), want);
    if (old) assert.deepStrictEqual(await run(old), want, 'იგივე, რაც ძველ სკრიპტს');
  }
});

test('სხვა ქალაქი: ერთი წაკითხვა — „მოწმდება", მერე თანხა; განმეორებით არჩევანზე ქსელი აღარ', async () => {
  const h = await start({ fees: PHONE_FEE(150), feesAfter: 800, fields: { dropoff: 'ბათუმი' } }), was = h.fetched.length;
  h.type('oneway', '1');
  assert.strictEqual(h.root.way.note.textContent, TEXT.ka.wayCheck);
  assert.ok(h.root.way.sum.hidden && !h.root.wa.text.includes('შესათანხმებელია'));
  await h.advance(800);
  assert.strictEqual(h.root.way.note.textContent, 'სხვა ქალაქში დატოვება: +150 ₾');
  assert.ok(h.root.way.sum.textContent.includes('850 ₾') && h.root.wa.text.includes('(+150 ₾)'));
  h.type('oneway', ''); h.type('oneway', '1'); h.type('dropoff', 'ქუთაისი');
  assert.deepStrictEqual([feeReads(h), setReads(h), h.fetched.length], [1, 1, was + 1], '_settings მანქანამ უკვე წაიკითხა');
  h.submit(); await settle();
  assert.deepStrictEqual([sentDoc(h).oneWayGel, sentDoc(h).paymentDueGel, h.fetched.length], [150, 850, was + 1]);
});

test('სხვა ქალაქი მანქანის გარეშე: `_settings`-იც იკითხება, ერთხელ; გამორთული ტელეფონის თანხა არ ითვლება', async () => {
  for (const [settings, fees, text] of [[{ phoneLive: true }, PHONE_FEE(150), '+150 ₾'], [{ phoneLive: false }, PHONE_FEE(150), ''], [null, byHand(80), '+80 ₾'], [{ phoneLive: true }, PHONE_FEE(150, 73 * HOUR), '']]) {
    const h = await start({ settings, fees, fields: { car_slug: '', requested_car: '' } });
    h.type('oneway', '1'); await settle();
    assert.deepStrictEqual([feeReads(h), setReads(h), h.fetched.length], [1, 1, 2]);
    assert.ok(text ? h.root.way.note.textContent.includes(text) : h.root.way.note.textContent === TEXT.ka.wayAsk, h.root.way.note.textContent);
    h.sandbox.document.dispatchEvent({ type: 'fh:booking-car', detail: { slug: 'audi-q5' } }); await settle();
    assert.strictEqual(setReads(h), 1);
  }
});

test('საფასური ვერ წაიკითხა ან დოკუმენტი არ არის: „ოფისთან თანხმდება"; ციკლი არ იქმნება', async () => {
  for (const fees of ['down', 'offline', null]) {
    const h = await start({ fees, fields: Object.assign({}, WAY) }); await settle();
    assert.strictEqual(h.root.way.note.textContent, TEXT.ka.wayAsk, String(fees)); assert.strictEqual(feeReads(h), 1);
    h.type('dropoff', 'ქუთაისი'); h.submit(); await settle();
    assert.strictEqual(feeReads(h), 1); assert.ok(sentDoc(h).oneWay === true && !('oneWayGel' in sentDoc(h)));
    h.type('dropoff', 'ბათუმი'); h.type('oneway', '1'); await settle();
    assert.strictEqual(feeReads(h), fees ? 2 : 1, 'ხელახალი არჩევანი ჩავარდნილს კიდევ ერთხელ ცდის; „არ არსებობს" პასუხია');
  }
});

test('პასუხი 3 წამში არ მოვიდა: „ოფისთან თანხმდება"; გვიან მოსული თანხა მაინც ჩანს', async () => {
  const h = await start({ fees: PHONE_FEE(150), feesAfter: 9000, fields: Object.assign({}, WAY) });
  await h.advance(2999); assert.strictEqual(h.root.way.note.textContent, TEXT.ka.wayCheck);
  await h.advance(1); assert.strictEqual(h.root.way.note.textContent, TEXT.ka.wayAsk);
  await h.advance(6000); assert.ok(h.root.way.note.textContent.includes('+150 ₾')); assert.strictEqual(feeReads(h), 1);
});

test('„გაგზავნა" შემოწმების დროს: პასუხს ელოდება, ნაჩვენებს აჩვენებს და მეორე დაჭერაზე წერს', async () => {
  const h = await start({ fees: PHONE_FEE(150), feesAfter: 1000, fields: Object.assign({}, WAY) });
  h.submit(); await settle(); assert.strictEqual(h.db.writes.length, 0);
  await h.advance(1000);
  assert.strictEqual(h.db.writes.length, 0); assert.strictEqual(h.root.status.textContent, T.priceChanged); assert.ok(h.root.way.note.textContent.includes('+150 ₾'));
  h.submit(); await settle(); assert.strictEqual(sentDoc(h).oneWayGel, 150); assert.strictEqual(feeReads(h), 1);
});

test('`_settings` ვერ წაიკითხა: ტელეფონის თანხა არც ჩანს და არც ქეშდება; ხელით შეტანილი ჩანს', async () => {
  for (const [fees, text] of [[PHONE_FEE(150), ''], [byHand(80), '+80 ₾']]) {
    const tab = {}, h = await start({ fees, tab, settings: 'down', fields: Object.assign({}, WAY, { car_slug: '', requested_car: '' }) }); await settle();
    assert.ok(text ? h.root.way.note.textContent.includes(text) : h.root.way.note.textContent === TEXT.ka.wayAsk); assert.deepStrictEqual(Object.keys(tab), []);
    h.type('oneway', '1'); await settle(); assert.deepStrictEqual([feeReads(h), setReads(h)], text ? [1, 1] : [2, 2]);
  }
});

test('ტაბის ქეში: მომდევნო გვერდი 5 წუთში აღარ კითხულობს, მერე კი — ისევ', async () => {
  const tab = {}, o = () => ({ tab, fees: PHONE_FEE(150), fields: Object.assign({ car_slug: '', requested_car: '' }, WAY) });
  const a = await start(o()); await settle(); assert.strictEqual(feeReads(a), 1);
  const b = await start(o()); await settle(); assert.deepStrictEqual(b.fetched, []); assert.ok(b.root.way.note.textContent.includes('+150 ₾'));
  const c = JSON.parse(tab['rentup.fees.v1']); c.at -= 5 * 60 * 1000; tab['rentup.fees.v1'] = JSON.stringify(c);
  const d = await start(o()); await settle(); assert.strictEqual(feeReads(d), 1);
  const bad = await start({ tab: { 'rentup.fees.v1': '{' }, fees: PHONE_FEE(150), fields: Object.assign({}, WAY) }); await settle(); assert.strictEqual(feeReads(bad), 1);
  const list = await start({ cachedFleet: FEE(150), fees: PHONE_FEE(999), fields: Object.assign({}, WAY) }); await settle(); assert.strictEqual(feeReads(list), 0, 'კატალოგის სია საკმარისია');
});

test('საფასურის ხელით ჩაწერილი ძველი თანხა არ ითქმის, როცა აპისა უფრო ახალია და `_settings` ვერ წაიკითხა', async () => {
  const both = byHand(80, PHONE_FEE(150)), handLast = { oneWayGel: 150, updatedAt: ago(100 * 24 * HOUR), web: byHand(80).web };
  for (const car of ['', 'audi-q5']) for (const [fees, text] of [[both, ''], [handLast, '+80 ₾'], [byHand(80), '+80 ₾']]) {
    const tab = {}, h = await start({ fees, tab, settings: 'down', fields: Object.assign({}, WAY, { car_slug: car }) }); await settle();
    const note = h.root.way.note.textContent;
    assert.ok(text ? note.includes(text) : note === TEXT.ka.wayAsk, car + note); assert.deepStrictEqual(Object.keys(tab), []);
    h.submit(); await settle(); assert.strictEqual(sentDoc(h).oneWayGel, text ? 80 : undefined);
  }
  /* „არ არსებობს" წაკითხულია: გამორთულია და ხელით ჩაწერილი მოქმედებს. */
  for (const car of ['', 'audi-q5']) { const h = await start({ fees: both, settings: null, fields: Object.assign({}, WAY, { car_slug: car }) }); await settle(); assert.ok(h.root.way.note.textContent.includes('+80 ₾'), car); assert.strictEqual(feeReads(h), 1); }
});

test('5 წუთზე მეტხანს ღია გვერდი: გაგზავნისას საფასური ერთხელ იკითხება თავიდან', async () => {
  const MIN = 60 * 1000, o = () => ({ fees: byHand(150), fields: Object.assign({}, WAY) });
  const same = await start(o()); await settle(); same.skew(6 * MIN); same.submit(); await settle();
  assert.deepStrictEqual([feeReads(same), setReads(same), sentDoc(same).oneWayGel], [2, 1, 150]);
  const young = await start(o()); await settle(); young.skew(4 * MIN); young.submit(); await settle();
  assert.deepStrictEqual([feeReads(young), sentDoc(young).oneWayGel], [1, 150]);
  for (const [next, want] of [[byHand(180), 180], [null, undefined]]) {
    const opts = o(), h = await start(opts); await settle(); h.skew(6 * MIN); opts.fees = next;
    h.submit(); await settle();
    assert.strictEqual(h.db.writes.length, 0); assert.strictEqual(h.root.status.textContent, want ? T.priceChanged : T.recheck);
    assert.ok(want ? h.root.way.note.textContent.includes('+180 ₾') : h.root.way.note.textContent === TEXT.ka.wayAsk);
    h.submit(); await settle(); assert.deepStrictEqual([feeReads(h), sentDoc(h).oneWayGel], [2, want]);
  }
  for (const fail of ['down', 'offline']) { const opts = o(), h = await start(opts); await settle(); h.skew(6 * MIN); opts.fees = fail; h.submit(); await settle(); assert.deepStrictEqual([feeReads(h), sentDoc(h).oneWayGel], [2, 150], fail); }
  const opts = o(), slow = await start(opts); await settle(); slow.skew(6 * MIN); opts.feesAfter = 9000; opts.fees = byHand(999);
  slow.submit(); await slow.advance(2999); assert.strictEqual(slow.db.writes.length, 0); await slow.advance(1); assert.strictEqual(sentDoc(slow).oneWayGel, 150);
  /* კატალოგის სიიდან აღებული თანხაც ძველდება; ჩვეულებრივი ჯავშანი კი არაფერს კითხულობს. */
  const list = await start({ cachedFleet: { _fees: byHand(150) }, fees: byHand(180), fields: Object.assign({}, WAY) }); await settle(); assert.strictEqual(feeReads(list), 0);
  list.skew(6 * MIN); list.submit(); await settle(); assert.deepStrictEqual([feeReads(list), list.db.writes.length], [1, 0]);
  /* მანქანის გარეშე: გადამრთველი სიიდანაა ცნობილი — ტელეფონის ახალი თანხა ითვლება. */
  const noCar = await start({ cachedFleet: FEE(150), fees: PHONE_FEE(180), fields: Object.assign({}, WAY, { car_slug: '', requested_car: '' }) }); await settle();
  noCar.skew(6 * MIN); noCar.submit(); await settle(); assert.strictEqual(noCar.db.writes.length, 0); assert.ok(noCar.root.way.note.textContent.includes('+180 ₾'), noCar.root.way.note.textContent);
  /* გადამრთველი უცნობია და აპმა ამასობაში გამოაქვეყნა: ხელით ჩაწერილი აღარ იწერება. */
  const dark = { fees: byHand(80), settings: 'down', fields: Object.assign({}, WAY) }, d = await start(dark); await settle(); assert.ok(d.root.way.note.textContent.includes('+80 ₾'));
  d.skew(6 * MIN); dark.fees = byHand(80, PHONE_FEE(150)); d.submit(); await settle(); assert.strictEqual(d.db.writes.length, 0); assert.strictEqual(d.root.way.note.textContent, TEXT.ka.wayAsk);
  const plainOne = await start(o()); await settle(); plainOne.type('oneway', ''); plainOne.skew(6 * MIN); plainOne.submit(); await settle(); assert.deepStrictEqual([feeReads(plainOne), plainOne.docs().length], [1, 1]);
});

test('მანქანას დადასტურებული ფასი არ აქვს: საფასური იწერება, მაგრამ ჯამად არ იქცევა', async () => {
  const h = await start({ cars: {}, fleet: null, cachedFleet: FEE(150), fields: Object.assign({}, WAY) }); await settle();
  assert.ok(h.root.way.sum.textContent.includes('+150 ₾') && !h.root.way.sum.textContent.includes(T.due));
  h.submit(); await settle(); const d = sentDoc(h);
  assert.deepStrictEqual([d.priceSource, d.rentalGel, d.paymentDueGel, d.oneWay, d.oneWayGel], ['none', 0, 0, true, 150]);
});

test('ძველი, ქეშირებული HTML ახალი ველების გარეშე: დიალოგი იხსნება, ითვლის, ამოწმებს და აგზავნის ზუსტად ძველებურად', async () => {
  let old = null;
  try { old = require('child_process').execFileSync('git', ['show', '0412448:static/booking.js'], { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).toString(); } catch (e) { /* ისტორიის გარეშე კლონი */ }
  for (const lang of ['ka', 'ar']) for (const write of [undefined, 'deniedFull', 'denied']) {
    const run = async (src) => {
      const h = await start({ oldMarkup: true, dialog: true, lang, write, cachedFleet: FEE(150), fees: PHONE_FEE(150), tab: {}, fields: { name: 'N', dropoff: 'Batumi' } }, src);
      h.tap('audi-q5', 'Audi Q5'); await settle(); assert.strictEqual(h.dialog.hidden, false);
      const seen = [h.root.quote.textContent]; h.submit(); await settle();
      seen.push(h.db.writes.length, h.root.errs.name.textContent); h.type('name', 'Nino'); h.submit(); await settle();
      seen.push(h.root.status.textContent, h.root.done.hidden, h.root.done.wa.text, h.root.failWa.text, h.fetched.slice());
      return { h, quote: seen[0], all: JSON.stringify([seen, h.db.writes.map((w) => w.data)]) };
    };
    const now = await run();
    assert.ok(/100 ₾/.test(now.quote), now.quote); assert.strictEqual(now.h.db.writes.length, write ? 2 : 1);
    assert.strictEqual(now.h.root.done.hidden, write === 'denied'); ONEWAY_KEYS.forEach((k) => assert.ok(!(k in now.h.db.writes[0].data)));
    if (old) assert.strictEqual(now.all, (await run(old)).all, lang + write);
  }
});

test('ოფისის ხაზი: სხვა ქალაქის მოთხოვნაზე შენიშვნა ქართულად თანხით იწყება; ჩვეულებრივზე უცვლელია', async () => {
  const notes = async (o, f) => { const h = await start(Object.assign({ fields: Object.assign({}, WAY, f) }, TUNNEL, o)); h.submit(); await h.advance(3000); return sentDoc(h).notes; };
  const known = { cachedFleet: FEE(150) };
  assert.strictEqual(await notes(Object.assign({ lang: 'ar', dir: 'rtl' }, known), { dropoff: '\u2067Batumi\u2069', notes: ' baby seat ' }), 'სხვა ქალაქში დატოვება: Batumi — +150 ₾\nbaby seat');
  assert.strictEqual(await notes({ cachedFleet: FEE(99.5), lang: 'en' }, {}), 'სხვა ქალაქში დატოვება: ბათუმი — +99.50 ₾');
  assert.strictEqual(await notes({ cachedFleet: {} }, { notes: 'x' }), 'სხვა ქალაქში დატოვება: ბათუმი — თანხა შესათანხმებელია\nx');
  const line = 'სხვა ქალაქში დატოვება: ' + 'ბ'.repeat(160) + ' — +150 ₾\n', long = await notes(known, { dropoff: 'ბ'.repeat(160), notes: 'n'.repeat(2000) });
  assert.strictEqual(long, line + 'n'.repeat(2000 - line.length));
  const cut = await notes(known, { dropoff: 'ბ'.repeat(160), notes: 'n'.repeat(2000 - line.length - 1) + '😀' });
  assert.strictEqual(cut, line + 'n'.repeat(2000 - line.length - 1), 'ნახევარი სმაილი არ იჭრება');
  assert.strictEqual(await notes(known, { oneway: '', notes: ' as is ' }), ' as is ');
});

test('საფასური შეიცვალა და გაგზავნა შეჩერდა: WhatsApp-ის ბმულებიც ახალ თანხას ამბობს', async () => {
  const opts = { fees: byHand(150), fields: Object.assign({}, WAY) }, h = await start(opts); await settle();
  assert.ok(h.root.wa.text.includes('(+150 ₾)')); h.skew(6 * 60 * 1000); opts.fees = byHand(200);
  h.submit(); await settle();
  assert.strictEqual(h.db.writes.length, 0); assert.ok(h.root.way.note.textContent.includes('+200 ₾'));
  for (const l of [h.root.wa, h.root.failWa]) assert.ok(l.text.includes('(+200 ₾)') && !l.text.includes('150'), l.text);
});

(async function () {
  let failed = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log('  ✓ ' + name);
    } catch (e) {
      failed += 1;
      console.log('  ✗ ' + name + '\n      ' + e.message);
    }
  }
  console.log(failed ? `\n${failed} / ${tests.length} ჩავარდა` : `\nყველა ${tests.length} გავიდა`);
  process.exit(failed ? 1 : 0);
})();
