# Pre-launch fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix what the 2026-12-26 pre-launch audit found on rentup.ge before the owner starts paid advertising on 2026-12-27, so that every request reaches him, a phone visitor can act within one screen, and the site shows only cars and prices he stands behind.

**Architecture:** rentup.ge is a static site: `build.py` (+ CSS in `theme.py`, content in `content/**/*.yml`) writes `dist/`; browser scripts in `static/*.js` are copied content-hashed to `dist/assets/`. The only backend is Firebase project `rentup-ge` (Firestore `bookings`, `fleet`, `availability`; rules in `firestore.rules`), read by the owner's phone app and by `/admin/*.html`. Seven tasks run in five parallel streams, each in its own git worktree, with disjoint file ownership; they are merged into `prelaunch-audit` and reviewed as one branch.

**Tech Stack:** Python 3 (`unittest`, PyYAML, Pillow), plain ES5-style browser JavaScript (no bundler, no framework), Node for JS unit tests (`tests/*.test.js` with a `tests/test_*_js.py` wrapper each), Playwright (Chromium) for browser evidence, Firestore REST and SDK 10.12.5.

**Spec:** `docs/superpowers/specs/2026-12-27-prelaunch-audit-triage.md` (intent, triage table, and the paths of the seven audit reports that hold evidence, file/line and reproduction for every finding ID named below). Read the findings you are assigned in the report before touching code: the report, not this plan, has the detail.

## Global Constraints

- **Launch is hours away.** Prefer the smallest change that removes the defect. No refactoring, no new dependencies, no new third-party hosts or CDNs, no build-tool changes.
- **Never invent a business fact**: no price, deposit, discount, policy, address, e-mail, phone number, review, statistic or company claim that is not already in `content/` or stated in this plan. A contradiction is resolved towards wording the site already uses, or left alone and reported.
- **Out of scope by owner instruction:** advertising tags, pixels, consent or cookie banners, campaign advice.
- **Six languages, always:** `en` (served at `/`), `ka`, `ru`, `fa`, `he`, `ar`; `fa`, `he`, `ar` are right-to-left. Every customer-facing string you add or change exists in all six, in natural wording a native speaker would use; never leave English in a non-English page. Admin pages (`/admin/*`) are Georgian only. Phone numbers and prices stay `dir="ltr"`.
- **Contact facts come from configuration** (`content/settings/site.yml` → `window.FH_CFG` in the browser), never typed into code. Today they resolve to `tel:+995597555565` and `https://wa.me/995597555565`.
- **No writes to production, ever.** Tests stub `fetch` / the Firebase SDK. Do not run `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/test-booking-live.js`. A Firestore emulator with the current rules may be listening on `127.0.0.1:8085` (`scripts/rules_emulator_test.mjs` uses it); use it only for rule checks.
- **`firestore.rules` is frozen** — it was deployed tonight. Do not edit it. If a fix seems to need a rule change, stop and report.
- **Do not touch** `.github/`, `PUSH*.bat`, `DEPLOY-RULES.bat`, `robots` rules (noindex alias pages must stay crawlable), or anything outside your task's **Files** list. If the fix needs another file, do the part you own and report the rest.
- **`tests.test_map_chunking` must stay green**: the map's initial index payload stays lightweight.
- **`theme.py` holds CSS inside a Python f-string**: literal braces are doubled (`{{` `}}`).
- **A new file in `static/`** must be added to `hashed_sources` and to the `write_hashed` loop in `build.py`, and referenced through `ASSET[...]`.
- **Phones first:** every control is at least 44×44 CSS px; form controls are at least 16 px font (iOS zooms the page below that); nothing overflows horizontally at 320, 360 and 390 px wide in any of the six languages.
- **Trust rule for fleet data** (binding for Tasks 2, 4 and 5 — implement exactly this):
  - `manual(doc)` ⇔ `doc.webAt` and `doc.updatedAt` both parse as dates and `webAt >= updatedAt` (written by the web panel).
  - `settings` is the Firestore document `fleet/_settings`; `phoneLive` is on only when its field `phoneLive` is boolean `true`. Missing document, missing field, unreadable or any other value ⇒ **off**.
  - A manual document is always honoured (price, card, `retired` hides the car) and never expires.
  - A non-manual document (published by the phone app) is honoured only while `phoneLive` is on, and then exactly as today: price for 72 h after `updatedAt`, a card for 30 days, `retired` hides the car.
  - While `phoneLive` is off, non-manual documents are ignored completely — the site shows what the build produced.
  - Document ids starting with `_` are never cars.
  - **Task 8 refines this rule with the `web` layer** (added during execution); where the two differ, Task 8's text wins.
- **Git:** work only in the worktree and on the branch your dispatch names. `git config user.email noreply@anthropic.com && git config user.name Claude`. Stage named paths only (`git add <path> …`; never `git add -A` or `git add .`). Never push, never rebase, never touch other branches. Every commit message ends with these two lines:
  ```
  Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_0158B52MMcM6aMdQutDA4uDi
  ```
- **TDD, with evidence:** for every behaviour change write the test first, run it, keep the failing output, then make it pass. New Python tests go in the test file your task names (not in `tests/test_sitegen.py`, which other streams edit); change an existing test there only when it pins the defect you are fixing, and say so in the report. Keep long command output out of your replies: redirect to a file and read the tail.
- **Gate before you report** (all from the worktree root, all must pass):
  ```
  python3 scripts/check_project_layout.py
  python3 build.py --validate-only
  python3 -m unittest discover -s tests -q
  for t in tests/*.test.js; do node "$t" | tail -1; done
  python3 scripts/check_javascript_syntax.py
  python3 build.py
  python3 scripts/check_internal_links.py dist
  python3 scripts/seo_audit.py dist        # must end with "0 ERROR"
  ```
- **Browser evidence:** `require('playwright')` works from any directory and `chromium.launch()` needs no options. Serve your own `dist/` with `python3 -m http.server <port from your dispatch> --directory dist` and stop that server (by its pid) when done. Save scripts and screenshots under the evidence directory your dispatch names, not in the repo.

## Review Focus

