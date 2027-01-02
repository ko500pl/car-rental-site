# One-way fee Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A customer who leaves the car in another city pays one fixed fee that the owner sets (phone app, or the fleet panel), shown as its own line and recorded on the booking.

**Architecture:** The amount lives in `fleet/_fees` and is read through the site's existing trust functions (`layered`, `fresh`). The booking dialog and the agent form gain a "return in another city" choice; the booking document gains two optional fields, which the `bookings` create rule is extended to accept. Static texts stop quoting a number. The phone app part is a later task (needs the owner's PC).

**Tech Stack:** unchanged — `build.py`, `static/*.js`, Firestore rules, node VM tests, Python `unittest`, local Firestore emulator.

**Spec:** `docs/superpowers/specs/2027-01-02-one-way-fee-design.md` (approved by the owner).

## Global Constraints

- The site is live with paid ads and takes real bookings. **An ordinary booking (customer did not choose another city) must be written byte-for-byte as today** — same fields, same values — and every existing node test (`booking`, `price-parity`, `fleet-trust-contract`, `planner-booking`, `agent`, `admin-*`) passes unchanged except where this plan changes behaviour.
- The `bookings` create rule changes ONLY by accepting the two optional fields of the Data contract. A test must prove the new block equals the old one plus exactly those additions (normalise and diff against the block at commit `0412448`; the old pinned sha256 is `88a2c57e…` — read the full value from `tests/test_agents_rules.py`). Every pre-existing emulator case passes unchanged.
- Trust: the fee is honoured only through `layered(doc, settings)` and `fresh(doc, 72 h, settings)` — the functions already in `static/booking.js`, `static/catalogue.js`, `static/admin-fleet.js` (compared by `tests/fleet-trust-contract.test.js`). No new trust definition; `_fees` must never be treated as a car anywhere (`_`-prefixed ids are not cars).
- Never show or charge an amount the owner did not set: no default, no fallback number; unknown or stale ⇒ the "agreed with the office" wording and nothing added. No number for this fee may remain in static content.
- The fee is not part of `rentalGel`, `dailyRateGel`, `depositGel`, the agent's `stdGel` / `soldGel`, or the commission.
- Six languages for every public string (ka, en, ru, fa, he, ar); agent page ka / en / ru; admin pages Georgian. List every new fa / he / ar string in the report (no native speaker has checked them).
- If a one-way booking is refused with permission-denied (rules not yet published), the existing minimal-document retry in `static/booking.js` must still deliver the request, and the customer is told the request was sent; the retry document carries no new field.
- Firestore reads: no new read on public pages — the fee comes from the `fleet` list the dialog already reads (`_fees` is a document in that collection).
- User-supplied text rendered as text. Phones first (44 px controls, 16 px inputs, 320 px width).
- Commits: named paths only, `git -c commit.gpgsign=false commit`, Georgian messages. Nothing is deployed by any task; no contact with production.
- Gate (once before each commit): `python3 scripts/check_project_layout.py && python3 build.py --validate-only && python3 -m unittest discover -s tests -q && for t in tests/*.test.js; do node "$t" | tail -1; done && python3 scripts/check_javascript_syntax.py && python3 build.py && python3 scripts/check_internal_links.py dist && python3 scripts/seo_audit.py dist` — SEO 0 ERROR.

## Data contract (binding for all tasks)

`fleet/_fees`: `oneWayGel` number (phone) · `updatedAt` timestamp (phone) · `web: { oneWayGel: number, at: ISO string, by: "panel" }` (fleet panel, written with `mergeFields: ['web']`; clearing = deleting `web`). Effective amount: `var d = layered(doc, settings); ok = fresh(d, 72 h, settings) && typeof amount === 'number' && isFinite(amount) && amount > 0` where `amount = Number(d.oneWayGel)`.

Booking document, only when the customer chose another city: `oneWay: true`; `oneWayGel: N` (number, only when the amount was known at send time); `paymentDueGel` = what it is today + N; `dropoff` = the city the customer typed (required, 2–160 characters, when another city is chosen). Rules: `oneWay` optional, must be `true` when present; `oneWayGel` optional, number ≥ 0 and ≤ 100000, allowed only when `oneWay == true`.

---

### Task 1: Rules accept the two fields

**Files:**
- Modify: `firestore.rules` (the `bookings` create rule only), `scripts/rules_emulator_test.mjs`, `tests/test_agents_rules.py` (the pinned hash), `scripts/check_live_booking_rules.py`, `FIREBASE.md`
- Test: `tests/test_oneway_rules.py`

**Interfaces:**
- Produces: the `bookings` create rule as the Data contract says; `scripts/check_live_booking_rules.py --oneway` adds two non-writing probes (one-way with a fee → ALLOW; `oneWayGel` without `oneWay` → DENY) — without the flag the script behaves exactly as today (it is run against production after every deploy, where the new rule may not be published yet).

- [ ] **Step 1:** Emulator cases first (jar `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/security/emu/fs-emulator.jar`, port 8091): site booking with `oneWay: true` and `oneWayGel: 150` → ALLOW; with `oneWay: true` only → ALLOW; `oneWay: false` → DENY; `oneWay: "true"` → DENY; `oneWayGel` without `oneWay` → DENY; `oneWayGel` negative, text, above 100000 → DENY; an agent's batch (booking with the two fields + sale) → ALLOW; every earlier case unchanged.
- [ ] **Step 2:** Run against the current rules; the new ALLOW cases fail.
- [ ] **Step 3:** Change the rule (add the two names to `hasOnly`; add the two checks).
- [ ] **Step 4:** Whole suite twice, plus `scripts/agent_batch_emulator_test.mjs` and `scripts/agents_admin_emulator_test.mjs` twice.
- [ ] **Step 5:** `tests/test_oneway_rules.py`: take the `bookings` block at git commit `0412448` and the current one; assert the current block, with the two field names removed from `hasOnly` and the two added clauses removed, is identical to the old block; update the pinned hash in `tests/test_agents_rules.py` to the new value with a comment naming this plan.
- [ ] **Step 6:** `FIREBASE.md` (Georgian): the two fields, and "publish rules before the site; if forgotten, one-way requests still arrive through the minimal retry, without the fee". Python tests. Commit.

