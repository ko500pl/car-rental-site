/* catalogue.js — რენდერის შემოწმება ნამდვილი ბრაუზერის გარეშე.
   ═══════════════════════════════════════════════════════════════════

   სკრიპტი მხოლოდ ცოცხალ საიტზე იმუშავებდა, ანუ შემოწმება deploy-ის შემდეგ
   მოხდებოდა — ესე იგი კლიენტზე. ეს ჰარნესი DOM-ის იმ ნაწილს ბაძავს,
   რომელსაც სკრიპტი ეხება, და Firestore-ის ნამდვილი ფორმის პასუხს აწვდის.

   რას ამოწმებს — ყველა მათგანი რეალური ზიანია, არა სტილი:
     1. ბარათი კატეგორიის სწორ განყოფილებაში ხვდება
     2. კატეგორიის გარეშე მოსული მანქანა არ ქრება
     3. სტატიკური ბარათი არ დუბლირდება
     4. `_probe` მანქანად არ ითვლება
     5. ძველი და ნულფასიანი დოკუმენტი არ ჩნდება
     6. შეუვსებელი ველი არ იბეჭდება (და არაფერი წერს „0 ადგილს")
     7. ელექტრო გარბენს წერს, ხარჯს — არა
     8. ჯავშნის ფასი `FH_CFG.cars`-ში ჩაჯდება
     9. HTML-ის ინექცია სახელიდან ვერ გადის
    10. `retired` დოკუმენტი ბარათს აღარ ხატავს (და `retired: false` — ხატავს)
    11. 72 საათზე ძველი, მაგრამ 30 დღეში მყოფი დოკუმენტი ბარათად ჩანს და
        FH_CFG.cars-ში არ ჩაჯდება (ბარათის და ფასის ფანჯრები განსხვავებულია)
    12. 30 დღეზე ძველი დოკუმენტი არც ბარათად ჩანს და არც FH_CFG.cars-ში
    20. ნდობის წესი: ტელეფონის დოკუმენტი მხოლოდ `_settings.phoneLive === true`-ზე
        მოქმედებს, ხელით ჩაწერილი — ყოველთვის
    21. slug-ის დაწერილობა (სივრცე, ქვედა ტირე, რეგისტრი) დუბლიკატს არ ქმნის
    22. სია ტაბში 5 წუთში ერთხელ იკითხება, და მხოლოდ მაშინ, როცა ბარათი ახლოსაა
    23. ცოცხალი ბარათი სტატიკურის ადგილსაკავებლით და სტატიკურების მერე დგას
    24. პანელის `web` შრე: ტელეფონის გამოქვეყნება მას ვერ აუქმებს, სანამ
        phoneLive გამორთულია
    25. დამალული მანქანის საკუთარი გვერდი: დაჯავშნა აღარ არის, წერია რატომ
    26. მარშრუტისა და /car-rental/-ის ბარათი (`stop-card`) დამალულ მანქანაზე ქრება
        და `fh:fleet-hidden` დამგეგმავს დამალულების სიას აძლევს */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

// The script ships from `static/`; this suite lives in `tests/` so the
// quality gate's unittest discovery can reach it.
const SRC = fs.readFileSync(__dirname + '/../static/catalogue.js', 'utf8');

// ── DOM-ის მინიმალური ბაძვა ────────────────────────────────────────────
class El {
  constructor(attrs = {}) {
    this.attrs = attrs;
    this.html = '';
    this.hidden = false;
    this.dataset = {};
    if (attrs['data-car']) this.dataset.car = attrs['data-car'];
    this.parent = null;
  }
  getAttribute(k) { return this.attrs[k] === undefined ? null : this.attrs[k]; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'data-price') this.dataset.price = String(v); }
  removeAttribute(k) { delete this.attrs[k]; if (k === 'data-car') delete this.dataset.car; }
  remove() { this.removed = true; }
  insertAdjacentHTML(_where, html) { this.html += html; }
  querySelector(sel) { return sel === '.car-plate' ? this.plate || null : null; }
  closest(sel) {
    const key = sel.replace(/[[\]]/g, '');
    let node = this;
    while (node) {
      if (node.attrs[key] !== undefined) return node;
      node = node.parent;
    }
    return null;
  }
}

/* მანქანის საკუთარი გვერდი: სათაური, დაჯავშნის ორი ღილაკი <main>-ში (ერთი
   .cta ბლოკში), ქვედა ზოლის ბმული <main>-ს გარეთ, და სხვა მანქანის ღილაკი. */
function makeCarPage(slug, lang) {
  const at = (attrs, parent) => { const e = new El(attrs); e.parent = parent || null; return e; };
  const main = at({ main: '' }), cta = at({ '.cta': '' }, main), open = { 'data-booking-open': '', 'data-car': slug, 'data-car-name': 'X' };
  return {
    lang, main, cta,
    view: at({ 'data-analytics-car-view': '', 'data-car': slug }, main),
    detail: at({ '.cardetail': '' }, main),
    hero: at(Object.assign({}, open), cta), price: at(Object.assign({}, open), main),
    other: at(Object.assign({}, open, { 'data-car': 'bmw-5-series' }), main),
    bar: at(Object.assign({ href: '/' + lang + '/fleet/' }, open)),
    crumbs: [Object.assign(at({ href: '/' + lang + '/' }), { textContent: 'Home' }), Object.assign(at({ href: '/' + lang + '/fleet/' }), { textContent: 'NAV <b>' })],
  };
}

function makeDoc(grids, staticCars, priceSlots, page, near, dir) {
  const all = [], sent = [];
  const sections = {};
  // გვერდის განყოფილებების რიგი, როგორც build.py წერს: შემკრები პირველია.
  const main = {
    order: [],
    insertBefore(node, before) {
      this.order = this.order.filter((n) => n !== node);
      const at = before ? this.order.indexOf(before) : this.order.length;
      this.order.splice(at, 0, node);
    },
  };
  function sectionOf(grid, attrs) {
    const section = new El(Object.assign({ section: '' }, attrs));
    section.parentNode = main;
    Object.defineProperty(section, 'nextSibling', {
      get() { return main.order[main.order.indexOf(section) + 1] || null; },
    });
    grid.parent = section;
    return section;
  }
  Object.keys(grids).forEach(function (cat) {
    const grid = new El({ 'data-live-catalogue': cat });
    grids[cat] = grid;
    if (cat === '*') {
      const section = sectionOf(grid, { 'data-live-other': '' });
      section.hidden = true;
      sections['*'] = section;
      main.order.unshift(section);
    } else {
      sections[cat] = sectionOf(grid);
      main.order.push(sections[cat]);
      grid.plate = { outerHTML: '<div class="car-plate" role="presentation"><svg></svg><b>' + cat + '</b></div>' };
    }
    all.push(grid);
  });
  const statics = (staticCars || []).map(function (slug) {
    return slug instanceof El ? slug : new El({ 'data-car': slug });
  }).concat(page ? [page.view, page.hero, page.price, page.other, page.bar] : []);
  // The price nodes build.py marks on a static card / car page:
  // `data-price-of="<slug>" data-price-key="p1|p7|p30|dep|tiers"`.
  const priceNodes = (priceSlots || []).map(function (slot) {
    const el = new El({ 'data-price-of': slot.slug, 'data-price-key': slot.key });
    el.innerHTML = slot.text || '';
    el.textContent = slot.text || '';
    return el;
  });
  return {
    doc: {
      documentElement: { lang: page ? page.lang : 'ka', dir: dir || 'ltr' },
      querySelector(sel) { return page && sel === '[data-analytics-car-view]' ? page.view : page && sel === '.cardetail' ? page.detail : null; },
      querySelectorAll(sel) {
        if (sel === '[data-live-catalogue]') return all;
        if (sel === '[data-car]') return statics;
        if (sel === '[data-booking-open]') return page ? [page.hero, page.price, page.other, page.bar] : [];
        if (sel === '.crumbs a') return page ? page.crumbs : [];
        if (sel === '[data-car], [data-live-catalogue], [data-fleet-near]') return statics.concat(all, near || []);
        if (sel === '[data-price-of]') return priceNodes;
        let m = sel.match(/^\[data-price-of="([^"]+)"\]$/);
        if (m) return priceNodes.filter(function (e) { return e.attrs['data-price-of'] === m[1]; });
        m = sel.match(/^\[data-car="([^"]+)"\]$/);
        if (m) return statics.filter(function (e) { return e.attrs['data-car'] === m[1]; });
        return [];
      },
      dispatchEvent(ev) { sent.push(ev); return true; },
    },
    sent,
    sections,
    main,
  };
}

