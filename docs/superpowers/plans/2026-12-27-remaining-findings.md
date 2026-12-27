# Remaining findings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish what the two earlier rounds left as deferred minors on rentup.ge (owner, 27 Dec evening: "continue"), and prepare — without deploying — the remaining Firestore / Storage rule hardening for his yes.

**Architecture:** unchanged. Three tasks, three worktrees, disjoint files: scripts (Task 1), wording and CSS (Task 2), rules on a separate branch that is not merged (Task 3).

**Tech Stack:** unchanged.

**Spec:** the deferred-minor lists in the Claude project docs `claude/rentup-prelaunch-audit-2026-12-27.md` and `claude/rentup-owner-delegated-decisions-2026-12-27.md`, restated in the tasks below; audit reports under `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/reports/` for detail (visual report V15, V19, V21; security report S15, S16).

## Global Constraints

- **All Global Constraints of `docs/superpowers/plans/2026-12-27-prelaunch-fixes.md` apply verbatim — read that section first**, with the refinement of `docs/superpowers/plans/2026-12-27-owner-delegated-decisions.md` (its Decisions table D1–D16 is settled; do not reopen it). The site is live with paid ads: nothing may put the booking path at risk.
- The trust rule and `layered` / `hidden` / `slugKey` (Task 8 of the first plan; `tests/fleet-trust-contract.test.js`) are the single definition of which car is hidden. Do not write a second one.
- Firestore reads stay cheap: the fleet list is read at most once per tab per 5 minutes (`sessionStorage['rentup.fleet.v1']`) and only when something that needs it is on or near the screen.
- Not in this plan (controller's decision): loading Firebase lazily; the list of cars and prices; the owner's outside accounts; **deploying any rules** (Task 3 only prepares them).
- New Python tests: `tests/test_remaining_<task>.py`.

---

### Task 1: Scripts — hide is complete, Android back closes the dialog, small leftovers

**Files:**
- Modify: `static/catalogue.js`, `static/workspace.js`, `static/app-mobile.js`, `static/booking.js`, `static/community.js`, `build.py` (which pages load `catalogue.js`; the `/app/` data; `scripts/make_marketing_pack.py` is also yours)
- Test: the existing `tests/*.test.js` of each script, `tests/test_remaining_code.py`

**Interfaces:**
- Produces: on every page that shows a car by name with a price — home, fleet, car pages, route pages, `/car-rental/` pages, the trip planner (`/map/`) — a car hidden by the trust rule is not shown. `static/catalogue.js` announces the hidden set once it knows it (`document` event `fh:fleet-hidden`, `detail.slugs` = array of site slugs; also available as `window.FH_CATALOGUE_API.hiddenSlugs()` returning the last known array) so `static/workspace.js` can drop those cars from its list without reading Firestore itself.

**What to do:**
- **Hidden car everywhere:** route pages and `/car-rental/` pages print cars as `stop-card` blocks with name, price and link; the planner lists cars from its page config. Hide them when the trust rule hides the car (the built page stays as it is when Firestore is unreachable or `phoneLive` is off and there is no `web` layer). The planner must not suggest or pre-select a hidden car. `/app/`: same if it is a contained change; otherwise say why not.
- **Android back button:** opening the booking dialog adds one history entry; Back closes the dialog instead of leaving the page; closing the dialog by its own button removes that entry; the planner's `#tour=…` / `#trip=…` addresses and the language switcher keep working; a page reload with the dialog open does not leave a stuck entry. Never open the dialog on `popstate`.
- **`/app/` "+ day"** no longer drops a trip longer than 14 days to 14 (cap 366, as the link parser).
- **Community lists:** a load that hangs for 12 s shows the existing empty-state text (no new strings).
- **`booking.js`:** when the exact fleet document exists and `phoneLive` is on, a newer honoured spelling variant already present in the tab cache wins (no extra read).
- **Marketing pack generator** keeps the existing Google review link in `docs/marketing/REVIEW_REQUEST_TEMPLATES.md` when regenerating.

- [ ] **Step 1: Read the code; list each change with its test.**
- [ ] **Step 2: Write the failing tests** (node VM tests for each behaviour; `tests/test_remaining_code.py` for which built pages load `catalogue.js`).
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run the tests, then the gate.**
- [ ] **Step 6: Browser evidence** (stubbed backend; iPhone 13 and Pixel 7 profiles; ka, ru, ar): a `web`-retired car is absent from a route page, a `/car-rental/` page and the planner list, present when not retired; Back closes the dialog on home, a car page and `/map/#tour=…` and the page stays; count of Firestore requests on a route page that is never scrolled to the cars: zero.
- [ ] **Step 7: Commit.**

---

### Task 2: Wording and layout leftovers

**Files:**
- Modify: `content/**/*.yml` (not `content/settings/booking.yml`), `theme.py`, `build.py` (only the pricing caption and the helpers that print hand-typed tables / ranges)
- Test: `tests/test_remaining_content.py`

**Interfaces:** none.

**What to do:**
- The "How to rent a car" post says minivan 7–8 seats (ka, ru, fa): 7–9, as the fleet page.
- Persian: one term each for the commercial van and the economy class everywhere — the Terms' terms (`ون باری`, `اکونومی`).
- Home page deposit text (six languages) says when a cash deposit is returned, with the wording the hub page now uses (card: released within 3 business days; cash: returned on the spot).
- Pricing caption does not claim the National Bank rate when the build used the fallback rate.
- Numeric ranges in right-to-left pages (for example `5–7`, `300–1,200`) always read left to right, in hand-typed tables too.
- Visual report V15 (fleet page: first car far down on phones; wide tables cut at the edge with no swipe hint), V19 (contact page typography; right-to-left hours), V21 (right-to-left and i18n polish): do the parts that are small and safe; list the rest with the reason.

- [ ] **Step 1: Read the findings; grep the built site in six languages.**
- [ ] **Step 2: Write failing tests over the built site.**
- [ ] **Step 3: Run; confirm each fails for the stated reason.**
- [ ] **Step 4: Implement; look at phone screenshots (320 / 390 px; ka, ar, fa) of the fleet page, the contact page and one page with a wide table, before and after.**
- [ ] **Step 5: Run the tests, then the gate.**
- [ ] **Step 6: Commit.**

---

### Task 3: Rule hardening, prepared and proven — not deployed, not merged

**Files:**
- Modify: `firestore.rules`, `storage.rules`, `scripts/rules_emulator_test.mjs`
- Create: `docs/rules-hardening-2026-12-27.md` (what changes, for the owner, in plain words)

**Interfaces:** none. This task's branch is **not** merged into the site branch; the controller offers it to the owner.

**What to do (security report S15, S16):** size and shape limits on `sharedTrips` and `userPlaces` documents (they accept any 900 KB document from an anonymous account today); a bound on `users.email`; conversations can only be opened by a participant with sane `title` / `lastMessage` lengths; `companies/{uid}` cannot be created by just anyone (read how the site and the owner's phone app use it before deciding the rule; if unsure, leave it and explain); `storage.rules`: uploads restricted to jpeg / png / webp with the existing size cap, owners can delete their own files. **Every document the site and the phone app write today must still be accepted** — above all the booking create rule, which must not change by one character. Prove it: every existing emulator case still passes unchanged, plus one allow and one deny case per new limit, built from what `static/*.js` actually writes (read the writers: `static/auth.js`, `static/trip.js`, `static/workspace.js`, `static/community.js`, `static/explorer.js`) and from the phone app's writers in `/home/claude/leasor/lib/services/cloud/` (read-only).

- [ ] **Step 1: List every writer of each touched collection and the exact fields and sizes it writes.**
- [ ] **Step 2: Add the emulator cases; run them against the current rules; confirm the new deny cases fail (are allowed) today.**
- [ ] **Step 3: Change the rules; run the whole suite twice.**
- [ ] **Step 4: Write `docs/rules-hardening-2026-12-27.md`.**
- [ ] **Step 5: Commit on this task's branch only.**