- **A visitor whose network blocks Google / Firebase** (Iran, some in-app browsers): pressing Send must end, within about 15 s, in a visible next step that carries his details to WhatsApp or a call — never an endless spinner, never a silent loss. (Task 2)
- **The same request sent twice** (double tap, retry after a lost acknowledgement, the minimal-payload retry): exactly one `bookings` document. (Task 2)
- **A real visitor whose browser autofills hidden fields:** the spam trap must not swallow his request without telling him. (Task 2)
- **Right-to-left pages at 320 px with the keyboard open:** the action bar, the dialog and its Send button stay reachable and nothing is clipped or mirrored wrongly. (Tasks 2, 3)
- **The phone app starts publishing while ads run** (`phoneLive` off): no card, price or availability hint on the site changes; after the owner switches it on, the site follows the phone as before. The panel and the site must agree on every row of the trust rule. (Tasks 4, 5)

---

### Task 1: Trip-planner booking, `/app/` booking and the contact page deliver the request

**Findings:** FN-01, S1, LIVE-01 (planner and `/app/` "book the car" post to a dead Netlify address and always say "sent"); FN-02, S3, CN-01 (contact-page form POSTs to GitHub Pages and lands on an error page).

**Files:**
- Modify: `static/workspace.js` (`dowbsend`, the `#dowbooking` modal and `[data-dow-book]`), `static/app-mobile.js` (`doabksend`), `static/booking.js` (public opener only — see Interfaces), `build.py` (contact page body near the `Write to us` form; `_needs_booking` in `shell()`; the planner modal markup if it lives there)
- Test: `tests/test_prelaunch_leads.py` (new), `tests/booking.test.js`, `tests/planner-booking.test.js` + `tests/test_planner_booking_js.py` (new, same pattern as `tests/test_admin_bookings_js.py`)

**Interfaces:**
- Produces: `window.FH_BOOKING.open(opts)` in `static/booking.js`, where `opts` is `{ car?: string /* car slug */, notes?: string }`. It opens the standard booking dialog exactly as a click on a `[data-booking-open]` control does, preselects `car` when that slug is offered, and puts `notes` (cut to 1500 characters) into the notes field without overwriting text the visitor already typed. Returns `true` when the dialog exists on the page, `false` otherwise. Task 2 and Task 3 rely on this name and on `[data-booking-open]` continuing to work.
- Consumes: nothing from other tasks.

**Decisions:**
- The planner's own name-and-phone modal goes away. `[data-dow-book]` calls `FH_BOOKING.open({car, notes})` with the car the planner has selected (if any) and the trip summary the old code put into the Netlify `message` (tour or stops, days, distance — the same text, in the page language where the old code localised it). The standard dialog then writes to Firestore like every other booking.
- If `FH_BOOKING.open` is missing or returns `false`, the control becomes a normal link to WhatsApp carrying the same summary (`https://wa.me/<FH_CFG number>?text=…`, `target="_blank" rel="noopener"`). The same rule serves `/app/`, `/ka/app/`, `/ru/app/`, which have no dialog: there "send" becomes that WhatsApp link, labelled as WhatsApp in the page language; no screen may say a request was sent.
- No request to `subtle-naiad-c2db5d.netlify.app` (or any `netlify.app` host) remains in any file under `static/`.
- Contact page, all six languages: the form is removed. In its place, under the existing heading, three controls: **book a car** (`data-booking-open`, primary), **WhatsApp** (link), **call** (`tel:` link) — reuse labels the site already has in each language. The page loads the booking dialog (`"contact"` joins the page kinds in `_needs_booking`, with whatever that requires so `booking.js` runs there). Address, hours and map on the page stay as they are.

- [ ] **Step 1: Read FN-01, FN-02 in the funnel report, S1 and S3 in the security report; open the three code locations.**
- [ ] **Step 2: Write failing tests.** In `tests/test_prelaunch_leads.py` (builds the site once into a temp dir, like the existing page tests in `tests/test_sitegen.py`):
  - `test_no_script_posts_to_netlify`: no file in `static/` contains `netlify.app`.
  - `test_contact_page_has_no_form_post`: in each of the six built contact pages there is no `<form` with `method="post"` (any case), and there is one `[data-booking-open]` control, one `https://wa.me/995597555565` link and one `tel:+995597555565` link inside the main content.
  - `test_contact_page_loads_booking_dialog`: each built contact page contains the booking dialog root and the hashed `booking` script.
  In `tests/planner-booking.test.js`: with a fake DOM, clicking `[data-dow-book]` calls `FH_BOOKING.open` once with the selected car slug and a non-empty `notes`; when `FH_BOOKING` is absent the control's `href` starts with `https://wa.me/995597555565?text=` and no `fetch` is made.
  In `tests/booking.test.js`: `FH_BOOKING.open({car:'toyota-prius', notes:'x'})` opens the dialog, selects that car, fills notes; a second call with other notes does not overwrite notes the visitor edited; returns `false` when the page has no dialog.
- [ ] **Step 3: Run them; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement** (decisions above).
- [ ] **Step 5: Run the tests; then the gate.**
- [ ] **Step 6: Browser evidence** (Playwright, iPhone 13 and 320 px wide; `ka`, `ru`, `ar`): on `/{lang}/map/` choose a tour, press the planner's book control → the standard dialog is open with notes filled; intercept network and assert zero requests to `netlify`. On `/{lang}/contact/` the three controls are visible without horizontal scroll and the book control opens the dialog. On `/app/` the send control is a WhatsApp link. Save screenshots.
- [ ] **Step 7: Commit** (`git add` the named files only).

---

### Task 2: Booking dialog — nobody is lost, nothing is promised that is not true

**Findings:** FN-04, FN-06, FN-07, FN-09, FN-10, FN-11, FN-12, FN-13, FN-14, FN-15, FN-16, FN-18, S4 (spam trap), S14, V2, V3, CT-02 and CN-02 (payment wording), CT-05 (booking side), CT-08, S6, CT-12, CN-15.