function fsDocOf(slug, fields) {
  const out = {};
  Object.keys(fields).forEach(function (k) {
    const v = fields[k];
    if (typeof v === 'number') {
      out[k] = Number.isInteger(v) ? { integerValue: String(v) }
                                   : { doubleValue: v };
    } else if (typeof v === 'boolean') {
      out[k] = { booleanValue: v };
    } else if (v && typeof v === 'object') {
      out[k] = { mapValue: { fields: fsDocOf('', v).fields } };
    } else {
      out[k] = { stringValue: String(v) };
    }
  });
  return { name: 'projects/p/databases/(default)/documents/fleet/' + slug, fields: out };
}

const NOW = new Date().toISOString();
const OLD = new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString();

const CAT = {
  usdRate: 2.6125,
  usdStep: 10,
  book: 'დაჯავშნის მოთხოვნა',
  l: { seats: 'ადგილი', luggage: 'ჩემოდანი', clearance: 'კლირენსი',
       range: 'გარბენი დატენვაზე', transmission: 'ტრანსმისია', drive: 'წამყვანი' },
  v: { automatic: 'ავტომატი', manual: 'მექანიკა', fwd: 'წინა', rwd: 'უკანა',
       awd: 'სრული (AWD)', petrol: 'ბენზინი', diesel: 'დიზელი',
       hybrid: 'ჰიბრიდი', electric: 'ელექტრო', phev: 'დატენვადი ჰიბრიდი', lpg: 'გაზი' },
  u: { mm: 'მმ', l: 'ლ', day: 'დღე', km: 'კმ' },
};

/// Runs the script against `documents` and returns the grids it filled.
///
/// `opts.settings` — `fleet/_settings`-ის ველები; `null` = დოკუმენტი არ
/// არსებობს. ნაგულისხმევად ტელეფონის კავშირი ჩართულია: 1–19 ტესტები
/// სწორედ ტელეფონის დოკუმენტების ქცევას აღწერს ჩართულ მდგომარეობაში.
function run(documents, opts) {
  opts = opts || {};
  const settings = opts.settings === undefined ? { phoneLive: true } : opts.settings;
  documents = documents.concat(settings ? [fsDocOf('_settings', settings)] : []);
  const grids = {};
  (opts.categories || ['economy', 'suv', 'business', '*']).forEach(function (c) {
    grids[c] = null;
  });
  const built = makeDoc(grids, opts.staticCars, opts.priceSlots, opts.page, opts.near, opts.dir);
  const cfg = { projectId: 'p', cars: Object.assign({}, opts.cars) };

  let fetched = null, fetches = 0;
  const win = { FH_CAT: opts.noCat ? undefined : CAT, FH_CFG: cfg };
  if (opts.storage) Object.defineProperty(win, 'sessionStorage', { get: opts.storage });
  if (opts.observer) win.IntersectionObserver = opts.observer;
  const sandbox = {
    window: win,
    document: built.doc,
    CustomEvent: function (name, init) { this.type = name; this.detail = (init || {}).detail; },
    fetch: function (url) {
      fetched = url;
      fetches += 1;
      return Promise.resolve({
        ok: opts.httpFail ? false : true,
        json: function () { return Promise.resolve({ documents: documents }); },
      });
    },
    console,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);

  // The script's work happens in a promise chain; two ticks is enough for
  // `fetch().then().then()`.
  return new Promise(function (resolve) {
    setImmediate(function () {
      setImmediate(function () {
        resolve({ grids: grids, cfg: cfg, sections: built.sections, url: fetched,
                  main: built.main, api: win.FH_CATALOGUE_API,
                  hiddenEvents: built.sent.filter(function (e) { return e.type === 'fh:fleet-hidden'; }),
                  fetches: function () { return fetches; },
                  statics: built.doc.querySelectorAll('[data-car]'),
                  prices: built.doc.querySelectorAll('[data-price-of]') });
      });
    });
  });
}

// ── ტესტები ───────────────────────────────────────────────────────────
const tests = [];
function test(name, fn) { tests.push([name, fn]); }

test('კატეგორიის მქონე მანქანა თავის განყოფილებაში ხვდება', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, p7: 230, p30: 200,
                         cat: 'suv', seats: 5, updatedAt: NOW }),
  ]);
  assert.ok(r.grids.suv.html.includes('Audi Q5'), 'SUV-ის ბადეში უნდა იყოს');
  assert.strictEqual(r.grids.economy.html, '', 'სხვაგან არ უნდა იყოს');
  assert.strictEqual(r.grids['*'].html, '', 'შემკრებში არ უნდა იყოს');
});

test('კატეგორიის გარეშე მოსული მანქანა არ ქრება', async () => {
  // ეს არის მთელი ცვლილების აზრი: მანქანა ვერსად ქრება.
  const r = await run([
    fsDocOf('jaguar-xf', { name: 'Jaguar XF', p1: 300, updatedAt: NOW }),
  ]);
  assert.ok(r.grids['*'].html.includes('Jaguar XF'));
  assert.strictEqual(r.sections['*'].hidden, false, 'განყოფილება უნდა გაიხსნას');
});

test('უცნობი კატეგორია გამოცნობის ნაცვლად შემკრებში ხვდება', async () => {
  const r = await run([
    fsDocOf('kia-ev6', { name: 'Kia EV6', p1: 200, cat: 'coupe', updatedAt: NOW }),
  ]);
  assert.ok(r.grids['*'].html.includes('Kia EV6'));
});

test('შემკრები დამალული რჩება, თუ არაფერი ჩაჯდა', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', updatedAt: NOW }),
  ]);
  assert.strictEqual(r.sections['*'].hidden, true, 'ცარიელი სათაური არ უნდა ჩანდეს');
});

test('სტატიკური ბარათი არ დუბლირდება', async () => {
  // ერთი მანქანა ორჯერ, ორი სხვადასხვა ფასით, კლიენტს ეუბნება რომ საიტს
  // არ ენდოს — ეს დაკარგულ ბარათზე უარესია.
  const r = await run([
    fsDocOf('toyota-prius', { name: 'Toyota Prius', p1: 75, cat: 'economy', updatedAt: NOW }),
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', updatedAt: NOW }),
  ], { staticCars: ['toyota-prius'] });
  assert.ok(!r.grids.economy.html.includes('Toyota Prius'), 'უკვე დახატულია');
  assert.ok(r.grids.suv.html.includes('Audi Q5'));
});

test('_probe მანქანად არ ითვლება', async () => {
  const r = await run([
    fsDocOf('_probe', { probe: true, p1: 1, updatedAt: NOW }),
  ]);
  assert.strictEqual(r.grids['*'].html, '');
});

test('_fees (სხვა ქალაქში დატოვების საფასური) მანქანად არ ითვლება', async () => {
  const r = await run([fsDocOf('_fees', { oneWayGel: 150, p1: 9, name: 'Fees', updatedAt: NOW })]);
  Object.keys(r.grids).forEach((k) => assert.strictEqual(r.grids[k].html, '', k));
  assert.ok(!('_fees' in (r.cfg.cars || {})));
});

