/* აგენტის გვერდი (static/agent.js) ნამდვილი ბრაუზერის გარეშე.
   ═══════════════════════════════════════════════════════════════════════
   booking.js, admin-common.js, agent-math.js და agent.js ნამდვილი ტექსტით ეშვება;
   Firestore, შესვლა, fetch და საათი ხელოვნურია.

   ავტოპარკი ნამდვილ catalogue.js-ს ედარება (რასაც /fleet/ ხატავს), დაკავებული
   დღეები — დიალოგის busyFor-ს, სტანდარტული ფასი — დიალოგის quoteFor-ს. */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const src = (f) => fs.readFileSync(__dirname + '/../static/' + f, 'utf8');

const HOUR = 3600e3, DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const ymd = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const plus = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const NEXT = new Date().getFullYear() + 1;
const same = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m);
const tick = async (n) => { for (let i = 0; i < (n || 12); i++) await new Promise((r) => setImmediate(r)); };

function enc(v) {
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (v && typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
  return { stringValue: String(v) };
}
const rest = (col, id, f) => ({ name: 'projects/p/databases/(default)/documents/' + col + '/' + id, fields: enc(f).mapValue.fields });

const SEASON = { peakMonths: [7, 8], peakPercent: 15 };
const BUILT = { 'toyota-corolla': { name: 'Toyota Corolla', year: '2015', p1: 100, p7: 90, p30: 80, dep: 200 }, 'hyundai-tucson': { name: 'Hyundai Tucson', year: '2018', p1: 130, p7: 120, p30: 100, dep: 0 } };
const manual = (f) => ({ web: Object.assign({ at: ago(90 * DAY), by: 'panel' }, f) });
const FLEET = (phone) => [
  rest('fleet', '_settings', { phoneLive: phone }), rest('fleet', '_probe', { p1: 1, updatedAt: ago(0) }),
  rest('fleet', 'hyundai-tucson', manual({ name: 'X', p1: 110, p7: 105, p30: 95, dep: 300 })),
  rest('fleet', 'kia-rio', manual({ name: 'Kia <b>Rio</b>', year: 2020, p1: 70, p7: 65, p30: 50, dep: 100 })),
  rest('fleet', 'gone-car', manual({ name: 'Gone', p1: 60, retired: true })),
  rest('fleet', 'Toyota_Corolla', { name: 'C', p1: 95, p7: 85, p30: 75, dep: 250, updatedAt: ago(2 * HOUR) }),
  rest('fleet', 'stale-car', { name: 'Stale', p1: 50, dep: 1, updatedAt: ago(73 * HOUR) }),
  rest('fleet', 'dead-car', { name: 'Dead', p1: 50, dep: 1, updatedAt: ago(31 * DAY) }),
  rest('fleet', 'free-car', manual({ name: 'No price', p1: 0 })),
];

const DOC = () => ({ readyState: 'complete', documentElement: {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, dispatchEvent() {} });
/* booking.js-ის შიდა ფუნქციები მხოლოდ შედარებისთვის გამოგვაქვს. */
function dialog(cars) {
  const text = src('booking.js'), at = '  window.FH_BOOKING={';
  assert.strictEqual(text.split(at).length, 2);
  const w = { FH_CFG: { season: SEASON, cars: cars || BUILT } };
  const sb = { window: w, console, document: DOC(), FormData: function (f) { this.get = (k) => f[k]; }, CustomEvent: function () {}, setTimeout, clearTimeout };
  vm.runInNewContext(text.replace(at, '  window.__q=quoteFor;window.__busy=function(doc,settings,slug,s,e){SETTINGS=settings;LIVE_RES[slug]={avail:doc};return busyFor(slug,s,e);};\n' + at), sb);
  return w;
}
/* რას ხატავს /fleet/: ნამდვილი catalogue.js, ერთი ბადით და სტატიკური ბარათებით. */
async function publicFleet(docs) {
  const el = (a) => ({ a, dataset: a['data-car'] ? { car: a['data-car'] } : {}, hidden: false, html: '', getAttribute: (k) => (a[k] === undefined ? null : a[k]), setAttribute() {}, closest: () => null, querySelector: () => null, classList: { contains: (c) => c === 'car' }, insertAdjacentHTML(_w, h) { this.html += h; } });
  const grid = el({ 'data-live-catalogue': '*' }), cards = Object.keys(BUILT).map((s) => el({ 'data-car': s })), prices = Object.keys(BUILT).map((s) => el({ 'data-price-of': s, 'data-price-key': 'p1' }));
  const doc = DOC();
  doc.querySelectorAll = (q) => {
    const one = q.match(/^\[(data-car|data-price-of)="(.+)"\]$/);
    if (one) return (one[1] === 'data-car' ? cards : prices).filter((e) => e.a[one[1]] === one[2]);
    return q === '[data-live-catalogue]' ? [grid] : q === '[data-price-of]' ? prices : q === '[data-car]' ? cards : q.includes(',') ? cards.concat(grid) : [];
  };
  const cars = {};
  Object.keys(BUILT).forEach((s) => { const b = BUILT[s]; cars[s] = { p1: b.p1, p7: b.p7, p30: b.p30, dep: b.dep }; });
  const w = { FH_CAT: { l: {}, v: {}, u: {} }, FH_CFG: { projectId: 'p', cars } };
  vm.runInNewContext(src('catalogue.js'), { window: w, document: doc, console, CustomEvent: function () {}, fetch: async () => ({ ok: true, json: async () => ({ documents: docs }) }) });
  await tick();
  const live = [...grid.html.matchAll(/<article[^>]* data-car="([^"]+)"/g)].map((m) => m[1]);
  return { slugs: cards.filter((c) => !c.hidden).map((c) => c.a['data-car']).concat(live).sort(), prices: w.FH_CFG.cars };
}

/* ── გვერდი ──────────────────────────────────────────────────────────── */
const PROFILE = { name: 'ნინო ბერიძე', place: 'სასტუმრო ივერია', phone: '+995555000111', email: 'nino@hotel.ge', basePct: 10, markupPct: 50, active: true };
const USER = { uid: 'agent1', email: 'nino@hotel.ge' };
function page(o) {
  o = Object.assign(o || {}, Object.assign({ fleet: FLEET(true), avail: [], store: {} }, o));   /* იგივე ობიექტი: ტესტი პასუხს გზაში ცვლის */
  const log = { sets: [], commits: 0, signOut: 0, fetched: [], auth: [], intervals: [], asked: [], reads: [] }, timers = new Map(); let tid = 0;
  const store = Object.assign({ 'agents/agent1': PROFILE }, o.store);
  const w = { FH_AGENT_CFG: { firebase: { projectId: 'p' }, cars: JSON.parse(JSON.stringify(BUILT)), season: SEASON } };
  w.confirm = (text) => { log.asked.push(text); return !!o.insist; };
  if (o.oldBooking) w.oldBooking = true;
  const memory = o.memory || {};
  w.localStorage = { getItem: (k) => (k in memory ? memory[k] : null), setItem: (k, v) => { memory[k] = String(v); } };
  const sb = { window: w, document: DOC(), console, CustomEvent: function () {},
    setTimeout: (fn, ms) => { timers.set(++tid, { fn, ms }); return tid; }, clearTimeout: (id) => timers.delete(id),
    setInterval: (fn, ms) => { log.intervals.push({ fn, ms }); return 1; },
    fetch: async (url) => { log.fetched.push(String(url)); if (o.fetchFails) throw new TypeError('offline'); return { ok: true, json: async () => ({ documents: /documents\/fleet\?/.test(url) ? o.fleet : o.avail }) }; } };
  vm.createContext(sb);
  ['booking.js', 'admin-common.js', 'agent-math.js', 'agent.js'].forEach((f) => { vm.runInContext(src(f), sb); if (f === 'booking.js' && o.oldBooking) { if (o.oldBooking === 'none') delete w.FH_BOOKING; else delete w.FH_BOOKING.quote; } });
  const snap = (path) => ({ id: path.split('/')[1], exists: () => !!store[path], data: () => store[path], metadata: { fromCache: false, hasPendingWrites: (o.pendingIds || []).includes(path.split('/')[1]) } });
  const fail = (code) => Object.assign(new Error('raw english message'), { code });
  const read = async (path) => { if (o.readFails) throw fail(o.readFails); if (!store[path] && !path.startsWith('agents/')) throw fail('permission-denied'); return snap(path); };
  let ids = 0;
  const D = {
    doc: (a, b, c) => (a.col ? { path: a.col + '/auto' + (++ids), id: 'auto' + ids } : { path: b + '/' + c, id: c }),
    collection: (_db, col) => ({ col }), serverTimestamp: () => 'SERVER_TIME', where: (...a) => a, query: (c, ...w2) => ({ col: c.col, where: w2 }),
    getDocFromServer: (r) => { log.reads.push(r.path); return read(r.path); },
    getDocsFromServer: async (q) => { if (o.readFails) throw fail(o.readFails); log.query = q; const docs = Object.keys(store).filter((p) => p.startsWith(q.col + '/') && q.where.every(([k, , v]) => store[p][k] === v)).map(snap); return { docs, metadata: { fromCache: false } }; },
    writeBatch: () => { const mine = []; return { set: (r, d) => { mine.push([r.path, d]); }, commit: () => { log.commits += 1; log.sets.push(mine); return (o.commit || (() => { mine.forEach(([p, d]) => { store[p] = Object.assign({}, d, { created: { seconds: Date.now() / 1000 } }); }); return Promise.resolve(); }))(mine, store); } }; },
  };
  const auth = async (name, args) => { log.auth.push([name].concat(args)); if (o.authHangs === name) return new Promise(() => {}); if (o.authFails) throw fail(o.authFails); };
  const A = { signInWithEmailAndPassword: (_a, e, p) => auth('signIn', [e, p]), signOut: async () => { log.signOut += 1; }, updatePassword: (_u, p) => auth('update', [p]),
    reauthenticateWithCredential: (_u, c) => auth('reauth', [c]), EmailAuthProvider: { credential: (e, p) => e + '|' + p } };
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
  const app = w.FH_AGENT.createApp(root, { A, D, auth: {}, db: {} });
  return { app, w, log, store, root, sb, memory, fail, fire: async (ms) => { [...timers].forEach(([id, t]) => { if (ms === undefined || t.ms === ms) { timers.delete(id); t.fn(); } }); await tick(); } };
}
const CAL = (free) => rest('availability', 'kia-rio', { from: ymd(0), free, updatedAt: ago(HOUR) });
const GUEST = { name: 'John Smith', phone: '+44 7700 900123', pickup: 'Hotel lobby', note: 'baby seat' };
async function ready(o, form) {
  const p = page(o); await p.app.user(USER); await tick();
  if (form !== false) {
    p.app.set('start', (form || {}).start || ymd(5)); p.app.set('end', (form || {}).end || ymd(8));
    p.app.open((form || {}).slug || 'kia-rio');
    Object.entries(Object.assign({}, GUEST, form)).forEach(([k, v]) => { if (!/start|end|slug/.test(k)) p.app.set(k, v); });
  }
  return p;
}
/* სეზონის გარეთ, მომავალ წელს — ჯამი ტესტის დღეზე არ არის დამოკიდებული. */
const MAY = { start: NEXT + '-05-10', end: NEXT + '-05-13' };

const tests = {
  'FH_BOOKING.quote დიალოგის quoteFor-ია'() {
    const w = dialog(); let n = 0;
    assert.strictEqual(typeof w.FH_BOOKING.quote, 'function', 'FH_BOOKING.quote არ არის');
    ['toyota-corolla', 'hyundai-tucson', 'unknown', ''].forEach((slug) => [NEXT + '-05-10', NEXT + '-07-20', NEXT + '-06-29', NEXT + '-08-30'].forEach((start) => [-1, 0, 1, 6, 7, 29, 30].forEach((d) => {
      const end = plus(start, d); n += 1;
      same([w.FH_BOOKING.quote(slug, start, end)], JSON.parse(JSON.stringify([w.__q({ car_slug: slug, start, end })])), slug + start + d);
    })));
    const q = (s, d) => w.FH_BOOKING.quote('toyota-corolla', NEXT + s, plus(NEXT + s, d));
    same([1, 6, 7, 29, 30].map((d) => q('-05-10', d).rental), [100, 600, 630, 2610, 2400]);
    /* ივლის–აგვისტო: სეზონი rental-შივეა, seasonGel მისი ნაწილია */
    same([q('-07-20', 30).rental, q('-07-20', 30).seasonGel, q('-07-20', 30).deposit], [2760, 360, 200]);
    assert.strictEqual(w.FH_BOOKING.quote('toyota-corolla', '', ''), null);
    assert.strictEqual(n, 112);
  },
  async 'ავტოპარკი და ფასები ზუსტად ისეთია, როგორიც /fleet/-ზე'() {
    for (const phone of [true, false]) {
      const docs = FLEET(phone), pub = await publicFleet(docs), A = page().w.FH_AGENT;
      const f = A.fleetOf(BUILT, docs);
      same(f.list.map((c) => c.slug).sort(), pub.slugs, 'phoneLive=' + phone);
      f.list.forEach((c) => same([c.price], JSON.parse(JSON.stringify([pub.prices[c.slug] || null])), c.slug));
      assert.ok(!f.list.some((c) => ['gone-car', 'dead-car', 'free-car', '_probe'].includes(c.slug)));
    }
    const A = page().w.FH_AGENT, on = A.fleetOf(BUILT, FLEET(true)).list, by = (l, s) => l.find((c) => c.slug === s);
    assert.strictEqual(by(on, 'stale-car').price, null);                 /* ბარათი კი, ფასი არა — როგორც /fleet/-ზე */
    assert.strictEqual(by(on, 'toyota-corolla').price.p1, 95);
    assert.ok(!by(A.fleetOf(BUILT, FLEET(false)).list, 'stale-car'));
    same(A.fleetOf(BUILT, FLEET(true).concat(rest('fleet', 'toyota-corolla', manual({ retired: true, p1: 1, at: ago(0) })))).list.filter((c) => c.slug === 'toyota-corolla'), []);
    same(A.fleetOf(BUILT, null).list.map((c) => c.slug), ['toyota-corolla', 'hyundai-tucson']);
  },
  'თავისუფალი / დაკავებული / დასაზუსტებელი, დიალოგის წესით'() {
    const A = page().w.FH_AGENT, dlg = dialog(), on = { phoneLive: true };
    const from = ymd(0), cal = (age, free) => ({ from, free, updatedAt: ago(age) });
    const st = (doc, s, e, set) => A.statusOf(doc ? [rest('availability', 'kia-rio', doc)] : [], 'kia-rio', ymd(s), ymd(e), set || on);
    const fresh = cal(71 * HOUR, [1, 1, 0, 1, 1, 2]);
    assert.strictEqual(st(fresh, 0, 2), 'free');       /* დაბრუნების დღე ღამე არ არის */
    assert.strictEqual(st(fresh, 1, 3), 'busy');
    assert.strictEqual(st(fresh, 2, 2), 'busy');       /* იმავე დღეს დაბრუნება ერთი დღეა */
    assert.strictEqual(st(fresh, 3, 3), 'free');
    assert.strictEqual(st(cal(73 * HOUR, [0, 0, 0]), 0, 2), 'ask');
    assert.strictEqual(st(null, 0, 2), 'ask');
    assert.strictEqual(st(fresh, 0, 2, { phoneLive: false }), 'ask');
    assert.strictEqual(st(fresh, 4, 9), 'ask');        /* კალენდარი ბოლომდე არ სწვდება — „თავისუფალი" არ ითქმის */
    assert.strictEqual(st(fresh, 2, 9), 'busy');
    for (const age of [1, 71, 73]) for (let s = 0; s < 7; s++) for (let e = s; e < 9; e++) {
      const doc = cal(age * HOUR, [1, 1, 0, 1, 1, 2]);
      assert.strictEqual(st(doc, s, e) === 'busy', dlg.__busy(doc, on, 'kia-rio', ymd(s), ymd(e)), [age, s, e].join());
    }
  },
  'ფასის ზღვარი და თანხა'() {
    const A = page().w.FH_AGENT, q = { days: 3, rental: 300, deposit: 0 }, odd = { days: 7, rental: 715, deposit: 0 };
    same(A.priceOf(q, '120'), { std: 300, stdDaily: 100, daily: 120, sold: 360, error: '' });
    same(A.priceOf(q, '100'), { std: 300, stdDaily: 100, daily: 100, sold: 300, error: '' });
    assert.strictEqual(A.priceOf(q, '99.99').error, 'pLow');
    assert.strictEqual(A.priceOf(q, '120,5').sold, 361.5);
    ['', 'abc', '-120', '1e3', '120.555', '0'].forEach((v) => assert.ok(A.priceOf(q, v).error, v));
    assert.strictEqual(A.priceOf({ days: 20, rental: 100 }, '90000').error, 'pHigh');
    /* სეზონის ფასი დღეებზე უნაშთოდ არ იყოფა: სტანდარტული სტანდარტულად რჩება */
    same(A.priceOf(odd, '102.14'), { std: 715, stdDaily: 102.14, daily: 102.14, sold: 715, error: '' });
    assert.ok(A.priceOf(odd, '102.15').sold > 715);
    assert.strictEqual(A.priceOf(odd, '102.13').error, 'pLow');
  },
  async 'ჩანაწერი: ზუსტად ორი დოკუმენტი, ზუსტად კონტრაქტის ველები, სტუმრის სახელი და ნომერი'() {
    const p = await ready({}, Object.assign({ daily: '90' }, MAY));
    await p.app.send(); await tick();
    assert.strictEqual(p.log.sets.length, 1);
    const [[bp, b], [sp, s], more] = p.log.sets[0];
    assert.strictEqual(more, undefined);
    assert.strictEqual(bp.split('/')[0], 'bookings'); assert.strictEqual(sp, 'agentSales/' + bp.split('/')[1]);
    same(b, { uid: 'agent1', carSlug: 'kia-rio', carName: 'Kia <b>Rio</b>', start: MAY.start, end: MAY.end, days: 3, dailyRateGel: 90, rentalGel: 270, depositGel: 100, paymentDueGel: 370,
      currency: 'GEL', status: 'pending', paymentStatus: 'required', created: 'SERVER_TIME', name: 'John Smith', phone: '+44 7700 900123', pickup: 'Hotel lobby',
      notes: 'აგენტი: ნინო ბერიძე — სასტუმრო ივერია\nbaby seat', source: 'site', priceSource: 'live' });
    same(s, { uid: 'agent1', agentName: 'ნინო ბერიძე', agentPlace: 'სასტუმრო ივერია', carSlug: 'kia-rio', carName: 'Kia <b>Rio</b>', start: MAY.start, end: MAY.end, days: 3,
      stdGel: 210, soldGel: 270, basePct: 10, markupPct: 50, created: 'SERVER_TIME' });
    /* ველების სახელები — ნამდვილი წესიდან */
    const rule = fs.readFileSync(__dirname + '/../firestore.rules', 'utf8').match(/match \/bookings\/\{id\}[\s\S]*?hasOnly\(\[(.*?)\]/)[1];
    Object.keys(b).forEach((k) => assert.ok(rule.includes("'" + k + "'"), k));
    /* ნომერი და სახელი აგენტისა არ არის */
    assert.ok(!JSON.stringify([b.name, b.phone]).includes('555000111') && b.name !== PROFILE.name);
    assert.strictEqual(p.app.state.view, 'sales');
    assert.ok(p.root.innerHTML.includes('John Smith') && p.root.innerHTML.includes('Kia &lt;b&gt;Rio&lt;/b&gt;'));
    assert.strictEqual(p.app.state.form.name, '');
  },
  async 'ერთი დღე, ჩაშენებული ფასი, შენიშვნის გარეშე'() {
    const p = await ready({ fleet: [] }, { slug: 'toyota-corolla', start: NEXT + '-07-05', end: NEXT + '-07-05', note: '', pickup: '' });
    await p.app.send(); await tick();
    const [[, b], [, s]] = p.log.sets[0];
    same([b.days, b.start, b.end, b.rentalGel, b.dailyRateGel, s.stdGel, s.soldGel, b.priceSource, b.notes, b.pickup], [1, NEXT + '-07-05', NEXT + '-07-05', 115, 115, 115, 115, 'built', 'აგენტი: ნინო ბერიძე — სასტუმრო ივერია', '']);
  },
  async 'სტანდარტულზე იაფი და არასრული ფორმა არ იგზავნება'() {
    const p = await ready({}, Object.assign({ daily: '69.99' }, MAY));
    await p.app.send(); assert.strictEqual(p.log.commits, 0); assert.strictEqual(p.app.state.errors.daily, 'pLow'); assert.ok(/70 ₾/.test(p.root.innerHTML));
    assert.strictEqual(p.app.state.msg.key, 'fixForm'); p.app.set('daily', '70'); assert.strictEqual(p.app.state.msg, null);   /* გასწორდა — შეტყობინება ქრება */
    for (const [k, v] of [['name', 'J'], ['phone', '12'], ['start', ymd(-1)], ['end', NEXT + '-05-09'], ['end', (NEXT + 2) + '-05-09'], ['pickup', 'x'.repeat(161)], ['note', 'x'.repeat(1501)]]) {
      const q = await ready({}, Object.assign({}, MAY, { [k]: v }));
      await q.app.send(); assert.strictEqual(q.log.commits, 0, k + ' ' + v); assert.ok(q.app.state.errors[k], k);
    }
  },
  async 'უფასო მანქანა არ იყიდება'() {
    const p = await ready({}, Object.assign({ slug: 'stale-car' }, MAY));
    await p.app.send(); assert.strictEqual(p.log.commits, 0);
  },
  async 'დაკავებული მანქანაც იგზავნება, გაფრთხილებით'() {
    const p = await ready({ avail: [rest('availability', 'kia-rio', { from: ymd(0), free: Array(20).fill(0), updatedAt: ago(HOUR) })] });
    assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.busyWarn));
    await p.app.send(); assert.strictEqual(p.log.commits, 1);
  },
  async 'ჩავარდნა ჩანს და ფორმა რჩება; იგივე ნომრით იგზავნება თავიდან'() {
    let n = 0;
    const o = { commit: () => (++n === 1 ? Promise.reject(Object.assign(new Error('x'), { code: 'unavailable' })) : Promise.resolve()) };
    const p = await ready(o); await p.app.send(); await tick();
    assert.strictEqual(p.app.state.view, 'form'); assert.strictEqual(p.app.state.msg.key, 'sendFailed');
    assert.ok(p.root.innerHTML.includes('value="John Smith"') && p.root.innerHTML.includes('baby seat'));
    await p.app.send(); await tick();
    assert.strictEqual(p.log.sets[0][0][0], p.log.sets[1][0][0]); assert.strictEqual(p.app.state.view, 'sales');
  },
  async '15 წამში უპასუხო: მეორე ჩანაწერი არ იქმნება, დაგვიანებული დასტური ითქმის'() {
    let done; const p = await ready({ commit: () => new Promise((r) => { done = r; }) });
    const sending = p.app.send(); await tick();
    assert.strictEqual(p.app.state.view, 'form'); assert.strictEqual(p.app.state.sending, true);
    p.app.send(); await tick(); assert.strictEqual(p.log.commits, 1);      /* ორმაგი დაჭერა */
    await p.fire(15000); await sending;
    assert.strictEqual(p.app.state.msg.key, 'sendLate'); assert.ok(p.root.innerHTML.includes('John Smith'));
    p.app.set('phone', '+44 7700 900999'); await p.app.send();
    assert.strictEqual(p.log.commits, 1); assert.strictEqual(p.app.state.msg.key, 'sendWaiting');
    p.app.set('phone', GUEST.phone); done(); await tick();
    assert.strictEqual(p.app.state.view, 'sales');
  },
  async 'უარყოფა: უკვე ჩაწერილი წარმატებაა, შეცვლილი პროცენტი ახლდება, გამორთული აგენტი გადის'() {
    const denied = () => Promise.reject(Object.assign(new Error('x'), { code: 'permission-denied' }));
    const a = await ready({ commit: (mine, store) => { mine.forEach(([p, d]) => { store[p] = d; }); return denied(); } });
    await a.app.send(); await tick(); assert.strictEqual(a.app.state.view, 'sales');
    const b = await ready({ commit: denied }); b.store['agents/agent1'] = Object.assign({}, PROFILE, { basePct: 7 });
    await b.app.send(); assert.strictEqual(b.app.state.msg.key, 'termsChanged'); assert.strictEqual(b.app.state.profile.basePct, 7); assert.strictEqual(b.app.state.view, 'form');
    const c = await ready({ commit: denied }); c.store['agents/agent1'] = Object.assign({}, PROFILE, { active: false });
    await c.app.send(); await tick(); assert.strictEqual(c.app.state.view, 'sales'); assert.ok(c.app.state.off);
    const d = await ready({ commit: denied }); await d.app.send(); assert.strictEqual(d.app.state.msg.key, 'sendDenied');
  },
  async 'შეცვლილი ფასი ჯერ ნაჩვენებია, მერე იგზავნება'() {
    const o = { fleet: FLEET(true) }, p = await ready(o, MAY);
    p.app.state.lists.at -= 31 * 60 * 1000;
    o.fleet = undefined; p.sb.fetch = async (u) => ({ ok: true, json: async () => ({ documents: /fleet\?/.test(u) ? [rest('fleet', 'kia-rio', manual({ name: 'Kia', p1: 80, dep: 100 }))] : [] }) });
    await p.app.send(); assert.strictEqual(p.log.commits, 0); assert.strictEqual(p.app.state.msg.key, 'priceChanged');
    await p.app.send(); await tick(); assert.strictEqual(p.log.sets[0][1][1].stdGel, 240);
  },
  async 'სიები ვიზიტზე ერთხელ იკითხება'() {
    const p = await ready(); p.app.go('sales'); p.app.go('cars'); p.app.open('kia-rio'); await tick();
    assert.strictEqual(p.log.fetched.length, 2);
    ['fleet', 'availability'].forEach((c) => assert.ok(p.log.fetched.some((u) => u.endsWith('/projects/p/databases/(default)/documents/' + c + '?pageSize=300')), c));
    const q = await ready({ fetchFails: true }, false);
    assert.ok(q.root.innerHTML.includes('Toyota Corolla') && q.root.innerHTML.includes(q.w.FH_AGENT.TEXT.ka.listFailed));
  },
  async 'სტუმარი და არააგენტი'() {
    const p = page(); await p.app.user(null); assert.strictEqual(p.app.state.view, 'login');
    await p.app.user({ uid: 'x', isAnonymous: true }); assert.strictEqual(p.app.state.view, 'login');
    assert.ok(/type="password"[^>]*autocomplete="current-password"/.test(p.root.innerHTML));
    for (const agent of [undefined]) {
      const q = page({ store: { 'agents/agent1': agent } }); await q.app.user(USER); await tick();
      assert.strictEqual(q.app.state.view, 'denied'); assert.ok(q.root.innerHTML.includes(q.w.FH_AGENT.TEXT.ka.denied));
      assert.ok(/data-act="out"/.test(q.root.innerHTML)); assert.strictEqual(q.log.fetched.length, 0); assert.ok(!q.root.innerHTML.includes('Kia'));
    }
    const r = page({ readFails: 'unavailable' }); await r.app.user(USER); assert.strictEqual(r.app.state.view, 'error');   /* ქსელი ≠ „აგენტი არ ხარ" */
  },
  async 'გასვლის მერე წინა აგენტის არაფერი რჩება'() {
    const p = await ready(); await p.app.user(null);
    assert.strictEqual(p.app.state.view, 'login'); assert.ok(!JSON.stringify(p.app.state).includes('John') && !p.root.innerHTML.includes('John') && p.app.state.sales === null);
  },
  async 'ჩემი ჯავშნები: 90 დღე, სტატუსი, საკომისიო, გადახდა'() {
    const sale = (id, days, extra) => ({ ['agentSales/' + id]: Object.assign({ uid: 'agent1', carName: 'Car ' + id, start: '2027-05-01', end: '2027-05-04', days: 3, stdGel: 300, soldGel: 360, basePct: 10, markupPct: 50, created: { seconds: (Date.now() - days * DAY) / 1000 } }, extra) });
    const p = await ready({ store: Object.assign({}, sale('new', 1), sale('ok', 2, { paidAt: { seconds: 1 } }), sale('due', 3), sale('no', 4), sale('lost', 5), sale('old', 91), sale('alien', 1, { uid: 'other' }),
      { 'bookings/new': { status: 'pending' }, 'bookings/ok': { status: 'completed' }, 'bookings/due': { status: 'confirmed' }, 'bookings/no': { status: 'cancelled' } }) }, false);
    ['new', 'ok', 'due', 'no'].forEach((id) => Object.assign(p.store['bookings/' + id], { rentalGel: 360, created: p.store['agentSales/' + id].created }));
    await p.app.go('sales'); await tick();
    same(p.log.query.where, [['uid', '==', 'agent1']]);        /* ერთი პირობა — ინდექსი არ სჭირდება */
    same(p.app.state.sales.map((s) => [s.id, s.status]), [['new', 'pending'], ['ok', 'completed'], ['due', 'confirmed'], ['no', 'cancelled'], ['lost', 'gone']]);
    const t = p.w.FH_AGENT.TEXT.ka, cards = p.root.innerHTML.split('<li class="ag-sale').slice(1);
    assert.strictEqual(cards.length, 5);
    assert.ok(cards[0].includes('ag-wait') && cards[0].includes('data-commission>60 ₾') && !cards[0].includes(t.paid) && !cards[0].includes(t.unpaid));
    assert.ok(!cards[1].includes('ag-wait') && cards[1].includes(t.paid));
    assert.ok(!cards[2].includes('ag-wait') && cards[2].includes(t.unpaid));
    assert.ok(cards[3].includes(t.st_cancelled) && !cards[3].includes('data-commission>60 ₾') && !cards[3].includes(t.unpaid));
    assert.ok(cards[4].includes(t.st_gone));
  },
  async 'ჩემი ჯავშნები: გაყიდვის მერე შეცვლილი ჯავშანი საკომისიოდ არ ჩანს და მიზეზი წერია'() {
    const at = { seconds: Math.floor(Date.now() / 1000) - 3600, nanoseconds: 7 };
    const sale = (id) => ({ ['agentSales/' + id]: { uid: 'agent1', carName: 'Car ' + id, start: '2027-05-01', end: '2027-05-04', days: 3, stdGel: 300, soldGel: 360, basePct: 10, markupPct: 50, created: at } });
    const p = await ready({ store: Object.assign({}, sale('a'), sale('b'), sale('c'), {
      'bookings/a': { status: 'confirmed', rentalGel: 360, created: { seconds: at.seconds + 9, nanoseconds: 7 } },   /* წაშლილი და თავიდან შექმნილი */
      'bookings/b': { status: 'confirmed', rentalGel: 200, created: at }, 'bookings/c': { status: 'confirmed', rentalGel: 360, created: at } }) }, false);
    await p.app.go('sales'); await tick();
    for (const l of ['ka', 'en', 'ru']) {
      p.app.lang(l); const t = p.w.FH_AGENT.TEXT[l], cards = p.root.innerHTML.split('<li class="ag-sale').slice(1);
      assert.ok(t.st_changed && t.changedNote, l);
      [0, 1].forEach((i) => assert.ok(cards[i].includes(t.st_changed) && cards[i].includes(t.changedNote) && cards[i].includes('data-commission>—') && !cards[i].includes(t.unpaid) && !cards[i].includes(t.st_confirmed), l + i));
      assert.ok(cards[2].includes('data-commission>60 ₾') && cards[2].includes(t.unpaid) && !cards[2].includes(t.changedNote), l);
    }
  },
  async 'ჩემი ჯავშნები: სერვერამდე ჯერ მიუსვლელი მოლოდინშია და არა „შეცვლილი"'() {
    const at = { seconds: Math.floor(Date.now() / 1000), nanoseconds: 1 }, s = { uid: 'agent1', carName: 'Car', start: '2027-05-01', end: '2027-05-04', days: 3, stdGel: 300, soldGel: 360, basePct: 10, markupPct: 50 };
    const p = await ready({ pendingIds: ['m', 'd'], store: {
      'agentSales/n': Object.assign({ created: null }, s), 'bookings/n': { status: 'pending', rentalGel: 360, created: null, name: 'G' },
      'agentSales/m': Object.assign({ created: null }, s), 'bookings/m': { status: 'pending', rentalGel: 360, created: at, name: 'G' },
      'agentSales/d': Object.assign({ created: null }, s),                                              /* ჯავშანი სერვერზე ჯერ არ არის: წესები უარს ამბობს */
      'agentSales/x': Object.assign({ created: at }, s), 'bookings/x': { status: 'pending', rentalGel: 360, created: { seconds: at.seconds, nanoseconds: 2 } } } }, false);
    await p.app.go('sales'); await tick();
    const t = p.w.FH_AGENT.TEXT.ka, by = {}; p.app.state.sales.forEach((r) => { by[r.id] = r; });
    same(['n', 'm', 'd', 'x'].map((id) => [id, by[id].status, by[id].verdict.reason]), [['n', 'pending', 'status'], ['m', 'pending', 'status'], ['d', 'pending', 'status'], ['x', 'pending', 'recreated']]);
    assert.strictEqual(p.root.innerHTML.split(t.changedNote).length, 2); assert.ok(p.root.innerHTML.includes(t.st_pending) && !p.root.innerHTML.includes(t.st_gone));
  },
  async 'გვერდს საკუთარი სახელიანი app აქვს; პანელები ნაგულისხმევზე რჩება'() {
    const root = { addEventListener() {}, querySelector: () => null, innerHTML: '' }, calls = [];
    const run = (files, id, extra) => { const w = Object.assign({ addEventListener() {} }, extra), doc = Object.assign(DOC(), { getElementById: (x) => (x === id ? root : null), createElement: () => ({}) }), sb = { window: w, document: doc, console, setTimeout, clearTimeout, setInterval() {}, CustomEvent: function () {} };
      vm.createContext(sb); files.forEach((f) => { vm.runInContext(src(f), sb); if (f === 'admin-common.js') w.FH_ADMIN.boot = (...a) => { calls.push([id, a.length, a[1]]); return new Promise(() => {}); }; }); return w; };
    const cfg = { apiKey: 'k', projectId: 'p' }, w = run(['booking.js', 'admin-common.js', 'agent-math.js', 'agent.js'], 'agent', { FH_AGENT_CFG: { firebase: cfg, cars: {}, season: SEASON }, localStorage: { getItem: () => null } });
    run(['admin-common.js', 'agent-math.js', 'admin-bookings.js'], 'booking-admin', { FH_ADMIN_CFG: cfg }); run(['admin-common.js', 'agent-math.js', 'admin-agents.js'], 'agents-admin', { FH_AGENTS_ADMIN: { firebase: cfg } }); run(['admin-common.js', 'admin-fleet.js'], 'fleet-admin', { FH_FLEET_ADMIN: { firebase: cfg, cars: [] } });
    same(calls, [['agent', 2, 'agent'], ['booking-admin', 1, null], ['agents-admin', 1, null], ['fleet-admin', 1, null]]);
    const made = [], M3 = [{ initializeApp: (...a) => { made.push(a.slice(1)); return { n: a[1] }; } }, { getAuth: (a) => a }, { getFirestore: (a) => a }];
    assert.strictEqual(w.FH_ADMIN.connect(M3, cfg, 'agent').auth.n, 'agent'); w.FH_ADMIN.connect(M3, cfg); same(made, [['agent'], []]);
  },
  async 'არა-აგენტს თავისი UID უჩანს და აკოპირებს; კოპირების გარეშეც გასაგებია'() {
    const p = page({ store: { 'agents/agent1': undefined } }); await p.app.user(USER); await tick();
    for (const l of ['ka', 'en', 'ru']) { p.app.lang(l); const t = p.w.FH_AGENT.TEXT[l]; assert.ok(t.uidHelp && p.root.innerHTML.includes(t.uidHelp) && /<code[^>]*>agent1<\/code>/.test(p.root.innerHTML) && p.root.innerHTML.includes('data-act="copy"'), l); }
    const got = []; p.w.navigator = { clipboard: { writeText: async (x) => { got.push(x); } } }; await p.app.copy(); same(got, ['agent1']); assert.strictEqual(p.app.state.msg.key, 'copied');
    p.w.navigator = { clipboard: { writeText: async () => { throw new Error('no'); } } }; await p.app.copy(); assert.strictEqual(p.app.state.msg.key, 'copyHand'); p.w.navigator = {}; await p.app.copy(); assert.strictEqual(p.app.state.msg.key, 'copyHand');
  },
  async 'გამორთული აგენტი: მხოლოდ „ჩემი ჯავშნები", არც ფლოტი, არც ფორმა'() {
    for (const active of [false, 'true', undefined]) {
      const at = { seconds: Math.floor(Date.now() / 1000), nanoseconds: 1 }, p = page({ store: { 'agents/agent1': Object.assign({}, PROFILE, { active }), 'bookings/b': { status: 'confirmed', rentalGel: 360, created: at, name: 'Guest G' },
        'agentSales/b': { uid: 'agent1', carName: 'C', start: '2027-05-01', end: '2027-05-04', days: 3, stdGel: 300, soldGel: 360, basePct: 10, markupPct: 50, created: at, paidAt: at } } });
      await p.app.user(USER); await tick(); const html = p.root.innerHTML, t = p.w.FH_AGENT.TEXT.ka;
      assert.ok(html.includes(t.offNote) && html.includes('Guest G') && html.includes(t.paid) && html.includes('data-act="out"')); assert.ok(!html.includes('data-view="cars"') && !html.includes('data-form')); same(p.log.fetched, []);
      await p.app.go('cars'); await p.app.open('kia-rio'); await p.app.wake(); await p.app.send(); assert.strictEqual(p.app.state.view, 'sales'); same([p.log.fetched, p.log.commits], [[], 0]);
    }
  },
  async 'სტუმრის ნომერი: + და ქვეყნის კოდი სავალდებულოა; 00 და ტირეები სწორდება'() {
    for (const [typed, want] of [['+44 7700 900123', '+44 7700 900123'], ['0044 7700-900123', '+447700900123'], ['(+972) 50-123-4567', '+972501234567'], ['٠٠٩٧٢ ٥٠١٢٣٤٥٦٧', '+972501234567'], ['+995 599 12 34 56', '+995 599 12 34 56']]) {
      const p = await ready({}, Object.assign({}, MAY, { phone: typed })); await p.app.send(); await tick(); assert.strictEqual(p.log.sets.length, 1, typed); assert.strictEqual(p.log.sets[0][0][1].phone, want);
    }
    for (const typed of ['599 12 34 56', '0501234567', '44 7700 900123', '+', '+12', '+0599123456', '+44 call me', '+1234567890123456', '00', '']) {
      const p = await ready({}, Object.assign({}, MAY, { phone: typed })); await p.app.send(); await tick(); same([p.log.sets.length, p.app.state.errors.phone], [0, 'ePhone'], typed);
    }
    const T = page().w.FH_AGENT.TEXT; ['ka', 'en', 'ru'].forEach((l) => assert.ok(T[l].ePhone.includes('+') && T[l].phoneHint.startsWith('+'), l));
  },
  async 'ძველი booking.js ქეშიდან: ითქმის „განაახლეთ", ფასი და ფორმა არ იხატება, არაფერი ვარდება'() {
    for (const oldBooking of [true, 'none']) {
      const p = page({ oldBooking }); await p.app.user(USER); await tick();
      for (const l of ['ka', 'en', 'ru']) { p.app.lang(l); const t = p.w.FH_AGENT.TEXT[l]; assert.ok(t.oldPage && p.root.innerHTML.includes(t.oldPage) && p.root.innerHTML.includes('data-act="hard"') && !p.root.innerHTML.includes('₾'), l); }
      p.app.set('start', ymd(3)); await p.app.open('kia-rio'); await p.app.send(); await p.app.wake(); await tick(); assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ru.oldPage) && !p.root.innerHTML.includes('data-form') && !p.root.innerHTML.includes('₾')); assert.strictEqual(p.log.commits, 0);
      await p.app.go('sales'); await tick(); assert.ok(!p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ru.oldPage));
    }
  },
  async 'შესვლის და პაროლის შეცდომები გვერდის ენაზე; პაროლი არსად რჩება'() {
    const p = page({ authFails: 'auth/invalid-credential' }); await p.app.user(null); p.app.lang('ru');
    await p.app.login('a@b.ge', 'S3cret-pw');
    assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ru.eCred) && p.root.innerHTML.includes('value="a@b.ge"'));
    const q = await ready({}, false); q.app.go('password');
    await q.app.changePassword('old-S3cret', 'new-S3cret', 'other'); assert.strictEqual(q.log.auth.length, 0); assert.strictEqual(q.app.state.msg.key, 'pwDiffer');
    await q.app.changePassword('old-S3cret', '123', '123'); assert.strictEqual(q.app.state.msg.key, 'eWeak');
    await q.app.changePassword('old-S3cret', 'new-S3cret', 'new-S3cret');
    same(q.log.auth, [['reauth', 'nino@hotel.ge|old-S3cret'], ['update', 'new-S3cret']]); assert.strictEqual(q.app.state.msg.key, 'pwDone');
    [p, q].forEach((x) => { assert.ok(!/S3cret/.test(x.root.innerHTML + JSON.stringify(x.app.state) + JSON.stringify(x.memory))); });
    const A = p.w.FH_AGENT;
    [['auth/too-many-requests', 'eMany'], ['auth/network-request-failed', 'eNet'], ['unavailable', 'eNet'], ['auth/user-disabled', 'eDisabled'], ['timeout', 'eTimeout'], ['auth/weak-password', 'eWeak'], ['whatever', 'eOther']].forEach(([c, k]) => assert.strictEqual(A.errKey({ code: c }), k, c));
  },
  async 'სამი ენა სრულია; არჩეული ენა ახსოვს'() {
    const memory = {}, p = await ready({ memory }, false), T = p.w.FH_AGENT.TEXT, keys = Object.keys(T.ka).sort();
    same(Object.keys(T), ['ka', 'en', 'ru']);
    const ALPHA = { ka: /[\u10D0-\u10FF]/, en: /[A-Za-z]/, ru: /[\u0400-\u04FF]/ }, OTHER = { ka: /[\u0400-\u04FF]/, en: /[\u10D0-\u10FF\u0400-\u04FF]/, ru: /[\u10D0-\u10FF]/ };
    ['ka', 'en', 'ru'].forEach((l) => {
      same(Object.keys(T[l]).sort(), keys, l);
      keys.forEach((k) => { assert.ok(T[l][k] && (k === 'phoneHint' || ALPHA[l].test(T[l][k])) && !OTHER[l].test(T[l][k]), l + '.' + k);
        same((T[l][k].match(/\{\w+\}/g) || []).sort(), (T.ka[k].match(/\{\w+\}/g) || []).sort(), l + '.' + k); });
    });
    /* ყველა გამოყენებული გასაღები არსებობს */
    [...src('agent.js').matchAll(/\bt\(\s*'(\w+)'\s*[,)]/g)].forEach((m) => assert.ok(keys.includes(m[1]), m[1]));
    /* ყველა ეკრანი ინგლისურად: ქართული მხოლოდ აგენტის მონაცემში და ენის ღილაკზეა */
    p.store['bookings/b'] = { status: 'pending' }; p.store['agentSales/b'] = { uid: 'agent1', carName: 'C', start: '2027-05-01', end: '2027-05-02', days: 1, stdGel: 1, soldGel: 1, basePct: 1, markupPct: 1 };
    for (const [l, bad] of [['en', OTHER.en], ['ru', OTHER.ru]]) {
      p.app.lang(l); p.app.set('start', ymd(3)); p.app.set('end', ymd(5)); p.app.open('kia-rio'); await p.app.send();
      for (const view of ['form', 'cars', 'sales', 'password', 'denied', 'error', 'login']) {
        p.app.state.view = view; p.app.render(); await tick();
        const text = p.root.innerHTML.replace(/<button[^>]*data-lang[^>]*>[^<]*<\/button>/g, '').split(PROFILE.name).join('').split(PROFILE.place).join('');
        assert.ok(!bad.test(text), l + ' ' + view + ': ' + (text.match(new RegExp('.{20}' + bad.source + '.{20}')) || [''])[0]);
        assert.ok(!/undefined|NaN|\{\w+\}/.test(text), l + ' ' + view);
      }
    }
    assert.strictEqual(memory['rentup.agent.lang'], 'ru');
    assert.strictEqual(page({ memory }).app.state.lang, 'ru'); assert.strictEqual(page().app.state.lang, 'ka');
  },
  async 'საკომისიო ფორმაში საერთო ფუნქციიდანაა'() {
    const p = await ready({ fleet: [] }, Object.assign({ slug: 'toyota-corolla', daily: '120' }, MAY));
    assert.ok(p.app.previewHtml().includes('<b data-commission>60 ₾</b>'), p.app.previewHtml());
  },
  async 'ძველი სია ფორმის გახსნისას ჯერ იკითხება'() {
    const o = { avail: [CAL(Array(20).fill(1))] }, p = await ready(o, false);
    p.app.set('start', ymd(5)); p.app.set('end', ymd(8)); p.app.state.lists.at -= 31 * 60000;
    o.avail = [CAL(Array(20).fill(0))];
    const opened = p.app.open('kia-rio');
    assert.ok(!p.root.innerHTML.includes('data-commission'), 'ძველი მონაცემი არ ჩანს, სანამ იკითხება');
    Object.entries(GUEST).forEach(([k, v]) => p.app.set(k, v));
    await p.app.send(); assert.strictEqual(p.log.commits, 0);
    await opened; assert.strictEqual(p.log.fetched.length, 4);
    assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.busyWarn) && p.root.innerHTML.includes('value="John Smith"'));
    await p.app.go('cars'); await p.app.open('kia-rio'); assert.strictEqual(p.log.fetched.length, 4);   /* ახალი სია თავიდან არ იკითხება */
  },
  async 'გაგზავნისას გაუარესებული კალენდარი ჯერ ნაჩვენებია'() {
    const t = (n) => [CAL(Array(20).fill(n))];
    for (const [was, now, stops] of [[t(1), t(0), 1], [t(1), [], 1], [[], t(0), 1], [t(0), t(1), 0], [t(0), [], 0], [[], t(1), 0], [t(1), t(1), 0]]) {
      const o = { avail: was }, p = await ready(o); p.app.state.lists.at -= 31 * 60000; o.avail = now;
      await p.app.send(); await tick();
      assert.strictEqual(p.log.commits, stops ? 0 : 1, JSON.stringify([was, now]));
      if (!stops) continue;
      assert.strictEqual(p.app.state.msg.key, 'availChanged'); assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka[now.length ? 'busyWarn' : 'askWarn']));
      await p.app.send(); await tick(); assert.strictEqual(p.log.commits, 1);   /* უკვე იცის — იგზავნება */
    }
  },
  async 'ხილული გვერდი სიას თავად აახლებს, 30 წუთში ერთხელ'() {
    const o = { avail: [CAL(Array(20).fill(1))] }, p = await ready(o); p.app.watch();
    assert.strictEqual(p.log.intervals.length, 1); const beat = async () => { p.log.intervals[0].fn(); await tick(); };
    vm.runInContext('var real = Date.now;', p.sb);
    const at = (min) => vm.runInContext('Date.now = function () { return real() + ' + min + ' * 60000; };', p.sb);
    at(29); await beat(); assert.strictEqual(p.log.fetched.length, 2);
    o.avail = [CAL(Array(20).fill(0))]; p.sb.document.hidden = true; at(31); await beat(); assert.strictEqual(p.log.fetched.length, 2);
    p.sb.document.hidden = false; await beat(); await beat(); assert.strictEqual(p.log.fetched.length, 4);
    assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.busyWarn)); assert.strictEqual(p.app.state.msg.key, 'availChanged');
    await p.app.go('cars'); p.sb.fetch = async (u) => { p.log.fetched.push(u); throw new Error('offline'); };
    at(62); await beat(); at(63); await beat(); assert.strictEqual(p.log.fetched.length, 6);    /* ჩავარდნაც ერთი ცდაა */
    assert.ok(p.root.innerHTML.includes('Kia') && p.root.innerHTML.includes('ag-pill busy'));
  },
  async 'გასვლა და დახურვა გაუგზავნელ მოთხოვნაზე ჯერ კითხულობს; დუბლი არ იქმნება'() {
    let done; const o = { commit: () => new Promise((r) => { done = r; }) }, p = await ready(o), T = p.w.FH_AGENT.TEXT;
    assert.strictEqual(p.app.pending(), false); p.app.lang('en');
    const sending = p.app.send(); await tick(); assert.strictEqual(p.app.pending(), true);
    await p.app.signOut(); same([p.log.asked, p.log.signOut], [[T.en.leaveAsk], 0]);
    await p.fire(15000); await sending; await p.app.signOut(); assert.strictEqual(p.log.signOut, 0); assert.strictEqual(p.app.state.view, 'form');
    o.insist = true; await p.app.signOut(); assert.strictEqual(p.log.signOut, 1);
    await p.app.user(null); assert.strictEqual(p.app.state.view, 'login'); assert.ok(p.root.innerHTML.includes(T.en.leftPending)); assert.ok(!p.root.innerHTML.includes('John'));
    await p.app.user({ uid: 'agent2', email: 'b@b.ge' }); assert.strictEqual(p.app.pending(), false);          /* სხვისი რიგი არ ჩანს */
    await p.app.user(null); await p.app.user(USER); await tick();
    assert.ok(p.root.innerHTML.includes(T.en.leftPending)); assert.strictEqual(p.app.pending(), true);
    p.app.set('start', ymd(5)); p.app.set('end', ymd(8)); p.app.open('kia-rio'); Object.entries(GUEST).forEach(([k, v]) => p.app.set(k, v));
    const again = p.app.send(); await tick(); assert.strictEqual(p.log.commits, 1);                            /* იგივე სტუმარი — იგივე ჩანაწერი */
    done(); await again; await tick(); assert.strictEqual(p.app.state.view, 'sales'); assert.strictEqual(p.app.pending(), false);
    const q = await ready(); await q.app.signOut(); same([q.log.asked, q.log.signOut], [[], 1]);
    await q.app.user(null); assert.ok(!q.root.innerHTML.includes(T.ka.leftPending));
  },
  async 'ჩავარდნილი თავიდან ცდა კარგ სიას არ შლის'() {
    const p = await ready({}, false), good = p.app.state.lists.fleet; p.sb.fetch = async () => { throw new Error('offline'); };
    const again = p.app.reload(); assert.ok(p.root.innerHTML.includes('Kia')); await again;
    assert.strictEqual(p.app.state.lists.fleet, good); assert.ok(p.root.innerHTML.includes('Kia') && p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.listFailed));
  },
  'კალენდარი მხოლოდ ზუსტი მისამართიდან, როგორც დიალოგში'() {
    const A = page().w.FH_AGENT, doc = { from: ymd(0), free: [0, 0, 0, 0], updatedAt: ago(HOUR) };
    assert.strictEqual(A.statusOf([rest('availability', 'Kia_Rio', doc)], 'kia-rio', ymd(0), ymd(2), { phoneLive: true }), 'ask');
    assert.ok(/grab\('availability'\)/.test(src('booking.js')));   /* დიალოგი: availability/{slug} */
  },
  async 'პაროლის შეცვლის ვადა: შეიძლება უკვე შეიცვალა'() {
    for (const step of ['reauth', 'update']) {
      const p = await ready({ authHangs: step }, false); p.app.go('password');
      const run = p.app.changePassword('old-pass', 'new-pass', 'new-pass'); await tick(); await p.fire(15000); await run;
      assert.strictEqual(p.app.state.msg.key, 'pwMaybe', step); assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.pwMaybe));
    }
  },
  async 'არასრული პროფილი: ფორმა დაკეტილია და მიზეზი წერია'() {
    for (const bad of [{ name: undefined }, { name: ' ' }, { place: undefined }, { place: '' }, { basePct: undefined }, { markupPct: '50' }, { basePct: NaN }, { basePct: 101 }]) {
      const p = await ready({ store: { 'agents/agent1': Object.assign({}, PROFILE, bad) } }), T = p.w.FH_AGENT.TEXT.ka;
      assert.ok(p.root.innerHTML.includes(T.profileBad) && p.root.innerHTML.includes('<fieldset disabled'), JSON.stringify(bad));
      await p.app.send(); assert.strictEqual(p.log.commits, 0);
      p.app.go('cars'); assert.ok(p.root.innerHTML.includes(T.profileBad) && !/undefined|NaN/.test(p.root.innerHTML));
    }
  },
  async 'პროფილი გაგზავნის წინ ახლიდან იკითხება'() {
    const edit = (p, o) => { p.store['agents/agent1'] = Object.assign({}, PROFILE, o); };
    /* სახელი და ადგილი შეიცვალა: აგენტს არაფერს ვეკითხებით, ახალი სიტყვასიტყვით იწერება */
    const a = await ready({}, MAY); a.log.reads.length = 0; edit(a, { name: ' ახალი სახელი ', place: 'სხვა  ადგილი ' });
    await a.app.send(); await tick();
    assert.strictEqual(a.log.reads.filter((r) => r === 'agents/agent1').length, 1);
    const [[, b], [, s]] = a.log.sets[0]; same([s.agentName, s.agentPlace], [' ახალი სახელი ', 'სხვა  ადგილი ']); assert.ok(b.notes.startsWith('აგენტი: ახალი სახელი — სხვა ადგილი'));
    /* პროცენტი შეიცვალა: ჯერ ახალი საკომისიო ჩანს, მეორე დაჭერა იგზავნება */
    for (const [o, sum] of [[{ basePct: 20 }, '72 ₾'], [{ markupPct: 0 }, '21 ₾']]) {
      const c = await ready({}, Object.assign({ daily: '90' }, MAY)); assert.ok(c.root.innerHTML.includes('data-commission>51 ₾')); edit(c, o);
      await c.app.send(); assert.strictEqual(c.log.commits, 0); assert.strictEqual(c.app.state.msg.key, 'termsChanged'); assert.ok(c.root.innerHTML.includes('data-commission>' + sum));
      await c.app.send(); await tick(); assert.strictEqual(c.log.commits, 1); same([c.log.sets[0][1][1].basePct, c.log.sets[0][1][1].markupPct], [o.basePct === undefined ? 10 : o.basePct, o.markupPct === undefined ? 50 : o.markupPct]);
    }
    const off = await ready({}, MAY); edit(off, { active: false }); await off.app.send();
    assert.strictEqual(off.log.commits, 0); assert.strictEqual(off.app.state.view, 'sales'); assert.ok(off.root.innerHTML.includes(off.w.FH_AGENT.TEXT.ka.offNote));
    const gap = await ready({}, MAY); edit(gap, { place: '' }); await gap.app.send();
    assert.strictEqual(gap.log.commits, 0); assert.ok(gap.root.innerHTML.includes(gap.w.FH_AGENT.TEXT.ka.profileBad) && gap.root.innerHTML.includes('John Smith'));
    /* პროფილი ვერ წაიკითხა: არაფერი იწერება, ფორმა რჩება */
    const o = {}, net = await ready(o, MAY); o.readFails = 'unavailable'; await net.app.send();
    assert.strictEqual(net.log.commits, 0); assert.strictEqual(net.app.state.msg.key, 'sendFailed'); assert.ok(net.root.innerHTML.includes('John Smith'));
  },
  async 'უარყოფა ჩაწერისას: მიზეზი პროფილია და ეს სამივე ენაზე ითქმის'() {
    for (const [l, word] of [['ka', /ოფის.*პროფილ/], ['en', /office.*profile/i], ['ru', /офис.*профиль/i]]) {
      const p = await ready({ commit: () => Promise.reject(Object.assign(new Error('x'), { code: 'permission-denied' })) }); p.app.lang(l);
      await p.app.send(); assert.strictEqual(p.log.commits, 1); assert.strictEqual(p.app.state.msg.key, 'sendDenied');
      assert.ok(word.test(p.w.FH_AGENT.TEXT[l].sendDenied) && p.root.innerHTML.includes(p.w.FH_AGENT.TEXT[l].sendDenied));
    }
    /* წაკითხვასა და ჩაწერას შორის შეიცვალა */
    const o = {}, q = await ready(o, MAY); o.commit = (_m, store) => { store['agents/agent1'] = Object.assign({}, PROFILE, { basePct: 3 }); return Promise.reject(Object.assign(new Error('x'), { code: 'permission-denied' })); };
    await q.app.send(); assert.strictEqual(q.app.state.msg.key, 'termsChanged'); assert.strictEqual(q.app.state.profile.basePct, 3);
  },
  async 'ჩავარდნილი განახლება: ძველ მონაცემზე ერთხელ ჩერდება, მერე იგზავნება'() {
    const FULL = [CAL(Array(20).fill(1))], good = (o) => async (u) => ({ ok: true, json: async () => ({ documents: /fleet\?/.test(u) ? FLEET(true) : o }) });
    const dead = async () => { throw new TypeError('offline'); };
    const old = (p) => { p.app.state.lists.at -= 12 * HOUR; };
    /* ორივე სია, და თითო-თითოდ: ნახევრად ახალი მონაცემიც ძველია */
    for (const net of [dead, async (u) => (/fleet\?/.test(u) ? dead() : good(FULL)(u)), async (u) => (/fleet\?/.test(u) ? good(FULL)(u) : dead())]) {
      const p = await ready({ avail: FULL }); old(p); p.sb.fetch = net;
      await p.app.send(); await tick();
      assert.strictEqual(p.log.commits, 0); assert.strictEqual(p.app.state.msg.key, 'staleLists'); assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.staleLists) && p.root.innerHTML.includes('John Smith'));
      await p.app.send(); await tick(); assert.strictEqual(p.log.commits, 1); assert.strictEqual(p.app.state.view, 'sales');
      /* შემდეგი სტუმარი ახალი ფორმაა: ისევ ითქმის, გახსნისთანავე — და მეორედ აღარ აჩერებს */
      await p.app.open('kia-rio'); assert.strictEqual(p.app.state.msg.key, 'staleLists'); assert.ok(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.staleLists));
      Object.entries(GUEST).forEach(([k, v]) => p.app.set(k, v)); p.app.set('name', 'Second Guest'); await p.app.send(); await tick(); assert.strictEqual(p.log.commits, 2);
    }
    /* ნანახი გაფრთხილება მუდმივი არ არის: იმავე ფორმაზე 30 წუთის მერე ისევ ითქმის */
    const q = await ready({ avail: FULL }); old(q); q.sb.fetch = dead; await q.app.send(); assert.strictEqual(q.app.state.msg.key, 'staleLists');
    vm.runInContext('var real = Date.now; Date.now = function () { return real() + 31 * 60000; };', q.sb); await q.app.send(); assert.strictEqual(q.log.commits, 0); assert.strictEqual(q.app.state.msg.key, 'staleLists');
    /* განახლება გამოვიდა: არაფერი ჩანს, არც გახსნისას, არც გაგზავნისას */
    const r = await ready({ avail: FULL }, false); old(r); r.app.set('start', ymd(5)); r.app.set('end', ymd(8)); await r.app.open('kia-rio'); assert.strictEqual(r.app.state.msg, null);
    Object.entries(GUEST).forEach(([k, v]) => r.app.set(k, v)); old(r); await r.app.send(); await tick(); assert.strictEqual(r.log.commits, 1);
    /* კავშირი აღდგა: ფონური განახლება შეტყობინებას თავად ხსნის */
    const w = await ready({ avail: FULL }, false); w.app.set('start', ymd(5)); w.app.set('end', ymd(8)); old(w); w.sb.fetch = dead; await w.app.open('kia-rio'); assert.strictEqual(w.app.state.msg.key, 'staleLists');
    w.sb.fetch = good(FULL); vm.runInContext('var real = Date.now; Date.now = function () { return real() + 31 * 60000; };', w.sb); await w.app.wake(); assert.strictEqual(w.app.state.msg, null); assert.ok(!w.root.innerHTML.includes(w.w.FH_AGENT.TEXT.ka.staleLists));
  },
  async 'წესების ზღვრებს გადაცილებული პროფილი არასრულია'() {
    for (const [o, ok] of [[{ name: 'ა'.repeat(121) }, 0], [{ place: 'ა'.repeat(161) }, 0], [{ name: 'ა' }, 0], [{ name: 'ა'.repeat(120), place: 'ბ'.repeat(160) }, 1], [{ name: 'აბ', place: 'ბ' }, 1]]) {
      const p = await ready({ store: { 'agents/agent1': Object.assign({}, PROFILE, o) } });
      assert.strictEqual(p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.profileBad), !ok, JSON.stringify(o).slice(0, 20));
      await p.app.send(); await tick(); assert.strictEqual(p.log.commits, ok);
    }
  },
  async 'არასრული პროფილი: თავიდან შემოწმება ფორმას ხსნის და შევსებულს ინახავს'() {
    const o = { store: { 'agents/agent1': Object.assign({}, PROFILE, { place: '' }) } }, p = await ready(o, { daily: '90' }), T = p.w.FH_AGENT.TEXT.ka;
    const html = p.root.innerHTML; assert.ok(/data-act="recheck"/.test(html) && html.indexOf('data-act="recheck"') < html.indexOf('<fieldset'));   /* დაკეტილი fieldset-ის გარეთაა */
    p.log.reads.length = 0; await p.app.recheck(); same(p.log.reads, ['agents/agent1']); assert.strictEqual(p.app.state.msg.key, 'stillBad'); assert.ok(p.root.innerHTML.includes('<fieldset disabled'));
    o.readFails = 'unavailable'; await p.app.recheck(); assert.strictEqual(p.app.state.msg.key, 'eNet'); assert.strictEqual(p.app.state.view, 'form'); o.readFails = '';
    p.store['agents/agent1'] = PROFILE; await p.app.recheck();
    assert.ok(!p.root.innerHTML.includes(T.profileBad) && !p.root.innerHTML.includes('<fieldset disabled') && !p.root.innerHTML.includes('data-act="recheck"'));
    ['John Smith', GUEST.phone, 'Hotel lobby', 'baby seat', 'value="90"', 'data-commission>51 ₾'].forEach((x) => assert.ok(p.root.innerHTML.includes(x), x)); assert.strictEqual(p.app.state.msg, null);
    await p.app.send(); await tick(); assert.strictEqual(p.log.commits, 1);
    const q = await ready({ store: { 'agents/agent1': Object.assign({}, PROFILE, { place: '' }) } }); q.store['agents/agent1'] = Object.assign({}, PROFILE, { active: false }); await q.app.recheck(); assert.strictEqual(q.app.state.view, 'sales'); assert.ok(q.app.state.off);
  },
  async 'buildBatch: სუფთა ფუნქცია, ორი დოკუმენტი ერთმანეთს და პროფილს ემთხვევა'() {
    const p = page(), build = p.w.FH_AGENT_API.buildBatch, prof = Object.assign({ uid: 'agent1' }, PROFILE, { name: ' ნინო  ბერიძე ', place: 'A\u00a0B ' });
    const quote = { slug: 'kia-rio', start: MAY.start, end: MAY.end, days: 3, rental: 210, deposit: 100 };
    const r = build(prof, { slug: 'kia-rio', name: 'K'.repeat(130), source: 'live' }, Object.assign({ daily: '90', lang: 'ru' }, GUEST), quote, 'ID1');
    assert.deepStrictEqual(Object.keys(r).sort(), ['booking', 'id', 'sale']); assert.strictEqual(r.id, 'ID1');
    const check = (b, s, profile) => {
      ['uid', 'carSlug', 'carName', 'start', 'end', 'days', 'created'].forEach((k) => assert.deepStrictEqual(s[k], b[k], k));
      assert.strictEqual(s.agentName, profile.name); assert.strictEqual(s.agentPlace, profile.place);
      assert.strictEqual(s.soldGel, b.rentalGel); assert.strictEqual(s.basePct, profile.basePct); assert.strictEqual(s.markupPct, profile.markupPct);
    };
    check(r.booking, r.sale, prof); assert.strictEqual(r.sale.created, p.w.FH_AGENT_API.SERVER_TIME); assert.ok(!('lang' in r.booking), 'აგენტის ენა სტუმარზე არაფერს ამბობს'); assert.strictEqual(r.sale.soldGel, 270);
    assert.throws(() => build(prof, { slug: 'k', name: 'K', source: 'live' }, Object.assign({ daily: '1', lang: 'ka' }, GUEST), quote, 'ID1'));
    const q = await ready({ store: { 'agents/agent1': prof } }, Object.assign({ daily: '90' }, MAY)); await q.app.send(); await tick();
    const [[, b], [, s]] = q.log.sets[0]; check(b, s, prof); assert.strictEqual(s.created, 'SERVER_TIME'); assert.strictEqual(b.created, 'SERVER_TIME');
  },
  async 'სხვა ქალაქში დატოვება: ემატება მხოლოდ იმას, რასაც სტუმარი იხდის — საკომისიო, სტანდარტული და ქირა უცვლელია'() {
    const fees = (f) => FLEET(true).concat(rest('fleet', '_fees', f)), by = (o) => Object.assign({ daily: '90' }, MAY, o), phone = { oneWayGel: 150.5, updatedAt: ago(HOUR) };
    const plain = await ready({ fleet: fees(phone) }, by()); assert.ok(!plain.root.innerHTML.includes('+150.50 ₾') && /data-city hidden/.test(plain.root.innerHTML));
    const com = (p) => p.root.innerHTML.match(/data-commission>([^<]+)/)[1], before = com(plain);
    await plain.app.send(); await tick(); const [[, b0], [, s0]] = plain.log.sets[0];
    ['oneWay', 'oneWayGel', 'dropoff'].forEach((k) => assert.ok(!(k in b0), k));
    const p = await ready({ fleet: fees(phone) }, by({ oneWay: '1', dropoff: ' ბათუმი ' })); p.app.render();
    assert.ok(p.root.innerHTML.includes('<span>სხვა ქალაქში დატოვება</span><b>+150.50 ₾</b>') && p.root.innerHTML.includes(p.w.FH_AGENT.TEXT.ka.wayApart) && /data-city>/.test(p.root.innerHTML));
    assert.strictEqual(com(p), before);
    await p.app.send(); await tick(); const [[, b], [, s]] = p.log.sets[0];
    same(b, JSON.parse(JSON.stringify(Object.assign({}, b0, { dropoff: 'ბათუმი', oneWay: true, oneWayGel: 150.5, paymentDueGel: b0.paymentDueGel + 150.5, notes: 'აგენტი: ნინო ბერიძე — სასტუმრო ივერია\nსხვა ქალაქში დატოვება: ბათუმი — +150.50 ₾\nbaby seat' }))));
    same(s, JSON.parse(JSON.stringify(s0)), 'გაყიდვის ჩანაწერი იგივეა');
    assert.deepStrictEqual(p.log.fetched, plain.log.fetched, 'საფასური იმავე ორი სიიდანაა — ახალი წაკითხვა არ არის'); assert.strictEqual(p.log.fetched.length, 2);
    /* უცნობი: არ არის, ძველია, ნული, ტექსტი */
    for (const f of [{}, { oneWayGel: 150, updatedAt: ago(73 * HOUR) }, { oneWayGel: 0, updatedAt: ago(HOUR) }, { oneWayGel: '150', updatedAt: ago(HOUR) }]) {
      const q = await ready({ fleet: fees(f) }, by({ oneWay: '1', dropoff: 'ბათუმი' })); q.app.render(); assert.ok(q.root.innerHTML.includes(q.w.FH_AGENT.TEXT.ka.wayAsk));
      await q.app.send(); await tick(); const d = q.log.sets[0][0][1]; assert.ok(d.oneWay === true && !('oneWayGel' in d)); assert.strictEqual(d.paymentDueGel, b0.paymentDueGel); assert.strictEqual(d.notes, 'აგენტი: ნინო ბერიძე — სასტუმრო ივერია\nსხვა ქალაქში დატოვება: ბათუმი — თანხა შესათანხმებელია\nbaby seat');
    }
  },
  async 'აგენტის ჯავშანი: ყველაზე გრძელი შენიშვნა 2000-ში ეტევა და ოფისის ხაზები არ იჭრება'() {
    const who = Object.assign({}, PROFILE, { name: 'ა'.repeat(120), place: 'ბ'.repeat(160) }), city = 'გ'.repeat(160), head = 'აგენტი: ' + who.name + ' — ' + who.place + '\nსხვა ქალაქში დატოვება: ' + city + ' — +99999.99 ₾\n';
    const p = await ready({ fleet: FLEET(true).concat(rest('fleet', '_fees', manual({ oneWayGel: 99999.99 }))), store: { 'agents/agent1': who } }, Object.assign({}, MAY, { oneWay: '1', dropoff: city, note: 'n'.repeat(1500) }));
    await p.app.send(); await tick(); const n = p.log.sets[0][0][1].notes; assert.strictEqual(n, head + 'n'.repeat(Math.min(1500, 2000 - head.length))); assert.ok(n.length <= 2000);
  },
  async 'გადახედვა: სტუმარი სულ იხდის = ქირა აგენტის ფასით + საფასური; დეპოზიტი ცალკეა'() {
    const fees = (f) => FLEET(true).concat(rest('fleet', '_fees', f)), at = { updatedAt: ago(HOUR) };
    for (const l of ['ka', 'en', 'ru']) for (const [f, way, total, key] of [[{ oneWayGel: 150.5, ...at }, {}, '270 ₾', 'total'], [{ oneWayGel: 150.5, ...at }, { oneWay: '1', dropoff: 'Batumi' }, '420.50 ₾', 'total'], [{}, { oneWay: '1', dropoff: 'Batumi' }, '270 ₾', 'totalAsk']]) {
      const p = await ready({ fleet: fees(f) }, Object.assign({ daily: '90' }, MAY, way)); p.app.lang(l); const T = p.w.FH_AGENT.TEXT[l], h = p.app.previewHtml();
      assert.ok(T[key] && T.depositPlus && h.includes('<span>' + T[key] + '</span><b data-total>' + total + '</b>'), l + total + h);
      assert.ok(h.includes('<span>' + T.depositPlus + '</span><b>100 ₾</b>') && h.indexOf('data-total') < h.indexOf(T.depositPlus) && h.indexOf(T.depositPlus) < h.indexOf('data-commission'));
      assert.ok(h.includes('data-commission>51 ₾'), h);      /* 210-ის 10% + 60-ის 50% */
    }
    const bad = await ready({ fleet: fees({}) }, Object.assign({ daily: '1' }, MAY)); assert.ok(bad.app.previewHtml().includes('data-total>—<'));
  },
  async 'სხვა ქალაქი: ქალაქი სავალდებულოა, თბილისზე დაბრუნება ყველაფერს შლის, შეცვლილი თანხა ჯერ ჩანს'() {
    for (const city of ['', 'ბ', ' \u200E ', 'x'.repeat(161)]) { const p = await ready({}, Object.assign({ oneWay: '1', dropoff: city }, MAY)); await p.app.send(); assert.strictEqual(p.log.commits, 0); assert.ok(p.app.state.errors.dropoff); p.app.set('oneWay', ''); assert.ok(!p.app.state.errors.dropoff); await p.app.send(); await tick(); assert.strictEqual(p.log.commits, 1); assert.ok(!('oneWay' in p.log.sets[0][0][1]) && !('dropoff' in p.log.sets[0][0][1])); }
    const fee = (n) => FLEET(true).concat(rest('fleet', '_fees', manual({ oneWayGel: n }))), o = { fleet: fee(100) }, p = await ready(o, Object.assign({ oneWay: '1', dropoff: 'ბათუმი' }, MAY));
    p.app.render(); p.app.state.lists.at -= 31 * 60 * 1000; o.fleet = fee(120);
    await p.app.send(); assert.strictEqual(p.log.commits, 0); assert.strictEqual(p.app.state.msg.key, 'priceChanged'); assert.ok(p.root.innerHTML.includes('+120 ₾'));
    await p.app.send(); await tick(); assert.strictEqual(p.log.sets[0][0][1].oneWayGel, 120);
  },
  '`_fees` აგენტის სიაში მანქანა არ არის; სამივე ენას ახალი სტრიქონები აქვს'() {
    const A = page().w.FH_AGENT, f = rest('fleet', '_fees', { oneWayGel: 150, p1: 9, name: 'Fees', updatedAt: ago(HOUR) });
    for (const on of [true, false]) same(A.fleetOf(BUILT, FLEET(on).concat(f)), JSON.parse(JSON.stringify(A.fleetOf(BUILT, FLEET(on)))));
    ['ka', 'en', 'ru'].forEach((l) => ['way', 'wayHome', 'wayAway', 'city', 'eCity', 'wayFee', 'wayAsk', 'wayApart'].forEach((k) => assert.ok(A.TEXT[l][k] && !/[13-9]\d|100/.test(A.TEXT[l][k]), l + k)));
  },
};
(async () => {
  let failed = 0;
  for (const name of Object.keys(tests)) {
    try { await tests[name](); console.log('  ✓ ' + name); } catch (e) { failed += 1; console.log('  ✗ ' + name + '\n    ' + String(e.stack).split('\n').slice(0, 9).join('\n    ')); }
  }
  console.log(failed ? `\n${failed} ჩავარდა` : `\nყველა ${Object.keys(tests).length} გავიდა`);
  process.exit(failed ? 1 : 0);
})();
