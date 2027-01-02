#!/usr/bin/env python3
"""Generate docs/marketing/: map-listing pack, UTM rules, review-request
templates and the owner's click-by-click steps.

Every fact comes from a content file (site.yml, branches.yml, listings.yml,
rental_policy.yml, pages/faq.yml), so rerunning this after any edit keeps the
listings identical to the website. Usage: python scripts/make_marketing_pack.py
"""
from __future__ import annotations

import glob
import re
import sys
from pathlib import Path
from urllib.parse import urlencode

import yaml

ROOT = Path(__file__).resolve().parents[1]
LANGS = ("ka", "en", "ru", "fa", "he", "ar")
SITE_URL = "https://rentup.ge"
SOURCES = {"gbp", "yandex-maps", "2gis", "apple-maps", "localrent", "discovercars"}
MEDIUMS = {"maps", "aggregator", "referral"}  # no paid channels: owner decision 2026-10-17
PLATFORMS = (("gbp", "Google Business Profile"), ("yandex-maps", "Yandex Business"),
             ("2gis", "2GIS"), ("apple-maps", "Apple Business Connect"))
FA_DIGITS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")


def _load(rel: str):
    return yaml.safe_load((ROOT / rel).read_text(encoding="utf-8")) or {}


def utm_url(path: str, source: str, medium: str, campaign: str = "") -> str:
    """Absolute rentup.ge URL tagged with the agreed UTM vocabulary only."""
    ok_source = source in SOURCES or re.fullmatch(r"partner-[a-z0-9-]+", source)
    if not ok_source:
        raise ValueError(f"utm_source not in the agreed vocabulary: {source!r}")
    if medium not in MEDIUMS:
        raise ValueError(f"utm_medium not in the agreed vocabulary: {medium!r}")
    q = {"utm_source": source, "utm_medium": medium}
    if campaign:
        q["utm_campaign"] = campaign
    return SITE_URL + path + "?" + urlencode(q)


def _published_places() -> int:
    n = 0
    for f in glob.glob(str(ROOT / "content/attractions/*.yml")):
        d = yaml.safe_load(Path(f).read_text(encoding="utf-8")) or {}
        if d.get("status") in (None, "published") and not d.get("draft"):
            n += 1
    return n


def descriptions(listings: dict, site: dict) -> dict:
    fleet, places = str(site["fleet_size"]), str(_published_places())
    out = {}
    for lang in LANGS:
        f, p = (fleet.translate(FA_DIGITS), places.translate(FA_DIGITS)) if lang == "fa" else (fleet, places)
        text = " ".join(listings["description"][lang].split()).replace("{fleet}", f).replace("{places}", p)
        if len(text) > 750:
            raise ValueError(f"{lang} description is {len(text)} characters (limit 750)")
        out[lang] = text
    return out


def service_lines(policy: dict) -> list[str]:
    d, ow = policy["delivery"], policy["one_way"]
    lines = ["Office pickup: free" if d.get("office_pickup_free") else None,
             "City delivery in Tbilisi: free" if "tbilisi" in (d.get("city_delivery_free_in") or []) else None]
    names = {"tbilisi-airport": "Tbilisi airport", "kutaisi-airport": "Kutaisi airport",
             "batumi-airport": "Batumi airport"}
    free = {k: f", free from {n} days" for k, n in (d.get("free_from_days") or {}).items()}
    for key, fee in (d.get("airport_fee_gel") or {}).items():
        if fee is not None:
            lines.append(f"{names.get(key, key)} delivery: {fee} GEL{free.get(key, '')}")
    for key, fee in (d.get("city_fee_gel") or {}).items():
        lines.append(f"{key.title()} city delivery: {fee} GEL{free.get(key, '')}")
    lines.append(f"Night delivery/return {d['night_from']}–{d['night_to']}: +{d['night_surcharge_gel']} GEL")
    if ow.get("available"):
        lines.append("Return outside Tbilisi: fixed fee, shown in the booking form or agreed with the office")
    lines.append("Rental with a driver: available")
    lines.append("Insurance: CDW included in the price")
    return [x for x in lines if x]


def category_prices() -> dict:
    """{category: lowest 1-6 day rate of its published cars} -- the figure
    build.py prints for `{price:<category>}` in page text."""
    low: dict = {}
    for f in sorted(glob.glob(str(ROOT / "content/cars/*.yml"))):
        d = yaml.safe_load(Path(f).read_text(encoding="utf-8")) or {}
        if d.get("status") in (None, "published") and not d.get("draft"):
            rate = int(float(str(d["price_1_6"]).replace(",", ".")))
            low[d["category"]] = min(rate, low.get(d["category"], rate))
    return low


def fill_prices(text: str) -> str:
    """The FAQ quotes prices as `{price:economy}` so they follow the car files;
    a listing must carry the number. Anything this cannot fill stops the run --
    a placeholder pasted into Google Maps is worse than no answer."""
    low = category_prices()

    def figure(match):
        if match.group(1) != "price" or match.group(2) not in low:
            raise ValueError(f"{match.group(0)}: cannot be filled for a map listing")
        return str(low[match.group(2)])
    return re.sub(r"\{(\w+):(\w+)\}", figure, text)


