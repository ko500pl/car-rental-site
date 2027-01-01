import re
import unittest
from decimal import Decimal
from pathlib import Path
from unittest import mock

import build
from sitegen.validation import is_public, validate


class CurrencyTests(unittest.TestCase):
    def test_requested_rounding_examples(self):
        # Whole dollars since 27 Dec 2026 (it was the nearest ten); the rate is
        # pinned because the National Bank publishes a new one every day.
        with mock.patch.object(build, "USD_RATE", Decimal("2.6")):
            self.assertEqual(build.gel_to_usd(75), 29)
            self.assertEqual(build.gel_to_usd(145), 56)
            self.assertEqual(build.gel_to_usd(330), 127)

    def test_rental_price_tiers(self):
        car = {"price_1_6": 100, "price_7_29": 90, "price_30": 80}
        self.assertEqual(build.rental_total(car, 1), 100)
        self.assertEqual(build.rental_total(car, 6), 600)
        self.assertEqual(build.rental_total(car, 7), 630)
        self.assertEqual(build.rental_total(car, 30), 2400)


class PublishingTests(unittest.TestCase):
    def test_status_visibility(self):
        self.assertTrue(is_public({}))  # legacy records stay published
        self.assertTrue(is_public({"status": "published"}))
        self.assertFalse(is_public({"status": "draft"}))
        self.assertFalse(is_public({"status": "archived"}))

    def test_broken_route_reference_is_blocked(self):
        localized = {lang: {} for lang in ("ka", "en", "ru", "fa", "he", "ar")}
        report = validate(
            {"usd_rate": 2.6, "usd_rounding": 10}, {}, {}, {},
            {"route": {**localized, "waypoints": ["missing"]}}, {}, {})
        self.assertTrue(any("waypoint" in error for error in report.errors))


