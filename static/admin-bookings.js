/* admin/bookings.html — საიტიდან მოსული ჯავშნის მოთხოვნები, ბრაუზერში.
   ═══════════════════════════════════════════════════════════════════════

   ## რატომ არის ეს გვერდი მნიშვნელოვანი

   საიტის ფორმა მოთხოვნას ერთ ადგილას წერს — Firestore-ის `bookings`-ში. მას
   ტელეფონის აპი (RentUp Leasor) კითხულობს, ოღონდ მხოლოდ მაშინ, როცა აპი ღიაა
   და „საიტთან კავშირი" ჩართული. 2026-12-26-ის აუდიტმა აჩვენა, რომ აპს
   ღრუბელთან 1 სექტემბრიდან არ უკავშირდებოდა, ეს გვერდი კი ნამდვილ ადმინს არ
   უშვებდა (მხოლოდ Google-ით შესვლა და custom claim-ის მოთხოვნა, ადმინი კი
   UID-ების სიითაა ადმინი). ანუ მოთხოვნას ვერსად ვერავინ ხედავდა.

   ახლა ეს გვერდი ტელეფონისგან დამოუკიდებელი სარკმელია:

   * შესვლა Google-ით ან ელფოსტა+პაროლით (admin-common.js); უფლებას წესები
     წყვეტს, ეს სკრიპტი კი უბრალოდ კითხულობს და უარყოფას გასაგებად აჩვენებს;
   * სია ცოცხალია (onSnapshot): ახალი მოთხოვნა თავისით ჩნდება, ხმოვანი
     სიგნალით, სათაურში მთვლელით და (თუ პატრონმა ჩართო) ბრაუზერის
     შეტყობინებით. გვერდი ღია უნდა იყოს — დახურულ ჩანართს ვერაფერი აღვიძებს;
   * ახალი მოთხოვნები ზემოთაა; ბოლო 200 ჩანს, დალაგებული მიღების დროით
     (ადრე გაქირავების დაწყების თარიღით ლაგდებოდა და ხვალინდელი მოთხოვნა
     ბოლოში ხვდებოდა);
   * ერთი შეხებით: ზარი, WhatsApp, დადასტურება, უარყოფა; სპამის წაშლა.

   ## რას არ აკეთებს

   აქ დასმული სტატუსი ტელეფონის აპში მანქანას **არ** ჯავშნის და კალენდარს არ
   კეტავს — ამას მხოლოდ აპი აკეთებს, როცა იქ დაადასტურებ. გვერდი ამას წერს.
   კლიენტი სტატუსს თავის გვერდზე („ჩემი გვერდი") ხედავს.

   სუფთა ლოგიკა window.FH_BOOKINGS_ADMIN_API-ზეა (tests/admin-bookings.test.js). */
