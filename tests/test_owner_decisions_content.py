"""Decisions made on the owner's behalf on 27 Dec 2026 (D1-D16), wording and
tables. Pages are rendered through the functions build.main() writes to disk,
so no dist/ directory is needed. Prices are always compared with the car files,
never with a number typed here: the owner may change a price at any time."""
import html
import json
import re
import unittest
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from unittest import mock

import yaml

import build

ROOT = Path(__file__).resolve().parents[1]
LANGS = build.LANGS
LRM = "\u200e"
CATS = [c["key"] for c in build.CATS]


def visible(source):
    """Text a visitor or a crawler gets, script data included."""
    source = re.sub(r"<style.*?</style>", " ", source, flags=re.S)
    # The generated surcharge line of the fleet page is built and tested with
    # the booking code (tests/test_owner_decisions_code.py), not here.
    source = re.sub(r"<p[^>]*data-surcharge-note>.*?</p>", " ", source, flags=re.S)
    metas = " ".join(re.findall(r'content="([^"]*)"', source))
    source = re.sub(r"</?(?:b|strong|a|bdi|em)\b[^>]*>", "", source)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", source) + " " + metas))


def blocks_of(source):
    """The same page cut at its block tags; a table row stays in one piece."""
    source = re.sub(r"</?(?:b|strong|a|bdi|em|t[dh])\b[^>]*>", " ", source)
    source = re.sub(r"<p[^>]*data-surcharge-note>.*?</p>", " ", source, flags=re.S)
    return [re.sub(r"\s+", " ", html.unescape(x)) for x in re.split(r"<[^>]+>|\n\n", source) if x.strip()]


