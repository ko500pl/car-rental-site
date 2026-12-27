"""Prelaunch infrastructure: fonts, analytics tag, service worker, images, stubs.

Everything is checked on what build.py renders in-process, so the suite does not
need (and never touches) a dist/ directory."""

from __future__ import annotations

import json
import os
import pathlib
import re
import shutil
import subprocess
import tempfile
import unittest
from html.parser import HTMLParser
from unittest import mock

import build

ROOT = pathlib.Path(__file__).resolve().parent.parent


class _Tags(HTMLParser):
    """Collects (tag, attrs, inside-noscript) for every start tag."""

    def __init__(self, markup):
        super().__init__()
        self.tags, self._noscript = [], 0
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        if tag == "noscript":
            self._noscript += 1
        self.tags.append((tag, attrs, bool(self._noscript)))

    def handle_endtag(self, tag):
        if tag == "noscript":
            self._noscript -= 1


def bad_attributes(markup):
    """Attributes of <img> tags that are really values that leaked out of quotes."""
    bad = []
    for tag, attrs, _ in _Tags(markup).tags:
        if tag == "img":
            bad += [name for name, _ in attrs if not re.fullmatch(r"[a-z][a-z0-9-]*", name)]
    return bad


class HomePageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {lang: build.render_static_page(lang, "index") for lang in build.LANGS}

    def assert_fonts_do_not_block(self, markup, where):
        tags = _Tags(markup).tags
        fonts = [(dict(a), ns) for t, a, ns in tags
                 if t == "link" and dict(a).get("href", "").startswith("https://fonts.googleapis.com/css")]
        blocking = [a for a, ns in fonts if a.get("rel") == "stylesheet" and not ns]
        self.assertEqual(blocking, [], f"{where}: font stylesheet blocks first paint")
        preload = [a for a, ns in fonts if a.get("rel") == "preload" and not ns]
        self.assertEqual(len(preload), 1, where)
        self.assertEqual(preload[0].get("as"), "style")
        self.assertIn("this.rel='stylesheet'", preload[0].get("onload", ""))
        self.assertIn("display=swap", preload[0]["href"])
        self.assertEqual([a["href"] for a, ns in fonts if ns], [preload[0]["href"]],
                         f"{where}: no <noscript> fallback")

    def test_google_fonts_never_block_first_paint(self):
        with mock.patch.dict(build.TRAVEL_ASSET, {lang: "/assets/travel.js" for lang in build.LANGS}):
            for lang, page in self.pages.items():
                self.assert_fonts_do_not_block(page, f"home {lang}")
                self.assert_fonts_do_not_block(build.render_app_page(lang), f"app {lang}")

    def test_analytics_tag_is_async(self):
        for lang, page in self.pages.items():
            tag = [dict(a) for t, a, _ in _Tags(page).tags
                   if t == "script" and "data-website-id" in dict(a)]
            self.assertEqual(len(tag), 1, lang)
            self.assertIn("async", tag[0], lang)
            self.assertNotIn("defer", tag[0], lang)

    def test_hero_image_is_prioritised(self):
        for lang, page in self.pages.items():
            hero = [dict(a) for t, a, _ in _Tags(page).tags
                    if t == "img" and "land-hero-img" in dict(a).get("class", "")]
            self.assertEqual(len(hero), 1, lang)
            self.assertEqual(hero[0].get("fetchpriority"), "high", lang)
            self.assertNotEqual(hero[0].get("loading"), "lazy", lang)

    def test_no_malformed_img_attributes(self):
        for lang, page in self.pages.items():
            self.assertEqual(bad_attributes(page), [], f"home {lang}")
            self.assertEqual(bad_attributes(build.render_attractions_hub(lang)), [],
                             f"attractions {lang}")

    def test_place_strip_images_carry_their_real_size(self):
        imgs = [dict(a) for t, a, _ in _Tags(build.home_places_strip("ka")).tags if t == "img"]
        self.assertEqual(len(imgs), 6)
        for img in imgs:
            self.assertGreater(int(img["width"]), 0)
            self.assertGreater(int(img["height"]), 0)

    def test_home_route_photos_are_card_sized(self):
        from PIL import Image
        photos = build.home_route_photos()
        self.assertEqual(len(photos), 4)
        with tempfile.TemporaryDirectory() as tmp:
            for rel in photos:
                dst = os.path.join(tmp, *rel.split("/")[3:])
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                shutil.copy2(ROOT / "static" / rel[len("/assets/"):], dst)
            before = {p for p in pathlib.Path(tmp).rglob("*") if p.is_file()}
            build.make_home_route_photos(tmp)
            made = {p for p in pathlib.Path(tmp).rglob("*") if p.is_file()} - before
            self.assertEqual(len(made), 4)
            self.assertLess(sum(p.stat().st_size for p in made), 1_000_000)
            served = {"/assets/photos/" + p.relative_to(tmp).as_posix() for p in made}
            for p in made:
                with Image.open(p) as im:
                    self.assertLessEqual(im.width, 1100)
                    self.assertGreaterEqual(im.width, 348 * 2)
        for lang, page in self.pages.items():
            section = page.split('class="tour-grid"', 1)[1].split("</section>", 1)[0]
            srcs = {dict(a)["src"] for t, a, _ in _Tags(section).tags if t == "img"}
            self.assertEqual(srcs, served, lang)


