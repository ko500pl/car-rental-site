"""გაშვებამდელი გასწორებები (T3): ტელეფონის ქვედა პანელი, ჰედერი, 404.

ტელეფონიდან შემოსული კლიენტი ერთ ეკრანზე უნდა ხედავდეს დაჯავშნას, WhatsApp-სა
და ზარს; ენის გადამრთველი გვერდს არ უნდა უკარგავდეს; ინსტალაციის ბარათი
თავისით აღარ უნდა ჩნდებოდეს; 404 კლიენტის ენაზე უნდა იყოს.

გვერდები პირდაპირ render-ფუნქციებით იწერება და არა სრული აწყობით: სრული `dist/`
ასობით მეგაბაიტია და ამ ტესტს მისი ფოტოები არ სჭირდება.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

import build

ROOT = Path(__file__).resolve().parent.parent

LABELS = {
    "en": ("Book", "WhatsApp", "Call"),
    "ka": ("დაჯავშნა", "WhatsApp", "დარეკვა"),
    "ru": ("Забронировать", "WhatsApp", "Позвонить"),
    "he": ("הזמנה", "WhatsApp", "חיוג"),
    "ar": ("احجز", "واتساب", "اتصل"),
    "fa": ("رزرو", "واتساپ", "تماس"),
}
GREETING = {
    "en": "Hello! I'd like to rent a car from rentup.ge.",
    "ka": "გამარჯობა! მინდა მანქანის დაქირავება rentup.ge-დან.",
    "ru": "Здравствуйте! Хочу арендовать автомобиль на rentup.ge.",
    "he": "שלום! אני רוצה לשכור רכב דרך rentup.ge.",
    "ar": "مرحبًا! أود استئجار سيارة من rentup.ge.",
    "fa": "سلام! می‌خواهم از rentup.ge خودرو اجاره کنم.",
}
WA = "https://wa.me/995597555565?text="


class Bar(HTMLParser):
    """`<nav data-act-bar>`-ის ბმულები: [(ატრიბუტები, ტექსტი)]."""

    def __init__(self, page):
        super().__init__()
        self.inside = False
        self.items = []
        self.feed(page)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "nav" and "data-act-bar" in attrs:
            self.inside = True
        elif self.inside and tag in ("a", "button"):
            self.items.append([attrs, ""])

    def handle_endtag(self, tag):
        if tag == "nav":
            self.inside = False

    def handle_data(self, data):
        if self.inside and self.items:
            self.items[-1][1] += data.strip()


def lang_options(page):
    """ენის გადამრთველის მისამართები: {ენა: მისამართი} — თანმიმდევრობა LANGS-ისაა."""
    block = re.search(r'<label class="lang-nav">.*?</label>', page, re.S).group(0)
    return dict(zip(build.LANGS, re.findall(r'<option value="([^"]*)"', block)))


class PageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        saved, saved_travel = dict(build.ASSET), dict(build.TRAVEL_ASSET)

        def restore():
            build.ASSET.clear()
            build.ASSET.update(saved)
            build.TRAVEL_ASSET.clear()
            build.TRAVEL_ASSET.update(saved_travel)

        cls.addClassCleanup(restore)
        for key in ("app_mobile", "admin_bookings", "admin_fleet", "admin_common",
                    "analytics", "daytrip", "catalogue", "app", "booking", "auth"):
            build.ASSET.setdefault(key, f"/assets/{key}.js")
        cls.car = next(iter(build.CARS))
        cls.post = next(iter(build.POSTS))
        for lang in build.LANGS:
            build.TRAVEL_ASSET.setdefault(lang, f"/assets/travel-{lang}.js")
        cls.home = {l: build.render_static_page(l, "index") for l in build.LANGS}
        cls.e404 = build.render_404()

    def assert_bar(self, page, lang, dialog):
        items = Bar(page).items
        self.assertEqual([text for _, text in items], list(LABELS[lang]))
        book, whatsapp, call = (attrs for attrs, _ in items)
        self.assertEqual("data-booking-open" in book, dialog)
        # ბმულია და არა ღილაკი: თუ booking.js ვერ ჩაიტვირთა, შეხება მაინც
        # ავტოპარკზე მიდის და არა არსად.
        self.assertEqual(book["href"], build.page_url(lang, "fleet", False))
        self.assertTrue(whatsapp["href"].startswith(WA), whatsapp["href"])
        self.assertEqual(unquote(whatsapp["href"][len(WA):]), GREETING[lang])
        self.assertEqual(call["href"], "tel:+995597555565")
        return book

    def test_bar_on_the_six_home_pages(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                page = self.home[lang]
                self.assert_bar(page, lang, dialog=True)
                self.assertRegex(page, r"</nav>\s*</body>\s*</html>\s*$")
                self.assertRegex(page, r'<body class="[^"]*\bhas-actbar\b')

    def test_bar_on_fleet_car_blog_and_travel_pages(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                self.assert_bar(build.render_static_page(lang, "fleet"), lang, True)
                self.assert_bar(build.render_blog_index(lang), lang, False)
                self.assert_bar(build.render_post(lang, self.post, build.POSTS[self.post]),
                                lang, False)
                self.assert_bar(build.render_car_rental_hub(lang), lang, True)
                self.assert_bar(build.render_business_card(lang), lang, False)
                # დღის მარშრუტი იგივე "map" სექციაა, მაგრამ რუკა არ არის.
                self.assert_bar(build.render_day_trip(lang), lang, True)

    def test_bar_on_a_car_page_books_that_car(self):
        car = build.CARS[self.car]
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                book = self.assert_bar(build.render_car(lang, self.car, car), lang, True)
                self.assertEqual(book["data-car"], self.car)
                self.assertEqual(book["data-car-name"], car[lang]["name"])

    def test_no_bar_where_it_would_cover_a_tool(self):
        pages = {
            "map": build.render_map_page("ru"),
            "planner": build.render_planner("ru"),
            "app": build.render_app_page("ru"),
            "account": build.render_static_page("ru", "account"),
            "admin": build.render_booking_admin(),
        }
        for name, page in pages.items():
            with self.subTest(page=name):
                self.assertNotIn("data-act-bar", page)
                self.assertNotIn("has-actbar", page)

    def test_switcher_keeps_the_page(self):
        fleet = lang_options(build.render_static_page("ru", "fleet"))
        self.assertEqual(fleet["he"], "/he/fleet/")
        self.assertEqual(fleet["en"], "/fleet/")
        car = lang_options(build.render_car("ka", self.car, build.CARS[self.car]))
        self.assertEqual(car["ar"], f"/ar/fleet/{self.car}/")
        self.assertEqual(lang_options(self.home["ka"]), {l: build.lang_root(l) for l in build.LANGS})
        # noindex გვერდებს hreflang არ აქვთ, მაგრამ თარგმანი აქვთ.
        self.assertEqual(lang_options(build.render_trip_page("fa"))["he"], "/he/trip/")
        self.assertEqual(lang_options(build.render_static_page("ka", "account"))["ru"],
                         build.page_url("ru", "account", False))

    def test_switcher_falls_back_to_home_without_a_counterpart(self):
        head = '<link rel="alternate" hreflang="ru" href="https://rentup.ge/ru/only/">'
        page = build.shell("ru", "blog", head, "", 1)
        self.assertEqual(lang_options(page)["ru"], "/ru/only/")
        self.assertEqual(lang_options(page)["ar"], "/ar/")

    def test_switcher_keeps_query_and_hash(self):
        select = re.search(r'<select onchange="([^"]*)"', self.home["en"]).group(1)
        self.assertIn("location.search", select)
        self.assertIn("location.hash", select)

    def test_app_menu_install_entry_is_translated_and_hidden_by_default(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                self.assertRegex(self.home[lang], r"<button[^>]*\bdata-app-install\b[^>]*\bhidden\b")
                self.assertRegex(self.home[lang], r"<button[^>]*\bdata-ios-install\b[^>]*\bhidden\b")

    # ── 404 ────────────────────────────────────────────────────────────────
    def test_404_is_english_with_all_six_home_links(self):
        self.assertRegex(self.e404, r'<html lang="en" dir="ltr">')
        for lang in build.LANGS:
            self.assertIn(f'href="{build.lang_root(lang)}" hreflang="{lang}"', self.e404)
        visible = re.sub(r"<(div|nav|a)[^>]*\bhidden\b.*?</\1>", "", self.e404, flags=re.S)
        self.assertIn(build.UI["en"]["ui"]["e404_title"], visible)
        self.assertNotIn(build.UI["ka"]["ui"]["e404_title"], visible)

    def test_404_script_picks_language_from_the_path(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node არ არის — ტესტი CI-ში გაივლის")
        script = re.findall(r"<script>(.*?)</script>", self.e404, re.S)[-1]
        self.assertIn("location.pathname", script)
        harness = """
        const blocks = %s.map(l => ({hidden: l !== 'en', dataset: {l}}));
        const document = {documentElement: {lang: 'en', dir: 'ltr'}, title: '',
          querySelectorAll: () => blocks};
        const location = {pathname: process.argv[1]};
        %s
        console.log(JSON.stringify([document.documentElement.lang, document.documentElement.dir,
          blocks.filter(b => !b.hidden).map(b => b.dataset.l).join()]));
        """ % (json.dumps(list(build.LANGS)), script)
        for path, expected in (("/ar/nope/", ["ar", "rtl", "ar"]), ("/ka/x", ["ka", "ltr", "ka"]),
                               ("/fa/", ["fa", "rtl", "fa"]), ("/he/fleet/nope/", ["he", "rtl", "he"]),
                               ("/ru/nope/", ["ru", "ltr", "ru"]), ("/nope/", ["en", "ltr", "en"]),
                               ("/en/nope/", ["en", "ltr", "en"]), ("/constructor/", ["en", "ltr", "en"])):
            with self.subTest(path=path):
                done = subprocess.run([node, "-e", harness, path], capture_output=True, text=True,
                                      encoding="utf-8", timeout=30)
                self.assertEqual(done.returncode, 0, done.stderr)
                self.assertEqual(json.loads(done.stdout), expected)

    def test_404_logo_links_home_in_the_page_language(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                logo = re.search(rf'<a class="logo"[^>]*data-l="{lang}"[^>]*>', self.e404)
                self.assertIsNotNone(logo)
                self.assertIn(f'href="{build.lang_root(lang)}"', logo.group(0))
                self.assertEqual(" hidden" in logo.group(0), lang != "en")

    def test_404_offers_home_cars_and_contact_in_every_language(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                self.assertIn(build.UI[lang]["ui"]["e404_title"], self.e404)
                for page in ("index", "fleet", "contact"):
                    self.assertIn(f'href="{build.page_url(lang, page, False)}"', self.e404)


class InstallCardTests(unittest.TestCase):
    """app.js ნამდვილად ეშვება პატარა DOM-ზე: რა ჩნდება ვიზიტორის შეხების გარეშე."""

    HARNESS = r"""
    const fs = require('fs'), vm = require('vm');
    const [src, ua, action] = process.argv.slice(1);
    const winL = {}, docL = {}, appended = [], entries = {};
    const mk = () => ({hidden: true, addEventListener() {}, removeAttribute() {}, closest: () => null,
      setAttribute() {}, remove() {}, set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; },
      querySelector: s => (mk())});
    for (const n of ['[data-app-install]', '[data-ios-install]']) entries[n] = [mk()];
    const document = {documentElement: {lang: 'ru', classList: {add() {}, remove() {}}},
      readyState: 'complete', getElementById: () => null, createElement: mk,
      querySelectorAll: s => entries[s] || [], querySelector: () => null,
      body: {appendChild: n => appended.push(n)}, addEventListener: (t, f) => (docL[t] = docL[t] || []).push(f)};
    const navigator = {userAgent: ua, serviceWorker: {register: () => Promise.resolve()}};
    const window = {navigator, matchMedia: () => ({matches: false}),
      addEventListener: (t, f) => (winL[t] = winL[t] || []).push(f)};
    let prompted = 0;
    vm.runInNewContext(fs.readFileSync(src, 'utf8'), {window, document, navigator, console,
      location: {protocol: 'http:', pathname: '/ru/', search: '', hash: ''},
      localStorage: {getItem: () => null, setItem() {}}});
    const fire = (t, e) => (winL[t] || []).forEach(f => f(e));
    fire('load', {});
    if (action !== 'none') fire('beforeinstallprompt', {preventDefault() {}, prompt() { prompted++; },
      userChoice: Promise.resolve({outcome: 'dismissed'})});
    const auto = appended.length;
    const click = sel => (docL.click || []).forEach(f => f({target: {closest: s => s === sel ? mk() : null},
      preventDefault() {}}));
    const shown = {android: !entries['[data-app-install]'][0].hidden, ios: !entries['[data-ios-install]'][0].hidden};
    if (action === 'tap-android') click('[data-app-install]');
    if (action === 'tap-ios') click('[data-ios-install]');
    setTimeout(() => console.log(JSON.stringify({auto, shown, prompted,
      card: appended.map(n => n.html).join('')})), 5);
    """
    IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
              "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
    INSTAGRAM = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
                 "(KHTML, like Gecko) Mobile/15E148 Instagram 300.0.0.0")
    ANDROID = ("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) "
               "Chrome/126.0.0.0 Mobile Safari/537.36")

    def run_app(self, ua, action="none"):
        node = shutil.which("node")
        if not node:
            self.skipTest("node არ არის — ტესტი CI-ში გაივლის")
        done = subprocess.run([node, "-e", self.HARNESS, str(ROOT / "static" / "app.js"), ua, action],
                              capture_output=True, text=True, encoding="utf-8", timeout=30)
        self.assertEqual(done.returncode, 0, done.stderr)
        return json.loads(done.stdout)

    def test_the_card_never_appears_on_its_own(self):
        for name, ua in (("iphone", self.IPHONE), ("instagram", self.INSTAGRAM), ("android", self.ANDROID)):
            for action in ("none", "offered"):
                with self.subTest(ua=name, action=action):
                    self.assertEqual(self.run_app(ua, action)["auto"], 0)

    def test_install_entry_follows_the_browser_offer(self):
        self.assertFalse(self.run_app(self.ANDROID)["shown"]["android"])
        offered = self.run_app(self.ANDROID, "tap-android")
        self.assertTrue(offered["shown"]["android"])
        self.assertEqual(offered["prompted"], 1)

    def test_iphone_gets_instructions_and_no_dead_button(self):
        got = self.run_app(self.IPHONE, "tap-ios")
        self.assertTrue(got["shown"]["ios"])
        self.assertIn("На экран", got["card"])
        self.assertNotIn("app-install-action", got["card"])
        # ჩაშენებულ ბრაუზერში „Add to Home Screen" არ არსებობს.
        self.assertFalse(self.run_app(self.INSTAGRAM)["shown"]["ios"])
        self.assertFalse(self.run_app(self.ANDROID)["shown"]["ios"])


class StyleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.css = build.build_css(build.DESIGN)

    def test_bar_hides_while_the_booking_dialog_is_open(self):
        self.assertRegex(self.css, r"body\.booking-open \.act-bar\{display:none")

    def test_bar_leaves_room_for_the_footer_and_the_safe_area(self):
        self.assertRegex(self.css, r"body\.has-actbar\{padding-bottom:calc\(\d+px \+ env\(safe-area-inset-bottom\)\)")

    def test_header_icon_is_centred_physically(self):
        # inset-inline-start:50% + translateX(-50%) RTL-ში ხატულას შლიდა.
        rule = re.search(r"\.auth-user-icon::after\{[^}]*\}", self.css).group(0)
        self.assertNotIn("inset-inline-start", rule)
        self.assertIn("left:50%", rule)

    def test_rtl_hero_fade_starts_on_the_right(self):
        self.assertRegex(self.css, r"\[dir=rtl\] \.land-hero-fade\{[^}]*linear-gradient\(270deg")

    def phone_rules(self):
        """გაშვებამდელი ტელეფონის ბლოკის (max-width:760px) შიგთავსი."""
        start = self.css.index("გაშვებამდელი გასწორებები (2026-12-27)")
        body = self.css[self.css.index("@media(max-width:760px){", start):]
        depth = 0
        for i, ch in enumerate(body):
            depth += (ch == "{") - (ch == "}")
            if ch == "}" and not depth:
                return body[:i], self.css[start:].replace(body[:i], "", 1)
        self.fail("ტელეფონის ბლოკი არ იხურება")

    def test_every_button_is_44px_on_phones(self):
        phone, after = self.phone_rules()
        self.assertRegex(phone, r"\.btn,\s*\.btn\.sm\{min-height:44px\}")
        # იმავე ბლოკის შემდეგ ვეღარავინ ამცირებს.
        for height in re.findall(r"[}\s,]\.btn(?:\.\w+)?\{[^}]*min-height:(\d+)px", after):
            self.assertGreaterEqual(int(height), 44)

    def test_header_controls_are_44px_at_the_bar_width(self):
        phone, _ = self.phone_rules()
        for selector in (r"\.head-app summary", r"\.lang-nav", r"\.head-tabs ul a[^{]*"):
            with self.subTest(selector=selector):
                self.assertRegex(phone, selector + r"\{[^}]*height:44px")

    def test_planner_buttons_share_the_primary_colour(self):
        primary = re.findall(r"\n\.btn\{[^}]*background:(#\w+)", self.css)[-1]
        for name in ("teal", "tealsolid"):
            self.assertIn(f".dow-btn.{name}{{background:{primary}", self.css)


if __name__ == "__main__":
    unittest.main()
