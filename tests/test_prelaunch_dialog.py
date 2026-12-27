"""გაშვების წინა გასწორება: ჯავშნის დიალოგის HTML, CSS და კონფიგურაცია.

ლოგიკა (გაგზავნა, ჩავარდნა, ხელახალი ცდა) `tests/booking.test.js`-შია; აქ ის
მოწმდება, რასაც build წერს გვერდში: ველების ატრიბუტები, სპამის ხაფანგი,
WhatsApp-ისა და ზარის ნამდვილი ბმულები, 16-პიქსელიანი ველები და ექვსი ენა.
"""

from __future__ import annotations

import json
import pathlib
import re
import unittest
from urllib.parse import quote

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
BOOKING_JS = (ROOT / "static" / "booking.js").read_text(encoding="utf-8")
SUCCESS = {
    "en": "Request received. We'll contact you shortly to confirm the car and the details.",
    "ka": "მოთხოვნა მიღებულია. მალე დაგიკავშირდებით მანქანისა და დეტალების დასადასტურებლად.",
    "ru": "Заявка получена. Мы скоро свяжемся с вами, чтобы подтвердить автомобиль и детали.",
    "he": "הבקשה התקבלה. ניצור איתך קשר בקרוב כדי לאשר את הרכב והפרטים.",
    "ar": "تم استلام طلبك. سنتواصل معك قريبًا لتأكيد السيارة والتفاصيل.",
    "fa": "درخواست شما دریافت شد. به‌زودی برای تأیید خودرو و جزئیات با شما تماس می‌گیریم.",
}
HELLO = {
    "en": "Hello! I'd like to rent a car from rentup.ge.",
    "ka": "გამარჯობა! მინდა მანქანის დაქირავება rentup.ge-დან.",
    "ru": "Здравствуйте! Хочу арендовать автомобиль на rentup.ge.",
    "he": "שלום! אני רוצה לשכור רכב דרך rentup.ge.",
    "ar": "مرحبًا! أود استئجار سيارة من rentup.ge.",
    "fa": "سلام! می‌خواهم از rentup.ge خودرو اجاره کنم.",
}


def tag(html, marker):
    """პირველი HTML ელემენტის გამხსნელი ტეგი, რომელშიც `marker` წერია."""
    for m in re.finditer(r"<[a-z][^>]*>", html):
        if marker in m.group(0):
            return m.group(0)
    raise AssertionError(f"{marker} HTML-ში არ არის")