class ProductFeatureTests(unittest.TestCase):
    def test_every_explorer_point_has_multilingual_search_names(self):
        points = build.explorer_points("ka")
        self.assertGreater(len(points), 200)
        self.assertTrue(all(len(point["names"]) == len(build.LANGS) for point in points))

    def test_cycling_filter_has_real_candidates(self):
        points = build.explorer_points("ka")
        cycling = [point for point in points if point.get("bike")]
        self.assertGreater(len(cycling), 10)
        self.assertTrue(all(point["rd"] <= 2 for point in cycling))

    def test_georgia_boundary_is_packaged(self):
        boundary = Path("static/georgia-boundary.geojson")
        self.assertTrue(boundary.exists())
        self.assertGreater(boundary.stat().st_size, 10000)

    def test_account_and_map_scripts_parse_as_source_assets(self):
        for name in ("auth.js", "explorer.js", "planner.js", "community.js", "booking.js", "admin-bookings.js"):
            text = Path("static", name).read_text(encoding="utf-8")
            self.assertNotIn("configuration not found</", text)
            self.assertGreater(len(text), 500)
        booking = Path("static", "booking.js").read_text(encoding="utf-8")
        self.assertIn("https://wa.me/", booking)
        self.assertIn("new FormData(root)", booking)
        self.assertNotIn('collection(f.db, "bookings")', booking)

    def test_planner_start_search_controls_shared_map_origin(self):
        source = Path("build.py").read_text(encoding="utf-8")
        planner = Path("static", "planner.js").read_text(encoding="utf-8")
        explorer = Path("static", "explorer.js").read_text(encoding="utf-8")
        self.assertIn('id="startsearch" type="search"', source)
        self.assertIn('id="startoptions"', source)
        self.assertIn('FH_TRAVEL_EXPLORER.setOrigin(D.starts[index])', planner)
        self.assertIn('FH_TRAVEL_EXPLORER.setOrigin(start)', planner)
        self.assertIn('externalOrigin = {', explorer)
        self.assertIn('if (externalOrigin) return externalOrigin', explorer)

    def test_map_uses_progressive_count_clusters(self):
        explorer = Path("static", "explorer.js").read_text(encoding="utf-8")
        theme = Path("theme.py").read_text(encoding="utf-8")
        self.assertIn("function pixelGroups", explorer)
        self.assertIn("map.on('zoomend'", explorer)
        self.assertIn("clusterIcon(group.length", explorer)
        self.assertIn("var label = group.length", explorer)
        self.assertIn(".mapcluster", theme)

    def test_booking_admin_and_security_contract(self):
        rules = Path("firestore.rules").read_text(encoding="utf-8")
        admin = Path("static", "admin-bookings.js").read_text(encoding="utf-8")
        self.assertIn("request.auth.token.admin == true", rules)
        self.assertIn("request.resource.data.status == 'pending'", rules)
        # Who is admin is decided by the rules (custom claim OR the uid list),
        # never by the page: the old client-side `getIdTokenResult` claim check
        # locked the real admin account (a uid-list admin) out of this page.
        self.assertNotIn("getIdTokenResult", admin)
        self.assertIn("request.auth.uid in adminUids()", rules)
        self.assertIn("D.updateDoc(D.doc(db, 'bookings'", admin)
        auth = Path("static", "auth.js").read_text(encoding="utf-8")
        self.assertIn('function renderMessages()', auth)
        self.assertIn('"conversations", card.dataset.conversation, "messages"', auth)
        community = Path("static", "community.js").read_text(encoding="utf-8")
        self.assertIn("data-join", community)
        self.assertIn("memberIds:(row.memberIds||[]).concat([u.uid])", community)

    def test_rules_allow_the_price_source_field(self):
        rules = Path("firestore.rules").read_text(encoding="utf-8")
        create = rules.split("match /bookings/{id}")[1].split("allow update")[0]
        allowed = create.split("hasOnly([", 1)[1].split("])", 1)[0]
        self.assertIn("'priceSource'", allowed,
                      "booking.js წერს priceSource-ს; hasOnly-ში არ არის — "
                      "ყველა ჯავშანი უარყოფილი იქნება")

    def test_rules_constrain_price_source_to_the_three_values_the_site_writes(self):
        # priceSource-ს გამქირავებელი კითხულობს, რომ გადაწყვიტოს, ენდოს თუ არა
        # ჯავშნის ფასს. ყველა სხვა სტრიქონი წესში ტიპითა და ზომით მოწმდება;
        # ეს მხოლოდ hasOnly-ში იყო, ანუ ხელნაკეთ კლიენტს 'live' + 1 ₾
        # ან მეგაბაიტიანი მნიშვნელობა გადაჰქონდა.
        rules = Path("firestore.rules").read_text(encoding="utf-8")
        booking = Path("static", "booking.js").read_text(encoding="utf-8")
        create = rules.split("match /bookings/{id}")[1].split("allow update")[0]
        self.assertIn("hasAny(['priceSource'])", create,
                      "priceSource-ის მნიშვნელობა წესში არ მოწმდება")
        clause = create.split("hasAny(['priceSource'])", 1)[1].split("&&", 1)[0]
        self.assertIn("request.resource.data.priceSource in [", clause)
        values = set(re.findall(r"'([^']*)'", clause))
        self.assertEqual(values, {"live", "built", "none"})
        for value in values:
            self.assertIn(f"'{value}'", booking,
                          f"წესი '{value}'-ს უშვებს, booking.js კი არასოდეს წერს")

    def test_pwa_has_real_service_worker(self):
        app = Path("static", "app.js").read_text(encoding="utf-8")
        worker = Path("static", "sw.js").read_text(encoding="utf-8")
        manifest = Path("static", "manifest.webmanifest").read_text(encoding="utf-8")
        self.assertIn('register("/sw.js")', app)
        self.assertIn('self.addEventListener("fetch"', worker)
        self.assertIn('"display": "standalone"', manifest)
        self.assertIn('app-icon-192.png', manifest)
        self.assertIn('app-icon-maskable-512.png', manifest)
        self.assertIn('FH_INSTALL_APP', app)
        for icon in ("app-icon-180.png", "app-icon-192.png", "app-icon-512.png",
                     "app-icon-maskable-512.png"):
            path = Path("static", icon)
            self.assertTrue(path.exists(), str(path))
            self.assertGreater(path.stat().st_size, 1000)

    def test_header_exposes_android_and_ios_app_actions(self):
        source = Path("build.py").read_text(encoding="utf-8")
        app = Path("static", "app.js").read_text(encoding="utf-8")
        apk = Path("static", "downloads", "rentup-android.apk")
        self.assertIn('class="app-download"', source)
        self.assertIn('rentup-android.apk', source)
        self.assertIn('data-ios-install', source)
        self.assertIn('FH_SHOW_IOS_INSTALL', app)
        self.assertTrue(apk.exists())
        # The WebView shell APK is intentionally tiny (~54 KB); it loads /app/ live.
        self.assertGreater(apk.stat().st_size, 20_000)

    def test_safe_vehicle_floor_has_no_downgrade_fallback(self):
        planner = Path("static", "planner.js").read_text(encoding="utf-8")
        self.assertIn("c.rank >= needRank", planner)
        self.assertNotIn('filter(function (c) { return c.seats >= party; })', planner)

    def test_all_language_og_assets_exist(self):
        for lang in build.LANGS:
            path = Path("static", "og-rentup-" + lang + ".png")
            self.assertTrue(path.exists(), str(path))
            self.assertGreater(path.stat().st_size, 1000)

    def test_sitemap_uses_source_dates(self):
        source = Path("build.py").read_text(encoding="utf-8")
        self.assertIn("source_lastmod", source)
        self.assertNotIn("<lastmod>{TODAY}</lastmod>", source)

    def test_reusable_inquiry_and_admin_fields(self):
        source = Path("build.py").read_text(encoding="utf-8")
        cms = Path("admin", "config.yml").read_text(encoding="utf-8")
        self.assertIn("data-inquiry", source)
        for field in ("franchise", "insurance", "mileage_limit", "minimum_rental_days", "available"):
            self.assertIn("name: " + field, cms)

    def test_car_gallery_supports_cms_object_items(self):
        source = Path("build.py").read_text(encoding="utf-8")
        self.assertIn('g.get("image") if isinstance(g, dict) else g', source)

    def test_contact_page_uses_site_settings_not_duplicated_blocks(self):
        source = Path("build.py").read_text(encoding="utf-8")
        self.assertIn('[] if page == "contact" else sections', source)
        self.assertIn('SITE["mobile_e164"]', source)


