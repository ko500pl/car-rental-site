// /admin/agents.html-ის ნამდვილი მოთხოვნები ნამდვილ წესებზე (Firestore-ის ლოკალური ემულატორი).
// ═══════════════════════════════════════════════════════════════════════
// სკრიპტი static/admin-agents.js-ის createApp-ს უშვებს: დოკუმენტს, ველებსა და ფილტრებს გვერდი
// აწყობს, აქ მხოლოდ SDK-ის ადგილას REST დგას. რაც ადმინმა გააკეთა, იწერება და მერე იგივე
// მოთხოვნები სიტყვასიტყვით მეორდება უცხო ანგარიშით: ყველა უნდა აიკრძალოს.
//
// გაშვება (production-ს არ ეხება; პროექტი demo-rentup-agents-admin):
//   java -jar <cloud-firestore-emulator.jar> --port=8089 --rules=firestore.rules &
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8089 node scripts/agents_admin_emulator_test.mjs
// ემულატორის გარეშე სკრიპტი ამბობს SKIP-ს და 0-ით გამოდის.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ROOT = new URL('../', import.meta.url);
const HOSTNAME = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(HOSTNAME)) throw new Error('მხოლოდ ლოკალური ემულატორი: ' + HOSTNAME);
const HOST = 'http://' + HOSTNAME, PROJECT = 'demo-rentup-agents-admin';
const DB = `projects/${PROJECT}/databases/(default)`, DOCS = `${HOST}/v1/${DB}/documents`;
const source = (f) => fs.readFileSync(new URL(f, ROOT), 'utf8');
const RULES = source('firestore.rules'), ADMIN = RULES.match(/function adminUids\(\)[\s\S]*?'([A-Za-z0-9]+)'/)[1];

/* ── გვერდები ── */
function load(files) {
  const win = { confirm: () => true, FH_AGENTS_ADMIN: { firebase: {}, rates: {} } };
  const box = vm.createContext({ window: win, console, setTimeout, clearTimeout, TextEncoder,
    document: { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} } });
  files.forEach((f) => vm.runInContext(source('static/' + f), box));
  return win;
}
const agentPage = load(['booking.js', 'admin-common.js', 'agent-math.js', 'agent.js']);
const panel = load(['admin-common.js', 'agent-math.js', 'catalogue.js', 'admin-rates.js', 'admin-agents.js']);