def faq_items(faq: dict, lang: str, n: int) -> list[tuple[str, str]]:
    items = []
    for block in faq[lang].get("blocks", []):
        if block.get("type") == "faq":
            items += [(i["q"], fill_prices(i["a"])) for i in block.get("items", [])]
    return items[:n]


def listings_pack(site, branches, listings, policy, faq) -> str:
    desc = descriptions(listings, site)
    out = ["# Map listings pack", "",
           "_Generated by `scripts/make_marketing_pack.py` — do not edit by hand; edit the source YAML and rerun._", ""]
    for b in branches or []:
        a = b["address"]["en"]
        for src, label in PLATFORMS:
            out += [f"## {label} — {a['street']}, {a['city']}", "",
                    "**Name:** RentUp", f"**Category:** {listings['category']}",
                    f"**Address:** {a['street']}, {a['city']}{(' ' + str(b['zip'])) if str(b.get('zip') or '').strip() else ''}, Georgia",
                    f"**Coordinates:** {b['lat']}, {b['lon']}",
                    f"**Hours:** every day {b['opens']}–{b['closes']}",
                    f"**Phone / WhatsApp:** {b['phone_e164']}",
                    f"**Website link:** {utm_url('/', src, 'maps', b['id'])}", "",
                    "**Services:**"] + [f"- {x}" for x in service_lines(policy)] + [""]
    out += ["## Descriptions (paste per language)", ""]
    for lang in LANGS:
        out += [f"### {lang} ({len(desc[lang])}/750)", "", desc[lang], ""]
    out += ["## Questions & answers (seed per language)", ""]
    for lang in LANGS:
        out += [f"### {lang}", ""]
        for q, a in faq_items(faq, lang, int(listings.get("faq_count", 10))):
            out += [f"**{q}**", "", " ".join(str(a).split()), ""]
    return "\n".join(out)


def utm_conventions() -> str:
    rows = [("gbp", "maps"), ("yandex-maps", "maps"), ("2gis", "maps"), ("apple-maps", "maps"),
            ("localrent", "aggregator"), ("discovercars", "aggregator"),
            ("partner-<slug>", "referral")]
    out = ["# UTM conventions", "",
           "Use only these values — the analytics reports group by them.", "",
           "| utm_source | utm_medium | Example |", "|---|---|---|"]
    for src, med in rows:
        ex_src = src.replace("<slug>", "hotel-example")
        out.append(f"| `{src}` | `{med}` | {utm_url('/', ex_src, med)} |")
    out += ["", "`utm_campaign` is free text (branch id, partner name).",
            "No paid-ads values: the programme runs on a zero budget (owner decision 2026-10-17).", ""]
    return "\n".join(out)


REVIEW_TEXT = {
    "ka": ("გმადლობთ, რომ RentUp აირჩიეთ! თუ მოგზაურობა მოგეწონათ, ერთი წუთით შეგვიფასეთ — ეს სხვა მოგზაურებს ეხმარება:", "{google}"),
    "en": ("Thank you for choosing RentUp! If you enjoyed the trip, a one-minute review helps other travellers find us:", "{google}"),
    "ru": ("Спасибо, что выбрали RentUp! Если поездка понравилась, оставьте, пожалуйста, короткий отзыв — он помогает другим путешественникам:", "{yandex} или {twogis}"),
    "fa": ("از اینکه RentUp را انتخاب کردید سپاسگزاریم! اگر سفر برایتان خوشایند بود، با یک نظر کوتاه به مسافران دیگر کمک کنید:", "{google}"),
    "he": ("תודה שבחרתם ב-RentUp! אם נהניתם מהטיול, ביקורת קצרה תעזור למטיילים אחרים למצוא אותנו:", "{google}"),
    "ar": ("شكرًا لاختيارك RentUp! إذا استمتعت برحلتك، فإن تقييمًا قصيرًا يساعد المسافرين الآخرين على إيجادنا:", "{google}"),
}


#: `maps?q=<lat>,<lon>` only drops a pin — nobody can leave a review there.
MAP_PIN = re.compile(r"[?&]q=-?\d")


def kept_link(text: str) -> str:
    """The Google review link already in the file; "" if there is none."""
    for url in re.findall(r"https?://(?:[\w-]+\.)*(?:google\.[a-z.]+|g\.page|goo\.gl|share\.google)/[^\s<>)]+", text):
        if not MAP_PIN.search(url):
            return url
    return ""