test('თვეზე ძველი დოკუმენტი არ ჩნდება', async () => {
  // გაყიდული მანქანის მიტოვებული დოკუმენტი. საიტმა ის აღარ უნდა გაყიდოს.
  const r = await run([
    fsDocOf('sold-car', { name: 'Sold Car', p1: 100, cat: 'suv', updatedAt: OLD }),
  ]);
  assert.strictEqual(r.grids.suv.html, '');
});

test('retired დოკუმენტი ბარათს აღარ ხატავს', async () => {
  // 10. გაყიდული მანქანის საფლავის ქვა. აპი დოკუმენტს არ შლის და ძველი p1
  // მასში რჩება, updatedAt კი ახალია — ანუ ის სიახლისა და ფასის ყველა
  // შემოწმებას გადის. მხოლოდ `retired` აჩერებს.
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', retired: true,
                         updatedAt: NOW }),
  ]);
  assert.strictEqual(r.grids.suv.html, '', 'გაყიდული მანქანა ბარათად არ ჩანს');
  assert.ok(!r.cfg.cars['audi-q5'], 'ფასიც არ უნდა ჩაჯდეს ჯავშნის ფორმაში');
});

test('retired: false დოკუმენტი ჩვეულებრივად ჩნდება', async () => {
  // აპი ყოველ ცოცხალ დოკუმენტს `retired: false`-ს ატანს (რომ დაბრუნებულ
  // მანქანას ძველი ნიშანი არ დარჩეს). ეს ველი ბარათს ვერ დამალავს.
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', retired: false,
                         updatedAt: NOW }),
  ]);
  assert.ok(r.grids.suv.html.includes('Audi Q5'));
});

test('29 დღის დოკუმენტი ბარათად ჩანს, ფასი ფორმაში არ შედის', async () => {
  // 11. ბარათი ვიტრინაა: პატრონმა სამი დღე აპი არ გახსნა და ფლოტი არ უნდა
  // გაქრეს. ეს ობიექტი კი ჯავშნის ფორმის ფასის წყაროა, და booking.js 72
  // საათზე ძველ დოკუმენტს არ ენდობა — მისი ფასი აქ რომ შესულიყო, რასაც
  // იქ ვუარყოფთ, ფორმაში მაინც მოხვდებოდა.
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, p7: 230, p30: 200, dep: 800,
                         cat: 'suv', updatedAt: new Date(Date.now() - 29 * 24 * 3600 * 1000).toISOString() }),
  ]);
  assert.ok(r.grids.suv.html.includes('Audi Q5'), 'ბარათი უნდა ჩანდეს');
  assert.ok(!r.cfg.cars['audi-q5'], 'ფასი ჯავშნის ფორმაში არ უნდა მოხვდეს');
  // ბარათზე დაბეჭდილი რიცხვი კლიენტისთვის შეთავაზებაა. ფორმა ამ მანქანას არ
  // ითვლის, ამიტომ ბარათიც ფასს არ ასახელებს — ერთი მანქანა ორ პასუხს არ იძლევა.
  assert.ok(!r.grids.suv.html.includes('₾'), 'ძველი ფასი ბარათზე არ იბეჭდება: ' + r.grids.suv.html);
  assert.ok(!r.grids.suv.html.includes('250'), 'p1 ბარათზე არ ჩანს');
  assert.ok(!r.grids.suv.html.includes('230') && !r.grids.suv.html.includes('200'), 'ზოლები არ ჩანს');
  assert.ok(!r.grids.suv.html.includes('data-price'), 'data-price ანალიტიკაში არ გადადის');
  assert.ok(r.grids.suv.html.includes('data-booking-open'), 'ღილაკი მუშაობს');
});

test('31 დღის დოკუმენტი არც ბარათად ჩანს და არც ფასად შედის', async () => {
  // 12. თვეზე მეტი დუმილი = მიტოვებული დოკუმენტი.
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv',
                         updatedAt: new Date(Date.now() - 31 * 24 * 3600 * 1000).toISOString() }),
  ]);
  assert.strictEqual(r.grids.suv.html, '');
  assert.ok(!r.cfg.cars['audi-q5']);
});

test('72 საათზე ახალი დოკუმენტი ჯერ კიდევ ჩაჯდება', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv',
                         updatedAt: new Date(Date.now() - 60 * 3600 * 1000).toISOString() }),
  ]);
  assert.ok(r.grids.suv.html.includes('Audi Q5'));
  assert.strictEqual(r.cfg.cars['audi-q5'].p1, 250);
  assert.ok(r.grids.suv.html.includes('250 ₾'), 'ფორმა ფასს ითვლის — ბარათიც ასახელებს');
});

test('ნულოვანი ფასი შეთავაზებად არ იქცევა', async () => {
  const r = await run([
    fsDocOf('broken', { name: 'Broken', p1: 0, cat: 'suv', updatedAt: NOW }),
  ]);
  assert.strictEqual(r.grids.suv.html, '');
});

test('შეუვსებელი ველი არ იბეჭდება', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', updatedAt: NOW }),
  ]);
  const h = r.grids.suv.html;
  assert.ok(h.includes('Audi Q5'));
  assert.ok(!h.includes('0 ადგილი'), '„0 ადგილი" მანქანას გამოუსადეგარად აჩვენებს');
  assert.ok(!h.includes('undefined'), 'undefined ვერასდროს გავა კლიენტთან');
  assert.ok(!h.includes('კლირენსი'), 'შეუვსებელი კლირენსი არ უნდა ეწეროს');
});

test('ელექტრო გარბენს წერს და ხარჯს — არა', async () => {
  const r = await run([
    fsDocOf('tesla-model-x', { name: 'Tesla Model X', p1: 400, cat: 'suv',
                               fuel: 'electric', range: 350, l100: 8.5,
                               updatedAt: NOW }),
  ]);
  const h = r.grids.suv.html;
  assert.ok(h.includes('350 კმ'), 'გარბენი უნდა ეწეროს');
  assert.ok(h.includes('ელექტრო'));
  assert.ok(!h.includes('8.5'), 'ელექტრომობილს ლიტრი არ აქვს');
});

test('ბენზინიანი ხარჯს წერს', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', fuel: 'petrol',
                         engine: 2.0, l100: 9.5, clear: 200, seats: 5, bags: 3,
                         updatedAt: NOW }),
  ]);
  const h = r.grids.suv.html;
  assert.ok(h.includes('5 ადგილი'));
  assert.ok(h.includes('2 ბენზინი') || h.includes('2.0 ბენზინი'));
  assert.ok(h.includes('9.5 ლ / 100 კმ'));
  assert.ok(h.includes('კლირენსი 200 მმ'));
  assert.ok(h.includes('3 ჩემოდანი'));
});

test('ჯავშნის ფასი FH_CFG-ში ჩაჯდება', async () => {
  // ამის გარეშე ღილაკი გაიხსნება და 0 ₾-ს დათვლის — ჯავშანშიც ნული ჩაიწერება.
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, p7: 230, p30: 200, dep: 800,
                         cat: 'suv', updatedAt: NOW }),
  ]);
  // `deepStrictEqual` compares prototypes, and this object was built inside
  // the vm's own realm — so it is compared field by field instead.
  assert.deepStrictEqual(
    Object.assign({}, r.cfg.cars['audi-q5']),
    { p1: 250, p7: 230, p30: 200, dep: 800 },
  );
});

test('ზოლების გარეშე მოსული დოკუმენტი ფასს არ ანულებს', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', updatedAt: NOW }),
  ]);
  const c = r.cfg.cars['audi-q5'];
  assert.strictEqual(c.p7, 250, 'p7 უნდა დაბრუნდეს p1-ზე, არა ნულზე');
  assert.strictEqual(c.p30, 250);
});

