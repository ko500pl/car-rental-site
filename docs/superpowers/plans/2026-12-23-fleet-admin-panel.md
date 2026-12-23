# Fleet Admin Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A page at `rentup.ge/admin/fleet.html` where the owner edits live car prices, deposit, units, specs and show/hide in Firestore `fleet/{slug}`, and the public site honours a manual edit until the phone overwrites it.

**Architecture:** Static page rendered by `build.py` (like `admin/bookings.html`) that loads a hashed `static/admin-fleet.js`; the script signs in with the Firebase web SDK (gstatic 10.12.5, same as `admin-bookings.js`), merges the YAML car list (inlined at build) with the live `fleet/` collection, and writes documents with `webAt == updatedAt` (server timestamp). `catalogue.js` and `booking.js` get one shared rule: a document whose `webAt >= updatedAt` is manual and bypasses the 72 h age window.

**Tech Stack:** Python 3 (`build.py`, `unittest`), vanilla JS (ES5 style in `static/`), Firebase JS SDK via gstatic, Node `vm` test harnesses in `tests/*.test.js`, Playwright for the browser proof.

**Spec:** `docs/superpowers/specs/2026-12-23-fleet-admin-panel-design.md`

## Global Constraints

- Field names are the phone's contract: `name, year, cat, fuel, gear, drive, engine, seats, bags, clear, l100, range, p1, p7, p30, dep, units, retired, updatedAt` plus the new `webAt`. Codes, not words.
- Category codes: `economy, suv, business, offroad, minivan, van`. Spec codes from `content/settings/specs.yml` `values:` (`automatic, manual, fwd, rwd, awd, 4wd, petrol, diesel, hybrid, electric, phev, lpg`).
- Slug: `^[a-z0-9]+(-[a-z0-9]+)*$`, max 80 chars, never starting with `_`.
- Manual rule (both site scripts, identical): `manual(doc)` ⇔ `doc.webAt` parses as a date **and** `Date.parse(doc.webAt) >= Date.parse(doc.updatedAt)`. `retired` is checked before it and always hides.
- Numbers: `p1 > 0` required to save; `p7`, `p30` default to `p1`; `dep >= 0`; `units >= 1` integer. Blank optional specs are removed with `deleteField()`, never written as `0`.
- Page is `noindex,nofollow`; the only config inlined is the public Firebase web config + YAML car summary + label tables.
- UI language: Georgian. No secrets in the repo. Never `git add -A`; stage named paths.
- Commits end with the session's attribution lines (see conversation).

## Review Focus

