"""Wording and layout leftovers (27 Dec 2026): minivan seats, Persian class
names, when a cash deposit comes back, the source of the dollar rate, numeric
ranges on right-to-left pages, the fleet table on phones."""
import html
import re
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path
from unittest import mock

import build
import test_owner_decisions_content as content

LANGS = build.LANGS
RTL = [lang for lang in LANGS if build.LANG_DIR[lang] == "rtl"]
SKIP = re.compile(r"<(script|style)\b.*?</\1>", re.S)
INVISIBLE = re.compile("[\u200e\u200f\u202c\u202d\u2066-\u2069]")
#: Every invisible direction character, whoever wrote it.
DIRECTION = re.compile("[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]")
RANGE = re.compile(r"\d+(?:[.,:٫٬]\d+)*(?:[-–]\d+(?:[.,:٫٬]\d+)*)+")


class Marks(HTMLParser):
    """Finds direction characters where they must not be: `bad` = [(place, excerpt)]."""

    def __init__(self, page):
        super().__init__(convert_charrefs=False)
        self.bad, self.text, self.inside = [], 0, []
        self.feed(page)
        self.close()

    def check(self, place, source):
        m = DIRECTION.search(source)
        if m:
            self.bad.append((place, source[max(0, m.start() - 30):m.end() + 30]))

    def handle_starttag(self, tag, attrs):
        self.check("tag", self.get_starttag_text())
        if tag in ("head", "script", "style"):
            self.inside.append(tag)

    def handle_startendtag(self, tag, attrs):
        self.check("tag", self.get_starttag_text())

    def handle_endtag(self, tag):
        if self.inside and self.inside[-1] == tag:
            self.inside.pop()

    def handle_comment(self, data):
        self.check("comment", data)

    def handle_data(self, data):
        if self.inside:
            return self.check(self.inside[-1], data)
        self.text += len(DIRECTION.findall(data))
        stack = []
        for c in re.findall("[\u202a-\u202e\u2066-\u2069]", data):
            if c in "\u202c\u2069":
                if not stack or (stack.pop() in "\u2066\u2067\u2068") != (c == "\u2069"):
                    break
            else:
                stack.append(c)
        else:
            if not stack:
                return
        self.bad.append(("unbalanced", data[:80]))


def body_of(page):
    return SKIP.sub("", page[page.index("<body"):])


def text_of(page):
    return re.sub(r"\s+", " ", INVISIBLE.sub("", html.unescape(re.sub(r"<[^>]+>", "", body_of(page)))))


def strings(node):
    if isinstance(node, dict):
        for v in node.values():
            yield from strings(v)
    elif isinstance(node, list):
        for v in node:
            yield from strings(v)
    elif isinstance(node, str):
        yield " ".join(node.split())


class MinivanSeatsTests(unittest.TestCase):
    SLUG = "rogor-viqiravot-manqana-saqartveloshi"
    RIGHT = {"en": "minivan for seven to nine", "ka": "7–9 კაცისთვის", "ru": "Минивэн на 7–9 человек",
             "fa": "ون هفت تا نُه‌نفره", "he": "מיניוואן לשבעה עד תשעה", "ar": "لسبعة إلى تسعة ركاب"}

    def test_how_to_rent_post_matches_the_fleet(self):
        # The fleet has no minivan with a page today; when one is added its
        # seats must agree with what the article says (seven to nine).
        seats = [int(c["seats"]) for c in content.cars_in("minivan")]
        if seats:
            self.assertEqual((min(seats), max(seats)), (7, 9))
        for lang in LANGS:
            with self.subTest(lang=lang):
                self.assertIn(self.RIGHT[lang], text_of(build.render_post(lang, self.SLUG, build.POSTS[self.SLUG])))