test('სახელიდან HTML ვერ გადის', async () => {
  // მოდელის სახელს პატრონი წერს. ერთი დღე ვინმე <script>-ს ჩაწერს.
  const r = await run([
    fsDocOf('x', { name: '<img src=x onerror=alert(1)>', p1: 100, cat: 'suv',
                   updatedAt: NOW }),
  ]);
  assert.ok(!r.grids.suv.html.includes('<img src=x'), 'უნდა იყოს escape-ული');
  assert.ok(r.grids.suv.html.includes('&lt;img'));
});

test('ფასი ისევე იწერება, როგორც სტატიკურ ბარათზე', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', updatedAt: NOW }),
  ]);
  // 250 / 2.6125 = 95.7 → უახლოეს 10-ზე = 100
  assert.ok(r.grids.suv.html.includes('250 ₾ · ≈ $100'), r.grids.suv.html.slice(0, 300));
});

test('FH_CAT-ის გარეშე საერთოდ არ ირთვება', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 250, cat: 'suv', updatedAt: NOW }),
  ], { noCat: true });
  assert.strictEqual(r.url, null, 'გვერდი, რომელსაც კატალოგი არ სჭირდება, არაფერს ითხოვს');
});

test('უპასუხო Firestore გვერდს არ ტეხს', async () => {
  const r = await run([], { httpFail: true });
  assert.strictEqual(r.grids.suv.html, '');
  assert.strictEqual(r.sections['*'].hidden, true);
});

test('იაფიდან ძვირისკენ', async () => {
  const r = await run([
    fsDocOf('b-car', { name: 'Bcar', p1: 300, cat: 'suv', updatedAt: NOW }),
    fsDocOf('a-car', { name: 'Acar', p1: 100, cat: 'suv', updatedAt: NOW }),
  ]);
  assert.ok(r.grids.suv.html.indexOf('Acar') < r.grids.suv.html.indexOf('Bcar'));
});

/* ── 13–16: სტატიკური ბარათის ფასი ცოცხალ დოკუმენტს მიჰყვება ──────────
   YAML-ში ჩაწერილი მანქანის ბარათი deploy-ის დღის ფასს ბეჭდავდა, ფორმა კი
   იმავე მანქანაზე აპის ფასს ითვლიდა — ერთ გვერდზე ორი ფასი. ბარათზე
   ფასი იმავე 72-საათიანი ფანჯრით უნდა იცვლებოდეს, რომლითაც ფორმაში. */

function slots(slug) {
  return [
    { slug: slug, key: 'p1', text: '130 ₾ · ≈ $50 <small>/ დღე</small>' },
    { slug: slug, key: 'tiers', text: '7–29: 117 ₾ · ≈ $40 · 30+: 98 ₾ · ≈ $40' },
    { slug: slug, key: 'p7', text: '117 ₾ · ≈ $40' },
    { slug: slug, key: 'p30', text: '98 ₾ · ≈ $40' },
    { slug: slug, key: 'dep', text: '600 ₾ · ≈ $230' },
  ];
}
function slot(r, key) { return r.prices.filter(function (e) { return e.attrs['data-price-key'] === key; })[0]; }

test('ახალი დოკუმენტი სტატიკური ბარათის ფასს ცვლის და ფორმასაც იმავეს აძლევს', async () => {
  const r = await run([
    fsDocOf('hyundai-tucson', { name: 'Hyundai Tucson', p1: 100, p7: 90, p30: 80, dep: 500, updatedAt: NOW }),
  ], { staticCars: ['hyundai-tucson'], priceSlots: slots('hyundai-tucson') });
  assert.strictEqual(slot(r, 'p1').innerHTML, '100 ₾ · ≈ $40 <small>/ დღე</small>');
  assert.strictEqual(slot(r, 'tiers').textContent, '7–29: 90 ₾ · ≈ $30 · 30+: 80 ₾ · ≈ $30');
  assert.strictEqual(slot(r, 'p7').textContent, '90 ₾ · ≈ $30');
  assert.strictEqual(slot(r, 'p30').textContent, '80 ₾ · ≈ $30');
  assert.strictEqual(slot(r, 'dep').textContent, '500 ₾ · ≈ $190');
  assert.strictEqual(r.statics[0].dataset.price, '100', 'ანალიტიკის data-price-იც');
  assert.deepStrictEqual({ ...r.cfg.cars["hyundai-tucson"] }, { p1: 100, p7: 90, p30: 80, dep: 500 });
  assert.ok(!r.grids.economy.html.includes('Tucson') && !r.grids['*'].html.includes('Tucson'), 'ბარათი არ დუბლირდება');
});

test('ნულოვანი დეპოზიტი ბარათზე ჩაშენებულს არ შლის — ფორმაც ასე იქცევა', async () => {
  const r = await run([
    fsDocOf('hyundai-tucson', { name: 'Hyundai Tucson', p1: 100, p7: 100, p30: 100, dep: 0, updatedAt: NOW }),
  ], { staticCars: ['hyundai-tucson'], priceSlots: slots('hyundai-tucson') });
  assert.strictEqual(slot(r, 'dep').textContent, '600 ₾ · ≈ $230');
  assert.strictEqual(slot(r, 'tiers').textContent, '', 'ერთი ფასი — ვადიანი ხაზი ცარიელდება');
});

test('72 საათზე ძველი დოკუმენტი სტატიკურ ბარათს არ ეხება', async () => {
  const fourDays = new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString();
  const r = await run([
    fsDocOf('hyundai-tucson', { name: 'Hyundai Tucson', p1: 100, updatedAt: fourDays }),
  ], { staticCars: ['hyundai-tucson'], priceSlots: slots('hyundai-tucson') });
  assert.strictEqual(slot(r, 'p1').innerHTML, '130 ₾ · ≈ $50 <small>/ დღე</small>');
  assert.strictEqual(r.cfg.cars['hyundai-tucson'], undefined);
});

test('ბადის გარეშე გვერდზეც (მანქანის გვერდი, მთავარი) ფასი იცვლება', async () => {
  const r = await run([
    fsDocOf('hyundai-tucson', { name: 'Hyundai Tucson', p1: 100, updatedAt: NOW }),
  ], { categories: [], staticCars: ['hyundai-tucson'], priceSlots: slots('hyundai-tucson') });
  assert.ok(r.url, 'უნდა წაიკითხოს');
  assert.strictEqual(slot(r, 'p1').innerHTML, '100 ₾ · ≈ $40 <small>/ დღე</small>');
});

/* ── 17–19: ხელით ჩაწერილი დოკუმენტი (webAt ≥ updatedAt) არ ლპება ────────
   პატრონის ხელით დაწერილი ფასი YAML-ის მსგავსად მუდმივია — სანამ ტელეფონი
   არ გადაწერს (ის მხოლოდ updatedAt-ს წერს, webAt ძველი რჩება) ან პატრონი
   თვითონ არ შეცვლის. retired მაინც მალავს. */
const OLD5D = new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString();
const OLD6D = new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString();

test('ხელით ჩაწერილი ფასი 72 საათის მერეც ბარათსა და ფორმას ეძლევა', async () => {
  const r = await run([
    fsDocOf('hyundai-tucson', { name: 'Hyundai Tucson', p1: 120, updatedAt: OLD5D, webAt: OLD5D }),
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 130, cat: 'suv', updatedAt: OLD5D, webAt: OLD5D }),
  ], { staticCars: ['hyundai-tucson'], priceSlots: slots('hyundai-tucson') });
  assert.strictEqual(slot(r, 'p1').innerHTML, '120 ₾ · ≈ $50 <small>/ დღე</small>');
  assert.strictEqual(r.cfg.cars['hyundai-tucson'].p1, 120);
  assert.ok(r.grids.suv.html.includes('130 ₾'), 'ხელით დამატებული მანქანის ბარათი ფასიანია');
});

