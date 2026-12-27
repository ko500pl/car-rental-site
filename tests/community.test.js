/* community.js — what a stranger can write must never become markup.

   The documents below are what any anonymous account can store in Firestore.
   The page is a fake DOM that keeps the last innerHTML of the list.       */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const SRC = fs.readFileSync(__dirname + '/../static/community.js', 'utf8');
const EVIL = '<img src=x onerror=alert(1)>';
const WORD = { ka: 'მოგზაური', en: 'Traveller', ru: 'Путешественник', fa: 'مسافر', he: 'מטייל', ar: 'مسافر' };

async function render(tab, docs, { lang = 'en', user = null, submit = null, blocked = false, slow = 0, then = null } = {}) {
  const written = [], errors = [];
  /* Each tab draws its own #community-list; the latest one is on the page. */
  const lists = [], timers = [], form = {};
  let release = null, list = null;
  const root = { set innerHTML(_) { list = { innerHTML: '…' }; lists.push(list); }, querySelector: () => form, querySelectorAll: () => [] };
  const tabs = ['trips', 'groups', 'reviews'].map((name) => ({
    dataset: { communityTab: name }, classList: { add() {}, remove() {} } }));
  const document = {
    documentElement: { lang },
    getElementById: (id) => (id === 'community-app' ? root : list),
    querySelectorAll: (sel) => (sel === '[data-community-tab]' ? tabs : []),
  };
  const snapshot = { forEach: (fn) => docs.forEach((d, i) => fn({ id: 'doc' + i, data: () => d })) };
  const db = { collection: () => ({}), query: () => ({}), where: () => ({}), getDocs: () => (slow ? new Promise((ok) => { release = release || (() => ok(snapshot)); }) : Promise.resolve(snapshot)),
    addDoc: async (_, doc) => { written.push(doc); }, serverTimestamp: () => 'now' };
  const window = { FH: { firebase: async () => { if (blocked) throw new Error('firebase blocked'); return { M: { db }, db: {} }; }, user: () => user, openDialog() {} } };
  const ctx = vm.createContext({ window, document, console, setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout: (id) => { if (id) timers[id - 1].fn = () => {}; } });
  vm.runInContext(SRC, ctx);
  const onError = (e) => errors.push(e);
  process.on('unhandledRejection', onError);
  tabs.find((t) => t.dataset.communityTab === tab).onclick();
  const settle = () => new Promise((r) => setTimeout(r, 5));
  await settle();
  const pass = (ms) => timers.forEach((t) => { if (t.ms && t.ms <= ms) t.fn(); });
  if (then) await then({ lists, pass, settle, release: () => release(), open: (t) => tabs.find((x) => x.dataset.communityTab === t).onclick() });
  if (submit) { form.onsubmit({ preventDefault() {}, currentTarget: submit }); await settle(); }
  process.removeListener('unhandledRejection', onError);
  assert.deepStrictEqual(errors.map(String), []);
  return { html: list.innerHTML, written };
}
const noMarkup = (html) => assert.ok(!/<img|onerror=alert\(1\)>/.test(html), html);