class PersianTermTests(content._Site):
    # Cheap flights, "economical" as a quality, and the hotel budget level.
    OTHER_SENSE = re.compile(r"(?:پروازهای|شرکت‌های) اقتصادی|اقتصادی‌ترین|گزینه اقتصادی نیست|"
                             r"خودرویی نُه‌نفره اقتصادی است|^اقتصادی$")

    def test_one_name_for_the_economy_class_and_the_commercial_van(self):
        bad = []
        for path in sorted((content.ROOT / "content").rglob("*.yml")):
            source = path.read_text(encoding="utf-8")
            if "اقتصادی" not in source and "تجاری" not in source:
                continue
            for s in strings(content.yaml.load(source, Loader=getattr(content.yaml, "CSafeLoader", content.yaml.SafeLoader))):
                rest = self.OTHER_SENSE.sub("", s)
                bad += [(path.name, rest[max(0, m.start() - 30):m.end() + 20])
                        for m in re.finditer(r"اقتصادی|ون(?:‌های)? تجاری", rest)]
        self.assertEqual(bad[:20], [], f"{len(bad)} places")

    def test_rendered_pages_use_the_terms_names(self):
        # The pages that name the commercial van: the hub and the Terms. The
        # fleet page has no van section while no van has a car file, and
        # /car-rental/van/ is not built -- neither may use the other name.
        for name in ("car-rental", "terms"):
            self.assertIn("ون باری", self._site["fa"][name])
        for name in ("fleet", "car-rental", "terms"):
            with self.subTest(page=name):
                self.assertNotIn("ون تجاری", self._site["fa"][name])
                self.assertNotRegex(self._site["fa"][name], "(?:کلاس|رده|خودروی) اقتصادی")


class HomeDepositTests(unittest.TestCase):
    # The words of the hub page (test_owner_decisions_fixes.HUB).
    SPOT = {"en": "returned on the spot", "ka": "ნაღდად მიღებული კი ადგილზევე ბრუნდება", "ru": "возвращается на месте",
            "fa": "اگر نقدی باشد همان‌جا بازگردانده می‌شود", "he": "ובמזומן הוא מוחזר במקום", "ar": "وتُعاد في الحال"}
    DAYS = {"en": "3 business days", "ka": "3 სამუშაო დღეში", "ru": "3 рабочих дней", "fa": "3 روز کاری",
            "he": "3 ימי עסקים", "ar": "3 أيام عمل"}

    def test_home_says_when_a_cash_deposit_comes_back(self):
        for lang in LANGS:
            with self.subTest(lang=lang):
                cards = [i for b in build.PAGES["index"][lang]["blocks"] if b["type"] == "cards" for i in b["items"]]
                card = next(" ".join(i["text"].split()) for i in cards if self.DAYS[lang] in i.get("text", ""))
                self.assertLess(card.index(self.DAYS[lang]), card.index(self.SPOT[lang]) if self.SPOT[lang] in card else -1)
                self.assertIn(self.SPOT[lang], text_of(build.render_static_page(lang, "index")))


class DollarCaptionTests(unittest.TestCase):
    BANK = {"en": "National Bank", "ka": "ეროვნული ბანკ", "ru": "Национального банка", "fa": "بانک ملی",
            "he": "הבנק הלאומי", "ar": "البنك الوطني"}

    def caption(self, lang, source):
        page = content.yaml.safe_load((content.ROOT / "content/pages/pricing.yml").read_text(encoding="utf-8"))
        with mock.patch.dict(build.USD, {"source": source}):
            blocks = build.fill_category_figures(page[lang], lang)["blocks"]
        table = next(b for b in blocks if b.get("source") == "price_list_usd")
        return build.render_block(table, lang)

    def test_bank_is_named_only_when_the_rate_is_the_banks(self):
        for lang in LANGS:
            with self.subTest(lang=lang):
                self.assertIn(self.BANK[lang], self.caption(lang, "nbg.gov.ge"))
                fallback = self.caption(lang, "site.yml")
                self.assertNotIn(self.BANK[lang], fallback)
                self.assertRegex(fallback, r"<caption>[^<]{15,}</caption>")