1. A manual doc later overwritten by the phone (`webAt` older than `updatedAt`, both > 72 h) must **not** be trusted — Task 1 test "ტელეფონმა გადაწერა".
2. A manual doc with `retired: true` must stay hidden everywhere — Task 1 test "დამალული ხელით".
3. Saving a YAML car with the YAML deposit left as-is must write `dep` explicitly (the phone's `dep: 0` would otherwise mean "keep built") — Task 3 test "დეპოზიტი ყოველთვის იწერება".
4. A new slug that already exists (YAML or Firestore) must be refused before any write — Task 3 test "არსებული slug უარყოფილია".
5. `permission-denied` on save must be shown in words naming `FIREBASE.md`, never as a silent disabled button — Task 3 test "უფლების გარეშე".

---

### Task 1: Site trusts a manual document regardless of age

**Files:**
- Modify: `static/catalogue.js` (`fresh`), `static/booking.js` (`freshDoc`, `priced` for manual docs)
- Test: `tests/catalogue.test.js`, `tests/booking.test.js`

**Interfaces:**
- Produces: `manual(doc) -> boolean` (private, duplicated in both files on purpose like `fsValue`), semantics in Global Constraints.

- [ ] **Step 1: Failing tests in `tests/catalogue.test.js`** (append before the runner; reuse `fsDocOf`, `run`, `NOW`, `slots`, `slot`):

```js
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
```

- [ ] **Step 2: Run `node tests/catalogue.test.js`** — expected: "ხელით ჩაწერილი ფასი 72 საათის მერეც" FAILS (manual doc ignored); the other two pass already and pin the rule's limits.

- [ ] **Step 3: Failing tests in `tests/booking.test.js`** (append near test 10; reuse `start`, `LIVE_FLEET`, `ago`, `HOUR`):

```js
test("ხელით ჩაწერილი 100 საათის ფასი 'live'-ია", async () => {
  const r = await start({ fleet: Object.assign(LIVE_FLEET(), { updatedAt: ago(100 * HOUR), webAt: ago(100 * HOUR) }), fetchAfter: 500 });
  r.submit();
  await r.advance(500);
  const doc = r.docs()[0];
  assert.strictEqual(doc.priceSource, 'live');
  assert.strictEqual(doc.dailyRateGel, 150);
});

test("ტელეფონმა გადაწერა ხელის ფასი — 100 საათის დოკუმენტი 'built'-ია", async () => {
  const r = await start({ fleet: Object.assign(LIVE_FLEET(), { updatedAt: ago(100 * HOUR), webAt: ago(120 * HOUR) }), fetchAfter: 500 });
  r.submit();
  await r.advance(500);
  assert.strictEqual(r.docs()[0].priceSource, 'built');
});
```

- [ ] **Step 4: Run `node tests/booking.test.js`** — expected: first new test FAILS (`'built'`).

- [ ] **Step 5: Implement `manual(doc)` in both files** and call it in `fresh`/`freshDoc` right after the `retired` check: `if (manual(doc)) return true;`. Add a comment in Georgian naming the rule (webAt ≥ updatedAt = owner's hand; phone rewrites updatedAt only). In `booking.js` nothing else changes: `priced` already derives from `p1`/`dep` of the doc.

- [ ] **Step 6: Run both suites** — `node tests/catalogue.test.js && node tests/booking.test.js` — expected: all pass (30 + 32).

- [ ] **Step 7: Commit**
```bash
git add static/catalogue.js static/booking.js tests/catalogue.test.js tests/booking.test.js
git commit -m "ნდობის ფანჯარა: ხელით ჩაწერილი (webAt ≥ updatedAt) დოკუმენტი არ ლპება"
```

---

### Task 2: `render_fleet_admin()` — the page and its inlined config

**Files:**
- Modify: `build.py` (new `fleet_admin_cfg()`, `render_fleet_admin()`, write to `admin/fleet.html`, hash `admin-fleet.js` as key `admin_fleet`, add to `hashed_sources`)
- Modify: `admin/index.html` (one link in the quick grid: `fleet.html` — „ფასები და ჩვენება — ცოცხლად")
- Create: `static/admin-fleet.js` (stub: `(function(){})();` so the build finds it; real body in Task 3)
- Test: `tests/test_sitegen.py`

**Interfaces:**
- Produces: `window.FH_FLEET_ADMIN = {firebase: {apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId}, cars: [{slug, name, cat, p1, p7, p30, dep}], cats: {code: label_ka}, specs: {gear: {code: label}, fuel: {...}, drive: {...}}, labels: {seats, bags, clear, engine, l100, range, year, units}}` — consumed by Task 3.
- `fleet_admin_cfg() -> dict`, `render_fleet_admin() -> str`.

- [ ] **Step 1: Failing test** in `tests/test_sitegen.py`:

```python
class FleetAdminTests(unittest.TestCase):
    def test_fleet_admin_page_carries_the_yaml_fleet_and_code_tables(self):
        html = build.render_fleet_admin()
        self.assertIn('name="robots" content="noindex,nofollow"', html)
        self.assertIn("window.FH_FLEET_ADMIN=", html)
        self.assertRegex(html, r'src="/assets/admin-fleet(\.[0-9a-f]+)?\.js"')
        cfg = build.fleet_admin_cfg()
        self.assertEqual({c["slug"] for c in cfg["cars"]}, set(build.CARS))
        self.assertEqual(set(cfg["cats"]), {"economy", "suv", "business", "offroad", "minivan", "van"})
        for group in ("gear", "fuel", "drive"):
            self.assertTrue(cfg["specs"][group])
        self.assertIn("automatic", cfg["specs"]["gear"])
        self.assertIn("electric", cfg["specs"]["fuel"])
        tucson = next(c for c in cfg["cars"] if c["slug"] == "hyundai-tucson")
        self.assertEqual((tucson["p1"], tucson["dep"], tucson["cat"]), (130, 600, "suv"))
        self.assertEqual(set(cfg["firebase"]), {"apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"})
```

- [ ] **Step 2: Run** `python3 -m unittest tests.test_sitegen.FleetAdminTests -v` — expected: FAIL (`no attribute 'render_fleet_admin'`).

- [ ] **Step 3: Implement** in `build.py` beside `render_booking_admin`:
  - `fleet_admin_cfg()`: `firebase` from `AUTH` (same six keys), `cars` from `CARS` (`name` = `c["ka"]["name"]`, prices `int(c["price_1_6"])` etc., `dep=int(c["deposit"])`, `cat`), `cats` labels via `cat_label(code, "ka")`, `specs` from `SPECS["values"]` grouped: gear = `automatic, manual`; drive = `fwd, rwd, awd, 4wd`; fuel = the rest; `labels` from `SPECS["labels"]` (`seats, luggage→bags, clearance→clear, engine…`) falling back to Georgian literals when a key is missing.
  - `render_fleet_admin()`: same shell as `render_booking_admin` (dark theme, `ASSET["css"]`), `<main id="fleet-admin">`, `<script>window.FH_FLEET_ADMIN={J(cfg)};</script><script type="module" src="{ASSET["admin_fleet"]}">`.
  - Hashing: add `"admin-fleet.js"` to `hashed_sources` and `("admin-fleet.js", "admin_fleet")` to the `write_hashed` loop; write `admin/fleet.html` next to `bookings.html`.
  - `admin/index.html`: add `<a href="fleet.html"><strong>ფასები და ჩვენება — ცოცხლად</strong><small>deploy-ის გარეშე, Firestore</small></a>` as the first quick link.

- [ ] **Step 4: Run** `python3 -m unittest tests.test_sitegen -q` and `python3 build.py >/dev/null && ls dist/admin/fleet.html dist/assets/admin-fleet.*.js` — expected: OK, both files exist.

- [ ] **Step 5: Commit**
```bash
git add build.py admin/index.html static/admin-fleet.js tests/test_sitegen.py
git commit -m "ადმინი: admin/fleet.html — გვერდი და კონფიგურაცია (ცარიელი სკრიპტით)"
```

---

### Task 3: `admin-fleet.js` — pure logic (merge, labels, payload, slug) under test

**Files:**
- Modify: `static/admin-fleet.js`
- Create: `tests/admin-fleet.test.js` (vm harness; expose pure functions on `window.FH_FLEET_ADMIN_API` for tests)
- Test: `tests/test_admin_fleet_js.py` (one-line unittest wrapper calling `node tests/admin-fleet.test.js`, copy of `tests/test_catalogue_js.py`)

**Interfaces (all on `window.FH_FLEET_ADMIN_API`, pure, no DOM):**
- `mergeRows(yamlCars, docs, now) -> Row[]` where `docs = [{_slug, ...fields, updatedAt: ISO|null, webAt: ISO|null}]`; `Row = {slug, name, cat, p1, p7, p30, dep, units, year, seats, bags, clear, engine, gear, fuel, drive, l100, range, retired, source: 'phone'|'manual'|'yaml', at: ISO|null, stale: boolean, hasDoc: boolean, inYaml: boolean}`; order: YAML order first, then extra docs sorted by name; `_`-prefixed slugs dropped.
- `sourceLabel(row) -> string`: `'საიტი (YAML)'`, `'ტელეფონი · <d MMM>'`, `'ხელით · <d MMM HH:mm>'`, plus `' · ძველი'` when `stale` (phone doc > 72 h), `' · დამალული'` when `retired`.
- `buildPayload(form, row, F) -> {fields, error}`: `F = {serverTimestamp(), deleteField()}` stubs; returns `error` string for `p1 <= 0`, `units < 1`; fields: numbers as numbers, `p7`/`p30` defaulted, `dep` always present (number), `units`, `cat`, `name`, `retired`, `updatedAt: F.serverTimestamp()`, `webAt: F.serverTimestamp()`, optional specs either a value or `F.deleteField()`; `range` only when `fuel === 'electric'` else `l100` (the other one deleted).
- `slugify(name) -> string` (lowercase, non-`[a-z0-9]` → `-`, collapse, trim, max 80) and `slugError(slug, existing: Set) -> string|''` (`'მისამართი უკვე არსებობს'`, `'მხოლოდ ლათინური ასოები, ციფრები და -'`).
- `errorText(err) -> string`: `permission-denied` → `'ამ ანგარიშს წერის უფლება არ აქვს — იხ. FIREBASE.md, adminUids'`; `unavailable`/`network` → `'ქსელი არ არის — სცადეთ თავიდან'`; else `err.message`.

- [ ] **Step 1: Failing tests** `tests/admin-fleet.test.js` (same runner shape as `catalogue.test.js`; load `static/admin-fleet.js` in a vm with `window = {FH_FLEET_ADMIN: {cars: [...2 cars], cats, specs}}`, `document` = `{getElementById: () => null}` so the UI part returns early):

```js
test('YAML და Firestore ერთ სიაშია, YAML-ის რიგით, მერე სხვები სახელით', ...)   // rav4,tucson yaml + audi-q5 doc → ['toyota-rav4','hyundai-tucson','audi-q5']; '_probe' dropped
test('წყარო: ტელეფონი/ხელით/YAML და ძველი', ...)  // updatedAt only → phone; webAt>=updatedAt → manual; no doc → yaml; phone 5d → stale
test('დეპოზიტი ყოველთვის იწერება', ...)             // form dep '' on yaml row → fields.dep === row.dep (600), not deleteField
test('p7/p30 ცარიელი → p1; ცარიელი ადგილები → deleteField', ...)
test('ელექტრო: range იწერება, l100 იშლება; ბენზინი: პირიქით', ...)
test('p1 ნული → შეცდომა, არაფერი იწერება', ...)
test('slug: „Mercedes-Benz ML350" → mercedes-benz-ml350; არსებული slug უარყოფილია; ქართული → შეცდომა', ...)
test('უფლების გარეშე — ტექსტი FIREBASE.md-ს ასახელებს', ...)  // errorText({code:'permission-denied'})
```
Each test asserts the exact values named in the Interfaces block.

- [ ] **Step 2: Run** `node tests/admin-fleet.test.js` — expected: FAIL (`FH_FLEET_ADMIN_API` undefined).

- [ ] **Step 3: Implement** the pure functions at the top of `static/admin-fleet.js`, assign `window.FH_FLEET_ADMIN_API = {mergeRows, sourceLabel, buildPayload, slugify, slugError, errorText}`, then `if (!document.getElementById('fleet-admin')) return;` before any UI code. Georgian month abbreviations for dates: `იან, თებ, მარ, აპრ, მაი, ივნ, ივლ, აგვ, სექ, ოქტ, ნოე, დეკ`.

- [ ] **Step 4: Run** `node tests/admin-fleet.test.js && python3 -m unittest tests.test_admin_fleet_js` — expected: all pass.

- [ ] **Step 5: Commit**
```bash
git add static/admin-fleet.js tests/admin-fleet.test.js tests/test_admin_fleet_js.py
git commit -m "ადმინი: admin-fleet.js — შერწყმა, წყარო, ჩასაწერი ველები, slug (ტესტებით)"
```

---

### Task 4: `admin-fleet.js` — UI: sign-in, table, save, remove, add

**Files:**
- Modify: `static/admin-fleet.js`, `build.py` (CSS inside `render_fleet_admin`)

**Interfaces:**
- Consumes: Task 3 API, `window.FH_FLEET_ADMIN` (Task 2), Firebase modules `firebase-app.js`, `firebase-auth.js`, `firebase-firestore.js` from `https://www.gstatic.com/firebasejs/10.12.5/` (pattern: `admin-bookings.js`).

- [ ] **Step 1: Sign-in gate** — `onAuthStateChanged`; logged-out view: title `ავტოპარკი — ფასები და ჩვენება`, buttons `Google-ით შესვლა` (popup, redirect fallback) and an email+password form (`signInWithEmailAndPassword`); errors via `errorText`.

- [ ] **Step 2: Table** — header per spec §7.2 (warning banner text verbatim: `ტელეფონის შემდეგი გამოქვეყნება (12 სთ-ში ერთხელ, გახსნილი აპიდან) ხელით ჩასწორებულ ფასს გადაწერს.`), `[განახლება]` reloads `getDocs(collection(db,'fleet'))`, rows from `mergeRows`; each row: inputs `p1 p7 p30 dep units` (`type=number`), `cat` select, `საიტზე` checkbox (`!retired`), `[შენახვა]`, `[↩]` when `hasDoc` (title `ხელით ჩანაწერის წაშლა — საიტი YAML-ზე/ტელეფონზე ბრუნდება`), `▸` toggles a `<details>` with `name, year, seats, bags, clear, engine, gear/fuel/drive selects, l100|range` (range field shown only when fuel select = electric).

- [ ] **Step 3: Save** — `buildPayload` → on `error` show it inline in the row and stop; else `setDoc(doc(db,'fleet',slug), fields, {merge:true})`; on success button text `✓` for 2 s and the source cell becomes `ხელით · ახლა`; on failure `errorText(e)` inline, button re-enabled.

- [ ] **Step 4: Remove (↩)** — `confirm('ხელით ჩანაწერი წაიშლება. საიტი YAML-ზე, ტელეფონი — შემდეგ გამოქვეყნებაზე. გაგრძელება?')` → `deleteDoc` → re-render row as `yaml` (or drop the row if not in YAML).

- [ ] **Step 5: Add (+ ახალი მანქანა)** — inline form: name → slug (prefilled with `slugify(name)`, editable), `slugError` against `new Set(rows.map(r=>r.slug))`, then the same row editor with `p1` empty; save writes the doc and inserts the row.

- [ ] **Step 6: CSS** in `render_fleet_admin` reusing the bookings palette (`#07101a` shell, `#26384a` borders); table scrolls horizontally under 900 px.

- [ ] **Step 7: Syntax + build** — `python3 scripts/check_javascript_syntax.py && python3 build.py >/dev/null` — expected: OK.

- [ ] **Step 8: Commit**
```bash
git add static/admin-fleet.js build.py
git commit -m "ადმინი: ავტოპარკის პანელი — შესვლა, ცხრილი, შენახვა, წაშლა, ახალი მანქანა"
```

---

### Task 5: Browser proof + docs + full gate

**Files:**
- Modify: `FIREBASE.md` (section `## ადმინ UID` — find UID in Authentication → Users, paste into `adminUids()`, Publish; and that `app@rentup.ge` already can write)
- Modify: `firestore.rules` comment next to `fleet/` noting `webAt` and the panel (no rule change)
- Scratch: Playwright script in the scratchpad (not committed)

- [ ] **Step 1: Playwright proof** against `python3 -m http.server 8765 -d dist`: route `firestore.googleapis.com` to an in-memory store seeded from the real `fleet/` dump; stub `gstatic.com/firebasejs/*` modules with a tiny ESM shim implementing `initializeApp, getAuth, onAuthStateChanged (signed in), getFirestore, collection, getDocs, doc, setDoc, deleteDoc, serverTimestamp, deleteField` over that store; open `/admin/fleet.html`, set Tucson `p1` to 111, click save, then open `/fleet/` with the same store routed → assert card `data-price-of="hyundai-tucson"[data-price-key=p1]` text starts with `111 ₾` and the booking quote for 3 days says `111 ₾`. Save the screenshot of the panel for the owner.

- [ ] **Step 2: Full gate** — `python3 -m unittest discover -s tests -q && for t in tests/*.test.js; do node $t | tail -1; done && python3 scripts/check_javascript_syntax.py && python3 build.py >/dev/null && python3 scripts/check_internal_links.py dist | tail -1 && python3 scripts/seo_audit.py dist | tail -1` — expected: all OK, `0 ERROR`.

- [ ] **Step 3: Docs commit**
```bash
git add FIREBASE.md firestore.rules
git commit -m "დოკუმენტაცია: ადმინ UID და webAt — ავტოპარკის პანელისთვის"
```

- [ ] **Step 4: Ship** — patches to the owner's machine (`_to_delete/bridge/`), `git apply --index` + commit per patch, PUSH.bat, Actions deploy ✓, verify `curl -s https://rentup.ge/admin/fleet.html | grep -c FH_FLEET_ADMIN` = 1 and `/fleet/` still has `data-live-catalogue`.
