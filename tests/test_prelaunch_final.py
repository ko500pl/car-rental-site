"""გაშვების წინა ბოლო შემოწმების გასწორებები: ის, რასაც build წერს გვერდში.

ჯავშნის, კონსოლისა და ავტოპარკის ლოგიკა თავის *.test.js ფაილებშია.
"""

from __future__ import annotations

import pathlib
import re
import unittest

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLACEHOLDER = {
    "ka": "+995 5XX XX XX XX",
    "en": "+44 7XXX XXXXXX",
    "ru": "+7 9XX XXX XX XX",
    "he": "+972 5X XXX XXXX",
    "ar": "+971 5X XXX XXXX",
    "fa": "+98 9XX XXX XXXX",
}


class BuiltPagesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        saved, saved_travel = dict(build.ASSET), dict(build.TRAVEL_ASSET)

        def restore():
            build.ASSET.clear()
            build.ASSET.update(saved)
            build.TRAVEL_ASSET.clear()
            build.TRAVEL_ASSET.update(saved_travel)

        cls.addClassCleanup(restore)
        for key in ("app_mobile", "analytics", "daytrip", "catalogue", "app", "booking", "auth"):
            build.ASSET.setdefault(key, f"/assets/{key}.js")
        for lang in build.LANGS:
            build.TRAVEL_ASSET.setdefault(lang, f"/assets/travel-{lang}.js")
        cls.home = {lang: build.render_static_page(lang, "index") for lang in build.LANGS}

    def test_phone_field_shows_the_country_code_first(self):
        self.assertEqual(set(PLACEHOLDER), set(build.LANGS))
        for lang, expected in PLACEHOLDER.items():
            with self.subTest(lang=lang):
                fields = re.findall(r'<input name="phone"[^>]*>', self.home[lang])
                self.assertEqual(len(fields), 1)
                self.assertEqual(re.findall(r'placeholder="([^"]*)"', fields[0]), [expected])
                # RTL გვერდზეც მარცხნიდან მარჯვნივ: „+" ბოლოში არ გადახტება.
                self.assertIn('dir="ltr"', fields[0])
                self.assertNotIn("pattern=", fields[0])

    def test_persian_whatsapp_has_one_spelling(self):
        pages = {"home": self.home["fa"], "dialog": build.inquiry_widget("fa", "index"),
                 "contact": build.render_static_page("fa", "contact")}
        for name, html in pages.items():
            with self.subTest(page=name):
                self.assertIn("واتساپ", html)
                self.assertNotIn("واتس\u200cاپ", html)
        for script in ("booking.js", "assistant.js"):
            with self.subTest(script=script):
                text = (ROOT / "static" / script).read_text(encoding="utf-8")
                self.assertIn("واتساپ", text)
                self.assertNotIn("واتس\u200cاپ", text)


class StylesheetTest(unittest.TestCase):
    def test_action_bar_has_a_plain_background_first(self):
        """Safari 16.2-მდე color-mix()-ს არ იცნობს და ზოლი გამჭვირვალე რჩებოდა."""
        rule = re.search(r"\.act-bar\s*\{[^}]*\}", build.build_css(build.DESIGN)).group(0)
        backgrounds = re.findall(r"background:\s*([^;}]+)", rule)
        self.assertEqual(len(backgrounds), 2, rule)
        self.assertEqual(backgrounds[0].strip(), "var(--bg-2)")
        self.assertTrue(backgrounds[1].startswith("color-mix("))


if __name__ == "__main__":
    unittest.main()