test('ტელეფონმა გადაწერა — ხელის ნიშანი აღარ მოქმედებს, ძველი ფასი არ ენდობა', async () => {
  const r = await run([
    fsDocOf('hyundai-tucson', { name: 'Hyundai Tucson', p1: 120, updatedAt: OLD5D, webAt: OLD6D }),
  ], { staticCars: ['hyundai-tucson'], priceSlots: slots('hyundai-tucson') });
  assert.strictEqual(slot(r, 'p1').innerHTML, '130 ₾ · ≈ $50 <small>/ დღე</small>');
  assert.strictEqual(r.cfg.cars['hyundai-tucson'], undefined);
});

test('დამალული ხელით — retired ხელის ნიშანზე მაღლა დგას', async () => {
  const r = await run([
    fsDocOf('audi-q5', { name: 'Audi Q5', p1: 130, cat: 'suv', retired: true, updatedAt: NOW, webAt: NOW }),
  ]);
  assert.strictEqual(r.grids.suv.html, '');
});

test('დამალული YAML მანქანა: სტატიკური ბარათი იმალება, ფასი ფორმას არ ეძლევა', async () => {
  // პანელიდან „საიტზე" გამორთული მანქანა, რომელსაც YAML გვერდი აქვს: ბარათი
  // HTML-შია ჩაშენებული, ამიტომ მას სკრიპტმა უნდა დაუმალოს — თორემ პანელის
  // ჩასწორება საიტმა ჩუმად უგულებელყო.
  const r = await run([
    fsDocOf('hyundai-tucson', { name: 'Hyundai Tucson', p1: 100, retired: true, updatedAt: NOW, webAt: NOW }),
  ], { staticCars: ['hyundai-tucson'], priceSlots: slots('hyundai-tucson') });
  assert.strictEqual(r.statics[0].hidden, true);
  assert.strictEqual(r.cfg.cars['hyundai-tucson'], undefined);
  assert.strictEqual(slot(r, 'p1').innerHTML, '130 ₾ · ≈ $50 <small>/ დღე</small>');
});

/* ── 20: ნდობის წესი, თითო სტრიქონი ცალკე ─────────────────────────────── */
const HOUR = 3600 * 1000;
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const PRICE_MS = 72 * HOUR, CARD_MS = 30 * 24 * HOUR;
const ON = { phoneLive: true };
const phone = (ms, more) => Object.assign({ name: 'Audi Q5', p1: 250, cat: 'suv', updatedAt: ago(ms) }, more);
const hand = (ms, more) => Object.assign(phone(ms), { webAt: ago(ms) }, more);
const tucson = { staticCars: ['hyundai-tucson'], priceSlots: slots('hyundai-tucson') };
const BUILT_P1 = '130 ₾ · ≈ $50 <small>/ დღე</small>';

test('fresh/manual ექსპორტია და DOM-ის გარეშეც იტვირთება', async () => {
  const r = await run([], { noCat: true });
  assert.strictEqual(typeof r.api.fresh, 'function');
  assert.strictEqual(typeof r.api.manual, 'function');
});

test('წესი: ხელით ჩაწერილი ყოველთვის მოქმედებს', async () => {
  const { fresh, manual } = (await run([])).api;
  const old = hand(400 * 24 * HOUR);
  assert.strictEqual(manual(old), true);
  [ON, { phoneLive: false }, null, undefined].forEach((s) => {
    assert.strictEqual(fresh(old, PRICE_MS, s), true, JSON.stringify(s));
  });
  assert.strictEqual(manual(phone(0)), false, 'webAt არ არის');
  assert.strictEqual(manual(phone(0, { webAt: ago(HOUR) })), false, 'ტელეფონმა გადაწერა');
  assert.strictEqual(manual(hand(0, { webAt: 'გუშინ' })), false, 'webAt თარიღი არ არის');
  assert.strictEqual(manual({ webAt: ago(0) }), false, 'updatedAt არ არის');
  const r = await run([fsDocOf('audi-q5', old)], { settings: null });
  assert.ok(r.grids.suv.html.includes('250 ₾'));
});

test('წესი: ტელეფონი + ჩართული + 71 სთ ⇒ ფასი', async () => {
  const r = await run([fsDocOf('audi-q5', phone(71 * HOUR))]);
  assert.strictEqual(r.api.fresh(phone(71 * HOUR), PRICE_MS, ON), true);
  assert.ok(r.grids.suv.html.includes('250 ₾'));
  assert.strictEqual(r.cfg.cars['audi-q5'].p1, 250);
});

test('წესი: ტელეფონი + ჩართული + 73 სთ ⇒ ბარათი უფასოდ', async () => {
  const r = await run([fsDocOf('audi-q5', phone(73 * HOUR))]);
  assert.strictEqual(r.api.fresh(phone(73 * HOUR), PRICE_MS, ON), false);
  assert.strictEqual(r.api.fresh(phone(73 * HOUR), CARD_MS, ON), true);
  assert.ok(r.grids.suv.html.includes('Audi Q5') && !r.grids.suv.html.includes('₾'));
  assert.strictEqual(r.cfg.cars['audi-q5'], undefined);
});

test('წესი: ტელეფონი + ჩართული + 31 დღე ⇒ არაფერი', async () => {
  const r = await run([fsDocOf('audi-q5', phone(31 * 24 * HOUR))]);
  assert.strictEqual(r.api.fresh(phone(31 * 24 * HOUR), CARD_MS, ON), false);
  assert.strictEqual(r.grids.suv.html, '');
});

async function phoneIgnored(settings) {
  const r = await run([
    fsDocOf('audi-q5', phone(0)),
    fsDocOf('jaguar-xf', { name: 'Jaguar XF', p1: 300, updatedAt: ago(0) }),
    fsDocOf('hyundai-tucson', { name: 'Hyundai Tucson', p1: 100, updatedAt: ago(0) }),
  ], Object.assign({ settings: settings }, tucson));
  assert.strictEqual(r.api.fresh(phone(0), PRICE_MS, settings), false);
  assert.strictEqual(r.api.fresh(phone(0), CARD_MS, settings), false);
  assert.strictEqual(r.grids.suv.html, '', 'ბარათი არ ჩნდება');
  assert.strictEqual(r.grids['*'].html, '');
  assert.strictEqual(r.sections['*'].hidden, true);
  assert.strictEqual(slot(r, 'p1').innerHTML, BUILT_P1, 'ფასი ჩაშენებულია');
  assert.strictEqual(Object.keys(r.cfg.cars).length, 0, 'ფორმასაც არაფერი ეძლევა');
}

test('წესი: ტელეფონი + გამორთული ⇒ არაფერი იცვლება', () => phoneIgnored({ phoneLive: false }));
test('წესი: `_settings` არ არსებობს ⇒ გამორთული', () => phoneIgnored(null));
test('წესი: `_settings` ველის გარეშე ⇒ გამორთული', () => phoneIgnored({ note: 'x' }));
test('წესი: phoneLive: "true" (ტექსტი) ⇒ გამორთული', () => phoneIgnored({ phoneLive: 'true' }));

test('წესი: დამალული ხელით ⇒ იმალება, თუნდაც ტელეფონი გამორთული იყოს', async () => {
  const r = await run([fsDocOf('hyundai-tucson', hand(90 * 24 * HOUR, { retired: true }))],
    Object.assign({ settings: null }, tucson));
  assert.strictEqual(r.api.fresh(hand(0, { retired: true }), PRICE_MS, null), false);
  assert.strictEqual(r.statics[0].hidden, true);
});

test('წესი: დამალული ტელეფონით + გამორთული ⇒ არ იმალება; ჩართული ⇒ იმალება', async () => {
  const docs = [fsDocOf('hyundai-tucson', phone(0, { retired: true }))];
  const off = await run(docs, Object.assign({ settings: null }, tucson));
  assert.strictEqual(off.statics[0].hidden, false);
  const on = await run(docs, tucson);
  assert.strictEqual(on.statics[0].hidden, true);
});

