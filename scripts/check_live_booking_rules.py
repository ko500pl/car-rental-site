#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Do the DEPLOYED Firestore rules accept the booking the site writes?

Why this exists
---------------
From 2026-10-18 to 2026-12-26 every booking request on rentup.ge failed with
``permission-denied``: the site had started writing a new field, the repo's
``firestore.rules`` allowed it, but the rules were never published
(DEPLOY-RULES.bat was not run). Every test in the repo was green, because they
read the file, not production. This script asks production itself.

How it stays harmless
---------------------
It never creates a booking. It sends ONE atomic commit with two writes:

1. the booking, exactly as ``static/booking.js`` → ``sendToCloud`` writes it;
2. an update to ``users/<own uid>`` that the rules allow but whose precondition
   (``exists: true`` on a document that does not exist) can never hold.

Rules are evaluated first: if they refuse the booking the answer is
``PERMISSION_DENIED``. If they accept it, the second write's precondition aborts
the whole commit (``NOT_FOUND`` / ``FAILED_PRECONDITION``) and nothing is
written. The only side effect is one anonymous Firebase sign-in — the same
thing a guest's browser does before sending a request.

Run after EVERY rules deploy and every site deploy that touches booking.js:

    python3 scripts/check_live_booking_rules.py

After the rules with the one-way fields (``oneWay``, ``oneWayGel``) are
published, add two more probes, sent the same never-committing way:

    python3 scripts/check_live_booking_rules.py --oneway

Without the flag nothing about them is asked: until those rules are live the
first of the two is refused, and that is not a fault of the ordinary booking.

