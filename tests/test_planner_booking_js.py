"""მგზავრობის დამგეგმავის (static/workspace.js) და /app/-ის
(static/app-mobile.js) „მანქანის დაჯავშნის“ შემოწმება.

ორივე მოთხოვნას მკვდარ მისამართზე აგზავნიდა და „გაიგზავნა“-ს წერდა. ახლა
დამგეგმავი საიტის ჩვეულებრივ დიალოგს ხსნის, სადაც ის არ არის — WhatsApp-ს.

თვითონ ტესტები `tests/planner-booking.test.js`-შია და node-ს სჭირდება. თუ
node არ არის, ტესტი გამოტოვდება და არ ჩავარდება.
"""

from __future__ import annotations

import pathlib
import shutil
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SUITE = ROOT / "tests" / "planner-booking.test.js"
SCRIPTS = [ROOT / "static" / n for n in ("workspace.js", "app-mobile.js")]


class PlannerBookingJsTest(unittest.TestCase):
    def test_the_script_is_where_the_suite_expects_it(self):
        # A renamed or moved file would make the suite below skip silently
        # rather than fail, which is the one outcome worse than failing.
        for script in SCRIPTS:
            self.assertTrue(script.is_file(), f"{script} აღარ არსებობს")
        self.assertTrue(SUITE.is_file(), f"{SUITE} აღარ არსებობს")

    def test_the_planner_hands_the_request_over(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node არ არის — ტესტები CI-ში გაივლის")

        result = subprocess.run(
            [node, str(SUITE)],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=120,
        )
        if result.returncode:
            self.fail(
                "planner-booking.test.js ჩავარდა:\n"
                + (result.stdout or "")
                + (result.stderr or "")
            )


if __name__ == "__main__":
    unittest.main()