if __name__ == "__main__":
    unittest.main()


class AnalyticsTagTests(unittest.TestCase):
    def setUp(self):
        self._saved = dict(build.SITE.get("analytics") or {})

    def tearDown(self):
        build.SITE["analytics"] = self._saved

    def test_empty_id_emits_nothing(self):
        build.SITE["analytics"] = {"provider": "umami", "website_id": "", "script_url": "https://cloud.umami.is/script.js"}
        self.assertEqual(build.analytics_html(), "")

    def test_non_uuid_emits_nothing(self):
        build.SITE["analytics"] = {"provider": "umami", "website_id": "G-ABC123", "script_url": "https://cloud.umami.is/script.js"}
        self.assertEqual(build.analytics_html(), "")

    def test_uuid_emits_umami_tag(self):
        wid = "5b8c1d2e-1111-4a2b-9c3d-123456789abc"
        build.SITE["analytics"] = {"provider": "umami", "website_id": wid, "script_url": "https://cloud.umami.is/script.js"}
        out = build.analytics_html()
        self.assertIn('src="https://cloud.umami.is/script.js"', out)
        self.assertIn(f'data-website-id="{wid}"', out)
        self.assertNotIn("googletagmanager", out)


class BranchTests(unittest.TestCase):
    def test_branch_matches_site_nap(self):
        b = build.BRANCHES[0]
        self.assertEqual(b["phone_e164"], build.SITE["phone_e164"])
        self.assertEqual(b["address"], build.SITE["address"])
        self.assertEqual(float(b["lat"]), float(build.SITE["geo_lat"]))
        self.assertEqual(float(b["lon"]), float(build.SITE["geo_lon"]))

    def test_branch_node_shape(self):
        node = build.branch_node(build.BRANCHES[0], "en")
        self.assertTrue(node["@id"].endswith("#branch-tbilisi-kasteli"))
        self.assertTrue(node["parentOrganization"]["@id"].endswith("#organization"))
        self.assertIn("AutoRental", node["@type"])
        google = (build.BRANCHES[0].get("maps") or {}).get("google")
        if google:
            self.assertEqual(node["hasMap"], google)
        else:
            self.assertNotIn("hasMap", node)
        self.assertEqual(node["address"]["streetAddress"], "145 Kristepore Kasteli St.")

    def test_unknown_postal_code_is_omitted_not_empty(self):
        """The office moved on 2026-11-01 and the new postal code is not
        confirmed. An empty postalCode fails Google's rich-result validator;
        a missing one is simply absent, so '' must drop the key."""
        a = {"street": "x", "city": "y"}
        self.assertNotIn("postalCode", build.postal_address(a, ""))
        self.assertNotIn("postalCode", build.postal_address(a, None))
        self.assertEqual(build.postal_address(a, "0131")["postalCode"], "0131")

    def test_branch_node_uses_first_map_link(self):
        b = dict(build.BRANCHES[0], maps={"google": "", "yandex": "https://yandex.com/maps/org/1", "twogis": "", "apple": ""})
        self.assertEqual(build.branch_node(b, "ru")["hasMap"], "https://yandex.com/maps/org/1")

    def test_no_branches_is_harmless(self):
        saved = build.BRANCHES
        try:
            build.BRANCHES = []
            self.assertEqual(build.branches_html("en"), "")
            self.assertEqual(build.org_node("en")["address"]["streetAddress"], "145 Kristepore Kasteli St.")
        finally:
            build.BRANCHES = saved

    def test_branches_html_lists_map_links(self):
        saved = build.BRANCHES
        try:
            build.BRANCHES = [dict(saved[0], maps={"google": "https://maps.google.com/?cid=1", "yandex": "", "twogis": "", "apple": ""})]
            out = build.branches_html("he")
            self.assertIn('class="branches"', out)
            self.assertIn('href="https://maps.google.com/?cid=1"', out)
        finally:
            build.BRANCHES = saved