---

### Task 2: Site — dialog, agent form, owner's views, texts

**Files:**
- Modify: `static/booking.js`, `build.py` (dialog markup and strings; one-way texts; fleet-admin page config if needed), `static/agent.js`, `static/admin-bookings.js`, `static/admin-fleet.js`, `content/pages/faq.yml`, `content/pages/index.yml`, `content/pages/pricing.yml` and any other file that quotes a one-way price (grep the built site in six languages for the old sentence and for `100` next to one-way wording), `content/settings/booking.yml` (strings, if that is where dialog strings live)
- Test: `tests/booking.test.js`, `tests/agent.test.js`, `tests/admin-bookings.test.js`, `tests/admin-fleet.test.js`, `tests/test_oneway_site.py`

**Interfaces:**
- Consumes: the Data contract; `layered`, `fresh` (existing).
- Produces: `window.FH_BOOKING.oneWayFee()` → `{known: boolean, gel: number}` from the fleet list the dialog already fetched (pure core exported for tests: `oneWayFrom(feesDoc, settings, nowMs)`); the agent page uses the same function.

**What to do:**
- **Dialog** (`build.py` markup + `static/booking.js`): a two-option control next to the return-location field — "in Tbilisi" (default) / "in another city". Another city ⇒ the return-location field becomes required (2–160), label "city"; known fee ⇒ its own line in the price summary ("+N ₾") and the total includes it; unknown ⇒ one sentence "the fee for leaving the car in another city is agreed with the office" and nothing added. Switching back to Tbilisi removes the line and the fields. The WhatsApp fallback text and the sent-confirmation mention the one-way choice (and the amount when known). Document: exactly the contract. Ordinary booking: byte-identical document (test compares the whole object with and without this change's code path untouched).
- **Staleness at send**: the fee is recomputed at send time; if it changed or became unknown since it was shown, stop once and show the new figure (same pattern the dialog uses for a changed live price, if it has one; otherwise show and ask to press Send again).
- **Agent form** (`static/agent.js`): same choice; `paymentDueGel` includes the fee; preview shows it as a separate line; commission, `stdGel`, `soldGel`, `rentalGel` unchanged; `buildBatch` updated; `scripts/agent_batch_emulator_test.mjs` gains a one-way case (run it on the emulator with Task 1's rules if they are merged into your worktree; otherwise say so).
- **Bookings console** (`static/admin-bookings.js`): a line "სხვა ქალაქში დატოვება: +N ₾" or "… — თანხა შესათანხმებელია" with the city; no change for ordinary bookings.
- **Fleet panel** (`static/admin-fleet.js`): one card "სხვა ქალაქში დატოვების საფასური" showing the effective amount and its source (app / by hand / not set / app value too old), an input and Save (writes `web` to `fleet/_fees` in a transaction like the car cards), and "↩" to remove the hand value. `_fees` never appears as a car or in the phone-cars list.
- **Texts**: replace every "one-way … from 100 GEL / 100 ლარიდან" sentence (six languages; visible text, FAQ structured data, pricing lists) with: leaving the car in another city is possible for a fixed fee shown in the booking form; other arrangements on request. No number.

- [ ] **Step 1:** Read the dialog code paths (`quote`, `draw`, the document writer, the minimal retry, the live fetch) and the strings' location; grep the built site for the old one-way sentences in six languages.
- [ ] **Step 2:** Tests first (node VM + `tests/test_oneway_site.py` over the built site): fee known / unknown / stale (72 h) / `phoneLive` off with and without a `web` layer / zero / text; ordinary booking document unchanged; one-way document exact; due total; switch back; city required; changed-at-send stop; permission-denied → minimal retry without new fields and a truthful confirmation; agent batch; console line; panel card save / clear / sources; `_fees` not a car in catalogue, dialog, agent page, panel; no "100" one-way price left in any language; all six languages have the new strings.
- [ ] **Step 3:** Run; each fails for the stated reason.
- [ ] **Step 4:** Implement.
- [ ] **Step 5:** Browser evidence, Firestore stubbed (Playwright, port 8823; iPhone 13, Pixel 7, 320 px; ka, en, ar): dialog with a known fee, with no fee, switching; agent form; console line; panel card. Screenshots in `/tmp/claude-0/s/342987227701/scratchpad/oneway/t2/` — look at them.
- [ ] **Step 6:** Gate. Commit.

---

### Task 3: Phone app — the setting and its publication (later; needs the owner's PC)

**Files:** in the app source `RentUp-Leasor` v1.4.0 (on the owner's PC; not in this repository).

Settings field "სხვა ქალაქში დატოვების საფასური, ₾" (empty = not set); stored locally and in the backup; published as `fleet/_fees` (`oneWayGel`, `updatedAt`) with every publish run and immediately when changed, through the same masked write the fleet documents use (never touching `web`); empty ⇒ the document's `oneWayGel` is written as 0; a web request shows the one-way line from the booking's `oneWay` / `oneWayGel` / `dropoff`. Version 1.5.0, versionCode 6, same signing key, arm64 build. Not started until the source can be staged.
