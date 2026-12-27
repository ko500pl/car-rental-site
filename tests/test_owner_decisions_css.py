"""მფლობელის გადაცემული გადაწყვეტილებები (T3): ტელეფონის განლაგების ნაშთი.

დამგეგმავის მართვის ელემენტები ≥44px, „არჩეული N" ნიშანი მანქანის დაჯავშნის
ღილაკს აღარ ფარავს, ლოგოს ბმული ≥44px და შესული მომხმარებლის ავატარი ცენტრშია.
ტესტები აწყობილ CSS-ს კითხულობს; ზომები ბრაუზერში ცალკეა შემოწმებული.
"""

from __future__ import annotations

import re
import unittest

import build

MARK = "გაშვებამდელი გასწორებები (2026-12-27)"


def phone_block(css: str) -> str:
    """გაშვებამდელი `@media(max-width:760px)` ბლოკის შიგთავსი."""
    body = css[css.index("@media(max-width:760px){", css.index(MARK)):]
    depth = 0
    for i, ch in enumerate(body):
        depth += {"{": 1, "}": -1}.get(ch, 0)
        if ch == "}" and not depth:
            return body[body.index("{") + 1:i]
    raise AssertionError("ბლოკი არ იხურება")


def rules(block: str) -> dict[str, str]:
    """სელექტორი → ამ სელექტორის ყველა დეკლარაცია ბლოკში."""
    out: dict[str, str] = {}
    for sel, decls in re.findall(r"([^{}]+)\{([^{}]*)\}", re.sub(r"/\*.*?\*/", "", block, flags=re.S)):
        for one in sel.split(","):
            one = one.strip()
            out[one] = out.get(one, "") + decls.strip() + ";"
    return out


class PhoneLayout(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rules = rules(phone_block(build.build_css(build.DESIGN)))

    def assertDecl(self, selector, *decls):
        self.assertIn(selector, self.rules)
        have = [d.strip() for d in self.rules[selector].split(";")]
        for decl in decls:
            self.assertIn(decl, have, selector)

    def test_planner_fields_are_44px(self):
        for sel in (".dow .dow-f input", ".dow .dow-f select", ".dow .dow-fbtn",
                    ".dow .dow-filters input[type=search]", ".dow .dow-selrow select",
                    ".dow .dow-ret select", ".dow .dow-ret input", ".dow .dow-tf select",
                    ".dow .dow-drawerhead input", ".dow .dow-car-sel"):
            self.assertDecl(sel, "height:44px")

    def test_planner_fields_do_not_zoom_ios(self):
        for sel in (".dow .dow-tf select", ".dow .dow-drawerhead input", ".dow .dow-car-sel"):
            self.assertDecl(sel, "font-size:16px")

    def test_planner_buttons_are_44px(self):
        for sel in (".dow .dow-btn.sm", ".dow .dow-bydaybtn", ".dow .dow-tabs button",
                    ".dow .dow-chip", ".dow .dow-mapbtns button", ".dow .dow-undo",
                    ".dow .dow-ditem-b .a", ".dow .dow-ditem-b .v"):
            self.assertDecl(sel, "height:44px")
        for sel in (".dow .dow-chip", ".dow .dow-undo"):
            self.assertDecl(sel, "min-width:44px")
        self.assertDecl(".dow .dow-tour-in button", "min-height:44px", "height:auto")
        self.assertDecl(".dow .dow-ditem-link", "min-height:44px")
        self.assertDecl(".dow .dow-grab", "min-height:44px")

    def test_planner_square_buttons_are_44px(self):
        for sel in (".dow .dow-info", ".dow .dow-tourchip button", ".dow .dow-dayrow button",
                    ".dow .dow-stop button", ".dow .dow-dhead button", ".dow .dow-dh-r button",
                    ".dow .dow-place>input[type=checkbox]"):
            self.assertDecl(sel, "width:44px", "height:44px")
        self.assertDecl(".dow .dow-mapcol .leaflet-bar a", "width:44px", "height:44px",
                        "line-height:44px")

    def test_steppers_are_44px(self):
        self.assertDecl(".dow .dow-step", "height:46px", "grid-template-columns:44px minmax(0,1fr) 44px")
        self.assertDecl(".dow .dow-budstep", "height:46px", "grid-template-columns:44px 60px 44px")

    def test_rows_wrap_instead_of_overflowing(self):
        for sel in (".dow .dow-bud", ".dow .dow-tripbtns", ".dow .dow-ret"):
            self.assertDecl(sel, "flex-wrap:wrap", "max-width:100%")
        self.assertDecl(".dow .dow-ret select", "min-width:0", "max-width:100%")
        self.assertDecl(".dow .dow-detail", "width:min(308px,calc(100% - 20px))")

    def test_steppers_get_a_full_row_on_narrow_phones(self):
        self.assertRegex(build.build_css(build.DESIGN),
                         r"@media\(max-width:400px\)\{[^@]*\.dow \.dow-f:has\(>\.dow-step\),"
                         r"\s*\.dow \.dow-f:has\(>#dowtransport\)\{grid-column:1/-1\}")

    def test_selected_pill_leaves_the_car_card(self):
        self.assertDecl(".dow .dow-selpill", "top:66px", "bottom:auto")

    def test_bigger_controls_do_not_bury_each_other(self):
        self.assertDecl(".dow .dow-mapcol .leaflet-top.leaflet-left", "top:60px")
        self.assertDecl(".dow .dow-status", "top:106px", "left:66px", "right:8px", "transform:none")
        self.assertDecl(".dow .dow-detail", "z-index:1001")
        self.assertDecl(".dow .dow-places", "max-height:80vh")

    def test_map_layers_stay_under_the_tours_drawer(self):
        # დეტალების ბარათი (1001) და Leaflet-ის მართვა drawer-ს (900) ფარავდა.
        self.assertDecl(".dow .dow-mapcol", "isolation:isolate")

    def test_header_logo_is_44px(self):
        self.assertDecl(".head-top .logo", "min-height:44px")

    def test_signed_in_avatar_is_centred(self):
        self.assertDecl(".head-top .authlink .ava", "margin-inline-start:0")


if __name__ == "__main__":
    unittest.main()
