"""სხვა ქალაქში დატოვების საფასური: აწყობილ საიტზე ციფრი არსად წერია, დიალოგს კი
ექვსივე ენაზე აქვს არჩევანი. თანხას მხოლოდ პატრონი წერს (fleet/_fees) და მხოლოდ
ჯავშნის ფორმა აჩვენებს. ქცევა — tests/booking.test.js, agent, admin-*.
"""

from __future__ import annotations

import html
import pathlib
import re
import unittest

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
LANGS = ("ka", "en", "ru", "fa", "he", "ar")

# სიტყვები, რომლებითაც საიტი მანქანის სხვა ქალაქში დატოვებას ასახელებს.
WORDS = (r"ერთმხრივ|ცალმხრივ|ერთი მიმართულებით|სხვა ქალაქ|"
         r"one-way|drop-off|another city|different city|"
         r"одну сторону|один конец|другом городе|"
         r"یک‌طرفه|شهر(?:ی)? دیگر|"
         r"כיוון אחד|הכיוון האחד|חד-כיוונ|עיר אחרת|ערים אחרות|"
         r"اتجاه واحد|الاتجاه الواحد|مدينة أخرى|مدن أخرى|المدن الثلاث")
HUNDRED = (r"(?<![\d.,–])(?<!\d-)(?:100|١٠٠|۱۰۰)[\s\u00a0\u2066-\u2069]*(?:-)?(?:₾|GEL|ლარ|лари|لاری|لاري|לארי)"
           r"(?![\s\u00a0]*/)")
NEAR = re.compile(rf"(?:{WORDS})[^.!?\n|]{{0,110}}?{HUNDRED}|{HUNDRED}[^.!?\n|]{{0,70}}?(?:{WORDS})", re.I)


def texts_of_source():
    for folder in ("content", "scripts"):
        for path in sorted((ROOT / folder).rglob("*")):
            if path.suffix in (".yml", ".md", ".py"):
                yield path
    yield ROOT / "build.py"
    yield from sorted((ROOT / "static").glob("*.js"))


class OneWayTextTest(unittest.TestCase):
    def check(self, paths, clean):
        bad = []
        for path in paths:
            for m in NEAR.finditer(clean(path.read_text(encoding="utf-8"))):
                bad.append(f"{path.relative_to(ROOT)}: {m.group()[:160]}")
        self.assertEqual(bad[:10], [])

    def test_the_pattern_catches_the_sentences_that_were_removed(self):
        for old in ("ერთმხრივი გაქირავება — 100 ₾-დან", "One-way rentals on the routes start at 100 GEL",
                    "Аренда в одну сторону — от 100 ₾", "اجاره یک‌طرفه — از 100 ₾", "השכרה בכיוון אחד — החל מ-100 ₾",
                    "إيجار باتجاه واحد — من 100 ₾", "for a flat 100 ₾ one-way fee", "תמורת 100 ₾ דמי כיוון אחד"):
            self.assertRegex(old, NEAR)

    def test_no_one_way_price_in_the_sources(self):
        self.check(texts_of_source(), lambda s: re.sub(r"\s+", " ", s))

    def test_no_one_way_price_in_the_built_site(self):
        if not DIST.is_dir():
            self.skipTest("dist/ არ არის — ჯერ build.py")
        keep = ("index.html", "faq", "car-rental", "pricing", "blog", "contact", "fleet")
        pages = [p for p in DIST.rglob("*.html")
                 if any(k in p.relative_to(DIST).parts[:2] for k in keep)]
        self.assertGreater(len(pages), 60)
        # JSON-LD რჩება (FAQPage), ტეგები კი ხაზის გაყოფაა და არა წინადადება.
        self.check(pages, lambda s: html.unescape(re.sub(r"<[^>]+>", "\n", s)))
        data = [p for p in DIST.rglob("*") if p.suffix in (".txt", ".json") and p.stat().st_size < 30_000_000]
        self.assertTrue(any(p.name == "llms.txt" for p in data))
        self.check(data, lambda s: s)

    def test_the_new_sentence_is_on_the_faq_page_and_in_its_structured_data(self):
        for lang in LANGS:
            with self.subTest(lang=lang):
                blocks = build.PAGES["faq"][lang]["blocks"]
                page = build.PAGES["index"][lang]["blocks"]
                hits = [i["a"] for b in blocks + page for i in (b.get("items") or [])
                        if isinstance(i, dict) and re.search(WORDS, str(i.get("q", "")), re.I)]
                self.assertEqual(len(hits), 2, hits)
                for a in hits:
                    self.assertNotRegex(a, r"\d")
                if DIST.is_dir():
                    out = DIST / ("" if lang == build.ROOT_LANG else lang) / "faq" / "index.html"
                    source = html.unescape(out.read_text(encoding="utf-8"))
                    self.assertGreaterEqual(source.count(hits[0].strip()), 2, "ხილულად და FAQPage-ში")

    def test_the_rental_policy_carries_no_figure(self):
        self.assertEqual(set(build.RENTAL_POLICY["one_way"]), {"available", "applies_to", "fee"})


# საფასური დაბრუნების ადგილზეა და არა აღებისაზე: თბილისს გარეთ დაბრუნება ფასიანია, სად აიღეს — არა აქვს
# მნიშვნელობა (პატრონის სიტყვები, 2027-01-02). ფორმა თანხას აჩვენებს ან ოფისთან აგზავნის.
OUTSIDE = {"ka": "თბილისს გარეთ", "en": "outside Tbilisi", "ru": "за пределами Тбилиси",
           "fa": "خارج از تفلیس", "he": "מחוץ לטביליסי", "ar": "خارج تبليسي"}
