# Tighter database rules: what changes, and what does not

27 December 2026. **Prepared and tested, not published.** Nothing below is in force until you say yes and the rules are published.

"Rules" are the list, kept by Google Firebase (the service that stores the site's data), of who may write what. Every booking, saved route or photo passes through them. If they are too loose, a stranger can store rubbish; if they are too strict, a real customer is refused. In October the second thing happened to bookings, so this change was tested mainly against that.

## What stays exactly the same

- **Booking requests.** The booking rule was not touched; it is identical, letter for letter.
- **Cars, prices and availability**, and your access and the phone's access to them.
- **The phone app.** It writes bookings, cars, availability and partner claims. None of those rules changed.
- Saved routes, trip memories, groups and reviews in the database.

## What each change stops

| Where | What was possible | What is possible now |
|---|---|---|
| Shared routes | Any visitor, without registering, could store large blocks of any text, publicly readable | Only the fields the site writes, with size limits |
| Visited places | One visitor could create any number of large records | One record per visitor, at most 3,000 places (the site has about 500) |
| Customer profile | The e-mail field could hold a text of any length | At most 320 characters (the longest real address is 254) |
| Messages between visitors | A stranger could put a very long text in the message list another person sees | Titles up to 200 characters, message previews up to 4,000 (the site's form allows 2,000) |
| Partner companies | Any visitor could register as a company | Only a partner you have added, or you |
| Uploaded photos | Any "image", including SVG, a format that can carry program code | Any photo format the site's forms accept, except SVG. People may also delete their own photos |

The placeholder administrator entry named in the audit had already been removed in last night's version.

## What was tested

The rules were run on a **local test copy of the database** (Google's own test program, on our machine; the real database was not touched).

- 147 checks pass, twice in a row, with the same result. The 66 earlier checks, including every booking check, are among them, unchanged.
- For each limit we sent the largest record the site can realistically write (accepted) and an abusive one (refused). The old rules accepted 43 of those abusive records.
- We also went through every earlier version of the site, because a visitor's browser can keep an old page for a while. Those records are accepted too.

**Not tested: the photo rules.** There is no test copy for photo storage here. We checked the "any image except SVG" condition separately, but the full photo rules have only been read, not run. They are a separate file and can be published later, or not at all.

## What could go wrong

- **A visitor is refused when sharing a route, marking a place, saving a profile or writing a message.** The limits are well above what the site writes, so we do not expect it. Bookings cannot be affected by the new limits.
- **An SVG drawing is refused as a photo.** This is on purpose. Every other image format is accepted as before.
- **A new site feature needs a new field.** The rules must then be updated and published before the site.

## What remains open

- Limits count the stops in a route, not the length of each stop's name. One stop can still hold a long text (Firebase's own ceiling is 1 MB per record). Closing this needs a different way of saving routes.
- There is no limit on how many routes, messages or photos one visitor creates. That needs a separate Firebase protection (App Check), not rules.
- Saved routes, groups and reviews still accept extra fields. We left them alone; they are not part of this change.

## Publishing

**There is nothing for you to run today.** The new rules are kept apart from the site, on a separate branch (a parallel copy of the project). Until you say yes, nothing changes.

Please do not run `DEPLOY-RULES.bat` to publish them. It sends the `firestore.rules` file in your site folder, which is still the old one, and it would report "OK" all the same.

After your yes, two steps are done for you, in this order:

1. The new `firestore.rules` is put into your site folder and merged into the site's main branch. Without this step, the next run of `DEPLOY-RULES.bat` would quietly bring the old rules back.
2. The rules are published.

**The photo rules are a separate, later step.** The script does not publish them. The text now live in Firebase (Storage → Rules) must be saved to a file first, because we have not compared it with ours. Right after publishing, one JPEG and one HEIC (iPhone format) photo are uploaded as a test.

## Checking after publishing

**Bookings, automatic:** `python3 scripts/check_live_booking_rules.py` asks the live database whether it still accepts a booking, without creating one. It covers bookings only, and those rules do not change.

**What does change, by hand,** about five minutes, signed in on the site:

1. **Profile:** on the account page, change the name or phone and save. "Saved ✓" should appear.
2. **Share a route:** save a route in the trip planner, then press "Share" on it on the account page. A link should appear.
3. **Message:** on the community page, under public trips, write to the author of a route that belongs to another account. "✓" should appear. Then sign in as that author and reply. (Groups have no messages of their own; the button there only joins the group.)
4. **Visited place:** this cannot be checked by hand today. The current planner keeps visited places in the visitor's own browser, and no current page sends them to the database. Only old pages still open in someone's browser do. The local test covers it.

If any of the first three shows an error or "!", undo as below.

## Undoing

"Undo" means the previous rules file is put back and published again. It takes a few minutes and loses no data.

- **Database rules:** the previous file is `firestore.rules` as of commit `7b4fd73` (a commit is a saved version in the project's history). It is put back in the main branch too, so that the folder and the live rules match.
- **Photo rules:** the text saved before publishing is put back.