class LiveCatalogueWiringTests(unittest.TestCase):
    """The lessor's phone publishes `fleet/{slug}` documents; `static/catalogue.js`
    draws a card for every published car that has no YAML page. That script is
    only useful if the fleet page actually loads it and gives it somewhere to
    draw — wiring that commit 0ee5b5d dropped on 2026-08-31, which left every
    car published from the app invisible on the site while the JS unit tests
    kept passing. These tests pin the wiring itself."""

    def test_fleet_page_loads_live_catalogue_with_a_grid_per_category(self):
        html = build.render_static_page("en", "fleet")
        self.assertIn("window.FH_CAT=", html)
        self.assertRegex(html, r'<script defer src="/assets/catalogue(\.[0-9a-f]+)?\.js"></script>')
        grids = re.findall(r'data-live-catalogue="([^"]*)"', html)
        self.assertIn("*", grids, "catch-all grid for cars without a known category")
        for cat in {c["category"] for c in build.CARS.values()}:
            self.assertIn(cat, grids)

    def test_home_teaser_is_not_a_live_grid(self):
        html = build.render_static_page("en", "index")
        self.assertNotIn("data-live-catalogue", html)

    def test_catalogue_cfg_speaks_every_language(self):
        for lang in build.LANGS:
            cfg = build.catalogue_cfg(lang)
            self.assertGreater(cfg["usdRate"], 0)
            self.assertTrue(cfg["book"])
            self.assertTrue(cfg["v"].get("automatic"), lang)
            self.assertTrue(cfg["u"].get("day"), lang)

    def test_static_prices_are_marked_for_the_live_overlay(self):
        """catalogue.js rewrites every `data-price-of` node from the phone's
        fresh fleet document, so a YAML card and the booking form never show
        two different prices for one car."""
        slug = next(iter(build.CARS))
        fleet = build.render_static_page("en", "fleet")
        self.assertIn(f'data-price-of="{slug}" data-price-key="p1"', fleet)
        self.assertIn(f'data-price-of="{slug}" data-price-key="tiers"', fleet)
        home = build.render_static_page("en", "index")
        self.assertIn('data-price-key="p1"', home)
        self.assertIn("window.FH_CAT=", home)
        self.assertIn("catalogue", home)
        car = build.render_car("en", slug, build.CARS[slug])
        for key in ("p1", "p7", "p30", "dep"):
            self.assertIn(f'data-price-of="{slug}" data-price-key="{key}"', car)
        self.assertIn("window.FH_CAT=", car)