class RangeDirectionTests(unittest.TestCase):
    def written(self, page):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "index.html"
            build.write(str(path), page)
            return path.read_text(encoding="utf-8")

    def loose(self, page):
        """Ranges a right-to-left page would draw backwards."""
        out = []
        body = re.sub(r'<(bdi|a)\b[^>]*dir="ltr"[^>]*>.*?</\1>', "", body_of(page), flags=re.S)
        for text in re.findall(r">([^<]+)", body):
            text = re.sub("\u2066[^\u2069]*\u2069|\u200e[\\d.,:]+–[\\d.,:]+", "", html.unescape(text))
            out += [text[max(0, m.start() - 15):m.end() + 10] for m in RANGE.finditer(text)]
        return out

    def test_every_range_is_isolated_left_to_right(self):
        slug, guide, trip = "rogor-viqiravot-manqana-saqartveloshi", "winter-driving-in-georgia", "georgia-7-days"
        for lang in RTL:
            pages = {p: build.render_static_page(lang, p) for p in ("index", "fleet", "terms", "faq", "contact")}
            pages["post"] = build.render_post(lang, slug, build.POSTS[slug])
            pages["guide"] = build.render_guide(lang, guide, build.GUIDES[guide])
            pages["trip"] = build.render_itinerary(lang, trip, build.ITINERARIES[trip])
            # A category page, which no category earns today (two cars with a
            # file): rendered with the two existing cars listed under it.
            with mock.patch.dict(build._seo_cats()["van"]["data"], {"car_slugs": list(build.CARS)[:2]}):
                pages["van"] = build.render_rental_category(lang, "van")
            for name, page in pages.items():
                with self.subTest(lang=lang, page=name):
                    self.assertEqual(self.loose(self.written(page))[:5], [])

    def test_only_visible_text_changes(self):
        source = ('<p title="5–7">5–7, 300–1,200 ₾ · 10–15% · 2024 — 15 · 4x4</p>'
                  '<script>var a="5–7"</script><style>.a{x:5-7}</style>')
        self.assertEqual(build.isolate_ranges(source), (
            '<p title="5–7">\u20665–7\u2069, \u2066300–1,200\u2069 ₾ · \u206610–15%\u2069 · 2024 — 15 · 4x4</p>'
            '<script>var a="5–7"</script><style>.a{x:5-7}</style>'))

    def test_open_ended_numbers_are_isolated(self):
        for before, after in (
                ("30+: 56 ₾", "\u206630+\u2069: 56 ₾"), ("21+ · 2+ שנות", "\u206621+\u2069 · \u20662+\u2069 שנות"),
                ("4.5+ ★", "\u20664.5+\u2069 ★"), ("1,200+", "\u20661,200+\u2069"),
                ("سن ٢١+", "سن \u2066\u202d٢١+\u202c\u2069"), ("۳۰+ روز", "\u2066۳۰+\u2069 روز")):
            with self.subTest(text=before):
                self.assertEqual(build.isolate_ranges(f"<p>{before}</p>"), f"<p>{after}</p>")

    def test_phones_sums_and_code_keep_their_plus(self):
        for same in ("<a>+995 597 55 55 65</a>", "<a>+995597555565</a>", "<p>75 + 12 + 15 = 102</p>",
                     "<p>75+12+15</p>", "<p>2+ 3</p>", "<p>(+15٪)</p>", "<p>+30+</p>", '<p title="30+">x</p>',
                     "<script>a='30+'</script>", "<style>a{b:'30+'}</style>", "<textarea>30+ 5–7</textarea>",
                     "<pre>30+ 5–7</pre>", "<code>30+ 5–7</code>", "<p>\u206630+\u2069</p>"):
            with self.subTest(text=same):
                self.assertEqual(build.isolate_ranges(same), same)

    def test_rendered_tiers_are_isolated_and_the_phone_is_not(self):
        slug = next(iter(build.CARS))
        for lang in RTL:
            pages = {"fleet": build.render_static_page(lang, "fleet"), "index": build.render_static_page(lang, "index"),
                     "contact": build.render_static_page(lang, "contact"), "car": build.render_car(lang, slug, build.CARS[slug])}
            for name, page in pages.items():
                with self.subTest(lang=lang, page=name):
                    done = self.written(page)
                    self.assertGreater(page.count(f'>{build.SITE["phone"]}<'), 0)
                    self.assertEqual(done.count(f'>{build.SITE["phone"]}<'), page.count(f'>{build.SITE["phone"]}<'))
                    texts = " ".join(re.findall(r">([^<]+)", body_of(done)))
                    self.assertEqual(re.findall(r"(?<!\u2066)\b30\+", texts), [])
                    if name in ("fleet", "car"):
                        self.assertIn("\u206630+\u2069", texts)

    def test_arabic_digits_need_an_override(self):
        self.assertEqual(build.isolate_ranges("<h3>اليوم ١-٢</h3>"),
                         "<h3>اليوم \u2066\u202d١-٢\u202c\u2069</h3>")

    def test_attribute_values_are_left_alone(self):
        for same in ('<p title="a > 5–7">x</p>', "<p title='a > 5–7' data-x=\"1\">x</p>", "<!-- it's > 5–7 -->",
                     '<img alt="> 30+" src=x>', '<a onclick="if(a>1)b(\'5-7\')">x</a>'):
            with self.subTest(text=same):
                self.assertEqual(build.isolate_ranges(same), same)
        self.assertEqual(build.isolate_ranges('<p title="a > 5–7">5–7</p>'), '<p title="a > 5–7">\u20665–7\u2069</p>')

    def test_code_is_skipped_in_any_letter_case(self):
        for same in ("<SCRIPT>a='5–7'</SCRIPT>", "<Style>.a{x:5-7}</sTYLE>", '<script type="a>b">5–7</script >',
                     "<TEXTAREA>30+</TEXTAREA>"):
            with self.subTest(text=same):
                self.assertEqual(build.isolate_ranges(same), same)

    def test_addresses_keep_their_digits_clean_to_copy(self):
        for same in ("info.24-7@example.com", "24-7@example.com", "https://example.com/a/2026-08-01?x=5-7",
                     "www.24-7.ge", "rent-24-7.example.com/5-7", "HTTPS://EXAMPLE.COM/5-7"):
            with self.subTest(text=same):
                self.assertEqual(build.isolate_ranges(f"<p>{same}</p>"), f"<p>{same}</p>")
        self.assertEqual(build.isolate_ranges("<p>5–7 · 24-7@example.com · 30+</p>"),
                         "<p>\u20665–7\u2069 · 24-7@example.com · \u206630+\u2069</p>")
        # Not addresses: a unit, or a sentence that ends in a range.
        for before, after in (("3.5-4.5km", "\u20663.5-4.5\u2069km"), ("7–29.", "\u20667–29\u2069.")):
            self.assertEqual(build.isolate_ranges(before), after)

    def test_a_second_run_changes_nothing(self):
        slug = next(iter(build.CARS))
        extra = ("<h3>اليوم ١-٢ · ١٠–٢٠ · سن ٢١+</h3><p>1 200–1 500 · ۷–۲۹ · 1,200+ · 24-7@example.com</p>")
        for lang in RTL:
            for page in (build.render_static_page(lang, "fleet"), build.render_static_page(lang, "terms"),
                         build.render_car(lang, slug, build.CARS[slug]), build.render_guide(lang, "winter-driving-in-georgia",
                                                                                           build.GUIDES["winter-driving-in-georgia"])):
                once = build.isolate_ranges(page[page.index("<body"):] + extra)
                self.assertIn("\u202d", once)
                self.assertTrue(build.isolate_ranges(once) == once, lang)

    def sample(self, lang):
        slug = next(iter(build.CARS))
        names = {k: f"/assets/{k}.js" for k in ("explorer", "workspace") if k not in build.ASSET}
        with mock.patch.dict(build.ASSET, names), mock.patch.dict(build.TRAVEL_ASSET, {lang: "/assets/travel.js"}):
            return {"index": build.render_static_page(lang, "index"), "fleet": build.render_static_page(lang, "fleet"),
                    "car": build.render_car(lang, slug, build.CARS[slug]), "contact": build.render_static_page(lang, "contact"),
                    "terms": build.render_static_page(lang, "terms"), "map": build.render_map_page(lang)}

    def test_built_pages_have_direction_marks_only_in_visible_text(self):
        for lang in RTL:
            for name, page in self.sample(lang).items():
                with self.subTest(lang=lang, page=name):
                    marks = Marks(self.written(page))
                    self.assertEqual(marks.bad, [])
                    if name in ("index", "fleet", "car", "terms"):
                        self.assertGreater(marks.text, 0)
        for lang in ("en", "ka", "ru"):
            with self.subTest(lang=lang):
                self.assertIsNone(DIRECTION.search(self.written(build.render_static_page(lang, "index"))))

    def test_the_body_tag_is_a_tag(self):
        page = '<!DOCTYPE html>\n<html lang="fa" dir="rtl">\n<head></head>\n<body class="page-5-7" data-x="30+">5–7</body></html>'
        self.assertEqual(self.written(page), page.replace(">5–7<", ">\u20665–7\u2069<"))

    def test_the_scan_itself_sees_a_misplaced_mark(self):
        for page in ("<head><title>\u2066a\u2069</title></head>", '<p title="\u20665\u2069">x</p>', '<a title="a>\u2066">x</a>',
                     "<script>'\u200e'</script>", "<style>\u2066</style>", "<p>\u20665–7</p>", "<p>5\u2069</p>",
                     "<p>\u2066\u202d5\u2069\u202c</p>"):
            with self.subTest(page=page):
                self.assertEqual(len(Marks(page).bad), 1)

    def test_left_to_right_pages_are_untouched(self):
        for lang in ("en", "ka", "ru"):
            for name in ("terms", "fleet"):
                page = build.render_static_page(lang, name)
                self.assertEqual(self.written(page), page)

    def test_head_and_scripts_of_a_right_to_left_page_are_untouched(self):
        page = build.render_static_page("fa", "terms")
        done = self.written(page)
        self.assertIn("\u2066", done)
        self.assertEqual(done.split("<body")[0], page.split("<body")[0])
        code = [m.group() for m in SKIP.finditer(page)]
        self.assertEqual([m.group() for m in SKIP.finditer(done)], code)


class PhoneLayoutTests(unittest.TestCase):
    def test_first_car_comes_before_the_comparison_table(self):
        for lang in LANGS:
            with self.subTest(lang=lang):
                blocks = build.PAGES["fleet"][lang]["blocks"]
                kinds = [b["type"] for b in blocks]
                self.assertLess(kinds.index("cars"), kinds.index("table"))
                self.assertEqual(blocks[kinds.index("table") - 1]["type"], "h2")
                self.assertEqual(blocks[kinds.index("table") + 1]["type"], "h2")

    def test_wide_tables_show_that_they_scroll(self):
        css = build.build_css(build.DESIGN)
        rule = re.search(r"\n\.tbl-wrap\{([^}]*local[^}]*)\}", css)
        self.assertIsNotNone(rule, "no edge shadow on .tbl-wrap")
        self.assertRegex(css, r"\.tbl-wrap table\{background:transparent\}")

    def test_hours_stay_on_one_line(self):
        self.assertRegex(build.build_css(build.DESIGN), r"\.branches bdi\{white-space:nowrap\}")


if __name__ == "__main__":
    unittest.main()