test('_settings მანქანად არასოდეს იქცევა', async () => {
  const r = await run([], { settings: { phoneLive: true, name: 'S', p1: 5, updatedAt: ago(0), webAt: ago(0) } });
  assert.strictEqual(r.grids['*'].html, '');
});

/* ── 21: slug-ის დაწერილობა ───────────────────────────────────────────── */

test('"Toyota_Corolla " და toyota-corolla ერთი მანქანაა', async () => {
  const r = await run([fsDocOf('Toyota_Corolla ', { name: 'toyota corolla', p1: 70, updatedAt: ago(0) })],
    { staticCars: ['toyota-corolla'], priceSlots: slots('toyota-corolla') });
  assert.strictEqual(slot(r, 'p1').innerHTML, '70 ₾ · ≈ $30 <small>/ დღე</small>');
  assert.strictEqual(r.cfg.cars['toyota-corolla'].p1, 70, 'ფორმა საიტის slug-ით ითვლის');
  assert.strictEqual(r.grids['*'].html, '', 'მეორე ბარათი არ ჩნდება');
});

test('"toyota corola" სხვა მანქანაა — გამოცნობა არ ხდება', async () => {
  const r = await run([fsDocOf('toyota corola', { name: 'toyota corola', p1: 70, updatedAt: ago(0) })],
    { staticCars: ['toyota-corolla'], priceSlots: slots('toyota-corolla') });
  assert.strictEqual(slot(r, 'p1').innerHTML, BUILT_P1);
  assert.ok(r.grids['*'].html.includes('toyota corola'));
});

test('ერთ მანქანაზე ორი დოკუმენტი: ხელით ჩაწერილი იმარჯვებს, მერე ზუსტი slug', async () => {
  const opts = { staticCars: ['toyota-corolla'], priceSlots: slots('toyota-corolla') };
  const exact = (more) => fsDocOf('toyota-corolla', Object.assign({ p1: 90, updatedAt: ago(HOUR) }, more));
  const loose = (more) => fsDocOf('Toyota Corolla', Object.assign({ p1: 70, updatedAt: ago(HOUR) }, more));
  for (const flip of [(a) => a, (a) => a.reverse()]) {
    let r = await run(flip([loose(), exact()]), opts);
    assert.strictEqual(r.cfg.cars['toyota-corolla'].p1, 90);
    r = await run(flip([loose({ webAt: ago(HOUR - 1000) }), exact()]), opts);
    assert.strictEqual(r.cfg.cars['toyota-corolla'].p1, 70);
  }
});

test('ორი უგვერდო დოკუმენტი ერთი მანქანისა ერთ ბარათს ხატავს', async () => {
  const a = fsDocOf('Kia_EV6', { name: 'Kia EV6 old', p1: 200, updatedAt: ago(5 * HOUR) });
  const b = fsDocOf('kia ev6', { name: 'Kia EV6 new', p1: 210, updatedAt: ago(HOUR) });
  for (const docs of [[a, b], [b, a]]) {
    const r = await run(docs);
    assert.strictEqual((r.grids['*'].html.match(/<article/g) || []).length, 1);
    assert.ok(r.grids['*'].html.includes('Kia EV6 new'));
    assert.strictEqual(r.cfg.cars['kia ev6'].p1, 210);
    assert.ok(!r.cfg.cars['Kia_EV6']);
  }
  // უფრო ახალი „მოხსნილია" — ბარათი აღარ არის.
  const gone = await run([a, fsDocOf('kia ev6', { name: 'Kia', p1: 210, retired: true, updatedAt: ago(HOUR) })]);
  assert.strictEqual(gone.grids['*'].html, '');
});

test('საიტის მანქანის ორი დაწერილობა: ძველი ზუსტი დოკუმენტი ახალს ვერ ფარავს', async () => {
  const opts = { staticCars: ['toyota-corolla'], priceSlots: slots('toyota-corolla') };
  const r = await run([fsDocOf('toyota-corolla', { p1: 90, updatedAt: ago(100 * HOUR) }), fsDocOf('Toyota Corolla', { p1: 70, updatedAt: ago(HOUR) })], opts);
  assert.strictEqual(r.cfg.cars['toyota-corolla'].p1, 70);
});

/* ── 22: Firestore ყოველ ნახვაზე არ იკითხება ──────────────────────────── */

function memoryStorage() {
  const m = {};
  return { m: m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } };
}

test('5 წუთში მეორე გახსნა fetch-ს არ აკეთებს და იმავეს ხატავს; მერე ისევ კითხულობს', async () => {
  const st = memoryStorage();
  const docs = [fsDocOf('audi-q5', phone(0))];
  const a = await run(docs, { storage: () => st });
  assert.strictEqual(a.fetches(), 1);
  const saved = JSON.parse(st.m['rentup.fleet.v1']);
  assert.ok(Math.abs(Date.now() - saved.at) < 5000);
  assert.strictEqual(saved.docs.length, 2);

  const b = await run([], { storage: () => st });
  assert.strictEqual(b.fetches(), 0, 'მეორე ნახვა Firestore-ს არ ეხება');
  assert.ok(b.grids.suv.html.includes('Audi Q5'));

  for (const at of [Date.now() - 5 * 60 * 1000 - 1, Date.now() + HOUR]) {
    st.m['rentup.fleet.v1'] = JSON.stringify({ at: at, docs: saved.docs });
    const c = await run(docs, { storage: () => st });
    assert.strictEqual(c.fetches(), 1, 'ვადაგასული ან მომავლის ჩანაწერი არ ითვლება');
  }
});

test('წარუმატებელი პასუხი არ ინახება', async () => {
  const st = memoryStorage();
  await run([], { storage: () => st, httpFail: true });
  assert.strictEqual(st.m['rentup.fleet.v1'], undefined);
});

test('sessionStorage, რომელიც ისვრის, კითხვას არ აჩერებს', async () => {
  const boom = () => { throw new Error('SecurityError'); };
  const broken = [boom, () => ({ getItem: boom, setItem: boom }),
                  () => ({ getItem: () => '{გატეხილი', setItem: boom })];
  for (const storage of broken) {
    const r = await run([fsDocOf('audi-q5', phone(0))], { storage: storage });
    assert.strictEqual(r.fetches(), 1);
    assert.ok(r.grids.suv.html.includes('Audi Q5'));
  }
});

test('სანამ ბარათი ახლოს არ არის, Firestore არ იკითხება', async () => {
  let io = null;
  function Observer(cb, o) { io = this; this.cb = cb; this.o = o; this.seen = []; }
  Observer.prototype.observe = function (el) { this.seen.push(el); };
  Observer.prototype.disconnect = function () { this.off = true; };
  const r = await run([fsDocOf('hyundai-tucson', { p1: 100, updatedAt: ago(0) })],
    Object.assign({ observer: Observer, categories: [] }, tucson));
  assert.strictEqual(r.fetches(), 0);
  assert.strictEqual(io.o.rootMargin, '600px 0px');
  assert.ok(io.seen.length > 0);
  const settle = () => new Promise((ok) => setImmediate(() => setImmediate(ok)));
  io.cb([{ isIntersecting: false }]);
  await settle();
  assert.strictEqual(r.fetches(), 0);
  io.cb([{ isIntersecting: false }, { isIntersecting: true }]);
  io.cb([{ isIntersecting: true }]);
  await settle();
  assert.strictEqual(r.fetches(), 1, 'ერთხელ და მხოლოდ ერთხელ');
  assert.strictEqual(io.off, true);
  assert.strictEqual(slot(r, 'p1').innerHTML, '100 ₾ · ≈ $40 <small>/ დღე</small>');
});

