# Owner-delegated decisions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close what the pre-launch audit left open on rentup.ge: the owner (27 Dec 2026, after reading the report) wrote "go and fix everything; you decide what I have to decide". The decisions below are therefore made, and the deferred minor findings that are safe while ads run are fixed.

**Architecture:** Same site and rules as `docs/superpowers/plans/2026-12-27-prelaunch-fixes.md`. Three tasks in three worktrees with disjoint files: wording and tables (Task 1), scripts and the dialog (Task 2), CSS (Task 3).

**Tech Stack:** unchanged (Python build, plain browser JS, node tests, Playwright).

**Spec:** this file's "Decisions" section, plus the owner items and deferred minors recorded in the Claude project doc `claude/rentup-prelaunch-audit-2026-12-27.md` (summarised here).

## Global Constraints

- **All Global Constraints of `docs/superpowers/plans/2026-12-27-prelaunch-fixes.md` apply verbatim — read that section first** (six languages, contact facts from configuration, no production writes, `firestore.rules` frozen, theme.py doubled braces, phones first, git rules, TDD with evidence, the gate, browser evidence). The site is live with paid ads running: nothing here may put the booking path at risk.
- **"Never invent a business fact" is refined, not lifted:** the owner delegated exactly the decisions listed below. Each is resolved towards what the site's Terms (`content/pages/terms.yml`) already say, or by removing a claim nobody can verify. No new number, price, discount or claim is introduced anywhere. If a decision below cannot be carried out without inventing something, do the part that can, and report the rest.
- **Not in this plan (controller's decision):** loading Firebase lazily (touches sign-in on every page while ads run); any change to `firestore.rules`; the list of cars and their prices (only the owner has it); anything in the owner's outside accounts (Google Business, TomTom, Netlify, Firebase console).
- New Python tests: `tests/test_owner_decisions_<task>.py`. Change an existing test only when it pins what a decision reverses, and say so.

## Decisions (made on the owner's behalf, 27 Dec 2026)

| # | Question | Decision | Why |
|---|---|---|---|
| D1 | +10% in New Year and Easter weeks is promised but never charged | Remove the sentence everywhere | The quote on the site is the price; charging it would need dates nobody has defined |
| D2 | Rental-day counting | Nights between pick-up and return, minimum 1 — unchanged | It is what the owner's phone app does |
| D3 | Prepayment | None; nothing on the site asks for or mentions a required payment | Terms and FAQ say so |
| D4 | SCDW on a 4x4 | Excess becomes 0, as the Terms, FAQ and home page say | Terms are the contract |
| D5 | Young-driver surcharge | Exactly the Terms table, shown per car category; no generic "under 27" line | Terms are the contract |
| D6 | Home price table and fleet category table | Built from the car files at build time; no hand-typed model prices; no year in the caption | The car files are what the rest of the site shows |
| D7 | Tbilisi airport delivery | 40 GEL for 1–2 days, free from 3 days | Pricing page, home and FAQ agree; the airport page is the odd one |
| D8 | Delivery elsewhere | The itemised values of the pricing page / `content/settings/rental_policy.yml`, wherever a range is quoted | Itemised source |
| D9 | Deposit | Card or cash | `rental_policy.yml` (reconciled 30 Aug) says cash is accepted; Terms and home are brought in line |
| D10 | Israeli driving licence | Listed as valid in the Terms as in the FAQ | FAQ already promises it to a target audience |
| D11 | Model or category | The booked model "or a similar car of the same class" | The fleet page already says only the category is guaranteed |
| D12 | "1–2 days slightly higher" | Sentence removed | One rate for 1–6 days exists |
| D13 | 24/7 | "24/7 roadside support" in every language | Office hours are 09:00–21:00 |
| D14 | Sample agreement | Sent on WhatsApp on request, not by e-mail | No e-mail address is published |
| D15 | About-page figures (rentals a year, employees, fleet age claims) | Removed | Written for a different fleet; unverifiable |
| D16 | Dollar hints | Rounded to 1 USD with the one rate the build already loads; the FAQ's hand-typed example follows it or goes | One rate, one rounding |

---

### Task 1: Wording and tables follow the decisions

**Files:**
- Modify: `content/**/*.yml` (not `content/settings/booking.yml`; not the young-driver strings of the car page / booking form — Task 2), `build.py` (only: the home price table, the fleet category table, the dollar-hint helper, `llms*.txt` writers if a removed claim is repeated there)
- Test: `tests/test_owner_decisions_content.py`

**Interfaces:** none.

**Decisions to carry out:** D1, D3 (any remaining "required payment" wording in content), D4, D6, D7, D8, D9, D10, D12, D13, D14, D15, D16. Also: the old Persian spelling of WhatsApp in `content/settings/listings.yml` and `docs/marketing/LISTINGS_PACK.md` becomes `واتساپ`; the stale comment about a prepayment conflict in `content/settings/rental_policy.yml` is corrected; where a count noun follows `{cars}` in Russian and Arabic, make the sentence grammatical for any number (reword so the number does not govern the noun).

- [ ] **Step 1: Read the Terms and FAQ in all six languages for each decision; list every place that disagrees (grep the built site, not only the YAML).**
- [ ] **Step 2: Write failing tests** over the built site, six languages each: no page mentions a New Year / Easter surcharge; no page says a 4x4 keeps a 300 GEL excess after SCDW; the airport page states 40 GEL for 1–2 days and free from 3; no "1–2 days … higher" sentence; "24/7" is always followed by the roadside wording; no page promises to e-mail an agreement; the about page has none of the removed figures; every price in the home table equals the lowest daily price of a car file of that row's category and every model named in a row belongs to that category; the caption has no year; the fleet category table agrees with the car files; every dollar hint equals round(GEL / rate) for the rate the build loaded; Terms mention cash for the deposit and list Israel among accepted licences.
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run the tests, then the gate.**
- [ ] **Step 6: Commit.**

---

### Task 2: Scripts and the dialog — remaining findings

**Files:**
- Modify: `static/booking.js`, `static/catalogue.js`, `static/admin-fleet.js`, `static/admin-bookings.js`, `static/workspace.js`, `static/app-mobile.js`, `static/auth.js` (payment label only), `content/settings/booking.yml`, `build.py` (booking dialog markup and texts, the car page's young-driver line, the data handed to `/app/` and to `/admin/bookings.html`)
- Test: the existing `tests/*.test.js` of each script, `tests/price-parity.test.js` + `tests/test_price_parity_js.py` (new), `tests/test_owner_decisions_code.py`

**Interfaces:**
- Produces: `hidden(doc, settings)` and `slugKey(s)` exported next to `layered` / `manual` / `fresh` on `window.FH_CATALOGUE_API`, `window.FH_BOOKING` and `window.FH_FLEET_ADMIN_API`; `tests/fleet-trust-contract.test.js` compares them over its matrix with expected values, not only with each other.

**What to do:**
- **D5** — the generic "under 27: 15–25 GEL per day" line goes. On a car page and in the dialog (when a car is selected) the line is the Terms row for that car's category, using exactly the ages and amounts in `content/pages/terms.yml`; categories without a surcharge show nothing; the dialog without a car shows nothing. Sentence templates (fill from the Terms; do not type numbers into code): en `Drivers aged {a}–{b} pay a young-driver surcharge of {n} GEL per day.` · ka `{a}–{b} წლის მძღოლს ემატება ახალგაზრდა მძღოლის დანამატი — {n} ₾ დღეში.` · ru `Для водителей {a}–{b} лет действует доплата за молодого водителя — {n} ₾ в день.` · he `לנהגים בני {a}–{b} חלה תוספת נהג צעיר של {n} ₾ ליום.` · ar `للسائقين بعمر {a}–{b} سنة رسوم سائق شاب قدرها {n} ₾ في اليوم.` · fa `برای رانندگان {a} تا {b} ساله، هزینهٔ رانندهٔ جوان {n} ₾ در روز اضافه می‌شود.`
- **D11** — under the selected car in the dialog and beside the booking control of a car page: en `or a similar car of the same class` · ka `ან იმავე კლასის მსგავსი მანქანა` · ru `или аналогичный автомобиль того же класса` · he `או רכב דומה מאותה קטגוריה` · ar `أو سيارة مماثلة من الفئة نفسها` · fa `یا خودروی مشابه از همان کلاس`.
- **D3** — `payment_required` in `content/settings/booking.yml` becomes `false` if, and only if, nothing that reaches Firestore changes (the create rule pins `paymentStatus`; read `firestore.rules` and prove with `scripts/rules_emulator_test.mjs` that the document the site writes is still accepted). The customer's bookings list never shows a payment-required label.
- **Price rule in one place per fact:** `/app/` gets the 30+ day rate; `tests/price-parity.test.js` runs the real `quoteFor` of `static/booking.js` and the real `rental()` of `static/workspace.js` and `static/app-mobile.js` over the same cars and date ranges (1, 6, 7, 29, 30, 45 nights; July–August partly and fully; same-day) and requires equal days and totals.
- **Contract test** — the Interfaces line above.
- **Spelling variants while `phoneLive` is on:** among documents whose `slugKey` is equal, the one honoured by the trust rule wins over one that is not; if both are honoured, the newer; two live-only documents with the same `slugKey` draw one card; `static/booking.js` finds the car's document by `slugKey` when the exact id is absent (one extra read at most, and only then).
- **Console:** a booking written by the minimal retry carries `lang` (the frozen rules allow it — prove it on the emulator); the console treats a site booking with no `lang` as "country unknown", not Georgian; a booking whose daily rate is below the lowest built daily rate of that car shows the line `⚠ ფასი ამ მანქანის ყველაზე დაბალ ტარიფზე ნაკლებია — გადაამოწმეთ` (the built rates reach `/admin/bookings.html` through its page config; a booking without a car or without a price shows nothing).
- **Small:** `failed()` guards its analytics call; a late success after a reported failure does not send a second analytics event of the opposite kind; the planner's day counter and trip link carry the real number of days above 30; planner undo restores the end date; the planner card redraws when the live price of its car expires; the two places in the fleet panel that still say a car "disappears from the site" say what really happens; the fleet-panel behaviours that are only covered by a scratch script (other rows keep their edits, save timeout, leave guard, switch write) get tests in `tests/admin-fleet.test.js`.

- [ ] **Step 1: Read the affected code; list each change with its test.**
- [ ] **Step 2: Write the failing tests.**
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run the tests, the emulator suite, then the gate.**
- [ ] **Step 6: Browser evidence** (stubbed backend; iPhone 13 and 320 px; ka, ru, ar): dialog for an economy car (no young-driver line), a crossover and a 4x4 (their own lines), "or similar" visible, no overflow; planner card and dialog agree for a 45-night rental; console shows the low-price warning and "country unknown".
- [ ] **Step 7: Commit.**

---

### Task 3: Remaining phone layout findings

**Files:**
- Modify: `theme.py` only
- Test: `tests/test_owner_decisions_css.py`

**Interfaces:** none.

**What to do:** on phones (the 760 px block) every control of the `/map/` planner below the intro is at least 44 px high (inputs, small buttons, steppers, chips) without horizontal overflow at 320 px in six languages; the "Selected N" pill no longer covers the floating car card's Book button; the header logo link is at least 44 px high; the signed-in avatar is centred between 641 and 760 px.

- [ ] **Step 1: Measure the current state with Playwright (six languages, 320 / 360 / 390 px) and keep the table.**
- [ ] **Step 2: Write failing tests on the built CSS for each rule you add.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Measure again; look at screenshots of `/ka/map/`, `/ar/map/`, `/ru/map/` at 320 px with a tour selected; then the gate.**
- [ ] **Step 5: Commit.**
