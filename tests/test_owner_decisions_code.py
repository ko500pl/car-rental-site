"""მფლობელის გადმოცემული გადაწყვეტილებები, ამოცანა 2: სკრიპტები და დიალოგი.

ლოგიკა node-ის ტესტებშია (`tests/*.test.js`); აქ ის მოწმდება, რასაც build
წერს გვერდში: ახალგაზრდა მძღოლის სტრიქონი Terms-ის ცხრილიდან, „ან იმავე
კლასის მსგავსი მანქანა", და ის, რაც გვერდების პარამეტრებში მიდის.
"""

from __future__ import annotations

import copy
import json
import pathlib
import re
import unittest

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
SIMILAR = {
    "en": "or a similar car of the same class",
    "ka": "ან იმავე კლასის მსგავსი მანქანა",
    "ru": "или аналогичный автомобиль того же класса",
    "he": "או רכב דומה מאותה קטגוריה",
    "ar": "أو سيارة مماثلة من الفئة نفسها",
    "fa": "یا خودروی مشابه از همان کلاس",
}
YOUNG = {
    "en": "Drivers aged {a}–{b} pay a young-driver surcharge of {n} GEL per day.",
    "ka": "{a}–{b} წლის მძღოლს ემატება ახალგაზრდა მძღოლის დანამატი — {n} ₾ დღეში.",
    "ru": "Для водителей {a}–{b} лет действует доплата за молодого водителя — {n} ₾ в день.",
    "he": "לנהגים בני {a}–{b} חלה תוספת נהג צעיר של {n} ₾ ליום.",
    "ar": "للسائقين بعمر {a}–{b} سنة رسوم سائق شاب قدرها {n} ₾ في اليوم.",
    "fa": "برای رانندگان {a} تا {b} ساله، هزینهٔ رانندهٔ جوان {n} ₾ در روز اضافه می‌شود.",
}
#: კატეგორიის კოდი → რიგის ნომერი Terms-ის ცხრილში (ექვსივე ენაზე ერთი რიგია).
ROW = {"economy": 0, "suv": 1, "business": 2, "offroad": 3, "minivan": 4, "van": 5}


def terms_table(lang):
    tables = [b for b in build.PAGES["terms"][lang]["blocks"] if b["type"] == "table"
              and re.search(r"₾.*\d+\D+\d+", " ".join(str(r["cells"][-1]) for r in b["rows"][1:2]))
              and len(b["rows"]) == 6]
    assert len(tables) == 1, lang
    return tables[0]


def fh_cfg(html):
    return json.loads(re.search(r"window\.FH_CFG=(\{.*?\});</script>", html, re.S).group(1))


