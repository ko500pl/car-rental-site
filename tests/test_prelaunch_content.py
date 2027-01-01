"""Pre-launch content contract: one brand, one address, one insurance rule,
one set of counts, and no channel the company does not have.

Pages are rendered through the same functions build.main() writes to disk, so
the checks need no dist/ directory.
"""
import html
import json
import re
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image

import build

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "static"
MAP_URL = "https://www.google.com/maps?q=41.79003,44.72675"

OLD_OFFICE = {
    "ka": "ვაჟა-ფშაველას გამზირ",
    "en": "Vazha-Pshavela Avenue",
    "ru": "проспекте Важа-Пшавела",
    "fa": "خیابان واژا-پشاولا",
    "he": "בשדרות ואז'ה-פשאוולה",
    "ar": "جادة فاجا-بشافيلا",
}
FULL_INSURANCE = {
    "ka": "სრული დაზღვევ",
    "en": "full insurance",
    "ru": "полной страховкой",
    "fa": "بیمه کامل",
    "he": "ביטוח מלא",
    "ar": "تأمين كامل",
}
# E-mail as a way to reach the company or get a booking confirmed.
EMAIL_WORD = re.compile(
    r"e-?mail|электронн\w+ почт|или почте|ელფოსტ|ایمیل|דוא\"ל|במייל|שלחו מייל|"
    r"البريد الإلكتروني|بريداً إلكترونياً|بالهاتف أو البريد", re.I)
WINTER = "zamtris-mgzavroba-saqartveloshi"


def page_text(source):
    """Visible text plus meta/JSON-LD values, entities decoded."""
    source = re.sub(r"<script(?![^>]*ld\+json).*?</script>", " ", source, flags=re.S)
    metas = " ".join(re.findall(r'content="([^"]*)"', source))
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", source) + " " + metas))


def meta_values(source, *names):
    out = []
    for name in names:
        out += re.findall(r'<meta (?:name|property)="%s" content="([^"]*)"' % re.escape(name), source)
    return [html.unescape(v) for v in out]


class _Pages(unittest.TestCase):
    _cache = {}

    def static_page(self, lang, page):
        key = (lang, page)
        if key not in self._cache:
            self._cache[key] = (build.render_map_page(lang) if page == "map"
                                else build.render_static_page(lang, page))
        return self._cache[key]