const tests = {
  async 'memberIds that is an object renders no element (signed out and signed in)'() {
    const doc = { name: 'Hikers', purpose: 'nature', ownerName: 'Nino', memberIds: { length: EVIL } };
    for (const user of [null, { uid: 'u1' }]) {
      const { html } = await render('groups', [doc], { user });
      noMarkup(html);
      assert.ok(html.includes('Hikers') && html.includes('0 members'), html);
    }
  },
  async 'stops that is an object renders no element'() {
    const { html } = await render('trips', [{ title: 'Trip', stops: { length: EVIL } }]);
    noMarkup(html);
    assert.ok(html.includes('0 stops'), html);
  },
  async 'hostile strings and hostile types in every field become text or nothing'() {
    for (const value of [EVIL, '"><img src=x>', { toString: 1 }, [EVIL], { length: EVIL }, { seconds: { toString: 1 } }, 7, -1]) {
      const doc = {};
      for (const key of ['uid', 'title', 'date', 'purpose', 'stops', 'ownerName', 'name', 'memberIds', 'photoUrl',
        'subject', 'rating', 'text', 'authorName', 'created', 'id']) doc[key] = value;
      for (const tab of ['trips', 'groups', 'reviews']) {
        const { html } = await render(tab, [doc, { title: 'Good', name: 'Good', subject: 'Good' }]);
        noMarkup(html);
        assert.ok(html.includes('Good'), tab + ': one bad row must not hide the others');
      }
    }
  },
  async 'photo is shown only from an https address'() {
    const photo = async (photoUrl) => (await render('reviews', [{ subject: 'S', photoUrl }])).html.includes('<img');
    assert.strictEqual(await photo('https://firebasestorage.googleapis.com/a.jpg'), true);
    assert.strictEqual(await photo('javascript:alert(1)'), false);
  },
  async 'author without a name is the word for a traveller, never an e-mail'() {
    for (const [lang, word] of Object.entries(WORD)) {
      for (const name of [undefined, '', 'nino@example.com', 'Traveller']) {
        for (const [tab, doc] of [['trips', { ownerName: name }], ['groups', { ownerName: name }], ['reviews', { authorName: name }]]) {
          const { html } = await render(tab, [doc], { lang });
          assert.ok(!html.includes('@') && !html.includes('nino'), html);
          assert.ok(html.includes('<small>' + word), lang + ' ' + tab + ': ' + html);
        }
      }
    }
    assert.ok((await render('groups', [{ ownerName: 'Nino' }])).html.includes('<small>Nino'));
  },
  async 'a blocked or failing Firebase shows the empty state, not "…" forever'() {
    for (const tab of ['trips', 'groups', 'reviews']) {
      const { html } = await render(tab, [], { lang: 'ka', blocked: true });
      assert.strictEqual(html, '<p class="note">ჯერ ჩანაწერი არ არის.</p>', tab);
    }
  },
  async 'a load that hangs for 12 s shows the empty state; the answer, if it comes, still counts'() {
    const empty = '<p class="note">Nothing here yet.</p>';
    for (const tab of ['trips', 'groups', 'reviews']) {
      const { html } = await render(tab, [{ title: 'Good', name: 'Good', subject: 'Good' }], { slow: 1, then: async (p) => {
        p.pass(11999);
        assert.strictEqual(p.lists[0].innerHTML, '…', tab);
        p.pass(12000);
        assert.strictEqual(p.lists[0].innerHTML, empty, tab);
        p.release(); await p.settle();
      } });
      assert.ok(html.includes('Good'), tab + ': ' + html);
    }
  },
  async 'a loaded list is not replaced by the empty state 12 s later'() {
    for (const tab of ['trips', 'groups', 'reviews']) {
      const { html } = await render(tab, [{ title: 'Good', name: 'Good', subject: 'Good' }], { then: async (p) => p.pass(12000) });
      assert.ok(html.includes('Good'), tab);
    }
  },
  async 'a late answer does not overwrite the tab that is open now'() {
    const { html } = await render('trips', [{ title: 'Late trip' }], { slow: 1, then: async (p) => {
      p.open('reviews'); await p.settle(); p.release(); await p.settle();
    } });
    assert.strictEqual(html, '…');
  },
  async 'a new group or review stores the display name or nothing, never the e-mail'() {
   for (const [displayName, want] of [['Nino', 'Nino'], ['', ''], [null, ''], ['nino@example.com', '']]) {
    const user = { uid: 'u1', displayName, email: 'nino@example.com' };
    const field = (value) => ({ value });
    const g = await render('groups', [], { user, submit: { name: field('G'), purpose: field('nature') } });
    const r = await render('reviews', [], { user, submit: { photo: { files: [] }, subject: field('S'), rating: field('5'), text: field('T') } });
    assert.strictEqual(g.written.length + r.written.length, 2);
    assert.ok(!JSON.stringify([g.written, r.written]).includes('@'));
    assert.strictEqual(g.written[0].ownerName, want);
    assert.strictEqual(r.written[0].authorName, want);
   }
  },
  async 'missing or malformed created shows no date'() {
    for (const created of ['x', undefined, null, { toDate: 1 }, { toDate: () => 'x' }, { toDate: () => new Date(NaN) }]) {
      const { html } = await render('reviews', [{ subject: 'Kazbegi', authorName: 'Nino', created }]);
      assert.ok(html.includes('Kazbegi') && html.includes('<small>Nino</small>'), html);
    }
    const ok = await render('reviews', [{ authorName: 'Nino', created: { seconds: 1, toDate: () => new Date(2026, 0, 2) } }]);
    assert.ok(/<small>Nino · .*2026/.test(ok.html), ok.html);
  },
};

(async () => {
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { await fn(); console.log('ok   ' + name); }
    catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e.message).slice(0, 400)); }
  }
  if (failed) { console.log(failed + ' failed'); process.exit(1); }
  console.log('all ' + Object.keys(tests).length + ' passed');
})();