class FleetAdminTests(unittest.TestCase):
    """admin/fleet.html — the owner's live price panel. The page carries the
    public Firebase web config, the YAML fleet (so cars with a page and cars
    without one sit in one table) and the code→word tables the selects need."""

    def test_fleet_admin_page_carries_the_yaml_fleet_and_code_tables(self):
        html = build.render_fleet_admin()
        self.assertIn('name="robots" content="noindex,nofollow"', html)
        self.assertIn("window.FH_FLEET_ADMIN=", html)
        self.assertRegex(html, r'src="/assets/admin-fleet(\.[0-9a-f]+)?\.js"')
        cfg = build.fleet_admin_cfg()
        self.assertEqual({c["slug"] for c in cfg["cars"]}, set(build.CARS))
        self.assertEqual(set(cfg["cats"]), {"economy", "suv", "business", "offroad", "minivan", "van"})
        for group in ("gear", "fuel", "drive"):
            self.assertTrue(cfg["specs"][group])
        self.assertIn("automatic", cfg["specs"]["gear"])
        self.assertIn("electric", cfg["specs"]["fuel"])
        tucson = next(c for c in cfg["cars"] if c["slug"] == "hyundai-tucson")
        # What content/cars/hyundai-tucson.yml says: the owner's real rate
        # (100 ₾ a day, as the phone publishes it) and no deposit amount.
        self.assertEqual((tucson["p1"], tucson["dep"], tucson["cat"]), (100, 0, "suv"))
        self.assertEqual(set(cfg["firebase"]), {"apiKey", "authDomain", "projectId", "storageBucket", "messagingSenderId", "appId"})


class BookingAdminPageTests(unittest.TestCase):
    """admin/bookings.html must load the shared sign-in before the page script
    and must not inherit the public (light) stylesheet — on the dark admin
    background that drew headings dark-on-dark (audit 2026-12-26)."""

    def test_bookings_page_shell(self):
        html = build.render_booking_admin()
        self.assertIn('name="robots" content="noindex,nofollow"', html)
        self.assertIn('id="booking-admin"', html)
        self.assertIn("window.FH_ADMIN_CFG=", html)
        common = html.index("admin-common")
        page = html.index("admin-bookings")
        self.assertLess(common, page, "admin-common.js must load before admin-bookings.js")
        self.assertNotIn('rel="stylesheet"', html, "no public stylesheet on the admin page")
        self.assertIn("font-size:16px", html, "16px inputs: iOS zooms smaller ones")

    def test_admin_scripts_are_real_files(self):
        for name in ("admin-common.js", "admin-bookings.js", "admin-fleet.js"):
            self.assertTrue(Path("static", name).is_file(), name)
        source = Path("static", "admin-bookings.js").read_text(encoding="utf-8")
        self.assertNotIn("claims.admin", source,
                         "the rules decide who is admin; a client-side claim check locked the real admin out")
        self.assertIn("onSnapshot", source)
        self.assertIn("orderBy('created', 'desc')", source)