def half_up(gel):
    return int((Decimal(str(gel)) / build.USD_RATE).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def cars_in(cat):
    return [c for c in build.CARS.values() if c["category"] == cat]


# The categories that have a car file. A table row, a "from N ₾" heading and a
# price exist only for these (2027-01-01: economy and crossover).
STOCKED = [c for c in CATS if cars_in(c)]


def low(cat, key="price_1_6"):
    return min(int(c[key]) for c in cars_in(cat))


class _Site(unittest.TestCase):
    _site = {}
    _blocks = {}

    @classmethod
    def setUpClass(cls):
        if _Site._site:
            return
        for lang in LANGS:
            out = {p: build.render_static_page(lang, p)
                   for p in ("index", "about", "fleet", "faq", "terms", "contact", "software")}
            out["planner"] = json.dumps(build.PLANNER[lang], ensure_ascii=False)
            out["card"] = build.render_business_card(lang)
            out["car-rental"] = build.render_car_rental_hub(lang)
            for k in build.RENTAL_PLACES:
                out["car-rental/" + k] = build.render_rental_location(lang, k)
            for k in build.SEO_CAR_RENTAL["durations"]:
                out["car-rental/" + k] = build.render_rental_duration(lang, k)
            for k in build.SEO_CATEGORY_ORDER:
                out["car-rental/" + k] = build.render_rental_category(lang, k)
            for s, g in build.GUIDES.items():
                out["guides/" + s] = build.render_guide(lang, s, g)
            for s, p in build.POSTS.items():
                out["blog/" + s] = build.render_post(lang, s, p)
            _Site._site[lang] = {k: visible(v) for k, v in out.items() if v}
            _Site._blocks[lang] = {k: blocks_of(v) for k, v in out.items() if v}
        _Site._site["en"]["llms.txt"] = visible(build.llms_txt())
        _Site._site["en"]["llms-full.txt"] = visible(build.llms_full_txt())

    def pages(self):
        for lang in LANGS:
            for name, text in self._site[lang].items():
                yield lang, name, text

    def hits(self, patterns):
        """patterns: one regex, or one per language."""
        out = []
        for lang, name, text in self.pages():
            pat = patterns if isinstance(patterns, str) else patterns[lang]
            out += [(lang, name, text[max(0, m.start() - 40):m.end() + 40])
                    for m in re.finditer(pat, text, re.I)]
        return out


def table(page, lang, nth=0):
    return [b for b in build.PAGES[page][lang]["blocks"] if b["type"] == "table"][nth]


class PromiseTests(_Site):
    def test_d1_no_new_year_or_easter_surcharge(self):
        self.assertEqual(self.hits({
            "en": r"\+10 ?%|10% (?:seasonal|over|in|during) ",
            "ka": r"\+10 ?%|სააღდგომო|აღდგომის.{0,30}კვირ",
            "ru": r"\+10 ?%|пасхальн",
            "fa": r"\+ ?10 ?[%٪]|10 ?[%٪] ?\+|عید پاک|ضریب فصلی 10",
            "he": r"\+10 ?%|10 ?%\+|הפסחא|עונתי של 10",
            "ar": r"\+ ?10 ?[%٪]|10 ?[%٪] ?\+|عيد الفصح|موسمي 10"}), [])

    def test_d3_nothing_asks_for_payment_before_confirmation(self):
        self.assertEqual(self.hits({
            "en": r"\bpayment is required|required payment", "ka": r"გადახდა სავალდებულო|სავალდებულო გადახდ",
            "ru": r"оплата обязательна|обязательной оплаты", "fa": r"پرداخت پیش از تأیید|پرداخت الزامی",
            "he": r"התשלום נדרש|התשלום הנדרש", "ar": r"الدفع مطلوب|الدفع المطلوب"}), [])

    def test_d3_planner_says_no_prepayment(self):
        words = {"en": "no prepayment is required", "ka": "წინასწარი გადახდა საჭირო არ არის",
                 "ru": "предоплата не требуется", "fa": "پیش‌پرداخت لازم نیست",
                 "he": "אין צורך בתשלום מראש", "ar": "ولا يُطلب أي دفع مقدَّم"}
        for lang in LANGS:
            with self.subTest(lang=lang):
                self.assertIn(words[lang], self._site[lang]["planner"])

    def test_d4_scdw_leaves_no_excess_on_a_4x4(self):
        self.assertEqual(self.hits(
            r"SCDW[^|]{0,170}(?:4x4|ჯიპ)[^.|]{0,60}\b300\b|excess of 300 ₾ remains"), [])
        for lang in LANGS:
            with self.subTest(lang=lang):
                last = [r["cells"][-1] for r in build.PAGES["pricing"][lang]["blocks"][12]["rows"]]
                self.assertEqual(last, ["0 ₾"] * 6)

    def test_d12_one_rate_for_one_to_six_days(self):
        self.assertEqual(self.hits({
            "en": r"slightly higher|3–6 days", "ka": r"ოდნავ მაღალ|3–6 დღე", "ru": r"немного выше|3–6 дн",
            "fa": r"اندکی بالاتر|3–6 روز", "he": r"מעט גבוה|3–6 ימים", "ar": r"أعلى قليل|3–6 أيام"}), [])

    def test_d13_round_the_clock_means_roadside_support(self):
        roadside = {"en": r"roadside", "ka": r"საგზაო დახმარებ", "ru": r"на дороге",
                    "fa": r"امداد", "he": r"בדרכים|בדרך|דרך", "ar": r"على الطريق"}
        bad = []
        for lang, name, text in self.pages():
            for m in re.finditer(r"24/7", text):
                ctx = text[max(0, m.start() - 60):m.end() + 60]
                if not re.search(roadside[lang], ctx, re.I):
                    bad.append((lang, name, ctx))
        self.assertEqual(bad, [])

    def test_d14_sample_agreement_goes_by_whatsapp(self):
        whatsapp = {"fa": "واتساپ", "ar": "واتساب"}
        for lang in LANGS:
            with self.subTest(lang=lang):
                cta = [b for b in build.PAGES["terms"][lang]["blocks"] if b["type"] == "cta"][0]
                self.assertIn(whatsapp.get(lang, "WhatsApp"), cta["text"])
                self.assertNotRegex(cta["text"], r"(?i)e-?mail|почт|ელფოსტ|ایمیل|דוא|البريد")

    def test_d15_unverifiable_company_figures_are_gone(self):
        self.assertEqual(self.hits(
            r"4[ ,\s]800\+|Average fleet age|average age (?:of )?4|average fleet age|საშუალო ასაკი|"
            r"საშუალო ავტოპარკის ასაკი|Средний возраст|میانگین عمر|גיל ממוצע|متوسط عمر|200[ ,]000 ?(?:km|კმ|км|کیلومتر|ק|كم)|"
            r"older than 8|8 წელზე ძველი|старше 8 лет|بالای 8 سال|מעל גיל 8|يتجاوز عمرها 8"), [])
        staff = {"en": "Employees", "ka": "თანამშრომელი", "ru": "Сотрудников", "fa": "کارکنان",
                 "he": "עובדים", "ar": "الموظفون"}
        for lang in LANGS:
            facts = [b for b in build.PAGES["about"][lang]["blocks"] if b["type"] == "facts"][0]["items"]
            with self.subTest(lang=lang):
                self.assertNotIn(staff[lang], [i["k"] for i in facts])
                # No fleet size: the files in content/cars are not the fleet
                # (most cars are published live from the phone), so a count
                # is one more figure nobody can check.
                self.assertEqual([i["v"] for i in facts], ["2019", "6"])

    def test_d15_about_page_has_no_other_unverifiable_figure(self):
        for lang in LANGS:
            text = self._site[lang]["about"]
            with self.subTest(lang=lang):
                self.assertNotRegex(text, r"\b(?:65|85|45|70|55) ?%|38 000|ROI|~ ?33")
                self.assertNotRegex(text, r"\b8 (?:cars|მანქან|машин|خودرو|מכוניות|سيارات)")
                kinds = [b["type"] for b in build.PAGES["about"][lang]["blocks"]]
                self.assertNotIn("table", kinds)
                # every heading still has something under it
                self.assertNotIn(("h2", "h2"), list(zip(kinds, kinds[1:])))
                self.assertIn("RentUp Manager", text)


class YoungDriverTests(_Site):
    """The Terms table is the only source of the ages and amounts (D5)."""
    WORD = {"en": r"young.driver", "ka": r"ახალგაზრდა მძღოლ", "ru": r"молодо\w+ водител",
            "fa": r"رانندهٔ? جوان", "he": r"נהג צעיר", "ar": r"السائق (?:الشاب|الصغير)|سائق شاب"}
    MONEY = r"(?<![\d,.])(\d[\d,]*) ?(?:₾|GEL|ლარ|лари|لاری|לארי|لاري)"
    BAND = r"(?<!\d)(\d\d) ?(?:[–-]|to|and|до|تا|עד|إلى) ?(\d\d)(?!\d)"

    @staticmethod
    def terms(lang):
        """{(from, to): amount} and the names of the free categories."""
        t = next(b for b in build.PAGES["terms"][lang]["blocks"]
                 if b["type"] == "table" and len(b["rows"]) == len(CATS))
        bands = {}
        for row in t["rows"]:
            n = [int(x) for x in re.findall(r"\d+", row["cells"][3])]
            if n:
                bands[(n[1], n[2])] = n[0]
        return bands

    def test_no_generic_under_27_line(self):
        self.assertEqual(self.hits(
            r"under 27|27 წლამდე|(?:младше|до) 27 лет|زیر 27|מתחת לגיל 27|دون (?:سن )?27|"
            r"\b15 ?(?:[–-]|to|до|تا|עד|إلى|و) ?25 ?(?:₾|GEL|ლარ|лари|لاری|לארי|لاري)"), [])

    def test_every_young_driver_statement_agrees_with_the_terms(self):
        # Another amount in such a sentence must be a published deposit or
        # excess: a car file's, or a row of the "Deposit and excess by
        # category" table the guides quote (pricing.yml).
        deposits = {int(c["deposit"]) for c in build.CARS.values()}
        tiers = next(b for b in build.PAGES["pricing"]["en"]["blocks"]
                     if b["type"] == "table" and len(b["rows"]) == len(CATS) and not b.get("source"))
        deposits |= {int(cell.replace(" ", "").replace("\u00a0", "").rstrip("₾"))
                     for row in tiers["rows"] for cell in row["cells"][1:3]}
        seen = 0
        for lang, pages in self._blocks.items():
            bands = self.terms(lang)
            parts = ((name, part) for name, blocks in pages.items() for block in blocks
                     for part in re.split(r'(?<=[.!?؟])["\s]', block)
                     if re.search(self.WORD[lang], part, re.I))
            for name, part in parts:
                for x, y in re.findall(self.BAND, part):
                    if 18 <= int(x) < int(y) <= 30:
                        seen += 1
                        self.assertIn((int(x), int(y)), bands, (lang, name, part[:200]))
                money = {int(m.replace(",", "")) for m in re.findall(self.MONEY, part)}
                self.assertLessEqual(money, set(bands.values()) | deposits, (lang, name, part[:300]))
        self.assertGreater(seen, 60)

    def test_faq_hub_and_monthly_pages_carry_both_bands_and_the_free_categories(self):
        for lang in LANGS:
            hub = build.SEO_CAR_RENTAL["hub"][lang]
            texts = {"faq": build.PAGES["faq"][lang]["blocks"][3]["items"][2]["a"],
                     "hub": hub["sections"]["requirements"]["body"], "hub faq": hub["faq"][0]["a"],
                     "monthly": build.SEO_CAR_RENTAL["durations"]["monthly"][lang]["good_to_know"][2]}
            van = {"en": "commercial vans", "ka": "კომერციულ ფურგონ", "ru": "коммерческие фургоны",
                   "fa": "ون (?:تجاری|باری)", "he": "ואן מסחרי", "ar": "الفان التجاري"}[lang]
            for where, text in texts.items():
                with self.subTest(lang=lang, where=where):
                    order = [(int(a), int(b)) for a, b in re.findall(self.BAND, text)]
                    self.assertEqual(order, sorted(self.terms(lang)))
                    self.assertEqual([int(m) for m in re.findall(self.MONEY, text)],
                                     [self.terms(lang)[b] for b in order])
                    self.assertRegex(text, van)


class DeliveryTests(_Site):
    # one-to-two day wording and free-from-the-third-day wording, per language
    SHORT = {"en": r"40 ₾ for 1–2 days", "ka": r"1–2 დღეზე 40 ₾", "ru": r"40 ₾ при аренде на 1–2 дня",
             "fa": r"40 ₾ برای اجارهٔ 1 تا 2 روزه", "he": r"40 ₾ בהשכרה ל-1–2 ימים",
             "ar": r"40 ₾ للإيجار ليوم أو يومين"}
    FREE3 = {"en": r"free from 3 days", "ka": r"3 დღიდან უფასო", "ru": r"бесплатн\w+ от 3 дней",
             "fa": r"از 3 روز به بالا رایگان", "he": r"חינם מ-3 ימים", "ar": r"مجان(?:ي|ية|اً) من 3 أيام"}
    FREE5 = {"en": r"free from 5 days", "ka": r"5 დღიდან უფასო", "ru": r"бесплатн\w+ от 5 дней",
             "fa": r"از 5 روز به بالا رایگان", "he": r"חינם מ-5 ימים", "ar": r"مجان(?:ي|ية|اً) من 5 أيام"}

    def location(self, key, lang):
        return build.SEO_CAR_RENTAL["locations"][key][lang]

    def test_d7_tbilisi_airport_page(self):
        for lang in LANGS:
            L = self.location("tbilisi-airport", lang)
            for part in ("meta_description", "lead", "pickup"):
                with self.subTest(lang=lang, part=part):
                    self.assertRegex(L[part], self.SHORT[lang])
                    self.assertRegex(L[part], self.FREE3[lang])

    def test_d8_other_places_state_the_free_threshold(self):
        for key, fee in (("kutaisi-airport", 60), ("batumi-airport", 50), ("kutaisi", 40), ("batumi", 40)):
            for lang in LANGS:
                L = self.location(key, lang)
                for part in ("meta_description", "lead", "pickup"):
                    with self.subTest(place=key, lang=lang, part=part):
                        self.assertIn(f"{fee} ₾", L[part])
                        self.assertRegex(L[part], self.FREE5[lang])

    def test_d8_hub_and_home_quote_itemised_fees(self):
        for lang in LANGS:
            with self.subTest(lang=lang):
                body = build.SEO_CAR_RENTAL["hub"][lang]["sections"]["delivery"]["body"]
                self.assertRegex(body, self.FREE3[lang])
                self.assertRegex(body, self.FREE5[lang])
                self.assertNotRegex(self._site[lang]["index"], r"30[–-]80 ₾")
                self.assertNotRegex(self._site[lang]["faq"], r"40(?:[–-]| تا | إلى )60")


class DepositAndLicenceTests(_Site):
    CASH = {"en": "cash", "ka": "ნაღდ", "ru": "налич", "fa": "نقد", "he": "מזומן", "ar": "نقد"}
    ISRAEL = {"en": "Israel", "ka": "ისრაელ", "ru": "Израил", "fa": "اسرائیل", "he": "מישראל", "ar": "إسرائيل"}

    def test_d9_terms_faq_and_home_accept_a_cash_deposit(self):
        for lang in LANGS:
            cash = self.CASH[lang]
            with self.subTest(lang=lang):
                for row in table("terms", lang)["rows"][:3]:
                    self.assertIn(cash, row["cells"][3])
                faq = [i["a"] for b in build.PAGES["faq"][lang]["blocks"] if b["type"] == "faq"
                       for i in b["items"]]
                self.assertIn(cash, faq[6])
                self.assertIn(cash, [a for a in faq if "300" in a and "200" in a][0])
                home = build.PAGES["index"][lang]["blocks"]
                self.assertIn(cash, home[12]["items"][2]["text"])
                self.assertIn(cash, home[14]["items"][1]["a"])
                self.assertIn(cash, build.SEO_CAR_RENTAL["hub"][lang]["answer"])
                for key in ("monthly", "one-way", "airport-pickup"):
                    self.assertIn(cash, build.SEO_CAR_RENTAL["durations"][key][lang]["pickup"])

    def test_d10_terms_list_israel(self):
        for lang in LANGS:
            with self.subTest(lang=lang):
                note = [b for b in build.PAGES["terms"][lang]["blocks"] if b["type"] == "note"][0]
                self.assertIn(self.ISRAEL[lang], note["text"])

    def test_d10_no_page_asks_a_hebrew_licence_for_an_idp(self):
        self.assertEqual(self.hits({
            "en": r"Persian, Hebrew", "ka": r"სპარსულ\w*, ებრაულ", "ru": r"персидским, иврит",
            "fa": r"فارسی، عبری", "he": r"IDP[^.]{0,40}עברי", "ar": r"الفارسية أو العبرية"}), [])


class FleetTableTests(_Site):
    def test_d6_home_table_is_the_car_files(self):
        for lang in LANGS:
            t = table("index", lang)
            self.assertEqual(len(t["rows"]), len(STOCKED))
            self.assertNotRegex(t["caption"], r"20\d\d")
            for cat, row in zip(STOCKED, t["rows"]):
                with self.subTest(lang=lang, cat=cat):
                    name, models, *prices = row["cells"]
                    self.assertEqual(name, build.cat_label(cat, lang))
                    self.assertEqual(prices[:3], [f"{low(cat, k)} ₾"
                                                  for k in ("price_1_6", "price_7_29", "price_30")])
                    names = {c[lang]["name"] for c in cars_in(cat)}
                    shown = models.split(", ")
                    self.assertTrue(set(shown) <= names, shown)
                    # the car whose price the row prints is one of those named
                    cheapest = {c[lang]["name"] for c in cars_in(cat) if int(c["price_1_6"]) == low(cat)}
                    self.assertTrue(cheapest & set(shown))
                    self.assertEqual({int(c["deposit"]) for c in cars_in(cat)}, {int(prices[3].split()[0])})

    def test_d6_fleet_table_is_the_car_files(self):
        def span(values):
            lo, hi = min(values), max(values)
            return f"{lo:g}" if lo == hi else f"{lo:g}–{hi:g}"
        for lang in LANGS:
            t = table("fleet", lang)
            self.assertEqual(len(t["rows"]), len(STOCKED))
            for cat, row in zip(STOCKED, t["rows"]):
                with self.subTest(lang=lang, cat=cat):
                    cs = cars_in(cat)
                    name, seats, bags, gears, fuel, rate = [c.lstrip(LRM) for c in row["cells"]]
                    self.assertEqual(name, build.cat_label(cat, lang))
                    self.assertEqual(seats, span([int(c["seats"]) for c in cs]))
                    self.assertTrue(bags.startswith(span([float(str(c["luggage"]).split()[0]) for c in cs])))
                    self.assertEqual(set(gears.split(" / ")),
                                     {build.spec_value(c["transmission"], lang) for c in cs})
                    self.assertTrue(fuel.startswith(span([float(c["fuel_100km"]) for c in cs])))
                    self.assertIn(f"{low(cat)} ₾", rate)

    def test_ranges_keep_their_order_in_right_to_left_tables(self):
        # A range needs two cars that differ, and no category has two today:
        # a second economy car with seven seats is added for the test.
        cars = dict(build.CARS)
        cars["sample"] = {**build.CARS["toyota-corolla"], "seats": "7", "luggage": "4", "fuel_100km": "9"}
        for lang in ("fa", "he", "ar"):
            with mock.patch.object(build, "CARS", cars), \
                    mock.patch.dict(build.CAR_PRICES, {"sample": build.CAR_PRICES["toyota-corolla"]}):
                rows = build.category_rows("fleet_specs", lang)
            spans = [c for row in rows for c in row["cells"] if "–" in c]
            with self.subTest(lang=lang):
                self.assertTrue(spans)
                self.assertEqual([c for c in spans if not c.startswith(LRM)], [])

    def test_d6_fleet_headings_follow_the_car_files(self):
        for lang in LANGS:
            heads = [b["text"] for b in build.PAGES["fleet"][lang]["blocks"]
                     if b["type"] == "h2" and "₾" in b["text"]]
            self.assertEqual(len(heads), len(STOCKED))
            for cat, h in zip(STOCKED, heads):
                with self.subTest(lang=lang, cat=cat):
                    self.assertIn(f"{low(cat)} ₾", h)

    def test_a_category_without_cars_has_no_row_no_section_and_no_price(self):
        """It used to borrow the cheapest car of the whole fleet: with the vans
        gone the fleet page said "Commercial vans — from 70 ₾" (a Corolla)."""
        raw = yaml.safe_load((ROOT / "content/pages/fleet.yml").read_text(encoding="utf-8"))["en"]
        left = {s: c for s, c in build.CARS.items() if c["category"] != "suv"}
        with mock.patch.object(build, "CARS", left):
            self.assertEqual(len(build.category_rows("home_prices", "en")), len(STOCKED) - 1)
            self.assertIsNone(build._lowest("suv"))
            self.assertIsNone(build.cheapest_price("suv"))
            # the whole section goes: heading, description and the empty grid
            blocks = build.fill_category_figures(raw, "en")["blocks"]
            self.assertNotIn("suv", [b.get("category") for b in blocks if b["type"] == "cars"])
            self.assertFalse([b for b in blocks if b["type"] == "h2" and "Crossover" in b["text"]])
            self.assertIn("economy", [b.get("category") for b in blocks if b["type"] == "cars"])
            # a price quoted anywhere else stops the build instead of lying
            with self.assertRaisesRegex(ValueError, "suv"):
                build.fill_category_figures("a crossover at {price:suv} GEL", "en")
            # a recommendation names the class, without a price, and leads to the fleet page
            href, label, price = build.category_offer("en", "suv")
            self.assertEqual((href, label, price), ("/fleet/", build.cat_label("suv", "en"), None))

    def test_no_page_quotes_a_price_for_a_category_with_no_car(self):
        empty = [c for c in CATS if c not in STOCKED]
        self.assertTrue(empty, "every category has a car again — this test can go")
        frm = {"en": "from", "ka": "₾-დან", "ru": "от", "fa": "از", "he": "החל מ-", "ar": "من"}
        for lang in LANGS:
            fleet = self._site[lang]["fleet"]
            for cat in empty:
                with self.subTest(lang=lang, cat=cat):
                    self.assertNotIn(build.cat_label(cat, lang) + " —", fleet)
                    self.assertIsNone(build.render_rental_category(lang, cat))
        a = next(a for a in build.ATTRACTIONS.values() if a.get("car_category") == "offroad")
        # the side box of a 4x4-only place: the fuel row stays, "per day from N ₾" does not
        self.assertEqual(build.rent_box("en", a).count('class="rentrow"'), 1)

    def test_no_placeholder_reaches_a_page(self):
        self.assertEqual(self.hits(r"\{(?:price|usd):"), [])


class DollarTests(_Site):
    def test_d16_one_rate_rounded_to_one_dollar(self):
        self.assertEqual(build.SITE["usd_rounding"], 1)
        for gel in (56, 68, 75, 130, 145, 240, 330):
            self.assertEqual(build.gel_to_usd(gel), half_up(gel))
        self.assertEqual(build.catalogue_cfg("en")["usdStep"], 1)

    def test_d16_every_dollar_hint_follows_the_rate(self):
        seen = 0
        for lang, name, text in self.pages():
            for gel, usd in re.findall(r"(\d+) ₾ · ≈ \$(\d+)", text):
                seen += 1
                self.assertEqual(int(usd), half_up(gel), (lang, name, gel))
            for gel, usd in re.findall(
                    r"(\d+) (?:GEL|ლარიდან|лари|لاری|לארי|لاري) \(\D{0,14}(\d+) ?"
                    r"(?:USD|აშშ|доллар|دلار|דולר|دولار)", text):
                seen += 1
                self.assertEqual(int(usd), half_up(gel), (lang, name, gel))
        self.assertGreater(seen, 40)      # two cars, six languages: the hints are still being read

    def test_faq_has_no_hand_typed_dollars(self):
        raw = (ROOT / "content/pages/faq.yml").read_text(encoding="utf-8")
        self.assertNotRegex(raw, r"≈ ?\d+ USD")


class AdminTextTests(unittest.TestCase):
    def test_admin_and_docs_describe_whole_dollars_and_no_prepayment(self):
        cfg = (ROOT / "admin/config.yml").read_text(encoding="utf-8")
        self.assertRegex(cfg, r"name: usd_rounding,[^}]*default: 1\}")
        self.assertRegex(cfg, r"name: payment_required,[^}]*default: false\}")
        for rel in ("admin/config.yml", "ADMIN_SETUP.md", "docs/ADMIN_SETUP.html", "docs/build_docs.py",
                    "docs/02-pricing-commercial.md", "docs/02-pricing-commercial.html"):
            with self.subTest(file=rel):
                self.assertNotIn("10 დოლარ", (ROOT / rel).read_text(encoding="utf-8"))


class OtherWordingTests(_Site):
    def test_persian_whatsapp_has_one_spelling(self):
        for rel in ("content/settings/listings.yml", "docs/marketing/LISTINGS_PACK.md"):
            with self.subTest(file=rel):
                text = (ROOT / rel).read_text(encoding="utf-8")
                self.assertNotIn("واتس‌اپ", text)
                self.assertIn("واتساپ", text)

    def test_listing_answers_match_the_faq(self):
        pack = (ROOT / "docs/marketing/LISTINGS_PACK.md").read_text(encoding="utf-8")
        for lang in LANGS:
            items = [i for b in build.PAGES["faq"][lang]["blocks"] if b["type"] == "faq"
                     for i in b["items"]][:10]
            for i in items:
                self.assertIn(i["a"].strip(), pack, (lang, i["q"]))

    def test_policy_file_no_longer_reports_a_prepayment_conflict(self):
        raw = (ROOT / "content/settings/rental_policy.yml").read_text(encoding="utf-8")
        self.assertNotRegex(raw, r"CONFLICT[^\n]*prepayment|prepayment[^\n]*CONFLICT")
        self.assertIs(yaml.safe_load(raw)["cancellation"]["prepayment_required"], False)

    def test_fleet_count_never_governs_a_russian_or_arabic_noun(self):
        text = re.sub(r"\s+", " ", (ROOT / "content/settings/seo_trip_planner.yml")
                      .read_text(encoding="utf-8"))
        # The copy states no fleet size at all now (see PublicClaimsTests).
        self.assertNotIn("{cars}", text)
        self.assertNotRegex(text, r"(?<!\d)17(?!\d)")


if __name__ == "__main__":
    unittest.main()
