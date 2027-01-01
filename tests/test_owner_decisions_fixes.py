"""Review findings on the owner-delegated decisions (27 Dec 2026): one fix wave.

Pages are rendered through the functions build.main() writes to disk; the
rendered site is shared with test_owner_decisions_content.py."""
import copy
import json
import re
import unittest
from unittest import mock

import yaml

import build
import test_owner_decisions_content as content

ROOT = content.ROOT
LANGS = build.LANGS

CASH = {"en": r"\bcash\b", "ka": "ნაღდ", "ru": "наличн", "fa": "نقد", "he": "מזומן", "ar": "نقد|النقود"}
DAYS = {"en": r"\b(?:3|three) (?:business|working) days", "ka": "(?:3|სამ) სამუშაო დღ",
        "ru": r"(?:3|тр[её]х) рабочих", "fa": "(?:3|سه) روز کاری",
        "he": "(?:3|שלושה) ימי עסקים", "ar": "(?:3|ثلاثة) أيام عمل"}
SPOT = {"en": "on the spot", "ka": "ადგილზე", "ru": "на месте", "fa": "همان‌جا|همان لحظه",
        "he": "במקום", "ar": "في الحال|في المكان"}
HUB = {
    "en": "The deposit is 300–1,200 ₾ by category: blocked on a card and released within 3 business days, "
          "or taken in cash and returned on the spot.",
    "ka": "დეპოზიტი კატეგორიის მიხედვით 300–1200 ₾-ია: ბარათზე იბლოკება და 3 სამუშაო დღეში თავისუფლდება, "
          "ნაღდად მიღებული კი ადგილზევე ბრუნდება.",
    "ru": "Депозит — 300–1200 ₾ в зависимости от категории: на карте блокируется и разблокируется в течение "
          "3 рабочих дней, наличными — возвращается на месте.",
    "fa": "ودیعه بسته به رده 300-1,200 ₾ است: روی کارت مسدود و ظرف 3 روز کاری آزاد می‌شود، و اگر نقدی باشد "
          "همان‌جا بازگردانده می‌شود.",
    "he": "הפיקדון הוא 300-1,200 ₾ לפי קטגוריה: בכרטיס הוא נחסם ומשוחרר בתוך 3 ימי עסקים, ובמזומן הוא מוחזר במקום.",
    "ar": "الوديعة 300-1,200 ₾ بحسب الفئة: تُحجز على البطاقة وتُحرَّر خلال 3 أيام عمل، أو تُؤخذ نقداً وتُعاد في الحال.",
}
FA_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹", "0123456789")


def plain(text):
    return re.sub(r"\s+", " ", text.replace("**", "").replace(content.LRM, "")).translate(FA_DIGITS)


def wrong_cash_sentences(lang, blocks):
    """Sentences that give cash the card's three days. The card always comes
    first on the site, so three days after the word "cash" belong to cash."""
    bad = []
    for block in blocks:
        for s in re.split(r'(?<=[.!?؟])\s+|"[,:}\]]', plain(block)):
            cash, days = re.search(CASH[lang], s, re.I), list(re.finditer(DAYS[lang], s, re.I))
            if cash and days and (days[-1].start() > cash.start() or not re.search(SPOT[lang], s)):
                bad.append(s)
    return bad


class DepositReturnTests(content._Site):
    def test_the_check_itself_knows_right_from_wrong(self):
        for lang in LANGS:
            self.assertEqual(wrong_cash_sentences(lang, [HUB[lang]]), [], lang)
        self.assertTrue(wrong_cash_sentences("en", [
            "Blocked on a card or taken in cash, and released within 3 business days."]))
        self.assertTrue(wrong_cash_sentences("en", [
            "Blocked on a card or taken in cash and returned on the spot, and released within 3 working days."]))

    def test_cash_is_never_released_within_three_days(self):
        bad = [(lang, name, s) for lang in LANGS for name, blocks in self._blocks[lang].items()
               for s in wrong_cash_sentences(lang, blocks)]
        for name in ("llms_txt", "llms_full_txt"):
            bad += [("en", name, s) for s in wrong_cash_sentences("en", getattr(build, name)().split("\n"))]
        self.assertEqual(bad, [], f"{len(bad)} sentences")

    def test_hub_answer_states_both(self):
        for lang in LANGS:
            with self.subTest(lang=lang):
                self.assertIn(HUB[lang], " ".join(build.SEO_CAR_RENTAL["hub"][lang]["answer"].split()))

    def test_hub_category_and_monthly_pages_state_both(self):
        # The hub always; the monthly and the category pages while they are
        # built (none is since 2027-01-01 -- see build.rental_quality_ok).
        keys = ["car-rental", "car-rental/monthly"] + ["car-rental/" + k for k in build.SEO_CATEGORY_ORDER]
        for lang in LANGS:
            self.assertIn("car-rental", self._site[lang])
            for key in [k for k in keys if k in self._site[lang]]:
                text = plain(self._site[lang][key])
                with self.subTest(lang=lang, page=key):
                    self.assertRegex(text, DAYS[lang])
                    self.assertRegex(text, SPOT[lang])


