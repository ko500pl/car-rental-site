"""აგენტის გვერდი /agent/: რას წერს გენერატორი და რომ გვერდი საჯაროდ არსად ჩანს.

ლოგიკა `tests/agent.test.js`-სა და `tests/agent-math.test.js`-შია (node); აქ ისინიც
ეშვება, რომ CI-ს unittest-მა დაიჭიროს.
"""

from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess
import tempfile
import unittest
import zipfile
from xml.etree import ElementTree

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"


def config_of(html):
    return json.loads(re.search(r"window\.FH_AGENT_CFG=(\{.*?\});</script>", html, re.S).group(1))


class AgentPageTest(unittest.TestCase):
    def setUp(self):
        self.html = build.render_agent_page()

    def test_the_page_is_noindex_and_georgian_by_default(self):
        self.assertIn('<html lang="ka">', self.html)
        self.assertIn('<meta name="robots" content="noindex,nofollow">', self.html)
        self.assertIn('<main id="agent">', self.html)
        self.assertNotIn("<link rel=\"canonical\"", self.html)

    def test_scripts_load_in_order_and_from_our_assets_only(self):
        scripts = re.findall(r'<script defer src="([^"]+)"', self.html)
        self.assertEqual([re.sub(r"\.[0-9a-f]{10}", "", s) for s in scripts],
                         ["/assets/booking.js", "/assets/admin-common.js", "/assets/agent-math.js", "/assets/agent.js"])
        self.assertNotIn("googletagmanager", self.html)

    def test_the_config_is_public_data_only(self):
        cfg = config_of(self.html)
        self.assertEqual(set(cfg), {"firebase", "cars", "season"})
        self.assertEqual(cfg["firebase"], build.admin_firebase_cfg())
        self.assertEqual(cfg["season"], build.SEASON_CFG)
        self.assertEqual(set(cfg["cars"]), set(build.CARS))
        for slug, car in cfg["cars"].items():
            self.assertEqual({k: car[k] for k in ("p1", "p7", "p30", "dep")}, build.CAR_PRICES[slug])
            self.assertEqual(car["name"], build.CARS[slug]["en"]["name"])

    def test_phone_first_sizes(self):
        css = build.ADMIN_BASE_CSS + build.AGENT_CSS
        self.assertIn("font-size:16px", css)
        for small in re.findall(r"min-height:(\d+)px", build.AGENT_CSS):
            self.assertGreaterEqual(int(small), 44)

    def test_robots_sitemap_and_llms(self):
        lines = build.robots().splitlines()
        self.assertIn("Disallow: /agent/", lines)
        self.assertIn("Disallow: /admin/", lines)
        self.assertLess(lines.index("Disallow: /agent/"), lines.index(""))   # User-agent: * ჯგუფში
        for entries in build.sitemap_children().values():
            self.assertNotIn("/agent/", build._sitemap_urls(entries))
        self.assertNotIn("/agent/", build.llms_txt() + build.llms_full_txt())

    def test_seo_audit_guards_the_page(self):
        from scripts import seo_audit
        self.assertIn("/agent/", seo_audit.DEFAULT_MUST_BE_NOINDEX)

    def test_the_service_worker_leaves_it_alone(self):
        source = (ROOT / "static" / "sw.js").read_text(encoding="utf-8")
        pattern = re.search(r"if \(/(.+?)/\.test\(url\.pathname\)\) return;", source).group(1).replace(r"\/", "/")
        for path in ("/agent/", "/agent", "/agent/index.html", "/admin/", "/admin/bookings.html"):
            self.assertRegex(path, pattern)
        for path in ("/", "/fleet/", "/ka/agents-of-x/", "/agents/", "/assets/agent.0123456789.js"):
            self.assertNotRegex(path, pattern)

    @unittest.skipUnless((DIST / "agent" / "index.html").is_file(), "dist/ ჯერ აგენტის გვერდის გარეშეა — ჯერ build")
    def test_the_build_writes_it_and_no_public_page_mentions_it(self):
        self.assertIn("noindex,nofollow", (DIST / "agent" / "index.html").read_text(encoding="utf-8"))
        self.assertFalse((DIST / "en" / "agent").exists())       # ძველი /en/ მისამართების ასლი
        for name in ("agent.js", "agent-math.js"):
            self.assertFalse((DIST / "assets" / name).exists(), name)
            self.assertEqual(len(list((DIST / "assets").glob(name[:-3] + ".??????????.js"))), 1, name)
        link = re.compile(r"""["'(]/agent/|rentup\.ge/agent/""")
        bad = [str(p.relative_to(DIST)) for pattern in ("*.html", "*.xml", "*.txt") for p in DIST.rglob(pattern)
               if p.parts[len(DIST.parts)] not in ("agent", "admin") and link.search(p.read_text(encoding="utf-8", errors="replace"))]
        self.assertEqual(bad, [])


