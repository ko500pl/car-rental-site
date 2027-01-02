"""firestore.rules: სხვა ქალაქში დატოვება (oneWay, oneWayGel).

ჯავშნის ბლოკი ძველს (commit 0412448) უნდა უდრიდეს, ქვემოთ ჩამოთვლილი
დამატებების გარდა — სიმბოლომდე. ქცევას ნამდვილ წესების ძრავაზე
scripts/rules_emulator_test.mjs ამოწმებს.
"""
import contextlib
import hashlib
import importlib.util
import io
import re
import subprocess
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
OLD_COMMIT = "0412448"
# ბლოკის sha256 იმ commit-ზე. CI მხოლოდ ბოლო commit-ს იღებს (git-ის ისტორია იქ არ
# არის), ამიტომ ტოლობას ეს რიცხვი ამტკიცებს; ისტორიიდან ტექსტი მხოლოდ მაშინ იკითხება, როცა არის.
OLD_SHA256 = "88a2c57e24a0829fa6ba135989c6f11702477d3b178e902ba7cf7378e0b8c2c3"

ADDED_NAMES = ",'oneWay','oneWayGel'"
ADDED_ONE_WAY = """\
        && (!request.resource.data.keys().hasAny(['oneWay'])
          || request.resource.data.oneWay == true)
"""
ADDED_ONE_WAY_GEL = """\
        && (!request.resource.data.keys().hasAny(['oneWayGel'])
          || (request.resource.data.oneWay == true
            && request.resource.data.oneWayGel is number
            && request.resource.data.oneWayGel >= 0
            && request.resource.data.oneWayGel <= 100000))
"""


def bookings_block(rules):
    found = re.findall(r"^    match /bookings/\{id\} \{.*?^    \}\n", rules, re.S | re.M)
    if len(found) != 1:
        raise AssertionError(f"match /bookings/{{id}}: {len(found)} ბლოკი, უნდა იყოს 1")
    return found[0]


def without_additions(block):
    for added in (ADDED_NAMES, ADDED_ONE_WAY, ADDED_ONE_WAY_GEL):
        if block.count(added) != 1:
            raise AssertionError(f"უნდა იყოს ზუსტად ერთხელ, არის {block.count(added)}: {added}")
        block = block.replace(added, "")
    return block


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def old_rules():
    """ძველი ფაილი git-ის ისტორიიდან, ან None, თუ ისტორია აქ არ არის."""
    try:
        run = subprocess.run(["git", "show", OLD_COMMIT + ":firestore.rules"], cwd=ROOT, capture_output=True)
    except OSError:
        return None
    return run.stdout.decode("utf-8") if run.returncode == 0 else None


class OneWayRulesTest(unittest.TestCase):
    maxDiff = None

    def setUp(self):
        self.block = bookings_block((ROOT / "firestore.rules").read_text(encoding="utf-8"))

    def test_block_is_the_old_one_plus_exactly_the_additions(self):
        rest = without_additions(self.block)
        old = old_rules()
        if old is not None:
            self.assertEqual(sha(bookings_block(old)), OLD_SHA256)
            self.assertEqual(rest, bookings_block(old))
        self.assertEqual(sha(rest), OLD_SHA256)

    def test_additions_are_in_the_create_rule(self):
        create = self.block.split("allow create:", 1)[1].split(";", 1)[0]
        names = create.split("hasOnly([", 1)[1].split("])", 1)[0]
        self.assertTrue(names.endswith(ADDED_NAMES))
        self.assertIn(ADDED_ONE_WAY + ADDED_ONE_WAY_GEL, create)


class LiveCheckScriptTest(unittest.TestCase):
    """ქსელი ჩანაცვლებულია: production-ს ტესტი არ ეხება."""

    def run_script(self, *args):
        spec = importlib.util.spec_from_file_location("live_rules", ROOT / "scripts" / "check_live_booking_rules.py")
        script = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(script)
        commits = []

        def post(url, body, token=None):
            if "accounts:signUp" in url:
                return 200, {"idToken": "t", "localId": "probe-uid"}
            commits.append(body["writes"])
            f = body["writes"][0]["update"]["fields"]
            good = (f["uid"] == {"stringValue": "probe-uid"} and f["status"] == {"stringValue": "pending"}
                    and "updateTransforms" in body["writes"][0]
                    and ("oneWayGel" not in f or f.get("oneWay") == {"booleanValue": True}))
            return (404, {"error": {"status": "NOT_FOUND"}}) if good else (403, {"error": {"status": "PERMISSION_DENIED"}})

        with mock.patch.object(script, "post", post), mock.patch("sys.argv", ["check", *args]), \
                contextlib.redirect_stdout(io.StringIO()):
            code = script.main()
        return code, commits

    def test_default_run_asks_nothing_about_one_way(self):
        code, commits = self.run_script()
        self.assertEqual((code, len(commits)), (0, 7))
        self.assertNotIn("oneWay", repr(commits))

    def test_flag_adds_two_probes_that_never_commit(self):
        code, commits = self.run_script("--oneway")
        self.assertEqual((code, len(commits)), (0, 9))
        allow, deny = (writes[0]["update"]["fields"] for writes in commits[7:])
        self.assertEqual(allow.pop("oneWay"), {"booleanValue": True})
        self.assertEqual(allow["oneWayGel"], {"integerValue": "150"})
        self.assertEqual(allow, deny)
        for writes in commits:
            self.assertEqual(len(writes), 2)
            self.assertEqual(writes[1]["currentDocument"], {"exists": True})
            self.assertTrue(writes[1]["update"]["name"].endswith("/users/probe-uid"))


if __name__ == "__main__":
    unittest.main()
