/* sw.js — the service worker run against a fake Cache Storage and network.

   What it guards:
     1. only content-hashed files are served from the cache without asking
     2. everything else asks the network first, so a deploy is seen at once
     3. admin pages and ad landing URLs (query strings) are never stored
     4. a new worker takes over immediately and removes every older cache */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const SRC = fs.readFileSync(__dirname + '/../static/sw.js', 'utf8').replace(/__BUILD_ID__/g, 'build2');
const ORIGIN = 'https://rentup.ge';
const abs = (r) => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;

function response(body, status = 200) {
  return { body, status, ok: status >= 200 && status < 300, type: 'basic', clone() { return response(body, status); } };
}

function load({ stored = {}, network = () => response('fresh'), broken = [] } = {}) {
  const handlers = {}, fetched = [], state = { skipped: 0, claimed: 0 };
  const stores = new Map(Object.entries(stored).map(([name, files]) =>
    [name, new Map(Object.entries(files).map(([u, b]) => [abs(u), response(b)]))]));
  const lookup = (map, req, opts) => {
    const strip = (u) => (opts && opts.ignoreSearch ? u.split('?')[0] : u);
    for (const [u, r] of map) if (strip(u) === strip(abs(req))) return r;
  };
  const wrap = (map) => ({
    match: async (r, o) => lookup(map, r, o),
    put: async (r, res) => { map.set(abs(r), res); },
    addAll: async (list) => { list.forEach((u) => map.set(abs(u), response('core'))); },
  });
  const caches = {
    open: async (name) => { if (!stores.has(name)) stores.set(name, new Map()); return wrap(stores.get(name)); },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (r, o) => { for (const m of stores.values()) { const hit = lookup(m, r, o); if (hit) return hit; } },
  };
  // დაზიანებული ან დაბლოკილი Cache Storage: დასახელებული მეთოდები ვარდება
  const denied = async () => { throw new Error('storage'); };
  for (const name of broken) if (name !== 'put') caches[name] = denied;
  if (broken.includes('put')) caches.open = async () => ({ put: denied });
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting: async () => { state.skipped++; },
    clients: { claim: async () => { state.claimed++; } },
  };
  const fetchFake = async (req) => { fetched.push(abs(req)); return network(req); };
  vm.runInContext(SRC, vm.createContext({ self, caches, fetch: fetchFake, URL, Promise, console }));

  async function dispatch(type, extra = {}) {
    const waits = []; let answer;
    handlers[type]({ ...extra, waitUntil: (p) => waits.push(p), respondWith: (p) => { answer = p; } });
    const result = answer === undefined ? undefined : await answer;
    // waitUntil may be called again while the response is being produced
    for (let i = 0; i < waits.length; i++) await waits[i];
    await new Promise((r) => setImmediate(r));
    return { handled: answer !== undefined, result };
  }
  const get = (path, over = {}) => dispatch('fetch', { request: { url: abs(path), method: 'GET', mode: 'no-cors', ...over } });
  const cached = () => [...stores.values()].flatMap((m) => [...m.keys()]).map((u) => u.replace(ORIGIN, ''));
  return { dispatch, get, fetched, cached, stores, state };
}

const offline = () => { throw new TypeError('offline'); };
const tests = {
  async 'content-hashed asset is cache-first'() {
    const sw = load({ stored: { x: { '/assets/x.abc123.js': 'cached' } } });
    assert.strictEqual((await sw.get('/assets/x.abc123.js')).result.body, 'cached');
    assert.deepStrictEqual(sw.fetched, []);
    await sw.get('/assets/y.0123456789.css');
    assert.ok(sw.cached().includes('/assets/y.0123456789.css'), 'a hashed asset is stored after the first download');
  },
  async 'page is network-first, cache only offline'() {
    const files = { stored: { x: { '/ka/': 'old' } } };
    const page = { mode: 'navigate' };
    assert.strictEqual((await load(files).get('/ka/', page)).result.body, 'fresh');
    assert.strictEqual((await load({ ...files, network: offline }).get('/ka/', page)).result.body, 'old');
  },
  async 'un-hashed files are network-first'() {
    for (const path of ['/assets/weather.js', '/assets/rentup-hero2.jpg', '/assets/photos/routes/a-premium-20260830.webp', '/data/attr/ka/x.json']) {
      const files = { stored: { x: { [path]: 'old' } } };
      assert.strictEqual((await load(files).get(path)).result.body, 'fresh', path);
      assert.strictEqual((await load({ ...files, network: offline }).get(path)).result.body, 'old', path);
    }
  },
  async 'admin, query-string, non-GET and foreign requests are never stored'() {
    const sw = load();
    await sw.get('/admin/bookings.html', { mode: 'navigate' });
    await sw.get('/admin/config.yml');
    await sw.get('/admin');
    await sw.get('/agent/', { mode: 'navigate' });
    await sw.get('/agent');
    await sw.get('/?utm_source=x', { mode: 'navigate' });
    await sw.get('/data/points/ka/x.json?v=1');
    await sw.get('/assets/x.abc123.js?v=1');
    await sw.get('/ka/', { method: 'POST' });
    await sw.get('https://firestore.googleapis.com/v1/fleet');
    assert.deepStrictEqual(sw.cached(), []);
  },
  async 'ad landing URL still opens offline from the clean copy'() {
    const sw = load({ stored: { x: { '/ka/': 'old' } }, network: offline });
    assert.strictEqual((await sw.get('/ka/?utm_source=x', { mode: 'navigate' })).result.body, 'old');
  },
  async 'errors are not stored'() {
    const sw = load({ network: () => response('gone', 404) });
    assert.strictEqual((await sw.get('/nope/', { mode: 'navigate' })).result.status, 404);
    await sw.get('/assets/z.abc123.js');
    assert.deepStrictEqual(sw.cached(), []);
  },
  async 'a Cache Storage failure never fails the response'() {
    for (const broken of [['match'], ['open'], ['put'], ['match', 'open']]) {
      for (const [path, over] of [['/assets/x.abc123.js', {}], ['/ka/', { mode: 'navigate' }], ['/assets/weather.js', {}]]) {
        const { result } = await load({ broken }).get(path, over);
        assert.strictEqual(result.body, 'fresh', broken + ' ' + path);
      }
    }
  },
  async 'offline with broken storage reports the network error'() {
    await assert.rejects(load({ broken: ['match'], network: offline }).get('/ka/', { mode: 'navigate' }), /offline/);
  },
  async 'new worker takes over at once and deletes old caches'() {
    const sw = load({ stored: { 'drive-on-v3': { '/ka/': 'old' }, 'rentup-build1': {} } });
    await sw.dispatch('install');
    assert.strictEqual(sw.state.skipped, 1);
    await sw.dispatch('activate');
    assert.strictEqual(sw.state.claimed, 1);
    assert.deepStrictEqual([...sw.stores.keys()], ['rentup-build2']);
  },
};

(async () => {
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    try { await fn(); console.log('ok   ' + name); }
    catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); }
  }
  if (failed) { console.log(failed + ' failed'); process.exit(1); }
  console.log('all ' + Object.keys(tests).length + ' passed');
})();
