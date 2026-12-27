# Pre-launch audit (2026-12-26/27) — findings and triage

**Why:** the owner starts paid advertising for rentup.ge on 2026-12-27 (Google, Meta, TikTok, AI
search; audiences: Georgian, Russian-speaking, Israel / Arab countries / Iran; landing page = the
home page of each language). He asked for a full design / UX / IT audit and for everything found
to be fixed. Advertising itself (tags, pixels, consent banners, campaign advice) is **out of
scope by his explicit instruction** — "go through the program".

**How it was audited:** seven independent auditors (security and rules, booking funnel, visual /
UX, admin pages, app ↔ site contract, content consistency, live-site health) worked on a frozen
snapshot of `ba90880` plus read-only probes of production. Their full reports (evidence, file and
line, reproduction scripts) are the detailed spec for every fix:

| Prefix | Report file (absolute path on the build machine) |
|---|---|
| FN | `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/reports/Booking-funnel-QA.md` |
| V | `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/reports/Visual-UX-design-audit.md` |
| ADM | `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/reports/Admin-panel-audit.md` |
| CT | `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/reports/App-site-contract-audit.md` |
| CN | `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/reports/Content-consistency-audit.md` (its own IDs are written `CT-nn`; this document calls them `CN-nn`) |
| LIVE | `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/reports/Live-site-health-audit.md` |
| S | `/tmp/claude-0/s/342987227701/scratchpad/prelaunch/reports/Security-and-rules-audit.md` |

## What a visitor must be able to rely on (the intent every fix serves)

1. **A request the site says it sent reaches the owner.** No path may show "sent" unless the
   request is in Firestore `bookings` (the only place the owner reads) — or the visitor is handed
   to WhatsApp / a phone call instead.
2. **A phone visitor from an ad can book, write on WhatsApp or call within one screen**, in his
   own language and reading direction, without the page zooming, jumping or hiding the controls.
3. **The site shows only prices and cars the owner stands behind.** The phone app is the long-term
   source of truth, but the owner has said its fleet is wrong today; nothing may publish that
   fleet onto the site until he switches it on.
4. **The owner can run the site from a browser on his phone**: see requests, fix a price, hide a
   car — without a page that lies about what the site currently shows.
5. **Texts do not contradict each other** on money, insurance, address or how to reach the company.
   No business fact is invented: a contradiction is resolved towards wording the site already
   uses elsewhere, or left for the owner.

## Already done before this plan (deployed)

| Finding | What was done |
|---|---|
| CT-01, S10, ADM-03, ADM-15, CT-11 | Root cause of "no bookings from the site": the deployed Firestore rules predated the `priceSource` field, so every booking was refused since mid-October. Rules redeployed (twice; second time with the owner's Google account as admin and forged-record protection). `/admin/bookings.html` rewritten: Google or e-mail sign-in, uid-list admins, live list with sound, call / WhatsApp, confirm / decline / delete. `scripts/check_live_booking_rules.py` proves production accepts what `booking.js` writes without writing anything. |
| S2 (server side), S4 (partly), S7 (delete) | New rules: `groups.memberIds` must be a list; booking create requires server time, valid dates, known `lang`, `source == 'site'`; admin may delete bookings, groups, reviews. |

## Triage — every remaining finding

`T1…T7` = task of `docs/superpowers/plans/2026-12-27-prelaunch-fixes.md`. **Owner** = needs a
business decision; reported, not decided. **Deferred** = judged not worth the risk the night
before launch; reported.

| Finding | Disposition |
|---|---|
| FN-01, S1, LIVE-01 | T1 |
| FN-02, S3, CN-01 | T1 |
| FN-03, V1, LIVE-07 | T3 |
| FN-04 | T2 |
| FN-05, V7, LIVE-02 | T3 |
| FN-06, S14 | T2 |
| FN-07 | T2 |
| FN-08, CN-06 (+10% holiday weeks promised, not charged) | Owner |
| FN-09, V2 | T2 |
| FN-10, FN-11, FN-12, FN-13, FN-14, FN-15, FN-16, FN-18 | T2 |
| FN-17 | T6 |
| V3, CN-12 (badge) | T2 |
| V4, V5, V6, V8, V10, V11, V12 | T3 |
| V9 | T4 |
| V13, V14, V15, V16, V19, V20, V21, V23, LIVE-11 | T3 (small and safe ones; the rest listed in the report) |
| V17 (illustrations), CN-13 (no car photos) | Owner (content) |
| V18, CN-20 | T7 |
| V22, LIVE-10 | T6 |
| ADM-01, ADM-02, ADM-04…ADM-08, ADM-10…ADM-14, ADM-16…ADM-20, CT-04, CT-06, CT-13 | T5 |
| ADM-09 | T5 |
| CT-02, CN-02 (customer told to pay; no payment step) | T2 (neutral wording); prepayment policy itself = Owner |
| CT-03 | T4 |
| CT-05 (first app sync republishes the app's wrong fleet) | T4 + T2 + T5 (`phoneLive` switch, default off) |
| CT-07 (panel-only car is an "orphan" in the app) | T5 (warning text); app change = Deferred |
| CT-08, S6 | T2 |
| CT-09 | T4 (safe normalisation only) |
| CT-10, CT-14 | Deferred (app-side) |
| CT-12 | T2 |
| CN-03, LIVE-03 | T7 |
| CN-04, CN-08, CN-09, CN-10, CN-11, CN-12 (vCard), CN-16, CN-18, CN-19, CN-23, CN-24 | T7 |
| CN-05 (young driver), CN-07 (home terms table), CN-14 (about figures), CN-17, CN-21, CN-22 | T7 where the site already has an agreed wording; otherwise Owner |
| CN-15 | T2 |
| LIVE-04, S9, S8 | T6 |
| LIVE-05 (Firebase loaded on every view) | Deferred (touches sign-in on every page; too risky tonight) |
| LIVE-06 | T6 |
| LIVE-08, S13 | T6 |
| LIVE-09 (837 MiB of 1 GB) | Owner (reported) |
| LIVE-12 | T6 |
| S5 (customer-supplied price has no floor) | Deferred; the console shows the price source, the owner agrees the price by phone |
| S11 | T4 |
| S12, S17 | T6 |
| S15, S16 (remaining rule gaps, storage rules) | Deferred — no third rules change before launch |
| S18, S19, S20, S21, S22 | Deferred / Owner (reported) |
