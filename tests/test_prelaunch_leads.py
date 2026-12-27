"""გაშვების წინა გასწორება: მოთხოვნა ყველა შესასვლელიდან პატრონამდე მიდის.

მგზავრობის დამგეგმავი და /app/ მოთხოვნას მკვდარ Netlify-მისამართზე
აგზავნიდა და ყოველთვის „გაიგზავნა"-ს წერდა; საკონტაქტო გვერდის ფორმა
POST-ს სტატიკურ ჰოსტინგზე აკეთებდა და კლიენტი შეცდომის გვერდზე ხვდებოდა.
ეს ტესტი ერთხელ აწყობს საიტს დროებით საქაღალდეში და ნამდვილ HTML-ს უყურებს.
"""

from __future__ import annotations

import html as htmllib
import pathlib
import re
import subprocess
import sys
import tempfile
import unittest

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEL = "tel:+995597555565"
WA = "https://wa.me/995597555565"


class NoDeadAddressTest(unittest.TestCase):
    def test_no_script_posts_to_netlify(self):
        # `netlify\.app` — რეგულარული გამოსახულება იმავე მისამართზე.
        guilty = [p.name for p in sorted((ROOT / "static").rglob("*.js"))
                  if re.search(r"netlify\\?\.app", p.read_text(encoding="utf-8"))]
        self.assertEqual(guilty, [])


class BuiltPagesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.out = pathlib.Path(cls.tmp.name) / "dist"
        result = subprocess.run([sys.executable, "build.py", str(cls.out)], cwd=ROOT,
                                capture_output=True, text=True, encoding="utf-8")
        if result.returncode:
            raise AssertionError(result.stdout[-2000:] + result.stderr[-2000:])

    def page(self, lang, path):
        rel = build.lang_root(lang).lstrip("/") + path
        return (self.out / rel / "index.html").read_text(encoding="utf-8")

    def main_part(self, html):
        """გვერდის შიგთავსი: header-ის შემდეგ, დიალოგამდე და footer-ამდე."""
        body = html[html.index("</header>"):html.index("<footer")]
        return body.split('<div class="booking-dialog"')[0]

    def test_contact_page_has_no_form_post(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                main = self.main_part(self.page(lang, "contact/"))
                self.assertNotRegex(main, r'(?i)<form[^>]*method="?post')
                self.assertNotIn("data-netlify", main)
                row = re.search(r'<div class="prow contact-actions">(.*?)</div>', main, re.S)
                self.assertIsNotNone(row, "სამი ღილაკის რიგი არ არის")
                row = row.group(1)
                self.assertEqual(main.count("data-booking-open"), 1)
                self.assertEqual(row.count("data-booking-open"), 1)
                self.assertEqual(row.count(f'href="{WA}'), 1)
                self.assertEqual(row.count(f'href="{TEL}"'), 1)
                # მისამართი, საათები და რუკა ადგილზე რჩება
                self.assertIn('class="facts contact-facts"', main)

    def test_contact_controls_are_labelled_in_the_page_language(self):
        rows = {lang: re.search(r'<div class="prow contact-actions">(.*?)</div>',
                                self.page(lang, "contact/"), re.S).group(1)
                for lang in build.LANGS}
        for lang, row in rows.items():
            with self.subTest(lang=lang):
                self.assertIn(build.BOOKING_TEXT[lang]["book"], row)
                self.assertIn(build.UI[lang]["ui"]["wa_btn"], row)
                if lang != "en":
                    text = htmllib.unescape(re.sub(r"<[^>]+>", " ", row)).replace("WhatsApp", "")
                    self.assertNotRegex(text, r"[A-Za-z]{3,}")

    def test_contact_page_loads_booking_dialog(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                html = self.page(lang, "contact/")
                self.assertEqual(html.count('data-booking-dialog'), 1)
                self.assertRegex(html, r'<script type="module" src="/assets/booking\.[0-9a-f]+\.js"')

    def test_planner_uses_the_standard_dialog(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                html = self.page(lang, "map/")
                self.assertNotIn('id="dowbooking"', html)
                self.assertNotIn('id="dowbsend"', html)
                self.assertEqual(html.count('data-booking-dialog'), 1)
                controls = re.findall(r"<(\w+)[^>]*data-dow-book[^>]*>", html)
                self.assertEqual(controls, ["a", "a", "a"])

    def test_app_send_is_a_whatsapp_link_and_never_says_sent(self):
        for lang in build.LANGS:
            with self.subTest(lang=lang):
                html = self.page(lang, "app/")
                link = re.search(r'<a [^>]*id="doabksend"[^>]*>(.*?)</a>', html, re.S)
                self.assertIsNotNone(link, "„გაგზავნა“ ბმული არ არის")
                self.assertIn(build.UI[lang]["ui"]["wa_btn"], link.group(1))
                self.assertIn('target="_blank"', link.group(0))
                self.assertIn('rel="noopener"', link.group(0))
                for gone in ("doabkdone", "doabkname", "doabkphone", "doaacc-cars"):
                    self.assertNotIn(f'id="{gone}"', html)
                self.assertNotIn("bookingDone", html)


if __name__ == "__main__":
    unittest.main()