/* ── 23: ცოცხალი ბარათი სტატიკურს ჰგავს და მის მერე დგას ───────────────── */

test('ადგილსაკავებელი სტატიკურისაა: კატეგორიის ბარათი იმავე ფირფიტას იღებს', async () => {
  const r = await run([
    fsDocOf('audi-q5', phone(0)),
    fsDocOf('jaguar-xf', { name: 'Jaguar XF', p1: 300, updatedAt: ago(0) }),
  ]);
  assert.ok(r.grids.suv.html.includes('<b>suv</b>'), 'კატეგორიის ფირფიტა');
  assert.ok(r.grids['*'].html.includes('<div class="car-plate" role="presentation"><svg'));
  assert.ok(!r.grids['*'].html.includes('<b>'), 'უცნობ კატეგორიას სახელი არ ეგონება');
  assert.ok(!r.grids.suv.html.includes('ph-none') && !r.grids['*'].html.includes('ph-none'));
});

test('„სხვა ავტომობილები" სტატიკური განყოფილებების მერე გადადის', async () => {
  const r = await run([fsDocOf('jaguar-xf', { name: 'Jaguar XF', p1: 300, updatedAt: ago(0) })]);
  const at = (k) => r.main.order.indexOf(r.sections[k]);
  ['economy', 'suv', 'business'].forEach((k) => assert.ok(at(k) < at('*'), k));
});

/* ── 24: `web` შრე — პანელის ჩანაწერი, რომელსაც ტელეფონი ვერ ეხება ─────── */
const DAY = 24 * HOUR;
/* ტელეფონმა webAgo-ზე ადრე ან გვიან გამოაქვეყნა 100 ₾; პანელში 120 ₾ წერია. */
const both = (phoneAgo, webAgo, web, top) => fsDocOf('hyundai-tucson', Object.assign({ name: 'X', p1: 100, retired: false, updatedAt: ago(phoneAgo) }, top,
  { web: Object.assign({ name: 'Hyundai Tucson', p1: 120, p7: 110, p30: 90, dep: 550, retired: false, at: ago(webAgo), by: 'a@b.c' }, web) }));
const off = (more) => Object.assign({ settings: null }, tucson, more);

test('web + გამორთული ⇒ ხელით ჩაწერილი, თუნდაც ტელეფონმა მერე გამოაქვეყნოს', async () => {
  const r = await run([both(0, 40 * DAY)], off());
  assert.ok(slot(r, 'p1').innerHTML.startsWith('120 ₾'), slot(r, 'p1').innerHTML);
  assert.deepStrictEqual(Object.assign({}, r.cfg.cars['hyundai-tucson']), { p1: 120, p7: 110, p30: 90, dep: 550 });
});

test('web + ჩართული + ტელეფონი ახალი ⇒ ტელეფონის ფასი 72 სთ, მერე ჩაშენებული', async () => {
  let r = await run([both(HOUR, 2 * HOUR)], tucson);
  assert.ok(slot(r, 'p1').innerHTML.startsWith('100 ₾'));
  r = await run([both(73 * HOUR, 90 * HOUR)], tucson);
  assert.strictEqual(slot(r, 'p1').innerHTML, BUILT_P1);
});

test('web + ჩართული + ტელეფონი ძველი ⇒ ხელით ჩაწერილი', async () => {
  const r = await run([both(50 * DAY, 40 * DAY)], tucson);
  assert.ok(slot(r, 'p1').innerHTML.startsWith('120 ₾'));
});

test('მხოლოდ web (პანელში შექმნილი მანქანა) ⇒ ბარათი ორივე მდგომარეობაში', async () => {
  const doc = fsDocOf('audi-q5', { web: { name: 'Audi Q5', cat: 'suv', p1: 140, seats: 5, at: ago(400 * DAY) } });
  for (const settings of [null, ON]) {
    const r = await run([doc], { settings });
    assert.ok(r.grids.suv.html.includes('140 ₾') && r.grids.suv.html.includes('5 ადგილი'));
    assert.strictEqual(r.cfg.cars['audi-q5'].p1, 140);
  }
});

test('web.retired + გამორთული ⇒ დამალული რჩება ტელეფონის გამოქვეყნების მერეც; ჩართული ⇒ ტელეფონი აბრუნებს', async () => {
  const doc = both(0, DAY, { retired: true });
  assert.strictEqual((await run([doc], off())).statics[0].hidden, true);
  assert.strictEqual((await run([doc], tucson)).statics[0].hidden, false);
});

test('web, რომელსაც at არ აქვს ან გატეხილია ⇒ თითქოს არ არსებობდეს', async () => {
  for (const at of ['', 'გუშინ']) {
    const r = await run([both(0, 0, { at })], off());
    assert.strictEqual(slot(r, 'p1').innerHTML, BUILT_P1);
  }
});

test('web-ის ფორმაში ტელეფონის ველი არ ერევა', async () => {
  const doc = fsDocOf('audi-q5', { name: 'phone name', year: 2014, p1: 1, updatedAt: ago(0), web: { name: 'Audi Q5', cat: 'suv', p1: 140, at: ago(DAY) } });
  const r = await run([doc], { settings: null });
  assert.ok(r.grids.suv.html.includes('Audi Q5') && !r.grids.suv.html.includes('2014'));
});

test('ქეშირებულ სიაშიც web მოქმედებს', async () => {
  const st = memoryStorage();
  await run([both(0, DAY)], off({ storage: () => st }));
  const r = await run([], off({ storage: () => st }));
  assert.strictEqual(r.fetches(), 0);
  assert.ok(slot(r, 'p1').innerHTML.startsWith('120 ₾'));
});

/* ── 25: დამალული მანქანის საკუთარი გვერდი ────────────────────────────── */
const GONE = {
  en: 'This car is currently unavailable.', ka: 'ეს მანქანა ამჟამად მიუწვდომელია.', ru: 'Этот автомобиль сейчас недоступен.',
  he: 'הרכב הזה אינו זמין כרגע.', ar: 'هذه السيارة غير متاحة حاليًا.', fa: 'این خودرو در حال حاضر در دسترس نیست.',
};
const CARS = () => ({ 'hyundai-tucson': { p1: 130 }, 'bmw-5-series': { p1: 310 } });
async function carPage(lang, docs, settings) {
  const page = makeCarPage('hyundai-tucson', lang);
  const r = await run(docs, { page, settings, categories: [], priceSlots: slots('hyundai-tucson'), cars: CARS() });
  return Object.assign(r, { page });
}
const hiddenDoc = both(0, DAY, { retired: true });

test('დამალული მანქანის გვერდი: დაჯავშნის ღილაკები ქრება, ექვსივე ენაზე წერია რატომ, მანქანების ბმულით', async () => {
  for (const lang of Object.keys(GONE)) {
    const { page } = await carPage(lang, [hiddenDoc], null);
    assert.ok(page.price.removed && page.cta.removed, 'ღილაკი, ან ბლოკი, რომელშიც ის დგას');
    assert.ok(!page.other.removed && 'data-booking-open' in page.other.attrs, 'სხვა მანქანის ღილაკი რჩება');
    assert.strictEqual((page.detail.html.match(/class="car-gone"/g) || []).length, 1);
    assert.ok(page.detail.html.includes(GONE[lang]), lang);
    assert.ok(page.detail.html.includes('<a href="/' + lang + '/fleet/">NAV &lt;b&gt;</a>'), page.detail.html);
  }
});

test('დამალული მანქანის გვერდი: ქვედა ზოლი ჩვეულებრივი ბმული ხდება, FH_CFG.cars მას აღარ გვთავაზობს', async () => {
  const { page, cfg } = await carPage('ka', [hiddenDoc], null);
  assert.ok(!page.bar.removed);
  assert.deepStrictEqual(Object.keys(page.bar.attrs), ['href']);
  assert.deepStrictEqual(Object.keys(cfg.cars), ['bmw-5-series']);
});

