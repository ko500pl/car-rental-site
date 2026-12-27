"""გაშვების წინა გასწორებები კატალოგზე: `[hidden]` ყოველთვის მალავს, და
ცოცხალი ბარათი იმავე ადგილსაკავებელს ხატავს, რასაც სტატიკური.

ნდობის წესი, ქეში და slug-ის შედარება `tests/catalogue.test.js`-შია (მას
`tests/test_catalogue_js.py` უშვებს); აქ მხოლოდ ისაა, რაც Python-ის
გენერატორსა და ბრაუზერის სკრიპტს შორის უნდა ემთხვეოდეს.
"""

from __future__ import annotations

import pathlib
import re
import unittest

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCRIPT = (ROOT / "static" / "catalogue.js").read_text(encoding="utf-8")


class HiddenAlwaysWinsTests(unittest.TestCase):
    def test_hidden_attribute_beats_every_display_rule(self):
        # `.car{display:flex}` ბრაუზერის `[hidden]{display:none}`-ს სძლევდა:
        # პანელიდან დამალული მანქანა საიტზე ღილაკიანად რჩებოდა (CT-03).
        css = build.build_css(build.DESIGN)
        self.assertRegex(css, r"(?m)^\[hidden\]\{display:none!important\}$")


class HiddenCarPageTests(unittest.TestCase):
    def test_notice_style_reaches_the_built_css(self):
        self.assertRegex(build.build_css(build.DESIGN), r"(?m)^\.car-gone\{")

    def test_car_page_has_what_the_notice_needs(self):
        # catalogue.js ბმულს პურის ნამცეცებიდან იღებს: ბოლო ბმული მანქანების
        # გვერდია, ნავიგაციის სიტყვით. აქ თუ რამე შეიცვალა, შეტყობინება ბმულს კარგავს.
        slug = next(iter(build.CARS))
        for lang in build.LANGS:
            html = build.render_car(lang, slug, build.CARS[slug])
            crumbs = re.search(r'<nav class="crumbs".*?</nav>', html, re.S).group(0)
            last = re.findall(r'<a href="([^"]+)">([^<]+)</a>', crumbs)[-1]
            self.assertEqual(last, (build.page_url(lang, "fleet", False), build.E(build.UI[lang]["nav"]["fleet"])))
            self.assertIn('class="cardetail"', html)
            self.assertIn("data-analytics-car-view", html)
            self.assertRegex(html, rf'<html lang="{lang}"')


class LiveCardPlaceholderTests(unittest.TestCase):
    def test_live_card_draws_the_static_plate(self):
        # კატეგორიის გარეშე მანქანის ფირფიტა JS-შია ჩაწერილი; იქაც ზუსტად ის
        # ნახატი უნდა იყოს, რასაც build.car_plate() უცნობ კატეგორიაზე ხატავს.
        plate = re.sub(r"<b>.*?</b>", "", build.car_plate("en", "economy"))
        self.assertIn('class="car-plate"', plate)
        joined = re.sub(r"'\s*\+\s*'", "", SCRIPT)
        self.assertIn(plate, joined)
        self.assertNotIn("ph-none", SCRIPT)


if __name__ == "__main__":
    unittest.main()
