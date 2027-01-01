# WhatsApp notice to the company for every new booking request — design

1 January 2027. Status: **waiting for the owner's approval.** Nothing is built.

## Intent

When a booking request arrives from rentup.ge, the company's WhatsApp number gets a message at once, so a request is seen without opening the phone app or the web console. Owner's words: not urgent for today's requests; "in general, so that new ones arrive". One recipient: the company's number (the one printed on the site).

## Goals, non-goals, anti-goals

- Goal: one WhatsApp message per new booking request, within about a minute, with enough in it to call the customer back (car, dates, name, phone, total) and a link to the console.
- Non-goals: a confirmation to the customer; answering from WhatsApp; Telegram or e-mail; notices for anything other than new booking requests.
- Anti-goals: a booking must never fail, slow down or change because the notice failed; no secret in the site's pages or in the repository; a bot must not be able to run up a bill or flood the owner's phone.

## Constraints

- The site is static and has no server. WhatsApp can be sent automatically only by a server holding a secret token.
- Meta (checked 1 Jan 2027): business-initiated messages need an approved template; a utility template is charged per delivered message at the recipient country's rate (Georgia = "Rest of Central & Eastern Europe"; the rate card was not readable — confirm before go-live). A number already used in WhatsApp cannot be registered as the sender unless its account is deleted, so **the sender must be a second number** that can receive an SMS or a call; the company's own number stays as it is and is only the recipient. A permanent token comes from a "system user". "Direct Send" (no template) is only for large accounts — not used.
- Firebase: Cloud Functions need the Blaze (pay-as-you-go) plan; the project is on the free plan today.
- The phone app reads booking documents; their shape must not change.
- Standing rules of this project: the owner enters every password, token and payment detail himself; nothing is published without his yes.

## Approaches

1. **Firebase Cloud Function triggered by the new booking document (chosen).** Runs inside the project that already stores bookings; fires for every booking however it was written; cannot be called by a stranger; deployed from the owner's PC by a double-click script like the rules. Needs Blaze.
2. Cloudflare Worker called by the browser after the booking is saved. No Blaze, but one more account; anyone can call the address, so it must re-read the booking with a Google service key to avoid being used to spam the owner at his cost; a customer who closes the page early sends no notice.
3. An unofficial "WhatsApp to yourself" relay service. Free and quick, but customers' names and phones pass through an unknown third party, and it can stop without warning.

Chosen: 1 — fewest moving parts, nothing a stranger can trigger, and it covers requests from the planner and `/app/` too. The owner handed over the how; this is the builder's call.

## The design

- A function `notifyNewBooking` (2nd generation, Firestore "document created" trigger on `bookings/{id}`, same region as the database) sends one utility-template message through the WhatsApp Cloud API from the sender number to the company number.
- Message (template in Georgian, text fixed, values filled in): car · from–to (days) · customer's name · customer's phone · total in ₾ (or "price on request") · language · `rentup.ge/admin/bookings.html`. Values are trimmed and stripped of line breaks; no free text from the customer's notes.
- Result is recorded in a separate admin-only collection `notifications/{bookingId}` (`sent` / `failed`, time, Meta's message id or error). Booking documents are not touched. The same record makes the function idempotent: a second firing for the same booking sends nothing.
- Flood guard: at most 20 notices per hour; beyond that one message "more requests are waiting — open the console" per hour.
- Failure: logged, recorded, never retried in a loop, never visible to the customer. The web console and the phone app keep working exactly as now.
- Secrets: the WhatsApp token, the sender's phone-number id and the recipient number live in Firebase's secret store, typed by the owner on his PC; none in the repository.
- Rules: `notifications` readable by admins only, no client writes.
- Tests: the function's logic with a stubbed WhatsApp endpoint (sent, failed, duplicate firing, flood, missing fields, six languages, test bookings); the rules case for `notifications`. After deploy: the owner sends one real request and the message arrives.
- `DEPLOY-FUNCTIONS.bat` beside `DEPLOY-RULES.bat`.

## What only the owner can do

1. Upgrade the Firebase project `rentup-ge` to Blaze (needs a payment card) and set a small budget alert.
2. Provide a second phone number that is not on WhatsApp and can receive an SMS.
3. In Meta: a business portfolio, an app with WhatsApp, register the sender number, submit the template (exact text supplied), create the permanent token.
4. Type the token once on his PC; double-click the deploy script.

## Left to the builder

Region, Node version, file layout under `functions/`, exact template wording and variable order, the wording of the flood message, log format.