Exit code 0 = the live site can take bookings; 1 = it cannot; 2 = could not tell.
"""
from __future__ import annotations

import json
import random
import string
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT = "rentup-ge"
DOCS_ROOT = f"projects/{PROJECT}/databases/(default)/documents"


def api_key() -> str:
    for line in (ROOT / "content" / "settings" / "auth.yml").read_text(encoding="utf-8").splitlines():
        if line.startswith("apiKey:"):
            return line.split(":", 1)[1].strip().strip("'\"")
    raise SystemExit("auth.yml-ში apiKey ვერ ვიპოვე")


def post(url: str, body: dict, token: str | None = None) -> tuple[int, dict]:
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read() or b"{}")


def enc(value):
    if isinstance(value, bool):
        return {"booleanValue": value}
    if isinstance(value, int):
        return {"integerValue": str(value)}
    if isinstance(value, float):
        return {"doubleValue": value}
    return {"stringValue": str(value)}


def rid(n: int = 20) -> str:
    return "".join(random.choice(string.ascii_letters + string.digits) for _ in range(n))


def site_booking(uid: str) -> dict:
    """Field for field what static/booking.js writes (``created`` is added as a
    server-time transform, exactly like the SDK's serverTimestamp())."""
    return {
        "uid": uid, "carSlug": "toyota-prius", "carName": "Toyota Prius",
        "start": "2027-01-25", "end": "2027-01-28", "days": 3, "drivers": 1,
        "dailyRateGel": 75, "rentalGel": 225, "depositGel": 300, "paymentDueGel": 525,
        "priceSource": "built", "currency": "GEL", "status": "pending", "paymentStatus": "required",
        "name": "Rules Probe", "phone": "+995 000 000 000", "email": "", "pickup": "", "dropoff": "",
        "withDriver": False, "notes": "non-mutating rules probe", "lang": "ka", "source": "site",
        "pageUrl": "https://rentup.ge/ka/",
    }


def least_booking(uid: str) -> dict:
    """The minimal document static/booking.js retries with (``least``) when the
    rules refuse the full one — the safety net that keeps the lead."""
    keep = ("uid", "carSlug", "start", "end", "days", "name", "phone", "status", "paymentStatus")
    return {k: v for k, v in site_booking(uid).items() if k in keep}


def oneway_checks(uid: str) -> list[tuple[str, str, dict, bool]]:
    """``--oneway``: the two optional fields of a return in another city."""
    fee = dict(site_booking(uid), dropoff="Batumi", oneWayGel=150, paymentDueGel=675)
    return [
        ("სხვა ქალაქში დატოვება საფასურით (oneWay, oneWayGel)", "ALLOW", dict(fee, oneWay=True), True),
        ("oneWayGel oneWay-ის გარეშე — უნდა იჭრებოდეს", "DENY", fee, True),
    ]


def probe(key: str, token: str, uid: str, doc: dict, server_created: bool = True) -> str:
    booking = {
        "update": {"name": f"{DOCS_ROOT}/bookings/{rid()}", "fields": {k: enc(v) for k, v in doc.items()}},
        "currentDocument": {"exists": False},
    }
    if server_created:
        booking["updateTransforms"] = [{"fieldPath": "created", "setToServerValue": "REQUEST_TIME"}]
    never = {
        "update": {"name": f"{DOCS_ROOT}/users/{uid}", "fields": {"name": {"stringValue": "probe"}}},
        "updateMask": {"fieldPaths": ["name"]},
        "currentDocument": {"exists": True},
    }
    status, body = post(f"https://firestore.googleapis.com/v1/{DOCS_ROOT}:commit?key={key}",
                        {"writes": [booking, never]}, token)
    err = (body.get("error") or {}).get("status")
    if err == "PERMISSION_DENIED":
        return "DENY"
    if err in ("NOT_FOUND", "FAILED_PRECONDITION"):
        return "ALLOW"
    return f"UNKNOWN({status} {err})"


def main() -> int:
    key = api_key()
    status, body = post(f"https://identitytoolkit.googleapis.com/v1/accounts:signUp?key={key}",
                        {"returnSecureToken": True})
    if status != 200:
        print("✗ ანონიმური შესვლა ვერ მოხერხდა:", status, (body.get("error") or {}).get("message"))
        print("  (Firebase Console → Authentication → Sign-in method → Anonymous უნდა იყოს ჩართული)")
        return 1
    token, uid = body["idToken"], body["localId"]

    checks = [
        ("ჯავშანი ზუსტად ისე, როგორც საიტი წერს", "ALLOW", site_booking(uid), True),
        ("იგივე priceSource-ის გარეშე (ძველი ქეშირებული გვერდი)", "ALLOW",
         {k: v for k, v in site_booking(uid).items() if k != "priceSource"}, True),
        ("ფასის გარეშე მოთხოვნა (carSlug any, priceSource none)", "ALLOW",
         dict(site_booking(uid), carSlug="any", carName="", dailyRateGel=0, rentalGel=0,
              depositGel=0, paymentDueGel=0, priceSource="none"), True),
        ("მინიმალური ჩანაწერი (booking.js-ის ხელახალი ცდა სრულის უარყოფის მერე)", "ALLOW", least_booking(uid), True),
        ("სხვისი uid — უნდა იჭრებოდეს", "DENY", dict(site_booking(uid), uid="someone-else"), True),
        ("status 'confirmed' შექმნისას — უნდა იჭრებოდეს", "DENY", dict(site_booking(uid), status="confirmed"), True),
        ("created სერვერის დროის გარეშე (ყალბი ჩანაწერი) — უნდა იჭრებოდეს", "DENY", site_booking(uid), False),
    ]
    if "--oneway" in sys.argv[1:]:
        checks += oneway_checks(uid)
    bad = unknown = 0
    for label, expect, doc, server_created in checks:
        got = probe(key, token, uid, doc, server_created)
        ok = got == expect
        if got.startswith("UNKNOWN"):
            unknown += 1
        elif not ok:
            bad += 1
        print(f"{'✓' if ok else '✗'} {got:6s} {label}" + ("" if ok else f"   ← მოსალოდნელი იყო {expect}"))
    if bad:
        print("\n✗ გამოქვეყნებული წესები საიტის ჯავშანს არ ემთხვევა — გაუშვით DEPLOY-RULES.bat და შეამოწმეთ თავიდან.")
        return 1
    if unknown:
        print("\n? პასუხი გაურკვეველია (ქსელი?) — სცადეთ თავიდან.")
        return 2
    print("\n✓ ცოცხალი საიტი ჯავშნებს იღებს: გამოქვეყნებული წესები იმას უშვებს, რასაც booking.js წერს.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