class DialogMarkupTest(unittest.TestCase):
    def dialogs(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                yield lang, build.inquiry_widget(lang, "index")

    def test_phone_field_opens_the_phone_keyboard(self):
        for _lang, html in self.dialogs():
            phone = tag(html, 'name="phone"')
            for attr in ('type="tel"', 'inputmode="tel"', 'autocomplete="tel"', 'dir="ltr"', 'maxlength="32"'):
                self.assertIn(attr, phone)

    def test_spam_trap_is_a_field_no_browser_fills(self):
        for _lang, html in self.dialogs():
            self.assertNotIn('name="company"', html)
            trap = tag(html, 'name="rq_ref7"')
            self.assertIn('autocomplete="off"', trap)
            self.assertIn('tabindex="-1"', trap)
            self.assertIn('aria-hidden="true"', tag(html, 'class="hp"'))
            self.assertIn(" hidden", tag(html, 'class="hp"'))
        self.assertIn("get('rq_ref7')", BOOKING_JS, "ხაფანგს booking.js არ კითხულობს")

    def test_brand_is_the_site_wordmark(self):
        for _lang, html in self.dialogs():
            self.assertNotIn(">DO<", html)
            self.assertIn(f'src="{build.DESIGN["logo_image"]}"', tag(html, 'class="logo-word"'))

    def test_whatsapp_and_call_are_real_links_from_the_start(self):
        for lang, html in self.dialogs():
            href = "https://wa.me/995597555565?text=" + quote(HELLO[lang])
            for marker in ("data-inquiry-wa", "data-fail-wa", "data-done-wa"):
                a = tag(html, marker)
                self.assertTrue(a.startswith("<a "), a)
                self.assertIn(f'href="{href}"', a)
                self.assertIn('target="_blank"', a)
                self.assertIn('rel="noopener"', a)
            self.assertIn('href="tel:+995597555565"', html)
            # იგივე მისალმებაა სკრიპტშიც — ბმული ფორმის შევსებისას არ იცვლის სიტყვებს.
            self.assertIn(json.dumps(HELLO[lang], ensure_ascii=False), BOOKING_JS)

    def test_fail_and_success_blocks_start_hidden(self):
        for _lang, html in self.dialogs():
            for marker in ("data-inquiry-fail", "data-booking-done", "data-booking-choice", "data-car-off"):
                self.assertRegex(tag(html, marker), r" hidden[ >]")

    def test_form_never_posts_to_the_static_host(self):
        for _lang, html in self.dialogs():
            form = tag(html, "data-inquiry ")
            self.assertNotIn("netlify", html)
            self.assertNotIn("method=", form)
            self.assertNotIn("action=", form)
            self.assertIn("novalidate", form)

    def test_every_checked_field_has_a_place_for_its_message(self):
        for _lang, html in self.dialogs():
            for name in ("start", "end", "name", "phone", "email", "pickup", "dropoff", "notes"):
                self.assertIn(f'data-err="{name}"', html)
                self.assertIn(f'aria-describedby="bk-err-{name}"', tag(html, f'name="{name}"'))
            # <label>-ში ჩასმული შეცდომა ველის სახელის ნაწილი ხდებოდა და ორჯერ იკითხებოდა.
            for label in re.findall(r"<label.*?</label>", html, re.S):
                self.assertNotIn("data-err", label)


class DialogCssTest(unittest.TestCase):
    css = build.build_css(build.DESIGN)

    def rule(self, selector):
        m = re.search(r"(?m)^" + re.escape(selector) + r"\{([^}]*)\}", self.css)
        self.assertIsNotNone(m, selector)
        return m.group(1)

    def test_controls_are_16px_so_ios_does_not_zoom(self):
        self.assertIn("font-size:16px", self.rule(".inquiry-grid input,.inquiry-grid textarea"))

    def test_send_button_sticks_to_the_sheet(self):
        foot = self.rule(".inquiry-foot")
        self.assertIn("position:sticky", foot)
        self.assertIn("bottom:0", foot)

    def test_sheet_height_has_a_vh_fallback_before_dvh(self):
        self.assertRegex(self.css, r"max-height:calc\(100vh - 36px\);max-height:calc\(100dvh - 36px\)")
        self.assertRegex(self.css, r"max-height:92vh;max-height:92dvh")

    def test_page_behind_is_locked_and_hidden_parts_stay_hidden(self):
        self.assertIn("overflow:hidden", self.rule("html.booking-open,body.booking-open"))
        self.assertIn("display:none!important", self.rule(".booking-dialog[hidden],.booking-dialog [hidden]"))


class DialogConfigTest(unittest.TestCase):
    def test_extension_offers_are_off_on_every_page(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                html = build.shell(lang, "account", "", "", 1)
                cfg = json.loads(re.search(r"window\.FH_CFG=(\{.*?\});</script>", html, re.S).group(1))
                self.assertIs(cfg["booking"]["extension_enabled"], False)

    def test_success_text_is_exact_and_says_nothing_about_payment(self):
        for lang, text in SUCCESS.items():
            with self.subTest(lang=lang):
                line = re.search(rf"(?m)^    {lang}: \{{ busy:.*$", BOOKING_JS).group(0)
                self.assertIn("success: " + json.dumps(text, ensure_ascii=False), line)


if __name__ == "__main__":
    unittest.main()
