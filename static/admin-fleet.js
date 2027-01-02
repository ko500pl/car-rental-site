/* admin/fleet.html — ავტოპარკი: ფასები, დეპოზიტი, ჩვენება, ახალი მანქანა.
   ═══════════════════════════════════════════════════════════════════════

   პატრონი აქედან Firestore-ის `fleet/{slug}`-ის ერთ ველს წერს — `web`-ს.
   იმავე დოკუმენტის დანარჩენ ველებს ტელეფონი (RentUp Leasor) წერს; საიტი
   (catalogue.js, booking.js) ორივეს კითხულობს. deploy არ სჭირდება.

   ## ოთხი დაპირება (2026-12-26-ის აუდიტის მერე)

   * **ველებში ის წერია, რასაც საიტი ახლა აჩვენებს.** ადრე პანელი ტელეფონის
     აგვისტოს ფასებს ხატავდა, რომლებსაც საიტი აღარ იყენებდა, და „შენახვა"
     ხელუხლებელ რიგზეც კი მათ აქვეყნებდა — მუდმივად. ახლა ნდობის წესი აქაც
     იგივეა, რაც catalogue.js-ში (tests/fleet-trust-contract.test.js ორივეს
     ადარებს); გამოუყენებელი ტელეფონის მონაცემი მხოლოდ ტექსტად ჩანს.
   * **შენახვა იმას წერს, რაც ჩანს.** ტრანზაქციაში დოკუმენტს თავიდან ვკითხულობთ:
     თუ ამასობაში შეიცვალა, არაფერი იწერება და რიგი ახლდება.
   * **აკრეფილი არ იკარგება.** შენახვა მხოლოდ თავის ბარათს ხატავს თავიდან;
     გვერდიდან გასვლა შეუნახავი ცვლილებით ჯერ კითხულობს.
   * **ცუდ კავშირზე არ ვიტყუებით.** სია მხოლოდ სერვერიდან იკითხება; ჩაწერა
     ტრანზაქციაა (ოფლაინ რიგში არ დგება და მოგვიანებით თავისით არ იგზავნება)
     და 15 წამში მთავრდება — წარმატებით ან ქართული შეცდომით.

   ## ვინ იმარჯვებს

   `web` = { ფასები, სახელი, მახასიათებლები, retired, at, by }. ტელეფონი თავის
   PATCH-ში ამ ველს არ ასახელებს, ამიტომ მისი გამოქვეყნება `web`-ს ვერ ეხება.
   `phoneLive` გამორთულია — `web` ყოველთვის მოქმედებს; ჩართულია — სანამ
   ტელეფონი იმავე მანქანას მერე არ გამოაქვეყნებს (მერე შრე ინახება, მაგრამ არ
   მოქმედებს). პანელი ზედა დონის ველს არასოდეს წერს და ტელეფონის დოკუმენტს
   ↩-ით არ შლის. ძველი ფორმა (webAt ≥ updatedAt ზედა დონეზე) ისევ ხელითაა;
   მისი შენახვა უკვე `web`-ს წერს.

   სუფთა ლოგიკა window.FH_FLEET_ADMIN_API-ზეა (tests/admin-fleet.test.js). */