class AddressTests(_Pages):
    def test_old_office_street_is_gone_everywhere(self):
        # content/attractions/ is left out: the avenue itself is a real street
        # and the directions to Lisi lake rightly mention it.
        texts = {str(p.relative_to(ROOT)): p.read_text(encoding="utf-8")
                 for folder in ("pages", "posts", "settings", "guides", "cars", "routes")
                 for p in (ROOT / "content" / folder).glob("*.yml")}
        self.assertNotIn("office on Vazha-Pshavela", build.llms_full_txt())
        for lang in build.LANGS:
            texts[f"{lang} winter article"] = page_text(
                build.render_post(lang, WINTER, build.POSTS[WINTER]))
        found = [(where, phrase) for where, text in texts.items()
                 for phrase in OLD_OFFICE.values() if phrase in re.sub(r"\s+", " ", text)]
        self.assertEqual(found, [])

    def test_winter_article_names_the_configured_office(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                text = page_text(build.render_post(lang, WINTER, build.POSTS[WINTER]))
                body = re.sub(r"\s+", " ", build.POSTS[WINTER][lang]["body"])
                self.assertIn(build.SITE["address"][lang]["street"], body)
                self.assertIn(build.SITE["address"][lang]["street"], text)

    def test_contact_page_map_link_is_the_office_coordinates(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                page = self.static_page(lang, "contact")
                self.assertIn(f'href="{MAP_URL}"', page)
                self.assertNotIn("cid=", page)


class InsuranceTests(_Pages):
    def test_no_car_page_promises_full_insurance(self):
        for lang in build.LANGS:
            for slug, car in build.CARS.items():
                with self.subTest(lang=lang, car=slug):
                    page = build.render_car(lang, slug, car)
                    descs = meta_values(page, "description", "og:description", "twitter:description")
                    self.assertGreaterEqual(len(descs), 2)
                    for desc in descs:
                        self.assertNotIn(FULL_INSURANCE[lang], desc)
                        self.assertIn("CDW", desc)
                        self.assertIn("TPL", desc)

    def test_home_says_cdw_covers_damage_above_the_excess(self):
        wrong = {"ka": "ფარავს ზიანს ფრანშიზის ფარგლებში", "ru": "в пределах франшизы"}
        right = {"ka": "ფარავს ზიანს ფრანშიზის ზემოთ", "ru": "покрывает ущерб сверх франшизы"}
        for lang in wrong:
            with self.subTest(lang=lang):
                text = page_text(self.static_page(lang, "index"))
                self.assertNotIn(wrong[lang], text)
                self.assertIn(right[lang], text)

    def test_no_text_puts_cdw_cover_within_the_excess(self):
        for path in (ROOT / "content").rglob("*.yml"):
            text = re.sub(r"\s+", " ", path.read_text(encoding="utf-8"))
            for phrase in ("ფრანშიზის ფარგლებში", "в пределах франшизы"):
                self.assertNotIn(phrase, text, path.name)

    def test_home_deposit_and_last_row_match_the_fleet(self):
        """The quick facts said "Deposit 300–1200 ₾" -- the range of the
        demonstration cars -- above a table whose deposit column is read from
        the car files. The fact is gone; the column is the only deposit figure
        of the block and it is the car files'."""
        last = list(build.CARS.values())[-1]
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                blocks = build.PAGES["index"][lang]["blocks"]
                facts = next(b for b in blocks if b["type"] == "facts")
                self.assertFalse([i["v"] for i in facts["items"] if "₾" in i["v"]])
                table = next(b for b in blocks if b["type"] == "table")
                self.assertEqual(table["rows"][-1]["cells"][-4:],
                                 [f"{last[k]} ₾" for k in ("price_1_6", "price_7_29", "price_30", "deposit")])


class ContactChannelTests(_Pages):
    def test_no_page_offers_email_while_none_is_published(self):
        self.assertFalse(build.SITE.get("email"), "an address exists now — revisit these texts")
        pages = {"index", "faq", "about", "contact", "pricing"}
        found = []
        for name in sorted(pages):
            for lang in build.LANGS:
                blob = json.dumps(build.PAGES[name][lang], ensure_ascii=False).replace('\\"', '"')
                found += [(name, lang, m) for m in EMAIL_WORD.findall(blob)]
        for lang in build.LANGS:
            blob = json.dumps(build.PAGES["terms"][lang]["blocks"], ensure_ascii=False).replace('\\"', '"')
            found += [("terms", lang, m) for m in EMAIL_WORD.findall(blob)]
            blob = json.dumps([v.get(lang) for v in build.SEO_CAR_RENTAL["durations"].values()],
                              ensure_ascii=False).replace('\\"', '"')
            found += [("car-rental", lang, m) for m in EMAIL_WORD.findall(blob)]
            guide = build.GUIDES["car-rental-georgia-requirements-documents"][lang]
            blob = json.dumps(guide, ensure_ascii=False).replace('\\"', '"')
            found += [("guide", lang, m) for m in EMAIL_WORD.findall(blob)]
            post = build.POSTS["rogor-viqiravot-manqana-saqartveloshi"][lang]["body"]
            found += [("post", lang, m) for m in EMAIL_WORD.findall(re.sub(r"\s+", " ", post))]
        self.assertEqual(found, [])

    def test_home_booking_block_offers_request_call_and_whatsapp(self):
        informational = ("site is informational", "საიტი ინფორმაციულია", "носит информационный",
                         "جنبهٔ اطلاع", "מידעי בלבד", "الموقع للاطلاع فقط")
        whatsapp = {"fa": "واتساپ", "ar": "واتساب"}
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                cta = next(b for b in build.PAGES["index"][lang]["blocks"] if b["type"] == "cta")
                self.assertIn(whatsapp.get(lang, "WhatsApp"), cta["text"])
                text = page_text(self.static_page(lang, "index"))
                for phrase in informational:
                    self.assertNotIn(phrase, text)


    def test_booking_block_agrees_with_the_terms_on_prepayment(self):
        required = {"ka": "სავალდებულო გადახდ", "en": "required payment", "ru": "обязательной оплаты",
                    "fa": "پرداخت الزامی", "he": "התשלום הנדרש", "ar": "الدفع المطلوب"}
        none_needed = {"ka": "წინასწარი გადახდა საჭირო არ არის", "en": "no prepayment is required",
                       "ru": "предоплата не требуется", "fa": "پیش‌پرداخت لازم نیست",
                       "he": "אין צורך בתשלום מראש", "ar": "ولا يُطلب أي دفع مقدَّم"}
        article = build.POSTS["rogor-viqiravot-manqana-saqartveloshi"]
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                self.assertNotIn(required[lang], article[lang]["body"])
                text = build.UI[lang]["ui"]["book_text"]
                self.assertNotIn(required[lang], text)
                self.assertIn(none_needed[lang], text)
                self.assertIn(none_needed[lang], json.dumps(build.PAGES["terms"][lang],
                                                            ensure_ascii=False))


class BrandTests(_Pages):
    def test_link_preview_images_are_new_files_per_language(self):
        seen = {}
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                urls = meta_values(self.static_page(lang, "index"), "og:image")
                self.assertEqual(len(urls), 1)
                name = urls[0].rsplit("/", 1)[-1]
                self.assertNotEqual(name, f"og-{lang}.png")
                self.assertFalse((STATIC / f"og-{lang}.png").exists(), "old-brand image still ships")
                path = STATIC / name
                self.assertTrue(path.is_file(), name)
                with Image.open(path) as im:
                    self.assertEqual(im.size, (1200, 630))
                seen[lang] = path.read_bytes()
        for lang in ("he", "ar", "fa", "ka", "ru"):
            self.assertNotEqual(seen[lang], seen["en"], lang)

    def test_preview_texts_carry_no_numbers(self):
        source = (ROOT / "make_og.py").read_text(encoding="utf-8")
        block = source[source.index("TXT = {"):source.index("TPL =")]
        self.assertNotRegex(block, r"\d")

    def test_saved_contact_is_rentup(self):
        cards = sorted(STATIC.glob("*.vcf"))
        self.assertTrue(cards)
        for card in cards:
            with self.subTest(card=card.name):
                text = card.read_text(encoding="utf-8")
                self.assertIn("ORG:rentup.ge", text)
                self.assertRegex(text, r"FN:.*rentup\.ge")
                self.assertNotIn("Drive On", text)
                self.assertIn("TEL;TYPE=CELL,VOICE:" + build.SITE["phone_e164"], text)

    def test_qr_code_is_regenerated_from_the_saved_contact(self):
        # The encoded vCard is repeated in the SVG's <desc>, so a stale code shows.
        svg = (STATIC / "shota-lomidze-vcard.svg").read_text(encoding="utf-8")
        card = (STATIC / "shota-lomidze-drive-on.vcf").read_text(encoding="utf-8")
        desc = html.unescape(re.search(r"<desc>(.*?)</desc>", svg, re.S).group(1))
        self.assertEqual(desc.split(), card.split())

    def test_georgian_typo_is_gone(self):
        source = (ROOT / "build.py").read_text(encoding="utf-8")
        self.assertNotIn("განვერიანდი", source)
        self.assertIn("გაწევრიანდი", page_text(self.static_page("ka", "index")))


class CountTests(_Pages):
    def test_stale_totals_are_not_typed_into_copy(self):
        digits = r"(?<![\d.,])(?:257|267|۲۵۷|۲۶۷|32|۳۲)(?![\d.,]*\d)"
        found = []
        for lang in build.LANGS:
            sources = {
                "seo_meta home": build.SEO_META["templates"]["home"][lang],
                "seo_meta planner": build.SEO_META["templates"]["planner"][lang],
                "planner page": build.SEO_TRIP_PLANNER["planner"][lang],
                "home sections": build.SEO_TRIP_PLANNER["home"][lang],
                "byline": build.SEO_UI["published_by_line"][lang],
            }
            for name, node in sources.items():
                found += [(name, lang, m) for m in
                          re.findall(digits, json.dumps(node, ensure_ascii=False))]
        self.assertEqual(found, [])

    def test_pages_state_the_published_numbers(self):
        places, routes = str(len(build.ATTRACTIONS)), str(len(build.ROUTES))
        for lang in build.LANGS:
            home = self.static_page(lang, "index")
            planner = build.render_planner_landing(lang)
            with mock.patch.dict(build.TRAVEL_ASSET, {lang: "/assets/travel.js"}), \
                    mock.patch.dict(build.ASSET, {"workspace": "/assets/workspace.js"}):
                gmap = self.static_page(lang, "map")
            for name, page in (("home", home), ("planner", planner), ("map", gmap)):
                with self.subTest(lang=lang, page=name):
                    text = page_text(page)
                    self.assertNotIn("{", " ".join(meta_values(page, "description", "og:title")))
                    for stale in ("257", "267", "۲۵۷", "۲۶۷"):
                        self.assertNotRegex(text, r"(?<!\d)%s(?!\d)" % stale)
                    self.assertRegex(text, r"(?<!\d)%s(?!\d)" % places)
                    self.assertRegex(text, r"(?<!\d)%s(?!\d)" % routes)
            for src in (build.PAGES["map"][lang]["title"], build.PAGES["map"][lang]["desc"]):
                self.assertIn("{routes}", src)


    def test_byline_states_no_total(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                self.assertNotRegex(build.su("published_by_line", lang), r"[\d{}]")

    def test_guide_pages_do_not_state_two_totals_of_places(self):
        # Several guides are dated counts of an earlier database; whatever total
        # the article uses, nothing around it may state another one.
        totals = ("257", "267", str(len(build.ATTRACTIONS)))
        for slug, guide in build.GUIDES.items():
            for lang in build.LANGS:
                with self.subTest(guide=slug, lang=lang):
                    page = build.render_guide(lang, slug, guide)
                    main = page_text(page[page.index("<main"):page.index("</main>")])
                    stated = {t for t in totals if re.search(r"(?<!\d)%s(?!\d)" % t, main)}
                    self.assertLessEqual(len(stated), 1, stated)

    def test_home_copy_states_no_fleet_size(self):
        source = (ROOT / "content/settings/seo_trip_planner.yml").read_text(encoding="utf-8")
        self.assertNotRegex(source, r"[۰-۹]")
        self.assertNotRegex(source, r"(?<!\d)17(?!\d)")
        # No fleet size, typed or counted: "{cars}" counted the files in
        # content/cars, and with two files it said "a fleet of 2 cars" about a
        # fleet that is mostly published live from the phone.
        self.assertNotIn("{cars}", source)
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                body = build.SEO_TRIP_PLANNER["home"][lang]["sections"]["rent_a_car"]["body"]
                self.assertNotRegex(body, r"\d+ (?:cars|მანქანა|авто|خودرو|רכבים)")


class LlmsTests(unittest.TestCase):
    def test_no_placeholders_or_empty_contact_lines(self):
        for name, text in (("llms.txt", build.llms_txt()), ("llms-full.txt", build.llms_full_txt())):
            with self.subTest(file=name):
                self.assertNotRegex(text, r"[{}]")
                self.assertNotRegex(text, r"(?m)^- [A-Z][A-Za-z]+:[ \t]*$")

    def test_assistants_are_told_there_is_a_request_form(self):
        text = build.llms_full_txt()
        self.assertNotIn("no online form", text)
        self.assertNotIn("7 ready-made road trips", build.llms_txt())
        self.assertIn(f"https://wa.me/{build.SITE['whatsapp']}", build.llms_txt())


class CopySlipTests(_Pages):
    def test_known_slips_are_gone(self):
        slips = ["ტაქსზე", "იმერეთი: ღრმულები", "აბანო-ს", "Вардзиа", "באתומי", "RentUp''''s",
                 "21 שנים", "2+ سنة", " 2 שנים", "2+ שנים", "كروس أوفر / دفع رباعي", "более 17 маш", "на [Цены]"]
        found = []
        for path in (ROOT / "content").rglob("*.yml"):
            text = re.sub(r"\s+", " ", path.read_text(encoding="utf-8"))
            found += [(path.name, s) for s in slips if s in text]
        self.assertEqual(found, [])

    def test_terms_do_not_promise_a_missing_revision_date(self):
        for lang, phrase in {"ka": "ბოლო რედაქცია", "en": "latest revision", "ru": "последней редакции",
                             "fa": "آخرین بازنگری", "he": "תאריך העדכון האחרון",
                             "ar": "آخر مراجعة"}.items():
            with self.subTest(lang=lang):
                self.assertNotIn(phrase, page_text(self.static_page(lang, "terms")))

    def test_no_button_or_sentence_sends_people_to_the_retired_price_page(self):
        for lang in build.LANGS:
            for name in ("index", "fleet"):
                with self.subTest(lang=lang, page=name):
                    self.assertNotIn("/pricing/", json.dumps(build.PAGES[name][lang]))


if __name__ == "__main__":
    unittest.main()