class ServiceWorkerBuildTests(unittest.TestCase):
    def _build(self, tmp, page):
        os.makedirs(tmp, exist_ok=True)
        pathlib.Path(tmp, "index.html").write_text(page, encoding="utf-8")
        build_id = build.write_service_worker(tmp)
        return build_id, pathlib.Path(tmp, "sw.js").read_text(encoding="utf-8")

    def test_cache_name_carries_a_build_id_that_follows_the_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            one, sw = self._build(os.path.join(tmp, "a"), "price 75")
            same, _ = self._build(os.path.join(tmp, "b"), "price 75")
            other, _ = self._build(os.path.join(tmp, "c"), "price 82")
        self.assertRegex(one, r"^[0-9a-f]{10}$")
        self.assertIn(one, sw)
        self.assertNotIn("drive-on-v3", sw)
        self.assertNotIn("__BUILD_ID__", sw)
        self.assertEqual(one, same, "the build must stay repeatable")
        self.assertNotEqual(one, other, "a new deploy must replace the cache")


class PublishedFilesTests(unittest.TestCase):
    def test_unstamped_service_worker_is_not_copied_to_assets(self):
        class Stop(Exception):
            pass

        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "dist")
            with mock.patch.object(build.sys, "argv", ["build.py", out]), \
                 mock.patch.object(build.shutil, "copytree", side_effect=Stop) as copy:
                with self.assertRaises(Stop):
                    build.main()
        self.assertEqual(copy.call_args.args[0], "static")
        skipped = copy.call_args.kwargs["ignore"]("static", os.listdir(ROOT / "static"))
        self.assertIn("sw.js", skipped)
        self.assertNotIn("weather.js", skipped)

    def test_place_reviews_never_publish_an_email_as_the_author(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node არ არის — ტესტები CI-ში გაივლის")
        source = (ROOT / "static" / "explorer.js").read_text(encoding="utf-8")
        found = re.findall(r"authorName:([^,}]+)[,}]", source)
        self.assertEqual(len(found), 1)
        script = ("const f=u=>(" + found[0] + ");console.log(JSON.stringify(["
                  "f({displayName:null,email:'nino@example.com'}),"
                  "f({displayName:'nino@example.com',email:'nino@example.com'}),"
                  "f({displayName:'Nino',email:'nino@example.com'})]))")
        result = subprocess.run([node, "-e", script], capture_output=True, text=True,
                                encoding="utf-8", timeout=60)
        self.assertEqual(result.stdout.strip(), '["","","Nino"]', result.stderr)

    def test_tomtom_key_is_not_published(self):
        key = str(build.MAPS.get("tomtom_api_key") or "")
        self.assertTrue(key, "the setting itself stays in the YAML")
        for lang in build.LANGS:
            self.assertNotIn(key, build.JC(build.workspace_planner_data(lang)), lang)
        for path in (ROOT / "static").glob("*.js"):
            self.assertNotIn(key, path.read_text(encoding="utf-8"), path.name)

    def test_en_stub_keeps_query_and_hash(self):
        with tempfile.TemporaryDirectory() as tmp:
            for rel in ("", "fleet"):
                os.makedirs(os.path.join(tmp, rel), exist_ok=True)
                pathlib.Path(tmp, rel, "index.html").write_text("x", encoding="utf-8")
            build._legacy_en_redirects(tmp)
            for rel, target in (("", '"/"'), ("fleet", '"/fleet/"')):
                stub = pathlib.Path(tmp, "en", rel, "index.html").read_text(encoding="utf-8")
                self.assertIn(f"location.replace({target}+location.search+location.hash)", stub)
                # With JavaScript on, the parameterless refresh must not race the script.
                refresh = [ns for t, a, ns in _Tags(stub).tags
                           if t == "meta" and dict(a).get("http-equiv") == "refresh"]
                self.assertEqual(refresh, [True])

    def test_pricing_and_planner_stubs_keep_query_and_hash(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node is not installed")
        cases = (
            # (target, search, hash, where the visitor lands)
            ("/fleet/", "?gclid=x&utm_source=ad", "#cars", "/fleet/?gclid=x&utm_source=ad#cars"),
            ("/fleet/", "", "", "/fleet/"),
            ("/ka/map/#planner", "?plan=a,b&days=2", "", "/ka/map/?plan=a,b&days=2#planner"),
            ("/ka/map/#planner", "?utm_source=ad", "#trip=abc", "/ka/map/?utm_source=ad#trip=abc"),
            ("/ka/map/#planner", "", "", "/ka/map/#planner"),
        )
        for target, search, hash_, expected in cases:
            with self.subTest(target=target, search=search, hash=hash_):
                stub = build.redirect_stub("ka", target, "https://rentup.ge/x/")
                refresh = [(dict(a)["content"], ns) for t, a, ns in _Tags(stub).tags
                           if t == "meta" and dict(a).get("http-equiv") == "refresh"]
                self.assertEqual(refresh, [(f"0;url={target}", True)])
                script = re.search(r"<script>(.*?)</script>", stub).group(1)
                run = (f"var location={{search:{json.dumps(search)},hash:{json.dumps(hash_)},"
                       f"replace:function(u){{console.log(u)}}}};{script}")
                result = subprocess.run([node, "-e", run], capture_output=True, text=True,
                                        encoding="utf-8", timeout=60)
                self.assertEqual(result.stdout.strip(), expected, result.stderr)

    def test_no_stub_in_the_build_drops_query_or_hash(self):
        source = (ROOT / "build.py").read_text(encoding="utf-8")
        redirects = [line.strip() for line in source.splitlines()
                     if "location.replace(" in line and "location.hash||'#explore'" not in line]
        self.assertTrue(redirects)
        for line in redirects:
            self.assertIn("+location.search", line)
            self.assertRegex(line, r"location\.hash|\{hash_js\}")

    def test_account_exports_are_ignored_by_git(self):
        lines = (ROOT / ".gitignore").read_text(encoding="utf-8").splitlines()
        self.assertIn("auth-users.txt", lines)
        self.assertIn("auth_raw.json", lines)


if __name__ == "__main__":
    unittest.main()
