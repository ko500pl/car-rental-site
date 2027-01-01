/* /admin/agents.html (static/admin-agents.js) ბრაუზერისა და Firebase-ის გარეშე.
   ═══════════════════════════════════════════════════════════════════════
   აქ ორი რამ მოწმდება, რისი შეცდომაც ფულია ან დაკარგული ანგარიში:
     1. ანგარიში: რა ითვლება, რა არა და რატომ; ჯამები; CSV;
     2. აგენტის დამატება: პატრონი შესული რჩება, პაროლი არსად რჩება, ნახევრად
        დასრულებული საქმე გასაგებად ითქმის და მეორე ანგარიშს არ ქმნის. */
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const src = (f) => fs.readFileSync(__dirname + '/../static/' + f, 'utf8');
const plain = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b, m) => assert.deepStrictEqual(plain(a), b, m);
const tick = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
const at = (s, n) => ({ seconds: s, nanoseconds: n || 0 });

const FORM = { name: ' ნინო ბერიძე ', place: ' სასტუმრო ივერია ', phone: '+995 555 000 111', email: ' nino@hotel.ge ', base: '10', markup: '12,5', note: '', password: 'S3cret-pw', again: 'S3cret-pw' };
const NINO = { name: 'ნინო ბერიძე', place: 'სასტუმრო ივერია', phone: '+995 555 000 111', email: 'nino@hotel.ge', basePct: 10, markupPct: 12.5, note: '', active: true };

function page(o) {
  o = Object.assign({ store: {} }, o);
  const store = o.store, log = { apps: [], deleted: [], signUp: [], signOut: [], persist: [], reads: [], queries: [], tx: 0, asked: [], console: [] }, timers = new Map(); let tid = 0;
  const w = { FH_AGENTS_ADMIN: { firebase: { apiKey: 'k', projectId: 'p' }, tiers: { c: { p1: 50, p7: 50, p30: 50 } } } };
  const noisy = {}; ['log', 'info', 'warn', 'error', 'debug'].forEach((k) => { noisy[k] = (...a) => log.console.push(a); });
  const sb = { window: w, document: { getElementById: () => null }, console: noisy, setTimeout: (fn, ms) => { timers.set(++tid, { fn, ms }); return tid; }, clearTimeout: (id) => timers.delete(id) };
  w.confirm = (t) => { log.asked.push(t); return o.confirm !== false; };
  vm.createContext(sb);
  ['admin-common.js', 'agent-math.js', 'catalogue.js', 'admin-rates.js', 'admin-agents.js'].forEach((f) => vm.runInContext(src(f), sb));
  const fail = (code) => Object.assign(new Error('raw english message'), { code });
  const snap = (p) => ({ id: p.split('/')[1], exists: () => !!store[p], data: () => store[p] });
  const DEL = '__del', D = {
    doc: (_d, c, id) => ({ path: c + '/' + id }), collection: (_d, col) => ({ col, w: [] }), where: (...a) => a, documentId: () => '__id',
    query: (c, ...x) => ({ col: c.col, w: x }), serverTimestamp: () => at(777), deleteField: () => DEL,
    getDocsFromServer: async (q) => {
      if (o.readFails) throw fail(o.readFails);
      if (o.fleetFails && q.col === 'fleet') throw fail('unavailable');
      if (q.col === 'agents' && o.hold) await o.hold;
      log.queries.push([q.col, q.w]);
      const ok = (p) => q.w.every(([f, op, v]) => { const x = f === '__id' ? p.split('/')[1] : store[p][f]; return op === '>=' ? x >= v : op === '<' ? x < v : op === 'in' ? v.includes(x) : x === v; });
      const docs = Object.keys(store).filter((p) => p.startsWith(q.col + '/') && ok(p)).map(snap);
      return { docs, forEach: (f) => docs.forEach(f) };
    },
    runTransaction: async (_db, fn) => {
      log.tx += 1; if (o.txLost) { const e = o.txLost; delete o.txLost; o.after = e; } if (o.txHangs) return new Promise(() => {}); if (o.txFails) throw fail(o.txFails);
      const todo = [], tx = { get: async (r) => { log.reads.push(r.path); return snap(r.path); }, set: (r, d) => { todo.push(() => { store[r.path] = Object.assign({}, d); }); },
        update: (r, d) => { todo.push(() => { const n = Object.assign({}, store[r.path], d); Object.keys(n).forEach((k) => { if (n[k] === DEL) delete n[k]; }); store[r.path] = n; }); } };
      const r = await fn(tx); todo.forEach((f) => f()); if (o.after) { const e = o.after; delete o.after; throw fail(e); } return r;
    },
  };
  const OWNER = { owner: 'auth' }, A = {
    inMemoryPersistence: 'memory', setPersistence: async (a, p) => { log.persist.push([a, p]); }, getAuth: (app) => ({ of: app.name }),
    createUserWithEmailAndPassword: async (a, e, p) => { log.signUp.push([a, e, p]); if (o.signUpWait) await o.signUpWait; if (o.signUpFails) throw fail(o.signUpFails); return { user: { uid: 'NEWUID1234567890' } }; },
    signOut: async (a) => { log.signOut.push(a); if (o.cleanupFails) throw fail('x'); },
  };
  const App = { initializeApp: (cfg, name) => { log.apps.push([cfg, name]); return { name }; }, deleteApp: async (a) => { log.deleted.push(a.name); if (o.cleanupFails) throw fail('x'); } };
  const aside = { innerHTML: '' }, root = { innerHTML: '', querySelector: (q) => (q === '[data-out]' ? {} : null), querySelectorAll: () => [] };
  const app = w.FH_AGENTS_ADMIN_API.createApp(root, { A, D, App, auth: OWNER, db: {} }, aside);
  const all = () => root.innerHTML + JSON.stringify(app.state) + JSON.stringify(store) + JSON.stringify(log.console);
  return { o, aside, app, api: w.FH_AGENTS_ADMIN_API, store, log, root, OWNER, all, fire: async () => { [...timers].forEach(([id, t]) => { timers.delete(id); t.fn(); }); await tick(); } };
}
async function ready(o) { const p = page(o); await p.app.enter({ uid: 'owner1', email: 'owner@rentup.ge' }); await tick(); return p; }
async function adding(o, form) { const p = await ready(o); p.app.add(); await p.app.submit(Object.assign({}, FORM, form)); await tick(); return p; }

