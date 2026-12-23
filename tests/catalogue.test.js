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
    12. 30 დღეზე ძველი დოკუმენტი არც ბარათად ჩანს და არც FH_CFG.cars-ში */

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
  insertAdjacentHTML(_where, html) { this.html += html; }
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

function makeDoc(grids, staticCars, priceSlots) {
  const all = [];
  const sections = {};
  Object.keys(grids).forEach(function (cat) {
    const grid = new El({ 'data-live-catalogue': cat });
    grids[cat] = grid;
    if (cat === '*') {
      const section = new El({ 'data-live-other': '' });
      section.hidden = true;
      grid.parent = section;
      sections['*'] = section;
    }
    all.push(grid);
  });
  const statics = (staticCars || []).map(function (slug) {
    return new El({ 'data-car': slug });
  });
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
      querySelector() { return null; },
      querySelectorAll(sel) {
        if (sel === '[data-live-catalogue]') return all;
        if (sel === '[data-car]') return statics;
        if (sel === '[data-price-of]') return priceNodes;
        let m = sel.match(/^\[data-price-of="([^"]+)"\]$/);
        if (m) return priceNodes.filter(function (e) { return e.attrs['data-price-of'] === m[1]; });
        m = sel.match(/^\[data-car="([^"]+)"\]$/);
        if (m) return statics.filter(function (e) { return e.attrs['data-car'] === m[1]; });
        return [];
      },
      dispatchEvent() { return true; },
    },
    sections,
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
function run(documents, opts) {
  opts = opts || {};
  const grids = {};
  (opts.categories || ['economy', 'suv', 'business', '*']).forEach(function (c) {
    grids[c] = null;
  });
  const built = makeDoc(grids, opts.staticCars, opts.priceSlots);
  const cfg = { projectId: 'p', cars: {} };

  let fetched = null;
  const sandbox = {
    window: { FH_CAT: opts.noCat ? undefined : CAT, FH_CFG: cfg },
    document: built.doc,
    CustomEvent: function (name, init) { this.type = name; this.detail = (init || {}).detail; },
    fetch: function (url) {
      fetched = url;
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