function untouched(r) {
  assert.ok(![r.page.hero, r.page.price, r.page.cta].some((e) => e.removed));
  assert.strictEqual(r.page.detail.html, '');
  assert.ok('data-booking-open' in r.page.bar.attrs && r.page.bar.attrs['data-car'] === 'hyundai-tucson');
  assert.ok(r.cfg.cars['hyundai-tucson']);
}
test('მანქანის გვერდი უცვლელია, როცა მანქანა დამალული არ არის', async () => {
  untouched(await carPage('ka', [], null));
  untouched(await carPage('ka', [both(0, DAY)], null));
  untouched(await carPage('ka', [both(0, DAY, { retired: true })], ON));   /* ტელეფონმა მერე დააბრუნა */
});
test('მანქანის გვერდი უცვლელია: ტელეფონით მოხსნილი, phoneLive გამორთული', async () => {
  untouched(await carPage('ka', [fsDocOf('hyundai-tucson', phone(0, { retired: true }))], null));
});
test('ტელეფონით მოხსნილი, phoneLive ჩართული ⇒ გვერდიც მიუწვდომელს ამბობს', async () => {
  const { page } = await carPage('ka', [fsDocOf('hyundai-tucson', phone(0, { retired: true }))], ON);
  assert.ok(page.detail.html.includes(GONE.ka));
});

test('დამალული მანქანა FH_CFG.cars-იდან იმ გვერდზეც ქრება, სადაც მისი ბარათი არ არის', async () => {
  const r = await run([both(0, DAY, { retired: true })], { settings: null, staticCars: ['bmw-5-series'], categories: [], priceSlots: slots('bmw-5-series'), cars: CARS() });
  assert.deepStrictEqual(Object.keys(r.cfg.cars), ['bmw-5-series']);
});

/* ── 26: `stop-card` გვერდები და დამგეგმავი ─────────────────────────────── */

/* build.py-ს `_car_card`: ბარათი განყოფილებაში. `more` — განყოფილებაში სხვა რამეც არის. */
function stopCards(slugs, more) {
  const section = new El({ section: '' });
  const cards = slugs.map(function (slug) {
    const c = new El({ 'data-car': slug });
    c.classList = { contains: (k) => k === 'card' || k === 'stop-card' };
    c.parent = section;
    return c;
  });
  section.querySelector = (sel) => (sel === '.stop-card:not([hidden])' ? cards.find((c) => !c.hidden) || null
    : sel === '.btn' ? more || null : null);
  return { section, cards };
}
const retiredTucson = fsDocOf('hyundai-tucson', { web: { name: 'Hyundai Tucson', p1: 130, retired: true, at: ago(DAY) } });
const list = (r) => JSON.parse(JSON.stringify(r.hiddenEvents.map((e) => e.detail.slugs)));

test('მარშრუტის გვერდი: დამალული მანქანის ბარათი ქრება, მეზობელი რჩება', async () => {
  const s = stopCards(['hyundai-tucson', 'bmw-5-series']);
  const r = await run([retiredTucson], { settings: null, categories: [], staticCars: s.cards, cars: CARS() });
  assert.strictEqual(r.fetches(), 1, 'ბარათი თავისი ბადის გარეშეც კითხვის მიზეზია');
  assert.deepStrictEqual(s.cards.map((c) => c.hidden), [true, false]);
  assert.strictEqual(s.section.hidden, false);
});

test('მარშრუტის გვერდი: ტელეფონით მოხსნილი, phoneLive გამორთული, ან უპასუხო Firestore ⇒ ბარათი რჩება', async () => {
  for (const o of [{ settings: null }, { settings: ON, httpFail: true }]) {
    const s = stopCards(['hyundai-tucson']);
    const r = await run([fsDocOf('hyundai-tucson', phone(0, { retired: true }))],
      Object.assign({ categories: [], staticCars: s.cards, cars: CARS() }, o));
    assert.strictEqual(r.fetches(), 1);
    assert.strictEqual(s.cards[0].hidden, false);
  }
});

test('ყველა ბარათი დამალულია ⇒ ცარიელი სათაურიც; სხვა შიგთავსიანი განყოფილება რჩება', async () => {
  for (const more of [null, {}]) {
    const s = stopCards(['hyundai-tucson'], more);
    await run([retiredTucson], { settings: null, categories: [], staticCars: s.cards, cars: CARS() });
    assert.strictEqual(s.cards[0].hidden, true);
    assert.strictEqual(s.section.hidden, !more);
  }
});

test('fh:fleet-hidden: დამგეგმავის გვერდი ბარათის გარეშეც კითხულობს და საიტის slug-ებს აცხადებს', async () => {
  const near = [new El({ 'data-fleet-near': '' })];
  const variant = fsDocOf('Hyundai_Tucson', { web: { p1: 130, retired: true, at: ago(DAY) } });
  let r = await run([variant], { settings: null, categories: [], near, cars: CARS() });
  assert.deepStrictEqual(list(r), [['hyundai-tucson']]);
  assert.deepStrictEqual(Array.from(r.api.hiddenSlugs()), ['hyundai-tucson']);
  r = await run([], { settings: null, categories: [], near, cars: CARS() });
  assert.deepStrictEqual(list(r), [[]], 'ვიცით, რომ დამალული არ არის');
  r = await run([variant], { settings: null, categories: [], near, cars: CARS(), httpFail: true });
  assert.deepStrictEqual(list(r), [], 'არ ვიცით — არაფერს ვაცხადებთ');
  assert.deepStrictEqual(Array.from(r.api.hiddenSlugs()), []);
});

test('დამგეგმავის გვერდი: სანამ მანქანის ბლოკი ახლოს არ არის, Firestore არ იკითხება', async () => {
  let io = null;
  function Observer(cb) { io = this; this.cb = cb; this.seen = []; }
  Observer.prototype.observe = function (el) { this.seen.push(el); };
  Observer.prototype.disconnect = function () {};
  const near = [new El({ 'data-fleet-near': '' })];
  const r = await run([retiredTucson], { settings: null, categories: [], near, cars: CARS(), observer: Observer });
  assert.strictEqual(r.fetches(), 0);
  assert.deepStrictEqual(io.seen, near);
  io.cb([{ isIntersecting: true }]);
  await new Promise((ok) => setImmediate(() => setImmediate(ok)));
  assert.strictEqual(r.fetches(), 1);
});

// ── ვადის დიაპაზონი RTL გვერდზე ─────────────────────────────────────────
test('„7–29" და „30+" RTL გვერდზე იზოლირებულია, LTR-ზე ტექსტი უცვლელია', async () => {
  const docs = [fsDocOf('hyundai-tucson', { p1: 100, p7: 90, p30: 80, updatedAt: NOW }),
    fsDocOf('audi-q5', { name: 'Audi Q5', cat: 'suv', p1: 250, p7: 230, p30: 200, updatedAt: NOW })];
  const o = { staticCars: ['hyundai-tucson'], priceSlots: [{ slug: 'hyundai-tucson', key: 'tiers' }] };
  const want = { ltr: ['7–29', '30+'], rtl: ['\u20667–29\u2069', '\u206630+\u2069'] };
  for (const dir of ['ltr', 'rtl']) {
    const r = await run(docs, Object.assign({ dir }, o)), [a, b] = want[dir];
    assert.strictEqual(r.prices[0].textContent, a + ': 90 ₾ · ≈ $30 · ' + b + ': 80 ₾ · ≈ $30');
    assert.ok(r.grids.suv.html.includes('<p class="tiers">' + a + ': 230 ₾ · ≈ $90 · ' + b + ': 200 ₾ · ≈ $80</p>'), r.grids.suv.html);
  }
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