OFFICE = {"ka": "ოფისთან", "en": "the office", "ru": "с офисом", "fa": "دفتر", "he": "המשרד", "ar": "المكتب"}
FORM = {"ka": "ფორმა", "en": "booking form", "ru": "форм", "fa": "فرم رزرو", "he": "טופס ההזמנה", "ar": "نموذج الحجز"}


class OneWayRuleTest(unittest.TestCase):
    """ტექსტი და წესი ერთს უნდა ამბობდეს, თანხა დაყენებულია თუ არა."""

    def full(self, lang, text):
        for words in (OUTSIDE, OFFICE, FORM):
            self.assertIn(words[lang], text)
        self.assertNotRegex(text, r"\d")

    def test_every_page_states_the_same_rule(self):
        hub, pages = build.SEO_CAR_RENTAL["hub"], build.SEO_CAR_RENTAL["durations"]
        places = build.SEO_CAR_RENTAL["locations"]
        for lang in LANGS:
            with self.subTest(lang=lang):
                one = pages["one-way"][lang]
                self.full(lang, one["lead"])
                self.full(lang, one["good_to_know"][0])
                self.assertLessEqual(len(one["meta_description"]), 158)
                self.assertIn(OFFICE[lang], one["meta_description"])
                self.assertIn(OUTSIDE[lang].replace("за пределами", "вне"), one["meta_description"])
                self.assertIn(OUTSIDE[lang], hub[lang]["sections"]["one_way"]["body"])
                self.assertIn(OUTSIDE[lang], places["tbilisi"][lang]["good_to_know"][1])
                self.assertIn(OUTSIDE[lang], places["tbilisi-airport"][lang]["good_to_know"][2])
                self.assertIn(OUTSIDE[lang], pages["airport-pickup"][lang]["answer"])
                for place in ("kutaisi", "kutaisi-airport", "batumi", "batumi-airport"):
                    hits = [x for x in places[place][lang]["good_to_know"] if OUTSIDE[lang] in x]
                    self.assertEqual(len(hits), 1, place)
                    self.full(lang, hits[0])
                answers = [i["a"] for page in ("faq", "index") for b in build.PAGES[page][lang]["blocks"]
                           for i in (b.get("items") or []) if isinstance(i, dict)
                           and OUTSIDE[lang] in str(i.get("a", ""))]
                answers += [i["a"] for i in hub[lang]["faq"] if OUTSIDE[lang] in i["a"]]
                self.assertEqual(len(answers), 3)
                for a in answers:
                    self.full(lang, a)
                rows = [r["cells"] for b in build.PAGES["pricing"][lang]["blocks"] for r in (b.get("rows") or [])
                        if isinstance(r, dict) and OUTSIDE[lang] in str(r["cells"][0])]
                self.assertEqual(len(rows), 1)
                self.assertNotIn("↔", " ".join(map(str, rows[0])))

    def test_both_posts_state_it_in_six_languages(self):
        for name in ("rogor-viqiravot-manqana-saqartveloshi", "avtomobilit-mogzauroba-saqartveloshi"):
            text = re.sub(r"\s+", " ", (ROOT / f"content/posts/{name}.yml").read_text(encoding="utf-8"))
            for lang in LANGS:
                self.assertEqual(text.count(OUTSIDE[lang]), 1, f"{name} {lang}")

    def test_no_fee_sentence_names_a_route(self):
        fixed = "ფიქსირებული საფასურ|fixed fee|фиксированная плата|هزینهٔ ثابت|תשלום קבוע|رسم ثابت"
        for path in texts_of_source():
            if path.name == "test_oneway_site.py" or path.suffix == ".js":
                continue
            text = re.sub(r"\s+", " ", path.read_text(encoding="utf-8"))
            self.assertNotRegex(text, rf"(?:{fixed})[^.]{{0,90}}↔")


class OneWayDialogTest(unittest.TestCase):
    def test_every_language_has_the_choice_and_tbilisi_is_the_default(self):
        seen = set()
        for lang in LANGS:
            with self.subTest(lang=lang):
                page = build.inquiry_widget(lang, "index")
                box = re.search(r'<fieldset class="[^"]*" data-oneway>.*?</fieldset>', page, re.S).group()
                self.assertEqual(re.findall(r'name="oneway" value="(.*?)"( checked)?', box), [("", " checked"), ("1", "")])
                words = re.findall(r">([^<>]+)</(?:legend|label)>|> ([^<>]+)</label>", box)
                self.assertEqual(len(words), 3)
                # კითხვა დაბრუნების ადგილზეა.
                self.assertRegex(words[0][0], "დააბრუნ|return|вернёте|بازمی‌گردانید|תחזירו|ستعيد")
                self.assertNotRegex(re.sub(r"<[^>]+>", "", box), r"\d")
                seen.add(re.sub(r"<[^>]+>", "", box))
                self.assertLess(page.index("data-oneway>"), page.index('name="dropoff"'))
                for hook in ("data-oneway-sum", "data-oneway-note", "data-dropoff-label", "data-done-oneway"):
                    self.assertEqual(page.count(hook), 1, hook)
        self.assertEqual(len(seen), 6)

    def test_the_choice_is_finger_sized(self):
        css = (ROOT / "theme.py").read_text(encoding="utf-8")
        size = re.search(r"\.inquiry-way label\{\{[^}]*min-height:(\d+)px", css)
        self.assertGreaterEqual(int(size.group(1)), 44)


if __name__ == "__main__":
    unittest.main()
