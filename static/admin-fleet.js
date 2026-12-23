/* admin/fleet.html — ავტოპარკი: ფასები, დეპოზიტი, მახასიათებლები, ჩვენება.
   ═══════════════════════════════════════════════════════════════════════

   პატრონი აქედან პირდაპირ Firestore-ის `fleet/{slug}`-ს ასწორებს — იმავე
   დოკუმენტებს, რომლებსაც ტელეფონი (RentUp Leasor) წერს და საიტი
   (catalogue.js, booking.js) კითხულობს. deploy არ სჭირდება: შენახვისთანავე
   საიტზე ჩანს.

   ორი წესი, ორივე პატრონის გადაწყვეტილება (2026-12-23):

   * **ტელეფონი იმარჯვებს.** ხელით ჩასწორებული ფასი დროებითია — ტელეფონის
     შემდეგი გამოქვეყნება (12 სთ-ში ერთხელ, გახსნილი აპიდან) მას გადაწერს.
     ეკრანზე ეს წერია.
   * **ხელით ჩაწერილი ფასი არ ლპება.** საიტი ტელეფონის 72 საათზე ძველ ფასს
     აღარ ენდობა; პატრონის ხელით დაწერილი კი YAML-ივით მუდმივია. ამას
     `webAt` აკეთებს: პანელი webAt-სა და updatedAt-ს ერთ სერვერულ დროზე
     წერს, ტელეფონი მხოლოდ updatedAt-ს — ანუ webAt ≥ updatedAt = პატრონის
     ხელი. (catalogue.js / booking.js `manual()`.)

   ველები ტელეფონის კონტრაქტია (`fleet_publisher.dart`): კოდები და არა
   სიტყვები. ცარიელი არასავალდებულო ველი იშლება (deleteField), 0-ად
   არასოდეს იწერება — „0 ადგილი" ბარათზე ტყუილია.

   სუფთა ლოგიკა (შერწყმა, წყარო, ჩასაწერი ველები, slug) window.FH_FLEET_ADMIN_API-ზეა,
   რომ tests/admin-fleet.test.js-მა ბრაუზერისა და Firebase-ის გარეშე შეამოწმოს. */