(function () {
  'use strict';

  var C = window.FH_ADMIN || {}, M = window.FH_AGENT_MATH, R = window.FH_RATES;
  var esc = C.esc || function (v) { return String(v == null ? '' : v); };
  var MONTHS = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];
  var STATUS = { pending: 'ახალი', confirmed: 'დადასტურებული', cancelled: 'გაუქმებული', completed: 'დასრულებული' };
  var PAYMENT = { required: 'გადასახდელია', pending: 'მოლოდინში', paid: 'გადახდილია', refunded: 'დაბრუნებულია' };
  var LANGS = { ka: 'ქართული', en: 'English', ru: 'Русский', fa: 'فارسی', he: 'עברית', ar: 'العربية' };
  var PRICE_SOURCE = { live: 'ცოცხალი ფასი (აპიდან/პანელიდან)', built: 'საიტის ფასი' };
  var LIMIT = 200;

  /* ── სუფთა ლოგიკა ──────────────────────────────────────────────────── */

  /* კლიენტი ნომერს თავისი კლავიატურით კრეფს: სპარსული (۰-۹) და არაბული (٠-٩)
     ციფრები ტელეფონისთვის ციფრი არ არის და „დარეკვა" არაფერს აკეთებდა. */
  function digits(s) {
    var out = '';
    String(s == null ? '' : s).split('').forEach(function (ch, i) {
      var code = ch.charCodeAt(0);
      if (code >= 0x0660 && code <= 0x0669) out += String(code - 0x0660);
      else if (code >= 0x06F0 && code <= 0x06F9) out += String(code - 0x06F0);
      else if (ch >= '0' && ch <= '9') out += ch;
      else if (ch === '+' && out === '') out += '+';
    });
    return out === '+' ? '' : out;
  }
  function telHref(phone) {
    var d = digits(phone);
    return d.replace('+', '').length >= 5 ? 'tel:' + d : '';
  }
  /* WhatsApp-ს საერთაშორისო ნომერი სჭირდება. ვიცით მხოლოდ ორი რამ: „+"/„00"-ით
     დაწყებული ნომერი უკვე საერთაშორისოა, და 5-ით დაწყებული 9 ციფრი ქართული
     მობილურია — მაგრამ მხოლოდ ქართულ გვერდზე (ენა აკლია — ქვეყანა უცნობია): ისრაელის, ემირატებისა და საუდის
     მობილურიც 5-ით იწყება და 9 ციფრია, ამიტომ სხვა ენაზე 995-ის მიწერა უცხო
     ადამიანს მისწერდა. დანარჩენს კოდს არ ვუგონებთ — ბმულის ნაცვლად შენიშვნაა. */
  function hasCode(phone) { return /^(\+|00)/.test(digits(phone)); }
  function georgian(lang) { return lang === 'ka'; }
  function waHref(phone, lang) {
    var d = digits(phone);
    if (!d || (!hasCode(phone) && !georgian(lang))) return '';
    if (d.charAt(0) === '+') d = d.slice(1);
    else if (d.indexOf('00') === 0) d = d.slice(2);
    else if (/^5\d{8}$/.test(d)) d = '995' + d;
    else if (!/^995\d{9}$/.test(d)) return '';
    return d.length >= 8 ? 'https://wa.me/' + d : '';
  }

  function fmtDay(ymd) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
    return m ? m[3] + '.' + m[2] + '.' + m[1] : String(ymd || '');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function createdText(isoStr, now) {
    if (!isoStr) return '';
    var d = new Date(isoStr), n = new Date(now || Date.now());
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate()) return 'დღეს ' + hm;
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + hm;
  }
  function gel(v) { return Math.round(Number(v) || 0) + ' ₾'; }

  /* სხვა ქალაქში დატოვება: თანხა (ზუსტად, თეთრებით) ან „შესათანხმებელია", და ქალაქი. */
  function feeText(n) { return (n % 1 ? n.toFixed(2) : n) + ' ₾'; }
  function oneWayText(d) {
    if (d.oneWay !== true) return '';
    var n = d.oneWayGel, city = String(d.dropoff || '').trim();
    return (typeof n === 'number' && isFinite(n) && n > 0 ? '+' + feeText(n) : 'თანხა შესათანხმებელია') + (city ? ' · ' + city : '');
  }

  /* მანქანის დღევანდელი უმცირესი ტარიფი (admin-rates.js). თუ ის სკრიპტი ან `fleet` ვერ
     ჩაიტვირთა, გვერდი ძველებურად ჩაშენებულ ტარიფებს ადარებს. */
  var prices = null, fee = null;      /* fee: null — სია არ წაკითხულა, შესადარებელი არაფერია */
  function setPrices(docs, failed) {
    var built = (window.FH_ADMIN_CFG || {}).rates || {};
    try { fee = docs && !failed ? R.fee(docs) : null; } catch (e) { fee = null; }
    try { prices = R.make((window.FH_ADMIN_CFG || {}).tiers || built, docs, failed); } catch (e) { prices = { state: 'failed', least: function (slug) { return Number(Object.prototype.hasOwnProperty.call(built, slug) && built[slug]) || 0; }, tier: function () { return 0; } }; }
  }
  setPrices(null);

  /* ფასი კლიენტის ბრაუზერიდან მოდის და წესები მხოლოდ ტიპსა და ჭერს ამოწმებს.
     უმცირეს დღიურ ტარიფზე იაფი მოთხოვნა ყალბი შეიძლება იყოს (ან პატრონმა
     თვითონ დაუწია ფასს პანელში) — ამიტომ ეს მხოლოდ შენიშვნაა. */
  var LOW = '⚠ ფასი ამ მანქანის ყველაზე დაბალ ტარიფზე ნაკლებია — გადაამოწმეთ (შედარება დღევანდელ ფასთანაა, მოთხოვნის მერე ის შეიძლება შეცვლილიყო)';
  function lowPrice(d) {
    var rate = Number(d.dailyRateGel), least = prices.least(String(d.carSlug)) || NaN;
    /* ჯამიც მოწმდება: ნორმალური დღიური ფასი პატარა ჯამს ვერ დამალავს. დიალოგი ჯამს ამრგვალებს. */
    var days = Number(d.days), rental = Number(d.rentalGel);
    return (rate > 0 && rate < least) || (days > 0 && rental < Math.round(least * days)) ? LOW : '';
  }

  /* საფასურიც კლიენტის ბრაუზერიდან მოდის — დღევანდელს ვადარებთ, როგორც ფასს. */
  function feeWarning(d) {
    var n = d.oneWayGel;
    if (!fee || d.oneWay !== true || typeof n !== 'number' || (fee.known && fee.gel === n)) return '';
    return '⚠ ჯავშანში სხვა ქალაქში დატოვების საფასური ' + feeText(n) + ' წერია, ' +
      (fee.known ? 'დღევანდელი კი ' + feeText(fee.gel) + '-ია' : 'დღეს კი საფასური დაყენებული არ არის') + ' — გადაამოწმეთ (მოთხოვნის მერე ის შეიძლება შეცვლილიყო)';
  }
  /* კლიენტმა ადგილი ჩაწერა, არჩევანს კი არ შეხებია: შეიძლება „Batumi" ეწეროს საფასურის გარეშე. */
  var PLACE = 'დაბრუნების ადგილი მითითებულია — შეამოწმეთ, თბილისშია თუ არა';

  /* Firestore-ის დოკუმენტი → ის, რაც ბარათზე იწერება. */
  function view(id, d, now) {
    d = d || {};
    var created = (C.iso ? C.iso(d.created) : '') || '';
    var status = String(d.status || 'pending');
    var rental = Number(d.rentalGel) || 0, deposit = Number(d.depositGel) || 0;
    var priced = rental > 0 && d.priceSource !== 'none';
    var days = Number(d.days) > 0 ? Number(d.days) : 0;
    var slug = String(d.carSlug || '');
    return {
      id: id,
      status: status,
      isNew: status === 'pending',
      statusLabel: STATUS[status] || status,
      payment: String(d.paymentStatus || 'required'),
      paymentLabel: PAYMENT[String(d.paymentStatus || 'required')] || String(d.paymentStatus || ''),
      car: String(d.carName || '') || (slug && slug !== 'any' ? slug : 'მოდელი არ არის არჩეული'),
      dates: fmtDay(d.start) + ' → ' + fmtDay(d.end) + (days ? ' · ' + days + ' დღე' : ''),
      price: priced ? gel(rental) + ' ქირა' + (deposit > 0 ? ' + ' + gel(deposit) + ' დეპოზიტი' : '') : 'ფასი არ იყო ნაჩვენები',
      lowPrice: priced ? lowPrice(d) : '',
      priceSource: priced ? (PRICE_SOURCE[d.priceSource] || '') : '',
      created: created,
      createdText: createdText(created, now),
      name: String(d.name || ''),
      phone: String(d.phone || ''),
      tel: telHref(d.phone),
      wa: waHref(d.phone, d.lang),
      noCode: !georgian(d.lang) && !!telHref(d.phone) && !hasCode(d.phone),
      email: String(d.email || ''),
      pickup: String(d.pickup || ''),
      dropoff: String(d.dropoff || ''),
      oneWay: oneWayText(d),
      feeWarning: feeWarning(d),
      placeNote: d.oneWay !== true && String(d.dropoff || '').trim() ? PLACE : '',
      flight: String(d.flight || ''),
      withDriver: d.withDriver === true,
      notes: String(d.notes || ''),
      langLabel: LANGS[d.lang] || String(d.lang || 'არ ჩანს — ქვეყანა უცნობია'),
      pageUrl: /^https?:\/\//.test(String(d.pageUrl || '')) ? String(d.pageUrl) : '',
      plate: String(d.assignedPlate || '')
    };
  }

  /* ── აგენტის გაყიდვა (agentSales/{ჯავშნის id}) ──
     ჩვეულებრივ მოთხოვნას ასეთი ჩანაწერი არ აქვს → null. საკომისიო და მისი პირობა
     agent-math.js-იდანაა, იგივე, რაც ანგარიშში. */
  function money(v) { return M.round2(v) + ' ₾'; }
  function saleView(sale, d) {
    if (!sale) return null;
    var verdict = M.saleCounts(sale, d), due = money(M.commission(sale.stdGel, sale.soldGel, sale.basePct, sale.markupPct)), warnings = [];
    var checked = R ? R.check(sale, prices) : { warnings: [], hint: 'დღევანდელ ფასებთან შედარება ვერ მოხერხდა — სტანდარტული თანხა თვითონ გადაამოწმეთ.' }, changed = verdict.reason === 'recreated' || verdict.reason === 'amount';
    if (changed) warnings.push('⚠ ჯავშანი გაყიდვის ჩაწერის მერე შეიცვალა — შეამოწმეთ.' + (d.rentalGel !== sale.soldGel ? ' ჯავშანში ' + money(Number(d.rentalGel)) + ' წერია, გაყიდვაში — ' + money(sale.soldGel) + '.' : ''));
    warnings = warnings.concat(checked.warnings);
    /* მხოლოდ აგენტის ჯავშანზე: საიტის დიალოგი სეზონურ დანამატს ჯამში წერს და დღიურ ფასში არა. */
    if (!(Math.abs(Number(d.dailyRateGel) * d.days - d.rentalGel) <= d.days)) warnings.push('⚠ დღიური ფასი დღეებზე გამრავლებული ჯამს არ ემთხვევა — სტუმართან თანხა დააზუსტეთ');
    return {
      agent: 'აგენტი: ' + sale.agentName + ' — ' + sale.agentPlace,
      sums: 'სტანდარტული ფასი ' + money(sale.stdGel) + ' · სტუმარს ' + money(sale.soldGel),
      commission: verdict.counts ? 'საკომისიო: ' + due
        : d.status === 'pending' && !changed ? 'საკომისიო: ' + due + ' — ჩაითვლება დადასტურების მერე' : 'საკომისიო არ ითვლება',
      hint: checked.hint,
      warnings: warnings
    };
  }
  function saleHtml(v) {
    if (!v) return '';
    return '<p><b>' + esc(v.agent) + '</b></p><p>' + esc(v.sums) + '</p><p>' + esc(v.commission) + '</p>' +
      (v.hint ? '<p class="bk-dim">' + esc(v.hint) + '</p>' : '') +
      v.warnings.map(function (w) { return '<p class="bk-nocode">' + esc(w) + '</p>'; }).join('');
  }

  /* ნომერი ბარათზე. სპარსული/არაბული ციფრებით აკრეფილი ლათინურადაც ჩანს. */
  function phoneHtml(v) {
    return '<p class="bk-phone" dir="ltr">' + esc(v.phone) +
      (v.tel && v.tel.slice(4) !== v.phone.replace(/[^0-9+]/g, '') ? ' <small>(' + esc(v.tel.slice(4)) + ')</small>' : '') + '</p>' +
      (v.noCode ? '<p class="bk-nocode">ქვეყნის კოდი აკლია — კლიენტს WhatsApp-ზე ნომრით ვერ მოძებნით, დაურეკეთ ან სთხოვეთ კოდი</p>' : '');
  }

  function counts(list) {
    var fresh = 0;
    (list || []).forEach(function (v) { if (v.isNew) fresh += 1; });
    return { fresh: fresh, all: (list || []).length };
  }
  /* ახალი (პასუხგაუცემელი) ზემოთ, თითო ჯგუფში ბოლო მიღებული პირველი. */
  function sorted(list, filter) {
    return (list || []).filter(function (v) { return filter === 'fresh' ? v.isNew : true; })
      .slice().sort(function (a, b) {
        if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
        return String(b.created).localeCompare(String(a.created));
      });
  }
  /* რომელი id გაჩნდა ბოლო სიის მერე. პირველი სია სიგნალს არ იძლევა: გვერდის
     გახსნა ახალი მოთხოვნა არ არის. */
  function tracker() {
    var known = null;
    return {
      arrivals: function (ids) {
        var first = known === null, out = [];
        known = known || {};
        (ids || []).forEach(function (id) { if (!known[id]) { known[id] = 1; if (!first) out.push(id); } });
        return out;
      }
    };
  }

  window.FH_BOOKINGS_ADMIN_API = {
    digits: digits, telHref: telHref, waHref: waHref, view: view, phoneHtml: phoneHtml, counts: counts, sorted: sorted, tracker: tracker,
    saleView: saleView, saleHtml: saleHtml
  };

  /* ── UI (მხოლოდ გვერდზე) ──────────────────────────────────────────── */
  var root = document.getElementById('booking-admin');
  if (!root) return;
  var cfg = window.FH_ADMIN_CFG || {};
  var TITLE = 'ჯავშნის მოთხოვნები';
  var OPTS = { title: TITLE, lead: 'შედით ადმინისტრატორის ანგარიშით, რომ საიტიდან მოსული მოთხოვნები ნახოთ.' };
  var SAVE_TIMEOUT_MS = 15000;

  function note(t, cls) { root.innerHTML = '<div class="admin-note ' + (cls || '') + '" role="alert">' + esc(t) + '</div>'; }
  if (!cfg.apiKey || !C.boot) { note('Firebase-ის კონფიგურაცია აკლია.', 'error'); return; }
  root.innerHTML = '<p class="admin-loading">იტვირთება…</p>';

  C.boot(cfg).then(function (ctx) {
    var A = ctx.A, D = ctx.D, auth = ctx.auth, db = ctx.db;
    var stop = null;                  /* onSnapshot-ის გამთიშავი */
    var views = [], filter = 'fresh', seen = tracker(), unseen = 0, audio = null;
    var baseTitle = document.title;
    var raws = {}, sales = {};        /* ჯავშანი როგორც ინახება; აგენტის გაყიდვა თითო ჯავშანზე ერთხელ წაკითხული */

    C.onAdmin(root, ctx, OPTS, function (user) { shell(user); });
    A.onAuthStateChanged(auth, function (user) { if (C.isGuest(user) && stop) { stop(); stop = null; } });

    /* მოკლე ორხმიანი სიგნალი. ბრაუზერი ხმას მხოლოდ მომხმარებლის შეხების მერე
       უშვებს — შესვლის ღილაკი ასეთი შეხებაა; „ხმის შემოწმება" ღილაკიც არის. */
    function beep() {
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audio = audio || new Ctx();
        if (audio.state === 'suspended') audio.resume();
        [880, 1175].forEach(function (freq, i) {
          var o = audio.createOscillator(), g = audio.createGain();
          o.type = 'sine'; o.frequency.value = freq;
          g.gain.setValueAtTime(0.0001, audio.currentTime + i * 0.22);
          g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + i * 0.22 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + i * 0.22 + 0.2);
          o.connect(g); g.connect(audio.destination);
          o.start(audio.currentTime + i * 0.22); o.stop(audio.currentTime + i * 0.22 + 0.22);
        });
      } catch (e) { /* ხმა დამატებითი სიგნალია, არა პირობა */ }
    }
    function notify(v) {
      try {
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        new Notification('ახალი ჯავშნის მოთხოვნა', { body: v.name + ' · ' + v.car + ' · ' + v.dates, tag: 'rentup-' + v.id });
      } catch (e) { /* იგივე */ }
    }
    function setTitle() { document.title = (unseen > 0 ? '(' + unseen + ') ახალი მოთხოვნა — ' : '') + baseTitle; }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { unseen = 0; setTitle(); } });

    function shell(user) {
      var canNotify = ('Notification' in window);
      root.innerHTML =
        '<header class="admin-head"><div><h1>' + esc(TITLE) + '</h1><p class="admin-user">' + esc(user.email || '') + '</p></div>' +
        '<nav class="admin-tools"><a class="btn ghost sm" href="fleet.html">ფასები და ავტოპარკი</a>' +
        '<a class="btn ghost sm" href="index.html">მთავარი</a>' +
        '<button class="btn ghost sm" data-out type="button">გასვლა</button></nav></header>' +
        '<div class="admin-live" data-live><span class="dot"></span> <span data-live-text>ვუკავშირდებით…</span></div>' +
        '<p class="admin-hint">ეს გვერდი ღია დატოვეთ: ახალი მოთხოვნა თავისით გამოჩნდება, ხმოვანი სიგნალით. ' +
        'აქ დადასტურება კლიენტს სტატუსს უცვლის, მაგრამ ტელეფონის აპში მანქანას არ ჯავშნის — იქ ცალკე დაადასტურეთ.</p>' +
        '<div class="admin-filters" role="tablist">' +
        '<button class="chip on" data-filter="fresh" type="button" role="tab">ახალი <b data-n-fresh>0</b></button>' +
        '<button class="chip" data-filter="all" type="button" role="tab">ყველა <b data-n-all>0</b></button>' +
        '<span class="grow"></span>' +
        '<button class="btn ghost sm" data-sound type="button">🔔 ხმის შემოწმება</button>' +
        (canNotify ? '<button class="btn ghost sm" data-notify type="button">შეტყობინებების ჩართვა</button>' : '') +
        '</div><div id="admin-list" aria-live="polite"><p class="admin-loading">იტვირთება…</p></div>';
      root.querySelector('[data-out]').onclick = function () { if (stop) { stop(); stop = null; } A.signOut(auth); };
      root.querySelector('[data-sound]').onclick = beep;
      var nb = root.querySelector('[data-notify]');
      if (nb) {
        var paint = function () {
          if (Notification.permission === 'granted') { nb.textContent = 'შეტყობინებები ჩართულია ✓'; nb.disabled = true; }
          else if (Notification.permission === 'denied') { nb.textContent = 'შეტყობინებები ბრაუზერშია დაბლოკილი'; nb.disabled = true; }
        };
        paint();
        nb.onclick = function () { Notification.requestPermission().then(paint, paint); };
      }
      root.querySelectorAll('[data-filter]').forEach(function (b) {
        b.onclick = function () {
          filter = b.getAttribute('data-filter');
          root.querySelectorAll('[data-filter]').forEach(function (x) { x.classList.toggle('on', x === b); });
          draw();
        };
      });
      listen(user);
      comparePrices();
    }

    /* ფლოტის ფასები გვერდის გახსნაზე ერთხელ. მოსვლისას მხოლოდ გაფრთხილებები იცვლება, ბარათი
       თავიდან არ იხატება. */
    var asked = false;
    function comparePrices() {
      if (asked) return;
      asked = true;
      Promise.resolve().then(function () { return C.withTimeout(R.read(D, db), SAVE_TIMEOUT_MS); })
        .then(function (docs) { setPrices(docs); }, function () { setPrices(null, true); }).then(function () {
          views = views.map(function (v) { return view(v.id, raws[v.id], Date.now()); });
          root.querySelectorAll('.bk').forEach(function (el) {
            var v = views.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0], slot = el.querySelector('[data-low]');
            if (v && slot) slot.innerHTML = lowHtml(v);
            agentLine(el);
          });
        });
    }

    function live(ok, text) {
      var box = root.querySelector('[data-live]');
      if (!box) return;
      box.classList.toggle('off', !ok);
      box.querySelector('[data-live-text]').textContent = text;
    }

    function listen(user) {
      if (stop) { stop(); stop = null; }
      seen = tracker(); sales = {};
      var q = D.query(D.collection(db, 'bookings'), D.orderBy('created', 'desc'), D.limit(LIMIT));
      stop = D.onSnapshot(q, { includeMetadataChanges: true }, function (snap) {
        var ids = [], list = [];
        raws = {};
        Object.keys(sales).forEach(function (k) { if (sales[k].state === 'failed') delete sales[k]; });
        snap.forEach(function (doc) {
          /* ჯერ სერვერზე დაუდასტურებელი ჩვენივე ცვლილება სიას არ ურევს. */
          ids.push(doc.id);
          raws[doc.id] = doc.data({ serverTimestamps: 'estimate' });
          list.push(view(doc.id, raws[doc.id], Date.now()));
        });
        views = list;
        var fromCache = !!(snap.metadata && snap.metadata.fromCache);
        live(!fromCache, fromCache ? 'კავშირი არ არის — ნაჩვენებია ბოლოს ნანახი სია'
          : 'ცოცხალია · ბოლო განახლება ' + createdText(new Date().toISOString(), Date.now()).replace('დღეს ', ''));
        var arrived = seen.arrivals(ids).filter(function (id) {
          return list.some(function (v) { return v.id === id && v.isNew; });
        });
        if (arrived.length) {
          beep();
          if (document.hidden) { unseen += arrived.length; setTitle(); }
          arrived.forEach(function (id) { notify(list.filter(function (v) { return v.id === id; })[0]); });
        }
        draw(arrived);
      }, function (err) {
        stop = null;
        if (/permission-denied/.test(String(err && err.code))) { C.deniedScreen(root, ctx, OPTS, user); return; }
        live(false, C.errorText(err));
        var box = root.querySelector('#admin-list');
        if (box) box.innerHTML = '<div class="admin-note error" role="alert">' + esc(C.errorText(err)) +
          '</div><button class="btn" data-retry type="button">თავიდან ცდა</button>';
        var retry = root.querySelector('[data-retry]');
        if (retry) retry.onclick = function () { listen(user); };
      });
    }

    function line(label, value, html) {
      if (!value) return '';
      return '<div class="bk-row"><span>' + esc(label) + '</span><b>' + (html || esc(value)) + '</b></div>';
    }

    function lowHtml(v) { return [v.lowPrice, v.feeWarning].map(function (w) { return w ? '<p class="bk-nocode">' + esc(w) + '</p>' : ''; }).join(''); }
    function card(v, highlight) {
      var contact = '';
      if (v.tel) contact += '<a class="btn sm" href="' + esc(v.tel) + '">📞 დარეკვა</a>';
      if (v.wa) contact += '<a class="btn sm wa" data-wa href="' + esc(v.wa) + '" target="_blank" rel="noopener">WhatsApp</a>';
      if (v.email) contact += '<a class="btn sm ghost" href="mailto:' + esc(v.email) + '">ელფოსტა</a>';
      var actions = '';
      if (v.status !== 'confirmed') actions += '<button class="btn sm ok" type="button" data-set="confirmed">დადასტურება</button>';
      if (v.status !== 'cancelled') actions += '<button class="btn sm ghost" type="button" data-set="cancelled">უარყოფა</button>';
      if (v.status === 'confirmed') actions += '<button class="btn sm ghost" type="button" data-set="completed">დასრულდა</button>';
      if (v.status !== 'pending') actions += '<button class="btn sm ghost" type="button" data-set="pending">ახალში დაბრუნება</button>';
      actions += '<button class="btn sm ghost danger" type="button" data-del>წაშლა</button>';
      return '<article class="bk status-' + esc(v.status) + (highlight ? ' arrived' : '') + '" data-id="' + esc(v.id) + '">' +
        '<header><span class="badge">' + esc(v.statusLabel) + '</span>' +
        '<time>' + esc(v.createdText) + '</time></header>' +
        '<h2>' + esc(v.name || 'უსახელო') + '</h2>' +
        phoneHtml(v) +
        '<div class="bk-contact">' + contact + '</div>' +
        line('მანქანა', v.car) +
        line('თარიღები', v.dates) +
        line('ფასი', v.price + (v.priceSource ? ' · ' + v.priceSource : '')) +
        '<div data-low>' + lowHtml(v) + '</div>' +
        '<div class="bk-agent" data-sale></div>' +
        line('აღება', v.pickup) + (v.oneWay ? line('სხვა ქალაქში დატოვება', v.oneWay) : line('დაბრუნება', v.dropoff)) +
        (v.placeNote ? '<p class="bk-dim">' + esc(v.placeNote) + '</p>' : '') + line('რეისი', v.flight) +
        (v.withDriver ? line('მძღოლი', 'მძღოლით სჭირდება') : '') +
        line('შენიშვნა', v.notes) +
        line('ენა', v.langLabel) +
        line('ნომერი (აპიდან)', v.plate) +
        (v.pageUrl ? line('გვერდი', v.pageUrl, '<a href="' + esc(v.pageUrl) + '" target="_blank" rel="noopener">' + esc(v.pageUrl.replace(/^https?:\/\/[^/]+/, '').slice(0, 60) || '/') + '</a>') : '') +
        '<div class="bk-actions">' + actions + '</div>' +
        '<p class="bk-err" data-err role="alert"></p></article>';
    }

    function draw(arrived) {
      var box = root.querySelector('#admin-list');
      if (!box) return;
      var c = counts(views);
      var nf = root.querySelector('[data-n-fresh]'), na = root.querySelector('[data-n-all]');
      if (nf) nf.textContent = String(c.fresh);
      if (na) na.textContent = String(c.all);
      var list = sorted(views, filter);
      if (!list.length) {
        box.innerHTML = '<p class="admin-empty">' + (filter === 'fresh' && c.all
          ? 'ახალი მოთხოვნა არ არის. ყველას სანახავად დააჭირეთ „ყველა"-ს.' : 'მოთხოვნა ჯერ არ არის.') + '</p>';
        return;
      }
      box.innerHTML = list.map(function (v) { return card(v, (arrived || []).indexOf(v.id) >= 0); }).join('') +
        (c.all >= LIMIT ? '<p class="admin-empty">ნაჩვენებია ბოლო ' + LIMIT + ' მოთხოვნა.</p>' : '');
      /* ჯერ ყველა ღილაკი, მერე აგენტის ხაზები: იქაური შეცდომა ბარათს არ უნდა კლავდეს. */
      box.querySelectorAll('.bk').forEach(bind);
      box.querySelectorAll('.bk').forEach(agentLine);
    }

    /* აგენტის ხაზი: მხოლოდ ეკრანზე გამოტანილ ბარათზე, თითო ჯავშანზე ერთი წაკითხვა.
       გასაღებში `created`-იც არის: იმავე ნომრით თავიდან შექმნილი ჯავშანი ახლიდან მოწმდება. */
    function agentLine(cardEl) {
      var slot = null, key = '';
      function failed() {
        if (!slot) return;
        slot.innerHTML = '<p class="bk-nocode">ვერ შემოწმდა, ეს მოთხოვნა აგენტისგანაა თუ არა.</p><button class="btn sm ghost" type="button" data-sale-again>თავიდან შემოწმება</button>';
        slot.querySelector('[data-sale-again]').onclick = function () { delete sales[key]; agentLine(cardEl); };
      }
      try {
        var id = cardEl.getAttribute('data-id'), d = raws[id];
        slot = cardEl.querySelector('[data-sale]');
        if (!d || !slot) return;
        key = id + '|' + C.iso(d.created);
        var hit = sales[key];
        if (!hit) {
          hit = sales[key] = { state: 'loading' };
          Promise.resolve().then(function () { return C.withTimeout(D.getDocFromServer(D.doc(db, 'agentSales', id)), SAVE_TIMEOUT_MS); }).then(function (s) {
            hit.sale = s.exists() ? s.data() : null; hit.state = 'ok';
          }).catch(function () { hit.state = 'failed'; }).then(function () {
            root.querySelectorAll('.bk').forEach(function (x) { if (x.getAttribute('data-id') === id) agentLine(x); });
          });
        }
        if (hit.state === 'failed') failed();
        else slot.innerHTML = hit.state === 'ok' ? saleHtml(saleView(hit.sale, d)) : '';
        /* აგენტის ჯავშანზე ენა რისეფშენისაა და არა სტუმრის: უკოდო ნომერს 995-ს არ ვაწერთ. */
        if (hit.sale && !hasCode(d.phone)) {
          var wa = cardEl.querySelector('[data-wa]');
          if (wa) { wa.remove(); slot.innerHTML += '<p class="bk-nocode">სტუმრის ნომერს ქვეყნის კოდი აკლია — აგენტს ჰკითხეთ</p>'; }
        }
      } catch (e) { failed(); }
    }

    /* წაშლის კითხვის დამატება, თუ ჯავშანი აგენტისაა (ან ეს ვერ გავიგეთ). */
    function saleLoss(id) {
      var d = raws[id], hit = d && sales[id + '|' + C.iso(d.created)];
      if (hit && hit.state === 'ok') return hit.sale ? '\n\nეს აგენტის ჯავშანია (' + hit.sale.agentName + ' — ' + hit.sale.agentPlace + '): წაშლის მერე მისი საკომისიო აღარ ჩაითვლება.' : '';
      return '\n\nვერ შემოწმდა, აგენტისაა თუ არა: თუ აგენტის ჯავშანია, წაშლის მერე მისი საკომისიო აღარ ჩაითვლება.';
    }

    function busy(cardEl, on) {
      cardEl.querySelectorAll('button').forEach(function (b) { b.disabled = on; });
      cardEl.classList.toggle('busy', on);
    }

    function bind(cardEl) {
      var id = cardEl.getAttribute('data-id'), err = cardEl.querySelector('[data-err]');
      cardEl.querySelectorAll('[data-set]').forEach(function (b) {
        b.onclick = function () {
          err.textContent = '';
          busy(cardEl, true);
          C.withTimeout(D.updateDoc(D.doc(db, 'bookings', id), { status: b.getAttribute('data-set'), updated: D.serverTimestamp() }), SAVE_TIMEOUT_MS)
            .then(null, function (e) { busy(cardEl, false); err.textContent = C.errorText(e); });
          /* წარმატებისას onSnapshot თვითონ გადახატავს ბარათს ახალი სტატუსით. */
        };
      });
      var delBtn = cardEl.querySelector('[data-del]');
      delBtn.onclick = function () {
        var v = views.filter(function (x) { return x.id === id; })[0] || {};
        if (!window.confirm('წავშალო მოთხოვნა: ' + (v.name || '') + ' · ' + (v.car || '') + '?\nწაშლა შეუქცევადია. გამოიყენეთ მხოლოდ სპამზე ან სატესტო ჩანაწერზე.' + saleLoss(id))) return;
        err.textContent = '';
        busy(cardEl, true);
        C.withTimeout(D.deleteDoc(D.doc(db, 'bookings', id)), SAVE_TIMEOUT_MS)
          .then(null, function (e) { busy(cardEl, false); err.textContent = C.errorText(e); });
      };
    }
  }).catch(function (e) {
    root.innerHTML = '<div class="admin-note error" role="alert">გვერდი ვერ ჩაიტვირთა (' + esc(C.errorText ? C.errorText(e) : e) +
      '). შეამოწმეთ ინტერნეტი.</div><button class="btn" type="button" onclick="location.reload()">თავიდან ცდა</button>';
  });
})();
