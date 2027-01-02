# Fee for leaving the car in another city — design

1–2 January 2027. **Approved by the owner**: he asked for it ("if the person says he will leave the car in another city, not Tbilisi, a fixed amount must be added, which I will enter in the app; add 'სხვა ქალაქში დატოვების საფასური' to the app, and it comes to the site"), the design was told to him, and he answered the one open question: one amount for all cities, for now ("ჯერ ჯერობით იყოს ერთი").

## Intent

A customer who returns the car outside Tbilisi pays one fixed fee. The owner sets the amount in the phone app; the site reads it and adds it to the booking total.

## Goals, non-goals, anti-goals

- Goals: the customer sees the fee as its own line before sending; the owner sees it on the request (console and phone); the amount has one source.
- Non-goals: different fees per city; a fee for collecting the car outside Tbilisi; delivery fees; online payment.
- Anti-goals: the site must never show or charge an amount the owner did not set; a stale amount must not be charged; an ordinary booking (no one-way) must be written exactly as today; a refused one-way booking must still reach the owner.

## Facts this rests on

- The site today says "one-way rentals on the Tbilisi↔Kutaisi↔Batumi routes start at 100 GEL; other cities by arrangement" (FAQ, home, pricing, six languages). The new fee replaces that sentence; no number stays in static text.
- The booking dialog's "return location" is free text, so the site cannot tell a city from a hotel name; the customer must say "another city" explicitly.
- The phone publishes while it is open; the site trusts phone data for 72 hours and only while the owner's switch (`fleet/_settings.phoneLive`) is on. The same rule applies to the fee.
- A new app version needs the source and the signing key, which are only on the owner's PC.

## Approaches

1. **A fee document beside the cars, read through the existing trust rule (chosen).** `fleet/_fees` holds the amount; the app writes top-level fields, the fleet panel may write a `web` layer exactly as for cars; the site uses the same `layered` / `fresh` functions. The booking gets two explicit fields.
2. Put the amount into `fleet/_settings`. One document less, but the panel's switch overwrites that document and the 72-hour rule would need a special case.
3. Fold the fee into the total only and mention it in the notes. No rules change, but the owner's records would have no fee field and the figure could not be checked.

Chosen: 1.

## The design

- **Source**: `fleet/_fees` — `oneWayGel` (number) and `updatedAt`, written by the phone app; optional `web: {oneWayGel, at, by: "panel"}` written by `/admin/fleet.html`. Effective value = `layered(doc, settings)`; honoured when `fresh(doc, 72 h, settings)` and the amount is a number above 0. No new trust definition.
- **Dialog**: beside "return location" a choice — in Tbilisi (default) / in another city. Choosing another city asks for the city (the existing return-location field). If the fee is known, a line "leaving the car in another city: +N ₾" appears and the total includes it; if not, the dialog says the fee is agreed with the office and adds nothing. Six languages.
- **Booking document**: `oneWay: true` when the customer chose another city; `oneWayGel: N` when the fee was known; `paymentDueGel` includes it; `rentalGel`, `dailyRateGel`, `depositGel` are untouched. An ordinary booking carries neither field.
- **Rules**: the `bookings` create rule accepts the two optional fields (`oneWay` must be `true`; `oneWayGel` a number 0–100,000 and only together with `oneWay`). Nothing else in that rule changes; if the rules are not yet published the dialog's existing minimal-document retry still delivers the request.
- **Agents**: the same choice in the agent form; the fee is added to what the guest pays, never to the commission base.
- **Owner's views**: the bookings console shows the one-way line (amount, or "to be agreed"); the fleet panel gets one card to set or clear the amount by hand (works before the new app is installed; once the app publishes a newer value, the app's wins, as for cars).
- **Texts**: the "from 100 GEL" one-way sentences become "possible for a fixed fee shown in the booking form; other arrangements on request", in six languages, in visible text and structured data.
- **Phone app (next version)**: settings field "სხვა ქალაქში დატოვების საფასური, ₾"; published to `fleet/_fees` with every publish run and at once when changed; a web request shows the one-way line. Built when the owner's PC is reachable.

## What only the owner does

Enters the amount (in the panel today, in the app after the update); installs the new app version; says yes to publishing the rules and the site.

## Left to the builder

Control type and layout, wording, where the panel card sits, app screen layout.