class YoungDriverRowTests(unittest.TestCase):
    def pages_without(self, name):
        pages = copy.deepcopy(build.PAGES["terms"])
        row = None
        for lang in ("en", *[x for x in pages if x != "en"]):
            for b in pages[lang]["blocks"]:
                if b.get("type") == "table" and len(b["rows"]) == 6 and "₾" in str(b["rows"][1]["cells"][-1]):
                    if lang == "en":
                        row = [r["cells"][0] for r in b["rows"]].index(name)
                    del b["rows"][row]
        return pages

    def test_a_row_removed_in_every_language_stops_the_build(self):
        # Only a category that has a car needs its row; one without is
        # test_a_category_without_cars_needs_no_row.
        stocked = {c["category"] for c in build.CARS.values()}
        self.assertTrue(stocked)
        for cat in [c for c in build.CATS if c["key"] in stocked]:
            with self.subTest(category=cat["key"]), self.assertRaisesRegex(ValueError, cat["key"]):
                build.young_driver_rows(self.pages_without(cat["en"]))

    def test_a_category_without_cars_needs_no_row(self):
        cars = {k: c for k, c in build.CARS.items() if c["category"] != "suv"}
        with mock.patch.object(build, "CARS", cars):
            rows = build.young_driver_rows(self.pages_without("Crossover / SUV"))
        self.assertNotIn("suv", rows)


class AdminConfigTests(unittest.TestCase):
    def test_extension_offer_is_off_by_default_like_the_site(self):
        cfg = yaml.safe_load((ROOT / "admin/config.yml").read_text(encoding="utf-8"))
        booking = next(f for c in cfg["collections"] for f in c.get("files", []) if f["name"] == "booking")
        field = next(f for f in booking["fields"] if f["name"] == "extension_enabled")
        self.assertIs(field["default"], False)


class WordingTests(content._Site):
    def test_home_strip_says_roadside_assistance(self):
        for lang, good, bad in (("he", "סיוע בדרכים", "תמיכה בדרך"),
                                ("ar", "المساعدة على الطريق", "مساندة على الطريق")):
            with self.subTest(lang=lang):
                home = self._site[lang]["index"]
                self.assertRegex(home, "24/7 " + good + "|" + good + " 24/7")
                self.assertNotIn(bad, home)

    def test_price_list_minivan_has_the_fleet_page_seats(self):
        meta = yaml.safe_load((ROOT / "content/settings/meta.yml").read_text(encoding="utf-8"))
        text = json.dumps(meta, ensure_ascii=False)
        self.assertNotRegex(text, "7[–-]8")
        # The hand-typed price list is gone: the offers of the fleet page's
        # JSON-LD are read from the car files (build.offer_catalog).
        self.assertFalse([lang for lang in LANGS if "offers" in meta[lang]])
        names = [o["itemOffered"]["serviceType"] for o in build.offer_catalog("en")["itemListElement"]]
        self.assertEqual(names, [build.cat_label(c["key"], "en") for c in build.CATS
                                 if any(x["category"] == c["key"] for x in build.CARS.values())])

    def test_georgian_wording(self):
        for page in ("car-rental/tbilisi", "car-rental/kutaisi-airport"):
            self.assertNotRegex(self._site["ka"][page], "არახერხემდელია|ქუთაისში ჯდება")
        self.assertIn("თუ ეს თქვენთვის მოუხერხებელია", self._site["ka"]["car-rental/tbilisi"])
        self.assertIn("ხშირად სწორედ ქუთაისში ეშვება", self._site["ka"]["car-rental/kutaisi-airport"])

    def test_about_lead_has_no_leftover_contrast(self):
        for lang, bad in {"en": "Today the fleet", "ka": "დღეს ავტოპარკ", "ru": "Сегодня в автопарке",
                          "fa": "امروز ناوگان", "he": "כיום הצי", "ar": "واليوم يضم"}.items():
            with self.subTest(lang=lang):
                self.assertNotIn(bad, self._site[lang]["about"])
        self.assertIn("We operate from six locations.", self._site["en"]["about"])
        self.assertIn("نعمل من ستة مواقع.", self._site["ar"]["about"])

    def test_persian_faq_uses_the_names_of_the_terms(self):
        faq = json.dumps(build.PAGES["faq"]["fa"], ensure_ascii=False)
        terms = json.dumps(build.PAGES["terms"]["fa"], ensure_ascii=False)
        for good, bad in (("کلاس اکونومی", "کلاس اقتصادی"), ("ون باری", "ون تجاری")):
            self.assertIn(good, terms)
            self.assertIn(good, faq)
            self.assertNotIn(bad, faq)

    def test_tbilisi_night_surcharge_has_the_hours_of_the_price_list(self):
        for lang in LANGS:
            pickup = build.SEO_CAR_RENTAL["locations"]["tbilisi"][lang]["pickup"]
            sentence = next(s for s in re.split(r"(?<=[.])\s+", " ".join(pickup.split())) if "40 ₾" in s)
            with self.subTest(lang=lang):
                self.assertRegex(sentence, "22:00.*07:00")


if __name__ == "__main__":
    unittest.main()
