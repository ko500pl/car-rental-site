"""გაშვების წინა გასწორებები: ფასების პანელი და მართვის მთავარი გვერდი.

ლოგიკა `tests/admin-fleet.test.js`-შია; აქ მხოლოდ ის, რასაც გენერატორი და
სტატიკური `admin/index.html` აძლევს.
"""

from __future__ import annotations

import pathlib
import re
import unittest

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent


class FleetPanelShellTests(unittest.TestCase):
    def setUp(self):
        self.html = build.render_fleet_admin()

    def test_shared_sign_in_loads_before_the_panel(self):
        self.assertLess(self.html.index("admin-common"), self.html.index("admin-fleet"))

    def test_no_public_stylesheet_and_no_claim_check(self):
        # საჯარო თემა ცხრილს თეთრს ხატავდა და ტექსტს ღიას (ADM-14).
        self.assertNotIn('rel="stylesheet"', self.html)
        self.assertNotIn("claims.admin", self.html)
        self.assertNotIn("claims.admin", (ROOT / "static" / "admin-fleet.js").read_text(encoding="utf-8"))
        self.assertIn(build.ADMIN_BASE_CSS, self.html)

    def test_page_says_it_is_loading_before_any_script_runs(self):
        self.assertRegex(self.html, r'<main id="fleet-admin">.*იტვირთება….*</main>')

    def test_owner_email_never_reaches_the_public_collection(self):
        # `fleet` ყველას ეკითხება და catalogue.js მას მნახველის ბრაუზერში ინახავს.
        script = (ROOT / "static" / "admin-fleet.js").read_text(encoding="utf-8")
        self.assertIn("updatedBy: WRITER", script)
        self.assertIn("var WRITER = 'panel';", script)
        # ერთადერთი დარჩენილი გამოყენება — „ვინ ვარ შესული" სათაურში.
        self.assertEqual(re.findall(r".*user\.email.*", script).__len__(), 1)
        self.assertIn('class="admin-user">\' + esc(user.email', script)

    def test_field_that_changes_nothing_is_gone(self):
        self.assertNotIn("units", build.fleet_admin_cfg()["labels"])


class HubTests(unittest.TestCase):
    def setUp(self):
        self.html = (ROOT / "admin" / "index.html").read_text(encoding="utf-8")

    def test_two_working_pages_come_first(self):
        links = re.findall(r'<a[^>]+href="([^"]+\.html)"', self.html.split("<h1>", 1)[1])
        self.assertEqual(links[:2], ["bookings.html", "fleet.html"])
        self.assertIn("ჯავშნის მოთხოვნები", self.html)
        self.assertIn("ფასები და ავტოპარკი", self.html)

    def test_no_dead_ends_and_no_false_promise(self):
        self.assertNotIn("cms", self.html)
        self.assertNotIn("1–2", self.html)

    def test_does_not_send_the_owner_to_himself(self):
        # გვერდს „საიტის მართვა" ჰქვია: „ვინც საიტს მართავს" თვითონ პატრონია.
        self.assertNotIn("ვინც საიტს მართავს", self.html)


if __name__ == "__main__":
    unittest.main()
