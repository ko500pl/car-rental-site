# RentUp — fleet admin panel on the site (design)

**Date:** 2026-12-23 · **Owner decision:** approved in conversation (Tornike)
· **Builds on:** `2026-10-17-app-site-bridge-reliability-design.md`

## 1. Intent

The owner wants to change what the site says about a car — its prices,
deposit, specs, and whether it is shown at all — **by hand, on the site
itself, without the phone and without a deploy.**

Why now: the phone (RentUp Leasor) has published nothing since 2026-08-31, so
every live price on the site is stale and ignored; the only way to change a
price today is a YAML edit plus a manual GitHub Actions deploy, which the
owner cannot do alone.

## 2. Decisions the owner made

1. **Scope: live data only** — prices (p1/p7/p30), deposit, units, specs, show/hide.
   Photos and the six-language prose stay in YAML (Decap CMS / deploy) — not this.
2. **The phone wins.** A panel edit is temporary: the phone's next publish of
   that model overwrites it. The panel must say so on screen.

## 3. Decisions I made (approved with the design)

3. **A manual price does not rot.** The site distrusts a phone document older
   than 72 h (`PRICE_TRUST_MS`) because a silent phone must not sell at an old
   price. A price the owner typed is like YAML: valid until the phone overwrites
   it or the owner changes it. Mechanism: the panel writes `webAt` *and*
   `updatedAt` to the same server timestamp. The site treats a document as
   manual when `webAt` is present and `webAt >= updatedAt`; manual documents
   bypass the age window (`retired` still hides). The phone always rewrites
   `updatedAt` and never writes `webAt`, so after a phone publish
   `webAt < updatedAt` and the 72 h rule applies again — **no app change**.
