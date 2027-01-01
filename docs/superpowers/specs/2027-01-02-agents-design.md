# Agents (hotel receptionists) who book cars for guests and earn a commission — design

2 January 2027. **Approved by the owner** ("კი სწორია") as stated to him in the conversation; this file writes that down.

## Intent

Hotel receptionists and similar people ("agents") sell RentUp's cars to their guests. Each gets a login on rentup.ge, sees the real fleet with the standard price and the free / busy days, books a car for a guest, may sell above the standard price, and earns a commission. The owner registers agents and sets, per agent, where the agent is and two percentages.

## Goals, non-goals, anti-goals

- Goals: the owner creates and switches off agents himself; an agent books in under a minute on a phone; the owner sees, per agent and per month, what was sold and what commission is due, and marks it paid.
- Non-goals: online payment; payouts; agents registering themselves; agents seeing each other or anyone else's customers; changes to the phone app; six languages (the agent page is Georgian, English, Russian; admin pages are Georgian).
- Anti-goals: the public booking path must not change (the `bookings` create rule stays byte-identical); an agent must never get the existing **partner** role (partner rental companies can read customer requests released to the board); nothing an agent types may decide his own commission rate.

## Facts this rests on

- Money: the company takes the full amount from the guest at hand-over and pays the agent afterwards (owner, 2 Jan).
- Commission (owner): a percentage of the rental at the standard price, plus a percentage of whatever was charged above it. Example told to the owner: 100 ₾ × 3 days sold at 120 ₾/day with 10 % and 50 % → standard 300 → 30 ₾; above standard 60 → 30 ₾; total 60 ₾. Deposit and delivery are outside the base.
- Commission counts only for a booking the owner has confirmed (status `confirmed` or `completed`); declined or cancelled bookings earn nothing.
- The percentages in force when the booking was made stay with that booking.
- Free / busy days come from the phone app (`availability/{slug}`, per model, 180 days ahead) and are only as fresh as the last time the app was open; the site trusts them for 72 hours. So an agent's booking is a request the owner confirms, exactly like a site booking.
- The site shows only the real fleet (owner's decision of 1 Jan); agents see the same cars and prices as the public fleet page, through the same trust rule.

## Approaches

1. **Agent data beside the booking, not in it (chosen).** The agent's booking is an ordinary `bookings` document written under the existing rule; what is special about it (agent, standard amount, sold amount, the two percentages) lives in a new document `agentSales/{bookingId}` written in the same batch. The critical rule and the phone app are untouched; the phone shows the request like any other, with the agent named in the notes.
2. New fields on the booking document. One document, but the `bookings` create rule must change and the phone app must be proven to tolerate the fields.
3. A server (Cloud Function) that creates bookings for agents. Strongest checks, but needs the paid Firebase plan and a deploy pipeline that does not exist yet.

Chosen: 1 — it cannot break public bookings, needs no server, and the owner's browser computes the commission from numbers the rules have checked.

## The design

- **Role.** `agents/{uid}`: name, place, phone, e-mail, `basePct`, `markupPct`, `active`, note. Only admins write it; the agent reads his own. A rules function `agent()` = signed in, document exists, `active == true`.
- **Admin page `/admin/agents.html`** (Georgian, linked from the admin hub). *Agents*: add (name, place, phone, e-mail, a temporary password the owner types, the two percentages), edit, switch off / on. The login is created in a second, separate sign-in session in the browser so the owner stays signed in. *Commissions*: month filter; per agent totals; each sale with car, dates, standard, sold, commission, status; "paid" mark; CSV download.
- **Agent page `/agent/`** (ka / en / ru, not indexed, not in the sitemap, no link from public pages): sign in with e-mail and password; cars with standard price; for chosen dates each car says free, busy or "ask" (no fresh calendar); booking form — guest's name and phone, dates, pick-up place, notes, and the daily price, which cannot go below the standard; the page shows the commission for this sale before sending; "my bookings" with status, commission and whether it was paid; change own password.
- **Standard amount** = what the public booking dialog would quote for the same car and dates (tiers and season included), deposit excluded. One pricing function, exported from `static/booking.js`; no second implementation.
- **Sale record** `agentSales/{bookingId}`: agent uid, name and place as they were, car, dates, days, `stdGel`, `soldGel`, `basePct`, `markupPct`, created. Rules: only an active agent, only for a booking he is creating in the same batch, `soldGel ≥ stdGel > 0`, and both percentages must equal his `agents` document. Afterwards only admins change it (paid mark).
- **Commission** = `stdGel × basePct / 100 + (soldGel − stdGel) × markupPct / 100`, rounded to 0.01 ₾; computed in one shared function used by both pages.
- **Bookings console**: a booking that has a sale record shows the agent, the standard and sold amounts, and a warning when the standard amount is lower than the car's lowest current rate.
- **Phone app**: receives the request as usual; guest's name and phone in the usual fields; first line of the notes names the agent and place.

## What only the owner does

Types each agent's temporary password and hands it over; confirms bookings; pays commissions; says yes to publishing the site and the rules.

## Left to the builder

Page layout, calendar presentation, wording in three languages, CSV columns, file layout.