def review_templates(branches, existing: str = "") -> str:
    """`existing` — the current file: its review link stays until branches.yml has one."""
    maps = dict((branches or [{}])[0].get("maps") or {})
    google = maps.get("google") or ""
    if not google or MAP_PIN.search(google):
        maps["google"] = kept_link(existing) or google
    out = ["# Review request templates (WhatsApp, after the car is returned)", "",
           "Rules: ask once, never offer anything in return, never write a review for a customer.",
           "Links fill in automatically once `content/settings/branches.yml → maps` is set.", ""]
    for lang in LANGS:
        text, link = REVIEW_TEXT[lang]
        link = (link.replace("{google}", maps.get("google") or "{google}")
                    .replace("{yandex}", maps.get("yandex") or "{yandex}")
                    .replace("{twogis}", maps.get("twogis") or "{twogis}"))
        out += [f"## {lang}", "", text, link, ""]
    return "\n".join(out)


def owner_steps() -> str:
    return "\n".join([
        "# მფლობელის ნაბიჯები (თითო ~5 წუთი)", "",
        "**ყველაფერი უფასოა.** ბიუჯეტი 0 ₾ (გადაწყვეტილება 2026-10-17). ბარათს არსად შეიყვანთ. თუ რომელიმე "
        "სერვისი ბარათს, „Upgrade“-ს, „Premium“-ს ან „დაწინაურებას“ (Promote / Реклама / Продвижение) "
        "გთავაზობთ, გამოტოვეთ.", "",
        "ანგარიშებს და დადასტურებას თქვენ აკეთებთ; Claude ამზადებს ყველა ტექსტს.", "",
        "1. **Umami Cloud** — cloud.umami.is → რეგისტრაცია **Hobby (უფასო)** გეგმით → *Add website* → `rentup.ge` → "
        "დააკოპირეთ *Website ID* და გამომიგზავნეთ (ან ჩაწერეთ `content/settings/site.yml → analytics.website_id`). "
        "ფასიან გეგმაზე არ გადახვიდეთ.",
        "2. **Bing Webmaster Tools** (უფასო) — bing.com/webmasters → *Import from Google Search Console* → rentup.ge.",
        "3. **Yandex Webmaster** (უფასო) — webmaster.yandex.com → საიტის დამატება → *Meta tag* → გამომიგზავნეთ "
        "`content=` მნიშვნელობა (`site.yml → verification.yandex`).",
        "4. **Google Business Profile** (უფასო) — business.google.com → სახელი ზუსტად `RentUp` → ველები "
        "`LISTINGS_PACK.md`-დან → დადასტურება → გამომიგზავნეთ რუკის ბმული. Google Ads-ის შეთავაზებას გამოტოვეთ.",
        "5. **Yandex Business, 2GIS, Apple Business Connect** (საბაზისო ბარათი უფასოა) — იგივე, პაკეტის შესაბამისი "
        "ნაწილით. „Продвижение“ / „Реклама“ / ფასიანი პაკეტები არ აირჩიოთ.",
        "6. **Localrent**, შემდეგ **DiscoverCars** — წინასწარ გადასახადს არ ითხოვენ, მაგრამ თითო ჯავშანზე იღებენ "
        "საკომისიოს (commission) — ანუ იხდით მხოლოდ მაშინ, როცა კლიენტი მოიყვანეს. ხელმოწერამდე ხელშეკრულებაში "
        "გადაამოწმეთ: საკომისიოს %, აბონემენტი ან რეგისტრაციის საფასური (თუ ითხოვენ — შეჩერდით და მითხარით). "
        "შემდეგ ატვირთეთ `exports/fleet-<platform>.csv` (`python scripts/export_fleet.py localrent`). თუ მათ შაბლონს "
        "სხვა სვეტები აქვს, `scripts/export_fleet.py`-ში შეიცვლება `COLUMNS[platform]` (თითო სვეტი — ერთი ხაზი).",
        "7. ყოველი გამოქვეყნების შემდეგ: `python scripts/indexnow_submit.py` (უფასო).", ""])


def main(out_dir: str = "docs/marketing") -> list[Path]:
    site = _load("content/settings/site.yml")
    branches = _load("content/settings/branches.yml") if (ROOT / "content/settings/branches.yml").exists() else []
    listings = _load("content/settings/listings.yml")
    policy = _load("content/settings/rental_policy.yml")
    faq = _load("content/pages/faq.yml")
    out = Path(out_dir)
    if not out.is_absolute():
        out = ROOT / out
    out.mkdir(parents=True, exist_ok=True)
    reviews = out / "REVIEW_REQUEST_TEMPLATES.md"
    existing = reviews.read_text(encoding="utf-8") if reviews.exists() else ""
    files = {"LISTINGS_PACK.md": listings_pack(site, branches, listings, policy, faq),
             "UTM_CONVENTIONS.md": utm_conventions(),
             "REVIEW_REQUEST_TEMPLATES.md": review_templates(branches, existing),
             "OWNER_STEPS.md": owner_steps()}
    paths = []
    for name, text in files.items():
        p = out / name
        p.write_text(text, encoding="utf-8")
        paths.append(p)
    return paths


if __name__ == "__main__":
    for p in main(*(sys.argv[1:2])):
        print(p.relative_to(ROOT) if p.is_relative_to(ROOT) else p)