(function () {
  'use strict';

  var C = window.FH_ADMIN || {};
  var esc = C.esc || function (v) { return String(v == null ? '' : v); };
  var cfg = window.FH_FLEET_ADMIN || {};
  /* იგივე ორი ფანჯარა, რაც catalogue.js-ში: ფასი და ბარათი. */
  var PRICE_TRUST_MS = 72 * 3600 * 1000;
  var CARD_TRUST_MS = 30 * 24 * 3600 * 1000;
  var PRICE_KEYS = ['p1', 'p7', 'p30', 'dep'];
  var SPEC_KEYS = ['year', 'seats', 'bags', 'clear', 'engine', 'gear', 'fuel', 'drive', 'l100', 'range'];
  var CODE_KEYS = { gear: 1, fuel: 1, drive: 1 };
  var MONTHS = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];
  /* `web.by` და `_settings.updatedBy`: fleet ყველას ეკითხება, ამიტომ ელფოსტა აქ
     არასოდეს იწერება. */
  var WRITER = 'panel';
  var MIN_PRICE = 1, MAX_PRICE = 5000, MAX_DEPOSIT = 20000;
  /* მხოლოდ აშკარა შეცდომის დასაჭერად („20175 წელი"): [მინ., მაქს.]. */
  var SPEC_LIMITS = { year: [1950, 2100], seats: [1, 60], bags: [1, 60], clear: [50, 600], engine: [0.1, 20], l100: [0.1, 60], range: [10, 2000] };
  var FIELD = {
    name: 'სახელი', p1: 'ფასი 1–6 დღე', p7: 'ფასი 7–29 დღე', p30: 'ფასი 30 დღიდან', dep: 'დეპოზიტი', cat: 'კატეგორია', shown: 'საიტზე ჩვენება',
    year: 'წელი', seats: 'ადგილი', bags: 'ჩემოდანი', clear: 'კლირენსი', engine: 'ძრავი', gear: 'ტრანსმისია', fuel: 'საწვავი', drive: 'წამყვანი', l100: 'ხარჯი', range: 'გარბენი'
  };

  /* ── ნდობის წესი (ზუსტად catalogue.js) ─────────────────────────────── */

  function phoneLive(settings) { return !!settings && settings.phoneLive === true; }
  /* პანელის `web` შრე → ჩვეულებრივი ხელით ჩაწერილი დოკუმენტი. */
  function layered(doc, settings) {
    var web = doc && doc.web, at = web && typeof web === 'object' ? Date.parse(web.at) : NaN;
    if (!isFinite(at)) return doc;
    var out = {};
    if (phoneLive(settings) && Date.parse(doc.updatedAt) > at) {
      Object.keys(doc).forEach(function (k) { if (k !== 'web') out[k] = doc[k]; });
      return out;
    }
    Object.keys(web).forEach(function (k) { if (k !== 'at' && k !== 'by') out[k] = web[k]; });
    if (doc._slug !== undefined) out._slug = doc._slug;
    out.webAt = out.updatedAt = web.at;
    return out;
  }
  function manual(doc) {
    if (!doc || !doc.webAt) return false;
    var w = Date.parse(doc.webAt), u = Date.parse(doc.updatedAt);
    return isFinite(w) && isFinite(u) && w >= u;
  }
  function trusted(doc, settings) { return manual(doc) || phoneLive(settings); }
  function younger(doc, ms, now) {
    var t = Date.parse(doc.updatedAt);
    return isFinite(t) && ((now || Date.now()) - t) < ms;
  }
  function fresh(doc, maxAgeMs, settings, now) {
    if (!doc || !doc.updatedAt || doc.retired || !trusted(doc, settings)) return false;
    return manual(doc) || younger(doc, maxAgeMs, now);
  }

  function hidden(doc, settings) { return !!doc && !!doc.retired && trusted(doc, settings); }

  /* ერთი მანქანის დოკუმენტები სხვადასხვა დაწერილობით („Toyota_Corolla"): რომელი
     მოქმედებს? ვისაც ნდობის წესი ენდობა, ის სჯობს იმას, ვისაც არა; ორივეს — უფრო
     ახალი; თანაბრებში `site`, საიტის ზუსტი დაწერილობა. `docs` — layered()-ის
     შედეგები, `_slug`-ით. (იგივე ფუნქცია სამივე სკრიპტში.) */
  function pick(docs, settings, site, now) {
    function rank(d) {
      if (hidden(d, settings)) return 2;
      if (!(Number(d.p1) > 0)) return 0;
      return fresh(d, PRICE_TRUST_MS, settings, now) ? 2 : fresh(d, CARD_TRUST_MS, settings, now) ? 1 : 0;
    }
    function time(d) { return Date.parse(manual(d) ? d.webAt : d.updatedAt) || 0; }
    var best = null;
    docs.forEach(function (d) {
      var by = best ? rank(d) - rank(best) || time(d) - time(best) : 1;
      if (by > 0 || (by === 0 && (d._slug === site || (best._slug !== site && d._slug < best._slug)))) best = d;
    });
    return best;
  }

  function hasWeb(doc) { return !!doc && !!doc.web && typeof doc.web === 'object' && isFinite(Date.parse(doc.web.at)); }
  /* ზედა დონე ტელეფონისაა? (ძველი ფორმის ხელით ჩანაწერი — არა.) */
  function hasPhone(doc) { return !!doc && !!doc.updatedAt && !manual(doc); }

  /* ── რას აჩვენებს საიტი ახლა ───────────────────────────────────────── */

  function positive(v) { var n = Number(v); return n > 0 ? n : null; }

  /* ერთი რიგი: `yaml` — მანქანა, რომელსაც საიტზე გვერდი აქვს (ან null), `raw` —
     Firestore-ის დოკუმენტი, როგორც წერია (ან null). ველები = რასაც კლიენტი ხედავს.
     ↩-ის მერე დოკუმენტი შეიძლება ცარიელი დარჩეს — ის არაფერია. */
  function makeRow(slug, yaml, raw, settings, now) {
    var doc = layered(raw, settings);
    if (doc && !doc.updatedAt && !doc.name && !doc.retired && !(Number(doc.p1) > 0)) doc = null;
    var hand = manual(doc), live = !hand && phoneLive(settings);
    var r = { slug: slug, inYaml: !!yaml, yaml: yaml || null, doc: raw || null, exact: raw || null, draft: false,
              name: '', cat: '', p1: null, p7: null, p30: null, dep: null, shown: false };
    SPEC_KEYS.forEach(function (k) { r[k] = null; });
    r.kept = hasWeb(raw) && !hand;      /* ხელით შეტანილი ინახება, მაგრამ ტელეფონი უფრო ახალია */
    r.source = !doc ? 'built' : hand ? 'manual' : !live ? 'phone-off' : younger(doc, PRICE_TRUST_MS, now) ? 'phone' : 'phone-old';

    /* დამალული ხელით ჩანაწერიც პატრონისაა: მის ველებში შენახული ციფრებია. */
    r.docPrice = !!doc && Number(doc.p1) > 0 && (hand || fresh(doc, PRICE_TRUST_MS, settings, now));
    if (yaml) {
      r.shown = !hidden(doc, settings);
      r.name = yaml.name; r.cat = yaml.cat || '';
      PRICE_KEYS.forEach(function (k) { r[k] = Number(yaml[k]) || 0; });
    } else if (doc) {
      r.shown = fresh(doc, CARD_TRUST_MS, settings, now) && Number(doc.p1) > 0;
      if (hand || r.shown) {
        r.name = String(doc.name || ''); r.cat = String(doc.cat || '');
        SPEC_KEYS.forEach(function (k) { r[k] = doc[k] === undefined || doc[k] === '' ? null : doc[k]; });
      }
    }
    if (r.docPrice) {
      r.p1 = Number(doc.p1);
      r.p7 = positive(doc.p7) || r.p1;
      r.p30 = positive(doc.p30) || r.p7;
      /* 0-იან დეპოზიტს საიტი თავის მანქანაზე არ იყენებს — საწყისი რჩება. */
      r.dep = positive(doc.dep) || (yaml ? r.dep : 0);
    }
    return r;
  }

  function slugKey(s) { return String(s).trim().toLowerCase().replace(/[\s_-]+/g, '-'); }

  /* საიტის მანქანები თავისი რიგით, მერე მხოლოდ Firestore-ში მყოფები სახელით.
     აპი მისამართს ზოგჯერ სხვანაირად წერს („Toyota_Corolla"); საიტი მას იმავე
     მანქანად თვლის და რამდენიმედან ერთს ირჩევს (pick). აქაც ასეა. */
  function mergeRows(yamlCars, docs, settings, now) {
    var site = {}, same = {}, exact = {}, rest = [];
    /* საიტის არჩევანი: `docs`-იდან რომელი ნედლი დოკუმენტი მოქმედებს. */
    function choose(docs, s) {
      var seen = (docs || []).map(function (d) { return layered(d, settings); });
      return (docs || [])[seen.indexOf(pick(seen, settings, s, now))] || null;
    }
    (yamlCars || []).forEach(function (y) { site[slugKey(y.slug)] = y.slug; });
    (docs || []).forEach(function (d) {
      if (!d || !d._slug || d._slug.charAt(0) === '_') return;
      var key = slugKey(d._slug), s = site[key];
      (same[key] = same[key] || []).push(d);
      if (!s) rest.push(d); else if (d._slug === s) exact[s] = d;
    });
    var rows = (yamlCars || []).map(function (y) {
      var r = makeRow(y.slug, y, choose(same[slugKey(y.slug)], y.slug), settings, now);
      r.exact = exact[y.slug] || null;     /* შენახვა ყოველთვის საიტის მისამართზე მიდის */
      return r;
    });
    return rows.concat(rest.map(function (d) {
      var r = makeRow(d._slug, null, d, settings, now), used = choose(same[slugKey(d._slug)]);
      /* უგვერდო ტყუპები სიაში ორივე რჩება: ზედმეტს პატრონი შლის. */
      if (used !== d && r.shown) r.twin = used._slug;
      return r;
    })
      .sort(function (a, b) { return titleOf(a).localeCompare(titleOf(b)); }));
  }

  function titleOf(r) {
    var d = r.doc || {};
    return r.name || String(d.name || (hasWeb(d) && d.web.name) || '') || r.slug;
  }

  /* ── ტექსტები ──────────────────────────────────────────────────────── */

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayMonth(isoStr) {
    var d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
  }
  var SOURCE = {
    built: 'საიტის ფასი', manual: 'ხელით', phone: 'ტელეფონი',
    'phone-old': 'ტელეფონი — ძველი', 'phone-off': 'ტელეფონი — საიტი არ იყენებს', 'new': 'ახალი — ჯერ არ შენახულა'
  };
  function sourceLabel(r) { return SOURCE[r.source]; }

  function priceLine(d) {
    return [d.p1, d.p7, d.p30].map(function (v) { return Number(v) || 0; }).join(' / ') + ' ₾, დეპოზიტი ' + (Number(d.dep) || 0) + ' ₾';
  }

  /* შენახული, მაგრამ ახლა უმოქმედო მონაცემი — ტელეფონისა ან ხელით შეტანილი —
     მხოლოდ ტექსტად. */
  function phoneNote(r) {
    var d = r.doc, out = [];
    if (hasPhone(d) && (r.source === 'manual' || !r.docPrice)) {
      var idle = r.source === 'manual' || r.source === 'phone-off', line;
      if (Number(d.p1) > 0) {
        line = 'ტელეფონში: ' + (r.inYaml ? '' : String(d.name || r.slug) + (d.year ? ' (' + d.year + ')' : '') + ' — ') + priceLine(d) +
          (dayMonth(d.updatedAt) ? ' · ' + dayMonth(d.updatedAt) : '') + '. ' +
          (idle ? 'საიტი ამას არ იყენებს.'
            : d.retired ? 'ტელეფონის აპმა ეს მანქანა საიტიდან მოხსნა.'
              : !r.inYaml && r.shown ? '72 საათზე ძველია: ბარათი საიტზე ფასის გარეშე ჩანს.' : 'ძველია, საიტი ამ ფასს აღარ იყენებს.');
      } else if (d.retired) {
        line = 'ტელეფონის აპმა ეს მანქანა საიტიდან მოხსნა' + (idle ? ', მაგრამ საიტი ამას არ იყენებს.' : '.');
      }
      if (line) out.push(line);
    }
    if (r.twin) out.push('ეს მანქანა სიაში მეორედაც არის: საიტი „' + r.twin + '"-ს აჩვენებს, ამ ჩანაწერს — არა.');
    if (r.kept) {
      out.push('ხელით შეტანილს (' + dayMonth(d.web.at) + ') საიტი აღარ იყენებს, რადგან ტელეფონის აპმა ეს მანქანა მერე გამოაქვეყნა. შენახულია: ' +
        priceLine(d.web) + (d.web.retired ? ', დამალული' : '') + '.');
    }
    return out.join(' ');
  }

  /* რა აქვს გამოქვეყნებული ტელეფონს და რას მოუტანდა საიტს ჩართვა. */
  function phoneList(yamlCars, docs, now) {
    var off = {};
    function seen(r) { return JSON.stringify(r.shown ? [r.name, r.p1, r.p7, r.p30, r.dep] : 0); }
    mergeRows(yamlCars, docs, null, now).forEach(function (r) { off[r.slug] = seen(r); });
    return mergeRows(yamlCars, docs, { phoneLive: true }, now)
      .filter(function (r) { return hasPhone(r.doc); })
      .map(function (r) {
        var effect;
        if (r.source === 'manual') effect = 'აქ შეტანილი უფრო ახალია — საიტზე ხელით შეტანილი დარჩება';
        else if (r.doc.retired) effect = r.inYaml ? 'მანქანა დაიმალება: მთავარ გვერდზე და ავტოპარკში აღარ გამოჩნდება და მისი დაჯავშნა აღარ შეიძლება' : 'საიტზე არ გამოჩნდება';
        else if (r.docPrice) effect = 'საიტზე ამ ფასით გამოჩნდება';
        else if (r.inYaml) effect = 'ფასი ძველია — საიტზე საწყისი ფასი იქნება';
        else effect = r.shown ? 'საიტზე გამოჩნდება ფასის გარეშე' : 'ძველია — საიტზე არ გამოჩნდება';
        return { name: String(r.doc.name || titleOf(r)), p1: Number(r.doc.p1) || 0, date: dayMonth(r.doc.updatedAt), effect: effect,
                 changes: seen(r) !== off[r.slug] };
      });
  }

  /* ── ფორმა ─────────────────────────────────────────────────────────── */

  /* '' → null; „99,5" → 99.5; სხვა ყველაფერი → NaN. „1,200" განზრახ გაურკვეველია:
     1200-იც შეიძლება იყოს და 1.2-იც — ვეკითხებით და არ ვხვდებით. */
  function parseNumber(v) {
    var s = String(v == null ? '' : v).replace(/[\s\u00a0₾]/g, '');
    if (!s) return null;
    return /^\d+([.,]\d{1,2})?$/.test(s) ? Number(s.replace(',', '.')) : NaN;
  }

  function keysOf(row) { return row.inYaml ? PRICE_KEYS : ['name', 'cat'].concat(PRICE_KEYS, SPEC_KEYS); }
  function isNumeric(k) { return k !== 'name' && k !== 'cat' && !CODE_KEYS[k]; }

  function formOf(row) {
    var f = { shown: row.shown };
    keysOf(row).forEach(function (k) { f[k] = row[k] === null || row[k] === undefined ? '' : String(row[k]); });
    return f;
  }

  /* რომელი ველები განსხვავდება იმისგან, რასაც საიტი აჩვენებს. */
  function changedKeys(form, row) {
    var base = formOf(row);
    return keysOf(row).filter(function (k) {
      var a = String(form[k] == null ? '' : form[k]).trim(), b = base[k].trim();
      if (a === b) return false;
      return !isNumeric(k) || parseNumber(a) !== parseNumber(b);   /* NaN არასოდეს ემთხვევა */
    }).concat(!!form.shown !== !!row.shown ? ['shown'] : []);
  }

  /* გარბენი და ხარჯი საწვავზეა დამოკიდებული: ელექტროს გარბენი აქვს, დატენვად
     ჰიბრიდს ორივე, დანარჩენს ხარჯი. მაგრამ რაც უკვე შენახულია, ყოველთვის ჩანს და
     ინახება — მას მხოლოდ პატრონი შლის, ველის გასუფთავებით. */
  function specShown(k, form, row) {
    if (row[k] !== null && row[k] !== undefined && row[k] !== '') return true;
    if (k === 'range') return form.fuel === 'electric' || form.fuel === 'phev';
    if (k === 'l100') return form.fuel !== 'electric';
    return true;
  }

  /* `web` შრე, რომელიც ჩაიწერება: ყველაფერი, რასაც პატრონი ხედავს. შრე მთლიანად
     იცვლება, ამიტომ ცარიელი ველი უბრალოდ არ იწერება. `F` — serverTimestamp /
     deleteField (ტესტში ჩანაცვლებული). შეცდომისას web: null. */
  function buildPayload(form, row, F) {
    function fail(field, text) { return { web: null, error: text, field: field, warnings: [] }; }
    var name = row.inYaml ? row.name : String(form.name || '').trim();
    if (!name) return fail('name', 'ჩაწერეთ მანქანის სახელი.');

    /* უცვლელი ველი ისე რჩება, როგორც ინახება: ტელეფონის 1.998 ან 0 პატრონს
       თავის ფასის შენახვას არ უნდა უკრძალავდეს. */
    var changed = {};
    changedKeys(form, row).forEach(function (k) { changed[k] = 1; });
    function number(k) {
      if (changed[k] || row[k] === null || row[k] === undefined || row[k] === '') return parseNumber(form[k]);
      var v = Number(row[k]);
      if (isFinite(v)) return v;
      /* „5+" რიცხვი არ არის, მაგრამ შენახულია — ისე რჩება. NaN არასოდეს იწერება. */
      return typeof row[k] === 'number' ? null : row[k];
    }
    var RANGE = MIN_PRICE + '–' + MAX_PRICE + ' ₾';
    var p1 = number('p1');
    if (!(p1 >= MIN_PRICE && p1 <= MAX_PRICE)) return fail('p1', 'ჩაწერეთ ფასი 1–6 დღეზე: ' + RANGE + '.');
    var p7 = number('p7'), p30 = number('p30');
    if (p7 === null) p7 = p1;
    if (p30 === null) p30 = p7;
    var bad = !(p7 >= MIN_PRICE && p7 <= MAX_PRICE) ? 'p7' : !(p30 >= MIN_PRICE && p30 <= MAX_PRICE) ? 'p30' : '';
    if (bad) return fail(bad, FIELD[bad] + ': ჩაწერეთ რიცხვი, ' + RANGE + '.');

    var dep = number('dep');
    if (dep === null || isNaN(dep)) return fail('dep', 'ჩაწერეთ დეპოზიტი რიცხვით' + (row.inYaml ? '.' : ' (0, თუ დეპოზიტი არ არის).'));
    if (dep > MAX_DEPOSIT) return fail('dep', 'დეპოზიტი: ' + MAX_DEPOSIT + ' ₾-ზე მეტი ვერ იქნება. შეამოწმეთ რიცხვი.');
    if (dep === 0 && row.inYaml && row.yaml.dep > 0) {
      return fail('dep', 'ამ მანქანაზე საიტი 0 ₾ დეპოზიტს ვერ აჩვენებს — დარჩებოდა საწყისი ' + row.yaml.dep + ' ₾. ჩაწერეთ 0-ზე მეტი.');
    }

    var web = { name: name, p1: p1, p7: p7, p30: p30, dep: dep, retired: !form.shown, at: F.serverTimestamp(), by: WRITER };
    var cat = String((row.inYaml ? row.cat : form.cat) || '');
    if (cat) web.cat = cat;

    if (!row.inYaml) {
      for (var i = 0; i < SPEC_KEYS.length; i++) {
        var k = SPEC_KEYS[i], v;
        if (CODE_KEYS[k]) v = String(form[k] || '') || null;
        else if (!specShown(k, form, row)) v = null;
        else {
          v = number(k);
          if (v !== null && changed[k] && !(v >= SPEC_LIMITS[k][0] && v <= SPEC_LIMITS[k][1])) {
            return fail(k, FIELD[k] + ': შეამოწმეთ რიცხვი (' + SPEC_LIMITS[k][0] + '–' + SPEC_LIMITS[k][1] + ') ან დატოვეთ ცარიელი.');
          }
          if (v !== null && changed[k] && k !== 'engine' && k !== 'l100') v = Math.round(v);
        }
        if (v !== null) web[k] = v;
      }
    }

    var warnings = [];
    if (p7 > p1) warnings.push('7–29 დღის ფასი (' + p7 + ' ₾) დღიურზე (' + p1 + ' ₾) მეტია.');
    if (p30 > p1) warnings.push('30 დღიდან ფასი (' + p30 + ' ₾) დღიურზე (' + p1 + ' ₾) მეტია.');
    return { web: web, error: '', field: '', warnings: warnings };
  }
  /* setDoc-ის არგუმენტები: მხოლოდ `web`, მთლიანად. ტელეფონის ველებს არ ვეხებით. */
  function saveArgs(web) { return [{ web: web }, { mergeFields: ['web'] }]; }
  /* ↩: ველის წაშლა და არა დოკუმენტის. ძველი ფორმის ხელის ნიშანი webAt-ია. */
  function resetFields(doc, F) {
    var out = { web: F.deleteField() };
    if (manual(doc)) out.webAt = F.deleteField();
    return out;
  }

  /* დოკუმენტი შეიცვალა მას შემდეგ, რაც რიგი დაიხატა? ორივე ხელს თავისი დრო აქვს. */
  function conflict(seen, now) {
    function sig(d) { return !d ? '' : [d.updatedAt || '', (d.web && d.web.at) || ''].join('|'); }
    return sig(seen) !== sig(now);
  }

  /* ↩ — სადაც ხელით შეტანილია და მის გარეშეც რჩება რამე: გვერდი ან ტელეფონის
     მონაცემი. დოკუმენტს მხოლოდ „წაშლა" შლის, უგვერდო მანქანაზე. */
  function canReset(r) { return (hasWeb(r.doc) || manual(r.doc)) && (r.inYaml || hasPhone(r.doc)); }
  function canDelete(r) { return !r.inYaml && !!r.doc; }
  function deleteQuestion(r) {
    return 'წავშალო „' + titleOf(r) + '"?\nმანქანა ' + (r.shown ? 'საიტიდანაც გაქრება და ამ სიიდანაც' : 'ამ სიიდან გაქრება; საიტზე ის ისედაც არ ჩანს') +
      '. წაშლილს ვერ დააბრუნებთ. თუ ის ტელეფონის აპშია, აპი მას მომდევნო გამოქვეყნებაზე ისევ დაამატებს.' +
      (r.shown ? '\nდროებით დასამალად წაშლა საჭირო არ არის: მოხსენით „საიტზე ჩანდეს" და შეინახეთ.' : '');
  }
  /* რიგი, როგორიც ↩-ის მერე იქნება. */
  function afterReset(r, settings, now) {
    var gone = resetFields(r.doc, { deleteField: function () { return 1; } }), left = {};
    Object.keys(r.doc).forEach(function (k) { if (!gone[k]) left[k] = r.doc[k]; });
    return makeRow(r.slug, r.yaml, left, settings, now);
  }

  /* ── სხვა ქალაქში დატოვების საფასური: fleet/_fees ────────────────────
     მანქანა არ არის, მაგრამ იგივე ორი ხელი წერს: აპი — ზედა დონეს, პანელი — `web`-ს.
     საიტის პირობა booking.js → oneWayFrom-შია; აქაური შედეგი მას ტესტში ედარება. */
  var MAX_FEE = 100000;
  function gelText(n) { return (n % 1 ? Number(n).toFixed(2) : String(n)) + ' ₾'; }
  function feeView(doc, settings, now) {
    var d = layered(doc, settings), hand = manual(d), v = d && d.oneWayGel;
    var number = typeof v === 'number' && isFinite(v) && v >= 0 && v <= MAX_FEE;
    var used = number && v > 0 && fresh(d, PRICE_TRUST_MS, settings, now);
    return {
      known: used, gel: used ? Math.round(v * 100) / 100 : 0,
      /* ველში: რასაც საიტი აჩვენებს, ან ხელით ჩაწერილი ნული. */
      value: used || (hand && number) ? String(v) : '',
      source: !number ? 'none' : hand ? 'manual' : !phoneLive(settings) ? 'phone-off' : used || younger(d, PRICE_TRUST_MS, now) ? 'phone' : 'phone-old'
    };
  }
  var FEE_SOURCE = { none: 'არ არის მითითებული', manual: 'ხელით', phone: 'აპი', 'phone-old': 'აპი — ძველი', 'phone-off': 'აპი — საიტი არ იყენებს' };
  function feeNote(doc, v) {
    var phone = hasPhone(doc) && typeof doc.oneWayGel === 'number' ? 'აპში: ' + gelText(doc.oneWayGel) + (dayMonth(doc.updatedAt) ? ' · ' + dayMonth(doc.updatedAt) : '') + '. ' : '';
    var out = v.known ? 'საიტზე ჩანს: +' + gelText(v.gel) + '. ეს თანხა ემატება, როცა კლიენტი ირჩევს, რომ მანქანას სხვა ქალაქში დატოვებს.'
      : 'საიტზე თანხა არ ჩანს: კლიენტს ეწერება, რომ საფასური ოფისთან თანხმდება, და ჯამს არაფერი ემატება.';
    if (v.source === 'phone-old') out += ' ' + phone + '72 საათზე ძველია, საიტი აღარ იყენებს.';
    else if (phone && (v.source === 'phone-off' || v.source === 'manual')) out += ' ' + phone + 'საიტი ამას არ იყენებს.';
    if (hasWeb(doc) && v.source !== 'manual' && typeof doc.web.oneWayGel === 'number') {
      out += ' ხელით შეტანილს (' + gelText(doc.web.oneWayGel) + ') საიტი აღარ იყენებს, რადგან აპმა თანხა მერე გამოაქვეყნა.';
    }
    return out;
  }
  function feePayload(text, F) {
    var n = parseNumber(text);
    if (n === null) return { web: null, error: 'ჩაწერეთ თანხა. ცარიელი ნული არ არის: ხელით შეტანილის წასაშლელად ↩ გამოიყენეთ.' };
    if (!(n >= 0 && n <= MAX_FEE)) return { web: null, error: 'ჩაწერეთ რიცხვი, 0–' + MAX_FEE + ' ₾.' };
    return { web: { oneWayGel: n, at: F.serverTimestamp(), by: WRITER }, error: '' };
  }
  function feeChanged(text, v) {
    var a = String(text == null ? '' : text).trim();
    return a !== v.value && parseNumber(a) !== parseNumber(v.value);
  }

  /* სიის რომელ ნაწილში დგას: საიტის მანქანა, დამატებითი, თუ ტელეფონის
     მანქანა, რომელსაც საიტი არ აჩვენებს (ჩაკეცილია). */
  function groupOf(r) {
    return r.inYaml ? 'site' : r.draft || r.shown || r.source === 'manual' ? 'own' : 'idle';
  }

  /* შენახვის მერე: რას ხედავს კლიენტი. `r` — უკვე განახლებული რიგი. */
  function savedText(r) {
    /* ტელეფონის საათი შეიძლება წინ იყოს — მაშინ ჩართულზე მისი დრო „უფრო ახალია". */
    if (r.source !== 'manual') return '✓ შენახულია. საიტი ჯერ ისევ ტელეფონის აპის მონაცემებს იყენებს.';
    if (r.shown) return '✓ შენახულია. საიტზე ჩანს ახალი მონაცემები.';
    if (!r.inYaml) return '✓ შენახულია. მანქანა საიტზე აღარ ჩანს.';
    return '✓ შენახულია. მანქანა აღარ ჩანს მთავარ გვერდზე და ავტოპარკში; მის საკუთარ გვერდზე წერია, რომ მიუწვდომელია, და საიტიდან მისი დაჯავშნა აღარ შეიძლება. ' +
      'მარშრუტებისა და „მანქანის ქირაობის" გვერდებზე და მოგზაურობის დამგეგმავში მისი სახელი და ფასი ჯერ ისევ ჩანს.';
  }

  function slugify(name) {
    return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
  }
  /* იგივე ფორმა, რასაც აპის SiteModel.slugify აბრუნებს: მინ. 3 ნიშანი, მინ. ერთი ასო. */
  function slugError(slug, existing) {
    var s = String(slug || '');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) || s.length < 3 || s.length > 80 || !/[a-z]/.test(s)) {
      return 'მისამართი: მინიმუმ 3 ნიშანი, მხოლოდ პატარა ლათინური ასოები, ციფრები და ტირე. მაგალითად: kia-ev6';
    }
    if ((existing || []).some(function (e) { return slugKey(e) === s; })) return 'ასეთი მანქანა სიაში უკვე არის.';
    return '';
  }

  function errorText(err) {
    if (/timeout|deadline-exceeded/.test(String(err && err.code))) {
      return 'პასუხი არ მოვიდა. არ ვიცით, შეინახა თუ არა ცვლილება. ჩატვირთეთ სია თავიდან და შეამოწმეთ.';
    }
    var t = C.errorText ? C.errorText(err) : '';
    /* უცნობ შეცდომას SDK ინგლისურად წერს — პატრონს ის არაფერს ეუბნება. */
    return /[ა-ჰ]/.test(t) ? t : 'ვერ შესრულდა — სცადეთ თავიდან' + (err && err.code ? ' (კოდი: ' + err.code + ')' : '') + '.';
  }

  window.FH_FLEET_ADMIN_API = {
    layered: layered, manual: manual, fresh: fresh, hidden: hidden, slugKey: slugKey, pick: pick, mergeRows: mergeRows, titleOf: titleOf, sourceLabel: sourceLabel, phoneNote: phoneNote, phoneList: phoneList,
    parseNumber: parseNumber, formOf: formOf, changedKeys: changedKeys, buildPayload: buildPayload, saveArgs: saveArgs, resetFields: resetFields, conflict: conflict,
    canReset: canReset, afterReset: afterReset, canDelete: canDelete, deleteQuestion: deleteQuestion, specShown: specShown, groupOf: groupOf, savedText: savedText, slugify: slugify, slugError: slugError, errorText: errorText,
    feeView: feeView, feeNote: feeNote, feePayload: feePayload, feeChanged: feeChanged, FEE_SOURCE: FEE_SOURCE
  };

  /* ── UI (მხოლოდ გვერდზე) ──────────────────────────────────────────── */
  var root = document.getElementById('fleet-admin');
  if (!root) return;

  var TITLE = 'ფასები და ავტოპარკი', FEE_TITLE = 'სხვა ქალაქში დატოვების საფასური';
  var OPTS = { title: TITLE, lead: 'შედით ადმინისტრატორის ანგარიშით, რომ ფასები და მანქანები შეცვალოთ.' };
  var LOAD_TIMEOUT_MS = 15000, SAVE_TIMEOUT_MS = 15000, READBACK_TIMEOUT_MS = 5000, BOOT_TIMEOUT_MS = 30000;
  var L = cfg.labels || {};

  function failed(text, retry) {
    root.innerHTML = '<div class="admin-note error" role="alert">' + esc(text) + '</div><p><button class="btn" data-retry type="button">თავიდან ცდა</button></p>';
    root.querySelector('[data-retry]').onclick = retry;
  }
  if (!cfg.firebase || !cfg.firebase.apiKey || !C.boot) {
    root.innerHTML = '<div class="admin-note error" role="alert">გვერდი ვერ ჩაიტვირთა: პარამეტრები აკლია.</div>';
    return;
  }

  C.withTimeout(C.boot(cfg.firebase), BOOT_TIMEOUT_MS).then(function (ctx) {
    var A = ctx.A, D = ctx.D, auth = ctx.auth, db = ctx.db;
    var F = { serverTimestamp: D.serverTimestamp, deleteField: D.deleteField };
    var user = null, docs = {}, settings = null, rows = [], cards = {}, leaving = false, loadNo = 0;

    /* ── შეუნახავი ცვლილებების დაცვა ─────────────────────────────────── */
    function dirtyRows() {
      return rows.filter(function (r) { return cards[r.slug] && (r.draft || changedKeys(readForm(r), r).length > 0); });
    }
    function feeDirty() {
      var el = root.querySelector('[data-fee] [name="oneway"]');
      return !!el && feeChanged(el.value, feeView(docs._fees, settings, Date.now()));
    }
    function dirtyNames() { return (feeDirty() ? [FEE_TITLE] : []).concat(dirtyRows().map(titleOf)); }
    function mayDiscard(action) {
      var d = dirtyNames();
      return !d.length || window.confirm('შეუნახავი ცვლილებაა: ' + d.join(', ') + '.\n' + action + ' — ეს ცვლილებები დაიკარგება. გავაგრძელო?');
    }
    window.addEventListener('beforeunload', function (ev) {
      if (leaving || !dirtyNames().length) return;
      ev.preventDefault();
      ev.returnValue = '';
    });

    C.onAdmin(root, ctx, OPTS, function (u) { user = u; shell(); });
    A.onAuthStateChanged(auth, function (u) { if (C.isGuest(u)) { rows = []; cards = {}; loadNo += 1; } });

    function shell() {
      rows = []; cards = {};
      root.innerHTML =
        '<header class="admin-head"><div><h1>' + esc(TITLE) + '</h1><p class="admin-user">' + esc(user.email || '') + '</p></div>' +
        '<nav class="admin-tools"><a class="btn ghost sm" href="bookings.html">ჯავშნის მოთხოვნები</a>' +
        '<a class="btn ghost sm" href="index.html">მართვის მთავარი გვერდი</a>' +
        '<button class="btn ghost sm" data-refresh type="button">სიის თავიდან ჩატვირთვა</button>' +
        '<button class="btn ghost sm" data-out type="button">გასვლა</button></nav></header>' +
        '<div data-body><p class="admin-loading">იტვირთება…</p></div>';
      root.querySelector('[data-out]').onclick = function () { if (mayDiscard('გასვლა')) A.signOut(auth); };
      root.querySelector('[data-refresh]').onclick = function () { if (mayDiscard('სიის თავიდან ჩატვირთვა')) load(); };
      /* iPhone-ის Safari beforeunload-ს ყოველთვის არ აჩვენებს — ბმულებზე თვითონ ვკითხულობთ. */
      root.querySelectorAll('.admin-tools a').forEach(function (a) {
        a.onclick = function (ev) { 
          if (!mayDiscard('სხვა გვერდზე გადასვლა')) { ev.preventDefault(); return; }
          leaving = true;                 /* მეორედ აღარ ვკითხოთ */
          setTimeout(function () { leaving = false; }, 500);
        };
      });
      load();
    }

    /* SDK-ის Timestamp → ISO (შრეშიც), რომ წესი იგივე იყოს, რაც საიტზე. */
    function plain(v) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
      if (typeof v.toDate === 'function' || typeof v.seconds === 'number') return C.iso(v);
      var out = {};
      Object.keys(v).forEach(function (k) { out[k] = plain(v[k]); });
      return out;
    }
    function decode(id, data) { return Object.assign(plain(data || {}), { _slug: id }); }

    function load() {
      var no = ++loadNo, body = root.querySelector('[data-body]');
      rows = []; cards = {};
      body.innerHTML = '<p class="admin-loading">იტვირთება…</p>';
      /* მხოლოდ სერვერიდან: ოფლაინში getDocs ცარიელ სიას აბრუნებს, და პანელი
         საწყის ფასებს ისე აჩვენებდა, თითქოს არაფერი შენახულა. fleet ყველას
         ეკითხება; ადმინობას bookings-ის წაკითხვა ამოწმებს — თორემ უუფლებო
         ანგარიში ამას მხოლოდ პირველ შენახვაზე გაიგებდა. */
      C.withTimeout(Promise.all([
        D.getDocsFromServer(D.collection(db, 'fleet')),
        D.getDocsFromServer(D.query(D.collection(db, 'bookings'), D.limit(1)))
      ]), LOAD_TIMEOUT_MS).then(function (res) {
        if (no !== loadNo) return;
        docs = {}; settings = null;
        res[0].forEach(function (d) {
          var doc = decode(d.id, d.data());
          if (d.id === '_settings') settings = doc; else docs[d.id] = doc;
        });
        drawAll();
      }).catch(function (e) {
        if (no !== loadNo) return;
        if (/permission-denied/.test(String(e && e.code))) { C.deniedScreen(root, ctx, OPTS, user); return; }
        body.innerHTML = '<div class="admin-note error" role="alert">სია ვერ ჩაიტვირთა. ' +
          (/timeout/.test(String(e && e.code)) ? 'პასუხი არ მოვიდა — შეამოწმეთ ინტერნეტი.' : esc(errorText(e))) +
          '</div><p><button class="btn" data-retry type="button">თავიდან ცდა</button></p>';
        body.querySelector('[data-retry]').onclick = load;
      });
    }

    /* ── ჩაწერა ──────────────────────────────────────────────────────────
       ყოველთვის ტრანზაქცია: ოფლაინ რიგში არ დგება. `dead` — ვადის გასვლის მერე
       დაგვიანებული ცდა აღარაფერს წერს. */
    function transact(id, seen, write) {
      var dead = false, ref = D.doc(db, 'fleet', id);
      return C.withTimeout(D.runTransaction(db, function (tx) {
        return tx.get(ref).then(function (snap) {
          var now = snap.exists() ? decode(id, snap.data()) : null;
          if (dead) throw new Error('timeout');
          if (seen !== undefined && conflict(seen, now)) {
            var e = new Error('conflict'); e.code = 'conflict'; e.now = now; throw e;
          }
          write(tx, ref);
        });
      }), SAVE_TIMEOUT_MS).catch(function (e) { dead = true; throw e; });
    }

    /* ── ხატვა ───────────────────────────────────────────────────────── */
    function docList() { return Object.keys(docs).map(function (k) { return docs[k]; }); }
    function freshRows() { return mergeRows(cfg.cars || [], docList(), settings, Date.now()); }

    function drawAll() {
      rows = freshRows(); cards = {};
      var body = root.querySelector('[data-body]');
      body.innerHTML =
        '<section class="fa-panel" data-phone></section>' +
        '<section class="fa-panel" data-fee></section>' +
        '<details class="fa-help"><summary>როგორ მუშაობს ეს გვერდი</summary><ul>' +
        '<li>ველებში წერია ის, რასაც საიტი ახლა აჩვენებს. „შენახვა" ირთვება, როცა რამეს შეცვლით.</li>' +
        '<li>თუ 7–29 დღის ფასს ცარიელს დატოვებთ, ჩაიწერება 1–6 დღის ფასი; თუ 30 დღიდან ფასს — 7–29 დღისა.</li>' +
        '<li>ახალი ფასი ჩანს მთავარ გვერდზე, ავტოპარკში, მანქანის გვერდის ფასების ცხრილსა და ჯავშნის ფორმაში. ვისაც საიტი უკვე გახსნილი აქვს, ცვლილებას შეიძლება 5 წუთის დაგვიანებით ხედავდეს.</li>' +
        '<li>ბარათზე ფასი მთელ ლარამდე მრგვალდება: თუ 99.5-ს ჩაწერთ, კლიენტი 100 ₾-ს დაინახავს.</li>' +
        '<li>ტექსტებში ჩაწერილი ფასები (მაგალითად „75 ₾-დან", ქალაქებისა და მარშრუტების გვერდები) აქედან არ იცვლება.</li>' +
        '<li>დამალული მანქანა აღარ ჩანს მთავარ გვერდზე და ავტოპარკში; მის საკუთარ გვერდზე წერია, რომ მიუწვდომელია, და საიტიდან მისი დაჯავშნა აღარ შეიძლება. მარშრუტებისა და „მანქანის ქირაობის" გვერდებზე და მოგზაურობის დამგეგმავში მისი სახელი და ფასი ჯერ ისევ ჩანს.</li>' +
        '<li>აქ დამატებულ ან შენახულ მანქანას, რომელიც ტელეფონის აპში არ არის, აპი ვერ ცნობს: გვერდზე „საიტთან შედარება" ის ზედმეტ მანქანად გამოჩნდება, შეიძლება 0 ₾ ფასით, ღილაკით „საიტიდან მოხსნა". ამ ღილაკს ნუ დააჭერთ: თუ ზემოთა გადამრთველი ჩართულია, მანქანა დაიმალება — მთავარ გვერდზე და ავტოპარკში აღარ გამოჩნდება და მისი დაჯავშნა აღარ შეიძლება.</li>' +
        '</ul></details>' +
        '<h2 class="fa-group">მანქანები, რომლებსაც საიტზე გვერდი აქვთ</h2><div data-list="site"></div>' +
        '<h2 class="fa-group">დამატებითი მანქანები</h2><p class="admin-hint">საკუთარი გვერდი და ფოტო არ აქვთ — ავტოპარკის გვერდზე მხოლოდ ბარათად ჩანან.</p>' +
        '<div data-list="own"></div>' +
        '<details class="fa-idle" data-idle><summary></summary><div data-list="idle"></div></details>' +
        '<div data-new></div><p><button class="btn" data-add type="button">+ ახალი მანქანა</button></p>' +
        '<p class="admin-hint">სია ჩაიტვირთა ' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()) + '-ზე.</p>';
      body.querySelector('[data-add]').onclick = newCarForm;
      rows.forEach(function (r) { listOf(r).appendChild(cardFor(r)); });
      countIdle();
      drawFee();
      drawPhone();
    }
    function listOf(r) { return root.querySelector('[data-list="' + groupOf(r) + '"]'); }
    function countIdle() {
      var box = root.querySelector('[data-idle]'), n = rows.filter(function (r) { return groupOf(r) === 'idle'; }).length;
      box.hidden = !n;
      box.querySelector('summary').textContent = 'ტელეფონის აპის მანქანები, რომლებიც საიტზე არ ჩანს: ' + n;
    }

    /* ერთი მანქანის ბარათი თავიდან; დანარჩენებს არ ეხება. `keep` — აკრეფილი
       ველები, რომლებიც ახალ ბარათში უნდა გადავიდეს. */
    function redraw(slug, message, keep) {
      var fresh = freshRows().filter(function (r) { return r.slug === slug; })[0];
      var old = cards[slug], at = rows.map(function (r) { return r.slug; }).indexOf(slug);
      if (!fresh) {                         /* წაშლილი */
        rows.splice(at, 1); delete cards[slug];
        if (old) old.remove();
        countIdle();
        return null;
      }
      rows[at] = fresh;
      var open = old.querySelector('details') && old.querySelector('details').open;
      var card = cardFor(fresh, keep);
      old.replaceWith(card);
      if (card.parentNode !== listOf(fresh)) listOf(fresh).appendChild(card);   /* საიტზე გამოჩნდა, ან გაქრა */
      countIdle();
      if (open && card.querySelector('details')) card.querySelector('details').open = true;
      if (message) { card.focus({ preventScroll: true }); say(card, message.text, message.error); }
      return card;
    }
    /* phoneLive შეიცვალა: ყველა ბარათი ახალ მნიშვნელობებზე, აკრეფილი კი რჩება. */
    function redrawAll() {
      rows.filter(function (r) { return !r.draft; }).forEach(function (r) { redraw(r.slug, null, edits(r)); });
    }
    function edits(r) {
      var form = readForm(r), keep = {};
      changedKeys(form, r).forEach(function (k) { keep[k] = form[k]; });
      return keep;
    }

    function field(name, label, control) { return '<label data-f="' + name + '">' + esc(label) + control + '</label>'; }
    function input(name, value, numeric) {
      return '<input name="' + name + '" type="text" value="' + esc(value) + '" autocomplete="off"' + (numeric ? ' inputmode="decimal" dir="ltr"' : '') + '>';
    }
    function select(name, table, value, blank) {
      var opts = Object.keys(table || {});
      /* უცნობი კოდი სიაში რჩება: შენახვამ ის უჩუმრად არ უნდა წაშალოს. */
      if (value && opts.indexOf(value) < 0) opts.push(value);
      return '<select name="' + name + '"><option value="">' + esc(blank) + '</option>' + opts.map(function (k) {
        return '<option value="' + esc(k) + '"' + (k === value ? ' selected' : '') + '>' + esc((table || {})[k] || k) + '</option>';
      }).join('') + '</select>';
    }

    function cardFor(r, keep) {
      var f = formOf(r), S = cfg.specs || {}, note = phoneNote(r);
      Object.keys(keep || {}).forEach(function (k) { f[k] = keep[k]; });
      var card = document.createElement('article');
      card.className = 'fa-car' + (r.shown || r.draft ? '' : ' off');
      card.tabIndex = -1;
      card.setAttribute('role', 'group');
      card.setAttribute('aria-label', titleOf(r));
      card.setAttribute('data-slug', r.slug);
      var state = r.draft ? '' : r.shown ? 'საიტზე ჩანს' : (r.inYaml || r.source === 'manual' ? 'დამალულია' : 'საიტზე არ ჩანს');
      card.innerHTML =
        '<div class="fa-head"><h3>' + esc(titleOf(r)) + '</h3><p class="fa-chips"><span class="fa-chip src-' + r.source + '">' + esc(sourceLabel(r)) + '</span>' +
        (state ? '<span class="fa-chip ' + (r.shown ? 'yes' : 'no') + '">' + state + '</span>' : '') + '</p></div><div class="fa-body">' +
        '<div class="fa-fields">' +
        field('p1', '1–6 დღე, ₾', input('p1', f.p1, true)) + field('p7', '7–29 დღე, ₾', input('p7', f.p7, true)) +
        field('p30', '30 დღიდან, ₾', input('p30', f.p30, true)) + field('dep', 'დეპოზიტი, ₾', input('dep', f.dep, true)) +
        '<label class="fa-check" data-f="shown"><input name="shown" type="checkbox"' + (f.shown ? ' checked' : '') + '> საიტზე ჩანდეს</label></div>' +
        (note ? '<p class="fa-phone">' + esc(note) + '</p>' : '') +
        (r.inYaml ? '' : '<details><summary>სახელი, კატეგორია, მახასიათებლები</summary><div class="fa-specs">' +
          field('name', 'სახელი', input('name', f.name)) +
          field('cat', 'კატეგორია', select('cat', cfg.cats, f.cat, 'სხვა')) +
          field('year', L.year || 'წელი', input('year', f.year, true)) + field('seats', L.seats || 'ადგილი', input('seats', f.seats, true)) +
          field('bags', L.bags || 'ჩემოდანი', input('bags', f.bags, true)) + field('gear', L.gear || 'ტრანსმისია', select('gear', S.gear, f.gear, '—')) +
          field('fuel', L.fuel || 'საწვავი', select('fuel', S.fuel, f.fuel, '—')) + field('engine', L.engine || 'ძრავი', input('engine', f.engine, true)) +
          field('drive', L.drive || 'წამყვანი', select('drive', S.drive, f.drive, '—')) + field('clear', L.clear || 'კლირენსი', input('clear', f.clear, true)) +
          field('l100', L.l100 || 'ხარჯი', input('l100', f.l100, true)) + field('range', L.range || 'გარბენი', input('range', f.range, true)) +
          '</div></details>') +
        '<div class="fa-actions"><button class="btn sm fa-save" type="button" data-save>შენახვა</button>' +
        (canReset(r) ? '<button class="btn sm ghost" type="button" data-reset>↩ ' + (toBuilt(r) ? 'საწყის ფასზე დაბრუნება' : 'ხელით შეტანილის წაშლა') + '</button>' : '') +
        (r.draft ? '<button class="btn sm ghost" type="button" data-cancel>გაუქმება</button>' : '') +
        (canDelete(r) ? '<button class="btn sm ghost danger" type="button" data-delete>წაშლა</button>' : '') + '</div>' +
        '<p class="fa-msg" data-msg role="status"></p></div>';
      cards[r.slug] = card;
      bind(r, card);
      return card;
    }

    /* ↩ საიტის საწყის ფასს აბრუნებს თუ რამე სხვას (ტელეფონისას, ან არაფერს)? */
    function toBuilt(r) {
      var a = afterReset(r, settings, Date.now());
      return r.inYaml && !r.kept && a.shown && !a.docPrice;
    }

    function readForm(r) {
      var card = cards[r.slug], f = { shown: card.querySelector('[name="shown"]').checked };
      keysOf(r).forEach(function (k) { f[k] = card.querySelector('[name="' + k + '"]').value; });
      return f;
    }
    function say(card, text, isError) {
      var box = card.querySelector('[data-msg]');
      box.classList.toggle('error', !!isError);
      box.setAttribute('role', isError ? 'alert' : 'status');
      box.textContent = text || '';
      if (text) box.scrollIntoView({ block: 'nearest' });
    }
    function busy(card, on) {
      card.querySelectorAll('button,input,select').forEach(function (el) { el.disabled = on; });
      card.classList.toggle('busy', on);
    }

    function bind(r, card) {
      var save = card.querySelector('[data-save]');
      function paint() {
        var dirty = r.draft || changedKeys(readForm(r), r).length > 0;
        save.disabled = !dirty;
        card.classList.toggle('dirty', dirty);
        var fuel = card.querySelector('[name="fuel"]');
        if (fuel) {
          ['range', 'l100'].forEach(function (k) { card.querySelector('[data-f="' + k + '"]').hidden = !specShown(k, { fuel: fuel.value }, r); });
        }
      }
      card.oninput = card.onchange = function (ev) {
        say(card, '');
        if (ev.target.removeAttribute) ev.target.removeAttribute('aria-invalid');
        paint();
      };
      card.paint = paint;
      paint();
      save.onclick = function () { saveRow(r, card); };
      var b = card.querySelector('[data-reset]');
      if (b) b.onclick = function () { removeDoc(r, card, true); };
      b = card.querySelector('[data-delete]');
      if (b) b.onclick = function () { removeDoc(r, card, false); };
      b = card.querySelector('[data-cancel]');
      if (b) b.onclick = function () {
        if (!window.confirm('„' + titleOf(r) + '" არ შეინახება. გავაუქმო?')) return;
        rows.splice(rows.indexOf(r), 1); delete cards[r.slug]; card.remove();
      };
    }

    /* ვადის გასვლისას ზუსტად არ ვიცით, მივიდა თუ არა ჩაწერა — „არ შეინახა"-ს არ ვამბობთ. */
    function notDone(prefix, e) { return (/timeout/.test(String(e && (e.code || e.message))) ? '' : prefix) + errorText(e); }

    /* სხვა ვინმემ დაგვასწრო: ახალი მდგომარეობა ბარათზე, აკრეფილი — შეტყობინებაში. */
    function showConflict(r, id, e, typed) {
      if (e.now) docs[id] = e.now; else delete docs[id];
      var mine = Object.keys(typed).map(function (k) {
        return FIELD[k] + (k === 'shown' ? ': ' + (typed[k] ? 'კი' : 'არა') : ' — ' + (typed[k] === '' ? 'ცარიელი' : ((k === 'cat' ? cfg.cats : (cfg.specs || {})[k]) || {})[typed[k]] || typed[k]));
      }).join('; ');
      var text = 'არ შეინახა: ეს მანქანა ამასობაში შეიცვალა (ტელეფონიდან ან სხვა ფანჯრიდან). შეამოწმეთ განახლებული მონაცემები და, თუ საჭიროა, თავიდან შეცვალეთ.' +
        (mine ? ' თქვენ შეგყავდათ: ' + mine + '.' : '');
      var card = redraw(r.slug, { text: text, error: true });
      if (card) return;
      window.alert('„' + titleOf(r) + '" ამასობაში სხვა ადგილიდან წაიშალა. არაფერი შენახულა.');
    }

    function saveRow(r, card) {
      var form = readForm(r), p = buildPayload(form, r, F);
      card.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
      if (p.error) {
        var el = card.querySelector('[name="' + p.field + '"]'), box = el.closest('details');
        if (box) box.open = true;
        el.setAttribute('aria-invalid', 'true');
        say(card, p.error, true);
        el.focus();
        return;
      }
      if (p.warnings.length && !window.confirm(p.warnings.join('\n') + '\nმაინც შევინახო?')) return;
      var typed = edits(r), no = loadNo;
      working(1);
      busy(card, true);
      say(card, 'ინახება…');
      transact(r.slug, r.exact, function (tx, ref) {
        var a = saveArgs(p.web);
        tx.set(ref, a[0], a[1]);
      }).then(function () {
        /* რაც მართლა შეინახა — სერვერიდან. თუ ვერ წავიკითხეთ, ჩაწერილს ვაჩვენებთ. */
        return C.withTimeout(D.getDocFromServer(D.doc(db, 'fleet', r.slug)), READBACK_TIMEOUT_MS)
          .then(function (snap) { return snap.exists() ? decode(r.slug, snap.data()) : null; }, function () { return written(r, p.web); });
      }).then(function (doc) {
        if (doc) docs[r.slug] = doc; else delete docs[r.slug];
        if (no !== loadNo) return;                       /* სია ამასობაში თავიდან ჩაიტვირთა */
        /* გადამრთველს ბარათი შეიძლება შეეცვალა: რაც მის მერე აკრიფა, რჩება. */
        var later = {}, live = rowOf(r.slug);
        if (cards[r.slug] !== card) {
          var cur = readForm(live);
          Object.keys(cur).forEach(function (k) { if (cur[k] !== form[k]) later[k] = cur[k]; });
        }
        redraw(r.slug, null, later);
        cards[r.slug].focus({ preventScroll: true });
        say(cards[r.slug], savedText(rowOf(r.slug)));
        drawPhone();
      }).catch(function (e) {
        if (no !== loadNo) return;
        if (e && e.code === 'conflict') { showConflict(r, r.slug, e, typed); drawPhone(); return; }
        notSaved(r, notDone('არ შეინახა. ', e));
      }).then(function () { working(-1); });
    }
    function rowOf(slug) { return rows.filter(function (x) { return x.slug === slug; })[0]; }
    function notSaved(r, text) {
      var card = cards[r.slug];
      if (!card) return;
      busy(card, false); card.paint();
      say(card, text, true);
    }
    /* სანამ მანქანა ინახება, გადამრთველი გათიშულია: ორივე ერთ სიას ხატავს. */
    var saving = 0;
    function working(d) {
      saving = Math.max(0, saving + d);
      var b = root.querySelector('[data-live]');
      if (b) b.disabled = saving > 0 || switching;
    }
    function written(r, web) {
      return Object.assign({}, r.exact, { _slug: r.slug, web: Object.assign({}, web, { at: new Date().toISOString() }) });
    }

    /* ↩ მხოლოდ ხელით შეტანილ შრეს შლის; „წაშლა" — დოკუმენტს, უგვერდო მანქანისას. */
    function resetQuestion(r) {
      var a = afterReset(r, settings, Date.now()), head = '„' + titleOf(r) + '": აქ ხელით შეტანილი წაიშლება. ';
      if (r.kept) return head + 'საიტზე არაფერი შეიცვლება — ის უკვე ტელეფონის აპის მონაცემებს მიჰყვება. გავაგრძელო?';
      if (!a.shown) return head + (r.inYaml ? 'მანქანა დამალული იქნება: მთავარ გვერდზე და ავტოპარკში არ გამოჩნდება და მისი დაჯავშნა ვერ მოხერხდება.' : 'მანქანა საიტზე აღარ გამოჩნდება.') + ' გავაგრძელო?';
      return head + 'საიტი აჩვენებს ' + (a.p1 ? (a.docPrice ? 'ტელეფონის აპის' : 'საწყის') + ' ფასს: ' + priceLine(a) : 'ბარათს ფასის გარეშე') +
        (r.shown ? '' : ', და მანქანა ისევ გამოჩნდება') + '. გავაგრძელო?';
    }
    function removeDoc(r, card, reset) {
      var ask = reset ? resetQuestion(r) : deleteQuestion(r);
      if (!window.confirm(ask)) return;
      var id = r.doc._slug, no = loadNo;
      working(1);
      busy(card, true);
      say(card, 'იშლება…');
      transact(id, r.doc, function (tx, ref) {
        if (reset) tx.update(ref, resetFields(r.doc, F)); else tx.delete(ref);
      }).then(function () {
        var left = reset ? afterReset(r, settings, Date.now()).doc : null;
        if (left) docs[id] = left; else delete docs[id];
        if (no !== loadNo) return;
        var after = cards[r.slug].nextSibling, list = cards[r.slug].parentNode;
        if (!redraw(r.slug, { text: '✓ ხელით შეტანილი წაიშალა.' })) {
          /* ბარათი გაქრა — მის ადგილას ვწერთ, რომ ეს განზრახ მოხდა. */
          var done = document.createElement('p');
          done.className = 'fa-msg fa-gone'; done.tabIndex = -1; done.setAttribute('role', 'status');
          done.textContent = '✓ „' + titleOf(r) + '" წაიშალა.';
          list.insertBefore(done, after);
          /* ბოლო მანქანა იყო — ჩაკეცილი ჯგუფი დაიმალა და ტექსტსაც დამალავდა. */
          if (!done.offsetParent) list.closest('details').hidden = false;
          done.focus({ preventScroll: true });
          done.scrollIntoView({ block: 'nearest' });
        }
        drawPhone();
      }).catch(function (e) {
        if (no !== loadNo) return;
        if (e && e.code === 'conflict') { showConflict(r, id, e, {}); drawPhone(); return; }
        notSaved(r, notDone('ვერ წაიშალა. ', e));
      }).then(function () { working(-1); });
    }

    /* ── სხვა ქალაქში დატოვების საფასური ─────────────────────────────── */
    /* `keep` — აკრეფილი, რომელიც თავიდან დახატვას უნდა გადაურჩეს. */
    function drawFee(message, keep) {
      var box = root.querySelector('[data-fee]');
      if (!box) return;
      var doc = docs._fees || null, v = feeView(doc, settings, Date.now());
      box.innerHTML =
        '<div class="fa-head"><h2 id="fa-fee-title">' + esc(FEE_TITLE) + '</h2><p class="fa-chips"><span class="fa-chip src-' + (v.source === 'none' ? 'built' : v.source) + '">' + esc(FEE_SOURCE[v.source]) + '</span></p></div>' +
        '<p class="fa-now">' + esc(feeNote(doc, v)) + '</p>' +
        '<label>ერთი თანხა ყველა ქალაქისთვის, ₾<input name="oneway" type="text" value="' + esc(keep === undefined ? v.value : keep) + '" placeholder="არ არის მითითებული" inputmode="decimal" dir="ltr" autocomplete="off" maxlength="12"></label>' +
        '<div class="fa-actions"><button class="btn sm fa-save" type="button" data-fee-save>შენახვა</button>' +
        (hasWeb(doc) ? '<button class="btn sm ghost" type="button" data-fee-reset>↩ ხელით შეტანილის წაშლა</button>' : '') + '</div>' +
        '<p class="fa-msg' + (message && message.error ? ' error' : '') + '" data-msg role="' + (message && message.error ? 'alert' : 'status') + '">' + esc(message ? message.text : '') + '</p>';
      var input = box.querySelector('[name="oneway"]'), save = box.querySelector('[data-fee-save]'), undo = box.querySelector('[data-fee-reset]');
      function paint() { save.disabled = !feeChanged(input.value, v); }
      input.oninput = function () { input.removeAttribute('aria-invalid'); say(box, ''); paint(); };
      save.onclick = function () {
        var p = feePayload(input.value, F);
        if (p.error) { input.setAttribute('aria-invalid', 'true'); say(box, p.error, true); input.focus(); return; }
        writeFee(box, doc, input.value, 'ინახება…', 'არ შეინახა. ', function (tx, ref) { var a = saveArgs(p.web); tx.set(ref, a[0], a[1]); },
          function () { return Object.assign({}, doc, { _slug: '_fees', web: Object.assign({}, p.web, { at: new Date().toISOString() }) }); });
      };
      if (undo) undo.onclick = function () {
        var left = Object.assign({}, doc); delete left.web;
        var a = feeView(left, settings, Date.now());
        if (!window.confirm('ხელით შეტანილი თანხა წაიშლება. ' + (a.known ? 'საიტი აჩვენებს აპის თანხას: +' + gelText(a.gel) : 'საიტზე თანხა აღარ გამოჩნდება — კლიენტს ეწერება, რომ საფასური ოფისთან თანხმდება') + '. გავაგრძელო?')) return;
        writeFee(box, doc, undefined, 'იშლება…', 'ვერ წაიშალა. ', function (tx, ref) { tx.update(ref, { web: F.deleteField() }); }, function () { return left; });
      };
      paint();
    }
    function writeFee(box, seen, typed, doing, prefix, write, after) {
      var no = loadNo;
      working(1); busy(box, true); say(box, doing);
      transact('_fees', seen, write).then(function () {
        return C.withTimeout(D.getDocFromServer(D.doc(db, 'fleet', '_fees')), READBACK_TIMEOUT_MS)
          .then(function (snap) { return snap.exists() ? decode('_fees', snap.data()) : null; }, after);
      }).then(function (doc) {
        if (no !== loadNo) return;
        if (doc) docs._fees = doc; else delete docs._fees;
        var v = feeView(docs._fees, settings, Date.now());
        drawFee({ text: typed === undefined ? '✓ ხელით შეტანილი წაიშალა.' : v.source !== 'manual' ? '✓ შენახულია. საიტი ჯერ ისევ აპის თანხას იყენებს.' : v.known ? '✓ შენახულია. საიტზე ჩანს +' + gelText(v.gel) + '.' : '✓ შენახულია. 0 ₾ — საიტზე თანხა არ ჩანს.' });
      }).catch(function (e) {
        if (no !== loadNo) return;
        if (e && e.code === 'conflict') {
          if (e.now) docs._fees = e.now; else delete docs._fees;
          drawFee({ text: 'არ შეინახა: თანხა ამასობაში შეიცვალა (აპიდან ან სხვა ფანჯრიდან). შეამოწმეთ ახალი და, თუ საჭიროა, თავიდან შეცვალეთ.' + (typed === undefined ? '' : ' თქვენ შეგყავდათ: ' + typed + '.'), error: true });
          return;
        }
        drawFee({ text: notDone(prefix, e), error: true }, typed);
      }).then(function () { working(-1); });
    }

    /* ── ტელეფონის გადამრთველი ───────────────────────────────────────── */
    function drawPhone(message) {
      var box = root.querySelector('[data-phone]'), on = phoneLive(settings), list = phoneList(cfg.cars || [], docList(), Date.now());
      if (!box) return;
      var open = box.querySelector('details') && box.querySelector('details').open;
      box.innerHTML =
        '<div class="fa-switch"><h2 id="fa-live-title">საიტმა აჩვენოს ტელეფონის აპის მონაცემები</h2>' +
        '<button type="button" class="fa-toggle" role="switch" aria-checked="' + on + '" aria-labelledby="fa-live-title" data-live><i></i><span>' + (on ? 'ჩართულია' : 'გამორთულია') + '</span></button></div>' +
        '<p class="fa-now">' + (on ? 'საიტი ტელეფონის აპს მიჰყვება. როცა მანქანას აპიდან გამოაქვეყნებთ, საიტი აქ ადრე შეტანილის ნაცვლად აპის მონაცემს აჩვენებს.'
          : 'საიტზე ჩანს საიტის საკუთარი მანქანები და ის, რასაც აქ შეინახავთ. ტელეფონის აპი საიტზე ვერაფერს ცვლის.') + '</p>' +
        '<p class="fa-msg' + (message && message.error ? ' error' : '') + '" role="' + (message && message.error ? 'alert' : 'status') + '" data-live-msg>' + esc(message ? message.text : '') + '</p>' +
        '<details' + (open ? ' open' : '') + '><summary>დაწვრილებით. ტელეფონის მანქანები: ' + list.length + '</summary>' +
        '<ul class="fa-modes"><li' + (on ? '' : ' class="now"') + '><b>გამორთული:</b> ტელეფონის აპის ფასები და მანქანები საიტზე არ გადის. აპის კალენდარიც არ მოქმედებს: ჯავშნის ფორმა კლიენტს არ ეუბნება, რომ მანქანა ამ თარიღებში დაკავებული ჩანს. აქ შენახული ცვლილება რჩება.</li>' +
        '<li' + (on ? ' class="now"' : '') + '><b>ჩართული:</b> საიტი აპიდან იღებს ფასებს (მოქმედებს 72 საათი), მანქანებს (ბარათი ჩანს 30 დღე) და დაკავებულ თარიღებს. როცა აპი მანქანას გამოაქვეყნებს, ამ მანქანაზე აქ მანამდე შეტანილი აღარ მოქმედებს — არც ფასი, არც სახელი, არც დამალვა.</li></ul>' +
        (list.length ? (on ? '' : '<p class="admin-hint">ტელეფონის ეს მონაცემები ახლა საიტზე არ მოქმედებს. თითოეულთან წერია, რა მოხდება ჩართვისას.</p>') +
          '<ul class="fa-list">' + list.map(function (x) {
            return '<li><b>' + esc(x.name) + '</b> <span>' + x.p1 + ' ₾ დღეში' + (x.date ? ' · ' + esc(x.date) : '') + '</span>' + (on ? '' : '<small>' + esc(x.effect) + '</small>') + '</li>';
          }).join('') + '</ul>'
          : '<p class="admin-hint">ტელეფონს გამოქვეყნებული მანქანა არ აქვს.</p>') + '</details>';
      box.querySelector('[data-live]').onclick = function () { setLive(!on, list); };
      working(0);
    }

    var switching = false;
    function setLive(on, list) {
      if (on) {
        var n = list.filter(function (x) { return x.changes; }).length;
        if (!window.confirm('ჩავრთო? საიტი ტელეფონის აპის ფასებსა და მანქანებს აჩვენებს.\n' +
          (n ? 'ახლავე შეიცვლება: ' + n + ' მანქანა (სია გადამრთველის ქვემოთაა).' : 'ახლა არაფერი შეიცვლება, მაგრამ აპის მომდევნო გამოქვეყნება მაშინვე საიტზე გავა.') +
          '\nჯერ დარწმუნდით, რომ აპში ფასები და სახელები სწორია.')) return;
      }
      switching = true; working(0);
      var msg = root.querySelector('[data-live-msg]');
      msg.className = 'fa-msg'; msg.textContent = 'ინახება…';
      var no = loadNo;
      transact('_settings', undefined, function (tx, ref) {
        tx.set(ref, { phoneLive: on, updatedAt: D.serverTimestamp(), updatedBy: WRITER });
      }).then(function () { return on; }, function (e) {
        /* პასუხი არ მოვიდა, ჩაწერა კი შეიძლება მივიდა: ძველ მდგომარეობას ბრმად არ
           ვხატავთ, სერვერს ვეკითხებით. */
        if (!/timeout/.test(String(e && e.code))) throw e;
        return C.withTimeout(D.getDocFromServer(D.doc(db, 'fleet', '_settings')), READBACK_TIMEOUT_MS)
          .then(function (snap) { return snap.exists() && snap.data().phoneLive === true; }, function () { throw e; })
          .then(function (now) { if (now !== on) throw e; return now; });
      }).then(function (now) {
        switching = false;
        if (!root.querySelector('[data-body]')) return;                  /* ამასობაში გავიდა */
        /* სია ამასობაში თავიდან იტვირთება და შეიძლება ძველ მდგომარეობას მოიტანს. */
        if (no !== loadNo && !rows.length) { load(); return; }
        var feeDirtyText = feeDirty() ? root.querySelector('[data-fee] [name="oneway"]').value : undefined;
        settings = { _slug: '_settings', phoneLive: now };
        redrawAll();
        drawFee(null, feeDirtyText);
        drawPhone({ text: now ? '✓ ჩაირთო: საიტი ტელეფონის აპის მონაცემებს აჩვენებს.' : '✓ გამოირთო: ტელეფონის აპის მონაცემები საიტზე აღარ ჩანს.' });
      }).catch(function (e) {
        switching = false;
        drawPhone({ text: notDone('არ შეინახა. ', e), error: true });   /* ღილაკსაც ისევ რთავს */
      });
    }

    /* ── ახალი მანქანა ───────────────────────────────────────────────── */
    function newCarForm() {
      var box = root.querySelector('[data-new]');
      box.innerHTML = '<form class="fa-panel" novalidate><h2>ახალი მანქანა</h2>' +
        '<p class="admin-hint">ბარათი გამოჩნდება ავტოპარკის გვერდზე, ფოტოს გარეშე. თუ ეს მანქანა ტელეფონის აპში არ გაქვთ, აპი მას ზედმეტად ჩათვლის და „საიტიდან მოხსნას" შემოგთავაზებთ — ნუ დააჭერთ.</p>' +
        '<label>სახელი ლათინურად, მაგალითად Kia EV6<input name="newname" type="text" autocomplete="off"></label>' +
        '<label>მოკლე მისამართი (ივსება თავისით)<input name="newslug" type="text" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false"></label>' +
        '<p class="fa-msg error" data-msg role="alert"></p>' +
        '<div class="fa-actions"><button class="btn" type="submit">გაგრძელება</button><button class="btn ghost" type="button" data-cancel>გაუქმება</button></div></form>';
      var f = box.querySelector('form'), msg = f.querySelector('[data-msg]'), own = false;
      f.newname.oninput = function () { msg.textContent = ''; if (!own) f.newslug.value = slugify(this.value); };
      f.newslug.oninput = function () { msg.textContent = ''; own = this.value !== ''; };
      f.querySelector('[data-cancel]').onclick = function () { box.innerHTML = ''; };
      f.onsubmit = function (ev) {
        ev.preventDefault();
        var name = f.newname.value.trim(), slug = f.newslug.value.trim();
        msg.textContent = !name ? 'ჩაწერეთ მანქანის სახელი.' : slugError(slug, rows.map(function (r) { return r.slug; }));
        if (msg.textContent) return;
        /* ჯერ მხოლოდ ბარათი ჩნდება; Firestore-ში „შენახვა"-ზე იწერება. */
        var r = makeRow(slug, null, null, null, Date.now());
        r.draft = true; r.source = 'new'; r.shown = true;
        rows.push(r);
        box.innerHTML = '';
        var card = cardFor(r, { name: name });
        card.querySelector('h3').textContent = name;
        card.setAttribute('aria-label', name);
        listOf(r).appendChild(card);
        card.querySelector('details').open = true;
        card.scrollIntoView({ block: 'center' });
        card.querySelector('[name="p1"]').focus({ preventScroll: true });
      };
      f.scrollIntoView({ block: 'center' });
      f.newname.focus({ preventScroll: true });
    }
  }).catch(function (e) {
    failed('გვერდი ვერ ჩაიტვირთა. ' + (/timeout/.test(String(e && e.code)) || !(e && e.code) ? 'შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.' : errorText(e)), function () { location.reload(); });
  });
})();