/* ── ანგარიშის მონაცემი ── */
const sale = (id, o) => Object.assign({ id, uid: 'a1', agentName: 'ძველი სახელი', agentPlace: 'ძველი ადგილი', carSlug: 'c', carName: 'Toyota Corolla', start: '2027-01-10', end: '2027-01-13', days: 3, stdGel: 300, soldGel: 360, basePct: 10, markupPct: 50, created: at(100, 5) }, o);
const book = (o) => Object.assign({ status: 'confirmed', rentalGel: 360, created: at(100, 5), name: 'Anna Müller' }, o);
const MIX = () => [
  [sale('s1'), book()], [sale('s2', { paidAt: at(200), paidNote: 'ნაღდი' }), book({ status: 'completed' })],
  [sale('s3'), book({ status: 'pending' })], [sale('s4'), book({ status: 'cancelled' })], [sale('s5'), null],
  [sale('s6'), book({ created: at(100, 6) })], [sale('s7'), book({ rentalGel: 200 })],
  [sale('s8', { uid: 'a2', agentName: 'გიორგი', agentPlace: 'ჰოსტელი', stdGel: 100, soldGel: 100 }), book({ rentalGel: 100 })],
  [sale('s9', { start: '2027-02-01' }), book()],
];
const mix = () => { const m = MIX(), b = {}; m.forEach(([s, x]) => { if (x) b[s.id] = x; }); return [m.map((x) => x[0]), b]; };
const stored = () => { const out = { 'agents/a1': Object.assign({}, NINO, { updatedAt: at(5) }) }; MIX().forEach(([s, b]) => { const d = Object.assign({}, s); delete d.id; out['agentSales/' + s.id] = d; if (b) out['bookings/' + s.id] = b; }); return out; };