/* ── REST ── */
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ iss: 'https://securetoken.google.com/' + PROJECT, aud: PROJECT, iat: now, exp: now + 3600,
    auth_time: now, sub: uid, user_id: uid, firebase: { sign_in_provider: 'password', identities: {} } })}.`;
}
function val(v) {
  if (v && v.ref) return { referenceValue: v.ref };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  if (v && typeof v === 'object') return { mapValue: { fields: fields(v) } };
  throw new Error('უცნობი ტიპი: ' + v);
}
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
function read(v) {
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  /* SDK-ის Timestamp: წამი და ნანოწამი ცალ-ცალკე — saleCounts ორივეს ადარებს. */
  if ('timestampValue' in v) { const [, whole, frac = ''] = v.timestampValue.match(/^([^.Z]+)(?:\.(\d+))?Z$/); return { seconds: Date.parse(whole + 'Z') / 1000, nanoseconds: Number(frac.padEnd(9, '0')) }; }
  if ('mapValue' in v) return data(v.mapValue);
  return null;
}
const data = (d) => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, read(v)]));
const nameOf = (path) => `${DB}/documents/${path}`, idOf = (name) => name.split('/').pop();
const TIME = { time: 1 }, GONE = { gone: 1 }, isMark = (v) => v === TIME || v === GONE;
/* ერთი ჩაწერა ისე, როგორც SDK აწყობს: update → ნიღაბი + „უნდა არსებობდეს"; deleteField → ნიღაბში, მნიშვნელობის გარეშე. */
function write(path, d, update) {
  const w = { update: { name: nameOf(path), fields: fields(Object.fromEntries(Object.entries(d).filter(([, v]) => !isMark(v)))) } };
  const stamps = Object.keys(d).filter((k) => d[k] === TIME);
  if (stamps.length) w.updateTransforms = stamps.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' }));
  if (update) { w.updateMask = { fieldPaths: Object.keys(d).filter((k) => d[k] !== TIME) }; w.currentDocument = { exists: true }; }
  return w;
}
async function call(who, url, body) {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + who }, body: body && JSON.stringify(body) });
  return { ok: r.ok, status: r.status, body: await r.text() };
}

/* ── SDK-ის ადგილას: იგივე ფუნქციები, რასაც გვერდი იძახებს; ყველა მოთხოვნა `log`-ში რჩება ── */
function sdk(who, log) {
  async function go(label, url, body) {
    const r = await call(who, url, body);
    log.push({ label, url, body, status: r.status });
    if (r.ok || r.status === 404) return r;
    throw Object.assign(new Error(r.body), { code: r.status === 403 ? 'permission-denied' : 'http-' + r.status });
  }
  const one = async (ref) => { const r = await go('get ' + ref.path, `${DOCS}/${ref.path}`); return { id: idOf(ref.path), exists: () => r.ok, data: () => (r.ok ? data(JSON.parse(r.body)) : undefined) }; };
  const OP = { '>=': 'GREATER_THAN_OR_EQUAL', '<': 'LESS_THAN', in: 'IN', '==': 'EQUAL' };
  return {
    doc: (_d, c, id) => ({ path: c + '/' + id }), collection: (_d, c) => ({ c, w: [] }), where: (f, op, v) => [f, op, v], query: (c, ...w) => ({ c: c.c, w }),
    documentId: () => '__name__', serverTimestamp: () => TIME, deleteField: () => GONE, getDocFromServer: one,
    async getDocsFromServer(q) {
      const filters = q.w.map(([f, op, v]) => ({ fieldFilter: { field: { fieldPath: f }, op: OP[op], value: val(f === '__name__' ? v.map((id) => ({ ref: nameOf(q.c + '/' + id) })) : v) } }));
      const where = filters.length > 1 ? { compositeFilter: { op: 'AND', filters } } : filters[0];
      const r = await go('query ' + q.c + ' ' + q.w.map((x) => x[0] + ' ' + x[1]).join(', '), DOCS + ':runQuery', { structuredQuery: Object.assign({ from: [{ collectionId: q.c }] }, where && { where }) });
      const docs = JSON.parse(r.body).filter((x) => x.document).map((x) => ({ id: idOf(x.document.name), data: () => data(x.document) }));
      return { docs, forEach: (f) => docs.forEach(f) };
    },
    async runTransaction(_db, work) {
      const writes = [], r = await work({ get: one, set: (ref, d) => { writes.push(write(ref.path, d)); }, update: (ref, d) => { writes.push(write(ref.path, d, true)); } });
      if (writes.length) await go('write ' + writes.map((w) => w.update.name.split('/documents/')[1] + ' {' + Object.keys(w.update.fields).concat((w.updateTransforms || []).map((t) => t.fieldPath)).join(' ') + '}').join(), DOCS + ':commit', { writes });
      return r;
    },
  };
}

let failed = 0, n = 0;
function report(label, good, info) { n += 1; if (!good) failed += 1; console.log(`${good ? '  ✓' : '  ✗'} ${String(n).padStart(2)}. ${label}${good ? '' : '   ← ' + String(info).slice(0, 400).replace(/\s+/g, ' ')}`); }

(async () => {
  try { await fetch(HOST + '/'); } catch (e) { console.log('SKIP: Firestore ემულატორი არ პასუხობს ' + HOST + ' (' + e.message + ')'); return; }
  const rules = await fetch(`${HOST}/emulator/v1/projects/${PROJECT}:securityRules`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: RULES }] } }) });
  if (!rules.ok) throw new Error('წესები ვერ ჩაიტვირთა: ' + await rules.text());
  const wiped = await fetch(`${HOST}/emulator/v1/${DB}/documents`, { method: 'DELETE' });
  if (!wiped.ok) throw new Error('ემულატორის ბაზა ვერ გასუფთავდა: HTTP ' + wiped.status);
  /* `Bearer owner` წესებს გვერდს უვლის — მხოლოდ ემულატორში და მხოლოდ მოსამზადებლად. */
  const seed = async (writes) => { const r = await call('owner', DOCS + ':commit', { writes }); if (!r.ok) throw new Error('seed: ' + r.body); };

  const log = [], root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  let made = 0;
  const A = { inMemoryPersistence: 1, setPersistence: async () => {}, getAuth: () => ({}), signOut: async () => {}, createUserWithEmailAndPassword: async () => ({ user: { uid: 'newAgentUid' + (++made) } }) };
  const app = panel.FH_AGENTS_ADMIN_API.createApp(root, { A, D: sdk(token(ADMIN), log), App: { initializeApp: () => ({}), deleteApp: async () => {} }, auth: {}, db: {} }), S = app.state;
  const stored = async (path) => data(JSON.parse((await call('owner', `${DOCS}/${path}`)).body));
  const good = () => S.msg && !S.msg.error;
  const FORM = { name: ' ნინო ბერიძე ', place: 'სასტუმრო „ივერია" ', phone: '+995 555', email: 'nino@example.com', base: '12,5', markup: '50', note: '', password: 'not-a-real-1', again: 'not-a-real-1' };

  console.log('— ადმინი, გვერდის კოდით');
  await app.enter({ uid: ADMIN, email: 'admin@example.com' });
  report('აგენტების სია', Array.isArray(S.agents) && S.agents.length === 0, S.agentsError);
  for (const name of ['ნინო ბერიძე', 'გიორგი']) { app.add(); await app.submit(Object.assign({}, FORM, { name })); report('აგენტის დამატება: ' + name, good() && !S.half, JSON.stringify([S.msg, S.half])); }
  const U1 = 'newAgentUid1', U2 = 'newAgentUid2', profile = await stored('agents/' + U1);
  report('…ჩაიწერა რიცხვები და boolean', profile.basePct === 12.5 && profile.markupPct === 50 && profile.active === true && !!profile.createdAt.seconds, JSON.stringify(profile));
  app.edit(U2); await app.submit(Object.assign({}, FORM, { name: 'გიორგი', base: '7', note: 'x' })); report('შესწორება', good() && (await stored('agents/' + U2)).basePct === 7, JSON.stringify(S.msg));
  await app.toggle(U2); report('გამორთვა', good() && (await stored('agents/' + U2)).active === false, JSON.stringify(S.msg));
  await app.toggle(U2); report('ჩართვა', good() && (await stored('agents/' + U2)).active === true, JSON.stringify(S.msg));

  /* გაყიდვები აგენტის გვერდის ნამდვილი batch-ით — წესებით, აგენტის სახელით. */
  async function sell(uid, id, start) {
    const p = Object.assign({ uid }, await stored('agents/' + uid)), T = agentPage.FH_AGENT_API.SERVER_TIME;
    const b = agentPage.FH_AGENT_API.buildBatch(p, { slug: 'kia', name: 'Kia', source: 'live' }, { name: 'John', phone: '+447700900123', pickup: '', note: '', daily: '120' }, { days: 3, rental: 300, deposit: 0, start, end: start.slice(0, 8) + String(Number(start.slice(8)) + 3).padStart(2, '0') }, id);
    const stamp = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v === T ? TIME : v]));
    const r = await call(token(uid), DOCS + ':commit', { writes: [write('bookings/' + id, stamp(b.booking)), write('agentSales/' + id, stamp(b.sale))] });
    if (!r.ok) throw new Error('გაყიდვა: ' + r.body);
  }
  await sell(U1, 'sale1', '2027-05-10'); await sell(U2, 'sale2', '2027-05-28'); await sell(U1, 'sale3', '2027-05-12'); await sell(U1, 'june', '2027-06-01');
  await seed([write('fleet/kia', { web: { at: '2026-12-01T00:00:00Z', by: 'panel', name: 'Kia', p1: 110, p7: 110, p30: 110 } })]);
  const D = sdk(token(ADMIN), log);
  for (const id of ['sale1', 'sale3']) await D.runTransaction(null, async (tx) => tx.update(D.doc(null, 'bookings', id), { status: 'confirmed', updated: TIME }));
  const r3 = await call(token(ADMIN), DOCS + ':commit', { writes: [{ delete: nameOf('bookings/sale3') }] });
  assert.ok(r3.ok, r3.body);

  await app.month('2027-05'); await app.go('report');
  const row = (id) => S.rows.find((r) => r.id === id);
  report('თვის ანგარიში: start-ის ფარგალი + ჯავშნები id-ით', S.rows && S.rows.map((r) => r.id).sort().join() === 'sale1,sale2,sale3', S.reportError);
  report('…created ორივე დოკუმენტში ნანოწამამდე ერთია, საკომისიო ითვლება', row('sale1').counts && row('sale1').commission === 67.5, JSON.stringify(row('sale1')));
  report('…დაუდასტურებელი და წაშლილი მიზეზით ჩანს', row('sale2').reason === 'status' && row('sale3').reason === 'missing', JSON.stringify(S.rows.map((r) => r.reason)));
  app.note('sale1', 'ნაღდი'); await app.pay('sale1');
  const paid = await stored('agentSales/sale1'); report('გადახდილად მონიშვნა', row('sale1').paid && !!paid.paidAt.seconds && paid.paidBy === 'panel' && paid.paidNote === 'ნაღდი', JSON.stringify([S.msg, paid]));
  await app.unpay('sale1'); const un = await stored('agentSales/sale1'); report('მონიშვნის მოხსნა: სამივე ველი ქრება, დანარჩენი რჩება', !row('sale1').paid && !('paidAt' in un) && !('paidBy' in un) && !('paidNote' in un) && un.soldGel === 360, JSON.stringify([S.msg, un]));
  await app.pay('sale3'); report('წაშლილ ჯავშანზე გადახდა არ ინიშნება (ჯავშნის წაკითხვა 404-ია და არა უარი)', S.msg.error && /წაშლილია/.test(S.msg.text), JSON.stringify(S.msg));
  const fleet = await panel.FH_RATES.read(D, null); report('fleet და მისი ფასი', panel.FH_RATES.make({}, fleet).least('kia') === 110, JSON.stringify(fleet));
  const sale = await D.getDocFromServer(D.doc(null, 'agentSales', 'sale1')), none = await D.getDocFromServer(D.doc(null, 'agentSales', 'not-an-agent-booking'));
  report('ჯავშნების პანელი: გაყიდვა ჯავშნის id-ით; ჩვეულებრივ ჯავშანზე „არ არსებობს"', sale.exists() && !none.exists(), '');
  report('ადმინს არცერთი მოთხოვნა არ აუკრძალა', log.every((x) => x.status === 200 || x.status === 404), JSON.stringify(log.filter((x) => x.status !== 200)));

  const seen = new Set(), replay = log.filter((x) => !seen.has(x.label) && seen.add(x.label) && !/ fleet|bookings\/sale|get agents\/newAgentUid1$/.test(x.label));
  for (const kind of ['agents ', 'agentSales start', 'bookings __name__ in', 'write agents/', 'paidAt']) assert.ok(replay.some((x) => x.label.includes(kind)), 'მეორდება: ' + kind);
  for (const [who, uid] of [['უცხო', 'stranger'], ['აგენტი', U1]]) {
    console.log('— იგივე მოთხოვნები: ' + who);
    for (const x of replay) {
      if (uid === U1 && /^get agentSales\/sale[13]$/.test(x.label)) continue;          /* საკუთარი გაყიდვები მისია */
      const r = await call(token(uid), x.url, x.body); report('DENY ' + x.label, r.status === 403, r.status + ' ' + r.body);
    }
  }
  console.log('— აგენტი და უცხო გაყიდვა');
  for (const path of ['agentSales/sale2', 'agents/' + U2]) { const r = await call(token(U1), `${DOCS}/${path}`); report('DENY get ' + path, r.status === 403, r.status + ' ' + r.body); }
  const own = await call(token(U1), DOCS + '/agentSales/sale1'); report('ALLOW საკუთარი (ტესტს კბილები აქვს)', own.ok, own.body);

  console.log(failed ? `\n${failed} / ${n} ჩავარდა` : `\nყველა ${n} გავიდა`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error('HARNESS ERROR', e); process.exitCode = 2; });
