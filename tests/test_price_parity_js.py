"""ერთი ფასის წესი დიალოგში, დამგეგმავსა და /app/-ში (tests/price-parity.test.js).

იგივე ტესტი ორჯერ ეშვება: თავის ნიმუშზე და build-ის ნამდვილ მანქანებზე — ზუსტად
იმ მონაცემით, რომელსაც გვერდები იღებენ (FH_CFG.cars და PLANNER_DATA.fleet).
node-ის გარეშე გამოტოვდება.
"""

from __future__ import annotations

import json
import os
import pathlib
import shutil
import subprocess
import tempfile
import unittest

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
SUITE = ROOT / "tests" / "price-parity.test.js"


class PriceParityJsTest(unittest.TestCase):
    def test_the_scripts_are_where_the_suite_expects_them(self):
        for name in ("booking.js", "workspace.js", "app-mobile.js"):
            self.assertTrue((ROOT / "static" / name).is_file(), name)
        self.assertTrue(SUITE.is_file())

    def run_suite(self, **env):
        node = shutil.which("node")
        if not node:
            self.skipTest("node არ არის — ტესტები CI-ში გაივლის")
        result = subprocess.run([node, str(SUITE)], cwd=str(ROOT), capture_output=True, text=True,
                                encoding="utf-8", errors="replace", timeout=120, env={**os.environ, **env})
        self.assertEqual(result.returncode, 0, (result.stdout or "") + (result.stderr or ""))

    def test_sample_cars(self):
        self.run_suite()

    def test_the_cars_the_build_publishes(self):
        fleet = build.planner_data("en")["fleet"]
        self.assertTrue(fleet)
        self.assertLessEqual({c["s"] for c in fleet}, set(build.CAR_PRICES))
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "cars.json"
            path.write_text(json.dumps({"season": build.SEASON_CFG, "cars": build.CAR_PRICES, "fleet": fleet}), encoding="utf-8")
            self.run_suite(PARITY_DATA=str(path))


if __name__ == "__main__":
    unittest.main()