class YoungDriverTest(unittest.TestCase):
    def test_every_row_of_the_terms_is_the_category_it_names(self):
        for lang in build.LANGS:
            for cat, i in ROW.items():
                cell = str(terms_table(lang)["rows"][i]["cells"][-1])
                nums = [int(x) for x in re.findall(r"\d+", cell)]
                want = YOUNG[lang].format(n=nums[0], a=nums[1], b=nums[2]) if nums else ""
                with self.subTest(lang=lang, cat=cat):
                    self.assertEqual(build.young_driver_note(lang, cat), want)
        self.assertEqual(build.young_driver_note("en", "no-such-category"), "")

    def test_every_car_category_has_a_row(self):
        self.assertEqual({c["category"] for c in build.CARS_ALL.values()} - set(build.YOUNG_DRIVER), set())

    def test_car_page_shows_its_own_line_and_nothing_generic(self):
        for lang in build.LANGS:
            for slug, car in build.CARS.items():
                html = build.render_car(lang, slug, car)
                line = build.young_driver_note(lang, car["category"])
                with self.subTest(lang=lang, slug=slug):
                    self.assertEqual(html.count("data-young-line"), 1 if line else 0)
                    if line:
                        self.assertIn(f">{line}</p>", html)
                    self.assertNotIn("15–25", html)

    def test_dialog_gets_the_sentences_and_the_category_of_every_car(self):
        for lang in build.LANGS:
            cfg = fh_cfg(build.render_car(lang, "hyundai-tucson", build.CARS["hyundai-tucson"]))
            self.assertEqual(cfg["carCats"], {s: c["category"] for s, c in build.CARS.items()})
            self.assertEqual(cfg["youngDriver"], {c: build.young_driver_note(lang, c)
                                                  for c in ("suv", "business", "offroad", "minivan")})
            note = re.search(r"<p[^>]*data-young-note[^>]*>", build.inquiry_widget(lang)).group(0)
            self.assertIn(" hidden", note)

    def test_numbers_follow_the_terms(self):
        pages = copy.deepcopy(build.PAGES["terms"])
        for lang in pages:
            for b in pages[lang]["blocks"]:
                if b["type"] == "table":
                    for r in b["rows"]:
                        r["cells"] = [str(x).replace("15 ₾ ", "17 ₾ ") for x in r["cells"]]
        self.assertEqual(build.young_driver_rows(pages)["suv"], (23, 25, 17))
        self.assertEqual(build.young_driver_rows(pages)["economy"], None)

    def test_a_table_the_build_cannot_read_stops_the_build(self):
        for lang, old, new in (("ru", "15 ₾ ", "16 ₾ "), ("en", "Minivan", "Bus"), ("ka", "15 ₾ / დღე (23–25 წელი)", "15 ₾")):
            pages = copy.deepcopy(build.PAGES["terms"])
            for b in pages[lang]["blocks"]:
                for r in b.get("rows", []):
                    r["cells"] = [str(x).replace(old, new) for x in r["cells"]]
            with self.subTest(lang=lang), self.assertRaises(ValueError):
                build.young_driver_rows(pages)

    def test_the_old_generic_line_is_gone(self):
        for path in ("static/booking.js", "content/settings/booking.yml"):
            text = (ROOT / path).read_text(encoding="utf-8")
            for old in ("{min}", "under_age", "min_gel", "underAge"):
                self.assertNotIn(old, text, path)
        for lang in build.LANGS:
            html = build.surcharge_note_html(lang)
            self.assertNotIn("27", html)
            self.assertNotIn("₾", html)
            self.assertIn("15%" if lang != "ar" and lang != "fa" else "15٪", html)


class SimilarCarTest(unittest.TestCase):
    def test_dialog_says_it_under_the_selected_car(self):
        for lang in build.LANGS:
            choice = re.search(r"<div class=\"booking-choice\".*?</div>", build.inquiry_widget(lang)).group(0)
            self.assertRegex(choice, rf"</strong><small[^>]*>{SIMILAR[lang]}</small></div>$")

    def test_car_page_says_it_beside_the_booking_button(self):
        for lang in build.LANGS:
            html = build.render_car(lang, "hyundai-tucson", build.CARS["hyundai-tucson"])
            self.assertRegex(html, rf"data-booking-open[^>]*>[^<]*</button>\s*<p[^>]*>{SIMILAR[lang]}</p>")


class NoPrepaymentTest(unittest.TestCase):
    def test_the_setting_says_no_and_nothing_can_print_a_payment_demand(self):
        self.assertIs(build.BOOKING["payment_required"], False)
        for lang in build.LANGS:
            self.assertIs(fh_cfg(build.render_car(lang, "hyundai-tucson", build.CARS["hyundai-tucson"]))["booking"]["payment_required"], False)
        auth = (ROOT / "static" / "auth.js").read_text(encoding="utf-8")
        for text in ("Payment required", "Требуется оплата", "required:\""):
            self.assertNotIn(text, auth)

    def test_what_reaches_firestore_is_unchanged(self):
        # firestore.rules იღებს მხოლოდ paymentStatus == 'required'-ს: ეს ტექნიკური
        # მნიშვნელობაა და კონფიგურაციაზე არ უნდა დამოკიდებულიყო.
        booking = (ROOT / "static" / "booking.js").read_text(encoding="utf-8")
        self.assertIn("paymentStatus: 'required'", booking)
        self.assertNotIn("payment_required", booking)
        self.assertIn("request.resource.data.paymentStatus == 'required'", (ROOT / "firestore.rules").read_text(encoding="utf-8"))


class ConsoleConfigTest(unittest.TestCase):
    def test_the_lowest_built_rate_of_every_car_reaches_the_console(self):
        cfg = json.loads(re.search(r"window\.FH_ADMIN_CFG=(\{.*?\});</script>", build.render_booking_admin(), re.S).group(1))
        self.assertEqual(cfg["rates"], {s: min(p["p1"], p["p7"], p["p30"]) for s, p in build.CAR_PRICES.items()})
        self.assertTrue(all(v > 0 for v in cfg["rates"].values()))


if __name__ == "__main__":
    unittest.main()
