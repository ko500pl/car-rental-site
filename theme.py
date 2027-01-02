# -*- coding: utf-8 -*-
"""CSS გენერაცია content/settings/design.yml-ის მიხედვით."""


def css(d):
    hero_bg = {
        "gradient": ("linear-gradient(165deg,{b} 0%,{i} 62%,#08283f 100%)"
                     .format(b=d["color_brand"], i=d["color_brand_ink"])),
        "solid": d["color_brand_ink"],
        "image": ("linear-gradient(rgba(8,40,63,{o}),rgba(8,40,63,{o})),url('{u}') center/cover"
                  .format(o=d.get("hero_overlay", "0.62"), u=d.get("hero_image") or "")),
    }.get(d.get("hero_style", "gradient"), "")

    dark = str(d.get("theme", "dark")).lower() == "dark"
    mixb = "#000000" if dark else "#ffffff"
    ink3 = ("color-mix(in srgb,{i2} 78%,{m})".format(i2=d['color_ink_2'], m=mixb))
    grad = ("linear-gradient(100deg,{a} 0%,{b} 100%)"
            .format(a=d['color_brand'], b=d.get('color_accent_2', d['color_brand_2'])))

    return f""":root{{
  --ink:{d['color_ink']};
  --ink-2:{d['color_ink_2']};
  --ink-3:{ink3};
  --line:{d['color_line']};
  --line-2:color-mix(in srgb,{d['color_line']} 62%,{mixb});
  --bg:{d['color_bg']};
  --bg-2:{d['color_bg_2']};
  --bg-3:{d.get('color_bg_3', d['color_bg_2'])};
  --surface:{d['color_bg_2']};
  --surface-2:{d.get('color_bg_3', d['color_bg_2'])};
  --mixb:{mixb};
  --brand:{d['color_brand']};
  --brand-2:{d['color_brand_2']};
  --brand-ink:{d['color_brand_ink']};
  --accent:{d['color_accent']};
  --accent-2:{d.get('color_accent_2', d['color_brand_2'])};
  --accent-ink:{d.get('color_accent_ink', d['color_accent'])};
  --grad:{grad};
  --on-brand:{d.get('color_on_brand', '#ffffff')};
  --ok:{d['color_ok']};
  --radius:{d['radius']}px;
  --maxw:{d['max_width']}px;
  --font:{d['font_family']};
  --font-display:{d.get('font_display', d['font_family'])};
  --mono:{d.get('font_mono', 'ui-monospace,Consolas,monospace')};
}}

*,*::before,*::after{{box-sizing:border-box}}
html{{-webkit-text-size-adjust:100%}}
body{{margin:0;font-family:var(--font);color:var(--ink);background:var(--bg);
  font-size:{d['base_font_size']}px;line-height:1.62;font-weight:400;
  text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}}
img{{max-width:100%;height:auto;display:block}}
a{{color:var(--brand-2);text-decoration:none}}
a:hover{{text-decoration:underline}}
a:focus-visible{{outline:3px solid var(--accent);outline-offset:2px;border-radius:3px}}

.wrap{{max-width:var(--maxw);margin:0 auto;padding:0 20px}}
.skip{{position:absolute;inset-inline-start:-9999px}}
.skip:focus{{inset-inline-start:12px;top:12px;z-index:99;background:var(--surface);padding:10px 16px;border:2px solid var(--brand);border-radius:6px}}

/* Header */
.site-head{{border-bottom:1px solid var(--line);background:var(--surface);position:sticky;top:0;z-index:20}}
.head-in{{display:flex;align-items:center;gap:16px;flex-wrap:nowrap;padding:14px 20px;max-width:var(--maxw);margin:0 auto}}
.logo{{font-family:var(--font-display);display:flex;align-items:flex-start;gap:8px;font-weight:700;font-size:20px;color:var(--brand-ink);letter-spacing:-.2px}}
.logo:hover{{text-decoration:none}}
.logo img{{width:96px;height:auto;max-width:96px;object-fit:contain;object-position:top left;flex:none}}
.logo-name{{display:grid;gap:2px;line-height:1.05}}
.logo .dot{{width:9px;height:9px;border-radius:50%;background:var(--accent)}}
.logo small{{font-weight:500;font-size:12px;color:var(--ink-3);letter-spacing:.06em;text-transform:uppercase}}
nav.main{{margin-inline-start:auto}}
nav.main ul{{display:flex;flex-wrap:wrap;gap:2px;list-style:none;margin:0;padding:0}}
nav.main a{{display:block;padding:7px 10px;border-radius:7px;color:var(--ink-2);font-size:15px;font-weight:500}}
nav.main a:hover{{background:var(--bg-3);color:var(--brand-ink);text-decoration:none}}
nav.main a[aria-current="page"]{{background:var(--brand);color:var(--on-brand)}}
.nav-more{{position:relative}}
.nav-more details{{position:relative}}
.nav-more summary{{list-style:none;cursor:pointer;padding:7px 12px;border-radius:9px;color:var(--ink-2);font-weight:800;letter-spacing:.12em}}
.nav-more summary::-webkit-details-marker{{display:none}}
.nav-more summary:hover,.nav-more details[open] summary{{background:var(--bg-3);color:var(--brand-ink)}}
.nav-more details>ul{{position:absolute;inset-inline-end:0;top:calc(100% + 8px);min-width:190px;padding:8px!important;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 45px rgba(0,0,0,.25);display:block!important;z-index:50}}
.nav-more details>ul li{{display:block}}
.nav-more details>ul a{{white-space:nowrap}}
.langs{{display:flex;gap:4px;align-items:center;border-inline-start:1px solid var(--line);padding-inline-start:12px}}
.langs a{{font-size:13px;font-weight:600;color:var(--ink-3);padding:5px 8px;border-radius:6px}}
.langs a:hover{{background:var(--bg-3);text-decoration:none}}
.langs a.on{{background:var(--bg-3);color:var(--brand-ink)}}
.head-tel{{font-size:15px;font-weight:600;color:var(--brand-ink);white-space:nowrap}}

/* Hero */
.hero{{background:{hero_bg};color:#fff;padding:64px 0 58px}}
.hero h1{{font-family:var(--font-display);margin:0 0 16px;font-size:clamp(29px,4.4vw,46px);line-height:1.22;letter-spacing:-.4px;font-weight:700;max-width:20ch}}
.hero .lead{{font-size:clamp(17px,2vw,20px);line-height:1.66;color:#d3e2f0;max-width:66ch;margin:0 0 26px}}
.hero .kicker{{display:inline-block;font-size:12.5px;letter-spacing:.13em;text-transform:uppercase;color:#8fc0e8;font-weight:600;margin-bottom:14px}}
.hero-facts{{display:grid;grid-template-columns:repeat(auto-fit,minmax(158px,1fr));gap:14px;margin-top:34px;padding-top:28px;border-top:1px solid rgba(255,255,255,.18)}}
.hero-facts b{{font-family:var(--font-display);display:block;font-size:26px;font-weight:700;color:#fff;line-height:1.25;font-variant-numeric:tabular-nums}}
.hero-facts span{{font-size:14px;color:#a9c8e2}}

/* Sections */
.sec{{padding:48px 0;border-bottom:1px solid var(--line-2)}}
.sec:last-of-type{{border-bottom:0}}
.sec.alt{{background:var(--bg-2)}}
h1{{font-family:var(--font-display);font-size:clamp(27px,3.6vw,40px);line-height:1.24;letter-spacing:-.3px;margin:0 0 18px;font-weight:700}}
h2{{font-family:var(--font-display);font-size:clamp(21px,2.5vw,28px);line-height:1.32;letter-spacing:-.2px;margin:38px 0 14px;font-weight:700;color:var(--brand-ink)}}
h2:first-child{{margin-top:0}}
h3{{font-family:var(--font-display);font-size:18px;line-height:1.42;margin:26px 0 8px;font-weight:700;color:var(--ink)}}
p{{margin:0 0 15px;max-width:74ch}}
ul,ol{{margin:0 0 16px;padding-inline-start:22px;max-width:74ch}}
li{{margin:0 0 7px}}
strong{{font-weight:700;color:var(--ink)}}
.page-head{{padding:40px 0 8px}}
.page-head .lead{{font-size:19px;color:var(--ink-2);max-width:70ch}}

.crumbs{{font-size:14px;color:var(--ink-3);padding:14px 0 0}}
.crumbs ol{{list-style:none;display:flex;flex-wrap:wrap;gap:7px;margin:0;padding:0}}
.crumbs li+li::before{{content:"›";margin-inline-end:7px;color:var(--line)}}

/* Tables */
/* Edge shadow while there is more table to swipe to: the two "local" covers move
   with the table and hide the shadow once that edge is reached. */
.tbl-wrap{{overflow-x:auto;margin:0 0 22px;border:1px solid var(--line);border-radius:var(--radius);
  background:linear-gradient(90deg,var(--surface) 40%,transparent) 0 0/44px 100% no-repeat local,
  linear-gradient(270deg,var(--surface) 40%,transparent) 100% 0/44px 100% no-repeat local,
  linear-gradient(90deg,rgba(13,43,69,.24),transparent) 0 0/18px 100% no-repeat scroll,
  linear-gradient(270deg,rgba(13,43,69,.24),transparent) 100% 0/18px 100% no-repeat scroll,var(--surface)}}
.tbl-wrap table{{background:transparent}}
.branches bdi{{white-space:nowrap}}
/* სერიფი სათაურებისა და ფასებისთვისაა. კონტროლი, ფორმა და ცხრილის უჯრა
   სხეულის შრიფტზე რჩება — 12–14px-ზე სერიფის მოდულაცია ხმაურად იქცევა და
   ღილაკი, რომელიც სარედაქციო ტექსტივით იკითხება, ღილაკად აღარ იკითხება.
   ცალკე წესია და არა იმედი: h3 ბარათის შიგნით ან `.facts` ფორმაში ადვილად
   აღმოჩნდება.

   ცხრილის გადაფურცვლის ნიშანი (ზემოთ, `.tbl-wrap`): ჩრდილი სკროლერის ფონია,
   ამიტომ `.tbl-wrap table` გამჭვირვალეა. ჩრდილი სხეულის მხოლოდ კენტ რიგებზე ჩანს —
   ლუწ რიგებს (`tbody tr:nth-child(even)`), წარწერას (`caption`) და სათაურის რიგს
   (`thead th`) საკუთარი მკვრივი ფონი აქვს და ფარავს. */
button,input,select,textarea,.btn,.chip,.tag,label,th,td,
.head-tabs,.nav-more summary,.breadcrumbs{{font-family:var(--font)}}
table{{border-collapse:collapse;width:100%;font-size:15.5px;background:var(--surface)}}
caption{{text-align:start;font-size:14px;color:var(--ink-3);padding:12px 14px;border-bottom:1px solid var(--line);background:var(--bg-2);font-weight:500}}
th,td{{padding:11px 14px;text-align:start;border-bottom:1px solid var(--line-2);vertical-align:top}}
thead th{{background:var(--bg-3);color:var(--brand-ink);font-weight:700;font-size:14px;white-space:nowrap}}
tbody tr:last-child td{{border-bottom:0}}
tbody tr:nth-child(even){{background:color-mix(in srgb,var(--bg-2) 45%,var(--mixb))}}
td:first-child{{font-weight:600;color:var(--ink)}}

/* Cards */
.cards{{display:grid;grid-template-columns:repeat(auto-fit,minmax(268px,1fr));gap:18px;margin:6px 0 24px}}
.card{{border:1px solid var(--line);border-radius:var(--radius);padding:20px 22px;background:var(--surface)}}
.card h3{{margin:0 0 8px;font-size:17.5px;color:var(--brand-ink)}}
.card p{{font-size:15.5px;color:var(--ink-2);margin:0 0 12px}}
.card ul{{font-size:15px;margin:0;padding-inline-start:19px;color:var(--ink-2)}}
.card .tag{{display:inline-block;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--brand-2);background:var(--bg-3);padding:3px 9px;border-radius:20px;margin-bottom:10px}}
.card .price{{font-family:var(--font-display);font-size:19px;font-weight:700;color:var(--accent-ink);margin-top:12px;display:block;font-variant-numeric:tabular-nums}}

/* Car cards */
.cars{{display:grid;grid-template-columns:repeat(auto-fit,minmax(288px,1fr));gap:20px;margin:8px 0 26px}}
.car{{border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;background:var(--surface);display:flex;flex-direction:column}}
/* `hidden` ატრიბუტი ყოველთვის იმარჯვებს: ზემოთა display:flex მას ფარავდა და
   პანელიდან დამალული მანქანა საიტზე ღილაკიანად რჩებოდა. */
[hidden]{{display:none!important}}
/* დამალული მანქანის საკუთარი გვერდი (catalogue.js closeCarPage) */
.car-gone{{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 18px;margin:0 0 20px;padding:10px 18px;border:1px solid var(--line);border-inline-start:4px solid var(--accent);border-radius:var(--radius);background:var(--surface);color:var(--ink);font-weight:600}}
.car-gone a{{display:inline-flex;align-items:center;min-height:44px}}
.car .ph{{aspect-ratio:16/10;background:var(--bg-3);display:flex;align-items:center;justify-content:center;color:var(--ink-3);font-size:13px}}
.car .ph img{{width:100%;height:100%;object-fit:cover}}
.car .car-plate{{margin:0;border:0;border-radius:0;border-bottom:1px solid var(--line)}}
.cardetail .car-plate{{margin:0;aspect-ratio:16/10}}
.car .in{{padding:18px 20px 20px;display:flex;flex-direction:column;flex:1}}
.car h3{{margin:0 0 4px;font-size:18px;color:var(--brand-ink)}}
.car h3 a{{color:inherit}}
.car .sub{{font-size:14px;color:var(--ink-3);margin:0 0 12px}}
.car ul{{font-size:14.5px;margin:0 0 14px;padding-inline-start:18px;color:var(--ink-2)}}
.car .foot{{margin-top:auto;display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding-top:12px;border-top:1px solid var(--line-2)}}
.car .p{{font-family:var(--font-display);font-size:21px;font-weight:700;color:var(--accent-ink);font-variant-numeric:tabular-nums;line-height:1.2}}
.car .p small{{font-size:13px;font-weight:500;color:var(--ink-3)}}
.car .more{{font-size:14.5px;font-weight:600}}

/* Car detail */
.cardetail{{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:32px;align-items:start}}
.cardetail .gal img{{border-radius:var(--radius);border:1px solid var(--line);margin-bottom:12px}}
.cardetail .ph{{aspect-ratio:16/10;background:var(--bg-3);border:1px solid var(--line);border-radius:var(--radius);display:flex;align-items:center;justify-content:center;color:var(--ink-3);font-size:14px}}
.spec{{width:100%;font-size:15.5px}}
.spec th{{width:48%;font-weight:500;color:var(--ink-3);background:none}}
.pricebox{{border:1px solid var(--line);border-radius:var(--radius);padding:18px 20px;background:var(--bg-2);margin:0 0 18px}}
.pricebox .big{{font-family:var(--font-display);font-size:30px;font-weight:700;color:var(--brand-ink);line-height:1.2;font-variant-numeric:tabular-nums}}
.pricebox .big small{{font-size:15px;font-weight:500;color:var(--ink-3)}}

/* Facts */
.facts{{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;background:var(--line);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;margin:6px 0 26px}}
.facts div{{background:var(--surface);padding:16px 18px}}
.facts dt,.facts .k{{font-size:13px;color:var(--ink-3);margin-bottom:3px}}
.facts dd,.facts .v{{font-family:var(--font-display);font-size:17px;font-weight:700;color:var(--brand-ink);margin:0;font-variant-numeric:tabular-nums}}

/* FAQ */
.faq{{margin:0 0 10px;max-width:80ch}}
.faq .qa{{border-top:1px solid var(--line);padding:20px 0}}
.faq .qa:last-child{{border-bottom:1px solid var(--line)}}
.faq h3{{margin:0 0 7px;font-size:17.5px;color:var(--brand-ink);font-weight:700}}
.faq p{{margin:0;color:var(--ink-2);font-size:16px}}

/* Blog */
.posts{{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:22px;margin:8px 0 20px}}
.post-c{{border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;background:var(--surface);display:flex;flex-direction:column}}
.post-c .ph{{aspect-ratio:16/9;background:var(--bg-3)}}
.post-c .ph img{{width:100%;height:100%;object-fit:cover}}
.post-c .in{{padding:18px 20px 20px}}
.post-c time{{font-size:13px;color:var(--ink-3);letter-spacing:.03em}}
.post-c h2{{font-size:19px;margin:6px 0 8px;color:var(--brand-ink)}}
.post-c h2 a{{color:inherit}}
.post-c p{{font-size:15.5px;color:var(--ink-2);margin:0}}
.article{{max-width:74ch}}
.article h2{{font-size:25px;margin:34px 0 12px}}
.article h3{{font-size:19px;margin:24px 0 8px}}
.article table{{font-size:15px}}
.article .tbl-wrap,.article table{{margin-bottom:20px}}
.meta-line{{font-size:14.5px;color:var(--ink-3);margin:0 0 22px}}

/* Notes / CTA */
.note{{border-inline-start:4px solid var(--accent);background:color-mix(in srgb,{d['color_accent']} 9%,var(--mixb));padding:14px 18px;border-radius:0 8px 8px 0;margin:0 0 22px;font-size:15.5px;color:var(--ink-2);max-width:74ch}}
.note strong{{color:var(--brand-ink)}}
.cta{{background:var(--bg-3);border:1px solid var(--line);border-radius:var(--radius);padding:26px 28px;margin:30px 0 0}}
.cta h2{{margin:0 0 8px;font-size:22px}}
.cta p{{margin:0 0 6px;color:var(--ink-2)}}
.cta .row{{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}}
.btn{{display:inline-block;background:var(--brand);color:var(--on-brand);padding:11px 22px;border-radius:8px;font-weight:600;font-size:15.5px}}
.btn:hover{{background:var(--brand-2);text-decoration:none}}
.btn.ghost{{background:var(--surface);color:var(--brand-ink);border:1px solid var(--line)}}
.btn.ghost:hover{{background:var(--bg-2)}}

/* Footer */
.site-foot{{background:{d['color_brand_ink']};color:#a9c0d4;padding:18px 0 12px;font-size:13px;margin-top:20px}}
.foot-compact{{display:flex;align-items:center;justify-content:space-between;gap:14px 28px;flex-wrap:wrap}}
.foot-compact nav,.foot-contact{{display:flex;align-items:center;gap:10px 20px;flex-wrap:wrap}}
.foot-compact nav a{{font-weight:700;color:#e4eef7}}
.foot-contact span{{color:#8fa7bd}}
.foot-grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:28px}}
.site-foot h2{{color:#fff;font-size:14px;letter-spacing:.09em;text-transform:uppercase;margin:0 0 12px;font-weight:600}}
.site-foot ul{{list-style:none;margin:0;padding:0}}
.site-foot li{{margin:0 0 7px}}
.site-foot a{{color:#cfe0ef}}
.site-foot p{{color:#8fa7bd;font-size:14.5px;margin:0 0 8px}}
.foot-bottom{{border-top:1px solid rgba(255,255,255,.1);margin-top:12px;padding-top:9px;font-size:12px;color:#7f97ad;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between}}

/* Map */
.gmap{{width:100%;border:1px solid var(--line);border-radius:var(--radius);margin:0 0 10px;z-index:1}}
.map-hint{{font-size:14.5px;color:var(--ink-3);margin:0 0 18px}}
.legend{{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;font-size:14px;color:var(--ink-2);
  clear:both;border:1px solid var(--line);border-radius:var(--radius);padding:9px 12px;background:var(--surface);
  margin-top:12px;position:relative;z-index:0}}
.legend b{{color:var(--brand-ink)}}
.lg{{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}}
.lg i{{width:11px;height:11px;border-radius:50%;display:inline-block;border:2px solid #fff;
  box-shadow:0 0 0 1px var(--line)}}
.leaflet-popup-content{{font-family:var(--font);font-size:14px;line-height:1.55}}
.leaflet-popup-content b a{{color:var(--brand-ink)}}
.leaflet-container{{font-family:var(--font)}}

/* ── interactive explorer ───────────────────────────────────────── */
.wrap.wide{{max-width:1560px}}
.vh{{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}}
.map-sub{{color:var(--ink-2);margin:0 0 14px;max-width:70ch}}
.explorer{{border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;background:var(--surface)}}
.expbar{{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px 14px;
  border-bottom:1px solid var(--line);background:var(--bg-2);position:relative}}
.expsearch-wrap{{position:relative;flex:1 1 240px;min-width:180px}}
.expsearch-wrap .expsearch{{width:100%}}
.expqlist{{display:none;position:absolute;z-index:850;top:calc(100% + 6px);inset-inline-start:0;width:100%;
  max-height:420px;overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:12px;
  box-shadow:0 20px 55px rgba(0,0,0,.48);padding:6px}}
.expqlist.on{{display:block}}
.expqitem{{display:flex;width:100%;align-items:center;gap:10px;text-align:start;border:0;background:transparent;
  color:var(--ink);padding:7px;border-radius:9px;cursor:pointer;font:inherit}}
.expqitem:hover,.expqitem:focus-visible{{background:var(--surface-2)}}
.expqitem img{{width:54px;height:40px;object-fit:cover;border-radius:7px;flex:none}}
.expqitem span{{min-width:0}}
.expqitem b{{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.expqitem small{{display:block;font-size:11px;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.expsearch{{min-width:0}}
.budget-stepper{{display:grid;grid-template-columns:38px minmax(70px,92px) auto 38px;align-items:center;gap:6px}}
.budget-stepper button{{height:38px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2);color:var(--ink);font:700 18px/1 var(--font);cursor:pointer}}
.budget-stepper input{{width:100%;height:38px;text-align:center;padding:6px!important}}
.budget-stepper>span{{font-size:12px;color:var(--ink-2);white-space:nowrap}}
.days-stepper,.party-stepper{{display:grid;grid-template-columns:30px minmax(42px,58px) 30px;align-items:center;gap:4px}}
.days-stepper button,.party-stepper button{{width:30px;height:38px;padding:0;border:1px solid var(--line);border-radius:8px;background:var(--surface-2);color:var(--ink);font:700 16px/1 var(--font);cursor:pointer}}
.days-stepper input,.party-stepper input{{width:100%;height:38px;padding:5px!important;text-align:center;font-weight:700}}
.days-field,.party-field{{display:grid;grid-template-columns:1fr;align-content:end}}
.days-field>label,.party-field>label{{font-weight:700}}
.days-help,.party-help{{display:block;margin-top:2px;font-size:9px;line-height:1;color:var(--ink-3);text-align:center}}
.expbar input,.expbar select{{font:inherit;font-size:15px;padding:9px 12px;border:1px solid var(--line);
  border-radius:10px;background:var(--surface);color:var(--ink)}}
.expcount{{font-size:14px;color:var(--ink-3);margin-inline-start:auto}}
.expgrid{{display:grid;grid-template-columns:330px 1fr;height:clamp(540px,var(--exph,68vh),720px);min-height:540px}}
.expside{{border-inline-end:1px solid var(--line);display:flex;flex-direction:column;min-height:0;
  background:var(--bg-2);overflow-y:auto;overflow-x:hidden}}
.exproutebox{{padding:9px 11px;border-bottom:1px solid var(--line);background:var(--surface)}}
.exppair{{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:end}}
.exppair label{{position:relative;font-size:12.5px;color:var(--ink-3);display:block}}
.exppair input{{width:100%;font:inherit;font-size:14.5px;padding:8px 10px;margin-top:4px;
  border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink)}}
.expsug{{display:none;position:absolute;z-index:600;inset-inline-start:0;top:100%;width:260px;
  background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:0 12px 30px rgba(0,0,0,.14);
  max-height:250px;overflow:auto}}
.expsug.on{{display:block}}
.expsug button{{display:block;width:100%;text-align:start;padding:8px 11px;border:0;background:none;
  font:inherit;font-size:14px;cursor:pointer;color:var(--ink)}}
.expsug button:hover{{background:var(--bg-2)}}
.expsug small{{display:block;color:var(--ink-3);font-size:12px}}
.expslider{{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--ink-3);margin-top:7px}}
.expslider input{{flex:1}}
.exprouteout{{margin-top:10px;font-size:14px}}
.exptot{{display:flex;gap:9px;flex-wrap:wrap;align-items:baseline;padding:7px 9px;border-radius:9px;
  background:var(--bg-2);margin-bottom:8px}}
.exptot b{{color:var(--brand-ink);font-size:17px}}
.exptot span{{font-size:13px;color:var(--ink-2)}}
.expstops{{margin:0 0 10px;padding-inline-start:20px}}
.expstops{{list-style:none;padding:0}}
.expstops li{{margin:0 0 6px}}
.expchk{{display:flex;gap:8px;align-items:flex-start;cursor:pointer}}
.expchk input{{margin-top:3px;flex:none}}
.expdays{{font-weight:600;color:var(--brand-ink)}}
.muted.sm{{font-size:12.5px;margin:0 0 10px}}
.expmeta{{display:block;font-size:12.5px;color:var(--ink-3)}}
.lnk{{border:0;background:none;padding:0;font:inherit;color:var(--brand-ink);cursor:pointer;
  text-decoration:underline;text-align:start}}
.expmapwrap{{position:relative;min-height:0}}
.expmap{{position:absolute;inset:0;z-index:1}}
.exppanel{{position:absolute;top:0;bottom:0;inset-inline-end:0;width:min(460px,92%);background:var(--surface);
  border-inline-start:1px solid var(--line);z-index:500;overflow:auto;padding:20px 22px 40px;
  transform:translateX(103%);transition:transform .22s ease;box-shadow:-14px 0 40px rgba(0,0,0,.10)}}
[dir="rtl"] .exppanel{{transform:translateX(-103%)}}
.exppanel.on{{transform:none}}
.exppanel h3{{margin:0 26px 10px 0;font-size:23px;color:var(--brand-ink)}}
[dir="rtl"] .exppanel h3{{margin:0 0 10px 26px}}
.exppanel h4{{margin:18px 0 6px;font-size:16px;color:var(--brand-ink)}}
.exppanel .article{{font-size:15px}}
.expclose{{position:absolute;top:12px;inset-inline-end:14px;border:1px solid var(--line);
  background:var(--surface);border-radius:8px;width:30px;height:30px;cursor:pointer;font-size:14px;color:var(--ink-2)}}
.exptags{{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}}
.exptags .tag{{background:var(--brand);color:var(--on-brand);border-radius:999px;padding:4px 11px;font-size:12.5px;
  font-weight:600;display:inline-block}}
.exptags .tag.u{{background:#7d5ba6;color:var(--on-brand)}}
.exptags .tag.g{{background:var(--bg-2);color:var(--ink-2);border:1px solid var(--line)}}
.expact{{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}}
.chips{{display:flex;gap:7px;flex-wrap:wrap}}
.chip{{border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:6px 12px;font:inherit;
  font-size:13.5px;cursor:pointer;color:var(--ink-2)}}
.chip:hover{{border-color:var(--brand);color:var(--brand-ink)}}
.btn.sm{{padding:8px 14px;font-size:14px}}
.hero.tight{{padding:20px 0 18px}}
.hero.tight h1{{font-size:clamp(21px,2.2vw,28px);margin:0 0 5px;max-width:34ch;line-height:1.2}}
.hero.tight .lead{{font-size:clamp(13px,1.1vw,15px);margin:0;max-width:58ch;line-height:1.45}}
.hero.tight .kicker{{font-size:10.5px;letter-spacing:.1em;margin-bottom:6px}}
.maphero{{padding:16px 0 26px}}
.maphero .map-sub{{margin:0 0 12px}}
.sec.wide{{padding-top:18px}}
.hero-facts{{margin-top:0;padding-top:0;border-top:0}}
.sec .hero-facts b{{color:var(--brand-ink)}}
.sec .hero-facts span{{color:var(--ink-3)}}
.sec .hero-facts{{border-top:1px solid var(--line);padding-top:22px}}
@media(max-width:1000px){{
  .expgrid{{grid-template-columns:1fr;height:auto}}
  .expside{{border-inline-end:0;border-bottom:1px solid var(--line)}}
  .expmapwrap{{height:64vh;min-height:420px}}
  .exppanel{{width:100%}}
}}

/* RTL */
[dir="rtl"] .crumbs li+li::before{{content:"‹"}}
[dir="rtl"] .note{{border-radius:8px 0 0 8px}}
[dir="rtl"] .hero h1,[dir="rtl"] .hero .lead,[dir="rtl"] p,[dir="rtl"] ul,[dir="rtl"] ol{{text-align:start}}
[dir="rtl"] a[href^="tel:"],[dir="rtl"] a[href^="mailto:"]{{direction:ltr;unicode-bidi:embed;display:inline-block}}
[dir="rtl"] .leaflet-container{{direction:ltr}}
[dir="rtl"] .leaflet-popup-content{{direction:rtl;text-align:right}}

/* Planner */
.pform{{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px 18px;
  border:1px solid var(--line);border-radius:var(--radius);padding:22px 24px;background:var(--surface);margin:0 0 24px}}
.pf{{display:flex;flex-direction:column;gap:6px;min-width:0}}
.pf-wide{{grid-column:1/-1}}
.pf label{{font-size:14px;font-weight:600;color:var(--brand-ink)}}
.pf label small{{font-weight:400;color:var(--ink-3);font-size:13px;margin-inline-start:6px}}
.pf .cnt{{color:var(--brand-2);font-weight:700}}
.pf select{{font:inherit;font-size:15.5px;padding:9px 11px;border:1px solid var(--line);
  border-radius:8px;background:var(--surface);color:var(--ink);max-width:100%}}
.pf-check label{{font-weight:500;display:flex;align-items:center;gap:8px;cursor:pointer}}
.pf-check input{{width:17px;height:17px;accent-color:var(--brand)}}
.prow{{display:flex;gap:10px;flex-wrap:wrap;margin-top:2px}}
.chips{{display:flex;flex-wrap:wrap;gap:7px}}
.chip{{font:inherit;font-size:14px;padding:6px 13px;border:1px solid var(--line);background:var(--surface);
  color:var(--ink-2);border-radius:20px;cursor:pointer;transition:none}}
.chip:hover{{border-color:var(--brand-2);color:var(--brand-ink)}}
.chip.on{{background:var(--brand);border-color:var(--brand);color:var(--on-brand);font-weight:600}}
/* ── day-trip finder ─────────────────────────────────────────────────── */
.dt{{display:grid;gap:16px}}
.dt-row{{display:grid;gap:7px}}
.dt-label{{font-size:13px;font-weight:600;color:var(--ink-2);letter-spacing:.02em}}
.dt-result{{border:1px solid var(--line);border-radius:14px;padding:18px;background:var(--surface)}}
.dt-hint{{margin:0;color:var(--ink-2)}}
.dt-head h3{{margin:6px 0 4px;font-size:22px}}
.dt-head .tag{{font-size:12px}}
.dt-meta{{margin:0 0 4px;color:var(--ink-2);font-size:14px}}
.dt-result h4{{margin:16px 0 6px;font-size:15px}}
.dt-facts{{margin-top:14px}}
.dt-note{{margin:12px 0 0;font-size:13px;color:var(--ink-2)}}
.dt-warn{{color:var(--brand-ink);font-weight:600}}
.dt-result .row{{margin-top:14px}}
.pday{{border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);padding:20px 24px;margin:0 0 18px}}
.pday h3{{margin:0 0 14px;font-size:19px;color:var(--brand-ink);display:flex;align-items:center;gap:9px;flex-wrap:wrap}}
.pday h3 small{{font-weight:500;font-size:14px;color:var(--ink-3)}}
.pdot{{width:12px;height:12px;border-radius:50%;display:inline-block;flex:none}}
.pstops{{list-style:none;margin:0;padding:0;max-width:none}}
.pstops li{{margin:0}}
.pleg{{font-size:12px;line-height:1.35;color:var(--ink-3);padding:3px 0 3px 14px;
  border-inline-start:2px dashed var(--line);margin-inline-start:16px;pointer-events:none}}
.pleg-back{{pointer-events:auto;font-size:12.5px;padding-block:6px}}
.pstops-help{{font-size:12.5px;color:var(--ink-3);margin:0 0 10px}}

/* One compact row: name, and the visit length under it. The old card stacked a
   112x84 thumbnail, three lines of text and a column of three 24px buttons —
   about 180px per stop. */
.pstop{{display:flex;align-items:center;gap:10px;position:relative;flex-wrap:wrap;
  min-height:68px;padding:8px 12px;margin:0 0 6px;border:1px solid var(--line-2);
  border-radius:10px;background:var(--bg-2);overflow:hidden;touch-action:pan-y}}
.pstop-t{{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}}
.pname{{font-size:15px;line-height:1.3;font-weight:600;color:var(--ink);text-decoration:none;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;user-select:auto;-webkit-user-select:auto}}
.pname:hover{{text-decoration:underline}}
.pdur{{font-size:12.5px;line-height:1.3;color:var(--brand-2);font-weight:600}}
.pnum{{flex:none;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;
  background:var(--surface-2);color:var(--ink-3);font-size:11.5px;font-weight:700}}

/* The only control on the row. touch-action:none so a drag from the handle is
   not stolen by page scrolling; the rest of the row keeps pan-y. */
.pgrab{{flex:none;width:28px;height:40px;padding:0;border:0;border-radius:7px;cursor:grab;
  background:none;touch-action:none;
  background-image:radial-gradient(circle,var(--ink-3) 1.6px,transparent 1.7px);
  background-size:6px 6px;background-position:center;background-repeat:repeat-y;
  width:16px;background-clip:padding-box}}
.pgrab:hover,.pgrab:focus-visible{{background-color:var(--surface-2)}}
.pgrab:active{{cursor:grabbing}}
.pstop.preorder{{border-color:var(--brand)}}
.pmovebar{{flex-basis:100%;display:flex;gap:6px;flex-wrap:wrap;padding-top:6px}}

.pstops.pdragging .pleg{{opacity:.25}}
.pstop.pghost{{opacity:.28;border-style:dashed}}
.pstop.pghost>*{{visibility:hidden}}
.pfloat{{position:fixed;left:0;top:0;z-index:9000;pointer-events:none;margin:0;
  box-shadow:0 10px 26px rgba(0,0,0,.38);border-color:var(--brand);background:var(--surface);
  will-change:transform}}
body.pdrag-active{{user-select:none;-webkit-user-select:none;overscroll-behavior:contain;cursor:grabbing}}
.pstop.pmoved{{outline:2px solid var(--brand);outline-offset:1px}}

.pcheck{{flex:none;width:19px;height:19px;accent-color:var(--brand);cursor:pointer;margin:0}}
.pthumb{{width:76px;height:52px;object-fit:cover;border-radius:7px;flex:none;background:var(--surface-2)}}
.pthumb.ph{{display:block}}
.prate{{font-size:12px;color:var(--ink-3);display:flex;align-items:center;gap:5px}}
.prate i{{font-style:normal;color:#e0a32e;letter-spacing:.5px}}
.prate b{{font-weight:700;color:var(--ink-2)}}

/* Removal is recoverable, so it needs somewhere to offer the way back. */
.pundobar{{position:fixed;inset-block-end:16px;inset-inline-start:50%;transform:translateX(-50%) translateY(140%);
  z-index:9100;display:flex;align-items:center;gap:12px;max-width:calc(100% - 24px);
  padding:10px 12px 10px 16px;border-radius:12px;background:var(--ink);color:#fff;
  box-shadow:0 12px 30px rgba(0,0,0,.32);transition:transform .18s ease;pointer-events:none}}
.pundobar.on{{transform:translateX(-50%) translateY(0);pointer-events:auto}}
.pundobar span{{font-size:13.5px}}
.pundobar .btn{{flex:none}}

@media(max-width:760px){{
  .pstop{{min-height:70px;padding:9px 10px;gap:8px}}
  .pgrab{{width:22px;height:44px}}
  .pthumb{{width:62px;height:46px}}
  .pname{{font-size:14.5px}}
}}
@media print{{.pgrab,.pcheck,.pstops-help,.pundobar{{display:none}}}}
.popt{{font-size:13.5px;color:var(--ink-3);padding:6px 0 8px 16px;margin-inline-start:5px}}
.popt i{{font-style:normal;color:var(--ok);font-weight:600}}
.pnight{{font-size:14.5px;color:var(--ink-2);border-top:1px solid var(--line-2);margin-top:12px;padding-top:11px}}
@media print{{ .pform,#pmap{{display:none}} .pday{{break-inside:avoid}} }}

@media (max-width:900px){{
  .facts{{grid-template-columns:repeat(2,1fr)}}
  .cardetail{{grid-template-columns:1fr;gap:24px}}
}}
@media (max-width:760px){{
  body{{font-size:16px}}
  .head-in{{gap:10px;padding:12px 16px}}
  .head-in{{flex-wrap:wrap}}
  nav.main{{width:100%;margin-inline-start:0;order:3}}
  nav.main>ul{{gap:0;flex-wrap:nowrap;overflow:visible}}
  nav.main a{{padding:6px 9px;font-size:14.5px}}
  .langs{{margin-inline-start:auto;border:0;padding-inline-start:0}}
  .head-tel{{display:none}}
  .hero{{padding:44px 0 40px}}
  .sec{{padding:36px 0}}
  .site-head{{position:sticky}}
}}
@media (max-width:520px){{ .facts{{grid-template-columns:1fr}} }}

/* ── Design pass 2026-09-20 ───────────────────────────────────────────────
   Audited against ui-ux-pro-max (119 UX guidelines), Anthropic frontend-design
   and the design-audit marketing-site profile. Each block below closes one
   finding; the finding is named so the next person knows why it exists. */

/* F-2 · Link lists rendered as raw browser bullets in 17 places — the
   "Browse places", "Pickup locations" and "Guides" blocks read as a sitemap
   dump mid-page. They are navigation, so they get a target-sized grid. */
ul.linklist{{list-style:none;margin:0;padding:0;display:grid;gap:8px;
  grid-template-columns:repeat(auto-fill,minmax(248px,1fr))}}
ul.linklist>li{{margin:0}}
ul.linklist>li>a{{display:flex;align-items:center;gap:8px;min-height:44px;
  padding:11px 14px;border:1px solid var(--line);border-radius:10px;
  background:var(--bg-2);color:var(--brand-ink);font-weight:600;line-height:1.35;
  transition:border-color .18s ease,background .18s ease,transform .18s ease}}
ul.linklist>li>a::after{{content:"";margin-inline-start:auto;flex:0 0 auto;width:7px;height:7px;
  border-top:2px solid var(--ink-3);border-right:2px solid var(--ink-3);
  transform:rotate(45deg);transition:border-color .18s ease}}
[dir="rtl"] ul.linklist>li>a::after{{transform:rotate(225deg)}}
ul.linklist>li>a:hover{{text-decoration:none;border-color:var(--brand-2);
  background:var(--bg-3);transform:translateY(-1px)}}
ul.linklist>li>a:hover::after{{border-color:var(--brand-2)}}
ul.linklist>li>a small{{display:block;font-weight:400;font-size:13px;color:var(--ink-2);
  margin-inline-start:0;max-width:44ch}}
ul.linklist.rich>li>a{{flex-direction:column;align-items:flex-start;gap:3px;padding:13px 15px}}
ul.linklist.rich>li>a::after{{display:none}}

/* F-4 · Every touch target at least 44x44 with 8px separation. */
.btn,.chip,nav.main a,.pill{{min-height:44px;display:inline-flex;align-items:center;
  justify-content:center;gap:7px}}
.btn.sm{{min-height:38px}}

/* F-5 · Focus was only styled on <a>. Anything focusable needs a visible ring. */
:where(button,summary,[tabindex],input,select,textarea):focus-visible{{
  outline:3px solid var(--accent);outline-offset:2px;border-radius:6px}}

/* F-6 · Fleet cards had no image at all (0/17 cars carry a photo), so the card
   opened with a bare heading. Until real photos exist, the slot renders a
   branded plate that states the category — honest, and it stops the layout
   from shifting when photos do arrive. */
.car-plate{{position:relative;aspect-ratio:16/10;border-radius:calc(var(--radius) - 2px);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
  background:linear-gradient(140deg,var(--bg-3),var(--bg-2));
  border:1px solid var(--line);overflow:hidden;margin-bottom:12px}}
.car-plate svg{{opacity:.5}}
.car-plate b{{font-size:12px;letter-spacing:.08em;text-transform:uppercase;
  color:var(--ink-3);font-weight:600}}

/* F-7 · Mobile: the hero copy was clipped and the nav row ran off-screen.
   Nothing may exceed the viewport width. */
html,body{{overflow-x:hidden;max-width:100%}}
@media (max-width:760px){{
  nav.main>ul{{overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;
    padding-bottom:2px;mask-image:linear-gradient(90deg,#000 88%,transparent)}}
  nav.main>ul::-webkit-scrollbar{{display:none}}
  ul.linklist{{grid-template-columns:1fr}}
}}

/* F-8 · Prose rhythm. The rental hub stacked twelve identical
   heading+paragraph sections; alternating backgrounds did not make them
   scannable. Consecutive prose sections now share one surface and are
   separated by a rule, so the eye reads a list instead of twelve pages. */
.sec.alt+.sec.alt,.sec+.sec{{border-top:0}}
.prose-grid{{display:grid;gap:2px;background:var(--line);
  border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;
  grid-template-columns:repeat(auto-fit,minmax(310px,1fr))}}
.prose-grid>div{{background:var(--bg-2);padding:20px 22px}}
.prose-grid h3{{margin:0 0 7px;font-size:16.5px;color:var(--brand-ink);font-weight:700}}
.prose-grid p{{margin:0;color:var(--ink-2);font-size:14.5px;line-height:1.62}}
/* Numbered steps read as a sequence, so they get real numerals rather than
   the default marker squeezed against the text. */
.article ol.steps{{list-style:none;counter-reset:s;margin:14px 0 0;padding:0;display:grid;gap:12px;
  grid-template-columns:repeat(auto-fit,minmax(270px,1fr))}}
.article ol.steps>li{{counter-increment:s;position:relative;padding-inline-start:44px;
  min-height:34px;color:var(--ink-2);line-height:1.58}}
.article ol.steps>li::before{{content:counter(s);position:absolute;inset-inline-start:0;top:0;
  width:32px;height:32px;border-radius:50%;display:grid;place-items:center;
  background:var(--brand);color:var(--on-brand);font-weight:700;font-size:14px}}

/* F-9 · A rental page with no way to start a rental. One primary action,
   pinned on small screens where the header CTA scrolls away. The three labels
   sit under their icons: "Забронировать" beside an icon does not fit a third
   of a 320px screen. */
.act-bar{{position:fixed;inset-inline:0;bottom:0;z-index:60;display:none;gap:8px;
  padding:8px 12px calc(8px + env(safe-area-inset-bottom));
  background:var(--bg-2);  /* Safari < 16.2: no color-mix() */
  background:color-mix(in srgb,var(--bg-2) 94%,transparent);
  backdrop-filter:saturate(140%) blur(10px);
  border-top:1px solid var(--line);box-shadow:0 -6px 22px rgba(14,35,51,.08)}}
.act-bar .btn{{flex:1 1 0;min-width:0;min-height:52px;padding:5px 4px;flex-direction:column;gap:3px;
  font-size:13px;line-height:1.2;text-align:center;text-decoration:none;white-space:nowrap}}
/* RTL-ის `a[href^="tel:"]` წესი ზარის ღილაკს inline-block-ად აქცევდა. */
[dir] .act-bar a.btn{{display:inline-flex;direction:inherit}}
.act-bar .btn:first-child{{flex-grow:1.35}}
.act-bar svg{{width:19px;height:19px;flex:none}}
@media (max-width:760px){{
  .act-bar:not([hidden]){{display:flex}}
  body.has-actbar{{padding-bottom:calc(69px + env(safe-area-inset-bottom))}}
}}
body.booking-open .act-bar{{display:none!important}}
@media print{{ .act-bar{{display:none!important}} }}

/* Home: six places as photographs. A sentence about 267 attractions is a
   claim; six pictures are the reason to rent the car. */
.pstrip-head{{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:14px}}
.pstrip-head h2{{margin:0;font-size:clamp(20px,2.3vw,25px)}}
.pstrip{{display:grid;gap:12px;grid-template-columns:repeat(6,1fr)}}
.pstrip-c{{position:relative;display:block;aspect-ratio:3/4;border-radius:14px;overflow:hidden;
  background:var(--bg-3);color:#fff;transition:transform .18s ease,box-shadow .18s ease}}
.pstrip-c img{{width:100%;height:100%;object-fit:cover;transition:transform .5s ease}}
.pstrip-c::after{{content:"";position:absolute;inset:0;
  background:linear-gradient(180deg,transparent 42%,rgba(8,22,33,.82))}}
.pstrip-c:hover{{transform:translateY(-3px);box-shadow:0 12px 26px rgba(14,35,51,.18);
  text-decoration:none;color:#fff}}
.pstrip-c:hover img{{transform:scale(1.05)}}
.pstrip-t{{position:absolute;inset-inline:0;bottom:0;z-index:1;padding:12px 13px;display:block}}
.pstrip-t b{{display:block;font-size:14.5px;line-height:1.28;text-wrap:pretty}}
.pstrip-t small{{display:block;margin-top:3px;font-size:12px;color:rgba(255,255,255,.82)}}
@media (max-width:1100px){{.pstrip{{grid-template-columns:repeat(3,1fr)}}}}
@media (max-width:560px){{
  /* Six portrait cards stacked is a scroll; a swipe strip keeps them on one screen. */
  .pstrip{{display:flex;overflow-x:auto;gap:10px;scroll-snap-type:x mandatory;
    scrollbar-width:none;padding-bottom:4px;margin-inline:-16px;padding-inline:16px}}
  .pstrip::-webkit-scrollbar{{display:none}}
  .pstrip-c{{flex:0 0 152px;scroll-snap-align:start}}
}}

/* ── /attractions/ gallery ────────────────────────────────────────────────
   The page was eleven region tables; nobody browses a table to pick where to
   drive on a Saturday. Filter rail left, cards right, the rail becoming a
   horizontal strip on a phone. */
.gwrap{{display:grid;grid-template-columns:232px 1fr;gap:26px;align-items:start}}
.gfilters{{position:sticky;top:84px;display:grid;gap:18px}}
.gfil-g h2{{margin:0 0 8px;font-size:12.5px;letter-spacing:.07em;text-transform:uppercase;
  color:var(--ink-3);font-weight:600}}
.gchips{{display:flex;flex-wrap:wrap;gap:7px}}
.gchip{{min-height:38px;padding:7px 13px;border:1px solid var(--line);border-radius:999px;
  background:var(--bg-2);color:var(--ink);font:inherit;font-size:14px;font-weight:500;
  cursor:pointer;transition:background .16s ease,border-color .16s ease,color .16s ease}}
.gchip:hover{{border-color:var(--brand-2);background:var(--bg-3)}}
.gchip.on{{background:var(--brand);border-color:var(--brand);color:var(--on-brand);font-weight:600}}
.gsel{{width:100%;min-height:44px;padding:0 12px;border:1px solid var(--line);
  border-radius:10px;background:var(--bg-2);color:var(--ink);font:inherit;font-size:14.5px}}

.gbar{{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}}
.gsearch{{position:relative;flex:1 1 260px;display:flex;align-items:center}}
.gsearch svg{{position:absolute;inset-inline-start:13px;color:var(--ink-3);pointer-events:none}}
.gsearch input{{width:100%;min-height:46px;padding-inline:40px 14px;border:1px solid var(--line);
  border-radius:12px;background:var(--bg-2);color:var(--ink);font:inherit;font-size:15px}}
[dir="rtl"] .gsearch input{{padding-inline:40px 14px}}
.gbar .gsel{{width:auto;min-width:184px;flex:0 0 auto}}
.gcount{{margin:0 0 14px;font-size:13.5px;color:var(--ink-2)}}
.gempty{{margin:26px 0;padding:22px;text-align:center;color:var(--ink-2);
  border:1px dashed var(--line);border-radius:var(--radius);background:var(--bg-2)}}

.ggrid{{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(244px,1fr))}}
.gcard{{display:flex;flex-direction:column;background:var(--bg-2);border:1px solid var(--line);
  border-radius:var(--radius);overflow:hidden;
  transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}}
.gcard:hover{{transform:translateY(-2px);box-shadow:0 10px 24px rgba(14,35,51,.10);
  border-color:color-mix(in srgb,var(--brand) 26%,var(--line))}}
.gcard[hidden]{{display:none}}
.gcard-img{{position:relative;display:block;aspect-ratio:4/3;background:var(--bg-3);overflow:hidden}}
.gcard-img img{{width:100%;height:100%;object-fit:cover}}
/* The rating sits on the photo, so it needs its own contrast rather than
   borrowing the image's — a 5.0 over a pale sky is otherwise unreadable. */
.gcard-rate{{position:absolute;inset-block-start:9px;inset-inline-start:9px;
  padding:4px 9px;border-radius:999px;background:rgba(10,26,38,.82);color:#fff;
  font-size:12.5px;font-weight:600;letter-spacing:.01em;backdrop-filter:blur(3px)}}
.gcard-in{{padding:13px 14px 15px;display:flex;flex-direction:column;gap:9px;flex:1}}
.gcard-in h3{{margin:0;font-size:16px;line-height:1.32;color:var(--brand-ink);font-weight:700}}
.gcard-in h3 a{{color:inherit}}
.gcard-in h3 a:hover{{color:var(--brand-2);text-decoration:none}}
.gcard-tags{{display:flex;flex-wrap:wrap;gap:6px;margin:0}}
.gtag{{padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;
  background:color-mix(in srgb,var(--brand) 9%,var(--bg-2));color:var(--brand)}}
.gtag.alt{{background:var(--bg-3);color:var(--ink-2);font-weight:500}}
.gtag.car{{background:color-mix(in srgb,var(--ok) 11%,var(--bg-2));color:var(--ok)}}
.gcard-facts{{display:grid;grid-template-columns:1fr auto;gap:6px 12px;margin:auto 0 0;
  padding-top:10px;border-top:1px solid var(--line)}}
.gcard-facts>div{{min-width:0}}
.gcard-facts dt{{margin:0;font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;
  color:var(--ink-3);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.gcard-facts dd{{margin:1px 0 0;font-size:13.5px;font-weight:600;color:var(--ink);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}

@media (max-width:900px){{
  .gwrap{{grid-template-columns:1fr;gap:16px}}
  /* The rail becomes a scrollable strip rather than 18 stacked groups that
     push the first card below the fold. */
  .gfilters{{position:static;grid-auto-flow:column;grid-auto-columns:max-content;
    overflow-x:auto;gap:22px;padding-bottom:6px;scrollbar-width:none}}
  .gfilters::-webkit-scrollbar{{display:none}}
  .gchips{{flex-wrap:nowrap}}
  .gfilters .gsel{{min-width:180px}}
  #gclear{{align-self:center}}
}}
@media (max-width:520px){{
  .ggrid{{grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:12px}}
  .gcard-facts{{grid-template-columns:1fr auto}}
}}

/* F-10 · Motion is opt-out, not opt-in. */
@media (prefers-reduced-motion:reduce){{
  *,*::before,*::after{{animation-duration:.001ms !important;animation-iteration-count:1 !important;
    transition-duration:.001ms !important;scroll-behavior:auto !important}}
}}


/* Compact typography — keeps information-dense pages comfortable on desktop. */
.hero h1{{font-size:clamp(25px,3.4vw,38px)}}
.hero .lead{{font-size:clamp(15px,1.6vw,17px);line-height:1.58}}
.hero-facts b{{font-size:22px}}
h1{{font-size:clamp(24px,2.8vw,33px)}}
h2{{font-size:clamp(19px,2vw,24px);margin-top:30px}}
h3{{font-size:16.5px}}
.page-head{{padding:30px 0 6px}}
.page-head .lead{{font-size:16px;line-height:1.65}}
.sec{{padding:38px 0}}
.article h2{{font-size:22px;margin-top:28px}}
.article h3{{font-size:17px;margin-top:20px}}
.post-c h2{{font-size:17px}}
.post-c p,.card p{{font-size:14px}}
.post-c .in,.card{{padding:16px 18px}}
.car h3{{font-size:16.5px}}
.car .sub,.car ul,.car .more{{font-size:13.5px}}
.car .p{{font-size:15px}}
.spec,table{{font-size:14px}}
.facts dd,.facts .v{{font-size:15px}}
.faq h3{{font-size:16px}}
.faq p,.note,.cta p{{font-size:14px}}
.btn{{font-size:14px;padding:9px 18px}}
.pricebox .big{{font-size:24px}}
.pday h3{{font-size:17px}}
.pstop b{{font-size:15px}}
.pshort,.pnight{{font-size:13.5px}}
.logo{{font-size:18px}}
nav.main a{{font-size:13.5px;padding:6px 9px}}
.head-tel{{font-size:13.5px}}
.crumbs{{font-size:13px}}

@media print{{ .site-head,.site-foot,.cta{{display:none}} body{{font-size:12pt}} }}

/* ═══════════════ Drive On — dark design layer ═══════════════ */
::selection{{background:color-mix(in srgb,var(--brand) 22%,transparent)}}
::-webkit-scrollbar{{width:11px;height:11px}}
::-webkit-scrollbar-track{{background:var(--bg)}}
::-webkit-scrollbar-thumb{{background:var(--line);border-radius:99px;border:3px solid var(--bg)}}
::-webkit-scrollbar-thumb:hover{{background:var(--ink-3)}}
input,select,textarea,button{{color-scheme:light}}

/* header */
.site-head{{background:color-mix(in srgb,var(--bg) 86%,#000);backdrop-filter:blur(10px);
  border-bottom:1px solid var(--line)}}
.head-in{{padding:12px 22px;gap:14px}}
.logo{{color:var(--brand-ink);font-size:19.5px;gap:11px}}
.logo .mark{{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;
  background:var(--grad);color:var(--on-brand);font-size:13px;font-weight:800;letter-spacing:.02em;
  box-shadow:0 4px 14px color-mix(in srgb,var(--brand) 34%,transparent)}}
.logo small{{color:var(--ink-3);font-size:11.5px;letter-spacing:.14em}}
nav.main a{{color:var(--ink-2);border-radius:9px;padding:7px 11px}}
nav.main a:hover{{background:var(--bg-3);color:var(--ink)}}
nav.main a[aria-current="page"]{{background:var(--brand);color:#fff;font-weight:600}}
.langs{{border:0;padding:3px;background:var(--surface-2);border-radius:999px;gap:2px}}
.langs a{{padding:5px 10px;border-radius:999px;font-size:12.5px;color:var(--ink-3);text-transform:uppercase}}
.langs a:hover{{background:color-mix(in srgb,#fff 8%,transparent)}}
.langs a.on{{background:var(--accent-2);color:#fff}}
.head-tel{{margin-inline-start:2px}}
.head-tel a{{display:inline-flex;align-items:center;gap:9px;background:var(--grad);color:var(--on-brand);
  font-weight:700;padding:10px 18px;border-radius:999px;font-size:15px;letter-spacing:.01em;
  box-shadow:0 6px 20px color-mix(in srgb,var(--brand) 28%,transparent)}}
.head-tel a:hover{{text-decoration:none;filter:brightness(1.08)}}
.head-tel a::before{{content:"";width:16px;height:16px;flex:none;background:currentColor;
  -webkit-mask:var(--ico-tel) center/contain no-repeat;mask:var(--ico-tel) center/contain no-repeat}}
:root{{--ico-tel:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z'/%3E%3C/svg%3E")}}

/* page top glow */
.crumbs{{position:relative}}
main{{position:relative}}

.site-head,main,.site-foot{{z-index:1}}
.site-head{{position:sticky;top:0;z-index:30}}
main,.site-foot{{position:relative}}

/* hero */
.hero{{background:linear-gradient(165deg,color-mix(in srgb,var(--brand) 12%,var(--bg)) 0%,var(--bg) 70%);
  border-bottom:1px solid var(--line)}}
.hero .kicker{{color:var(--accent)}}
.hero .lead{{color:var(--ink-2)}}
.page-head{{padding-top:26px}}
h1,h2,h3,h4{{color:var(--brand-ink)}}
.lead{{color:var(--ink-2)}}
.sec.alt{{background:color-mix(in srgb,var(--bg-2) 60%,var(--bg))}}

/* tags & chips */
.tag{{background:var(--accent);color:var(--on-brand);border-radius:999px;padding:5px 13px;
  font-size:12.5px;font-weight:700;display:inline-block;letter-spacing:.01em}}
.exptags .tag.g,.tag.muted{{background:var(--surface-2);color:var(--ink-2);border:1px solid var(--line)}}

/* facts — mono values, like the mock */
.facts div{{background:var(--surface);border:1px solid var(--line);border-radius:12px}}
.facts{{gap:12px;border:0;background:none}}
.facts .k{{font-size:12.5px;color:var(--ink-3);letter-spacing:.02em}}
.facts .v{{font-family:var(--mono);font-size:17px;color:var(--brand-ink);font-weight:600;letter-spacing:-.01em}}
.price,.exptot b{{font-family:var(--mono)}}

/* buttons */
.btn{{background:var(--grad);color:var(--on-brand);border-radius:999px;padding:12px 24px;font-weight:700;
  box-shadow:0 6px 20px color-mix(in srgb,var(--brand) 24%,transparent)}}
.btn:hover{{filter:brightness(1.08);text-decoration:none}}
.btn.ghost,.btn.alt{{background:var(--surface-2);color:var(--brand-ink);border:1px solid var(--line);
  box-shadow:none}}
.btn.ghost:hover,.btn.alt:hover{{border-color:var(--brand);color:var(--brand);filter:none}}

/* surfaces */
.card,.car,.post-c,.pday,.pform,.legend,.explorer{{background:var(--surface);border-color:var(--line)}}
.card:hover,.car:hover,.post-c:hover{{border-color:color-mix(in srgb,var(--brand) 45%,var(--line))}}
table{{background:var(--surface)}}
thead th{{background:var(--surface-2);color:var(--brand-ink)}}
tbody tr:nth-child(even){{background:color-mix(in srgb,#fff 3%,transparent)}}
.note{{background:color-mix(in srgb,var(--accent) 10%,var(--surface));border-inline-start-color:var(--accent);
  color:var(--ink-2)}}
.article strong,.article b{{color:var(--brand-ink)}}
.article a{{color:var(--brand-2);text-decoration:underline;text-underline-offset:3px}}

/* explorer on dark */
.expbar{{background:color-mix(in srgb,var(--bg-2) 70%,var(--bg))}}
.expbar input,.expbar select,.exppair input,.pform input,.pform select{{background:var(--bg);
  border-color:var(--line);color:var(--ink)}}
.expbar input::placeholder,.exppair input::placeholder{{color:var(--ink-3)}}
.expside{{background:color-mix(in srgb,var(--bg-2) 70%,var(--bg))}}
.exproutebox,.exppanel,.expsug{{background:var(--surface)}}
.exptot{{background:var(--surface-2)}}
.expclose{{background:var(--surface-2);color:var(--ink-2);border-color:var(--line)}}
.chip{{background:var(--surface-2);color:var(--ink-2);border-color:var(--line)}}
.chip:hover{{border-color:var(--brand);color:var(--brand)}}
.chip.on{{background:var(--brand);color:#fff;border-color:var(--brand)}}
.leaflet-container{{background:var(--bg-2)}}
.leaflet-popup-content-wrapper,.leaflet-popup-tip{{background:var(--surface);color:var(--ink)}}
.leaflet-tooltip{{background:var(--surface);color:var(--ink);border-color:var(--line)}}
.leaflet-bar a{{background:var(--surface);color:var(--ink);border-color:var(--line)}}
.leaflet-bar a:hover{{background:var(--surface-2)}}
.leaflet-control-attribution{{background:color-mix(in srgb,var(--bg) 78%,transparent)!important;
  color:var(--ink-3)}}
.leaflet-control-attribution a{{color:var(--ink-2)}}

/* footer */
.site-foot{{background:color-mix(in srgb,var(--bg) 60%,#000);border-top:1px solid var(--line)}}

/* the "rent a car for this trip" side card */
.attr-grid{{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:34px;align-items:start}}
.rentbox{{position:sticky;top:96px;background:var(--surface);border:1px solid var(--line);
  border-radius:16px;padding:22px 24px}}
.rentbox h3{{margin:0 0 8px;font-size:19px;color:var(--brand-ink)}}
.rentbox p{{margin:0 0 16px;font-size:14.5px;color:var(--ink-2);line-height:1.6}}
.rentrow{{display:flex;justify-content:space-between;align-items:baseline;gap:12px;
  font-size:14.5px;color:var(--ink-2);padding:7px 0;border-bottom:1px solid var(--line)}}
.rentrow b{{font-family:var(--mono);color:var(--ok);font-weight:700;font-size:15px}}
.rentbox .btn{{display:flex;width:100%;justify-content:center;margin-top:16px}}
.rentnote{{font-size:12.5px;color:var(--ink-3);text-align:center;margin:10px 0 0;line-height:1.5}}
.tagrow{{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}}
.maphero .wrap.wide{{max-width:var(--maxw)}}
.maphero{{padding-top:26px}}
.rentbox .btn::before{{content:"";width:16px;height:16px;flex:none;margin-inline-end:9px;
  background:currentColor;-webkit-mask:var(--ico-tel) center/contain no-repeat;
  mask:var(--ico-tel) center/contain no-repeat}}
.rentbox .btn{{align-items:center}}

/* ── photos ─────────────────────────────────────────────────────── */
.photo{{margin:0 0 22px;border-radius:14px;overflow:hidden;background:var(--surface-2);
  border:1px solid var(--line)}}
.photo img{{width:100%;height:auto;display:block;aspect-ratio:16/9;object-fit:cover}}
.photo figcaption{{font-size:12px;color:var(--ink-3);padding:8px 12px;line-height:1.4}}
.photo figcaption a{{color:var(--ink-2)}}
.hero-photo img{{aspect-ratio:21/9}}
.card-img{{display:block;margin:-20px -22px 14px;overflow:hidden}}
.card-img img{{width:100%;height:170px;object-fit:cover;display:block;
  transition:transform .35s ease}}
.card:hover .card-img img{{transform:scale(1.04)}}
.expthumb{{width:46px;height:34px;object-fit:cover;border-radius:6px;float:inline-start;
  margin-inline-end:9px}}
.exppanel .photo{{margin-bottom:16px}}

/* ── planner: styles, photos, car recommendation ────────────────── */
.chips.styles{{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:10px}}
.chip.style{{display:block;text-align:start;padding:12px 15px;border-radius:12px;line-height:1.4;
  background:var(--surface);border:1px solid var(--line)}}
.chip.style b{{display:block;font-size:15px;color:var(--brand-ink);font-weight:700;margin-bottom:3px}}
.chip.style small{{display:block;font-size:12.5px;color:var(--ink-3);line-height:1.45}}
.chip.style.on{{border-color:var(--brand);background:color-mix(in srgb,var(--brand) 12%,var(--surface))}}
.chip.style.on b{{color:var(--brand)}}
.carmode{{display:flex;flex-direction:row;gap:10px;flex-wrap:wrap;align-items:center;justify-content:flex-start}}
.tog{{display:inline-flex;align-items:center;gap:8px;background:var(--surface);border:1px solid var(--line);
  border-radius:999px;padding:9px 16px;font-size:14.5px;cursor:pointer;color:var(--ink-2)}}
.tog:has(input:checked){{border-color:var(--brand);color:var(--brand-ink);
  background:color-mix(in srgb,var(--brand) 14%,var(--surface))}}
.tog input{{accent-color:var(--brand)}}
.pstop{{display:flex;gap:14px;align-items:flex-start}}
.pstop-t{{flex:1;min-width:0}}
.carrec{{display:grid;grid-template-columns:260px 1fr;gap:22px;align-items:center;
  background:var(--surface);border:1px solid var(--line);border-radius:16px;
  padding:20px 24px;margin:0 0 26px}}
.carrec img{{width:100%;height:auto;border-radius:12px}}
.carrec-ph{{width:100%;aspect-ratio:16/10;border-radius:12px;background:var(--surface-2)}}
.carrec h3{{margin:8px 0 4px;font-size:21px;color:var(--brand-ink)}}
.carrec .rentrow:last-of-type{{border-bottom:0}}
.carrec .why{{margin:10px 0 14px;font-size:13px;color:var(--ink-3)}}
.carrec .btn{{margin-top:2px}}
/* ── account & auth ─────────────────────────────────────────────── */
.authbox{{margin-inline-start:6px}}
.notify-center{{position:relative;display:inline-flex;align-items:center}}
.notify-button{{position:relative;width:42px;height:42px;border:1px solid var(--line);border-radius:50%;background:var(--surface);color:var(--brand);cursor:pointer}}
.notify-button>span{{font-size:15px}}.notify-button>b{{position:absolute;top:-5px;right:-5px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:#e24b55;color:#fff;font:700 11px/19px var(--font)}}
.notify-pop{{position:absolute;z-index:2600;top:calc(100% + 10px);inset-inline-end:0;width:min(360px,88vw);max-height:440px;overflow:auto;padding:10px;background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:0 24px 70px rgba(0,0,0,.3)}}
.notify-head,.notify-row{{display:flex;align-items:center;justify-content:space-between;gap:10px}}.notify-head{{padding:5px 7px 10px;border-bottom:1px solid var(--line)}}
.notify-head a{{font-size:12px}}.notify-row{{padding:8px 5px;border-bottom:1px solid var(--line)}}.notify-row>a{{display:grid;min-width:0;color:var(--ink);text-decoration:none}}.notify-row small{{color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}.notify-row>button{{border:0;background:transparent;cursor:pointer}}.notify-row.muted{{opacity:.55}}
.authlink{{display:inline-flex;align-items:center;gap:8px;background:var(--surface-2);
  border:1px solid var(--line);border-radius:999px;padding:7px 14px;font:inherit;font-size:14px;
  color:var(--ink-2);cursor:pointer}}
.authlink:hover{{border-color:var(--brand);color:var(--brand);text-decoration:none}}
.ava{{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:12px;
  font-weight:700;background:var(--grad);color:var(--on-brand)}}
.authdlg{{position:fixed;inset:0;z-index:900;background:rgba(2,6,12,.72);display:grid;
  place-items:center;padding:20px;backdrop-filter:blur(3px)}}
.authcard{{position:relative;width:min(420px,100%);background:var(--surface);
  border:1px solid var(--line);border-radius:18px;padding:26px 26px 22px;
  box-shadow:0 30px 80px rgba(0,0,0,.5);max-height:92vh;overflow:auto}}
.authcard h3{{margin:0 0 6px;font-size:22px;color:var(--brand-ink)}}
.authcard label{{display:block;font-size:13px;color:var(--ink-3);margin:0 0 10px}}
.authcard input{{width:100%;font:inherit;font-size:15px;padding:10px 12px;margin-top:4px;
  border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)}}
.authx{{position:absolute;top:12px;inset-inline-end:14px;background:var(--surface-2);
  border:1px solid var(--line);border-radius:8px;width:30px;height:30px;cursor:pointer;
  color:var(--ink-2)}}
.btn.goog{{width:100%;justify-content:center;display:flex;align-items:center;gap:10px;
  background:#fff;color:#1f2937;margin:14px 0 4px;box-shadow:none}}
.gicon{{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;
  background:#4285f4;color:#fff;font-weight:700;font-size:13px}}
.author{{display:flex;align-items:center;gap:10px;color:var(--ink-3);font-size:12.5px;margin:14px 0}}
.author::before,.author::after{{content:"";flex:1;height:1px;background:var(--line)}}
.authrow{{display:flex;gap:9px;margin:6px 0 10px}}
.authrow .btn{{flex:1;justify-content:center;display:flex}}
.autherr{{color:#fca5a5;font-size:13px;min-height:18px;margin:2px 0 6px}}
.authcard .facebook{{width:100%;margin-top:10px;background:#1877f2;color:#fff;border-color:#1877f2}}
.authcard .facebook:hover{{background:#166fe5;border-color:#166fe5}}
.fbicon{{display:inline-grid;place-items:center;width:24px;height:24px;margin-inline-end:10px;border-radius:50%;background:#fff;color:#1877f2;font:bold 21px/1 Arial,sans-serif}}
.authnote{{font-size:11.5px;color:var(--ink-3);margin:10px 0 0;line-height:1.5}}
.acchead{{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;
  background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px 20px;
  margin:0 0 22px}}
.profile-id{{display:flex;align-items:center;gap:13px;min-width:0}}
.profile-avatar{{position:relative;flex:0 0 auto;width:62px;height:62px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:var(--grad);color:var(--on-brand);font-weight:850;font-size:22px;cursor:pointer;border:2px solid color-mix(in srgb,var(--brand) 55%,#fff);box-shadow:0 8px 24px rgba(0,0,0,.3)}}
.profile-avatar img{{width:100%;height:100%;object-fit:cover;display:block}}.profile-avatar input{{position:absolute;width:1px;height:1px;opacity:0}}
.profile-avatar i{{position:absolute;inset:auto 2px 2px auto;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:var(--brand);color:#04222b;font:900 16px/1 sans-serif;border:2px solid var(--surface)}}
.profile-avatar.loading{{opacity:.55;pointer-events:none}}
.avatar-change{{display:block;margin-top:5px;padding:0;border:0;background:none;color:var(--brand-2);font:inherit;font-size:12px;font-weight:700;cursor:pointer}}
.acchead b{{display:block;color:var(--brand-ink);font-size:17px}}
.acchead span{{font-size:13.5px;color:var(--ink-3)}}
.tripcard{{background:var(--surface);border:1px solid var(--line);border-radius:14px;
  padding:16px 20px;margin:0 0 12px}}
.tripcard.done{{opacity:.72;border-inline-start:3px solid var(--ok)}}
.tripmeta b{{color:var(--brand-ink);font-size:17px;display:block}}
.tripmeta span{{font-size:13px;color:var(--ink-3);font-family:var(--mono)}}
.triprow{{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}}
.memory-upload{{cursor:pointer}}.memory-upload input{{position:absolute;inline-size:1px;block-size:1px;opacity:0}}
.memory-upload.loading{{opacity:.65;pointer-events:none}}.memory-upload.upload-error{{border-color:#ef4444;color:#fca5a5}}
.booking-box{{margin-top:1rem;padding:1rem;border:1px solid var(--line);border-radius:var(--radius);background:var(--bg2)}}
.booking-grid{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem;margin-bottom:.75rem}}
.booking-grid label{{display:grid;gap:.35rem;font-size:.78rem;color:var(--ink2)}}
.booking-grid input{{min-width:0;width:100%;height:44px;padding:.55rem .7rem;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)}}
.booking-summary{{min-height:2.5rem;margin:.25rem 0 .75rem;font-size:.82rem;line-height:1.55;color:var(--ink2)}}
.booking-success{{border-color:var(--ok)}}
.share-result{{display:flex;gap:.5rem;margin-top:.65rem}}.share-result input{{flex:1;min-width:0}}
.message-form{{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.55rem;align-items:end;margin-top:.75rem}}
.message-form label{{display:grid;gap:.3rem;font-size:.75rem;color:var(--ink2)}}.message-form textarea{{min-height:72px}}
.trip-save-form{{display:grid;grid-template-columns:minmax(130px,.7fr) minmax(190px,1.3fr) auto auto;gap:.4rem;align-items:end}}
.trip-save-form label{{display:grid;gap:.3rem;font-size:.75rem;color:var(--ink2)}}
.booking-list{{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:.7rem}}.booking-card{{display:grid;gap:.65rem;padding:1rem;border:1px solid var(--line);border-radius:14px;background:linear-gradient(145deg,var(--bg2),var(--surface-2))}}
.booking-card-head{{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem}}.booking-card-head>div{{display:grid;gap:.2rem}}.booking-card span{{font-size:.8rem;color:var(--ink2)}}.booking-status{{padding:.3rem .55rem;border-radius:999px;background:rgba(148,163,184,.12);white-space:nowrap}}.booking-status.confirmed,.booking-status.completed{{color:#5eead4;background:rgba(45,212,191,.12)}}.booking-status.cancelled{{color:#fda4af;background:rgba(244,63,94,.12)}}.booking-facts{{display:flex;gap:.8rem;padding-top:.55rem;border-top:1px solid var(--line)}}.booking-ext{{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.2rem}}
.car-review{{display:grid;gap:.55rem;padding-top:.65rem;border-top:1px solid var(--line)}}.rating-pick{{display:flex;flex-direction:row-reverse;justify-content:flex-end;width:max-content}}.rating-pick input{{position:absolute;opacity:0}}.rating-pick span{{font-size:1.45rem;color:#526173;cursor:pointer}}.rating-pick label:hover span,.rating-pick label:hover~label span,.rating-pick input:checked~span,.rating-pick label:has(input:checked)~label span{{color:#fbbf24}}.car-review textarea{{min-height:72px;resize:vertical}}.car-review [role=status]{{font-size:.8rem;color:#5eead4}}.car-review-saved{{display:grid;gap:.25rem;padding-top:.6rem;border-top:1px solid var(--line)}}.car-review-saved .stars{{color:#fbbf24;letter-spacing:2px}}.car-review-saved p{{margin:0;font-size:.82rem;color:var(--ink2)}}
.conversation-list{{display:grid;gap:.75rem}}.conversation{{padding:.9rem;border:1px solid var(--line);border-radius:12px;background:var(--bg2)}}
.message-list{{display:grid;gap:.35rem;margin:.65rem 0;max-height:280px;overflow:auto}}.message{{width:fit-content;max-width:82%;margin:0;padding:.5rem .7rem;border-radius:10px;background:var(--bg)}}
.message.mine{{justify-self:end;background:rgba(45,212,191,.13);border:1px solid rgba(45,212,191,.28)}}.conversation form{{display:grid;grid-template-columns:1fr auto;gap:.45rem;align-items:end}}.conversation textarea{{min-height:54px}}
@media(max-width:640px){{.booking-grid{{grid-template-columns:1fr}}.booking-box .btn{{width:100%}}}}
.memory-strip{{flex-basis:100%;display:flex;gap:7px;overflow:auto;padding-top:5px}}
.memory-strip img{{width:72px;height:54px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}}
.accjournal{{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:18px 0}}
.journal-section{{padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}}
.journal-section h2{{font-size:17px;margin:0 0 10px}}.visit-history{{display:grid;gap:6px;max-height:250px;overflow:auto}}
.visit-history div{{display:grid;grid-template-columns:100px 1fr;gap:10px;padding:8px;border-radius:9px;background:var(--surface-2)}}
.visit-history time{{font:12px var(--mono);color:var(--ink-2)}}.visit-history b{{font-size:13px;text-transform:capitalize}}
.my-reviews{{display:grid;gap:8px;max-height:250px;overflow:auto}}.my-reviews article{{padding:9px;border-radius:9px;background:var(--surface-2)}}
.my-reviews article p{{font-size:13px;margin:5px 0}}.my-reviews article img{{width:64px;height:48px;object-fit:cover;border-radius:7px}}
.reviewform fieldset{{border:0;padding:0;margin:0 0 14px}}.reviewform legend{{font-size:13px;color:var(--ink-2);margin-bottom:7px}}
.rating-pick{{display:flex;gap:6px;flex-wrap:wrap}}.rating-pick label{{margin:0}}.rating-pick input{{position:absolute;opacity:0}}
.rating-pick span{{display:block;padding:8px 11px;border:1px solid var(--line);border-radius:10px;color:#fbbf24;cursor:pointer}}
.rating-pick input:checked+span{{background:rgba(251,191,36,.12);border-color:#fbbf24}}
.reviewform textarea{{width:100%;min-height:120px;margin-top:6px;padding:11px 13px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:inherit;resize:vertical}}
@media(max-width:720px){{.accjournal{{grid-template-columns:1fr}}}}
.btn.sm.ghost{{padding:7px 13px}}
.btn.wa{{background:#1faa53;color:#fff;box-shadow:0 6px 20px rgba(31,170,83,.25)}}
.btn.wa:hover{{filter:brightness(1.08)}}
.rentbox .btn.wa{{display:flex;width:100%;justify-content:center;margin-top:9px}}
.cform{{max-width:640px;background:var(--surface);border:1px solid var(--line);
  border-radius:16px;padding:24px 26px}}
.cform label{{display:block;font-size:13.5px;color:var(--ink-3);margin:0 0 14px}}
.cform input,.cform textarea{{width:100%;font:inherit;font-size:15px;padding:11px 13px;
  margin-top:5px;border:1px solid var(--line);border-radius:10px;background:var(--bg);
  color:var(--ink)}}
.cf2{{display:grid;grid-template-columns:1fr 1fr;gap:14px}}
@media(max-width:600px){{ .cf2{{grid-template-columns:1fr}} }}
.fok{{color:var(--ok);text-align:start;font-size:14.5px}}

.expdate{{display:inline-flex;align-items:center;gap:7px;font-size:13px;color:var(--ink-3)}}
.expdate input{{font:inherit;font-size:14px;padding:7px 10px;border:1px solid var(--line);
  border-radius:9px;background:var(--bg);color:var(--ink)}}
.expfind{{padding:9px 11px;border-bottom:1px solid var(--line);background:var(--surface);min-height:0}}
.expfindrow{{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:7px}}
.expfindrow .btn{{padding:7px 10px;font-size:12.5px}}
.expfindrow .btn.on{{border-color:var(--accent);color:var(--brand-ink);
  background:color-mix(in srgb,var(--accent) 18%,var(--surface))}}
.expmodes{{display:flex;gap:6px;margin-bottom:6px}}
.tog.sm{{padding:6px 12px;font-size:13px}}
.expnear{{margin-top:7px;font-size:13px;max-height:210px;overflow:auto}}
.travel-workspace[data-mode="explore"] .expfind,
.travel-workspace[data-mode="planner"] .expfind{{display:flex;flex-direction:column;flex:1;min-height:0}}
.travel-workspace[data-mode="explore"] .expnear,
.travel-workspace[data-mode="planner"] .expnear{{flex:1;min-height:0;max-height:none}}
.travel-workspace[data-mode="explore"] .suggest-list,
.travel-workspace[data-mode="planner"] .suggest-list{{padding-bottom:8px}}
.expmap.drawing{{cursor:crosshair}}
.stars{{display:inline-flex;align-items:baseline;gap:7px;white-space:nowrap}}
.stars i{{font-style:normal;color:#fbbf24;letter-spacing:2px;font-size:16px}}
.stars b{{font-family:var(--mono);font-size:13.5px;color:var(--ink-2);font-weight:600}}
.stars.sm i{{font-size:13px;letter-spacing:1px}}
.stars.sm b{{font-size:12px}}
.card .stars.sm{{display:flex;margin:8px 0 2px}}
.gallery{{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;
  margin:24px 0 6px}}
.gph{{margin:0;border-radius:12px;overflow:hidden;background:var(--surface-2);
  border:1px solid var(--line)}}
.gph img{{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;
  transition:transform .35s ease}}
.gph:hover img{{transform:scale(1.05)}}
.gph figcaption{{font-size:10.5px;color:var(--ink-3);padding:5px 9px;line-height:1.35}}
.gph figcaption a{{color:var(--ink-3)}}
.gkind{{display:inline-block;font-weight:600;font-size:10px;letter-spacing:.02em;padding:1px 6px;border-radius:6px;margin-inline-end:4px;background:var(--surface-3,#eee);color:var(--ink-2)}}
.gkind-illustration{{background:#fff4d6;color:#7a5200}}
.gkind-drawing{{background:#e8f1ff;color:#1d4f91}}
.galstrip{{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 14px}}
.galstrip img{{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;display:block}}
.numpin b{{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;
  background:#2dd4bf;color:#04222b;font-size:12px;font-weight:800;border:2px solid #fff;
  box-shadow:0 2px 8px rgba(0,0,0,.4)}}
.numpin.blue b{{background:#38bdf8}}
.numpin.tour-stop b{{width:30px;height:30px;font-size:13px;background:#0f8f98;color:#fff;
  border:3px solid #fff;box-shadow:0 0 0 4px rgba(15,143,152,.2),0 5px 14px rgba(0,0,0,.28)}}
.wpbtns{{display:inline-flex;gap:4px;margin-inline-start:8px}}
.wpbtns button{{border:1px solid var(--line);background:var(--surface-2);
  color:var(--ink-2);border-radius:6px;width:24px;height:24px;cursor:pointer;font-size:12px;
  line-height:1}}
.wpbtns button:hover{{border-color:var(--brand);color:var(--brand)}}
.paddbtn{{border:1px solid var(--line);background:var(--surface-2);color:var(--ok);
  border-radius:6px;width:22px;height:22px;cursor:pointer;font-size:13px;line-height:1;
  vertical-align:middle}}
.paddbtn:hover{{border-color:var(--ok)}}
.psum{{font-size:16px;color:var(--ink-2);background:var(--surface);border:1px solid var(--line);
  border-inline-start:3px solid var(--brand);border-radius:10px;padding:13px 17px;margin:0 0 22px}}
.pstay{{display:block;margin-top:6px;font-size:13.5px}}
.pstay a{{color:var(--brand-2)}}
.pstay small{{color:var(--ink-3);font-size:11px;display:block;margin-top:2px}}
.wx{{display:inline-flex;align-items:baseline;gap:4px;font-family:var(--mono);font-size:14px;
  color:var(--brand-ink);white-space:nowrap}}
.wx small{{color:var(--ink-3);font-size:12px}}
.wxr{{color:#7dd3fc;font-size:12px}}
.wxbox{{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--surface-2);
  border:1px solid var(--line);border-radius:10px;padding:9px 13px;margin:0 0 14px;font-size:13.5px}}
.wxbox b{{color:var(--ink-3);font-weight:600;font-size:12.5px}}
.wxbox small{{color:var(--ink-3);font-size:11.5px;margin-inline-start:auto}}
.wxrow{{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px;font-size:13px}}
.wxrow b{{color:var(--ink-3);font-size:12.5px;font-weight:600;width:100%}}
.wxcell{{background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:4px 9px}}
.wxrow small{{color:var(--ink-3);font-size:11.5px;width:100%}}
.map-weather-symbol{{background:transparent!important;border:0!important}}
.map-weather-symbol span{{display:grid;place-items:center;width:42px;height:42px;font-size:30px;line-height:1;
  opacity:.30;filter:saturate(.72) drop-shadow(0 1px 2px rgba(3,12,22,.32));transform:translateZ(0);user-select:none}}
@media (max-width:760px){{.map-weather-symbol span{{width:36px;height:36px;font-size:25px;opacity:.27}}}}
.pwx{{display:inline-flex;gap:6px;align-items:center;margin-inline-start:10px}}
@media(max-width:760px){{
  .carrec{{grid-template-columns:1fr}}
  .card-img img{{height:140px}}
}}
.page-head .tag{{font-size:13px}}
@media(max-width:980px){{ .attr-grid{{grid-template-columns:1fr}} .rentbox{{position:static}} }}
/* Final compact scale overrides for extended travel/planner components. */
.logo{{font-size:18px}}
nav.main a{{font-size:13.5px;padding:6px 9px}}
.head-in{{padding-block:9px}}
.psum{{font-size:14px;padding:10px 14px}}
.carrec h3,.rentbox h3{{font-size:17px}}
.rentrow,.attr-facts,.route-meta,.timeline{{font-size:13.5px}}
.explorer h2,.maphero h2{{font-size:22px}}
.map-sub,.rentbox p{{font-size:14px}}
.card-title{{font-size:16px}}
.card-text{{font-size:13.5px}}
@media(max-width:760px){{
  /* Hardcoding this undoes the base_font_size token and drops mobile body
     text two steps below the 16px floor. Read the token. */
  body{{font-size:{d['base_font_size']}px}}
  h1{{font-size:26px}}
  .page-head .lead{{font-size:15px}}
  .sec{{padding:30px 0}}
}}
/* Account experience — compact travel dashboard */
.head-in{{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:18px}}
nav.main{{justify-self:start;min-width:0;margin-inline-start:0}}
.head-actions{{display:flex;align-items:center;gap:10px;justify-self:end}}
.authbox{{margin-inline-start:0;justify-self:end;flex:none}}
.authlink{{min-height:40px;border-color:color-mix(in srgb,var(--brand) 32%,var(--line));font-weight:650;
  color:var(--brand-ink);box-shadow:0 8px 24px rgba(0,0,0,.18);white-space:nowrap}}
.authlink:hover{{background:color-mix(in srgb,var(--brand) 12%,var(--surface-2))}}
.auth-user-icon{{width:17px;height:17px;border:1.8px solid currentColor;border-radius:50%;position:relative}}
.auth-user-icon::after{{content:"";position:absolute;width:21px;height:10px;border:1.8px solid currentColor;
  border-bottom:0;border-radius:13px 13px 0 0;left:50%;top:15px;transform:translateX(-50%)}}
.ava{{width:30px;height:30px;overflow:hidden}}.ava img{{width:100%;height:100%;object-fit:cover;display:block}}
.authdlg{{background:rgba(2,8,16,.78);backdrop-filter:blur(10px)}}
body.auth-open{{overflow:hidden}}
.authcard{{width:min(440px,100%);background:linear-gradient(180deg,#101a28,#0b141f);
  border:1px solid rgba(148,163,184,.18);border-radius:22px;padding:30px 32px 26px;
  box-shadow:0 32px 90px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.03);max-height:calc(100dvh - 32px)}}
.authbrand{{width:112px;height:62px;border-radius:14px;background:transparent;display:grid;place-items:center;
  margin-bottom:18px;box-shadow:0 10px 28px color-mix(in srgb,var(--brand) 30%,transparent)}}
.authbrand span{{font-weight:850;font-size:14px;color:#04222b}}.authbrand img{{display:block;width:108px;height:58px;object-fit:contain}}
.authcard h3{{font-size:24px;line-height:1.25;color:#f4f8fc}}
.authcard .pshort{{font-size:14px;line-height:1.65;margin-bottom:18px}}
.authcard input{{height:48px;padding:11px 13px;margin-top:6px;border-radius:12px;background:var(--bg);color:var(--ink);transition:.18s ease}}
.authcard input:focus{{outline:0;border-color:var(--brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 22%,transparent)}}
.authx{{width:40px;height:40px;border-radius:11px}}
.btn.goog{{min-height:48px;margin-top:0;border:1px solid #d6dce4}}
.btn.goog:hover{{filter:none;background:#f5f7fa}}
.btn.goog:disabled{{opacity:.65;cursor:wait}}
.gicon,.gicon svg{{width:21px;height:21px;display:block;flex:none}}
.authrow{{margin-top:10px}}
.autherr{{display:none;min-height:0;color:#fecaca;background:rgba(239,68,68,.1);border:1px solid rgba(248,113,113,.25);
  border-radius:10px;line-height:1.5;padding:9px 11px;margin:6px 0}}
.autherr.show{{display:block}}
.authsignup{{font-size:13px;color:var(--ink-3);margin:14px 0 0;text-align:center}}
.authsignup .lnk{{font-weight:700;color:var(--brand-2)}}
.account-sec{{padding-top:26px}}
.page-account .page-head{{text-align:center;padding-top:34px}}
.page-account .page-head h1{{font-size:clamp(27px,3vw,36px);margin-bottom:10px}}
.page-account .page-head .lead{{font-size:15px;margin-inline:auto}}
.account-shell{{max-width:760px;margin:0 auto}}
.account-empty{{min-height:clamp(330px,48vh,500px);display:flex;flex-direction:column;align-items:center;
  justify-content:center;text-align:center;padding:46px 28px;background:radial-gradient(circle at 50% 0%,rgba(34,184,214,.12),transparent 48%),var(--surface);
  border:1px solid var(--line);border-radius:22px;box-shadow:0 26px 70px rgba(0,0,0,.2)}}
.account-orbit{{width:70px;height:70px;border:1px solid rgba(56,189,248,.35);border-radius:50%;display:grid;
  place-items:center;margin-bottom:20px;box-shadow:inset 0 0 28px rgba(34,184,214,.1),0 0 35px rgba(34,184,214,.08)}}
.account-orbit span{{width:24px;height:30px;border:2px solid var(--brand-2);border-radius:5px;position:relative}}
.account-orbit span::after{{content:"";position:absolute;width:9px;height:9px;border-inline-end:2px solid var(--accent);
  border-bottom:2px solid var(--accent);transform:rotate(45deg);inset-inline-start:5px;top:6px}}
.account-eyebrow{{font-size:11px!important;letter-spacing:.16em;text-transform:uppercase;color:var(--brand-2)!important;margin-bottom:8px!important}}
.account-empty h2{{font-size:23px;margin:0 0 10px}}
.account-empty>p{{font-size:14.5px;color:var(--ink-2);max-width:500px;margin:0 auto 22px}}
.account-actions{{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}}
.account-actions .btn{{min-width:150px}}
/* Explorer place selection and real grouped map markers */
.suggest-list,.cluster-list{{display:grid;gap:6px}}
.place-choice{{display:grid;grid-template-columns:22px 50px minmax(0,1fr);gap:8px;align-items:center;
  min-height:60px;padding:6px;border:1px solid transparent;border-radius:10px;cursor:pointer;
  background:color-mix(in srgb,var(--surface) 82%,transparent);transition:border-color .16s,background .16s}}
.place-choice:hover{{background:var(--surface-2);border-color:var(--line)}}
.place-choice:has(input:checked){{border-color:color-mix(in srgb,var(--accent) 70%,var(--line));
  background:color-mix(in srgb,var(--accent) 9%,var(--surface))}}
.place-choice input{{width:19px;height:19px;accent-color:var(--accent);cursor:pointer}}
.place-choice img,.place-ph{{width:50px;height:38px;object-fit:cover;border-radius:7px;background:var(--surface-2);display:block}}
.place-thumb{{padding:0;border:0;background:none;border-radius:7px;cursor:pointer;line-height:0;flex:none}}
.place-thumb:hover img,.place-thumb:focus-visible img{{outline:2px solid var(--accent);outline-offset:1px}}
.place-thumb:focus-visible{{outline:none}}
.route-toggle.on{{background:var(--brand);color:var(--on-brand);border-color:var(--brand)}}
.place-copy{{min-width:0;display:block}}
.place-copy .lnk{{display:block;font-size:12.5px;line-height:1.3;font-weight:650;text-decoration:none;
  white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}}
.place-line{{display:block;font-size:10.5px;line-height:1.3;color:var(--ink-3);margin-top:2px}}
.place-rating{{display:flex;align-items:center;gap:5px;font-size:11.5px;line-height:1.2;margin-top:3px}}
.place-rating i{{font-style:normal;color:#fbbf24;letter-spacing:.02em}}
.place-rating b{{font-family:var(--mono);color:var(--ink-2)}}
.visited-mini{{grid-column:3;border:0;background:transparent;color:var(--ink-2);padding:2px 0;text-align:start;
  font:600 11px/1.25 var(--sans);cursor:pointer}}
.visited-mini:hover,.visited-mini.on{{color:#9ca3af;text-decoration:underline}}
.visited-toggle.on{{background:#475569!important;border-color:#64748b!important;color:#f1f5f9!important}}
.cluster-intro{{font-size:13px;color:var(--ink-3);margin:0 0 12px}}
.exppanel.group-panel{{width:min(390px,94%)}}
.placecluster{{background:transparent!important;border:0!important}}
.placecluster b{{display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:#2dd4bf;
  color:#04222b;font-size:17px;font-weight:850;border:4px solid #fff;box-shadow:0 0 0 5px rgba(45,212,191,.24),0 7px 22px rgba(0,0,0,.38);cursor:pointer}}
.placecluster.single b{{width:44px;height:44px;font-size:16px;background:#38bdf8;box-shadow:0 0 0 4px rgba(56,189,248,.22),0 6px 18px rgba(0,0,0,.34)}}
.placecluster.visited b{{background:#788493!important;color:#f8fafc!important;box-shadow:0 0 0 3px rgba(120,132,147,.2),0 4px 12px rgba(0,0,0,.3)!important}}
.mapcluster{{background:transparent!important;border:0!important}}
.mapcluster b{{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:#20c9bd;
  color:#032b35;font-size:17px;font-weight:900;border:4px solid #fff;box-shadow:0 0 0 6px rgba(32,201,189,.25),0 9px 28px rgba(0,0,0,.4);cursor:zoom-in}}
.mapcluster.visited b{{background:#7b8795;color:#fff;box-shadow:0 0 0 6px rgba(123,135,149,.22),0 9px 28px rgba(0,0,0,.35)}}
/* Progressive disclosure from the 100-scenario UX review. */
.expfilters{{position:relative;flex:0 0 auto}}
.expfilters>summary{{height:40px;display:flex;align-items:center;padding:7px 12px;border:1px solid var(--line);
  border-radius:10px;background:var(--surface-2);color:var(--ink-2);font-size:13px;font-weight:650;cursor:pointer;list-style:none;white-space:nowrap}}
.expfilters>summary::-webkit-details-marker{{display:none}}
.expfilters>summary::after{{content:"⌄";margin-inline-start:8px;color:var(--ink-3)}}
.expfilters[open]>summary{{border-color:color-mix(in srgb,var(--brand) 65%,var(--line));color:var(--brand-ink)}}
.expfilters-pop{{position:absolute;z-index:950;inset-block-start:calc(100% + 8px);inset-inline-end:0;width:min(330px,90vw);
  display:grid;gap:8px;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--surface);box-shadow:0 20px 55px rgba(0,0,0,.45)}}
.expfilters-pop select,.expfilters-pop input{{width:100%;min-width:0}}
.expfilters-pop .expdate{{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:8px}}
.home-more-wrap{{padding:18px 0 40px;border-top:1px solid var(--line)}}
.home-more{{border:1px solid var(--line);border-radius:16px;background:var(--surface);overflow:hidden}}
.home-more>summary{{display:flex;align-items:center;justify-content:space-between;min-height:56px;padding:14px 18px;
  color:var(--brand-ink);font-size:14px;font-weight:750;cursor:pointer;list-style:none}}
.home-more>summary::-webkit-details-marker{{display:none}}
.home-more>summary::after{{content:"+";display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--surface-2);font-size:19px}}
.home-more[open]>summary::after{{content:"−"}}
.home-more-facts{{margin:0 18px 8px;padding:14px 0!important}}
.home-more>.sec{{padding:28px 0}}
.home-more>.sec>.wrap{{padding-inline:18px}}
.hp{{display:none!important}}
.booking-dialog{{position:fixed;inset:0;z-index:9998;display:grid;place-items:center;padding:18px;background:rgba(2,8,16,.8);backdrop-filter:blur(10px)}}
.booking-dialog[hidden],.booking-dialog [hidden]{{display:none!important}}
/* html,body თავად scroll-კონტეინერებია (overflow-x), ამიტომ ორივე იკეტება. */
html.booking-open,body.booking-open{{overflow:hidden}}
.booking-modal-card{{position:relative;width:min(560px,100%);max-height:calc(100vh - 36px);max-height:calc(100dvh - 36px);overflow:auto;overscroll-behavior:contain;scroll-padding:16px 0 96px;padding:28px 28px 0;border:1px solid var(--line);border-radius:22px;background:var(--surface);box-shadow:0 32px 90px rgba(0,0,0,.34)}}
.booking-close{{position:absolute;inset-block-start:14px;inset-inline-end:14px;width:44px;height:44px;border:1px solid var(--line);border-radius:11px;background:var(--surface-2);color:var(--muted);font-size:25px;line-height:1;cursor:pointer}}
.booking-brand{{display:flex;align-items:center;min-height:30px;margin-bottom:15px;padding-inline-end:52px;font-weight:700}}
.booking-brand img{{width:auto;height:30px;display:block}}
.inquiry-mini{{margin:0;padding:0;background:transparent}}
.inquiry-mini h2{{font-size:24px;line-height:1.25;margin:0 0 6px}}
.booking-lead{{max-width:440px;margin:0 0 16px;color:var(--muted);font-size:13px;line-height:1.55}}
.booking-choice{{display:grid;gap:2px;margin:0 0 14px;padding:10px 12px;border:1px solid rgba(45,212,191,.28);border-radius:12px;background:rgba(45,212,191,.08)}}
.booking-off{{margin:0 0 14px;padding:10px 12px;border:1px solid var(--line);border-inline-start:4px solid #b3261e;border-radius:12px;color:var(--ink);font-size:15px;font-weight:600;line-height:1.45}}
.booking-choice small{{color:var(--muted);font-size:11px}}.booking-choice strong{{font-size:14px;color:var(--ink)}}
.inquiry-grid{{display:grid;grid-template-columns:1fr 1fr;gap:11px}}
.inquiry-grid label{{display:grid;gap:5px;font-size:12px;color:var(--muted)}}
/* 16px: უფრო პატარა ველზე შეხებისას iOS გვერდს ადიდებს. */
.inquiry-grid input,.inquiry-grid textarea{{width:100%;min-width:0;padding:10px 12px;border:1px solid var(--line);border-radius:11px;background:var(--bg);color:var(--ink);font:inherit;font-size:16px}}
[dir=rtl] .inquiry-grid input[dir=ltr]{{text-align:right}}
.inquiry-grid [aria-invalid=true]{{border-color:#c0392b}}
.inquiry-field{{display:grid;gap:5px;align-content:start;min-width:0}}
.inquiry-err{{color:#b3261e;font-size:13px;line-height:1.35}}.inquiry-err:empty{{display:none}}
.inquiry-quote{{grid-column:1/-1;margin:0;font-size:14px;line-height:1.5;color:var(--ink);font-weight:600}}.inquiry-quote:empty{{display:none}}
.inquiry-grid .inquiry-note{{grid-column:1/-1;margin:0!important}}
.inquiry-grid input::placeholder,.inquiry-grid textarea::placeholder{{color:var(--ink-3)}}
.inquiry-grid input:focus-visible,.inquiry-grid textarea:focus-visible{{outline:2px solid var(--accent);outline-offset:1px;border-color:var(--accent)}}
.inquiry-grid input{{height:46px}}.inquiry-grid textarea{{resize:vertical;min-height:68px}}
.inquiry-notes{{grid-column:1/-1}}
.inquiry-grid .inquiry-driver{{display:flex;align-items:center;gap:9px;font-size:14px;color:var(--ink-2);min-height:44px}}
.inquiry-grid .inquiry-driver input{{width:22px;height:22px;flex:none;padding:0;border-radius:5px;accent-color:var(--accent)}}
.inquiry-way{{display:grid;grid-template-columns:1fr 1fr;gap:8px;min-width:0;margin:0;padding:0;border:0}}
.inquiry-way legend{{padding:0 0 5px;font-size:12px;color:var(--muted)}}
.inquiry-grid .inquiry-way label{{display:flex;align-items:center;gap:8px;min-width:0;min-height:46px;padding:6px 10px;border:1px solid var(--line);border-radius:11px;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.25;cursor:pointer}}
.inquiry-grid .inquiry-way label:has(input:checked){{border-color:var(--accent)}}
.inquiry-grid .inquiry-way input{{width:20px;height:20px;flex:none;padding:0;accent-color:var(--accent)}}
.inquiry-way p{{grid-column:1/-1;margin:0;color:var(--ink);font-size:14px;line-height:1.45;font-weight:600}}
/* გაგზავნის ღილაკი, სტატუსი და ჩავარდნის შემდეგი ნაბიჯი ფურცლის ქვედა კიდეს
   ეკვრის — ფორმა მათ ქვეშ იძვრის და ისინი ყოველთვის ჩანს. */
.inquiry-foot{{position:sticky;bottom:0;z-index:2;margin:14px -28px 0;padding:10px 28px 18px;background:var(--surface);border-top:1px solid var(--line)}}
.inquiry-actions,.inquiry-fail{{display:flex;gap:10px}}.inquiry-fail{{margin-bottom:10px}}
.inquiry-foot .btn,.booking-done .btn{{display:flex;align-items:center;justify-content:center;flex:1 1 0;min-width:0;min-height:48px;padding:8px 10px;font-size:15px;line-height:1.2;text-align:center}}
.inquiry-foot .inquiry-fail a[href^="tel:"]{{display:flex;flex:0 0 auto;white-space:nowrap}}
.inquiry-actions .btn[type=submit]{{flex-grow:1.6;font-size:16px}}
.inquiry-status{{margin:0 0 9px;color:var(--ink);font-size:14px;line-height:1.45}}.inquiry-status:empty{{display:none}}
.booking-done{{display:grid;justify-items:center;gap:12px;padding:8px 0 28px;text-align:center;outline:0}}
.booking-done-mark{{display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:#1faa53;color:#fff;font-size:34px;line-height:1}}
.booking-done .booking-done-text{{text-align:center;margin:0;max-width:400px;font-size:18px;line-height:1.45;font-weight:600;color:var(--ink)}}
.booking-done-info{{display:grid;gap:3px;margin:0;color:var(--ink-2);font-size:15px}}
.booking-done .btn{{width:100%}}
.car-actions{{display:flex;align-items:center;gap:10px}}.book-car-link{{border:0;padding:0;background:none;color:var(--accent);font:inherit;font-size:12px;font-weight:750;cursor:pointer}}
.booking-hero-cta{{margin-top:8px}}
@media(max-width:600px){{.booking-dialog{{place-items:end center;padding:0}}.booking-modal-card{{width:100%;max-height:92vh;max-height:92dvh;padding:18px 18px 0;border-radius:22px 22px 0 0}}.booking-close{{inset-block-start:11px}}.inquiry-grid{{grid-template-columns:1fr}}.inquiry-notes{{grid-column:auto}}.inquiry-foot{{margin-inline:-18px;padding:10px 18px calc(12px + env(safe-area-inset-bottom))}}.booking-done{{padding-bottom:calc(20px + env(safe-area-inset-bottom))}}}}
#expgeo.approx{{border-color:#f59e0b;color:#fbbf24}}
.corner-tools{{position:fixed;inset-block-start:14px;inset-inline-end:18px;z-index:72;display:flex;align-items:center;gap:9px}}
.corner-tools .corner-langs{{display:flex!important;width:auto;border:1px solid var(--line);padding:3px;background:rgba(11,20,31,.94);backdrop-filter:blur(10px);box-shadow:0 10px 34px rgba(0,0,0,.28)}}
.corner-tools .corner-langs a{{min-width:35px;padding:6px 8px;text-align:center;font-size:11px}}
.corner-tools .authbox{{position:static!important;inset:auto!important;width:auto!important}}
.corner-tools .authlink{{width:auto!important;min-width:44px;background:rgba(11,20,31,.94);backdrop-filter:blur(10px);box-shadow:0 10px 34px rgba(0,0,0,.32)}}
.app-download{{position:relative}}
.app-download summary{{list-style:none;display:flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:0 13px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--ink);font-size:12px;font-weight:750;cursor:pointer}}
.app-download summary::-webkit-details-marker{{display:none}}
.app-download-icon{{display:grid;place-items:center;width:22px;height:22px;border-radius:7px;background:var(--accent);color:#fff;font-size:16px;line-height:1}}
.app-download-menu{{position:absolute;inset-block-start:calc(100% + 8px);inset-inline-end:0;width:240px;padding:7px;border:1px solid var(--line);border-radius:14px;background:var(--surface);box-shadow:0 18px 45px rgba(0,0,0,.18)}}
.app-download-menu a,.app-download-menu button{{display:grid;width:100%;gap:2px;padding:10px 11px;border:0;border-radius:10px;background:transparent;color:var(--ink);text-align:start;text-decoration:none;font:inherit;cursor:pointer}}
.app-download-menu a:hover,.app-download-menu button:hover{{background:var(--soft)}}
.app-download-menu b{{font-size:12px}}.app-download-menu small{{color:var(--muted);font-size:10px}}
.expnear{{padding-inline-end:3px}}
.maphero+section.sec{{padding:22px 0}}
.maphero+section.sec .hero-facts{{padding-top:14px;gap:8px}}
.maphero+section.sec .hero-facts div{{padding:10px 12px}}
.maphero+section.sec .hero-facts b{{font-size:18px}}
.maphero+section.sec .hero-facts span{{font-size:12px}}
@media(max-width:1000px){{.head-tel,.langs{{display:none}}}}
@media(max-width:760px){{
  .corner-tools{{inset-block-start:9px;inset-inline-end:10px;gap:6px}}
  .corner-tools .corner-langs{{max-width:156px;overflow-x:auto;scrollbar-width:none}}
  .corner-tools .corner-langs::-webkit-scrollbar{{display:none}}
  .corner-tools .corner-langs a{{min-width:31px;padding:6px 5px;font-size:10px}}
  .corner-tools .authtext{{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}
  .corner-tools .authlink{{width:42px!important;min-width:42px;padding:0}}
  .app-download summary{{width:42px;min-width:42px;padding:0}}
  .app-download-text{{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}
  .head-in{{grid-template-columns:auto minmax(0,1fr) auto;gap:10px;padding-inline:14px}}
  nav.main{{overflow:hidden}}
  nav.main ul>li:not(.nav-more){{display:none}}
  nav.main{{justify-self:end}}
  nav.main ul{{justify-content:flex-end}}
  .authlink{{width:42px;height:42px;padding:0;justify-content:center}}
  .authtext{{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}
  .account-empty{{padding:36px 20px;min-height:360px}}
}}
@media(max-width:520px){{
  .authdlg{{place-items:end center;padding:0}}
  .authcard{{width:100%;max-height:94dvh;border-radius:22px 22px 0 0;padding:24px 20px calc(20px + env(safe-area-inset-bottom))}}
  .authbrand{{width:96px;height:54px;margin-bottom:14px}}.authbrand img{{width:92px;height:50px}}
}}

/* community */
.interest-grid{{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}}
.interest-card{{min-height:112px;padding:18px;border-radius:16px;border:1px solid var(--line);background:var(--surface);
  color:var(--ink);display:flex;flex-direction:column;justify-content:space-between;text-decoration:none}}
.interest-card:hover{{border-color:var(--brand);transform:translateY(-2px)}}
.interest-card span{{width:38px;height:38px;border-radius:12px;background:var(--grad)}}
.interest-card b{{font-size:15px}}
.community-tabs{{display:flex;gap:6px;padding:5px;margin:0 0 14px;border:1px solid var(--line);border-radius:13px;width:max-content;background:var(--bg-2)}}
.community-tabs button{{border:0;border-radius:9px;background:transparent;color:var(--ink-3);padding:9px 14px;font:700 13px/1 inherit;cursor:pointer}}
.community-tabs button.on{{background:var(--surface-2);color:var(--ink)}}
.community-app{{min-height:240px}}
.community-head{{display:flex;align-items:center;justify-content:space-between}}
.social-form{{display:grid;grid-template-columns:minmax(160px,1fr) minmax(130px,.55fr) auto;gap:8px;margin:0 0 16px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}}
.social-form h3{{grid-column:1/-1;margin:0 0 4px;font-size:17px}}
.social-form input,.social-form select,.social-form textarea{{min-height:42px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);padding:9px 11px;font:inherit}}
.social-form textarea,.social-form label{{grid-column:1/-1}}
#community-list{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}}
.social-card{{padding:15px;border:1px solid var(--line);border-radius:14px;background:var(--surface);display:flex;flex-direction:column;gap:7px}}
.social-card p{{margin:0;color:var(--ink-2);font-size:13px;line-height:1.55}}
.social-card small{{color:var(--ink-3)}}
.review-card img{{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px}}
.stars{{color:#f6b81a!important;letter-spacing:2px}}
@media(max-width:820px){{.interest-grid,#community-list{{grid-template-columns:repeat(2,minmax(0,1fr))}}.social-form{{grid-template-columns:1fr}}}}
@media(max-width:520px){{.interest-grid,#community-list{{grid-template-columns:1fr}}.community-tabs{{width:100%;overflow:auto}}}}
@media(prefers-reduced-motion:reduce){{*{{scroll-behavior:auto!important;transition:none!important}}}}
/* Planner: one-line controls, maximum map workspace */
.page-planner .page-head{{padding:18px 0 4px}}
.page-planner .page-head h1{{font-size:26px;margin-bottom:6px}}
.page-planner .page-head .lead{{font-size:14px;line-height:1.45;max-width:100ch}}
.planner-controls{{padding:12px 0!important;border-bottom:0}}
.planner-toolbar{{display:grid;grid-template-columns:minmax(180px,1.5fr) minmax(245px,1.4fr) 126px 126px minmax(155px,1fr) minmax(150px,1fr) auto auto;
  grid-auto-rows:max-content;align-content:start;align-items:end;gap:8px;padding:10px 12px 6px;margin:0;overflow:visible;border-radius:14px}}
.planner-toolbar>.pf{{min-width:0;gap:3px}}
.planner-toolbar>.pf:first-child{{min-width:0}}
.planner-toolbar .pf label{{font-size:11px;white-space:nowrap;color:var(--ink-3)}}
.planner-toolbar .pf select{{height:38px;min-width:112px;padding:6px 9px;font-size:13px;border-radius:9px}}
.planner-toolbar .start-field input{{width:100%;height:38px;min-width:180px;padding:6px 10px;border:1px solid var(--line);
  border-radius:9px;background:var(--bg);color:var(--ink);font:600 13px/1 var(--font)}}
.date-pair{{display:flex;gap:5px}}
.date-pair input{{height:38px;width:132px;padding:6px 8px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--ink);font:600 12px/1 inherit}}
.derived-month,.tour-purpose-field,.secondary-planner-field,.planner-toolbar>.pf-check{{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important}}
.planner-toolbar .carmode{{min-width:0!important}}
.planner-toolbar .carmode{{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}}
.planner-toolbar .carmode .tog{{height:38px!important;padding:5px 7px!important;justify-content:center;font-size:10.5px!important}}
.planner-toolbar .carmode>select{{display:none!important}}
.standard-launch{{display:flex;justify-content:flex-start;margin:0 0 6px}}
.standard-launch .btn{{height:38px;width:auto;padding:7px 14px;white-space:nowrap}}
.standard-launch .btn span:not(:empty)::before{{content:" ("}}.standard-launch .btn span:not(:empty)::after{{content:")"}}
.standard-modal{{position:fixed;z-index:2500;inset:0;display:grid;place-items:center;padding:24px;background:rgba(2,8,16,.78);backdrop-filter:blur(9px)}}
.standard-modal[hidden]{{display:none}}
.standard-dialog{{position:relative;width:min(920px,94vw);max-height:min(720px,88dvh);overflow:auto;padding:22px;background:linear-gradient(180deg,var(--surface),var(--bg));border:1px solid var(--line);border-radius:20px;box-shadow:0 30px 90px #0009}}
.standard-close{{position:absolute;inset-inline-end:14px;top:14px;width:40px;height:40px;border:1px solid var(--line);border-radius:11px;background:var(--surface-2);color:var(--ink-2);cursor:pointer}}
.standard-dialog-head{{display:grid;grid-template-columns:1fr minmax(180px,240px);align-items:end;gap:14px;margin:0 50px 18px 0}}
.standard-dialog-head h3{{margin:0;font-size:22px}}.standard-dialog-head label{{font-size:11px;color:var(--ink-3)}}
.standard-dialog-head select{{display:block;width:100%;height:40px;margin-top:5px}}
.standard-head{{display:flex;align-items:center;gap:8px;margin-bottom:6px}}
.standard-head h3{{margin:0;font-size:13px}}
.standard-head span{{color:var(--brand);font-size:11px}}
.standard-grid{{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}}
.standard-card{{min-height:92px;display:grid;grid-template-columns:76px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px;border:1px solid var(--line);border-radius:13px;background:var(--surface-2)}}
.standard-card>img{{width:62px;height:54px;object-fit:cover;border-radius:8px}}
.standard-card:not(:has(>img)){{grid-template-columns:minmax(0,1fr) auto}}
.standard-copy{{min-width:0;display:grid;gap:2px}}
.standard-copy b{{font-size:12px;line-height:1.3}}
.standard-copy small{{font-size:10px;color:var(--ink-3)}}
.standard-meta{{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px}}
.standard-meta span{{padding:3px 6px;border-radius:999px;background:var(--surface);border:1px solid var(--line);font-size:9.5px;line-height:1.15;color:var(--ink-2)}}
.standard-copy p{{margin:0;font-size:10.5px;line-height:1.3;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.standard-card .btn{{padding:6px 8px;font-size:10.5px}}
.standard-empty{{font-size:12px;color:var(--ink-3);padding:10px}}
.planner-toolbar .carmode{{display:flex;flex-wrap:nowrap;gap:5px}}
.planner-toolbar .carmode .tog{{height:38px;padding:6px 10px;font-size:12px;white-space:nowrap}}
.planner-toolbar .pf-check{{min-width:max-content;padding-bottom:8px}}
.planner-toolbar .pf-check label{{font-size:12px;color:var(--ink-2)}}
.planner-more{{position:relative;flex:0 0 auto;min-width:max-content}}
.planner-more>summary{{height:38px;display:flex;align-items:center;padding:6px 12px;border:1px solid var(--line);
  border-radius:9px;background:var(--surface-2);font-size:12px;font-weight:650;color:var(--brand-ink);cursor:pointer;white-space:nowrap}}
.planner-more-in{{position:absolute;z-index:800;top:calc(100% + 8px);inset-inline-end:0;width:min(920px,88vw);
  max-height:62vh;overflow:auto;padding:14px;background:var(--surface);border:1px solid var(--line);
  border-radius:14px;box-shadow:0 24px 70px rgba(0,0,0,.48);display:grid;gap:12px}}
.planner-more-in .chips.styles{{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:6px}}
.planner-more-in .chip.style{{min-width:180px;padding:8px 10px}}
.planner-more-in .chip.style b{{font-size:13px}}
.planner-more-in .chip.style small{{font-size:10.5px}}
.planner-more-in .chips:not(.styles){{gap:5px}}
.planner-more-in .chip{{font-size:11.5px;padding:5px 9px}}
.planner-toolbar>.prow{{display:flex;flex-wrap:nowrap;min-width:max-content;margin:0}}
.planner-toolbar>.prow .btn{{width:auto!important;min-width:0!important;height:34px!important;min-height:34px!important;padding:5px 11px!important;border-radius:8px;font-size:11.5px;white-space:nowrap}}
.planner-toolbar>.prow{{grid-column:1/-1;width:max-content;gap:5px;align-self:end}}
.workspace-plan>.standard-launch .btn{{min-width:0;height:36px!important;padding:6px 13px!important;border-radius:9px;font-size:12px}}
.travel-workspace{{position:relative}}
.workspace-tabs{{display:inline-flex;gap:4px;margin:0 0 8px;padding:4px;background:var(--surface-2);
  border:1px solid var(--line);border-radius:12px}}
.workspace-tabs button{{min-height:34px;padding:6px 14px;border:0;border-radius:9px;background:transparent;
  color:var(--ink-3);font:700 12px/1.2 inherit;cursor:pointer}}
.workspace-tabs button.on{{color:var(--ink);background:var(--surface);box-shadow:0 1px 8px #0003}}
.workspace-plan{{display:none;margin:0}}
.travel-workspace[data-mode="planner"] .workspace-plan{{display:block}}
.travel-workspace[data-mode="planner"] .planner-toolbar{{margin:0!important;padding-bottom:6px}}
.travel-workspace[data-mode="planner"] .workspace-plan+.explorer{{margin-top:0}}
.travel-workspace[data-mode="planner"] .expbar{{min-height:0;padding-block:8px}}
.travel-workspace[data-mode="planner"] .standard-launch{{margin-bottom:4px}}
.travel-workspace[data-mode="planner"] .days-field,
.travel-workspace[data-mode="planner"] .party-field{{width:126px;min-width:126px}}
.selected-tour-banner:has(#selectedtourname:empty){{display:none!important}}
.selected-tour-banner{{display:grid;grid-template-columns:minmax(220px,1.2fr) minmax(0,2fr);gap:12px;align-items:center;padding:9px 12px;border-bottom:1px solid var(--line);background:#f7fafb;color:#17202b}}
.selected-tour-banner[hidden]{{display:none}}
.selected-tour-banner>div span{{display:block;font-size:9.5px;color:#6b7b8c;text-transform:uppercase;letter-spacing:.04em}}
.selected-tour-banner>div strong{{display:block;margin-top:2px;font-size:13px;line-height:1.25}}
.selected-tour-banner dl{{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0}}
.selected-tour-banner dl div{{min-width:0}}
.selected-tour-banner dt{{font-size:9px;color:#718093}}
.selected-tour-banner dd{{margin:2px 0 0;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
@media(max-width:760px){{
  .selected-tour-banner{{grid-template-columns:1fr;padding:8px 10px}}
  .selected-tour-banner dl{{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .standard-grid{{grid-template-columns:1fr}}
  .standard-card{{grid-template-columns:58px minmax(0,1fr) auto}}
  .standard-card>img{{width:52px;height:46px}}
}}
.travel-workspace[data-mode="planner"] .exproutebox{{display:none}}
.travel-workspace[data-mode="route"] .expfind{{display:none}}
.travel-workspace[data-mode="route"] .exproutebox{{display:block}}
.travel-workspace[data-mode="explore"] .exproutebox{{display:none}}
.workspace-result:empty{{display:none}}
.workspace-result:not(:empty){{margin-top:12px}}
.tour-export-actions{{display:flex;align-items:center;gap:6px;flex-wrap:nowrap}}
.tour-export-actions #tourjpg,.tour-export-actions #tourpdf{{min-width:72px;font-weight:800;letter-spacing:.04em}}
.expbar .trip-save-form{{grid-column:1/-1;width:min(760px,100%);margin:0}}
@media(max-width:900px){{.tour-export-actions{{order:8;width:100%;overflow-x:auto;padding-bottom:2px}}.expbar .trip-save-form{{display:flex;align-items:end;overflow-x:auto}}}}
.page-planner .travel-workspace[data-mode="planner"] .expgrid{{grid-template-columns:minmax(250px,320px) 1fr}}
.planner-map-sec{{padding:0 0 18px!important}}
.planner-map-sec>.wrap{{max-width:none;padding:0 12px}}
.page-planner #pmap{{height:clamp(540px,calc(100dvh - 245px),820px);margin:0;border-radius:14px}}
.page-planner #result{{max-width:var(--maxw);margin:18px auto 0}}
@media(max-width:760px){{
  .page-planner .page-head{{display:none}}
  .planner-controls{{padding-top:8px!important}}
  .planner-toolbar{{border-radius:0}}
  .planner-toolbar{{display:flex;overflow-x:auto;overflow-y:visible}}
  .planner-toolbar>.pf{{flex:0 0 auto;min-width:132px}}
  .planner-toolbar>.pf:first-child{{min-width:190px}}
  .standard-dialog{{width:100%;max-height:82dvh;border-radius:20px 20px 0 0;padding:18px}}
  .standard-modal{{place-items:end center;padding:0}}
  .standard-dialog-head{{grid-template-columns:1fr;margin-right:45px}}
  .standard-grid{{grid-template-columns:1fr}}
  .workspace-tabs{{display:flex;position:sticky;top:0;z-index:5}}
  .workspace-tabs button{{flex:1;padding-inline:8px}}
  .planner-more-in{{position:fixed;inset:auto 0 0;width:100%;max-height:72dvh;border-radius:20px 20px 0 0}}
  .page-planner #pmap{{height:calc(100dvh - 176px);min-height:500px;border-radius:10px}}
}}
/* Desktop navigation rail: persistent, compact and column-based. */
.page-map .page-head{{padding:18px 0 8px}}
.page-map .page-head h1{{font-size:clamp(23px,2.2vw,32px);line-height:1.25;margin-bottom:8px;max-width:42ch}}
.page-map .page-head .lead{{font-size:14px;line-height:1.5;max-width:82ch;margin-bottom:6px}}
.page-map .sec.wide{{padding-top:10px}}
@media(min-width:1001px){{
  body{{padding-inline-start:248px}}
  .site-head{{position:fixed;inset-block:0;inset-inline-start:0;width:248px;height:100dvh;
    border-bottom:0;border-inline-end:1px solid var(--line);z-index:40;overflow-y:auto;overscroll-behavior:contain}}
  .head-in{{min-height:100%;width:100%;padding:24px 16px 18px;display:flex;flex-direction:column;
    align-items:stretch;gap:20px;margin:0}}
  .logo{{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:10px;
    padding:4px 6px 18px;border-bottom:1px solid var(--line);font-size:18px}}
  .logo .mark,.logo img{{grid-row:1 / 3}}
  .logo small{{font-size:9px;line-height:1.35;white-space:normal}}
  nav.main{{width:100%;margin:0;justify-self:auto;overflow:visible}}
  nav.main ul{{display:flex;flex-direction:column;gap:3px;width:100%}}
  nav.main li{{width:100%;margin:0}}
  nav.main a{{width:100%;padding:10px 12px;border-radius:10px;font-size:13.5px}}
  nav.main a[aria-current="page"]{{background:color-mix(in srgb,var(--brand) 18%,var(--surface-2));
    color:var(--brand-ink);box-shadow:inset 3px 0 0 var(--brand)}}
  .nav-more{{margin-top:4px}}
  .nav-more summary{{display:flex;align-items:center;width:100%;min-height:40px;padding:8px 12px;
    border-radius:10px;letter-spacing:.18em}}
  .nav-more details>ul{{position:static;inset:auto;min-width:0;margin:4px 0 0!important;padding:4px 0 4px 12px!important;
    background:transparent;border:0;border-inline-start:1px solid var(--line);border-radius:0;box-shadow:none}}
  .nav-more details>ul a{{padding-block:8px;white-space:normal;font-size:12.5px}}
  .head-actions{{margin-top:auto;width:100%;display:flex;flex-direction:column;align-items:stretch;gap:10px;justify-self:auto}}
  .head-tel{{order:1}}
  .head-tel a{{width:100%;justify-content:center;padding:9px 10px;font-size:12.5px}}
  .langs{{order:2;width:100%;display:grid;grid-template-columns:repeat(3,1fr);border:0;padding:4px;gap:2px}}
  .langs a{{text-align:center;padding:5px 3px;font-size:11px}}
  .authbox{{order:3;width:100%;margin:0}}
  .authbox .authlink{{width:100%;justify-content:center}}
  .authbox{{position:fixed;inset-block-start:16px;inset-inline-end:18px;width:auto!important;z-index:70}}
  .authbox .authlink{{width:auto;min-width:44px;justify-content:center;background:rgba(11,20,31,.94);backdrop-filter:blur(10px);box-shadow:0 10px 34px rgba(0,0,0,.34)}}
}}
@media(max-width:760px){{
  .page-map .page-head{{padding:14px 0 5px}}
  .page-map .page-head h1{{font-size:21px;margin-bottom:6px}}
  .page-map .page-head .lead{{font-size:13px;line-height:1.45}}
  html,body{{max-width:100%;overflow-x:hidden}}
  .wrap,.wrap.wide{{width:100%;max-width:100%;padding-inline:12px}}
  .head-in{{display:grid;grid-template-columns:minmax(0,1fr) auto;padding:10px 12px;gap:8px}}
  .logo{{min-width:0;font-size:15px;gap:6px}}
  .logo small{{display:none}}
  nav.main{{grid-column:2;grid-row:1;overflow:visible}}
  nav.main ul>li:not(.nav-more){{display:none!important}}
  .head-actions{{grid-column:1 / -1;grid-row:2;display:flex;justify-content:flex-end}}
  .head-tel,.langs{{display:none!important}}
  nav.main{{margin-inline-end:48px}}
  .authbox{{position:fixed;inset-block-start:10px;inset-inline-end:12px;width:auto;margin:0;z-index:70}}
  .authbox .authlink{{width:42px;min-width:42px;background:rgba(11,20,31,.94);backdrop-filter:blur(10px)}}
  .site-head{{min-height:0}}
  .expbar{{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;padding:8px}}
  .expsearch{{grid-column:1/-1;min-width:0;width:100%}}
  .expbar input,.expbar select{{min-width:0;width:100%;font-size:13px;padding:7px 8px}}
  .expfilters{{min-width:0}}
  .expfilters>summary{{width:100%;height:36px;font-size:12px}}
  .expfilters-pop{{position:fixed;inset:auto 10px 10px;width:auto;max-height:72dvh;overflow:auto;border-radius:18px;z-index:1800}}
  .expdate{{grid-column:1/-1}}
  .expgrid{{min-width:0;display:flex;flex-direction:column}}
  .expmapwrap{{order:1;height:calc(100dvh - 250px);min-height:430px;max-height:620px}}
  .expside{{order:2;max-height:62dvh;border-bottom:0;border-top:1px solid var(--line)}}
  .travel-workspace[data-mode="explore"] .expside,
  .travel-workspace[data-mode="planner"] .expside{{height:62dvh}}
  .expside,.expmapwrap{{min-width:0;width:100%}}
  .planner-toolbar{{max-width:100%;padding:8px}}
  .planner-more-in{{max-width:100vw}}
}}

/* Flat travel product language: restrained surfaces, clear hierarchy, no 3D chrome. */
.hero{{background:var(--bg);border-bottom:1px solid var(--line);box-shadow:none}}
.hero .kicker{{color:var(--accent);font-weight:700}}
.hero.tight{{padding-block:18px 14px}}
.site-head,.travel-workspace,.explorer,.expbar,.expside,.expmapwrap,.planner-toolbar,
.workspace-tabs,.home-more,.journey-steps article,.card,.surface,.booking-card{{box-shadow:none}}
.logo img{{filter:none}}
.head-tel a,.btn{{background:var(--brand);border:0;border-radius:10px;box-shadow:none;filter:none}}
.head-tel a:hover,.btn:hover{{background:var(--brand-2);filter:none}}
.btn.ghost,.btn.alt{{background:transparent;border:1px solid var(--line);border-radius:10px}}
.workspace-tabs{{border:1px solid var(--line);border-radius:10px;background:transparent;padding:3px}}
.workspace-tabs button{{border-radius:7px}}
.workspace-tabs button.on{{background:var(--surface-2);box-shadow:none}}
.travel-workspace{{border-radius:12px}}
.planner-toolbar,.expbar{{background:var(--surface);border-radius:0}}
.place-choice,.standard-card,.booking-card{{background:var(--surface);border-radius:10px;box-shadow:none}}
.place-choice.on{{background:color-mix(in srgb,var(--brand) 8%,var(--surface))}}
.mapcluster b,.placecluster b{{border:2px solid #fff!important;box-shadow:0 0 0 2px rgba(32,201,189,.18)!important}}
.mapcluster.visited b,.placecluster.visited b{{box-shadow:0 0 0 2px rgba(123,135,149,.16)!important}}
.authcard,.booking-modal-card,.standard-dialog{{background:var(--surface);border-radius:14px;box-shadow:0 18px 55px rgba(0,0,0,.34)}}
.corner-tools .corner-langs,.corner-tools .authlink,.authbox .authlink{{backdrop-filter:none;box-shadow:none;background:var(--surface)}}

.journey-flow{{padding:28px 0;border-block:1px solid var(--line);background:var(--bg)}}
.journey-flow-head{{display:flex;align-items:end;justify-content:space-between;gap:18px;margin-bottom:18px}}
.journey-flow-head h2{{margin:0 0 4px;font-size:clamp(20px,2.2vw,28px)}}
.journey-flow-head p{{margin:0;color:var(--ink-2);font-size:14px}}
.text-link{{font-weight:700;font-size:14px;white-space:nowrap}}
.journey-steps{{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}}
.journey-steps article{{display:flex;gap:12px;align-items:flex-start;padding:15px;border:1px solid var(--line);border-radius:10px;background:var(--surface)}}
.journey-steps article>span{{display:grid;place-items:center;flex:0 0 28px;width:28px;height:28px;border-radius:50%;background:var(--brand);color:var(--on-brand);font-size:12px;font-weight:800}}
.journey-steps h3{{margin:1px 0 3px;font-size:15px}}
.journey-steps p{{margin:0;color:var(--ink-2);font-size:12.5px;line-height:1.45}}
.home-hero{{padding:34px 0 28px!important;background:var(--bg)!important}}
.home-hero .wrap{{display:grid;justify-items:start}}
.home-hero h1{{max-width:22ch;font-size:clamp(30px,4vw,48px);margin-bottom:10px}}
.home-hero .lead{{max-width:62ch;font-size:clamp(15px,1.5vw,18px);margin-bottom:18px}}
.home-hero-actions{{display:flex;flex-wrap:wrap;gap:9px}}
.home-hero-actions .btn{{min-height:44px;padding-inline:18px;text-decoration:none}}
.home-hero-note{{margin:11px 0 0;color:var(--ink-3);font-size:12px}}
.map-intro{{display:flex;align-items:end;justify-content:space-between;gap:18px;margin-bottom:12px}}
.map-intro h2{{margin:0;font-size:clamp(19px,2vw,24px)}}
.map-intro .map-sub{{margin:0;max-width:68ch;text-align:end;font-size:13px;color:var(--ink-2)}}
.maphero{{scroll-margin-top:20px}}
@media(max-width:700px){{
  .home-hero{{padding:26px 0 22px!important}}
  .home-hero h1{{font-size:30px}}
  .home-hero-actions{{display:grid;width:100%}}
  .home-hero-actions .btn{{width:100%;justify-content:center}}
  .map-intro{{display:block}}
  .map-intro .map-sub{{margin-top:5px;text-align:start}}
  .journey-flow{{padding-block:22px}}
  .journey-flow-head{{display:grid;align-items:start}}
  .journey-steps{{grid-template-columns:1fr}}
  .journey-steps article{{padding:12px}}
}}
/* 2026 UX reset: calm, flat and task-first. */
:root{{
  --ink:#17202b;--ink-2:#526170;--ink-3:#718091;--line:#dfe6ec;--line-2:#e9eef2;
  --bg:#f5f7f9;--bg-2:#eef2f5;--bg-3:#e7edf1;--surface:#ffffff;--surface-2:#f7f9fb;
  --brand:#0d94ae;--brand-2:#0b8399;--brand-ink:#102a32;--accent:#0d94ae;--on-brand:#fff;
  --radius:12px
}}
body{{font-size:{d['base_font_size']}px;line-height:1.5;background:var(--bg);color:var(--ink)}}
a{{color:#0d94ae}}
.site-head{{background:#fff}}
.btn,.head-tel a{{min-height:42px;padding:9px 16px;border-radius:9px;background:#0d94ae;color:#fff;font-weight:750}}
.btn:hover,.head-tel a:hover{{background:#0b8399;text-decoration:none}}
.btn.alt,.btn.ghost{{background:#fff;color:#1d3a42;border:1px solid #ccd8de}}
.btn.alt:hover,.btn.ghost:hover{{background:#f2f6f7;color:#102a32}}

/* A first screen that answers “what can I do here?” immediately. */
.home-hero{{padding:40px 0 34px!important;background:#fff!important;border-bottom:1px solid var(--line)!important;color:var(--ink)!important}}
.home-hero-grid{{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(330px,.75fr);gap:clamp(30px,6vw,88px);align-items:center}}
.home-hero-copy{{min-width:0}}
.home-hero .kicker{{margin:0 0 10px;color:#0d94ae;font-size:11px;letter-spacing:.08em}}
.home-hero h1{{max-width:16ch;margin:0 0 12px;color:#15262d;font-size:clamp(32px,4.2vw,54px);line-height:1.08;letter-spacing:-.035em}}
.home-hero .lead{{max-width:58ch;margin:0 0 20px;color:#526170;font-size:15px;line-height:1.55}}
.home-hero-actions{{display:flex;gap:9px;flex-wrap:wrap}}
.home-hero-note{{margin:10px 0 0;color:#718091;font-size:11.5px}}
.home-quick{{display:grid;gap:8px;padding:8px;border:1px solid #dfe6ec;border-radius:16px;background:#f7f9fb}}
.home-quick-card{{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:10px;min-height:64px;padding:10px 12px;border:1px solid transparent;border-radius:11px;color:#17202b;background:#fff;text-decoration:none}}
.home-quick-card:hover{{border-color:#a9cbd0;background:#fbfefe;text-decoration:none}}
.home-quick-card>span{{display:grid;place-items:center;width:30px;height:30px;border-radius:8px;background:#e7f4f7;color:#0d94ae;font-size:12px;font-weight:800}}
.home-quick-card div{{display:grid;gap:2px}}
.home-quick-card b{{font-size:13px;color:#17202b}}
.home-quick-card small{{font-size:11px;color:#718091}}
.home-quick-card i{{font-style:normal;color:#0d94ae;font-size:18px}}

/* Keep the map central and remove decorative detours. */
.journey-flow{{padding:22px 0;background:#f5f7f9}}
.journey-flow-head{{margin-bottom:12px}}
.journey-flow-head h2{{font-size:19px}}
.journey-flow-head p{{font-size:12.5px}}
.journey-steps{{gap:8px}}
.journey-steps article{{min-height:0;padding:12px 14px;border-radius:10px;background:#fff}}
.journey-steps article>span{{width:28px;height:28px;font-size:11px;background:#e7f4f7;color:#0d94ae}}
.journey-steps h3{{font-size:13px}}
.journey-steps p{{font-size:11.5px}}
.maphero{{padding:22px 0 28px!important;background:#f5f7f9}}
.map-intro{{margin:0 0 10px}}
.map-intro h2{{font-size:20px;color:#17202b}}
.map-intro .map-sub{{font-size:12.5px;color:#718091}}
.travel-workspace,.explorer{{border-color:#d9e2e8;border-radius:14px;background:#fff}}
.workspace-tabs{{margin:0 0 7px;background:#edf2f5;border:0}}
.workspace-tabs button{{color:#687786}}
.workspace-tabs button.on{{background:#fff;color:#17202b}}
.planner-toolbar,.expbar{{background:#fff;border-bottom:1px solid #e1e8ed}}
.planner-toolbar input,.planner-toolbar select,.expbar input,.expbar select{{background:#fff!important;color:#17202b!important;border-color:#d7e0e6!important}}
.expside{{background:#fff}}
.expside button,.expside .tog{{box-shadow:none}}
.place-choice{{background:#fff;border-color:#e0e7ec}}
.place-choice.on{{background:#edf8f7;border-color:#0d94ae}}
.place-choice.candidate{{background:#f4f6f7;border-color:#dfe5e9;color:#526170}}
.place-choice.candidate:not(.blocked){{background:#fff;border-color:#b9d7d9;color:#17202b}}
.place-choice.blocked{{filter:grayscale(1);opacity:.48;cursor:not-allowed}}
.place-choice.blocked input{{cursor:not-allowed}}
.choice-group{{margin:0 0 12px}}
.choice-group h4{{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;
  gap:8px;margin:0 0 6px;padding:7px 8px;background:var(--surface);border-bottom:1px solid var(--line);
  color:var(--brand-ink);font-size:11.5px;line-height:1.2}}
.choice-group h4 span{{display:grid;place-items:center;min-width:24px;height:22px;padding:0 6px;border-radius:999px;
  background:var(--surface-2);color:var(--ink-2);font:700 11px var(--mono)}}
.choice-group.muted h4{{color:var(--ink-3)}}
.place-fit{{display:inline-flex;margin-top:3px;padding:2px 6px;border-radius:999px;background:#e8f6f3;
  color:#0b7a55;font-size:10px;font-weight:700;line-height:1.25}}
.place-fit.blocked{{background:#e9edf0;color:#66727e}}
.legend{{background:#fff;border-color:#e0e7ec}}
.home-more-wrap{{padding:18px 0 30px;background:#f5f7f9}}
.home-more{{background:#fff;border-color:#dfe6ec}}

/* The rail is navigation, not the main visual. */
@media(min-width:1001px){{
  body{{padding-inline-start:220px}}
  .site-head{{width:220px;border-inline-end:1px solid #dfe6ec}}
  .head-in{{padding:20px 14px 16px;gap:15px}}
  .logo{{padding:2px 5px 14px}}
  nav.main a{{padding:9px 11px;color:#526170;font-size:12.5px}}
  nav.main a[aria-current="page"]{{background:#e7f4f7;color:#0b2f4d;box-shadow:inset 3px 0 0 #0d94ae}}
  .head-tel a{{font-size:11.5px}}
  .langs{{background:#f3f6f8;border-radius:10px}}
  .corner-tools .corner-langs,.corner-tools .authlink,.authbox .authlink{{background:#fff!important;color:#17202b;border:1px solid #dfe6ec}}
}}
@media(max-width:900px){{
  .home-hero-grid{{grid-template-columns:1fr;gap:22px}}
  .home-quick{{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .home-quick-card{{grid-template-columns:28px 1fr;align-items:start}}
  .home-quick-card i{{display:none}}
}}
@media(max-width:600px){{
  .home-hero{{padding:24px 0 20px!important}}
  .home-hero h1{{font-size:32px;max-width:18ch}}
  .home-hero .lead{{font-size:14px}}
  .home-quick{{grid-template-columns:1fr}}
  .journey-flow{{display:none}}
  .maphero{{padding-top:14px!important}}
}}
/* Compact desktop pass: map-first, with the full canvas used efficiently. */
html,body{{max-width:100%;overflow-x:hidden}}
@media(min-width:1001px){{
  .home-hero{{padding:20px 0 16px!important}}
  .home-hero-grid{{max-width:1560px;grid-template-columns:minmax(0,1.55fr) minmax(320px,420px);gap:32px;align-items:center}}
  .home-hero h1{{max-width:24ch;margin:0 0 8px;font-size:clamp(30px,2.35vw,40px);line-height:1.16;letter-spacing:-.02em;font-weight:700}}
  .home-hero .lead{{max-width:72ch;margin:0 0 12px;font-size:14px;line-height:1.45}}
  .home-hero-actions{{gap:8px}}
  .home-hero-actions .btn{{min-height:38px;padding:8px 14px;font-size:13px}}
  .home-hero-note{{margin-top:7px;font-size:11px}}
  .home-quick{{gap:6px;padding:6px;border-radius:12px}}
  .home-quick-card{{grid-template-columns:26px minmax(0,1fr) auto;gap:8px;min-height:48px;padding:7px 9px;border-radius:9px}}
  .home-quick-card>span{{width:24px;height:24px;border-radius:6px;font-size:10px}}
  .home-quick-card b{{font-size:12px}}
  .home-quick-card small{{font-size:10px}}
  .home-quick-card i{{font-size:15px}}
  .journey-flow{{display:none}}
  .maphero{{padding:12px 0 24px!important}}
  .maphero>.wrap.wide{{max-width:1560px}}
  .map-intro{{display:flex;align-items:baseline;justify-content:space-between;gap:20px;margin:0 0 8px}}
  .map-intro h2{{margin:0;font-size:18px}}
  .map-intro .map-sub{{margin:0;font-size:11.5px;white-space:nowrap}}
}}
@media(min-width:1001px) and (max-width:1200px){{
  .home-hero-grid{{grid-template-columns:minmax(0,1fr) 320px;gap:22px}}
  .map-intro .map-sub{{white-space:normal}}
}}
/* Planner result summary: six compact facts instead of oversized empty cards. */
#result>.facts{{grid-template-columns:repeat(6,minmax(0,1fr));gap:7px;margin:8px 0 10px}}
#result>.facts>div{{min-height:54px;padding:8px 11px;border-radius:9px;display:flex;flex-direction:column;justify-content:center}}
#result>.facts .k{{margin:0 0 2px;font-size:10.5px;line-height:1.25}}
#result>.facts .v{{font-size:13.5px;line-height:1.25}}
#result>.psum{{max-width:none;margin:0 0 12px;padding:9px 12px;font-size:12.5px;line-height:1.45}}
/* The former dark theme forced fact values to white; keep them readable on light cards. */
.facts dd,.facts .v{{color:var(--brand-ink)!important}}
@media(max-width:1100px){{#result>.facts{{grid-template-columns:repeat(3,minmax(0,1fr))}}}}
@media(max-width:600px){{
  #result>.facts{{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}}
  #result>.facts>div{{min-height:50px;padding:7px 9px}}
}}
@media(max-width:900px){{
  .home-hero{{padding:16px 0 12px!important}}
  .home-hero h1{{font-size:28px;line-height:1.16;max-width:22ch}}
  .home-quick{{display:none}}
  .maphero{{padding-top:10px!important}}
}}

/* Clear section rhythm using restrained white tones. */
.home-hero{{background:#fff!important;border-bottom:1px solid #dfe6e9!important}}
.maphero{{background:#f5f7f8!important;border-block:1px solid #dfe6e9}}
.home-more-wrap{{background:#fff}}
.home-more-wrap .sec:nth-of-type(even),main>.sec.alt{{background:#f7f8f9}}
.home-more-wrap .sec:nth-of-type(odd),main>.sec:not(.alt):not(.maphero){{background:#fff}}
main>.sec+section.sec{{border-top:1px solid #e3e8eb}}

/* Installable Android/iPhone application prompt. */
.app-install-card{{position:fixed;z-index:95;inset-inline-end:18px;bottom:18px;width:min(430px,calc(100% - 36px));display:grid;grid-template-columns:48px minmax(0,1fr) 44px;align-items:center;gap:10px;padding:12px;background:rgba(255,255,255,.98);border:1px solid #d7e0e4;border-radius:16px;box-shadow:0 18px 48px rgba(20,38,45,.18);color:#15262d}}
.app-install-card img{{width:48px;height:48px;border-radius:12px}}
.app-install-card div{{display:grid;gap:2px}}
.app-install-card strong{{font-size:13px;line-height:1.3}}
.app-install-card span{{font-size:13px;line-height:1.35;color:#667681}}
.app-install-close{{width:44px;height:44px;padding:0;border:0;background:transparent;color:#657681;font-size:20px;cursor:pointer}}
@media(max-width:600px){{
  .app-install-card{{inset-inline:10px;bottom:10px;width:auto;grid-template-columns:42px minmax(0,1fr) 44px;padding:10px;gap:8px;border-radius:14px}}
  .app-install-card img{{width:42px;height:42px;border-radius:10px}}
}}

/* Localized electronic business card — Road Pass. */
.business-card-link{{display:inline-flex;align-items:center;min-height:42px;padding:9px 13px;border:1px solid #ccd8de;border-radius:9px;background:#fff;color:#1d3a42;font-size:13px;font-weight:750;text-decoration:none}}
.business-card-link:hover{{background:#f2f6f7;text-decoration:none}}
.corner-tools .business-card-corner{{min-height:38px;padding:7px 11px;gap:7px;background:#fff;border-color:#dfe6ec;box-shadow:none;white-space:nowrap}}
.corner-tools .business-card-corner>span:first-child{{font-size:17px;color:#0d94ae}}
.digital-card-page{{min-height:calc(100vh - 220px);display:grid;place-items:center;padding:58px 18px;background:#eef2f5}}
.digital-card-shell{{width:min(900px,100%);container-type:inline-size}}
.card-languages{{display:flex;justify-content:center;gap:5px;margin:0 auto 14px;padding:5px;width:max-content;max-width:100%;overflow-x:auto;background:#fff;border:1px solid #dfe6ec;border-radius:12px;box-shadow:0 8px 24px rgba(8,21,33,.08)}}
.card-languages a{{min-width:39px;padding:7px 9px;border-radius:8px;color:#526170;font-size:12px;font-weight:700;text-align:center;text-decoration:none}}.card-languages a:hover{{background:#e7f4f7;text-decoration:none}}.card-languages a.on{{background:#0d94ae;color:#fff}}
.road-pass-card{{aspect-ratio:1.8;overflow:hidden;background:#fff;border:1px solid #dfe6ec;border-radius:14px;box-shadow:0 24px 64px rgba(8,21,33,.15)}}
.road-pass-top{{height:16%;padding:0 3.2%;display:flex;align-items:center;justify-content:space-between;gap:18px;background:#081521;color:#fff;font-size:clamp(8px,1.45cqw,13px);letter-spacing:.13em}}
.road-pass-top strong{{font-size:clamp(11px,2.1cqw,19px);letter-spacing:.05em;white-space:nowrap;color:#fff}}.road-pass-top strong span{{color:#38bdf8;font-size:1.4em}}
.road-pass-body{{height:84%;position:relative;display:grid;grid-template-columns:minmax(0,1fr) 34%;gap:4%;padding:3.2% 4%;isolation:isolate}}
.road-pass-body::before{{content:"";position:absolute;z-index:-2;inset:0;background:repeating-linear-gradient(0deg,rgba(8,127,140,.035) 0 1px,transparent 1px 18px),repeating-linear-gradient(90deg,rgba(8,127,140,.035) 0 1px,transparent 1px 18px),linear-gradient(128deg,rgba(219,239,242,.28) 0%,rgba(255,255,255,.08) 43%,rgba(232,240,248,.25) 73%,rgba(239,232,218,.12) 100%);pointer-events:none}}
.road-pass-body::after{{content:"";position:absolute;z-index:-1;inset:0;background:url('georgian-heritage-watermark.webp') center/100% 100% no-repeat;opacity:1;filter:brightness(.68) contrast(1.75) saturate(1.12);pointer-events:none}}
.road-pass-identity{{min-width:0;padding-inline-end:5%;border-inline-end:2px dotted #98a6b4;background:linear-gradient(90deg,rgba(255,255,255,.48) 0%,rgba(255,255,255,.3) 66%,transparent 100%);border-radius:8px 0 0 8px}}
.road-pass-brand{{display:flex;align-items:center;gap:.8cqw;margin-bottom:1.2cqw}}.road-pass-brand img{{width:17cqw;height:8cqw;object-fit:contain;object-position:top left;transform:translateY(-1cqw)}}.road-pass-brand b{{font-size:clamp(19px,4.15cqw,38px);line-height:1.12;color:#081521;text-shadow:0 0 8px #fff,0 0 4px #fff}}
.road-pass-identity h1{{margin:0 0 .6cqw;color:#081521;font-size:clamp(19px,4.15cqw,38px);line-height:1.12;text-shadow:0 0 9px #fff,0 0 5px #fff}}.road-pass-role{{margin:0 0 1.2cqw;color:#526170;font-size:clamp(8px,1.7cqw,15px);white-space:nowrap;text-shadow:0 0 7px #fff,0 0 4px #fff}}
.card-contact-line{{width:max-content;max-width:100%;display:flex;align-items:center;gap:1.1cqw;margin:.65cqw 0;color:#17202b;font-size:clamp(10px,2cqw,18px);font-weight:700;text-decoration:none;text-shadow:0 0 7px #fff,0 0 4px #fff}}
.card-contact-line span{{width:3.7cqw;height:3.7cqw;display:grid;place-items:center;border:1.5px solid #0d94ae;border-radius:50%;color:#0d94ae;font-size:1.8cqw}}.card-contact-line:hover,.card-site{{color:#0d94ae;text-decoration:none}}
.road-pass-qr{{display:grid;align-content:center;justify-items:center;text-align:center;background:rgba(255,255,255,.58);border-radius:10px}}.road-pass-qr a{{display:block;width:min(22cqw,78%);padding:1cqw;border:2px solid #0d94ae;border-radius:10px;background:#fff}}.road-pass-qr img{{display:block;width:100%;height:auto}}.road-pass-qr p{{max-width:24ch;margin:1cqw 0 0;color:#526170;font-size:clamp(7px,1.35cqw,12px);line-height:1.35}}
html[dir="rtl"] .road-pass-brand{{flex-direction:row-reverse;justify-content:flex-end}}
@media(max-width:760px){{.corner-tools .business-card-corner{{width:38px;padding:0;justify-content:center}}.corner-tools .business-card-corner>span:last-child{{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}.digital-card-page{{padding:22px 8px;align-items:start}}.road-pass-card{{border-radius:9px}}}}

/* Site canvas inspired by the Road Pass business-card security pattern. */
body{{
  background-color:#f2f6f8;
  background-image:
    linear-gradient(rgba(255,255,255,.76),rgba(255,255,255,.76)),
    url('/assets/georgia-id-security-bg.webp');
  background-repeat:no-repeat,no-repeat;
  background-position:center top,center top;
  background-size:cover,cover;
  background-attachment:fixed,fixed;
}}
.planner-toolbar .start-input-row{{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px}}
.planner-toolbar .start-input-row input{{min-width:0}}
.planner-toolbar .start-geo{{height:38px;padding:0 9px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink-2);font:inherit;font-size:11px;white-space:nowrap;cursor:pointer}}
.planner-toolbar .start-geo:hover,.planner-toolbar .start-geo:focus-visible{{border-color:var(--accent);color:var(--ink)}}
.planner-toolbar .start-geo:disabled{{opacity:.65;cursor:wait}}
.site-head{{background:rgba(255,255,255,.94)}}
.home-hero{{background:rgba(255,255,255,.82)!important}}
.maphero{{background:rgba(246,249,250,.80)!important}}
.home-more-wrap{{background:rgba(255,255,255,.76)}}
.home-more-wrap .sec:nth-of-type(even),main>.sec.alt{{background:rgba(247,249,250,.84)}}
.home-more-wrap .sec:nth-of-type(odd),main>.sec:not(.alt):not(.maphero){{background:rgba(255,255,255,.84)}}
.digital-card-page{{
  background-color:#eef4f7;
  background-image:linear-gradient(rgba(255,255,255,.66),rgba(255,255,255,.66)),url('/assets/georgia-id-security-bg.webp');
  background-position:center;
  background-size:cover;
}}
@media(max-width:900px){{
  body{{background-attachment:scroll,scroll;background-size:auto 100vh,auto 100vh}}
}}

/* ═══════════ Drive On Pages — მომხმარებლის ღია მაკეტის ზუსტი ფენა ═══════════ */
:root{{
  --ink:#0e2333;--ink-2:#5a6b7b;--ink-3:#5f7080;--line:#dde5ec;--line-2:#e9eef2;
  --bg:#f4f7f9;--bg-2:#eef3f7;--bg-3:#eef3f7;--surface:#ffffff;--surface-2:#f7f9fb;
  --brand:#0b2f4d;--brand-2:#0d94ae;--brand-ink:#0e2333;--accent:#0d94ae;--on-brand:#fff;
  --ok:#0b7a55;--radius:12px
}}
body{{font-size:{d['base_font_size']}px;line-height:1.55;color:var(--ink);
  background:#f4f7f9;background-image:none;background-attachment:scroll}}
a{{color:#0b5f73}}
.site-head{{background:#fff}}
.home-hero{{background:#fff!important;border-bottom:1px solid var(--line)!important}}
.maphero{{background:#f4f7f9!important;border-block:1px solid var(--line)}}
.home-more-wrap{{background:#fff}}
.home-more-wrap .sec:nth-of-type(even),main>.sec.alt{{background:#f7f9fb}}
.home-more-wrap .sec:nth-of-type(odd),main>.sec:not(.alt):not(.maphero){{background:#fff}}
.digital-card-page{{background-color:#eef2f5;background-image:none}}
/* თეთრი ტექსტი: #0d94ae-ზე 3.6:1 იყო და WhatsApp-ის მწვანეზე 3.0:1; ახლა ორივეზე 5:1. */
.btn{{min-height:40px;padding:9px 16px;border-radius:10px;background:#0b7a90;color:#fff;
  font-weight:600;box-shadow:none;text-align:center}}
.btn:hover{{background:#096377;text-decoration:none;filter:none}}
.btn.alt{{background:var(--brand);color:#fff;border:0}}
.btn.alt:hover{{background:#123f63;color:#fff}}
.btn.ghost{{background:#fff;color:var(--ink);border:1px solid var(--line)}}
.btn.ghost:hover{{background:#fff;color:var(--brand);border-color:var(--brand)}}
.btn.wa{{background:#12803f}}
/* ── ჰედერი — Drive On Pages მაკეტის ზუსტი განლაგება (ყველა სიგანეზე) ── */
.sr-only{{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}
body{{padding-inline-start:0!important}}
.site-head{{position:sticky!important;top:0;inset-inline:auto!important;width:auto!important;
  height:auto!important;min-height:0!important;background:#fff;border-bottom:0;border-inline-end:0;
  overflow:visible;z-index:70;box-shadow:none;backdrop-filter:none}}
.head-top{{display:flex;align-items:center;gap:10px;min-height:56px;padding:6px 16px;background:#fff;
  border-bottom:1px solid var(--line)}}
.head-sp{{flex:1 1 0}}
.head-top .logo{{display:flex;align-items:center;gap:10px;padding:0;border:0;margin:0;width:auto;
  font-size:15px;color:var(--ink);text-decoration:none}}
.head-top .logo img{{height:34px;width:auto;display:block}}
.head-top .logo-name{{display:flex;flex-direction:column;line-height:1.15;font-weight:700}}
.head-top .logo-name small{{font-size:11px;color:var(--ink-2);font-weight:400;letter-spacing:.01em}}
.lang-nav select{{height:40px;padding:0 8px;border:1px solid var(--line);border-radius:10px;
  background:#fff;color:var(--ink);font:inherit;font-size:13px;cursor:pointer}}
.accprofile .accprofile-row{{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0 0}}
.accprofile label{{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:var(--ink-2)}}
.accprofile input{{height:46px;padding:0 12px;border:1px solid var(--line);border-radius:10px;
  background:#fff;color:var(--ink);font:inherit;font-size:15px}}
.accprofile .accprofile-row2{{display:flex;align-items:center;gap:12px;margin-top:12px}}
.accprofile #profmsg{{font-size:13px;color:var(--ok)}}
@media(max-width:640px){{.accprofile .accprofile-row{{grid-template-columns:1fr}}}}
.head-app{{position:relative}}
.head-app summary{{display:flex;align-items:center;gap:7px;height:40px;padding:0 12px;border:1px solid #0d94ae;
  border-radius:10px;background:#eefafc;color:#0b5f73;font-size:13px;font-weight:700;white-space:nowrap;
  cursor:pointer;list-style:none;user-select:none}}
.head-app summary::-webkit-details-marker{{display:none}}
.head-app summary:hover,.head-app[open] summary{{background:#0d94ae;border-color:#0d94ae;color:#fff}}
.head-app-menu{{position:absolute;top:46px;inset-inline-end:0;z-index:720;min-width:240px;background:#fff;
  border:1px solid #dde5ec;border-radius:14px;box-shadow:0 14px 30px rgba(14,35,51,.16);padding:6px;
  display:flex;flex-direction:column;gap:2px}}
.head-app-menu a,.head-app-install{{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;
  color:#0e2333;text-decoration:none}}
.head-app-menu a:hover{{background:#eefafc;color:#0b5f73;text-decoration:none}}
.head-app-menu a>span,.head-app-install>span{{display:flex;flex-direction:column;gap:1px;min-width:0}}
.head-app-menu b{{font-size:14px;font-weight:700}}
.head-app-menu small{{font-size:12px;color:#5a6b7b}}
.head-app-menu a svg{{color:#0d94ae;flex:0 0 auto}}
.head-app-install{{width:100%;border:0;background:transparent;font:inherit;text-align:start;cursor:pointer}}
.head-app-install:hover{{background:#eefafc}}
.head-app-install svg{{color:#0d94ae;flex:0 0 auto}}
.head-app-menu [hidden]{{display:none}}
@media(max-width:760px){{.head-app summary>span{{display:none}}.head-app summary{{width:40px;padding:0;justify-content:center}}
  .head-app summary svg:last-child{{display:none}}}}
.head-top .authbox{{position:static!important;inset:auto!important;display:flex;align-items:center;
  gap:8px;width:auto!important}}
.head-top .authlink{{display:flex;align-items:center;gap:8px;height:40px;padding:0 10px;
  border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);
  font-size:13px;font-weight:500;text-decoration:none;cursor:pointer;box-shadow:none;width:auto!important}}
.head-top .authlink:hover{{border-color:var(--brand);color:var(--brand)}}
.head-top .authlink .ava{{width:30px;height:30px;margin-inline-start:-6px;border-radius:999px;
  background:var(--accent);color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center;
  overflow:hidden;flex:0 0 auto}}
.head-top .authlink .ava img{{width:100%;height:100%;object-fit:cover;border-radius:999px}}
.head-top .notify-button{{position:relative;width:40px;height:40px;border:1px solid var(--line);
  border-radius:10px;background:#fff;display:grid;place-items:center;cursor:pointer;color:var(--brand)}}
.head-top .notify-button b{{position:absolute;top:-4px;inset-inline-end:-4px;min-width:17px;height:17px;
  padding:0 4px;background:#c0392b;color:#fff;border-radius:999px;font-size:10px;font-weight:700;
  display:grid;place-items:center}}
.head-tabs{{display:flex;align-items:center;gap:6px;padding:10px 16px;background:#fff;
  border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none}}
.head-tabs::-webkit-scrollbar{{display:none}}
/* head-tabs mask — ტელეფონზე ამ რიგიდან ~450 პიქსელი ეკრანს მიღმაა და
   არაფერი ამბობდა, რომ გაგრძელება აქვს: მოჭრილი ღილაკი უბრალოდ მოჭრილად
   გამოიყურებოდა და კლიენტი ასკვნიდა, რომ ის გვერდი არ არსებობს.

   `mask-image` აქ ადრე იდგა და „•••" მენიუსაც ჭრიდა: მენიუ ამავე რიგის
   შვილია და ტელეფონზე მის ქვემოთ იხსნება, ნიღაბი კი რიგის გარეთ ყველაფერს
   მალავს — მენიუ იხსნებოდა და არ ჩანდა. ამიტომ მინიშნება ბოლო კიდეზე
   მიწებებული გადასვლაა, რომელიც მხოლოდ ღილაკებს ფარავს. */
@media(max-width:899px){{
  .head-tabs::after{{content:"";position:sticky;inset-inline-end:-16px;flex:0 0 26px;height:44px;
    margin-inline-start:-32px;pointer-events:none;background:linear-gradient(to right,rgba(255,255,255,0),#fff)}}
  [dir=rtl] .head-tabs::after{{background:linear-gradient(to left,rgba(255,255,255,0),#fff)}}
}}
.head-tabs ul{{display:flex;align-items:center;gap:6px;list-style:none;margin:0;padding:0}}
.head-tabs li{{margin:0;width:auto;display:block}}
.head-tabs ul a{{display:flex;align-items:center;height:40px;padding:0 14px;border:1px solid var(--line);
  border-radius:10px;background:#fff;color:var(--ink);font-size:13px;font-weight:600;
  white-space:nowrap;text-decoration:none;box-shadow:none;width:auto}}
.head-tabs ul a:hover{{background:var(--bg-3);color:var(--ink)}}
.head-tabs ul a[aria-current="page"]{{background:var(--brand);border-color:var(--brand);color:#fff}}
.head-tabs .nav-more{{margin:0;position:relative}}
.head-tabs .nav-more summary{{display:flex;align-items:center;height:40px;min-height:0;padding:0 14px;
  border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink-2);
  font-weight:700;letter-spacing:.14em;cursor:pointer}}
.head-tabs .nav-more summary:hover,.head-tabs .nav-more details[open] summary{{background:var(--bg-3);
  color:var(--ink)}}
.head-tabs .nav-more details>ul{{position:absolute;inset-inline-start:0;inset-inline-end:auto;
  top:calc(100% + 8px);min-width:200px;margin:0!important;padding:8px!important;background:#fff;
  border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 45px rgba(9,30,48,.16);
  display:block!important;z-index:80}}
.head-tabs .nav-more details>ul li{{display:block}}
.head-tabs .nav-more details>ul a{{border:0;background:transparent;width:100%;height:auto;
  padding:8px 10px;font-size:13px;white-space:nowrap;border-radius:8px}}
.head-tabs .nav-more details>ul a:hover{{background:var(--bg-3)}}
.plan-cta{{display:flex;align-items:center;height:40px;padding:0 14px;border:1px solid var(--brand);
  border-radius:10px;background:#fff;color:var(--brand);font-size:13px;font-weight:600;
  white-space:nowrap;text-decoration:none;flex:0 0 auto}}
.plan-cta:hover{{background:var(--brand);color:#fff;text-decoration:none}}
@media(min-width:900px){{
  .head-tabs{{overflow:visible;flex-wrap:wrap}}
}}
@media(max-width:640px){{
  .head-top{{min-height:52px;padding:6px 12px}}
  .head-top .logo img{{height:30px}}
  .head-top .logo-name small{{display:none}}
  .head-tabs{{padding:8px 12px}}
  .head-top .authtext{{display:none}}
  .head-top .authlink{{width:40px!important;justify-content:center;padding:0}}
  .head-top .authlink .ava{{margin-inline-start:0}}
}}
@media(max-width:899px){{
  .head-tabs .nav-more details>ul{{position:fixed;top:112px;inset-inline-start:auto;
    inset-inline-end:12px}}
}}
.site-foot{{background:#0b2f4d;color:#c2d3e2;border-top:0}}
.site-foot h2{{color:#fff}}
.site-foot a{{color:#dbe7f1}}
.foot-bottom{{border-top:1px solid rgba(255,255,255,.16);color:#9fb6c9}}
.card,.car,.tripcard,.pday{{border-radius:12px;box-shadow:none}}
.chip{{border-radius:999px}}
.chip.on{{background:var(--brand);color:#fff;border-color:var(--brand)}}
.tag{{background:#e7f4f7;color:#0b5f73}}
.ok-note{{display:block;font-size:12px;font-weight:600;color:var(--ok);margin:2px 0 6px}}
.warn-note{{display:block;font-size:12px;font-weight:600;color:#8c5a00;margin:2px 0 6px}}
.car .ph{{background:#e8edf0;border-bottom:1px dashed #cfdae3;color:var(--ink-2)}}
main h1{{font-size:clamp(26px,3.4vw,33px);line-height:1.15;font-weight:700}}
.home-hero h1{{font-size:clamp(30px,4.5vw,40px)}}
main .lead,p.lead{{font-size:15px;color:var(--ink-2)}}
/* ═══ Drive On Trip Workspace — მაკეტის ზუსტი სტილები ═══ */
.dow{{background:#f4f7f9;border:1px solid var(--line);border-radius:12px;overflow:hidden;
  display:flex;flex-direction:column}}
.dow [hidden]{{display:none!important}}
.dow .do-scroll{{scrollbar-width:thin}}
.dow .do-scroll::-webkit-scrollbar{{width:8px;height:8px}}
.dow .do-scroll::-webkit-scrollbar-thumb{{background:#cfdae3;border-radius:8px}}
.dow-intro{{display:flex;align-items:flex-end;gap:20px;padding:12px 16px;background:#fff;
  border-bottom:1px solid var(--line)}}
.dow-h1{{margin:0;font-size:clamp(24px,3vw,38px);line-height:1.1;font-weight:700;letter-spacing:-.01em}}
.dow-sub{{margin:0;font-size:14px;color:var(--ink-2);max-width:560px}}
.dow-intro-b{{display:flex;gap:8px;margin-inline-start:auto;flex:0 0 auto}}
.dow-btn{{height:42px;padding:0 16px;border:0;border-radius:10px;font-size:14px;font-weight:600;
  cursor:pointer;display:inline-flex;align-items:center;justify-content:center}}
.dow-btn.navy{{background:var(--brand);color:#fff}}
.dow-btn.navy:hover{{background:#123f66}}
.dow-btn.outline{{background:#fff;color:var(--brand);border:1px solid var(--brand)}}
.dow-btn.outline:hover{{background:#eef4f8}}
.dow-btn.ghost{{background:#fff;color:var(--ink);border:1px solid var(--line)}}
.dow-btn.ghost:hover{{background:#f1f6f8}}
.dow-btn.teal{{background:#0b7a90;color:#fff;text-align:start;justify-content:flex-start;
  padding:0 12px;font-size:13px}}
.dow-btn.teal:hover{{background:#096377}}
.dow-btn.teal.big{{height:44px;font-size:14px}}
.dow-btn.sm{{height:36px;padding:0 12px;font-size:13px}}
.dow-formwrap{{background:#fff;border-bottom:1px solid var(--line);padding:10px 16px;
  display:flex;flex-direction:column;gap:8px;position:relative;z-index:60}}
.dow-prow{{display:grid;grid-template-columns:minmax(200px,1.5fr) auto 150px 150px 132px 132px minmax(180px,1fr);
  gap:8px;align-items:end}}
.dow-f{{display:flex;flex-direction:column;gap:4px;position:relative;min-width:0}}
.dow-f>label,.dow-f>span{{font-size:11px;font-weight:600;color:var(--ink-2)}}
.dow-f input,.dow-f select{{height:42px;padding:0 10px;border:1px solid var(--line);
  border-radius:10px;background:#fff;width:100%;font-size:14px;color:var(--ink)}}
.dow-f input[type=date]{{padding:0 8px;min-width:0}}
.dow-fbtn{{height:42px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:#fff;
  display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:13px;cursor:pointer;color:var(--ink)}}
.dow-fbtn:hover{{background:#f1f6f8}}
.dow-step{{height:42px;display:grid;grid-template-columns:38px 1fr 38px;border:1px solid var(--line);
  border-radius:10px;overflow:hidden;background:#fff}}
.dow-step button{{border:0;background:#fff;font-size:16px;font-weight:600;cursor:pointer;color:var(--ink)}}
.dow-step button:first-child{{border-inline-end:1px solid var(--line)}}
.dow-step button:last-child{{border-inline-start:1px solid var(--line)}}
.dow-step button:hover{{background:#f1f6f8}}
.dow-step div{{display:grid;place-items:center;font-size:14px;font-weight:600;white-space:nowrap}}
.dow-suggest{{position:absolute;top:calc(100% + 6px);inset-inline:0;max-height:236px;overflow:auto;background:#fff;
  border:1px solid var(--line);border-radius:10px;box-shadow:0 12px 24px rgba(14,35,51,.14);z-index:80}}
.dow-suggest button{{display:flex;width:100%;align-items:center;gap:8px;padding:9px 10px;border:0;
  border-bottom:1px solid #f0f4f7;background:#fff;text-align:start;cursor:pointer}}
.dow-suggest button:hover{{background:#f1f6f8}}
.dow-suggest b{{font-size:13px;font-weight:600;color:var(--ink)}}
.dow-suggest small{{font-size:12px;color:var(--ink-2);margin-inline-start:auto}}
.dow-sug-none{{padding:12px 10px;font-size:13px;color:var(--ink-2)}}
.dow-brow{{display:flex;align-items:center;gap:10px;flex-wrap:wrap}}
.dow-bud{{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--line);
  border-radius:10px;background:#fbfdfe}}
.dow-bud>span{{font-size:12px;font-weight:600;color:var(--ink-2);white-space:nowrap}}
.dow-budstep{{display:grid;grid-template-columns:30px 60px 30px;height:32px;border:1px solid var(--line);
  border-radius:8px;overflow:hidden;background:#fff}}
.dow-budstep button{{border:0;background:#fff;font-weight:600;cursor:pointer;color:var(--ink)}}
.dow-budstep button:first-child{{border-inline-end:1px solid var(--line)}}
.dow-budstep button:last-child{{border-inline-start:1px solid var(--line)}}
.dow-budstep input{{border:0;text-align:center;font-size:13px;font-weight:600;min-width:0;color:var(--ink)}}
.dow-bydaybtn{{height:32px;padding:0 8px;border:1px solid var(--line);border-radius:8px;background:#fff;
  font-size:12px;cursor:pointer;color:var(--ink)}}
.dow-bydaybtn:hover{{background:#f1f6f8}}
.dow-meterwrap{{flex:1;min-width:240px;display:flex;flex-direction:column;gap:4px}}
.dow-meterlabels{{display:flex;gap:12px;font-size:12px;color:var(--ink-2)}}
.dow-meterlabels strong{{color:var(--ink)}}
.dow-meterlabels strong.ok{{color:var(--ok)}}
.dow-meter{{height:8px;background:#e9eff4;border-radius:999px;overflow:hidden}}
.dow-meter>div{{height:100%;background:var(--accent);width:0}}
.dow-tripbtns{{display:flex;align-items:center;gap:6px}}
.dow-msg{{font-size:12px;color:var(--ok)}}
.dow-tourchip{{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid #cbe8ee;
  border-radius:10px;background:#eefafc}}
.dow-tourchip b{{font-size:12px;font-weight:700;color:#0b5f73}}
.dow-tourchip span{{font-size:12px;color:var(--ink-2)}}
.dow-tourchip button{{width:24px;height:24px;border:1px solid #cbe8ee;border-radius:8px;background:#fff;
  line-height:1;cursor:pointer}}
.dow-daygrid{{display:flex;gap:8px;flex-wrap:wrap;padding:8px;border:1px solid var(--line);
  border-radius:10px;background:#fbfdfe}}
.dow-dayrow{{display:flex;align-items:center;gap:6px;padding:4px 6px;border:1px solid #e6edf2;
  border-radius:8px;background:#fff}}
.dow-dayrow span{{font-size:12px;color:var(--ink-2)}}
.dow-dayrow b{{font-size:12px;font-weight:600;min-width:38px;text-align:center}}
.dow-dayrow button{{width:24px;height:24px;border:1px solid var(--line);border-radius:6px;background:#fff;cursor:pointer}}
.dow-tabs{{display:none;gap:6px;padding:8px 12px;background:#fff;border-bottom:1px solid var(--line)}}
.dow-tabs button{{flex:1;height:40px;border:1px solid var(--line);border-radius:10px;background:#fff;
  font-size:13px;font-weight:600;cursor:pointer;color:var(--ink)}}
.dow-tabs button.on{{background:var(--brand);border-color:var(--brand);color:#fff}}
.dow-ws{{flex:1 1 auto;min-height:320px;display:grid;grid-template-columns:352px 1fr;height:72vh}}
.dow-places{{background:#fff;border-inline-end:1px solid var(--line);display:flex;flex-direction:column;
  min-height:0;overflow:hidden}}
.dow-filters{{padding:10px 12px;border-bottom:1px solid #eef3f6;display:flex;flex-direction:column;gap:8px}}
.dow-filters input[type=search]{{height:40px;padding:0 10px;border:1px solid var(--line);border-radius:10px;
  background:#fff;font-size:14px;color:var(--ink)}}
.dow-chiprow{{display:flex;gap:6px;flex-wrap:wrap}}
.dow-chip{{height:30px;padding:0 10px;border:1px solid var(--line);border-radius:999px;background:#fff;
  color:var(--ink);font-size:12px;font-weight:600;cursor:pointer}}
.dow-chip.on{{background:var(--brand);border-color:var(--brand);color:#fff}}
.dow-selrow{{display:flex;gap:6px}}
.dow-selrow select{{flex:1;height:38px;padding:0 8px;border:1px solid var(--line);border-radius:10px;
  background:#fff;font-size:13px;min-width:0;color:var(--ink)}}
.dow-counters{{display:flex;justify-content:space-between;font-size:12px;color:var(--ink-2)}}
.dow-list{{flex:1;min-height:0;overflow:auto}}
.dow-place{{display:flex;gap:10px;padding:9px 12px;border-bottom:1px solid #f1f5f8;align-items:flex-start;
  background:#fff}}
.dow-place.on{{background:#f4fcfd}}
/* RentUp ჰედერის ვორდმარკი */
.head-top .logo .logo-rentup{{height:36px;width:auto;display:block}}
@media(max-width:760px){{.head-top .logo .logo-rentup{{height:30px}}}}

/* Landing — ჰერო ფოტო + 4 ბარათი + სტატისტიკა (მაკეტის პორტი) */
.land{{background:#eef2f5;border-bottom:1px solid var(--line);padding:18px;display:flex;justify-content:center}}
.land-shell{{width:100%;max-width:1180px;background:#fff;border:1px solid #e2e9ee;border-radius:22px;overflow:hidden;display:flex;flex-direction:column}}
.land-hero{{position:relative;background:#eaf1f6;min-height:min(88vh,760px);display:flex;flex-direction:column}}
.land-hero-photo{{position:relative;flex:1;min-height:220px}}
.land-hero-img{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}}
.land-hero-fade{{position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(90deg,rgba(255,255,255,.97) 0%,rgba(255,255,255,.92) 30%,rgba(255,255,255,.42) 56%,rgba(255,255,255,.06) 78%,rgba(255,255,255,0) 100%)}}
/* RTL-ში ტექსტი მარჯვნივ დგას: ნათელი მხარეც და ფოტოს ცარიელი ნახევარიც იქ გადადის. */
[dir=rtl] .land-hero-fade{{background:linear-gradient(270deg,rgba(255,255,255,.97) 0%,rgba(255,255,255,.92) 30%,rgba(255,255,255,.42) 56%,rgba(255,255,255,.06) 78%,rgba(255,255,255,0) 100%)}}
[dir=rtl] .land-hero-img{{transform:scaleX(-1)}}
.land-hero-copy{{position:relative;pointer-events:none;padding:56px 40px 0;display:flex;flex-direction:column;gap:14px;max-width:620px}}
.land-hero-copy h1{{margin:0;font-size:40px;line-height:1.16;font-weight:800;letter-spacing:-.4px;color:#0e2333;text-wrap:pretty}}
.land-hero-copy p{{margin:0;font-size:16px;line-height:1.5;color:#41525f;max-width:400px;text-wrap:pretty}}
.land-cards{{position:relative;flex:0 0 auto;padding:18px 24px 22px;display:grid;grid-template-columns:repeat(4,1fr);gap:16px}}
.land-card{{border:1px solid;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;
  box-shadow:0 3px 12px rgba(14,35,51,.08);color:#0e2333;text-decoration:none;
  transition:transform .16s ease,box-shadow .16s ease}}
.land-card:hover{{transform:translateY(-3px);box-shadow:0 10px 26px rgba(14,35,51,.13);color:#0e2333;text-decoration:none}}
.land-card-img{{display:block;aspect-ratio:6/5}}
.land-card-img img{{width:100%;height:100%;object-fit:cover;display:block}}
.land-card-body{{flex:1;display:flex;flex-direction:column;gap:8px;padding:14px 14px 16px;text-align:start}}
.land-card-body b{{font-size:17px;font-weight:700;line-height:1.25}}
.land-card-body>span:not(.land-arrow){{font-size:13px;line-height:1.5;color:#41525f;flex:1}}
.land-arrow{{width:38px;height:38px;border-radius:999px;background:#fff;border:1px solid;display:grid;place-items:center;margin-top:4px}}
.land-arrow svg{{transition:transform .16s ease}}
.land-card:hover .land-arrow svg{{transform:translateX(3px)}}
[dir=rtl] .land-arrow svg{{transform:scaleX(-1)}}
[dir=rtl] .land-card:hover .land-arrow svg{{transform:translateX(-3px) scaleX(-1)}}
.land-stats{{display:grid;grid-template-columns:repeat(4,1fr);margin:16px 24px 24px;border:1px solid #e6edf2;border-radius:16px;background:#fff;overflow:hidden}}
.land-stat{{display:flex;align-items:center;gap:12px;padding:18px 20px;border-inline-end:1px solid #eef3f6}}
.land-stat:last-child{{border-inline-end:0}}
.land-stat-ico{{width:38px;height:38px;border-radius:10px;display:grid;place-items:center;flex:0 0 auto}}
.land-stat-t{{display:flex;flex-direction:column;line-height:1.25;min-width:0}}
.land-stat-t b{{font-size:20px;font-weight:700}}
.land-stat-t span{{font-size:12px;color:#5a6b7b}}
@media(max-width:900px){{.land-cards{{grid-template-columns:repeat(2,1fr)}}.land-stats{{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .land-stat:nth-child(2){{border-inline-end:0}}.land-stat{{border-bottom:1px solid #eef3f6}}
  .land-stat:nth-child(3),.land-stat:nth-child(4){{border-bottom:0}}}}
/* F-1 · The hero carried no call to action at any viewport width, so the
   first screen of a rental site asked for nothing. One primary action, one
   secondary; the copy block is pointer-events:none so the buttons need their
   own pointer-events back or they are decorative. */
.land-hero-cta{{display:flex;flex-wrap:wrap;gap:10px;pointer-events:auto;margin-top:4px}}
.land-hero-cta .btn{{min-height:48px;padding:0 22px;font-size:15.5px;font-weight:600}}
.land-hero-cta .btn.ghost{{background:color-mix(in srgb,#fff 88%,transparent);
  border-color:color-mix(in srgb,var(--brand) 22%,transparent);color:var(--brand-ink)}}
.land-hero-cta .btn.ghost:hover{{background:#fff}}

@media(max-width:640px){{.land-cards{{grid-template-columns:1fr}}
  .land{{padding:10px}}.land-shell{{border-radius:16px}}.land-stats{{margin:14px 14px 18px}}
  .land-stat{{padding:14px 10px;gap:8px}}.land-stat-ico{{width:34px;height:34px}}
  .land-stat-t span{{overflow-wrap:anywhere}}
  /* F-7 · At 390px the headline and lead were clipped: the copy is nested
     inside the photo box and was overlaid on a full-bleed image with no room
     of its own. On small screens the photo becomes a band across the top and
     the copy takes the space under it — same markup, no overlap, nothing cut.
     (Giving the copy an opaque background instead would hide the photo, since
     the copy is a child of the photo container.) */
  .land-hero{{min-height:0}}
  .land-hero-photo{{min-height:0;display:flow-root}}
  .land-hero-img{{height:min(210px,30vh);bottom:auto}}
  .land-hero-fade,[dir=rtl] .land-hero-fade{{height:min(210px,30vh);inset-block-end:auto;
    background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(255,255,255,.72))}}
  .land-hero-copy{{padding:calc(min(210px,30vh) + 18px) 16px 22px;max-width:none}}
  .land-hero-copy h1{{font-size:clamp(25px,7.2vw,31px)}}
  .land-hero-copy p{{max-width:none}}
  .land-hero-cta .btn{{flex:1 1 46%;padding:8px 12px;line-height:1.3}}
}}

/* Workspace intro — ჰერო ზოლი ფოტოთი და მოტივტივე დამგეგმავი ბარათი */
.dow-intro{{position:relative;min-height:146px;padding:18px 16px 22px!important;background:#e7eef4!important;overflow:hidden}}
.dow-intro::before{{content:"";position:absolute;inset:0;background:url("/assets/rentup-planner-hero.jpg") center/cover no-repeat}}
.dow-intro::after{{content:"";position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(90deg,rgba(255,255,255,.96) 0%,rgba(255,255,255,.9) 34%,rgba(255,255,255,.3) 62%,rgba(255,255,255,0) 100%)}}
[dir=rtl] .dow-intro::before{{transform:scaleX(-1)}}
[dir=rtl] .dow-intro::after{{background:linear-gradient(270deg,rgba(255,255,255,.96) 0%,rgba(255,255,255,.9) 34%,rgba(255,255,255,.3) 62%,rgba(255,255,255,0) 100%)}}
.dow-intro>*{{position:relative;z-index:2}}
.dow-intro h1{{font-size:30px!important}}
.dow-prow{{background:#fff;border:1px solid var(--line)!important;border-radius:14px;
  box-shadow:0 3px 12px rgba(14,35,51,.08);margin:0!important;position:relative;z-index:60}}
.dow-cattiles{{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}}
.dow-cattiles::-webkit-scrollbar{{display:none}}
.dow-cattile{{flex:0 0 auto;width:56px;height:56px;border:1px solid #dde5ec;border-radius:12px;background:#fff;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:#5a6b7b;cursor:pointer}}
.dow-cattile span:last-child{{font-size:10px;font-weight:600;line-height:1}}
.dow-cattile.on{{border-color:#0d94ae;background:#e6f2f6;color:#0b2f4d}}
.dow-selpill{{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;
  padding:7px 12px;background:rgba(255,255,255,.97);border:1px solid var(--line);border-radius:12px;
  box-shadow:0 6px 18px rgba(14,35,51,.16);z-index:405;font-size:12px;font-weight:600;color:#41525f;white-space:nowrap}}
.dow-selpill b{{min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:#0b2f4d;color:#fff;
  font-size:11px;font-weight:700;display:grid;place-items:center}}
.dow-ava.thumb{{width:64px;height:52px;border-radius:8px;overflow:hidden;position:relative;flex:0 0 auto}}
.dow-ava.thumb img{{width:100%;height:100%;object-fit:cover;display:block}}
.dow-ava.thumb .dow-selbadge{{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:999px;
  background:#0d94ae;color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center}}

/* სტანდარტული ტურების გვერდი */
.tours-grid .tour-card img{{width:100%;height:170px;object-fit:cover;border-radius:10px;margin:0 0 10px}}
.card.stop-card .stop-img{{display:block;margin:0 0 10px}}
.card.stop-card .stop-img img{{width:100%;height:150px;object-fit:cover;border-radius:10px;display:block}}
.tour-card .tour-meta{{color:var(--ink-2);font-size:13px;margin:2px 0 8px}}
.tour-card .row{{display:flex;gap:8px;margin-top:auto;padding-top:8px}}

/* ჩემი ტური — მომხმარებლის მარშრუტის ცალკე გვერდი */
.trip-map{{height:460px;border:1px solid var(--line);border-radius:14px;overflow:hidden;margin:0 0 8px}}
.trip-status{{font-size:13px;color:#8c5a00;margin:0 0 14px}}
.trip-empty{{background:#fff;border:1px solid var(--line);border-radius:14px;padding:26px;text-align:center}}
.trip-empty h2{{margin:0 0 6px}}
.trip-days{{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin:0 0 26px}}
.trip-day{{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px}}
.trip-day h3{{margin:0 0 8px;font-size:16px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}}
.trip-day h3 small{{font-weight:600;color:var(--brand-2)}}
.trip-day ol{{margin:0;padding-inline-start:18px;display:flex;flex-direction:column;gap:7px}}
.trip-day li{{font-size:14px}}
.trip-day li small{{display:block;color:var(--ink-2);font-size:12px}}
.trip-day.back{{background:#f7f9fb}}
.trip-day.back p{{margin:0;font-size:13px;color:var(--ink-2)}}
.trip-card img{{width:100%;height:150px;object-fit:cover;border-radius:10px;margin:0 0 10px}}
.trip-msg{{margin:10px 0 0;font-size:13px;color:var(--ok)}}
@media print{{
  .site-head,.site-foot,.crumbs,.cta,.trip-status,.booking-dialog{{display:none!important}}
  .trip-map{{height:320px}}
}}
.dow-det{{color:#0b5f73;font-weight:600}}
.dow-place.dim .dow-det{{color:#6b7a88;font-weight:500}}
.dow-grab{{flex:0 0 auto;width:22px;align-self:center;margin-inline-start:-4px;color:#8ba0b2;
  font-size:15px;line-height:1;text-align:center;cursor:grab;user-select:none;touch-action:none}}
.dow-grab:active{{cursor:grabbing;color:#0d94ae}}
.dow-place.dragging{{opacity:.9;background:#eefafc;box-shadow:0 8px 20px rgba(14,35,51,.14);
  border-radius:10px;position:relative;z-index:3}}
.dow-place.dim .dow-place-n{{color:#4d5b69}}
.dow-place input[type=checkbox]{{width:18px;height:18px;margin-top:12px;accent-color:var(--accent);flex:0 0 auto}}
.dow-place-main{{flex:1;min-width:0;display:flex;gap:10px;border:0;background:transparent;padding:0;
  text-align:start;cursor:pointer}}
.dow-place-main:disabled,.dow-place input[type=checkbox]:disabled{{cursor:not-allowed}}
.dow-ava{{width:44px;height:44px;border-radius:8px;background:#e8eff4;color:var(--brand);display:grid;
  place-items:center;font-size:13px;font-weight:700;flex:0 0 auto}}
.dow-place-t{{display:flex;flex-direction:column;gap:2px;min-width:0}}
.dow-place-t>span{{font-size:12px;color:var(--ink-2)}}
.dow-place-n{{font-size:14px;font-weight:600;line-height:1.25;color:var(--ink)}}
.dow-info{{width:30px;height:30px;margin-top:7px;border:1px solid var(--line);border-radius:8px;
  background:#fff;flex:0 0 auto;cursor:pointer;display:grid;place-items:center}}
.dow-info:hover{{background:#f1f6f8}}
.dow-empty{{padding:24px 16px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}}
.dow-empty b{{font-size:14px;font-weight:600}}
.dow-empty span{{font-size:13px;color:var(--ink-2)}}
.dow-mapcol{{position:relative;min-height:0;background:#eaf0f4}}
#dowmap{{position:absolute;inset:0;background:#eaf0f4}}
#dowmap .leaflet-container{{font-family:inherit}}
.do-cluster{{background:#0b2f4d;color:#fff;border:2px solid #fff;border-radius:999px;display:grid;
  place-items:center;font-weight:700;font-size:13px;box-shadow:0 0 0 3px rgba(11,47,77,.14)}}
.do-pin{{border-radius:999px;border:2px solid #fff;display:grid;place-items:center;font-size:11px;
  font-weight:700;color:#fff;box-shadow:0 1px 2px rgba(14,35,51,.3)}}
.do-wx{{background:rgba(255,255,255,.86);border:1px solid #dde5ec;border-radius:8px;padding:1px 6px;
  font-size:11px;color:#5a6b7b;white-space:nowrap}}
.dow-mapover{{position:absolute;top:10px;inset-inline:10px;display:flex;gap:8px;align-items:flex-start;
  pointer-events:none;z-index:400}}
.dow-routechips{{flex:1;min-width:0;display:flex;gap:6px;overflow:auto;pointer-events:auto;padding:2px}}
.dow-stop{{display:flex;align-items:center;gap:6px;padding:5px 8px;background:#fff;border:1px solid var(--line);
  border-radius:999px;box-shadow:0 1px 2px rgba(14,35,51,.08);white-space:nowrap}}
.dow-stop b{{font-size:12px;font-weight:600}}
.dow-stop small{{font-size:11px;color:var(--ink-2)}}
.dow-stop button{{width:20px;height:20px;border:1px solid var(--line);border-radius:6px;background:#fff;
  font-size:10px;cursor:pointer;padding:0}}
.dow-stop-i{{width:20px;height:20px;border-radius:999px;background:var(--brand);color:#fff;font-size:11px;
  font-weight:700;display:grid;place-items:center;flex:0 0 auto}}
.dow-routepanel .dow-stop{{border-radius:10px;white-space:normal}}
.dow-routepanel .dow-stop b{{font-size:13px;min-width:0}}
.dow-routepanel .dow-stop small{{margin-inline-start:auto;white-space:nowrap}}
.dow-mapbtns{{display:flex;gap:6px;pointer-events:auto}}
.dow-mapbtns button{{height:34px;padding:0 10px;border:1px solid var(--line);border-radius:10px;
  background:#fff;font-size:12px;font-weight:600;cursor:pointer;color:var(--ink)}}
.dow-mapbtns button.on{{background:#e6f6f9}}
.dow-status{{position:absolute;top:56px;left:50%;transform:translateX(-50%);padding:6px 12px;
  background:#0b2f4d;color:#fff;border-radius:999px;font-size:12px;z-index:420}}
.dow-status.err{{background:#fff;border:1px solid #e6c9c4;color:#8c2d20}}
.dow-legend{{position:absolute;bottom:10px;inset-inline-start:10px;display:flex;gap:10px;padding:7px 10px;
  background:rgba(255,255,255,.94);border:1px solid var(--line);border-radius:10px;font-size:11px;
  color:var(--ink-2);z-index:400;flex-wrap:wrap}}
.dow-legend span{{display:flex;align-items:center;gap:5px}}
.dow-legend i{{width:10px;height:10px;border-radius:999px;display:inline-block}}
.dow-car{{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px;display:flex;
  flex-direction:column;gap:6px}}
.dow-car.float{{position:absolute;bottom:10px;inset-inline-end:10px;width:330px;
  box-shadow:0 8px 20px rgba(14,35,51,.12);z-index:400}}
.dow-car-h{{display:flex;justify-content:space-between;align-items:baseline;gap:8px}}
.dow-car-n{{font-size:14px;font-weight:700}}
.dow-car-p{{font-size:13px;font-weight:700;color:var(--ok)}}
.dow-car-s,.dow-car-r{{font-size:12px;color:var(--ink-2)}}
.dow-detail{{position:absolute;top:56px;inset-inline-end:10px;width:308px;max-height:calc(100% - 130px);
  overflow:auto;background:#fff;border:1px solid var(--line);border-radius:12px;
  box-shadow:0 10px 26px rgba(14,35,51,.14);padding:12px;display:flex;flex-direction:column;gap:8px;z-index:410}}
.dow-dhead{{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}}
.dow-dhead b{{font-size:15px;font-weight:700}}
.dow-dhead button,.dow-dh-r button{{width:26px;height:26px;border:1px solid var(--line);border-radius:8px;
  background:#fff;cursor:pointer}}
.dow-ditem{{display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid #eef3f6;border-radius:10px}}
.dow-ditem b{{font-size:14px;font-weight:600}}
.dow-ditem>span{{font-size:12px;color:var(--ink-2)}}
.dow-ditem-b{{display:flex;gap:6px;margin-top:2px;flex-wrap:wrap;align-items:center}}
.dow-ditem-b .a{{height:34px;padding:0 10px;border:0;border-radius:8px;background:var(--brand);color:#fff;
  font-size:12px;font-weight:600;cursor:pointer}}
.dow-ditem-b .v{{height:34px;padding:0 10px;border:1px solid var(--line);border-radius:8px;background:#fff;
  font-size:12px;cursor:pointer;color:var(--ink)}}
.dow-ditem-link{{font-size:12px}}
.dow-routepanel{{padding:10px 12px;border-bottom:1px solid #eef3f6;display:flex;flex-direction:column;
  gap:8px;background:#fbfdfe}}
.dow-rpmeta{{display:flex;gap:10px;font-size:12px;color:var(--ink-2);flex-wrap:wrap}}
.dow-rpmeta strong{{color:var(--ink)}}
.dow-rpmeta strong.ok{{color:var(--ok)}}
.dow-nostops{{font-size:13px;color:var(--ink-2)}}
.dow-overlay{{position:fixed;inset:0;background:rgba(14,35,51,.42);z-index:900;display:flex}}
.dow-overlay.right{{justify-content:flex-end}}
.dow-overlay.center{{display:grid;place-items:center;padding:16px}}
.dow-overlay[hidden]{{display:none}}
.dow-scrim{{flex:1;border:0;background:transparent;cursor:pointer}}
.dow-overlay.center .dow-scrim{{position:absolute;inset:0;width:100%;height:100%}}
.dow-drawer{{width:520px;max-width:100%;background:#fff;height:100%;overflow:auto;display:flex;
  flex-direction:column}}
.dow-drawerhead{{position:sticky;top:0;background:#fff;border-bottom:1px solid var(--line);padding:12px;
  display:flex;flex-direction:column;gap:8px;z-index:5}}
.dow-dh-r{{display:flex;justify-content:space-between;align-items:center}}
.dow-dh-r>span{{font-size:17px;font-weight:700}}
.dow-dh-r button{{width:32px;height:32px}}
.dow-drawerhead input{{height:40px;padding:0 10px;border:1px solid var(--line);border-radius:10px;
  font-size:14px;color:var(--ink)}}
.dow-tf{{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px}}
.dow-tf select{{height:38px;border:1px solid var(--line);border-radius:10px;background:#fff;font-size:12px;
  padding:0 6px;min-width:0;color:var(--ink)}}
.dow-tlist{{padding:12px;display:flex;flex-direction:column;gap:10px}}
.dow-tour{{display:grid;grid-template-columns:132px 1fr;gap:10px;border:1px solid var(--line);
  border-radius:12px;overflow:hidden;background:#fff}}
.dow-tour-ph{{position:relative;min-height:132px;background:#eef3f6;display:grid;place-items:center;
  font-size:12px;color:var(--ink-2);padding:6px;text-align:center}}
.dow-tour-ph img{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}}
.dow-tour-in{{display:flex;flex-direction:column;gap:4px;padding:10px 10px 10px 0}}
.dow-tour-in b{{font-size:15px;font-weight:700}}
.dow-tour-in>span{{font-size:12px;color:var(--ink-2)}}
.dow-tour-in button{{margin-top:4px;height:38px;padding:0 12px;border:0;border-radius:10px;
  background:var(--brand);color:#fff;font-size:13px;font-weight:600;text-align:start;align-self:flex-start;
  cursor:pointer}}
[dir=rtl] .dow-tour-in{{padding:10px 0 10px 10px}}
.dow-modal{{width:460px;max-width:100%;background:#fff;border-radius:12px;border:1px solid var(--line);
  padding:14px;display:flex;flex-direction:column;gap:10px;position:relative;z-index:2}}
.dow-bdone{{display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid #cfe9dd;
  border-radius:10px;background:#f2fbf7}}
.dow-bdone b{{font-size:14px;font-weight:700;color:var(--ok)}}
.dow-bcar{{padding:10px;border:1px solid #eef3f6;border-radius:10px;display:flex;flex-direction:column;gap:4px}}
.dow-bcar span:first-child{{font-size:13px;font-weight:600}}
.dow-bcar span:last-child{{font-size:12px;color:var(--ink-2)}}
#dowbform{{display:flex;flex-direction:column;gap:10px}}
.dow-brow2{{display:grid;grid-template-columns:1fr 1fr;gap:8px}}
.dow-brow2 label{{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink-2)}}
.dow-brow2 input{{height:42px;padding:0 10px;border:1px solid var(--line);border-radius:10px;
  font-size:14px;color:var(--ink)}}
.dow-alert{{font-size:12px;color:#8c2d20}}
.dow-btn.tealsolid{{background:#0b7a90;color:#fff;text-decoration:none}}
.dow-btn.tealsolid:hover{{background:#096377;color:#fff}}
.dow-ret{{display:flex;gap:6px;align-items:center}}
.dow-ret select,.dow-ret input{{height:36px;padding:0 8px;border:1px solid var(--line);border-radius:10px;
  background:#fff;font-size:12.5px;color:var(--ink);max-width:230px}}
.dow-meterhint{{color:var(--brand-2);font-weight:600}}
.dow-meter>div.high{{background:#d98324}}
.dow-meter>div.full{{background:#c0392b}}
.dow-msg.warn{{color:#8c5a00}}
.dow-undo{{margin-inline-start:8px;height:26px;padding:0 10px;border:1px solid var(--line);
  border-radius:8px;background:#fff;font-size:12px;font-weight:600;cursor:pointer;color:var(--brand)}}
.dow-ava.img{{padding:0;overflow:hidden;background:#e8eff4}}
.dow-ava.img img{{width:100%;height:100%;object-fit:cover;display:block}}
.dow-ava.sel{{background:#cdeef4}}
.dow-place.dim{{opacity:.45}}
.dow-place.dim .dow-ava.img img{{filter:grayscale(.8)}}
.dow-tabbadge{{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;
  margin-inline-start:4px;background:var(--accent);color:#fff;border-radius:999px;font-size:11px}}
.dow-tabs button.on .dow-tabbadge{{background:#fff;color:var(--brand)}}
.dow-mcta{{position:sticky;bottom:0;z-index:80;display:flex;align-items:center;gap:10px;
  padding:10px 12px;background:#fff;border-top:1px solid var(--line);
  box-shadow:0 -6px 18px rgba(14,35,51,.08)}}
.dow-mcta span{{flex:1;font-size:13px;font-weight:700;min-width:0}}
@media(min-width:961px){{.dow-mcta{{display:none}}}}
.dow-car-sel{{height:34px;padding:0 8px;border:1px solid var(--line);border-radius:8px;background:#fff;
  font-size:12.5px;color:var(--ink);width:100%}}
.dow-car.teaser{{background:#eefafc;border-color:#cbe8ee}}
.dow-ditem-img{{width:100%;height:120px;object-fit:cover;border-radius:8px;display:block}}
.dow-tstops{{display:flex;gap:6px;flex-wrap:wrap;margin-top:2px}}
.dow-tstop{{display:flex;flex-direction:column;align-items:center;gap:2px;width:56px;text-decoration:none}}
.dow-tstop img,.dow-tstop i{{width:52px;height:40px;border-radius:6px;object-fit:cover;display:grid;
  place-items:center;background:#e8eff4;color:var(--brand);font-style:normal;font-weight:700;font-size:13px}}
.dow-tstop span{{font-size:10px;color:var(--ink-2);max-width:56px;white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis}}
.dow-tstop:hover span{{color:var(--brand-2)}}
.dow-bprice{{font-size:14px;font-weight:700;color:var(--ok)}}
.dow-reassure{{font-size:12px;color:var(--ink-2)}}
.dow-brow2 input.bad{{border-color:#c0392b}}
.maphero .wrap{{padding-block:0}}
@media(max-width:1180px){{.dow-prow{{grid-template-columns:repeat(3,minmax(0,1fr))}}}}
@media(max-width:960px){{
  .dow-ws{{grid-template-columns:1fr;height:auto;min-height:70vh}}
  .dow-places{{display:var(--m-places,none);border-inline-end:0;max-height:60vh}}
  .dow-mapcol{{display:var(--m-map,none);height:60vh}}
  .dow-intro{{flex-direction:column;align-items:flex-start}}
  .dow-h1{{font-size:26px}}
  .dow-prow{{grid-template-columns:repeat(2,minmax(0,1fr))}}
  .dow-tabs{{display:flex;position:sticky;top:0;z-index:75}}
  .dow-drawer{{width:100%}}
  .dow-car.float{{width:calc(100% - 20px)}}
  .dow-stop button{{width:34px;height:34px;font-size:13px}}
  .dow-stop button.x{{margin-inline-start:6px}}
  .dow-ret select{{max-width:100%}}
}}
/* ── მაკეტის სექციები: სათაური + მარჯვენა ღილაკები, ბარათების ბადეები ── */
.sec-head{{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:14px}}
.sec-head>div{{flex:1 1 320px}}
.sec-head h2{{margin:0 0 4px;font-size:24px;font-weight:700}}
.sec-head .lead{{margin:0}}
.sec-head .btn{{flex:0 0 auto}}
.tour-grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(420px,100%),1fr));gap:14px}}
.tourcard{{background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;
  display:flex;flex-direction:column}}
.tourcard .ph{{min-height:150px;background:#e8edf0;border-bottom:1px dashed #cfdae3;
  display:grid;place-items:center;color:var(--ink-2);font-size:13px;padding:8px;text-align:center}}
.tourcard .ph img{{width:100%;height:170px;object-fit:cover;display:block}}
.tourcard .in{{padding:12px 14px 14px;display:flex;flex-direction:column;gap:6px;flex:1}}
.tourcard .in>.btns{{margin-top:auto}}
.trow{{display:flex;align-items:baseline;justify-content:space-between;gap:10px}}
.trow h3{{margin:0;font-size:16px;font-weight:700}}
.trow h3 a{{color:var(--ink);text-decoration:none}}
.trow h3 a:hover{{color:var(--brand-2)}}
.trow .p{{color:var(--accent);font-weight:700;font-size:15px;white-space:nowrap}}
.trow .p small{{color:var(--ink-2);font-weight:400}}
.trow .tag{{flex:0 0 auto}}
.meta{{margin:0;font-size:13px;color:var(--ink-2)}}
.tiers{{margin:0;font-size:13px;color:var(--ink-2)}}
.tiers:empty{{display:none}}
.btns{{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}}
.btn.sm{{min-height:36px;padding:7px 13px;font-size:13px;border-radius:10px}}
.car .in{{display:flex;flex-direction:column;gap:6px}}
.car .in .sub{{margin:0;font-size:13.5px}}
.car .in>.btns{{margin-top:auto}}
.journey-steps article{{background:#fff;border:1px solid var(--line);border-radius:12px;
  box-shadow:none}}

.keyfacts{{background:var(--brand-soft,#eef5f1);border-left:4px solid var(--brand);border-radius:12px;padding:14px 18px;margin:0 0 22px}}
.keyfacts p{{margin:0 0 8px;font-size:15.5px;line-height:1.55}}
.keyfacts p:last-child{{margin:0}}
.keyfacts .meta{{font-size:13px;color:var(--ink-2)}}
[dir=rtl] .keyfacts{{border-left:0;border-right:4px solid var(--brand)}}

/* ═══ Brand · rentup.ge wordmark (2026-10-15) ═══
   The wordmark is 3.83:1 and spells the name, so earlier rules that boxed
   the old square "DO" mark into 96px / 34px must not apply to it. */
.logo img.logo-word,.head-top .logo img.logo-word{{height:{d.get('logo_height','40')}px;width:auto;
  max-width:none;flex:none;object-fit:contain;transform:none;filter:none}}
.head-top .logo{{gap:12px}}
.logo-sub{{font-family:var(--font);font-size:11px;font-weight:600;line-height:1.25;color:var(--ink-2);
  letter-spacing:.08em;text-transform:uppercase;padding-inline-start:12px;
  border-inline-start:1px solid var(--line);max-width:9.5em}}
@media (max-width:720px){{
  .logo img.logo-word,.head-top .logo img.logo-word{{height:32px}}
  .logo-sub{{display:none}}
}}
.road-pass-brand img{{width:30cqw;height:7.8cqw;object-fit:contain;object-position:left center;transform:none}}
html[dir="rtl"] .road-pass-brand img{{object-position:right center}}
.authbrand{{width:150px;height:46px}}.authbrand img{{width:150px;height:40px}}

/* ═══ ტელეფონი: გაშვებამდელი გასწორებები (2026-12-27) ═══
   ყველა მართვის ელემენტი ≥44px, ველები ≥16px (iOS უფრო პატარაზე გვერდს ზუმავს),
   და 320px-ზეც არაფერი სცდება ეკრანს. */
.lang-nav{{position:relative}}
.lang-short{{display:none}}
.article a.btn{{text-decoration:none}}
.article a.btn:not(.ghost),.article a.btn:not(.ghost):hover{{color:#fff}}
.contact-facts .v{{font-family:inherit}}
@media(max-width:760px){{
  .btn,.btn.sm{{min-height:44px}}
  .dow-intro .dow-btn{{min-height:44px}}
  .cform input,.cform textarea,.dow-f input,.dow-f select,.dow-filters input[type=search],
  .dow-selrow select,.dow-budstep input,.dow-ret select,.dow-ret input{{font-size:16px}}
  /* APK-ისა და ინსტალაციის მენიუ 40px-იან ღილაკს მიჰყვებოდა და ეკრანს სცდებოდა. */
  .head-app-menu{{position:fixed;inset-inline:12px;top:58px;min-width:0}}
  .site-foot .foot-compact a[href]{{display:inline-flex;align-items:center;min-height:44px}}
  .foot-compact nav,.foot-contact{{gap:0 20px}}
  .pstrip-head{{flex-wrap:wrap}}
  .pstrip-head h2{{min-width:0;overflow-wrap:anywhere}}
  /* ვიზიტკა: ფიქსირებული პროპორცია „კონტაქტის შენახვას" ვიწრო ეკრანზე ჭრიდა. */
  .card-languages a{{display:grid;place-items:center;min-width:44px;min-height:44px;padding:0}}
  .road-pass-card{{aspect-ratio:auto}}
  .road-pass-top{{height:auto;padding-block:8px}}
  .road-pass-body{{height:auto}}
  /* ჰედერი — პანელის სიგანეზე და არა 640px-ზე, რომ შუალედში 40px აღარ დარჩეს. */
  .head-top{{gap:6px;padding:6px 12px}}
  .head-tabs{{padding:8px 12px}}
  .head-top .authtext{{display:none}}
  .head-app summary{{width:44px;height:44px}}
  .head-top .authbox{{min-width:44px;min-height:44px}}
  .head-top .authlink{{width:44px!important;height:44px;min-height:44px;padding:0;justify-content:center}}
  .head-top .notify-button{{width:44px;height:44px}}
  .head-tabs ul a,.head-tabs .nav-more summary,.plan-cta{{height:44px}}
  .head-tabs .nav-more details>ul{{top:122px}}
  .head-tabs .nav-more details>ul a{{min-height:44px;font-size:15px}}
  /* სრული სახელი სიაშია; ჰედერში კოდი ჩანს, თორემ 320px-ზე რიგი აღარ ეტევა. */
  .lang-nav{{display:flex;align-items:center;justify-content:center;width:62px;height:44px;
    border:1px solid var(--line);border-radius:10px;background:#fff}}
  .lang-nav:focus-within{{outline:3px solid var(--accent);outline-offset:2px}}
  .lang-short{{display:flex;align-items:center;gap:5px;font-size:14px;font-weight:600;color:var(--ink)}}
  .lang-nav select{{position:absolute;inset:-1px;width:62px;height:44px;opacity:0;font-size:16px}}
  .head-top .logo{{min-height:44px}}
  .head-top .authlink .ava{{margin-inline-start:0}}
  /* დამგეგმავი (/map/): ყველა მართვა ≥44px. `.dow` წინსართი საბაზო და 640px-ის
     წესებს სპეციფიკურობით ჯობნის. */
  .dow .dow-f input,.dow .dow-f select,.dow .dow-fbtn,.dow .dow-filters input[type=search],
  .dow .dow-selrow select,.dow .dow-ret select,.dow .dow-ret input,.dow .dow-tf select,
  .dow .dow-drawerhead input,.dow .dow-car-sel{{height:44px}}
  .dow .dow-tf select,.dow .dow-drawerhead input,.dow .dow-car-sel{{font-size:16px}}
  .dow .dow-btn.sm,.dow .dow-bydaybtn,.dow .dow-tabs button,.dow .dow-chip,
  .dow .dow-mapbtns button,.dow .dow-undo,.dow .dow-ditem-b .a,.dow .dow-ditem-b .v{{height:44px}}
  .dow .dow-chip,.dow .dow-undo{{min-width:44px}}
  .dow .dow-tour-in button{{height:auto;min-height:44px;padding-block:6px}}
  .dow .dow-ditem-link{{display:inline-flex;align-items:center;min-height:44px}}
  .dow .dow-grab{{display:grid;place-items:center;min-height:44px}}
  .dow .dow-info,.dow .dow-tourchip button,.dow .dow-dayrow button,.dow .dow-stop button,
  .dow .dow-dhead button,.dow .dow-dh-r button{{flex:0 0 auto;width:44px;height:44px}}
  .dow .dow-info{{margin-top:0;margin-inline-end:-8px}}
  /* მონიშვნის ველი: 44px-იანი შეხების არე, ნახატი კვლავ 18px. */
  .dow .dow-place>input[type=checkbox]{{appearance:none;-webkit-appearance:none;display:grid;
    place-items:center;width:44px;height:44px;margin:4px -10px 0;background:transparent;border:0;
    cursor:pointer}}
  .dow .dow-place>input[type=checkbox]:first-child{{margin-inline-start:-12px}}
  .dow .dow-place>input[type=checkbox]::before{{content:"";grid-area:1/1;width:18px;height:18px;
    box-sizing:border-box;border:2px solid #8ba0b2;border-radius:4px;background:#fff}}
  .dow .dow-place>input[type=checkbox]:checked::before{{border-color:var(--accent);background:var(--accent)}}
  .dow .dow-place>input[type=checkbox]:checked::after{{content:"";grid-area:1/1;width:5px;height:10px;
    box-sizing:border-box;border:solid #fff;border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}}
  .dow .dow-step{{height:46px;grid-template-columns:44px minmax(0,1fr) 44px}}
  .dow .dow-budstep{{height:46px;grid-template-columns:44px 60px 44px}}
  /* რიგები იკეცება: ru/ka ტექსტი 320px-ზე მარჯვნივ იჭრებოდა. */
  .dow .dow-bud,.dow .dow-tripbtns,.dow .dow-ret{{flex-wrap:wrap;min-width:0;max-width:100%}}
  .dow .dow-ret select{{min-width:0;max-width:100%}}
  /* სამი 44px-იანი ღილაკი სახელს აღარ ტოვებდა ადგილს — მეორე რიგში გადადის. */
  .dow .dow-routepanel .dow-stop{{flex-wrap:wrap}}
  .dow .dow-routepanel .dow-stop b{{flex:1 1 calc(100% - 40px)}}
  .dow .dow-mapcol .leaflet-bar a{{width:44px;height:44px;line-height:44px}}
  /* ბარათი და Leaflet-ის მართვა რუკის შიგნით რჩება — ტურების პანელს ზემოდან არ ეფარება. */
  .dow .dow-mapcol{{isolation:isolate}}
  .dow .dow-detail{{top:66px;width:min(308px,calc(100% - 20px));z-index:1001}}
  .dow .dow-status{{top:106px;left:66px;right:8px;transform:none;line-height:1.35}}
  /* 44px-იანი ზუმი ზედა რიგის პირველ გაჩერებას ფარავდა — რიგის ქვემოთ ჩადის. */
  .dow .dow-mapcol .leaflet-top.leaflet-left{{top:60px}}
  /* ფილტრები გაიზარდა — სიას ორი ბარათის ადგილი მაინც უნდა დარჩეს. */
  .dow .dow-places{{max-height:80vh}}
  /* „არჩეული N" ქვემოთ მოტივტივე მანქანის ბარათის „დაჯავშნას" ფარავდა. */
  .dow .dow-selpill{{top:66px;bottom:auto}}
}}
@media(max-width:400px){{
  /* ორ სვეტში 44+44px ღილაკებს შორის რიცხვს ადგილი აღარ რჩებოდა. */
  .dow .dow-f:has(>.dow-step),.dow .dow-f:has(>#dowtransport){{grid-column:1/-1}}
}}
@media(max-width:640px){{
  .dow-intro-b{{flex-wrap:wrap;width:100%;margin-inline-start:0}}
  .dow-intro .dow-btn{{height:auto;min-height:44px;padding:8px 14px;flex:1 1 30%;text-align:center;
    justify-content:center;line-height:1.25}}
  .dow-f>label,.dow-f>span{{font-size:13px}}
  .dow-f input[type=date]{{padding:0 6px}}
  .dow-fbtn{{width:100%;min-width:0;padding:0 8px;white-space:normal;line-height:1.15;text-align:start}}
  .dow-step{{height:46px;grid-template-columns:36px minmax(0,1fr) 36px}}
  .dow-step div{{white-space:normal;text-align:center;font-size:13px;line-height:1.1}}
}}
@media(max-width:600px){{body.has-actbar .app-install-card{{bottom:calc(79px + env(safe-area-inset-bottom))}}}}
@media(max-width:560px){{
  .pstrip{{margin-inline:-12px;padding-inline:12px;scroll-padding-inline:12px}}
}}
@media(max-width:360px){{
  .logo img.logo-word,.head-top .logo img.logo-word{{height:28px}}
  /* 16px-იანი წელი კალენდრის ხატულას ებჯინებოდა. */
  .dow-f input[type=date]{{padding:0 4px;letter-spacing:-.03em}}
  .dow-f input[type=date]::-webkit-calendar-picker-indicator{{margin-inline-start:2px;width:15px}}
  .land-stat{{padding-inline:8px;gap:6px}}
  .land-stat-ico{{width:26px;height:26px}}.land-stat-ico svg{{width:15px;height:15px}}
}}

/* 404: ერთი ბლოკი ენაზე, ჩანს მხოლოდ ერთი. */
.head-top .logo[hidden]{{display:none}}
.e404 ul{{list-style:none;margin:18px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:10px}}
.e404-langs{{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:28px;padding-top:14px;border-top:1px solid var(--line)}}
.e404-langs a{{display:inline-flex;align-items:center;min-height:44px}}

/* ═══ RentUp AI · chat widget (static/assistant.js) ═══
   Emitted only when site.yml → ai_assistant.endpoint is set. The button
   sits above the mobile action bar; the panel is a sheet on phones. */
.rai{{position:fixed;inset-inline-end:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:880;
  font-family:var(--font);color:var(--ink)}}
body.has-actbar .rai{{bottom:calc(84px + env(safe-area-inset-bottom))}}
@media (min-width:761px){{body.has-actbar .rai{{bottom:calc(16px + env(safe-area-inset-bottom))}}}}
.rai-fab{{display:flex;align-items:center;gap:9px;min-height:48px;padding:8px 16px 8px 10px;border:0;border-radius:999px;
  background:#0a1a2f;color:#fff;font:inherit;font-size:14px;font-weight:700;cursor:pointer;
  box-shadow:0 10px 28px rgba(10,26,47,.32);transition:transform .15s}}
.rai-fab:hover{{transform:translateY(-1px)}}
.rai-fab:focus-visible{{outline:3px solid #15acfe;outline-offset:2px}}
.rai-mark{{width:28px;height:28px;border-radius:8px;display:block;flex:none}}
.rai-open .rai-fab{{display:none}}
.rai-panel{{width:min(400px,calc(100vw - 32px));height:min(600px,calc(100dvh - 32px));display:flex;flex-direction:column;
  background:var(--bg-2);border:1px solid var(--line);border-radius:18px;overflow:hidden;
  box-shadow:0 24px 60px rgba(10,26,47,.28)}}
.rai-panel[hidden]{{display:none}}
.rai-head{{display:flex;align-items:center;gap:10px;padding:10px 10px 10px 14px;background:#0a1a2f;color:#fff}}
.rai-head>div{{flex:1;min-width:0;line-height:1.15}}
.rai-head b{{display:block;font-size:15px}}
.rai-head small{{font-size:11.5px;opacity:.75}}
.rai-ic{{width:36px;height:36px;border:0;border-radius:10px;background:rgba(255,255,255,.1);color:#fff;font-size:20px;
  cursor:pointer;display:grid;place-items:center}}
.rai-ic:hover{{background:rgba(255,255,255,.2)}}
.rai-log{{flex:1;min-height:0;overflow:auto;padding:14px 12px;display:flex;flex-direction:column;gap:10px;
  background:var(--bg);overscroll-behavior:contain}}
.rai-msg{{max-width:88%;font-size:14.5px;line-height:1.5}}
.rai-text{{white-space:pre-wrap;word-break:break-word}}
.rai-a{{align-self:flex-start}}
.rai-a .rai-text{{background:var(--bg-2);border:1px solid var(--line);border-radius:14px 14px 14px 4px;padding:9px 12px}}
.rai-u{{align-self:flex-end}}
.rai-u .rai-text{{background:#0a1a2f;color:#fff;border-radius:14px 14px 4px 14px;padding:9px 12px}}
[dir=rtl] .rai-a .rai-text{{border-radius:14px 14px 4px 14px}}
[dir=rtl] .rai-u .rai-text{{border-radius:14px 14px 14px 4px}}
.rai-wait{{color:var(--ink-2);font-size:13px;padding:4px 6px}}
.rai-plan{{margin-top:8px;background:var(--bg-2);border:1px solid var(--line);border-radius:14px;padding:12px;
  border-inline-start:4px solid #0e64fb}}
.rai-plan-h{{display:flex;flex-direction:column;gap:2px;margin-bottom:8px}}
.rai-plan-h b{{font-size:15px}}
.rai-plan-h span{{font-size:12.5px;color:var(--ink-2)}}
.rai-plan ol{{margin:0;padding-inline-start:20px;display:grid;gap:5px}}
.rai-plan li b{{display:block;font-size:14px;font-weight:600}}
.rai-plan li small{{color:var(--ink-2);font-size:12px}}
.rai-car{{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:10px;padding:8px 10px;
  background:var(--bg-3);border-radius:10px;font-size:13.5px}}
.rai-car b{{white-space:nowrap;color:var(--ok)}}
.rai-plan-b{{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}}
.rai-plan-b button{{flex:1 1 auto;min-height:44px;padding:8px 12px;border-radius:10px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}}
.rai-map{{background:#fff;color:#0a1a2f;border:1.5px solid #0a1a2f}}
.rai-book{{background:var(--accent);color:#fff;border:0}}
.rai-book:hover{{background:var(--accent-ink)}}
.rai-quick{{display:flex;gap:6px;flex-wrap:wrap;padding:0 12px 10px;background:var(--bg)}}
.rai-quick[hidden]{{display:none}}
.rai-chip{{border:1px solid var(--line);background:var(--bg-2);color:var(--ink);border-radius:999px;padding:7px 11px;
  font:inherit;font-size:12.5px;cursor:pointer;min-height:36px}}
.rai-chip:hover{{border-color:#0e64fb;color:#0e64fb}}
.rai-form{{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));border-top:1px solid var(--line);background:var(--bg-2)}}
.rai-form textarea{{flex:1;min-width:0;resize:none;max-height:120px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;
  font:inherit;font-size:14.5px;background:var(--bg);color:var(--ink)}}
.rai-form textarea:focus{{outline:2px solid #15acfe;border-color:transparent}}
.rai-form button{{width:46px;min-height:44px;border:0;border-radius:12px;background:#0e64fb;color:#fff;font-size:18px;cursor:pointer;flex:none}}
.rai-form button:hover{{background:#0b52d1}}
[dir=rtl] .rai-form button{{transform:scaleX(-1)}}
@media (max-width:600px){{
  .rai-open{{inset:0;bottom:0}}
  .rai-panel{{width:100vw;height:100dvh;border-radius:0;border:0}}
}}
@media (prefers-reduced-motion:reduce){{.rai-fab{{transition:none}}}}

/* Region page → planner: the one button that turns "look" into "plan". */
.region-plan{{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}}
.page-head .region-plan .btn{{min-height:46px;padding:10px 18px;font-size:15px}}
"""