const tests = {
  'ფორმა: პროცენტი რიცხვად, ტექსტი ერთხელ მოჭრილი'() {
    const { api } = page(), v = api.validateAgent(FORM, 'add');
    same(v.errors, {}); same(v.data, { name: NINO.name, place: NINO.place, phone: NINO.phone, email: NINO.email, basePct: 10, markupPct: 12.5, note: '' });
    assert.ok(!JSON.stringify(v).includes('S3cret'), 'პაროლი შედეგში არ უნდა იყოს');
    const pct = (b) => { const r = api.validateAgent(Object.assign({}, FORM, { base: b }), 'add'); return r.errors.base ? 'x' : r.data.basePct; };
    same(['0', '100', '7.25', '7,5', ' 10 '].map(pct), [0, 100, 7.25, 7.5, 10]);
    same(['', ' ', undefined, '-1', '100.01', '101', 'ათი', '1e1', '10%', '٣', 'NaN', 'Infinity'].map(pct), Array(12).fill('x'));
    assert.ok(api.validateAgent(Object.assign({}, FORM, { markup: '' }), 'add').errors.markup);
  },
  'ფორმა: სავალდებულო ველები, ზღვრები, პაროლი'() {
    const { api } = page(), bad = (o, mode) => Object.keys(api.validateAgent(Object.assign({}, FORM, o), mode || 'add').errors);
    same(bad({ name: ' ა ' }), ['name']); same(bad({ name: 'x'.repeat(121) }), ['name']); same(bad({ place: '  ' }), ['place']); same(bad({ place: 'x'.repeat(161) }), ['place']);
    same(bad({ phone: '1'.repeat(33) }), ['phone']); same(bad({ phone: '' }), []); same(bad({ note: 'x'.repeat(501) }), ['note']);
    ['', 'x', 'a@b', 'a b@c.ge', 'x'.repeat(160) + '@b.ge'].forEach((e) => same(bad({ email: e }), ['email'], e));
    same(bad({ password: 'short12', again: 'short12' }), ['password']); same(bad({ again: 'S3cret-px' }), ['again']); same(bad({ password: '', again: '' }), ['password']);
    same(bad({ password: '', again: '', email: '' }, 'edit'), []);                 /* ელფოსტა არ იცვლება */
    same(bad({ password: '', again: '', uid: '' }, 'attach'), ['uid']); same(bad({ uid: 'agents/abc/defghijk' }, 'attach'), ['uid']); same(bad({ uid: ' AbCdEf1234567890 ' }, 'attach'), []);
  },
  'ანგარიში: რა ითვლება და რა არა; უარის მიზეზი წერია, რიგი არ იკარგება'() {
    const { api } = page(), [s, b] = mix(), rows = api.monthRows(s, b, '2027-01', { a1: NINO });
    same(rows.filter((r) => r.uid === 'a1').map((r) => [r.id, r.counts, r.reason, r.commission]).sort(),
      [['s1', true, '', 60], ['s2', true, '', 60], ['s3', false, 'status', 0], ['s4', false, 'status', 0], ['s5', false, 'missing', 0], ['s6', false, 'recreated', 0], ['s7', false, 'amount', 0]]);
    const by = (id) => rows.find((r) => r.id === id);
    ['s6', 's7'].forEach((id) => assert.ok(by(id).why.includes('შეიცვალა') && by(id).why.includes('შეამოწმეთ'), by(id).why));
    assert.ok(by('s7').why.includes('200 ₾') && by('s7').why.includes('360 ₾')); assert.ok(!by('s6').why.includes('360 ₾'), 'ერთნაირ თანხაზე თანხები არ იწერება'); assert.ok(by('s5').why.includes('წაშლილია')); assert.ok(by('s3').why && by('s4').why); assert.strictEqual(by('s1').why, '');
    same([by('s1').name, by('s1').place, by('s8').name, by('s8').gone], ['ნინო ბერიძე', 'სასტუმრო ივერია', 'გიორგი', true]);     /* პროფილიდან; წაშლილზე — გაყიდვიდან */
    same([by('s2').paid, by('s1').paid, by('s1').guest, by('s5').guest], [true, false, 'Anna Müller', '']);
    /* პანელის მოთხოვნის ფარგალი და ფილტრი ერთია: უცნაური თარიღიც ჩანს */
    same(api.monthRange('2027-12'), ['2027-12-01', '2028-01-01']);
    same(api.monthRows([sale('odd', { start: '2027-13-05' })], {}, '2027-12').map((r) => r.id), ['odd']);
  },
  'ჯამი მხოლოდ იმისა, რაც ითვლება; გადახდილი და გადასახდელი ცალ-ცალკე'() {
    const { api } = page(), [s, b] = mix(), rows = api.monthRows(s, b, '2027-01', {}), t = api.totals(rows.filter((r) => r.uid === 'a1'));
    same(t, { sales: 7, count: 2, std: 600, sold: 720, commission: 120, paid: 60, unpaid: 60, paidVoid: 0 });
    same(api.totals([]), { sales: 0, count: 0, std: 0, sold: 0, commission: 0, paid: 0, unpaid: 0, paidVoid: 0 });
    /* პატრონის მაგალითი */
    same(api.totals(api.monthRows([sale('x')], { x: book() }, '2027-01')), { sales: 1, count: 1, std: 300, sold: 360, commission: 60, paid: 0, unpaid: 60, paidVoid: 0 });
    /* გადახდილი, მერე გაუქმებული: ჯამში არა, მაგრამ ცალკე ჩანს */
    const v = api.totals(api.monthRows([sale('x', { paidAt: at(1) })], { x: book({ status: 'cancelled' }) }, '2027-01')); same([v.commission, v.paid, v.paidVoid], [0, 0, 60]);
    const g = api.groups(rows); same(g.map((x) => [x.uid, x.rows.length]).sort(), [['a1', 7], ['a2', 1]]);       /* ერთი სახელი, ორი uid — ორი აგენტი */
  },
  'Excel: ფურცლები, რიცხვები რიცხვად, ჯამი აგენტებით'() {
    const { api } = page(), rows = api.monthRows(...mix(), '2027-01', { a1: NINO }), [list, sum] = api.workbook(rows);
    const head = list.rows[0], row = (id) => list.rows.find((r) => r[head.length - 1] === id), at2 = (r, n) => r[head.indexOf(n)];
    assert.ok(head.every((h) => /[\u10D0-\u10FF]/.test(h))); assert.strictEqual(list.rows.length, 9);
    same([at2(row('s1'), 'საკომისიო ₾'), at2(row('s4'), 'საკომისიო ₾'), at2(row('s1'), 'დაწყება'), at2(row('s1'), '% სტანდარტულზე'), at2(row('s4'), 'ითვლება')], [60, 0, '2027-01-10', 10, 'არა']);
    same(sum.rows.slice(1), [['გიორგი', 'ჰოსტელი', 1, 1, 100, 100, 10, 0, 10, 0], ['ნინო ბერიძე', 'სასტუმრო ივერია', 7, 2, 600, 720, 120, 60, 60, 0], ['სულ', '', 8, 3, 700, 820, 130, 60, 70, 0]]);
    assert.ok(api.csv === undefined);
  },
  async 'დამატება: ანგარიში მეორე app-ით იქმნება, მთავარი auth ხელუხლებელია, პაროლი არსად რჩება'() {
    const p = await adding();
    same(p.log.apps, [[{ apiKey: 'k', projectId: 'p' }, 'agent-maker']]);
    same(p.log.signUp, [[{ of: 'agent-maker' }, 'nino@hotel.ge', 'S3cret-pw']]); same(p.log.signOut, [{ of: 'agent-maker' }]); same(p.log.deleted, ['agent-maker']); same(p.log.persist, [[{ of: 'agent-maker' }, 'memory']]);
    const d = p.store['agents/NEWUID1234567890'];
    same(d, Object.assign({}, NINO, { createdAt: at(777), updatedAt: at(777), updatedBy: 'panel' }));
    assert.strictEqual(typeof d.basePct, 'number'); assert.strictEqual(d.active, true);
    assert.ok(!p.all().includes('S3cret'), 'პაროლი დარჩა'); assert.ok(p.root.innerHTML.includes('ნინო ბერიძე') && p.app.state.form === null && !p.app.state.msg.error);
  },
  async 'შეცდომიანი ფორმა არსად იგზავნება; პროცენტები ცარიელი იწყება'() {
    const p = await ready(); p.app.add();
    same([p.app.state.form.f.base, p.app.state.form.f.markup], ['', '']);
    const pw = p.root.innerHTML.match(/<input[^>]*type="password"[^>]*>/g); assert.strictEqual(pw.length, 2); pw.forEach((i) => assert.ok(i.includes('autocomplete="new-password"') && !/value=/.test(i), i));
    await p.app.submit(Object.assign({}, FORM, { base: '', again: 'x' })); same(Object.keys(p.app.state.form.errors), ['base', 'again']); same([p.log.apps.length, p.log.tx], [0, 0]); assert.ok(!p.all().includes('S3cret'));
  },
  async 'ანგარიში ვერ შეიქმნა: მიზეზი ქართულად, პროფილი არ იწერება, მეორე app იშლება'() {
    for (const [code, re] of [['auth/email-already-in-use', /უკვე აქვს/], ['auth/weak-password', /პაროლი/], ['auth/invalid-email', /ელფოსტ/], ['auth/network-request-failed', /ქსელი|ინტერნეტ/], ['auth/operation-not-allowed', /Firebase/], ['auth/strange', /auth\/strange/]]) {
      const p = await adding({ signUpFails: code });
      assert.ok(re.test(p.app.state.msg.text) && p.app.state.msg.error, code + ': ' + p.app.state.msg.text); assert.ok(!/raw english/.test(p.root.innerHTML));
      same([p.log.tx, p.log.deleted, p.app.state.half], [0, ['agent-maker'], null], code); assert.strictEqual(p.app.state.form.f.name, ' ნინო ბერიძე ', 'აკრეფილი რჩება'); assert.ok(!p.all().includes('S3cret'));
      assert.strictEqual(p.root.innerHTML.includes('data-act="attach"'), true);
    }
  },
  async 'ანგარიში შეიქმნა, პროფილი არა: ზუსტად ეს ითქმის, UID ჩანს, გამეორება მეორე ანგარიშს არ ქმნის'() {
    const p = await adding({ txFails: 'unavailable' });
    assert.strictEqual(p.app.state.half.uid, 'NEWUID1234567890');
    assert.ok(/შესვლის ანგარიში შეიქმნა/.test(p.root.innerHTML) && /პროფილი/.test(p.root.innerHTML) && p.root.innerHTML.includes('NEWUID1234567890') && p.root.innerHTML.includes('data-act="retry"')); assert.ok(!p.all().includes('S3cret'));
    assert.ok(!p.root.innerHTML.includes('<form'), 'ფორმა ახლიდან ვერ გაიგზავნება'); assert.strictEqual(p.app.pending(), true);
    await p.app.submit(FORM); assert.strictEqual(p.log.signUp.length, 1);
    await p.app.retry(); await tick(); assert.ok(p.app.state.half);
    delete p.o.txFails; await p.app.retry(); await tick();
    assert.strictEqual(p.log.signUp.length, 1); assert.strictEqual(p.app.state.half, null); assert.strictEqual(p.store['agents/NEWUID1234567890'].name, 'ნინო ბერიძე'); assert.strictEqual(p.app.pending(), false);
  },
  async 'პროფილის პასუხი დაიკარგა: გამეორება უკვე ჩაწერილს წარმატებად თვლის'() {
    const p = await ready({ txHangs: true }); p.app.add(); p.app.submit(FORM); await tick(); await p.fire(); assert.ok(p.app.state.half);
    p.store['agents/NEWUID1234567890'] = Object.assign({}, NINO, { createdAt: at(1) }); p.o.txHangs = false;
    await p.app.retry(); await tick(); assert.strictEqual(p.app.state.half, null); same(p.store['agents/NEWUID1234567890'].createdAt, at(1));
  },
  async 'დასუფთავების შეცდომა შექმნილ ანგარიშს არ მალავს'() { const p = await adding({ cleanupFails: true }); assert.ok(p.store['agents/NEWUID1234567890'] && !p.app.state.msg.error); },
  async 'არსებულ ანგარიშზე პროფილის მიბმა UID-ით: ანგარიში არ იქმნება, უცხო პროფილი არ იცვლება'() {
    const p = await adding({ signUpFails: 'auth/email-already-in-use', store: { 'agents/BUSYUID1234567890': Object.assign({}, NINO, { name: 'სხვა', updatedAt: at(1) }) } });
    p.app.attach(); assert.strictEqual(p.app.state.form.mode, 'attach'); assert.strictEqual(p.app.state.form.f.place, FORM.place); assert.ok(!p.root.innerHTML.includes('type="password"') && p.root.innerHTML.includes('name="uid"'));
    await p.app.submit(Object.assign({}, FORM, { uid: 'BUSYUID1234567890' })); assert.ok(p.app.state.msg.error && p.store['agents/BUSYUID1234567890'].name === 'სხვა');
    await p.app.submit(Object.assign({}, FORM, { uid: 'owner1' })); assert.ok(p.app.state.form.errors.uid, 'მოკლე ან საკუთარი UID');
    await p.app.submit(Object.assign({}, FORM, { uid: 'ATTACHUID1234567890' })); await tick();
    assert.strictEqual(p.log.signUp.length, 1); assert.strictEqual(p.store['agents/ATTACHUID1234567890'].basePct, 10); assert.strictEqual(p.app.state.form, null);
  },
  async 'შესწორება: ელფოსტა არ იცვლება, ძველ გაყიდვებზე გაფრთხილება, სხვის ცვლილებას არ აწერს'() {
    const p = await ready({ store: { 'agents/a1': Object.assign({}, NINO, { active: false, updatedAt: at(5), createdAt: at(1) }) } });
    p.app.edit('a1'); assert.ok(p.root.innerHTML.includes('უკვე ჩაწერილ გაყიდვებს') && /value="nino@hotel.ge"[^>]*disabled|disabled[^>]*value="nino@hotel.ge"/.test(p.root.innerHTML) && !p.root.innerHTML.includes('type="password"'));
    await p.app.submit(Object.assign({}, FORM, { base: '8', markup: '40.5', email: 'evil@x.ge', note: ' ა ' })); await tick();
    same(p.store['agents/a1'], Object.assign({}, NINO, { active: false, basePct: 8, markupPct: 40.5, note: 'ა', createdAt: at(1), updatedAt: at(777), updatedBy: 'panel' }));
    p.app.edit('a1'); p.store['agents/a1'] = Object.assign({}, p.store['agents/a1'], { basePct: 99, updatedAt: at(888) });
    await p.app.submit(FORM); await tick(); assert.strictEqual(p.store['agents/a1'].basePct, 99); assert.ok(p.app.state.msg.error);
  },
  async 'გამორთვა და ჩართვა: active ყოველთვის boolean, თანხმობის კითხვით'() {
    const p = await ready({ store: { 'agents/a1': Object.assign({}, NINO) } });
    p.o.confirm = false; await p.app.toggle('a1'); assert.strictEqual(p.store['agents/a1'].active, true);
    p.o.confirm = true; await p.app.toggle('a1'); await tick(); assert.strictEqual(p.store['agents/a1'].active, false); await p.app.toggle('a1'); await tick(); assert.strictEqual(p.store['agents/a1'].active, true); assert.strictEqual(p.store['agents/a1'].updatedBy, 'panel');
  },
  async 'სია: ნაკლული პროფილი ინიშნება, უცხო ტექსტი ტექსტად რჩება'() {
    const p = await ready({ store: { 'agents/a1': Object.assign({}, NINO, { basePct: '10', name: '<img src=x>' }) } });
    assert.ok(p.root.innerHTML.includes('&lt;img') && !p.root.innerHTML.includes('<img') && p.root.innerHTML.includes('არასრული'));
    p.app.edit('a1'); assert.strictEqual(p.app.state.form.f.base, '', 'ტექსტად შენახული პროცენტი თავიდან იწერება');
  },
  async 'თვის ანგარიში: მხოლოდ start-ის ფარგალი, ჯავშნები id-ით 30-30-ად, თითო ერთხელ'() {
    const store = { 'agents/a1': NINO }; for (let i = 0; i < 65; i++) { const s = sale('k' + i); delete s.id; store['agentSales/k' + i] = s; store['bookings/k' + i] = book(); }
    const p = await ready({ store }); p.log.queries.length = 0; await p.app.month('2027-01'); await p.app.go('report'); await tick();
    const sales = p.log.queries.filter((q) => q[0] === 'agentSales'), b = p.log.queries.filter((q) => q[0] === 'bookings');
    same(sales[0][1], [['start', '>=', '2027-01-01'], ['start', '<', '2027-02-01']]); assert.strictEqual(sales.length, 2, 'მეორე — სხვა თვეების შემოწმება');
    b.splice(3); same(b.map((q) => q[1][0][2].length), [30, 30, 5]); assert.strictEqual(new Set([].concat(...b.map((q) => q[1][0][2]))).size, 65);
    assert.ok(p.root.innerHTML.includes('3 900 ₾'));
  },
  async 'ანგარიშის გვერდი: ჯამები, მიზეზები, გაუქმებულზე გადახდის ღილაკი არ არის'() {
    const p = await ready({ store: stored() }); await p.app.month('2027-01'); await p.app.go('report'); await tick();
    const row = (id) => p.root.innerHTML.split('<article').find((x) => x.includes('data-sale="' + id + '"'));
    assert.ok(row('s1').includes('data-act="pay"') && row('s2').includes('data-act="unpay"') && row('s2').includes('ნაღდი'));
    ['s3', 's4', 's5', 's6', 's7'].forEach((id) => assert.ok(row(id).includes('class="aa-sale off') && !row(id).includes('data-act="pay"'), id)); assert.ok(row('s6').includes('შეიცვალა') && row('s6').includes('>შეცვლილი<')); assert.ok(!row('s9'));
    assert.ok(p.root.innerHTML.includes('Anna Müller') && p.root.innerHTML.includes('პროფილი წაშლილია'));
  },
  async 'გადახდის მონიშვნა და მოხსნა; ჩაწერის წამს თავიდან მოწმდება'() {
    const p = await ready({ store: stored() }); await p.app.month('2027-01'); await p.app.go('report'); await tick();
    p.app.note('s1', ' ბარათით '); await p.app.pay('s1'); await tick();
    same([p.store['agentSales/s1'].paidAt, p.store['agentSales/s1'].paidBy, p.store['agentSales/s1'].paidNote], [at(777), 'panel', 'ბარათით']);
    assert.ok(p.app.state.rows.find((r) => r.id === 's1').paid);
    await p.app.unpay('s1'); await tick(); same(['paidAt', 'paidBy', 'paidNote'].filter((k) => k in p.store['agentSales/s1']), []);
    p.store['bookings/s1'] = book({ status: 'cancelled' }); await p.app.pay('s1'); await tick(); assert.ok(!('paidAt' in p.store['agentSales/s1']) && p.app.state.msg.error); assert.strictEqual(p.app.state.rows.find((r) => r.id === 's1').counts, false);
    p.app.note('s8', 'x'.repeat(400)); await p.app.pay('s8'); assert.ok(p.store['agentSales/s8'].paidNote.length <= 300);
    await p.app.pay('s8'); same(p.store['agentSales/s8'].paidAt, at(777));
  },
  async 'ღია ფორმას დაგვიანებული პასუხი არ ხატავს თავიდან (პაროლი და კურსორი რჩება)'() {
    let go; const o = { hold: new Promise((r) => { go = r; }), store: { 'agents/a1': NINO } }, p = page(o), job = p.app.enter({ uid: 'owner1', email: 'o@x.ge' });
    await p.app.month('2027-01'); await p.app.go('report'); await p.app.go('agents'); p.app.add(); p.root.innerHTML = 'TYPED'; go(); await job; await tick();
    assert.strictEqual(p.root.innerHTML, 'TYPED'); assert.strictEqual(p.app.state.agents.length, 1);
    await p.app.go('agents'); assert.strictEqual(p.root.innerHTML, 'TYPED'); p.app.cancel(); assert.ok(p.root.innerHTML.includes('ნინო ბერიძე'));
  },
  async 'შესწორება შეინახა, პასუხი დაიკარგა: მეორე დაჭერა წარმატებაა და არა „სხვაგან შეიცვალა"'() {
    const p = await ready({ store: { 'agents/a1': Object.assign({}, NINO, { updatedAt: at(5) }) } });
    p.app.edit('a1'); p.o.txLost = 'unavailable'; await p.app.submit(Object.assign({}, FORM, { base: '8' })); assert.ok(p.app.state.msg.error && p.store['agents/a1'].basePct === 8);
    await p.app.submit(Object.assign({}, FORM, { base: '8' })); await tick(); assert.ok(!p.app.state.msg.error && p.app.state.form === null, JSON.stringify(p.app.state.msg));
    /* ამასობაში ფორმაც შეცვალა: ჩვენივე წინა ჩანაწერი „სხვისი" არ არის */
    p.app.edit('a1'); p.app.state.form.seen = 'old'; p.app.state.form.sent = { name: NINO.name, place: NINO.place, phone: NINO.phone, basePct: 8, markupPct: 12.5, note: '' };
    await p.app.submit(Object.assign({}, FORM, { base: '9' })); await tick(); assert.strictEqual(p.store['agents/a1'].basePct, 9);
  },
  async 'სხვა ფანჯარაში გასვლა ნახევრად დასრულებულ საქმეზე: UID შესვლის ეკრანზე რჩება'() {
    const p = await adding({ txFails: 'unavailable' }); p.app.leave(); p.root.innerHTML = 'LOGIN';
    assert.ok(p.aside.innerHTML.includes('NEWUID1234567890') && p.aside.innerHTML.includes('data-act="dismiss"') && p.app.pending());
    delete p.o.txFails; await p.app.enter({ uid: 'owner1', email: 'o@x.ge' }); assert.strictEqual(p.aside.innerHTML, ''); assert.ok(p.root.innerHTML.includes('NEWUID1234567890') && p.root.innerHTML.includes('data-act="retry"'));
    await p.app.retry(); await tick(); assert.ok(p.store['agents/NEWUID1234567890'] && !p.app.state.half && p.log.signUp.length === 1);
    /* გასვლა მაშინ, როცა ანგარიში ჯერ იქმნებოდა */
    let go; const q = await ready({ signUpWait: new Promise((r) => { go = r; }) }); q.app.add(); const job = q.app.submit(FORM); await tick(); q.app.leave(); q.root.innerHTML = 'LOGIN'; go(); await job; await tick();
    assert.strictEqual(q.root.innerHTML, 'LOGIN'); assert.ok(q.aside.innerHTML.includes('NEWUID1234567890')); assert.ok(!q.all().includes('S3cret') && !q.aside.innerHTML.includes('S3cret')); q.app.dismiss(); assert.strictEqual(q.aside.innerHTML, ''); assert.strictEqual(q.app.pending(), false);
  },
  'სხვა თვეების გადაუხდელი: მხოლოდ ის, რაც ითვლება და თანხა აქვს'() {
    const { api } = page(), all = [sale('a', { start: '2026-12-31' }), sale('b', { start: '2026-12-05' }), sale('c', { start: '2026-11-05' }), sale('now', { start: '2027-01-05' }), sale('paid', { start: '2026-12-01', paidAt: at(1) }), sale('pend', { start: '2026-12-01' }), sale('odd', { start: '2026-13-09' }), sale('zero', { start: '2026-12-01', basePct: 0, soldGel: 300 })], by = {};
    all.forEach((s) => { by[s.id] = book({ rentalGel: s.soldGel }); }); by.pend = book({ status: 'pending' });
    same(api.unpaidElsewhere(all, by, '2027-01'), { count: 4, sum: 240, months: ['2026-11', '2026-12'] }); same(api.unpaidElsewhere(all, by, '2026-12').months, ['2026-11', '2027-01']);
  },
  async 'გვიან დადასტურებული წინა თვის გაყიდვა ჩანს; ბმული თვეს ცვლის; გადახდილი ქრება'() {
    const now = new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 7), { api } = page(), prev = api.nextMonth(now, -1), six = api.nextMonth(now, -6), old = api.nextMonth(now, -7);
    const store = { 'agents/a1': NINO }, add = (id, m, o, b) => { const s = sale(id, Object.assign({ start: m + '-28' }, o)); delete s.id; store['agentSales/' + id] = s; store['bookings/' + id] = book(b); };
    add('late', prev); add('six', six); add('old', old); add('paid', prev, { paidAt: at(3) }); add('cur', now);
    const p = await ready({ store }); await p.app.go('report'); await tick();
    assert.ok(/სხვა თვეებში გადაუხდელი საკომისიოა: 2 გაყიდვა, 120 ₾/.test(p.root.innerHTML)); [prev, six].forEach((m) => assert.ok(p.root.innerHTML.includes('data-to="' + m + '"'), m)); assert.ok(!p.root.innerHTML.includes('data-to="' + old + '"'));
    const q = p.log.queries.filter((x) => x[0] === 'agentSales'); same(q[1][1], [['start', '>=', six + '-01'], ['start', '<', api.nextMonth(now, 1) + '-01']]); assert.ok(!JSON.stringify(p.log.queries.filter((x) => x[0] === 'bookings').slice(1)).includes('"paid"'), 'გადახდილის ჯავშანი არ იკითხება');
    await p.app.month(prev); await tick(); assert.strictEqual(p.log.queries.filter((x) => x[0] === 'agentSales').length, 3, 'თვის შეცვლა შემოწმებას არ იმეორებს'); await p.app.pay('late'); await tick(); await p.app.month(now); await tick();
    assert.ok(/გადაუხდელი საკომისიოა: 1 გაყიდვა, 60 ₾/.test(p.root.innerHTML)); assert.ok(!p.root.innerHTML.includes('data-to="' + prev + '"'));
  },
  async 'ბრჭყალიანი ID: გადახდის მონიშვნა არ ვარდება'() {
    const store = stored(), id = 'x"]y'; store['agentSales/' + id] = store['agentSales/s1']; store['bookings/' + id] = store['bookings/s1']; const p = await ready({ store });
    p.root.querySelector = (q) => { if ((q.match(/"/g) || []).length % 2) throw new SyntaxError('bad selector ' + q); return null; };
    await p.app.month('2027-01'); await p.app.go('report'); await tick(); await p.app.pay(id); await tick(); assert.strictEqual(p.store['agentSales/' + id].paidBy, 'panel'); assert.ok(p.app.state.rows.find((r) => r.id === id).paid);
  },
  async 'ანგარიში: სტანდარტული ფასი დღევანდელ ფლოტთან; დღეები თარიღებთან'() {
    const web = (p1) => ({ web: { at: '2026-12-01T00:00:00Z', by: 'panel', name: 'K', p1, p7: p1, p30: p1 } }), b = book();
    const add = (id, o) => { const s = sale(id, o); delete s.id; return { ['agentSales/' + id]: s, ['bookings/' + id]: b }; };
    const store = Object.assign({ 'agents/a1': NINO, 'fleet/kia': web(120), 'fleet/_settings': { phoneLive: false } }, add('low', { carSlug: 'kia' }), add('ok', { carSlug: 'c' }), add('none', { carSlug: 'zzz' }), add('days', { carSlug: 'c', days: 1 }));
    const run = async (o) => { const p = await ready(Object.assign({ store }, o)); await p.app.month('2027-01'); await p.app.go('report'); await tick(); return { p, by: (id) => { const r = p.app.state.rows.find((x) => x.id === id); return r.warnings.concat(r.hint).join('|'); } }; };
    const r = await run(); assert.ok(/360 ₾/.test(r.by('low')) && r.by('low').includes('დღევანდელ')); assert.strictEqual(r.by('ok'), ''); assert.ok(r.by('none').includes('ფასი არ აქვს')); assert.ok(r.by('days').includes('1 დღე') && r.by('days').includes('3'));
    assert.ok(r.p.root.innerHTML.includes('დღევანდელ')); assert.strictEqual(r.p.log.queries.filter((q) => q[0] === 'fleet').length, 1);
    const f = await run({ fleetFails: true }); assert.ok(f.by('low').includes('ვერ მოხერხდა')); assert.strictEqual(f.p.app.state.rows.length, 4);
  },
  async 'ანგარიში აგენტების სიაზე ადრე ჩაიტვირთა: სახელი მერე პროფილიდან ივსება'() {
    const p = page({ store: stored() }); const list = p.app.enter({ uid: 'owner1', email: 'o@x.ge' }); p.app.state.month = '2027-01'; p.app.state.agents = null;
    await Promise.all([p.app.go('report'), list]); await tick();
    await p.app.reload(); await tick(); const r = p.app.state.rows.find((x) => x.id === 's1'); same([r.name, r.gone], ['ნინო ბერიძე', false]);
    p.app.state.rows[0].name = 'ძველი'; await p.app.reload(); await tick(); assert.ok(p.app.state.rows.every((x) => x.name !== 'ძველი'), 'სიის განახლება ანგარიშსაც განაახლებს');
  },
  async 'უფლების უქონლობა და ქსელის შეცდომა; გასვლის მერე არაფერი იხატება'() {
    const p = await ready({ readFails: 'permission-denied' }); assert.ok(p.root.innerHTML.includes('ადმინისტრატორის უფლება არ აქვს') && p.root.innerHTML.includes('owner1'));
    const q = await ready({ readFails: 'unavailable' }); assert.ok(q.root.innerHTML.includes('data-act="reload"'));
    const r = page({ store: { 'agents/a1': NINO } }); const wait = r.app.enter({ uid: 'o', email: 'o@x.ge' }); r.app.leave(); r.root.innerHTML = 'LOGIN'; await wait; await tick(); assert.strictEqual(r.root.innerHTML, 'LOGIN'); assert.strictEqual(r.app.state.agents, null);
  },
};
process.exitCode = 1;      /* გაჭედილი დაპირება node-ს ჩუმად, 0-ით ასრულებინებდა */
(async () => {
  let failed = 0;
  for (const name of Object.keys(tests)) {
    try { await tests[name](); console.log('  ✓ ' + name); } catch (e) { failed += 1; console.log('  ✗ ' + name + '\n    ' + String(e.stack).split('\n').slice(0, 9).join('\n    ')); }
  }
  console.log(failed ? `\n${failed} ჩავარდა` : `\nყველა ${Object.keys(tests).length} გავიდა`);
  process.exit(failed ? 1 : 0);
})();
