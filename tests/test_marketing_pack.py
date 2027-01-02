"""Generated marketing pack: listing copy limits, UTM vocabulary, sourced prices."""

import sys
import tempfile
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import make_marketing_pack as mp  # noqa: E402

LANGS = ("ka", "en", "ru", "fa", "he", "ar")


class MarketingPackTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.files = {p.name: p.read_text(encoding="utf-8") for p in mp.main(out_dir=cls.tmp.name)}

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_four_files(self):
        self.assertEqual(sorted(self.files), ["LISTINGS_PACK.md", "OWNER_STEPS.md",
                                              "REVIEW_REQUEST_TEMPLATES.md", "UTM_CONVENTIONS.md"])

    def test_descriptions_within_limit(self):
        listings = yaml.safe_load((ROOT / "content/settings/listings.yml").read_text(encoding="utf-8"))
        for lang in LANGS:
            text = listings["description"][lang].strip()
            self.assertTrue(text, lang)
            self.assertLessEqual(len(text), 750, lang)

    def test_name_is_exactly_brand(self):
        pack = self.files["LISTINGS_PACK.md"]
        self.assertIn("**Name:** RentUp\n", pack)
        self.assertNotIn("RentUp —", pack)
        self.assertNotIn("RentUp Car Rental", pack)

    def test_utm_url(self):
        self.assertEqual(mp.utm_url("/en/car-rental/", "gbp", "maps", "tbilisi"),
                         "https://rentup.ge/en/car-rental/?utm_source=gbp&utm_medium=maps&utm_campaign=tbilisi")
        self.assertEqual(mp.utm_url("/", "partner-hotel-rooms", "referral"),
                         "https://rentup.ge/?utm_source=partner-hotel-rooms&utm_medium=referral")
        with self.assertRaises(ValueError):
            mp.utm_url("/", "facebook", "maps")
        with self.assertRaises(ValueError):
            mp.utm_url("/", "gbp", "social")
        # owner decision 2026-10-17: zero budget, no paid channels
        for source, medium in (("ads-he", "cpc"), ("ads-xx", "cpc"), ("gbp", "cpc")):
            with self.assertRaises(ValueError):
                mp.utm_url("/", source, medium)

    def test_no_paid_channel_in_pack(self):
        utm = self.files["UTM_CONVENTIONS.md"]
        self.assertNotIn("cpc", utm)
        steps = self.files["OWNER_STEPS.md"]
        self.assertIn("უფასო", steps)
        self.assertIn("commission", steps.lower())

    def test_prices_come_from_policy(self):
        policy = yaml.safe_load((ROOT / "content/settings/rental_policy.yml").read_text(encoding="utf-8"))
        fee = policy["delivery"]["airport_fee_gel"]["tbilisi-airport"]
        self.assertIn(f"Tbilisi airport delivery: {fee} GEL", self.files["LISTINGS_PACK.md"])
        # The amount is set by the owner and shown only in the booking form.
        self.assertNotIn("fee_gel", policy["one_way"])
        self.assertIn("Return outside Tbilisi: fixed fee, shown in the booking form or agreed with the office", self.files["LISTINGS_PACK.md"])

    def test_delivery_fees_state_when_they_become_free(self):
        """Every fee line carries the threshold of the pricing page's table."""
        blocks = yaml.safe_load((ROOT / "content/pages/pricing.yml").read_text(encoding="utf-8"))["en"]["blocks"]
        table = next(b for b in blocks if b.get("caption") == "Delivery charges by location")
        first_day = [int("".join(c for c in h.split("–")[0] if c.isdigit())) for h in table["head"][1:]]
        rows = {r["cells"][0]: r["cells"][1:] for r in table["rows"]}
        for label, row in (("Tbilisi airport", "Tbilisi Airport (TBS)"), ("Kutaisi airport", "Kutaisi Airport (KUT)"),
                           ("Batumi airport", "Batumi Airport (BUS)"),
                           ("Kutaisi city", "Batumi / Kutaisi, city centre"),
                           ("Batumi city", "Batumi / Kutaisi, city centre")):
            free = first_day[rows[row].index("Free")]
            fee = rows[row][0].split()[0]
            for text in (self.files["LISTINGS_PACK.md"],
                         (ROOT / "docs/marketing/LISTINGS_PACK.md").read_text(encoding="utf-8")):
                self.assertIn(f"- {label} delivery: {fee} GEL, free from {free} days\n", text)
                self.assertNotIn(f"- {label} delivery: {fee} GEL\n", text)

    def test_no_incentive_words(self):
        text = self.files["REVIEW_REQUEST_TEMPLATES.md"].lower()
        for word in ("discount", "скидк", "ფასდაკლ", "הנחה", "خصم", "تخفیف", "bonus", "бонус"):
            self.assertNotIn(word, text)

    def test_a_listing_answer_carries_the_price_not_the_placeholder(self):
        """The FAQ writes `{price:economy}` so the figure follows the car files."""
        low = mp.category_prices()
        self.assertEqual(mp.fill_prices("from {price:economy} GEL"), f"from {low['economy']} GEL")
        self.assertNotRegex(self.files["LISTINGS_PACK.md"], r"\{\w+:\w+\}")
        with self.assertRaises(ValueError):
            mp.fill_prices("a van at {price:van} GEL")          # no van has a car file
        with self.assertRaises(ValueError):
            mp.fill_prices("about {usd:economy} USD")           # the pack has no exchange rate

    def test_review_templates_cover_all_languages(self):
        text = self.files["REVIEW_REQUEST_TEMPLATES.md"]
        for lang in LANGS:
            self.assertIn(f"## {lang}", text)


if __name__ == "__main__":
    unittest.main()