class AgentsAdminPageTest(unittest.TestCase):
    """/admin/agents.html — პატრონის გვერდი: აგენტები და საკომისიო."""

    def setUp(self):
        self.html = build.render_agents_admin()

    def test_shell(self):
        self.assertIn('<html lang="ka">', self.html)
        self.assertIn('<meta name="robots" content="noindex,nofollow">', self.html)
        self.assertIn('<main id="agents-admin">', self.html)
        self.assertNotIn('rel="stylesheet"', self.html)
        scripts = re.findall(r'<script type="module" src="([^"]+)"', self.html)
        self.assertEqual([re.sub(r"\.[0-9a-f]{10}", "", s) for s in scripts],
                         ["/assets/admin-common.js", "/assets/agent-math.js", "/assets/catalogue.js",
                          "/assets/admin-rates.js", "/assets/xlsx.js", "/assets/admin-agents.js"])

    def test_the_config_is_public_data_only(self):
        cfg = json.loads(re.search(r"window\.FH_AGENTS_ADMIN=(\{.*?\});</script>", self.html, re.S).group(1))
        self.assertEqual(cfg, {"firebase": build.admin_firebase_cfg(), "tiers": build.built_tiers()})
        self.assertEqual(set(cfg["tiers"]), set(build.CARS))
        self.assertEqual(set(next(iter(cfg["tiers"].values()))), {"p1", "p7", "p30"})

    def test_phone_first_sizes(self):
        for small in re.findall(r"min-height:(\d+)px", build.ADMIN_AGENTS_CSS):
            self.assertGreaterEqual(int(small), 44)

    def test_the_bookings_console_has_the_shared_commission_rule(self):
        html = build.render_booking_admin()
        for name in ("agent-math", "catalogue", "admin-rates"):
            self.assertLess(html.index(name), html.index("admin-bookings"), name)
        self.assertNotIn("FH_CAT=", html)

    def test_both_pages_use_the_one_rule(self):
        for name in ("agent.js", "admin-agents.js", "admin-bookings.js"):
            source = (ROOT / "static" / name).read_text(encoding="utf-8")
            self.assertIn("M.saleCounts(", source, name)
            self.assertNotIn("M.counts(", source, name)

    def test_the_password_is_never_logged_or_stored(self):
        source = (ROOT / "static" / "admin-agents.js").read_text(encoding="utf-8")
        for word in ("console.", "localStorage", "sessionStorage", "Math.random", "getRandomValues", "location.hash", "location.search"):
            self.assertNotIn(word, source)

    def test_the_download_is_a_real_excel_file(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node არ არის — ტესტები CI-ში გაივლის")
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp) / "x.xlsx"
            r = subprocess.run([node, str(ROOT / "tests" / "xlsx_fixture.js"), str(path)], capture_output=True, text=True, encoding="utf-8", timeout=60)
            self.assertEqual(r.returncode, 0, r.stderr)
            with zipfile.ZipFile(path) as z:
                self.assertIsNone(z.testzip())
                self.assertEqual({i.compress_type for i in z.infolist()}, {zipfile.ZIP_STORED})
                self.assertEqual(z.namelist()[0], "[Content_Types].xml")
                for name in z.namelist():
                    ElementTree.fromstring(z.read(name))
                sheet = z.read("xl/worksheets/sheet1.xml").decode("utf-8")
            self.assertNotIn("<f>", sheet)
            try:
                import openpyxl
            except ImportError:
                self.skipTest("openpyxl არ არის — ZIP და XML შემოწმდა")
            book = openpyxl.load_workbook(path)
        rows = list(book.worksheets[0].iter_rows())
        head = [c.value for c in rows[0]]
        self.assertEqual(head[0], "აგენტი")
        data = {r[-1].value: dict(zip(head, r)) for r in rows[1:]}
        one, two = data["s1"], data["s2"]
        self.assertEqual(one["აგენტი"].value, "ნინო „ნანა“ ბერიძე")
        self.assertEqual(one["ადგილი"].value, "-O'Hotel")
        self.assertEqual(one["მანქანა"].value, 'Kia "GT" <b> & Co')
        self.assertEqual(one["სტუმარი"].value, '=HYPERLINK("http://x")')
        for key in ("სტუმარი", "ადგილი", "დაწყება", "გადახდის შენიშვნა"):
            self.assertIn(one[key].data_type, ("s", "inlineStr"), key)
        for key, value in (("საკომისიო ₾", 12.5), ("სტანდარტული თანხა ₾", 100), ("% სტანდარტულზე", 12.5), ("დღეები", 3)):
            self.assertEqual((one[key].data_type, one[key].value), ("n", value), key)
        self.assertEqual(one["დაწყება"].value, "2027-01-10")
        self.assertEqual((two["ითვლება"].value, two["საკომისიო ₾"].value), ("არა", 0))
        self.assertEqual(two["სტუმარი"].value, "ხაზი\nმეორე 😀")
        totals = [[c.value for c in r] for r in book.worksheets[1].iter_rows()]
        self.assertEqual(totals[-1][0], "სულ")
        self.assertEqual(totals[-1][2:9], [3, 2, 200, 200, 25, 12.5, 12.5])

    def test_the_button_says_excel(self):
        source = (ROOT / "static" / "admin-agents.js").read_text(encoding="utf-8")
        self.assertIn("Excel-ში ჩამოტვირთვა (.xlsx)", source)
        self.assertNotIn("csv", source.lower())

    def test_the_hub_has_a_third_card_and_a_true_lead(self):
        html = (ROOT / "admin" / "index.html").read_text(encoding="utf-8")
        links = re.findall(r'<a href="([^"]+\.html)"><strong>([^<]+)', html)
        self.assertEqual(links[2], ("agents.html", "აგენტები და საკომისიო"))
        self.assertNotIn("ორივე გვერდი", html)
        self.assertIn("სამივე გვერდი", html)

    @unittest.skipUnless((DIST / "admin" / "agents.html").is_file(), "dist/ ჯერ ამ გვერდის გარეშეა — ჯერ build")
    def test_the_build_writes_it_and_no_public_page_mentions_it(self):
        self.assertFalse((DIST / "assets" / "admin-agents.js").exists())
        self.assertEqual(len(list((DIST / "assets").glob("admin-agents.??????????.js"))), 1)
        bad = [str(p.relative_to(DIST)) for pattern in ("*.html", "*.xml", "*.txt") for p in DIST.rglob(pattern)
               if p.parts[len(DIST.parts)] != "admin" and "admin/agents" in p.read_text(encoding="utf-8", errors="replace")]
        self.assertEqual(bad, [])


class AgentJsTest(unittest.TestCase):
    def test_node_suites(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node არ არის — ტესტები CI-ში გაივლის")
        for name in ("agent-math.test.js", "agent.test.js", "admin-agents.test.js", "admin-rates.test.js"):
            with self.subTest(name):
                r = subprocess.run([node, str(ROOT / "tests" / name)], cwd=str(ROOT), capture_output=True, text=True,
                                   encoding="utf-8", errors="replace", timeout=120)
                self.assertEqual(r.returncode, 0, (r.stdout or "") + (r.stderr or ""))


if __name__ == "__main__":
    unittest.main()