class WithdrawnPageTests(unittest.TestCase):
    """2027-01-01: fifteen demonstration cars were removed and the owner's real
    fleet is published live from the phone. Pages that named those cars, or
    that need more cars than have a file, are not built -- and their addresses
    forward instead of answering 404 (GitHub Pages cannot send a 301)."""

    def test_only_real_cars_have_a_file(self):
        self.assertEqual(set(build.CARS), {"toyota-corolla", "hyundai-tucson"})
        self.assertFalse(set(build.RETIRED_CAR_SLUGS) & set(build.CARS_ALL))

    def test_a_category_page_needs_two_cars_that_exist(self):
        gone = {"data": {"car_slugs": ["toyota-prius", "hyundai-elantra", "toyota-corolla"]}}
        self.assertFalse(build.rental_quality_ok("category", gone))
        self.assertTrue(build.rental_quality_ok("category", {"data": {"car_slugs": list(build.CARS)}}))
        for key, cat in build._seo_cats().items():
            with self.subTest(category=key):
                self.assertEqual([s for s in cat["data"]["car_slugs"] if s not in build.CARS], [])
                self.assertNotIn("price_from_gel", cat["data"], "the price is read from the car files")

    def test_a_price_table_row_counts_only_while_its_car_has_those_rates(self):
        tucson = build.CARS["hyundai-tucson"]
        row = {"car_slug": "hyundai-tucson", **{k: int(tucson[k]) for k in ("price_1_6", "price_7_29", "price_30")}}
        self.assertEqual(build.current_price_rows([row]), [row])
        self.assertEqual(build.current_price_rows([{**row, "price_30": int(tucson["price_30"]) - 2}]), [])
        self.assertEqual(build.current_price_rows([{**row, "car_slug": "toyota-prius"}]), [])
        monthly = build.SEO_CAR_RENTAL["durations"]["monthly"]
        self.assertEqual(build.current_price_rows(monthly["data"]["price_table"]), monthly["data"]["price_table"])
        self.assertFalse(build.rental_quality_ok("duration", monthly))

    def test_every_withdrawn_address_forwards(self):
        for lang in build.LANGS:
            root = build.lang_root(lang)
            moved = dict(build.withdrawn_redirects(lang))
            with self.subTest(lang=lang):
                for slug in build.RETIRED_CAR_SLUGS:
                    self.assertEqual(moved[f"{root}fleet/{slug}/"], f"{root}fleet/")
                for cat in build.SEO_CATEGORY_ORDER:
                    if build.render_rental_category(lang, cat) is None:
                        self.assertEqual(moved[build.rental_cat_url(lang, cat, False)], f"{root}fleet/")
                        self.assertEqual(build.rental_cat_href(lang, cat), f"{root}fleet/")
                self.assertIsNone(build.render_rental_duration(lang, "monthly"))
                self.assertEqual(moved[f"{root}car-rental/monthly/"], f"{root}car-rental/")
                # nothing that is still a page is forwarded away
                for slug in build.CARS:
                    self.assertNotIn(build.car_url(lang, slug, False), moved)
                for key in ("one-way", "with-driver", "airport-pickup"):
                    self.assertNotIn(f"{root}car-rental/{key}/", moved)
        stub = build.redirect_stub("ka", "/ka/fleet/", build.SITE_URL + "/ka/fleet/")
        self.assertIn('content="noindex"', stub)
        self.assertIn('<link rel="canonical" href="https://rentup.ge/ka/fleet/">', stub)

    def test_the_hub_lists_no_category_page_that_is_not_built(self):
        for lang in build.LANGS:
            html = build.render_car_rental_hub(lang)
            with self.subTest(lang=lang):
                for cat in build.SEO_CATEGORY_ORDER:
                    if not build.rental_cat_built(cat, lang):
                        self.assertNotIn(build.rental_cat_url(lang, cat, False), html)
                        self.assertNotIn(build.rental_cat_url(lang, cat), html)      # JSON-LD ItemList

    def test_the_sitemap_has_no_withdrawn_address(self):
        urls = [loc(l) for entries in build.sitemap_children().values() for loc, *_ in entries for l in build.LANGS]
        moved = {build.SITE_URL + path for lang in build.LANGS for path, _ in build.withdrawn_redirects(lang)}
        self.assertEqual(sorted(moved & set(urls)), [])
        self.assertEqual(len([u for u in urls if "/fleet/" in u and u.rstrip("/").count("/") > 3
                              and not u.endswith("/fleet/")]), len(build.CARS) * len(build.LANGS))

    def test_fleet_json_ld_offers_are_the_car_files(self):
        offers = build.offer_catalog("en")["itemListElement"]
        self.assertEqual([(o["itemOffered"]["serviceType"], o["priceSpecification"]["price"]) for o in offers],
                         [("Economy class", build.CARS["toyota-corolla"]["price_1_6"]),
                          ("Crossover / SUV", build.CARS["hyundai-tucson"]["price_1_6"])])
        self.assertFalse([o for o in offers if "availability" in o], "the files carry no stock")