**Files:**
- Modify: `static/booking.js`, `static/auth.js` (only: extension offers and the payment label on the customer's bookings list), `content/settings/booking.yml` (`extension_enabled`), `build.py` (booking dialog markup and its texts only), `theme.py` (booking dialog / inquiry sheet rules only), `scripts/rules_emulator_test.mjs` (add cases, change none)
- Test: `tests/booking.test.js`, `tests/test_prelaunch_dialog.py` (new)

**Interfaces:**
- Consumes: `window.FH_BOOKING.open` and `[data-booking-open]` from Task 1 (keep both working). `window.RentUpAnalytics.track(name, params)` — call it as it is; do not edit `static/analytics.js`.
- Produces (existing behaviour, keep it): while the dialog is open `<body>` has the class `booking-open`; Task 3's action bar hides on that class.
- Consumes: the **trust rule** in Global Constraints. Where `booking.js` reads `fleet/{slug}` and `availability/{slug}` for the live price and the "looks busy" hint, it also reads `fleet/_settings` (once per page load) and applies the rule: with `phoneLive` off, a non-manual `fleet` document gives no live price and `availability` gives no hint.
- Produces: analytics event `booking_failed` with `{ reason: 'denied' | 'network' | 'timeout' | 'blocked' | 'invalid', car, days }` and no personal data.

**Decisions:**
- **Delivery failure always ends in a next step.** When the write cannot be confirmed within 15 s, or fails, the dialog keeps what the visitor typed and shows, in his language: a short "could not be sent" line, a **WhatsApp** link whose text carries name, car, dates and pick-up place, and the phone number as a `tel:` link. Fire `booking_failed`.
- **One retry with a minimal document.** On `permission-denied`, retry once, same document id, with only the fields the create rule requires plus name, phone, dates and car (read `firestore.rules`; prove with a new emulator case in `scripts/rules_emulator_test.mjs` that this minimal document is allowed and that it is refused when `uid` is wrong). If the retry succeeds the visitor sees normal success.
- **Spam trap:** the hidden field `company` is no longer the trap (browsers autofill it). Add a trap field with a name no autofill uses, `autocomplete="off"`, `tabindex="-1"`, hidden from assistive tech. When it is filled: write nothing, and show the same failure state as above (a human still gets WhatsApp; a bot gets nothing).
- **WhatsApp button in the dialog** is a real link, enabled from the start, opens `https://wa.me/<number>?text=…` (`target="_blank" rel="noopener"`), text in the page language: the greeting below, then car and dates when chosen. It updates as the form changes. `whatsapp_click` still fires once.
  - en `Hello! I'd like to rent a car from rentup.ge.` · ka `გამარჯობა! მინდა მანქანის დაქირავება rentup.ge-დან.` · ru `Здравствуйте! Хочу арендовать автомобиль на rentup.ge.` · he `שלום! אני רוצה לשכור רכב דרך rentup.ge.` · ar `مرحبًا! أود استئجار سيارة من rentup.ge.` · fa `سلام! می‌خواهم از rentup.ge خودرو اجاره کنم.`
- **Phone field:** `type="tel" inputmode="tel" autocomplete="tel"`; Persian (۰-۹) and Arabic (٠-٩) digits are converted to 0-9 before the value is stored.
- **Same pick-up and return date** is one rental day at the one-day rate (the site's stated minimum rental is one day): the quote shows it, the stored `days` is 1.
- **Success text** says the request was received and that the company will contact the customer to confirm; it says nothing about payment. Use exactly:
  - en `Request received. We'll contact you shortly to confirm the car and the details.`
  - ka `მოთხოვნა მიღებულია. მალე დაგიკავშირდებით მანქანისა და დეტალების დასადასტურებლად.`
  - ru `Заявка получена. Мы скоро свяжемся с вами, чтобы подтвердить автомобиль и детали.`
  - he `הבקשה התקבלה. ניצור איתך קשר בקרוב כדי לאשר את הרכב והפרטים.`
  - ar `تم استلام طلبك. سنتواصل معك قريبًا لتأكيد السيارة والتفاصيل.`
  - fa `درخواست شما دریافت شد. به‌زودی برای تأیید خودرو و جزئیات با شما تماس می‌گیریم.`
  The stored `paymentStatus` value does not change (the rules pin it). On the customer's own bookings list (`static/auth.js`) a booking whose `paymentStatus` is `required` shows no payment label at all; other values keep their labels.
- **Success is unmissable:** the form is replaced by a success panel (mark, the text above, the dates and car, a WhatsApp link), scrolled into view and focused.
- **Price changed while sending (FN-12):** show the new quote and this notice, leave Send enabled:
  - en `The price was just updated. Please check it and send again.` · ka `ფასი ახლახან განახლდა. გთხოვთ, გადაამოწმოთ და თავიდან გაგზავნოთ.` · ru `Цена только что обновилась. Проверьте её и отправьте ещё раз.` · he `המחיר התעדכן זה עתה. בדקו אותו ושלחו שוב.` · ar `تم تحديث السعر للتو. يرجى التحقق منه ثم الإرسال مرة أخرى.` · fa `قیمت همین حالا به‌روز شد. لطفاً آن را بررسی کنید و دوباره ارسال کنید.`
- **Every dialog message exists in six languages** (FN-06, S14: the offline / queued text and the "more than 365 nights" text are English on ru, he, ar, fa pages; CN-15 lists the wording problems, including Arabic calling the deposit insurance — the deposit is `الوديعة`).
- **Client checks mirror the create rule** (FN-16): anything the rule would refuse (lengths, date order, date format) is refused in the form with a message next to the field, before sending.
- **Layout:** all dialog controls 16 px; the Send button stays visible at the bottom of the sheet on phones; sheet height uses `100vh` with `100dvh` as the override where supported; the page behind does not scroll while the dialog is open.
- **Brand:** the "DO" badge in the dialog becomes the site's `rentup.ge` wordmark, built the way the header builds it.
- **Extension offers off:** `extension_enabled: false`; the customer's bookings list shows no extension buttons and nothing writes `extensionRequests`.
- **Availability day stepping (CT-12)** is done in UTC so a visitor in a daylight-saving zone gets the same answer as one in Tbilisi.

- [ ] **Step 1: Read the findings in the three reports (funnel FN-…, contract CT-…, content CN-15, security S4/S6/S14).**
- [ ] **Step 2: For each decision write the failing test first** in `tests/booking.test.js` (logic: digit conversion, same-day = 1 day, trap filled ⇒ no write and failure state, timeout ⇒ failure state with WhatsApp text containing name/car/dates, `permission-denied` ⇒ exactly one retry with the same id and the minimal field set, double submit during retry ⇒ one document, WhatsApp href per language, `phoneLive` off ⇒ no live price and no busy hint for a non-manual document while a manual document still prices, UTC stepping across a DST change, every message key present in all six languages and not equal to the English text on non-English pages) and in `tests/test_prelaunch_dialog.py` (built HTML/CSS: phone input attributes, trap field attributes, no `DO` badge, dialog control font-size 16px, `extension_enabled` false reaches the page config, six success strings exactly as above).
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run the tests, `node scripts/rules_emulator_test.mjs` (if the emulator is up), then the gate.**
- [ ] **Step 6: Browser evidence** (Playwright, stubbed backend; iPhone 13 and 320 px; all six languages): open dialog → fill → success panel; block the Firestore host → within 15 s the failure state with a working WhatsApp link; Persian digits typed → Latin digits stored; no horizontal overflow; Send visible with the dialog scrolled to top. Screenshots of success and failure for `ka`, `ru`, `he`, `ar`, `fa`.
- [ ] **Step 7: Commit.**

---

### Task 3: A phone visitor can act within one screen — action bar, header, home, 404

**Findings:** FN-03, V1, LIVE-07 (no booking / WhatsApp / call control near the top; `.act-bar` CSS exists, nothing emits it); FN-05, V7, LIVE-02 (install card pushed at every iPhone visitor, dead button, covers controls); V4 (RTL header sign-in icon); V5 ("•••" More menu opens nothing on phones); V6 (language switcher always goes to the home page); V8 (home stats clipped); V10 (RTL hero unreadable on tablet / desktop); V11 (`/map/` intro buttons on phones); V12 (404 page Georgian only); V13, V14, V15, V16, V19, V20, V21, V23, LIVE-11 (minor — fix those that are small and safe, list the rest in your report as not done, with the reason).

**Files:**
- Modify: `theme.py` (all public-page rules **except** the booking dialog / inquiry sheet block, the `.car` card block and the admin stylesheets), `build.py` (`shell()` header, menus, language switcher, footer, action-bar emission; home hero and stats; the `/map/` intro; the 404 page), `static/app.js`
- Test: `tests/test_prelaunch_shell.py` (new)

**Interfaces:**
- Consumes: `[data-booking-open]` and the booking dialog (Tasks 1–2 keep them working); on a page without the dialog the bar's first control links to that language's fleet page instead. While the dialog is open `<body>` has the class `booking-open` (set by `static/booking.js` today).
- Produces: `<nav class="act-bar" data-act-bar>` as the last child of `<body>` on public pages. Tasks 1, 2 and 6 do not depend on it.

**Decisions:**
- **Action bar**, phones only (the width the existing `.act-bar` media query uses), on every public page **except** `/map/`, the planner, `/app/` shells, account and `/admin/`: three controls — book (primary; `data-booking-open`, or the fleet link), WhatsApp, call. Labels: en `Book` / `WhatsApp` / `Call`; ka `დაჯავშნა` / `WhatsApp` / `დარეკვა`; ru `Забронировать` / `WhatsApp` / `Позвонить`; he `הזמנה` / `WhatsApp` / `חיוג`; ar `احجز` / `واتساب` / `اتصل`; fa `رزرو` / `واتساپ` / `تماس`. WhatsApp opens with the greeting of the page language (same six sentences as the booking dialog uses; if Task 2's are not in your tree, use: en `Hello! I'd like to rent a car from rentup.ge.` · ka `გამარჯობა! მინდა მანქანის დაქირავება rentup.ge-დან.` · ru `Здравствуйте! Хочу арендовать автомобиль на rentup.ge.` · he `שלום! אני רוצה לשכור רכב דרך rentup.ge.` · ar `مرحبًا! أود استئجار سيارة من rentup.ge.` · fa `سلام! می‌خواهم از rentup.ge خودرو اجاره کنم.`). The bar respects the bottom safe area, the page gets matching bottom padding so the footer is not covered, and the bar is hidden while the booking dialog is open.
- **Install card:** never shown on its own, on any platform. `static/app.js` keeps the `beforeinstallprompt` event for the header's app menu entry; that entry is shown only when the browser offered installation. On iOS there is no button that does nothing.
- **Language switcher** takes the visitor to the same page in the chosen language (the build knows each page's alternates — the ones it writes as `hreflang`); only a page with no counterpart falls back to that language's home page. Query string and hash are kept.
- **404:** GitHub Pages serves one `/404.html` for every path. It shows English by default and switches text, `lang` and `dir` from the first path segment (`ka`, `ru`, `fa`, `he`, `ar`) with a small inline script; without JavaScript it still shows links to all six home pages. Texts per language: a one-line "page not found" and links to home, cars and contact, using words the site already uses for those pages.
- V4, V5, V8, V10, V11: fix as the visual report describes; each gets a before/after screenshot.

- [ ] **Step 1: Read the findings in the visual, funnel and live reports.**
- [ ] **Step 2: Write failing tests** in `tests/test_prelaunch_shell.py` (one site build per test class): action bar present with the three controls and the right labels on the six home pages, a fleet page, a car page and a blog page; absent on `/map/`, `/app/`, `/admin/`; WhatsApp `href` starts with `https://wa.me/995597555565?text=` and decodes to the page-language greeting; language switcher on `/ru/fleet/` offers `/he/fleet/` (not `/he/`); `/404.html` contains the six home links and the script that reads the path; `static/app.js` contains no call that shows the install card without a user gesture (assert on the function you remove or guard).
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run the tests, then the gate.**
- [ ] **Step 6: Browser evidence** (Playwright; 390, 360, 320 px; six languages; iPhone 13 user agent for the install card): home first screen shows the bar, no install card, no horizontal overflow, bar does not cover the dialog; RTL header icon; More menu opens; stats not clipped; RTL hero at 1024 and 1280 px; `/map/` intro; `/ar/nope/` and `/nope/` render the 404 in the right language and direction. Save screenshots.
- [ ] **Step 7: Commit.**

---

### Task 4: The public catalogue obeys the trust rule, hides what is hidden, and stops reading Firestore on every view

**Findings:** CT-05 (first sync of the phone app republishes its fleet onto the site at once), CT-03 (a hidden car that has a site page stays visible: `[hidden]` loses to `.car{display:flex}`), V9 (live cards look unfinished and land first), CT-09 (a spelling difference makes a second card), S11 (14 Firestore reads on every home / fleet / car view).

**Files:**
- Modify: `static/catalogue.js`, `theme.py` (only the `.car` card block and one global `[hidden]` rule)
- Test: `tests/catalogue.test.js`, `tests/test_prelaunch_catalogue.py` (new)

**Interfaces:**
- Consumes: the **trust rule** in Global Constraints. `fleet/_settings` arrives in the same REST list `catalogue.js` already fetches (`…/documents/fleet?pageSize=300`); its field is `fields.phoneLive.booleanValue`.
- Produces: `fresh(doc, maxAgeMs, settings)` and `manual(doc)` exported on the object `tests/catalogue.test.js` already uses, with the trust rule's results. Task 5 compares its own implementation against these.

**Decisions:**
- `phoneLive` off ⇒ non-manual documents change nothing: no overlay of price or specs, no "other cars" card, no hiding. Manual documents work as today.
- Global CSS rule `[hidden]{display:none!important}` (the `hidden` attribute must always win).
- A live-only car (no YAML page) is drawn with the same placeholder and card structure as a static card, and the block of live-only cars comes **after** the static cards, never before them.
- CT-09: match a Firestore car to a site car by slug after trimming, lower-casing, and collapsing runs of spaces, underscores and hyphens to one hyphen — nothing fuzzier. An unmatched car stays a separate card.
- S11: the list is fetched at most once per browser tab every 5 minutes (`sessionStorage`, key `rentup.fleet.v1`, value `{at, docs}`; any storage error ⇒ fetch normally), and only when a car card is on or near the screen (`IntersectionObserver`, 600 px margin; no observer support ⇒ fetch on load as today). On the fleet and car pages cards are on screen at once, so behaviour there is unchanged apart from the cache.

- [ ] **Step 1: Read CT-03, CT-05, CT-09 in the contract report, V9 in the visual report, S11 in the security report.**
- [ ] **Step 2: Write failing tests** in `tests/catalogue.test.js`: one test per row of the trust rule (manual always; phone + on + 71 h ⇒ price; + 73 h ⇒ card, no price; + 31 d ⇒ nothing; phone + off ⇒ nothing; `_settings` missing ⇒ off; `phoneLive: "true"` (string) ⇒ off; retired manual ⇒ hidden; retired phone + off ⇒ not hidden); `_settings` never becomes a card; slug normalisation (`"Toyota_Corolla "` matches `toyota-corolla`, `"toyota corola"` does not); second call within 5 minutes makes no `fetch`; a `sessionStorage` that throws still fetches. In `tests/test_prelaunch_catalogue.py`: built CSS contains `[hidden]{display:none!important}`; live-card markup uses the static placeholder class.
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run the tests, then the gate.**
- [ ] **Step 6: Browser evidence** (Playwright; stub the Firestore REST list with: 13 phone documents dated today including `Hyundai Tucson` p1 100 and one misspelt name, no `_settings`): home and fleet pages show the built prices and no extra cards. Add `_settings.phoneLive = true`: the extra cards appear after the static ones with a proper placeholder and Tucson shows 100. A manual document with `retired: true` for a YAML car: its card is not visible (`offsetParent === null`). Count requests to `firestore.googleapis.com` on a home-page load that never scrolls to the cars: zero. Save screenshots.
- [ ] **Step 7: Commit.**

---

### Task 5: Fleet panel the owner can trust on a phone, and an admin hub without dead ends

**Findings:** ADM-01, ADM-02, ADM-04, ADM-05, ADM-06, ADM-07, ADM-08, ADM-10, ADM-11, ADM-12, ADM-13, ADM-14, ADM-16, ADM-17, ADM-18, ADM-19, ADM-20, ADM-09 (hub), CT-04, CT-06, CT-07, CT-13.

**Files:**
- Modify: `static/admin-fleet.js`, `build.py` (`render_fleet_admin`, `fleet_admin_cfg` and the fleet-panel stylesheet only), `admin/index.html`
- Test: `tests/admin-fleet.test.js`, `tests/fleet-trust-contract.test.js` + `tests/test_fleet_trust_contract_js.py` (new), `tests/test_prelaunch_fleet_admin.py` (new)

**Interfaces:**
- Consumes (already on the branch): `window.FH_ADMIN` from `static/admin-common.js` — `boot(cfg)` → `{A, D, auth, db}`, `onAdmin(root, ctx, opts, cb)`, `deniedScreen`, `loginScreen`, `errorText(err)`, `withTimeout(promise, ms)`, `esc`, `iso`, `isGuest`; and in `build.py` `ADMIN_BASE_CSS`, `admin_firebase_cfg()` and `render_booking_admin()` as the pattern to copy (no public stylesheet; `admin_common` script before the page script). Read `static/admin-bookings.js` for how they are used.
- Consumes: `fresh(doc, maxAgeMs, settings)` / `manual(doc)` semantics from Task 4 and the **trust rule**.
- Produces: `fleet/_settings` written by the panel as `{ phoneLive: <boolean>, updatedAt: serverTimestamp(), updatedBy: 'panel' }` (a constant: `fleet` is publicly readable, so no e-mail is stored).

**Decisions:**
- **Sign-in and look** exactly like the bookings console: `FH_ADMIN.onAdmin`, `ADMIN_BASE_CSS`, Georgian errors, a guest session is not an admin.
- **Every row shows what the site shows now**, computed by the trust rule from the Firestore document, `fleet/_settings` and the built values the page config carries: the inputs are pre-filled with those effective values. A chip says where they come from: `საიტის ფასი` (built), `ხელით` (manual), `ტელეფონი` (phone, live), `ტელეფონი — ძველი` (phone, older than 72 h), `ტელეფონი — გამორთულია` (phone, `phoneLive` off). Phone values the site is not using are shown as secondary text, never in an input.
- **Save writes what the owner sees:** inside a transaction, re-read the document; if it changed since the row was drawn, write nothing and tell the owner to check the refreshed row. Otherwise write the effective values plus his changes with `webAt` and `updatedAt` set so the document is manual. Saving an untouched row is not offered (Save is enabled only when the row differs from what the site shows).
- **Nothing typed is lost:** saving one row redraws that row only; other edited rows keep their edits; leaving the page with unsaved rows asks first.
- **`↩`** (back to the site's built values) is offered only for cars that have a site page, and says what it will do. A car that exists only in Firestore has a separate **წაშლა** with a confirmation naming the car. 
- **Phone layout:** below 760 px each car is a card with labelled fields (no horizontal table).
- **Validation:** `99,5` is 99.5, not 995; prices are greater than 0 and not above 5000; weekly and monthly price not above the daily price (warn, allow); deposit 0–20000; name not empty; a new car's slug follows the same shape the phone app accepts (see CT-13). After saving, the row shows the stored values.
- **Bad connection:** writes use `withTimeout(…, 15000)`; a list that could not be loaded from the server shows an error and a retry button, not a table.
- **`phoneLive` switch** at the top of the panel, off unless `fleet/_settings.phoneLive === true`. Its text explains in plain Georgian: off — the site shows only its own cars and manual edits, whatever the phone app publishes; on — the site follows the phone app (prices for 72 h, cards for 30 days) and any publish from the phone overwrites manual edits of that car, including its name and hide / show. Under it, the list of what the phone has published (name, daily price, date) so the owner sees what switching on would show. Turning it on asks for confirmation.
- **Banner and wording** (ADM-10, ADM-18, CT-06, CT-07): say precisely when the phone overwrites a manual edit; say that a car created here appears in the phone app as unknown to it, with a one-tap removal there. Fields that change nothing on the site (ADM-11, CT-13 `ერთ.`) are removed from the panel.
- **Hub (`admin/index.html`)**: two large links first — `ჯავშნის მოთხოვნები` (`bookings.html`) and `ფასები და ავტოპარკი` (`fleet.html`) — each with one sentence on what it is for. Links that lead to the content editor that no longer works on this hosting are removed, and so is the promise that changes publish in 1–2 minutes.

- [ ] **Step 1: Read the admin report in full (ADM-01…20) and CT-04, CT-06, CT-07, CT-13 in the contract report; read `static/admin-common.js` and `static/admin-bookings.js`.**
- [ ] **Step 2: Write failing tests.** `tests/admin-fleet.test.js`: effective values for each trust-rule row; chip text per row; `parseNumber('99,5') === 99.5`; validation limits; "row differs from site" detection; the write payload for (a) a stale phone document where the owner changes only the deposit — payload carries the built prices, not the stale phone prices; (b) a manual document — only merges his change over the stored values; conflict detection when the re-read document is newer. `tests/fleet-trust-contract.test.js`: load `static/catalogue.js` and `static/admin-fleet.js` and assert both give the same answer for every row of the trust rule. `tests/test_prelaunch_fleet_admin.py`: the built `admin/fleet.html` loads `admin_common` before the panel script, has no `rel="stylesheet"`, has no `claims.admin`; built `admin/index.html` links `bookings.html` and `fleet.html`, and contains no `cms` link and no `1–2`.
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run the tests, then the gate.**
- [ ] **Step 6: Browser evidence** (Playwright with a stubbed SDK, the way `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/fix/bookings-e2e.js` does it; iPhone 13 and 1280×800): guest session → login; stale phone Tucson (100/100/100, deposit 0) shows the site's 130/117/98 and 600 in the inputs with the stale values as secondary text; change the deposit and save → the write carries 130/117/98; edit two rows, save one → the other keeps its edit; offline save → Georgian error within 15 s and the buttons work again; `phoneLive` switch writes `fleet/_settings`; phone layout has no horizontal scroll. Screenshots of phone and desktop.
- [ ] **Step 7: Commit.**

---

### Task 6: Speed, safety and housekeeping — fonts, analytics tag, service worker, community page, images

**Findings:** LIVE-04, S9 (Google Fonts stylesheet blocks first paint — a white page where Google is blocked); S8 (a stalled analytics request freezes every script); LIVE-08, S13 (service worker serves un-hashed files from cache forever, caches admin pages and every ad URL); S2 client side, S7 (community page: unsafe rendering, e-mail shown as author, crash on a bad date); S12 (setup output could be published); S17 (unused TomTom key published); LIVE-06 (hero not prioritised; four 300 KB+ photos in small home cards); LIVE-10, V22 (malformed `<img>`); LIVE-12 (`/en/` stub drops the query string); FN-17 (`?booking_sent=1` counts a conversion on any page view).

**Files:**
- Modify: `build.py` (`<head>` font and analytics tags; image tag emitters for the home photo strip, attractions gallery, home route cards and hero; service-worker emission / registration; the travel config that carries the TomTom key; the `/en/` redirect stub), `static/sw.js`, `static/analytics.js`, `static/community.js`, `.gitignore`
- Test: `tests/test_prelaunch_infra.py` (new), `tests/analytics.test.js`, `tests/community.test.js` + `tests/test_community_js.py` (new), `tests/sw.test.js` + `tests/test_sw_js.py` (new)

**Interfaces:**
- Consumes / produces: `window.RentUpAnalytics.track(name, params)` keeps its signature and return value; Task 2 calls it.

**Decisions:**
- **Fonts never block paint:** the Google Fonts stylesheet loads without blocking (`rel="preload" as="style"` switched to a stylesheet on load, with a `<noscript>` fallback; `display=swap` stays). Text renders at once in system fonts.
- **Analytics tag is `async`.** Events tracked before the tag has loaded wait in a queue (at most 20, at most 10 s) and are sent when it is ready; if it never loads they are dropped silently. `track()` returns `true` for a queued event.
- **`?booking_sent=1`** no longer produces any event.
- **Service worker:** cache name carries the build id (so each deploy replaces the cache and old caches are deleted on activate); cache-first only for content-hashed files under `/assets/`; everything else same-origin is network-first with the cache as offline fallback; requests with a query string, anything under `/admin/`, and non-GET requests are never cached. It takes control on update without waiting for tabs to close.
- **Community page:** every value from Firestore is rendered as text; `memberIds` is used only when it is an array; an author with no display name is shown with the page's existing word for a user, never an e-mail address or part of one; a missing or malformed `created` shows no date instead of throwing.
- **`.gitignore`:** `auth-users.txt`, `auth_raw.json` at any depth.
- **TomTom key:** if no script that ships to `dist/` reads it, it is not emitted (leave the setting in the YAML).
- **Images:** the hero image is not lazy and has `fetchpriority="high"`; the four home route-card photos are served at a width that fits a 348 px card on a 3× screen (≤ 1100 px wide) through whatever resizing step the build already has — if it has none, add one Pillow resize at build time for exactly those four, and keep `dist/` growth under 1 MB; malformed `<img>` attributes fixed in both emitters.
- **`/en/…` stub** keeps the query string and hash when it redirects.

- [ ] **Step 1: Read the findings in the live, security and visual reports.**
- [ ] **Step 2: Write failing tests.** `tests/test_prelaunch_infra.py`: on the six home pages no `<link rel="stylesheet" href="https://fonts.googleapis.com…">` outside `<noscript>`; the analytics `<script>` has `async` and not `defer`; hero `<img>` has `fetchpriority="high"` and no `loading="lazy"`; no `<img` in the home page fails a strict attribute parse (use `html.parser` and assert no attribute name contains `"` or `=`); `dist/sw.js` contains the build id and no literal `drive-on-v3`; no file in `dist/assets/` contains the TomTom key value from the settings; `/en/index.html` stub script uses `location.search` and `location.hash`; `.gitignore` lists both file names. `tests/analytics.test.js`: an event tracked before `window.umami` exists is delivered once after it appears; the 21st queued event is dropped; `?booking_sent=1` tracks nothing. `tests/community.test.js`: a group whose `memberIds` is an object with an HTML string renders no element from it; an author without a name shows no `@`; a row with `created: "x"` renders. `tests/sw.test.js`: with a fake `caches` and `fetch`, `/assets/x.abc123.js` is cache-first, `/ka/` is network-first, `/admin/bookings.html` and `/?utm_source=x` are never stored, old cache names are deleted on activate.
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run the tests, then the gate.**
- [ ] **Step 6: Browser evidence** (Playwright): block `fonts.googleapis.com`, `fonts.gstatic.com` and the analytics host → the `ka`, `ar` and `fa` home pages paint text within 2 s and the booking dialog still opens; load a home page twice with the service worker → second load still gets fresh HTML when the server copy changed; community page with a hostile group document shows text only. Save screenshots and the timing numbers.
- [ ] **Step 7: Commit.**

---

### Task 7: Texts stop contradicting each other; previews show the right brand

**Findings:** CN-03, LIVE-03 (link-preview image shows another brand and "120+ vehicles"; he / ar / fa pages get the English image); CN-04 ("full insurance" in car-page descriptions, six languages); CN-08 (customers told to e-mail; no address exists); CN-09 (ka and ru home pages state the CDW excess backwards); CN-10 (old office address in the winter article and `llms-full.txt`); CN-11 (Google Maps link shows a pin in central Georgia); CN-12 (saved contact says "Drive On"); CN-16 (three different totals of places and routes); CN-18, CN-19, CN-20, CN-23, CN-24, V18 (copy slips, structured data, leftovers, `llms` placeholders); CN-05, CN-07, CN-14, CN-17, CN-21, CN-22 (only where the site already has an agreed wording — otherwise list for the owner).

**Files:**
- Modify: `content/**/*.yml`, `make_og.py` and the Open Graph images it writes, the vCard file, `build.py` (only: the `llms*.txt` writers, the two lines with the Georgian typo `განვერიანდი`, the counts of places and routes, Open Graph image selection)
- Test: `tests/test_prelaunch_content.py` (new)

**Interfaces:** none.

**Decisions (each is the site's own existing wording, not a new fact):**
- **Insurance:** wherever a description says "full insurance" or its equivalent, it says what `content/settings/meta.yml` `org_desc` already says in that language ("CDW and TPL insurance included" and its five equivalents). CDW direction on the ka and ru home pages is corrected to what the en, he, ar, fa versions of the same entry say (the customer's liability is limited to the excess; the insurance covers the damage above it).
- **Reaching the company:** "call or e-mail" becomes call or WhatsApp, in each language, wherever no e-mail address is given.
- **Address:** every remaining mention of the old office address becomes the current one as `content/settings/site.yml` writes it in that language (145 Kristepore Kasteli St., Tbilisi). The Google Maps link becomes `https://www.google.com/maps?q=41.79003,44.72675` (the coordinates the owner supplied).
- **Brand:** `rentup.ge` in the saved contact; Open Graph images regenerated under **new file names** (so caches cannot serve the old ones) with the `rentup.ge` wordmark and no fleet-size or other numeric claim. For he, ar and fa: if Pillow in this environment cannot shape the script correctly (check the output image yourself), use an image with the wordmark and no sentence text rather than broken lettering.
- **Counts** of places and routes are the numbers the build actually publishes, taken from the data at build time, in every place that states them.
- **Owner-only items are not edited**: the +10% holiday surcharge (FN-08 / CN-06), young-driver amounts, prepayment, about-page company figures, exchange-rate hints, anything where two existing texts disagree and neither is clearly the agreed one. For each, write one line in your report: where, what disagrees, the options.

- [ ] **Step 1: Read the content report in full, LIVE-03 and V18.**
- [ ] **Step 2: Write failing tests** in `tests/test_prelaunch_content.py` over the built site: no page contains the old street name (take the string from the content report); no car page meta description contains the six "full insurance" phrasings listed in CN-04; the six home pages' `og:image` files exist, differ from the old file names, and he / ar / fa do not point at the English image; the vCard contains `rentup.ge` and not `Drive On`; `llms.txt` and `llms-full.txt` contain no `{` `}` placeholder; the contact pages link `google.com/maps?q=41.79003,44.72675`; every stated total of places equals the number of place pages built for that language; `განვერიანდი` appears nowhere.
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement; look at every regenerated image.**
- [ ] **Step 5: Run the tests, then the gate.**
- [ ] **Step 6: Commit.**

---

### Task 8: Manual edits survive the phone app — the `web` layer

**Why (found while implementing Task 5; audit CT-06, ADM-10):** the phone app publishes `fleet/{slug}` with a PATCH whose update mask lists only the fields it writes, and advances `updatedAt`. The panel writes the owner's manual values into those same top-level fields. So the next phone publish overwrites them, and with `phoneLive` off the document is then ignored: a car the owner hid reappears, a price he corrected reverts to the built one, a car he created in the panel disappears — silently. The owner must keep the phone bridge on to receive bookings in the app, so this would happen on launch day.

**Decision:** manual values live in a map field `web` inside the same document. The phone never writes it (its update mask does not name it), so it survives every phone publish.

```
fleet/{slug} = {
  name, p1, p7, p30, dep, cat, fuel, gear, drive, seats, …, retired, updatedAt   ← written only by the phone app
  web: { the same value fields the panel edits, retired?, at: <timestamp>, by: 'panel' }   ← written only by the panel
}
```

**Trust rule, version 2** (everything in Global Constraints still holds; this replaces how "manual" is decided):
- `hasWeb(doc)` ⇔ `doc.web` is a map and `doc.web.at` parses as a date.
- `phoneLive` **off**: a document with a `web` layer is described by `web` — price, specs, name, `retired` — always, whatever the phone wrote and whenever. Without a `web` layer nothing changes (a legacy manual document, top-level `webAt >= updatedAt`, is still honoured; any other document is ignored).
- `phoneLive` **on**: `web` wins while `web.at >= updatedAt` (or the document has no `updatedAt`). Once the phone publishes after the manual edit, the phone's top-level fields are used under the existing 72 h / 30 day rules — the owner chose the phone as the source of truth. The `web` layer stays stored but unused.
- A document that has only a `web` layer (a car created in the panel) is manual in both states.

**One shape in all three scripts, so they cannot drift.** Each script normalises every decoded document with one function before any existing logic sees it:

`layered(doc, settings)`:
- no `web` layer → `doc` unchanged;
- `phoneLive` on and `updatedAt` parses and `updatedAt > web.at` → `doc` without `web` (the phone wins; the existing rule sees a non-manual document);
- otherwise → a document made of `web`'s value fields with `webAt` and `updatedAt` both set to `web.at` (so the existing `manual()` is true), keeping the document id / slug.

**Files and owners:**
- `static/booking.js`, `tests/booking.test.js` — the implementer of Task 2, in `/home/claude/wt/dialog`.
- `static/catalogue.js`, `tests/catalogue.test.js`, `static/admin-fleet.js`, `tests/admin-fleet.test.js`, `tests/fleet-trust-contract.test.js`, `build.py` (`render_fleet_admin` / panel stylesheet only, if the panel text changes) — the implementer of Task 5, in `/home/claude/wt/panel`.

**Interfaces:**
- `static/catalogue.js`: the REST decoder also decodes `fields.web.mapValue.fields` into a plain object; `window.FH_CATALOGUE_API` gains `layered(doc, settings)`; `layered` is applied right after decoding, before the trust gate.
- `static/booking.js`: the same `layered` applied to the `fleet/{slug}` document it fetches, before its own checks.
- `static/admin-fleet.js`:
  - **Save** writes only `{ web: { …the effective values plus the owner's changes…, at: serverTimestamp(), by: 'panel' } }` with `mergeFields: ['web']` (the whole `web` map is replaced; no top-level field is touched), inside the existing transaction; the conflict check compares `web.at` and `updatedAt` with what the row was drawn from.
  - **`↩`** removes only the `web` field (`deleteField()`); it never deletes a document the phone wrote. A car that exists only as a `web` layer and has no site page keeps its separate **წაშლა**, which deletes the document.
  - Rows: the `ხელით` chip when the `web` layer is in effect. When `phoneLive` is on and the phone has published after the manual edit: the phone's values are shown as in effect, with a line that the earlier manual values are kept but not used, and `↩` to discard them.
  - The panel no longer says that a phone publish cancels a manual edit while `phoneLive` is off (it no longer does); the switch's explanation keeps saying that, when on, a later phone publish replaces the manual edit of that car.
  - A legacy manual document is shown as manual; saving it writes the `web` layer.

- [ ] **Step 1: Write failing tests** — one per rule row in each script's test file (`web` + off ⇒ `web` values even when `updatedAt` is newer; `web` + on + phone newer ⇒ phone values with the 72 h rule; `web` + on + phone older ⇒ `web`; `web` only ⇒ manual; `web.retired` + off ⇒ hidden even after a later phone publish; legacy manual unchanged; `web` present but `at` missing ⇒ ignored). Contract test: `layered` + trust from `static/catalogue.js` and `static/admin-fleet.js` agree on the whole matrix. Panel: save payload is exactly `{web: …}` with `mergeFields: ['web']`; `↩` issues a field delete, not a document delete.
- [ ] **Step 2: Run; confirm each fails for the stated reason.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests, then the gate.**
- [ ] **Step 5: Browser evidence** (stubbed backend): panel — hide a car, then simulate a phone publish of that document (newer `updatedAt`, `retired: false`, phone price) with `phoneLive` off → the row still shows hidden / the manual price; public fleet page with the same data → the car stays hidden and a manually priced car keeps the manual price; with `phoneLive` on the phone's values take over. Booking dialog for a manually priced car quotes the manual price under the same data.
- [ ] **Step 6: Commit.**
