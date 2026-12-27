# -*- coding: utf-8 -*-
"""OG-სურათების გენერაცია (1200×630) — ერთხელ გასაშვები სკრიპტი."""
import base64, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
# rentup.ge სიტყვანიშანი ბრენდის ფაილიდან; ფაილის სახელი ახალია, რომ ლინკის
# გადახედვის ქეშმა ძველი ბრენდის სურათი აღარ აჩვენოს.
WORDMARK = "data:image/png;base64," + base64.b64encode(
    open('static/brand/rentup-wordmark-white-600.png', 'rb').read()).decode()
RTL = {"fa", "he", "ar"}
LANGS = ['ka', 'en', 'ru', 'fa', 'he', 'ar']
# არაბულ დამწერლობაში letter-spacing ასოებს ერთმანეთს აშორებს — იქ ის 0-ია.
FONT = {"fa": '"Vazirmatn",', "he": '"Noto Sans Hebrew",', "ar": '"Noto Kufi Arabic",'}

TXT = {
 "ka": ("ავტომობილების გაქირავება საქართველოში",
        "ავტოპარკი · მარშრუტები · თბილისი · ქუთაისი · ბათუმი"),
 "en": ("Car Rental in Georgia",
        "Fleet · road-trip routes · Tbilisi · Kutaisi · Batumi"),
 "ru": ("Аренда автомобилей в Грузии",
        "Автопарк · цены · маршруты · Тбилиси · Кутаиси · Батуми"),
 "fa": ("اجاره خودرو در گرجستان", "ناوگان · قیمت‌ها · مسیرها · تفلیس · کوتایسی · باتومی"),
 "he": ("השכרת רכב בגאורגיה", "צי רכב · מחירים · מסלולים · טביליסי · קוטאיסי · בטומי"),
 "ar": ("تأجير السيارات في جورجيا", "الأسطول · الأسعار · المسارات · تبليسي · كوتايسي · باتومي"),
}

TPL = """<!DOCTYPE html><html lang="{lang}" dir="{dir}"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Georgian:wght@400;700&family=Noto+Sans:wght@400;700&family=Noto+Sans+Hebrew:wght@400;700&family=Noto+Kufi+Arabic:wght@400;700&family=Vazirmatn:wght@400;700&display=swap">
<style>
*{{margin:0;box-sizing:border-box}}
body{{width:1200px;height:630px;display:flex;flex-direction:column;justify-content:space-between;
padding:70px 78px;font-family:{font}"Noto Sans Georgian","Noto Sans",sans-serif;
background:#081b2e;color:#fff}}
.brand{{display:block;width:380px;height:auto}}
h1{{font-size:{fs}px;line-height:1.16;font-weight:700;letter-spacing:{ls};max-width:20ch;text-wrap:balance}}
p{{font-size:27px;color:#a9c8e2;font-weight:400}}
.bar{{height:8px;width:150px;background:#c8963e;border-radius:4px;margin-bottom:26px}}
</style></head><body>
<img class="brand" src="{mark}" alt="">
<div><div class="bar"></div><h1>{title}</h1></div>
<p>{sub}</p>
</body></html>"""

with sync_playwright() as p:
    b = p.chromium.launch()
    for l in LANGS:
        t, s = TXT[l]
        pg = b.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
        pg.set_content(TPL.format(
            lang=l, dir="rtl" if l in RTL else "ltr", mark=WORDMARK, title=t, sub=s,
            font=FONT.get(l, ""), ls="0" if l in RTL else "-1px",
            fs=62 if len(t) > 30 else 74), wait_until="networkidle")
        pg.evaluate("document.fonts.ready")
        missing = pg.evaluate("[...document.fonts].filter(f => f.status === 'error').length")
        if missing:
            raise SystemExit(f"{l}: web fonts did not load — do not publish this image")
        pg.wait_for_timeout(700)
        pg.screenshot(path=f"static/og-rentup-{l}.png")
        pg.close()
    b.close()
print("OG images written to static/")
