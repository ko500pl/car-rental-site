"""დარჩენილი წვრილმანები, ამოცანა 1: რომელ გვერდს სჭირდება catalogue.js და რა
ნიშნებს პოულობს ის იქ; Google-ის შეფასების ბმული პაკეტის ხელახლა აწყობისას.

ქცევა node-ის ტესტებშია (`tests/*.test.js`)."""

from __future__ import annotations

import json
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import build

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import make_marketing_pack as mp  # noqa: E402

LOADS = re.compile(r'<script defer src="/assets/catalogue\.')


def fh(html, name):
    return json.loads(re.search(r"window\." + name + r"=(\{.*?\});", html, re.S).group(1))


def car_cards(html):
    """[(ბარათის ატრიბუტები, მანქანის slug)] — სხვა `stop-card` (ადგილი, კატეგორია) არ ითვლება."""
    out = []
    for part in html.split('<div class="card stop-card"')[1:]:
        car = re.search(r'<h3><a href="[^"]*?/([a-z0-9-]+)/">', part)
        if car and car.group(1) in build.CARS:
            out.append((part.split(">", 1)[0], car.group(1)))
    return out


class CatalogueScriptTest(unittest.TestCase):
    """გვერდი, რომელიც მანქანას სახელითა და ფასით აჩვენებს, დამალვის წესს ტვირთავს."""

    @classmethod
    def setUpClass(cls):
        # ამ სახელებს build() ფაილების ჩაწერისას ავსებს; აქ მხოლოდ HTML გვჭირდება.
        names = {k: f"/assets/{k}.js" for k in ("explorer", "workspace", "app_mobile")}
        for target, values in ((build.ASSET, names), (build.TRAVEL_ASSET, {l: "/assets/travel.js" for l in build.LANGS})):
            patch = mock.patch.dict(target, {k: v for k, v in values.items() if k not in target})
            patch.start()
            cls.addClassCleanup(patch.stop)

    def with_script(self, html, lang):
        self.assertEqual(len(LOADS.findall(html)), 1)
        # `</` escape-ის გამო JSON მთლიანად უნდა იკითხებოდეს.
        self.assertTrue(fh(html, "FH_CAT")["book"])
        self.assertEqual(set(fh(html, "FH_CFG")["cars"]), set(build.CARS))

    def test_route_pages_mark_their_cars(self):
        for lang in build.LANGS:
            slug, route = next((s, r) for s, r in build.ROUTES.items()
                               if any(c["category"] == r["car_category"] for c in build.CARS.values()))
            html = build.render_route(lang, slug, route)
            with self.subTest(lang=lang):
                cards = car_cards(html)
                self.assertTrue(cards)
                for attrs, car in cards:
                    self.assertIn(f' data-car="{car}"', attrs)
                self.with_script(html, lang)

    def test_car_rental_pages_mark_their_cars(self):
        # A category page needs two cars with a file (rental_quality_ok), and
        # no category has two today -- so the page is rendered here with the
        # two that exist listed under one category.
        two = mock.patch.dict(build._seo_cats()["suv"]["data"], {"car_slugs": list(build.CARS)[:2]})
        for lang in build.LANGS:
            self.assertIsNone(build.render_rental_category(lang, "suv"))
            with two:
                pages = (build.render_car_rental_hub(lang), build.render_rental_category(lang, "suv"))
            for html in pages:
                with self.subTest(lang=lang):
                    cards = car_cards(html)
                    self.assertTrue(cards)
                    for attrs, car in cards:
                        self.assertIn(f' data-car="{car}"', attrs)
                    self.with_script(html, lang)

    def test_planner_marks_the_blocks_that_name_a_car(self):
        for lang in build.LANGS:
            html = build.render_map_page(lang)
            with self.subTest(lang=lang):
                for block in ("dowcar2", "dowmcta"):
                    self.assertRegex(html, rf'<div id="{block}"[^>]* data-fleet-near')
                # „მანქანები … ₾-დან" ადგილის არჩევამდეც ჩანს და მანქანას არ ასახელებს:
                # ბლოკი კი არა, მისი ღილაკია ნიშანი — ის მანქანასთან ერთად ჩნდება.
                self.assertRegex(html, r'<div id="dowcar" class="dow-car float" hidden>')
                block = html.split('<div id="dowcar"')[1].split("</div>\n")[0]
                self.assertRegex(block, r'<a [^>]*data-dow-book data-fleet-near>')
                self.with_script(html, lang)

    def test_app_marks_its_car_block(self):
        for lang in build.LANGS:
            html = build.render_app_page(lang)
            with self.subTest(lang=lang):
                self.assertRegex(html, r'<div id="doacar"[^>]* data-fleet-near')
                self.with_script(html, lang)

    def test_shared_trip_page_marks_its_booking_button(self):
        for lang in build.LANGS:
            html = build.render_trip_page(lang)
            with self.subTest(lang=lang):
                self.assertRegex(html, r'<a class="btn" id="tripbook"[^>]* data-fleet-near')
                self.with_script(html, lang)

    def test_pages_without_a_car_do_not_load_it(self):
        slug, place = next(iter(build.ATTRACTIONS.items()))
        for html in (build.render_attraction(build.ROOT_LANG, slug, place), build.render_static_page("ka", "contact")):
            self.assertFalse(LOADS.search(html))
            self.assertNotIn("window.FH_CAT=", html)

    def test_home_and_fleet_still_load_it(self):
        for page in ("index", "fleet"):
            self.with_script(build.render_static_page("ka", page), "ka")


class MarketingPackTest(unittest.TestCase):
    LINK = "https://maps.google.com/?cid=9882914386703051093"

    def review(self, existing):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "REVIEW_REQUEST_TEMPLATES.md"
            if existing is not None:
                path.write_text(existing, encoding="utf-8")
            mp.main(out_dir=tmp)
            return path.read_text(encoding="utf-8")

    def test_regenerating_keeps_the_google_review_link(self):
        now = (ROOT / "docs/marketing/REVIEW_REQUEST_TEMPLATES.md").read_text(encoding="utf-8")
        self.assertIn(self.LINK, now)
        self.assertEqual(self.review(now), now)

    def test_a_listing_link_from_branches_wins(self):
        for listing in ("https://g.page/r/new/review", "https://share.google/AbC123",
                        "https://search.google.com/local/writereview?placeid=ChIJabc"):
            with self.subTest(listing=listing):
                text = mp.review_templates([{"maps": {"google": listing}}], existing=self.LINK)
                self.assertEqual(text.count(listing), 5)
                self.assertNotIn(self.LINK, text)
                # ხელახლა აწყობა იმავე ბმულს ტოვებს, თუნდაც branches.yml-ში ისევ წერტილი იყოს.
                pin = [{"maps": {"google": "https://www.google.com/maps?q=41.79003,44.72675"}}]
                self.assertEqual(mp.review_templates(pin, existing=text), text)

    def test_first_run_has_no_link_to_keep(self):
        self.assertNotIn(self.LINK, self.review(None))


if __name__ == "__main__":
    unittest.main()
