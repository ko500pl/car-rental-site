"""პანელი და საიტი ერთსა და იმავეს ამბობენ: `tests/fleet-trust-contract.test.js`.

`static/catalogue.js` წყვეტს, რას ხედავს კლიენტი, `static/admin-fleet.js` კი —
რას ხედავს პატრონი. თუ ერთ-ერთი შეიცვალა, პატრონი ისევ იმ ფასს დაინახავს,
რომელიც საიტზე არ არის. node-ის გარეშე ტესტი გამოტოვდება, როგორც დანარჩენი
JS ტესტები.
"""

from __future__ import annotations

import pathlib
import shutil
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SUITE = ROOT / "tests" / "fleet-trust-contract.test.js"


class FleetTrustContractTest(unittest.TestCase):
    def test_the_panel_and_the_site_agree(self):
        self.assertTrue(SUITE.is_file(), f"{SUITE} აღარ არსებობს")
        node = shutil.which("node")
        if not node:
            self.skipTest("node არ არის — ტესტები CI-ში გაივლის")
        result = subprocess.run([node, str(SUITE)], cwd=str(ROOT), capture_output=True,
                                text=True, encoding="utf-8", errors="replace", timeout=120)
        if result.returncode:
            self.fail("fleet-trust-contract.test.js ჩავარდა:\n" + (result.stdout or "") + (result.stderr or ""))


if __name__ == "__main__":
    unittest.main()