4. **Sign-in:** Google or email+password, via the Firebase web SDK already used
   by `admin/bookings.html`. Writes are gated by `firestore.rules` `admin()`
   (custom claim **or** UID in `adminUids()`); today that is the phone's
   `app@rentup.ge`. The page does not check claims client-side (the bookings
   console's bug); it tries to write and reports a permission error in words.

## 4. Goals / non-goals / anti-goals

**Goals**
- One table with every car the site can sell: YAML cars (17) ∪ Firestore `fleet/` docs.
- Edit & save per row; the saved values appear on rentup.ge on next page load
  (catalogue.js / booking.js), no deploy.
- Add a car that has no YAML page (it sells from the live catalogue).
- Hide a car (`retired: true`) and bring it back.
- Remove a manual record (`↩`), returning that slug to YAML / the phone.
- Show, per row, where the current live values come from and how old they are.

**Non-goals**
- Editing photos, descriptions, SEO pages (YAML/Decap).
- Editing the availability calendar (`availability/` stays phone-only).
- Changing the phone app.
- Partner/marketplace, bookings console fixes.

**Anti-goals** (failure even if it "works")
- A panel edit that the site silently ignores (e.g. because of the 72 h window).
- Two prices on one page (card ≠ form).
- A write that the phone cannot later overwrite (owner chose "phone wins").
- Putting any secret in the page — the Firebase web config is public by design.

## 5. Constraints

- Static site, GitHub Pages, no server. Firestore REST/SDK from the browser.
- `firestore.rules` is deployed by hand in the Firebase Console; this change
  needs no rules change for `app@rentup.ge`. Adding the owner's Google UID to
  `adminUids()` is an owner step (documented in FIREBASE.md).
- Field names are the phone's contract (`fleet_publisher.dart::_fleetFields`):
  `name, year, cat, fuel, gear, drive, engine, seats, bags, clear, l100, range,
  p1, p7, p30, dep, units, retired, updatedAt`. Codes, not words.
- Slugs: ASCII `[a-z0-9-]`, same derivation as `SiteModels.slugFor` (lowercase,
  non-alnum → `-`). `_`-prefixed ids are reserved (`_probe`).
- Keep the map index payload rule (`tests.test_map_chunking`) — untouched here.

## 6. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | **Firestore panel** `/admin/fleet.html`, Firebase SDK, writes `fleet/{slug}` *(chosen)* | Instant, no deploy, no server; cannot edit photos/prose; needs `webAt` rule so manual edits don't expire |
| B | Decap CMS (already in `/admin/cms.html`) editing YAML via GitHub | Edits everything, but needs Netlify OAuth setup + a deploy per change (~5 min, manual checkbox); wrong tool for a price change |
| C | Separate `fleetOverrides/` collection with site-side precedence | Clean separation, but contradicts "phone wins" and costs a second fetch on every page |

## 7. The design

### 7.1 Page `admin/fleet.html`
Rendered by `build.py::render_fleet_admin()` next to `render_booking_admin()`;
`noindex,nofollow`; loads `static/admin-fleet.js` (hashed like the others).
Inline config `window.FH_FLEET_ADMIN = { firebase: {...}, cars: [...], cats: [...], specs: {...} }`
where `cars` is the YAML list `{slug, name, cat, p1, p7, p30, dep, year?, seats?, gear?, fuel?, drive?, engine?}`
(built from `CARS`), `cats` the six category codes with Georgian labels, `specs`
the code→Georgian label tables from `specs.yml` (for selects).

### 7.2 Screen (Georgian UI)
```
ავტოპარკი — ფასები და ჩვენება                      app@rentup.ge   [გასვლა]
⚠ ტელეფონის შემდეგი გამოქვეყნება (12 სთ-ში ერთხელ, გახსნილი აპიდან)
  ხელით ჩასწორებულ ფასს გადაწერს.                       [განახლება]

მანქანა           წყარო              1–6   7–29  30+   დეპ.  ერთ.  კატეგ.   საიტზე
▸ Hyundai Tucson  ტელეფონი · 31 აგვ  [100] [100] [100] [0]   [1]   [SUV▾]  [✓]  [შენახვა]
▸ Toyota RAV4     საიტი (YAML)       [145] [130] [109] [600] [ ]   [SUV▾]  [✓]  [შენახვა]
▸ Audi Q5         ხელით · დღეს 14:02 [130] [130] [130] [0]   [1]   [SUV▾]  [✓]  [შენახვა] [↩]
[+ ახალი მანქანა]
```
Row expand (▸): name, year, seats, bags, clearance mm, engine l, gear/fuel/drive
selects (codes from specs.yml), l100 **or** range (range only when fuel=electric).
Source column values: `ტელეფონი · <date>`, `ხელით · <date>`, `საიტი (YAML)` (no doc),
`დამალული` badge when `retired`. Stale phone doc (>72 h) shows `ძველი` next to the date.

### 7.3 Behaviour
- **Load:** sign-in gate → `getDocs(fleet)` → merge with YAML list by slug. Inputs
  show live doc values when a doc exists, else YAML values (greyed hint "YAML").
- **Save:** `setDoc(doc(db,'fleet',slug), fields, {merge:true})` with
  `updatedAt: serverTimestamp(), webAt: serverTimestamp()`, `retired: !shown`.
  Numbers validated: p1 > 0 required; p7/p30 default to p1; dep ≥ 0; units ≥ 1.
  Empty optional specs are **deleted** from the doc (`deleteField()`), never written as 0.
- **↩ (remove manual):** `deleteDoc` after confirm — the slug falls back to YAML
  (and to the phone's next publish). Shown only when a doc exists.
- **+ ახალი მანქანა:** name → slug preview (editable, validated ASCII) → same row form; refuses an existing slug.
- **Errors:** permission-denied → "ამ ანგარიშს წერის უფლება არ აქვს — FIREBASE.md §adminUids"; network → retry hint. Never a silent failure.

### 7.4 Site-side rule change (two files, same rule)
`static/catalogue.js::fresh(doc, maxAge)` and `static/booking.js::freshDoc(doc)`:
```
if (!doc || !doc.updatedAt) return false;
if (doc.retired) return false;
if (manual(doc)) return true;           // NEW
… age check unchanged
```
`manual(doc)` = `doc.webAt` parses and `Date.parse(doc.webAt) >= Date.parse(doc.updatedAt)`.
`booking.js` sets `priceSource: 'live'` for manual docs too (the figure is the owner's).

### 7.5 Rules
`firestore.rules` `fleet/*` already: `allow read: if true; allow write: if admin();` — unchanged.
FIREBASE.md gains a short section: how to find your UID in Authentication → Users
and paste it into `adminUids()` (replacing the `CHEMI-UID-AQ-CHASVI` placeholder), then Publish.

### 7.6 Tests
- `tests/test_sitegen.py`: `render_fleet_admin()` contains the config with all 17 slugs,
  the six category codes, no secrets beyond the public web config; `dist/admin/fleet.html` written.
- `tests/admin-fleet.test.js` (vm harness like catalogue.test.js, Firebase SDK stubbed):
  merge YAML∪Firestore; source label per state; save payload (webAt+updatedAt, deleteField for blanks,
  retired from checkbox, p7/p30 defaults); slug validation; permission error text.
- `tests/catalogue.test.js` + `tests/booking.test.js`: manual doc older than 72 h **is** trusted;
  manual doc later overwritten by phone (`webAt < updatedAt`, old) is **not**; retired manual doc hidden.
- Browser proof (Playwright, local dist, Firestore routed): row save → fleet page shows new price in card and form.

### 7.7 What is left to the builder
Exact CSS (reuse bookings admin look: dark shell, `.admin-*`), date formatting, column order on mobile.

## 8. Rollout
1. Commit on the cloud clone → patch to the owner's machine → PUSH.bat → Actions deploy ✓.
2. Owner opens `https://rentup.ge/admin/fleet.html`, signs in as `app@rentup.ge`, changes one price, reloads `/fleet/` — the card and the form agree.
3. Then (optional) adds his own Google UID to the rules.
