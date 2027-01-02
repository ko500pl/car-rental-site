/* admin-rates.js — /admin/bookings.html და /admin/agents.html: აგენტის ჩანაწერში
   სტანდარტული თანხა ხომ არ არის შემცირებული?
   ═══════════════════════════════════════════════════════════════════════
   წესები ამას ვერ ამოწმებს (firestore.rules ფასს ვერ ითვლის), ფლოტის უმეტესობას კი
   საიტზე გვერდი არ აქვს და მისი ფასი მხოლოდ Firestore-შია. ამიტომ `fleet` გვერდის
   გახსნაზე ერთხელ იკითხება და მანქანის დღევანდელი უმცირესი ტარიფი აქედანაა.

   რომელ დოკუმენტს ვენდობით, catalogue.js წყვეტს (FH_CATALOGUE_API) — აქ ახალი წესი არ
   არის. იმ გვერდზე, სადაც FH_CAT არ არის, catalogue.js მეტს არაფერს აკეთებს: არც
   ქსელს ეხება, არც გვერდს (tests/admin-rates.test.js). */
(function () {
  'use strict';
  var PRICE_MS = 72 * 3600000;      /* ფასის ნდობის ფანჯარა — PRICE_TRUST_MS catalogue.js-ში */
  var C = window.FH_ADMIN;

  /* SDK-ის Timestamp → ISO (`web` შრეშიც): წესი ტექსტს ელის. */
  function plain(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    if (typeof v.toDate === 'function' || typeof v.seconds === 'number') return C.iso(v);
    var out = {};
    Object.keys(v).forEach(function (k) { out[k] = plain(v[k]); });
    return out;
  }
  /* სამი ტარიფი დიალოგის ჯაჭვით: p7 აკლია → p1, p30 აკლია → p7. */
  function tiers(d) {
    var p1 = Number(d.p1) || 0, p7 = Number(d.p7) || p1;
    return { p1: p1, p7: p7, p30: Number(d.p30) || p7 };
  }

  /* built: { slug: { p1, p7, p30 } } (ან ერთი რიცხვი); docs: { id: fleet-ის დოკუმენტი } ან null
     (ჯერ იტვირთება, ან `failed`). tier(slug, დღეები) და least(slug) → ₾ დღეში; 0 — სანდო ფასი არ არის. */
  function make(built, docs, failed) {
    var T = window.FH_CATALOGUE_API, rates = Object.create(null), same = Object.create(null);
    Object.keys(built || {}).forEach(function (slug) { rates[T.slugKey(slug)] = tiers(typeof built[slug] === 'object' ? built[slug] : { p1: built[slug] }); });
    var settings = docs && docs._settings ? plain(docs._settings) : null;
    Object.keys(docs || {}).forEach(function (id) {
      if (id.charAt(0) === '_') return;
      var d = T.layered(plain(docs[id]), settings), key = T.slugKey(id);
      d._slug = id;
      if (T.hidden(d, settings) || T.fresh(d, Infinity, settings)) (same[key] = same[key] || []).push(d);
    });
    Object.keys(same).forEach(function (key) {
      var d = T.pick(same[key], settings, undefined);
      if (T.hidden(d, settings)) delete rates[key];
      else if (T.fresh(d, PRICE_MS, settings) && Number(d.p1) > 0) rates[key] = tiers(d);
    });
    function of(slug) { return rates[T.slugKey(slug)] || { p1: 0, p7: 0, p30: 0 }; }
    return { state: failed ? 'failed' : docs ? 'ok' : 'loading',
      least: function (slug) { var r = of(slug); return Math.min(r.p1, r.p7, r.p30); },
      tier: function (slug, days) { var r = of(slug); return days >= 30 ? r.p30 : days >= 7 ? r.p7 : r.p1; } };
  }
  /* სხვა ქალაქში დატოვების დღევანდელი საფასური (fleet/_fees). პირობა დიალოგისაა
     (booking.js → oneWayFrom); tests/admin-rates.test.js ორივეს ადარებს. */
  function fee(docs) {
    var T = window.FH_CATALOGUE_API, settings = docs && docs._settings ? plain(docs._settings) : null;
    var d = docs && docs._fees ? T.layered(plain(docs._fees), settings) : null, v = d && d.oneWayGel;
    var known = T.fresh(d, PRICE_MS, settings) && typeof v === 'number' && isFinite(v) && v > 0 && v <= 100000;
    return { known: known, gel: known ? Math.round(v * 100) / 100 : 0 };
  }
  function read(D, db) {
    return D.getDocsFromServer(D.collection(db, 'fleet')).then(function (snap) {
      var out = Object.create(null);
      snap.docs.forEach(function (d) { out[d.id] = d.data(); });
      return out;
    });
  }

  /* იმავე დღეს დაბრუნება ერთი დღეა — როგორც დიალოგში. */
  function dayCount(start, end) { var n = Math.round((Date.parse(end) - Date.parse(start)) / 86400000); return n >= 0 ? n || 1 : 0; }
  var FAILED = 'დღევანდელ ფასებთან შედარება ვერ მოხერხდა — სტანდარტული თანხა თვითონ გადაამოწმეთ.';

  /* დღეებს თარიღებიდან ვითვლით: `days`-ს წესები თარიღებს არ ადარებს და შემცირებული რიცხვი
     დაბალ ფასს დამალავდა. ტარიფი სწორედ ამ ვადისაა: 30-დღიანთან შედარება 3-დღიანის შემცირებას
     ვერ ხედავდა. სეზონი არ ითვლება — ის ფასს მხოლოდ ზრდის, ე.ი. ამაზე დაბალი ყოველთვის საეჭვოა. */
  function check(sale, prices) {
    var real = dayCount(sale.start, sale.end), days = real || sale.days, rate = prices.tier(sale.carSlug, days), need = Math.round(rate * days), out = [];
    if (real !== sale.days) out.push('⚠ ჩანაწერში ' + sale.days + ' დღე წერია, თარიღებით კი ' + real + ' გამოდის — გადაამოწმეთ');
    if (rate > 0 && sale.stdGel < need) {
      out.push('⚠ აგენტის ჩანაწერში სტანდარტული ფასი ' + sale.stdGel + ' ₾-ია, ამ ვადის დღევანდელი ტარიფით კი ' + need + ' ₾ გამოდის. გადაამოწმეთ, საკომისიო ზედმეტი ხომ არ არის. ფასი გაყიდვის მერე შეიძლება შეცვლილიყო.');
    }
    return { warnings: out, hint: prices.state === 'failed' ? FAILED : prices.state === 'ok' && !rate ? 'ამ მანქანას დღეს სანდო ფასი არ აქვს, შესადარებელი არაფერია — სტანდარტული თანხა თვითონ გადაამოწმეთ.' : '' };
  }

  window.FH_RATES = { make: make, fee: fee, read: read, check: check, FAILED: FAILED };
})();