(function () {
  'use strict';

  var cfg = window.FH_FLEET_ADMIN || {};
  var TRUST_MS = 72 * 3600 * 1000;
  var SPEC_KEYS = ['year', 'seats', 'bags', 'clear', 'engine', 'gear', 'fuel', 'drive', 'l100', 'range'];
  var MONTHS = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];

  /* ── სუფთა ლოგიკა ──────────────────────────────────────────────────── */

  function manual(doc) {
    if (!doc || !doc.webAt) return false;
    var w = Date.parse(doc.webAt), u = Date.parse(doc.updatedAt);
    return isFinite(w) && isFinite(u) && w >= u;
  }

  /* YAML მანქანები YAML-ის რიგით, მერე მხოლოდ Firestore-ში მყოფები სახელით.
     Firestore-ის მნიშვნელობა YAML-ისას ფარავს — სწორედ ის ჩანს საიტზე. */
  function mergeRows(yamlCars, docs, now) {
    now = now || Date.now();
    var byDoc = {};
    (docs || []).forEach(function (d) {
      if (!d || !d._slug || d._slug.charAt(0) === '_') return;
      byDoc[d._slug] = d;
    });
    var rows = [];
    var seen = {};
    function row(slug, yaml, doc) {
      var src = doc ? (manual(doc) ? 'manual' : 'phone') : 'yaml';
      var at = doc && doc.updatedAt ? doc.updatedAt : null;
      var t = at ? Date.parse(at) : NaN;
      var r = {
        slug: slug,
        name: (doc && doc.name) || (yaml && yaml.name) || slug,
        cat: (doc && doc.cat) || (yaml && yaml.cat) || '',
        p1: pick(doc, yaml, 'p1'), p7: pick(doc, yaml, 'p7'), p30: pick(doc, yaml, 'p30'),
        dep: pick(doc, yaml, 'dep'),
        units: doc && doc.units > 0 ? Number(doc.units) : null,
        retired: !!(doc && doc.retired),
        source: src,
        at: at,
        stale: src === 'phone' && !(isFinite(t) && now - t < TRUST_MS),
        hasDoc: !!doc,
        inYaml: !!yaml
      };
      SPEC_KEYS.forEach(function (k) {
        var v = doc ? doc[k] : undefined;
        r[k] = (v === undefined || v === null || v === '') ? null : v;
      });
      return r;
    }
    (yamlCars || []).forEach(function (y) {
      seen[y.slug] = 1;
      rows.push(row(y.slug, y, byDoc[y.slug] || null));
    });
    Object.keys(byDoc).filter(function (s) { return !seen[s]; })
      .map(function (s) { return row(s, null, byDoc[s]); })
      .sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); })
      .forEach(function (r) { rows.push(r); });
    return rows;
  }

  function pick(doc, yaml, k) {
    if (doc && doc[k] !== undefined && doc[k] !== null) return Number(doc[k]) || 0;
    if (yaml && yaml[k] !== undefined && yaml[k] !== null) return Number(yaml[k]) || 0;
    return 0;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayMonth(iso) {
    var d = new Date(iso);
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function dayMonthTime(iso) {
    var d = new Date(iso);
    return dayMonth(iso) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function sourceLabel(r) {
    var s;
    if (r.source === 'yaml') s = 'საიტი (YAML)';
    else if (r.source === 'manual') s = 'ხელით · ' + (r.at ? dayMonthTime(r.at) : 'ახლა');
    else s = 'ტელეფონი · ' + (r.at ? dayMonth(r.at) : '?');
    if (r.stale) s += ' · ძველი';
    if (r.retired) s += ' · დამალული';
    return s;
  }

  function num(v) {
    if (v === undefined || v === null || String(v).trim() === '') return null;
    var n = Number(String(v).replace(',', '.'));
    return isFinite(n) ? n : NaN;
  }

  /* რა ჩაიწერება fleet/{slug}-ში. `F` — Firestore-ის serverTimestamp/deleteField
     (ტესტში ჩანაცვლებული). შეცდომისას fields: null — არაფერი იწერება. */
  function buildPayload(form, row, F) {
    var p1 = num(form.p1);
    if (!(p1 > 0)) return { fields: null, error: 'ფასი 1–6 დღე უნდა იყოს 0-ზე მეტი' };
    var p7 = num(form.p7), p30 = num(form.p30), dep = num(form.dep), units = num(form.units);
    if (p7 === null || isNaN(p7) || !(p7 > 0)) p7 = p1;
    if (p30 === null || isNaN(p30) || !(p30 > 0)) p30 = p7;
    if (dep === null || isNaN(dep) || dep < 0) dep = Number(row && row.dep) || 0;
    if (units === null || isNaN(units)) units = (row && row.units > 0) ? row.units : 1;
    units = Math.round(units);
    if (!(units >= 1)) return { fields: null, error: 'ერთეული უნდა იყოს 1 ან მეტი' };
    var name = String(form.name || (row && row.name) || '').trim();
    if (!name) return { fields: null, error: 'სახელი ცარიელია' };

    var fields = {
      name: name,
      cat: String(form.cat || (row && row.cat) || ''),
      p1: p1, p7: p7, p30: p30, dep: dep, units: units,
      retired: !form.shown,
      updatedAt: F.serverTimestamp(),
      webAt: F.serverTimestamp()
    };
    if (!fields.cat) fields.cat = F.deleteField();

    var fuel = String(form.fuel || '');
    var electric = fuel === 'electric';
    SPEC_KEYS.forEach(function (k) {
      var raw = form[k];
      var isCode = (k === 'gear' || k === 'fuel' || k === 'drive');
      var v = isCode ? String(raw || '').trim() : num(raw);
      /* ხარჯი და გარბენი ერთმანეთს გამორიცხავს — ბარათზე ორი ურთიერთ-
         საწინააღმდეგო ხაზი არ უნდა ჩანდეს. */
      if (k === 'l100' && electric) v = null;
      if (k === 'range' && !electric) v = null;
      if (v === null || v === '' || (typeof v === 'number' && !(v > 0))) {
        fields[k] = F.deleteField();
      } else {
        fields[k] = (k === 'year' || k === 'seats' || k === 'bags' || k === 'clear' || k === 'range')
          ? Math.round(v) : v;
      }
    });
    return { fields: fields, error: '' };
  }

  function slugify(name) {
    return String(name || '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
  }

  function slugError(slug, existing) {
    var s = String(slug || '');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) || s.length > 80 || s.charAt(0) === '_') {
      return 'მხოლოდ ლათინური ასოები, ციფრები და -';
    }
    if (existing && existing.has(s)) return 'მისამართი უკვე არსებობს';
    return '';
  }

  function errorText(err) {
    var code = err && err.code ? String(err.code) : '';
    if (/permission-denied/.test(code)) return 'ამ ანგარიშს წერის უფლება არ აქვს — იხ. FIREBASE.md, adminUids';
    if (/unavailable|network/.test(code) || /network/i.test(err && err.message || '')) return 'ქსელი არ არის — სცადეთ თავიდან';
    return (err && err.message) ? String(err.message) : String(err);
  }

  window.FH_FLEET_ADMIN_API = {
    mergeRows: mergeRows, sourceLabel: sourceLabel, buildPayload: buildPayload,
    slugify: slugify, slugError: slugError, errorText: errorText, manual: manual
  };

  /* ── UI (მხოლოდ გვერდზე) ──────────────────────────────────────────── */
  var root = document.getElementById('fleet-admin');
  if (!root) return;
})();
