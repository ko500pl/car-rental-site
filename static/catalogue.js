/* ცოცხალი კატალოგი — მანქანები, რომლებსაც საიტზე დაწერილი გვერდი არ აქვთ.
   ═══════════════════════════════════════════════════════════════════════

   ## რატომ არსებობს

   rentup.ge სტატიკური საიტია: თითო მოდელს თავისი YAML ფაილი აქვს, გვერდი
   `build.py`-ით იწყობა და deploy-ით ქვეყნდება. სანამ ეს ფაილი არ არსებობს,
   მანქანა საიტზე ვერ იყიდება — ტელეფონი ფასს აქვეყნებდა იმ მისამართზე,
   რომელსაც ვერცერთი გვერდი ვერ კითხულობდა, და ტელეფონიდან ეს წარმატებას
   ჰგავდა.

   ანუ ყოველი ახალი მანქანა deploy-ს ითხოვდა. ეს სკრიპტი ამას წყვეტს:
   `fleet/` კოლექციას მთლიანად კითხულობს და იმ მოდელებს, რომლებსაც ამ
   გვერდზე უკვე არ აქვთ ბარათი, თვითონ ხატავს — ფასით, აღწერით და
   დაჯავშნის ღილაკით. პატრონის პანელში დამატებული მანქანა რამდენიმე წუთში
   იყიდება; აპში ჩართული — მხოლოდ მაშინ, თუ ტელეფონის კავშირი ჩართულია
   (იხ. „ვის ვენდობით").

   ## რას ვერ აკეთებს — და ეს გულწრფელად უნდა ეწეროს

   **ფოტო არ აქვს.** ფოტოები ფაილებია, სტატიკური საიტი მათ თავისი
   რეპოზიტორიიდან ასერვირებს, და ღრუბლით ვერ გაივლის. ასეთი ბარათი იმავე
   ადგილსაკავებლით (`.car-plate`) ჩანს, რასაც უფოტო სტატიკური ბარათი ხატავს.

   **საკუთარი გვერდი არ აქვს.** ანუ Google-ში ცალკე არ იძებნება. ეს
   განზრახაა: „Jaguar XF ქირაობა თბილისი"-ს პრაქტიკულად არავინ ეძებს, და
   ცარიელი გვერდი ვერც დარეიტინგდებოდა და მთელ საიტს დასწევდა.

   ## ვის ვენდობით

   ერთ კოლექციაში ორი ხელი წერს, და საიტი მათ სხვადასხვანაირად ენდობა:

   **პატრონის პანელი** — თავის ცალკე შრეში, `web` ველში. ტელეფონი ამ ველს
   არასოდეს წერს, ამიტომ მისი გამოქვეყნება პანელის ცვლილებას ვერ შლის.
   სანამ `phoneLive` გამორთულია, `web` ყოველთვის მოქმედებს: ფასი, ბარათი,
   `retired`-ით დამალვა; ვადა არ აქვს. ჩართულზე — სანამ ტელეფონი იმავე
   მანქანას მერე არ გამოაქვეყნებს (`layered()`). ძველი ფორმა, ზედა დონის
   webAt ≥ updatedAt (`manual()`), ისევ მოქმედებს.

   **ტელეფონის აპი** (ყველა დანარჩენი) — მხოლოდ მაშინ, როცა პატრონმა ეს
   ჩართო: `fleet/_settings` დოკუმენტში `phoneLive` ზუსტად `true`-ა. დოკუმენტი
   ან ველი არ არის, არ იკითხება, ან სხვა რამ წერია — გამორთულია, და ტელეფონის
   დოკუმენტი საერთოდ არაფერს ცვლის: არც ფასს, არც ბარათს, არც დამალვას.
   მიზეზი: აპის პირველი სინქრონიზაცია მთელ თავის ფლოტს აქვეყნებს, და საიტი
   უკითხავად მის ფასებსა და სახელებზე გადადიოდა.

   ## ნდობის ფანჯარა — ჩართული ტელეფონისთვის

   აქ ორი განსხვავებული რიცხვია და ორივე განზრახაა — არც ერთი არ არის
   შეცდომა. ისინი ორ სხვადასხვა რისკს პასუხობენ:

   **ფასი ჯავშნის ფორმაში — 72 საათი** (იგივე, რაც booking.js-ში). ეს
   ფაილი `FH_CFG.cars`-ს წერს, საიდანაც ფორმა კლიენტს ფულს უთვლის და
   ჯავშანში წერს. აქ ადრე 30 დღე იყო, booking.js-ს კი 48 საათი — 30-დღიანი
   ფასი ფორმაში მაინც ხვდებოდა, თუნდაც booking.js-ს ის თავისი წესით
   უარეყო. ძველი ფასი ფულს ისე ასახელებს, რომ პატრონს ეს არ დაუდგენია.

   **ბარათი კატალოგში — 30 დღე.** ჩვენი ფლოტის უმეტესობას საკუთარი გვერდი
   არ აქვს, ანუ ეს კატალოგი *არის* ვიტრინა. პატრონმა სამი დღე აპი რომ არ
   გახსნას (შვებულება, ავადმყოფობა), მთელი ფლოტი რომ გაქრეს, მოთხოვნებიც
   შეწყდება და არავინ არაფერს იტყვის. ბარათი (ფასის გარეშე) პატრონს მაინც
   მოუტანს მოთხოვნას, რომელსაც ის სწორ ფასს უპასუხებს; გამოუჩენელი მანქანა
   არაფერს მოუტანს. თვეზე მეტი დუმილი უკვე ნიშნავს, რომ მანქანა გაიყიდა და
   დოკუმენტი მიტოვებულია.

   ფასი კი ბარათზეც იგივე ფანჯრით იბეჭდება, რაც ფორმაშია. ბარათზე
   დაბეჭდილი რიცხვი კლიენტისთვის შეთავაზებაა, და ის ერთ მანქანაზე ორ
   სხვადასხვა პასუხს არ უნდა იძლეოდეს: თუ ბარათი „250 ₾"-ს წერს, ფორმა კი
   იმავე მანქანაზე არაფერს ამბობს, კლიენტი ამას ვერ ხსნის. ამიტომ:

   შედეგი: 72 საათზე ძველი, მაგრამ 30 დღეში მყოფი მანქანა ბარათად ჩანს და
   ღილაკიც მუშაობს, მაგრამ ბარათზე ფასი (და ზოლები) არ იბეჭდება, ისევე
   როგორც ფორმაში (ჩაშენებული ფასიც არ აქვს) — ფასს პატრონი მოთხოვნაზე
   პასუხისას ასახელებს. ტექსტი „ფასი მოთხოვნით" ჯერ არ არსებობს ექვს ენაზე;
   სანამ არ დაიწერება, ბარათი უბრალოდ უფასოდ ჩანს, ისევე როგორც ფორმა.

   ## როდის იკითხება Firestore

   სიის ყოველი წაკითხვა იმდენ წაკითხვად ითვლება, რამდენი დოკუმენტიცაა, და
   უფასო კვოტა დღეში 50 000-ია. ამიტომ: მხოლოდ მაშინ, როცა ბარათი ეკრანზე ან
   600 px-ზე ახლოსაა (დამგეგმავში — შეთავაზებული მანქანა, `data-fleet-near`), და ერთ ტაბში 5 წუთში არაუმეტეს ერთხელ. ანუ პანელში
   შეტანილი ცვლილება უკვე გახსნილ ტაბში 5 წუთამდე იგვიანებს. */
(function () {
  'use strict';

  /* ორი რიცხვი, ორი კითხვა — იხ. ზემოთ. არ გააერთიანო: ერთი უსაფრთხოებაა,
     მეორე კომერცია. */
  var PRICE_TRUST_MS = 72 * 3600 * 1000;        /* ფასი ჯავშნის ფორმაში */
  var CARD_TRUST_MS = 30 * 24 * 3600 * 1000;    /* ბარათი კატალოგში */

  /* ნდობის წესი ექსპორტია: tests/catalogue.test.js-ისთვის და პანელის
     (admin-fleet.js) საკუთარ ვარიანტთან შესადარებლად. გვერდის შემოწმებებამდე
     დგას, რომ DOM-ის გარეშეც იტვირთებოდეს. */
  window.FH_CATALOGUE_API = { layered: layered, manual: manual, fresh: fresh, hidden: hidden, slugKey: slugKey, pick: pick,
    hiddenSlugs: function () { return gone.slice(); } };

  /* დამალული მანქანების საიტის slug-ები. დამგეგმავი (workspace.js, app-mobile.js)
     Firestore-ს თავად არ კითხულობს: აქედან იგებს, ან `fh:fleet-hidden`-იდან. */
  var gone = [];

  var cat = window.FH_CAT;
  if (!cat || typeof fetch !== 'function') return;

  var cfg = window.FH_CFG || (window.FH_CFG = {});
  var pid = cfg.projectId;
  if (!pid) return;

  /* გვერდზე თითო კატეგორიას თავისი ბადე აქვს, პლუს ერთი შემკრები („*"),
     რომელშიც კატეგორიის გარეშე მოსული მანქანა ხვდება. შემკრები დამალულია და
     მხოლოდ მაშინ ჩნდება, თუ მართლა რამე ჩაჯდა — ცარიელი სათაური იმაზე
     უარესია, ვიდრე მისი არქონა. */
  var grids = {};
  document.querySelectorAll('[data-live-catalogue]').forEach(function (el) {
    grids[el.getAttribute('data-live-catalogue') || ''] = el;
  });
  /* მეორე საქმე: build.py-ს ფასის კვანძები (`data-price-of` / `data-price-key`)
     სტატიკურ ბარათებზე და მანქანის გვერდზე — ქვემოთ, overlay(). ბადის
     გარეშე გვერდზეც (მთავარი, მანქანის გვერდი) სწორედ ესენი გვჭირდება.
     მესამე: დამალული მანქანის მოხსნა იქ, სადაც ის სახელითა და ფასით ჩანს —
     `data-car` ბარათი (მარშრუტი, /car-rental/) და დამგეგმავის `data-fleet-near`. */
  var hasPriceNodes = document.querySelectorAll('[data-price-of]').length > 0;
  var targets = document.querySelectorAll('[data-car], [data-live-catalogue], [data-fleet-near]');
  if (!hasPriceNodes && !targets.length) return;

  /* ── Firestore-ის REST პასუხის გახსნა ──────────────────────────────────
     იგივე ფორმა, რაც booking.js-ს აქვს. განზრახ გამეორებულია და არ არის
     გატანილი: ორივე ფაილი ცალკე იტვირთება და საერთო მოდული ერთი ზედმეტი
     მოთხოვნა იქნებოდა იმ გვერდზე, სადაც ერთი მათგანი საერთოდ არ სჭირდება. */
  function fsValue(v) {
    if (!v || typeof v !== 'object') return v;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('stringValue' in v) return v.stringValue;
    if ('timestampValue' in v) return v.timestampValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('arrayValue' in v) return ((v.arrayValue || {}).values || []).map(fsValue);
    if ('mapValue' in v) return fsFields((v.mapValue || {}).fields);   /* `web` შრე */
    return null;
  }

  function fsFields(fields) {
    var out = {};
    Object.keys(fields || {}).forEach(function (k) { out[k] = fsValue(fields[k]); });
    return out;
  }

  function fsDoc(json) {
    if (!json || !json.fields) return null;
    var out = fsFields(json.fields);
    /* დოკუმენტის სახელის ბოლო ნაწილი slug-ია. */
    var name = String(json.name || '');
    out._slug = name.slice(name.lastIndexOf('/') + 1);
    return out;
  }

  /* ტელეფონი „ჩართულია" მხოლოდ მკაცრ true-ზე: ტექსტი "true" ჩართვა არ არის. */
  function phoneLive(settings) { return !!settings && settings.phoneLive === true; }

  /* პატრონის ხელი `web` შრეშია: { ფასები, სახელი, მახასიათებლები, retired, at, by }.
     აქ ის ჩვეულებრივ დოკუმენტად იქცევა (webAt = updatedAt = web.at), ანუ ქვემოთ
     manual() მას ცნობს და დანარჩენი წესები უცვლელია. ტელეფონის ველი მასში არ
     ერევა: ჩანს ზუსტად ის, რაც პატრონმა შეინახა. phoneLive-ზე უფრო გვიან
     გამოქვეყნებული ტელეფონის დოკუმენტი იმარჯვებს — შრე ინახება, მაგრამ არ
     მოქმედებს. (იგივე ფუნქცია booking.js-სა და admin-fleet.js-ში;
     tests/fleet-trust-contract.test.js ადარებს.) */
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

  /* ხელით ჩაწერილი დოკუმენტი: webAt ≥ updatedAt. ასე გამოიყურება layered()-ის
     შედეგი და პანელის ძველი ჩანაწერი (მაშინ webAt ზედა დონეზე იწერებოდა).
     ტელეფონი webAt-ს არ წერს. ასეთი ფასი YAML-ივით მუდმივია და არ ლპება. */
  function manual(doc) {
    if (!doc || !doc.webAt) return false;
    var w = Date.parse(doc.webAt), u = Date.parse(doc.updatedAt);
    return isFinite(w) && isFinite(u) && w >= u;
  }

  /* ამ დოკუმენტს საერთოდ ვუსმენთ? `settings` — გახსნილი `fleet/_settings`,
     ან null. */
  function trusted(doc, settings) {
    return manual(doc) || phoneLive(settings);
  }

  /* ერთადერთი ადგილი, სადაც ვწყვეტთ, ვიყენებთ თუ არა დოკუმენტს; ფანჯარას
     კითხვა განსაზღვრავს: ბარათს ვხატავთ (CARD_TRUST_MS) თუ ფასს ფორმაში
     ვწერთ (PRICE_TRUST_MS). `retired` საფლავის ქვაა: გაყიდული ან
     საიტიდან მოხსნილი მანქანის დოკუმენტი არ იშლება (წაშლილი და „არასდროს
     ყოფილა" ერთნაირად გამოიყურება), მასზე ძველი ფასი რჩება და updatedAt
     ახალია — სიახლის შემოწმება მას გაატარებდა. ამიტომ ორივე კითხვას ის
     აჩერებს. */
  function fresh(doc, maxAgeMs, settings) {
    if (!doc || !doc.updatedAt) return false;
    if (doc.retired) return false;
    if (!trusted(doc, settings)) return false;
    if (manual(doc)) return true;
    var t = Date.parse(doc.updatedAt);
    return isFinite(t) && (Date.now() - t) < maxAgeMs;
  }

  /* მოხსნილია საიტიდან? `doc` — layered()-ის შედეგი; ასაკი არ აინტერესებს — ის
     განზრახ დაიწერა. */
  function hidden(doc, settings) { return !!doc && !!doc.retired && trusted(doc, settings); }

  /* ერთი მანქანის დოკუმენტები სხვადასხვა დაწერილობით („Toyota_Corolla"): რომელი
     მოქმედებს? ვისაც ნდობის წესი ენდობა, ის სჯობს იმას, ვისაც არა; ორივეს — უფრო
     ახალი; თანაბრებში `site`, საიტის ზუსტი დაწერილობა. `docs` — layered()-ის
     შედეგები, `_slug`-ით. (იგივე ფუნქცია სამივე სკრიპტში.) */
  function pick(docs, settings, site) {
    function rank(d) {
      if (hidden(d, settings)) return 2;
      if (!(Number(d.p1) > 0)) return 0;
      return fresh(d, PRICE_TRUST_MS, settings) ? 2 : fresh(d, CARD_TRUST_MS, settings) ? 1 : 0;
    }
    function time(d) { return Date.parse(manual(d) ? d.webAt : d.updatedAt) || 0; }
    var best = null;
    docs.forEach(function (d) {
      var by = best ? rank(d) - rank(best) || time(d) - time(best) : 1;
      if (by > 0 || (by === 0 && (d._slug === site || (best._slug !== site && d._slug < best._slug)))) best = d;
    });
    return best;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* გახსნილი `fleet/_settings` — apply() ავსებს. null = გამორთული. */
  var settings = null;

  /* ── ერთი ბარათის აწყობა ───────────────────────────────────────────── */

  /* მეტა-ხაზი: „5 ადგილი · ავტომატი · 2.0 ბენზინი · სრული (AWD)".
     მხოლოდ ის, რაც შევსებულია. შეუვსებელი ველი არ ჩნდება — გამოგონილი
     „5 ადგილი" კომერციულ საიტზე იმ ოჯახს ეუბნება ტყუილს, რომელიც ექვსნი
     არიან. */
  function metaLine(d) {
    var parts = [];
    if (d.seats > 0) parts.push(d.seats + ' ' + cat.l.seats);
    if (d.gear && cat.v[d.gear]) parts.push(cat.v[d.gear]);
    /* ძრავი და საწვავი ერთ ერთეულად იკითხება: „2.0 ბენზინი". */
    var engine = '';
    if (d.engine > 0) engine = String(d.engine);
    if (d.fuel && cat.v[d.fuel]) engine = (engine ? engine + ' ' : '') + cat.v[d.fuel];
    if (engine) parts.push(engine);
    if (d.drive && cat.v[d.drive]) parts.push(cat.v[d.drive]);
    return parts.join(' · ');
  }

  /* მეორე ხაზი — ის, რაც არჩევანზე მოქმედებს, მაგრამ პირველ ხაზში აღარ ეტევა. */
  function specLine(d) {
    var parts = [];
    if (d.bags > 0) parts.push(d.bags + ' ' + cat.l.luggage);
    if (d.clear > 0) parts.push(cat.l.clearance + ' ' + d.clear + ' ' + cat.u.mm);
    /* ხარჯი და გარბენი ერთმანეთს გამორიცხავს — ელექტრომობილს ლიტრი არ აქვს,
       ბენზინიანს დატენვა. ტელეფონი მხოლოდ ერთს აგზავნის, მაგრამ ბარათი
       მაინც ცალკე ამოწმებს: ორივეს დაბეჭდვა ერთმანეთის საწინააღმდეგო
       ორ ხაზს ნიშნავს. */
    if (d.range > 0) parts.push(cat.l.range + ' ' + d.range + ' ' + cat.u.km);
    else if (d.l100 > 0) parts.push(d.l100 + ' ' + cat.u.l + ' / 100 ' + cat.u.km);
    return parts.join(' · ');
  }

  /* „130 ₾ · ≈ $50" — იგივე ფორმა, რაც build.py-ს `money()`-ს აქვს. კურსი და
     დამრგვალების საფეხური `FH_CAT`-იდან მოდის, რომ ცოცხალმა ბარათმა ფული
     სხვანაირად არ დაწეროს, ვიდრე გვერდზე მის გვერდით მდგარმა. */
  function money(n) {
    var gel = Math.round(Number(n) || 0);
    var rate = Number(cat.usdRate) || 0;
    var step = Number(cat.usdStep) || 0;
    if (!(rate > 0) || !(step > 0)) return gel + ' ₾';
    var usd = Math.round(gel / rate / step) * step;
    return gel + ' ₾ · ≈ $' + usd;
  }

  /* ფოტოს ადგილი — იგივე ფირფიტა, რასაც build.py-ს car_plate() უფოტო
     სტატიკურ ბარათზე ხატავს. კატეგორიის ბადეში მას მეზობელი ბარათიდან ვიღებთ
     (ნახატი და კატეგორიის სახელი უკვე სწორ ენაზეა); შემკრებში კატეგორია
     უცნობია, ამიტომ ფირფიტა უსახელოა. გატეხილი <img> არ იწერება: ფაილი
     მართლა არ არსებობს. */
  var PLATE = '<div class="car-plate" role="presentation">' +
    '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 17h14M3 17v-4.2L5.4 7A2 2 0 0 1 7.3 5.7h9.4A2 2 0 0 1 18.6 7L21 12.8V17"/>' +
    '<path d="M6.5 17v1.5M17.5 17v1.5M3 12.8h18"/></svg></div>';

  /* RTL გვერდზე „7–29" „29–7"-ად იხატება, „30+" — „+30"-ად: რიცხვებს უხილავი LRI…PDI
     ნიშნები სჭირდება, როგორც build.py-ს isolate_ranges-შია. LTR-ზე ტექსტი უცვლელია. */
  function ranges(s) {
    return document.documentElement.dir !== 'rtl' ? s :
      String(s).replace(/\d+(?:[.,:]\d+)*(?:[-–]\d+(?:[.,:]\d+)*)+%?|\d+\+/g, '\u2066$&\u2069');
  }

  function plateFor(grid) {
    var own = grid.querySelector('.car-plate');
    return own ? own.outerHTML : PLATE;
  }

  function card(d, plate) {
    var name = String(d.name || d._slug);
    var title = d.year > 1900 ? name + ' · ' + d.year : name;
    var meta = metaLine(d);
    var spec = specLine(d);

    /* ფასი იბეჭდება მხოლოდ იმ დოკუმენტზე, რომლის ფასსაც ფორმაც ითვლის
       (PRICE_TRUST_MS) — იხ. ზემოთ. ძველ დოკუმენტზე ბარათი ფასის გარეშეა. */
    var priced = fresh(d, PRICE_TRUST_MS, settings);
    var tiers = '';
    if (priced && d.p7 > 0 && d.p30 > 0 && (d.p7 !== d.p1 || d.p30 !== d.p1)) {
      tiers = '<p class="tiers">' + ranges('7–29: ') + esc(money(d.p7)) +
              ranges(' · 30+: ') + esc(money(d.p30)) + '</p>';
    }

    return '<article class="car car-live" data-analytics-car data-car="' + esc(d._slug) +
      '" data-car-name="' + esc(name) + '"' + (priced ? ' data-price="' + esc(d.p1) + '"' : '') + '>' +
      plate + '<div class="in">' +
      '<div class="trow"><h3>' + esc(title) + '</h3>' +
      (priced ? '<span class="p">' + esc(money(d.p1)) + ' <small>/ ' + esc(cat.u.day) + '</small></span>' : '') +
      '</div>' +
      (meta ? '<p class="sub">' + esc(meta) + '</p>' : '') +
      (spec ? '<p class="meta">' + esc(spec) + '</p>' : '') +
      tiers +
      '<div class="btns"><button class="btn sm" type="button" data-booking-open ' +
      'data-car="' + esc(d._slug) + '" data-car-name="' + esc(name) + '">' +
      esc(cat.book) + '</button></div></div></article>';
  }

  /* ── სტატიკური ბარათის ფასი ცოცხალ დოკუმენტს მიჰყვება ─────────────────
     YAML-ში ჩაწერილ მანქანას ბარათი და გვერდი deploy-ის დღის ფასით აქვს
     დაბეჭდილი. ფორმა კი იმავე მანქანაზე აპის ფასს ითვლის (booking.js,
     72 საათი). ანუ ბარათი „130 ₾"-ს წერდა, ფორმა — „100 ₾"-ს: ერთ გვერდზე
     ორი ფასი, და კლიენტი ამას ვერ ხსნის.

     build.py ყველა ფასის კვანძს `data-price-of="<slug>"`-ით და
     `data-price-key`-ით ნიშნავს: ბარათის ფასი (p1), ვადიანი ხაზი (tiers),
     მანქანის გვერდის ცხრილი (p1/p7/p30/dep). აქ იგივე წესებით იწერება,
     რომლითაც booking.js FH_CFG.cars-ს ავსებს — იგივე ფანჯარა (72 სთ),
     იგივე ჯაჭვი p7→p1, p30→p7, და დეპოზიტი მხოლოდ მაშინ, თუ დოკუმენტს
     დადებითი აქვს (ნულოვანი ჩაშენებულს ტოვებს). სხვა წესი ბარათსა და
     ფორმას ისევ დააშორებდა. */
  function overlay(d) {
    var p1 = Number(d.p1) || 0;
    if (!(p1 > 0)) return false;
    var p7 = Number(d.p7) || p1;
    var p30 = Number(d.p30) || p7;
    var dep = Number(d.dep) || 0;
    var tiers = (p7 !== p1 || p30 !== p1)
      ? ranges('7–29: ') + money(p7) + ranges(' · 30+: ') + money(p30) : '';
    var touched = false;
    document.querySelectorAll('[data-price-of="' + d._slug + '"]').forEach(function (el) {
      var key = el.getAttribute('data-price-key');
      if (key === 'p1') el.innerHTML = esc(money(p1)) + ' <small>/ ' + esc(cat.u.day) + '</small>';
      else if (key === 'tiers') el.textContent = tiers;
      else if (key === 'p7') el.textContent = money(p7);
      else if (key === 'p30') el.textContent = money(p30);
      else if (key === 'dep') { if (dep > 0) el.textContent = money(dep); }
      else return;
      touched = true;
    });
    /* ანალიტიკა ბარათის data-price-ს კითხულობს — ისიც იმავე რიცხვს უნდა ამბობდეს. */
    document.querySelectorAll('[data-car="' + d._slug + '"]').forEach(function (el) {
      el.setAttribute('data-price', p1);
    });
    if (touched) {
      cfg.cars = cfg.cars || {};
      var prev = cfg.cars[d._slug] || {};
      cfg.cars[d._slug] = { p1: p1, p7: p7, p30: p30, dep: dep || Number(prev.dep) || 0 };
    }
    return touched;
  }

  /* ── დამალული მანქანის საკუთარი გვერდი ─────────────────────────────────
     მასზე რეკლამიდან, Google-იდან ან ქალაქის გვერდიდან ისევ მოდიან. დაჯავშნის
     ღილაკი რომ დარჩეს, პატრონი გაყიდულ მანქანაზე მოთხოვნებს მიიღებდა. */
  var GONE = {
    en: 'This car is currently unavailable.',
    ka: 'ეს მანქანა ამჟამად მიუწვდომელია.',
    ru: 'Этот автомобиль сейчас недоступен.',
    he: 'הרכב הזה אינו זמין כרגע.',
    ar: 'هذه السيارة غير متاحة حاليًا.',
    fa: 'این خودرو در حال حاضر در دسترس نیست.'
  };
  function closeCarPage(site) {
    var view = document.querySelector('[data-analytics-car-view]');
    if (!view || view.getAttribute('data-car') !== site) return;
    document.querySelectorAll('[data-booking-open]').forEach(function (el) {
      if (el.getAttribute('data-car') !== site) return;
      if (el.closest('main')) {
        /* .cta ბლოკის ტექსტი „გააგზავნეთ მოთხოვნა აქვე"-ს ამბობს — ღილაკის
           გარეშე ტყუილია, ამიტომ მთლიანად მიდის. */
        (el.closest('.cta') || el).remove();
      } else {
        /* ქვედა ზოლი: მანქანების გვერდის ჩვეულებრივი ბმული ხდება. */
        ['data-booking-open', 'data-car', 'data-car-name'].forEach(function (k) { el.removeAttribute(k); });
      }
    });
    var block = document.querySelector('.cardetail');
    if (!block) return;
    /* ბოლო ბმული ნავიგაციის გზაში მანქანების გვერდია, ამ ენაზე და ამ ენის სიტყვით. */
    var links = document.querySelectorAll('.crumbs a'), link = links[links.length - 1];
    block.insertAdjacentHTML('beforebegin', '<p class="car-gone" role="status"><span>' +
      esc(GONE[document.documentElement.lang] || GONE.en) + '</span>' +
      (link ? ' <a href="' + esc(link.getAttribute('href')) + '">' + esc(link.textContent) + '</a>' : '') + '</p>');
  }

  /* ── გაშვება ───────────────────────────────────────────────────────── */

  /* რომელი მოდელები უკვე ხატია ამ გვერდზე. დუბლიკატი უარესია, ვიდრე
     დაკარგული ბარათი: ერთი და იგივე მანქანა ორჯერ, ორი სხვადასხვა ფასით
     (ჩაშენებული და ცოცხალი), კლიენტს ეუბნება, რომ საიტს არ ენდოს.

     აპი slug-ს ზოგჯერ სხვანაირად წერს („Toyota_Corolla"), ამიტომ შედარება
     slugKey-ით ხდება. მეტი გამოცნობა — შეცდომით აკრეფილი ასო და ა.შ. — აღარ:
     სხვისი ფასის მიწერა მეორე ბარათზე უარესია. */
  function slugKey(s) {
    return String(s).trim().toLowerCase().replace(/[\s_-]+/g, '-');
  }
  var already = Object.create(null);   /* slugKey → საიტის slug */
  /* საიტის ყველა მანქანა ამ გვერდზე არ არის (მთავარზე სამია), ფორმა კი ყველას
     იცნობს — დამალული იქიდანაც უნდა ამოვიდეს. */
  Object.keys(cfg.cars || {}).forEach(function (slug) { already[slugKey(slug)] = slug; });
  document.querySelectorAll('[data-car]').forEach(function (el) {
    if (el.dataset.car) already[slugKey(el.dataset.car)] = el.dataset.car;
  });

  var url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(pid) +
    '/databases/(default)/documents/fleet?pageSize=300';

  /* ── ტაბის ქეში ─────────────────────────────────────────────────────
     ნედლი დოკუმენტები ინახება და არა გადაწყვეტილება: ნდობის ფანჯარა ყოველ
     გახსნაზე თავიდან ითვლება. storage-ის ნებისმიერი შეცდომა (აკრძალული,
     სავსე, გატეხილი ჩანაწერი) უბრალოდ ჩვეულებრივ წაკითხვას ნიშნავს. */
  var CACHE_KEY = 'rentup.fleet.v1';
  var CACHE_MS = 5 * 60 * 1000;

  function cached() {
    try {
      var c = JSON.parse(window.sessionStorage.getItem(CACHE_KEY));
      var age = Date.now() - c.at;
      return age >= 0 && age < CACHE_MS && Array.isArray(c.docs) ? c.docs : null;
    } catch (e) { return null; }
  }

  function remember(docs) {
    try {
      window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), docs: docs }));
    } catch (e) { /* ქეშის გარეშეც ყველაფერი მუშაობს */ }
  }

  function readFleet() {
    var docs = cached();
    if (docs) return Promise.resolve(docs);
    return fetch(url)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        if (!json || !Array.isArray(json.documents)) return null;
        remember(json.documents);
        return json.documents;
      });
  }

  /* მანქანის ბარათი (ან ბადე) ეკრანზე ან მასთან ახლოსაა — მხოლოდ მაშინ
     ვკითხულობთ. მთავარ გვერდზე ბარათები ქვემოთაა და ბევრი მათამდე არ
     ჩადის. დამალული ელემენტი არ კვეთს: შემკრები უბრალოდ არ ითვლება, დამგეგმავის
     ნიშანი კი (`data-fleet-near`) მაშინ ითვლება, როცა მანქანა სახელით პირველად ჩნდება.
     „მანქანები … ₾-დან", რომელიც ადგილის არჩევამდე ჩანს, ნიშნის გარეშეა. */
  function whenNear() {
    if (typeof window.IntersectionObserver !== 'function' || !targets.length) return Promise.resolve();
    return new Promise(function (resolve) {
      var io = new window.IntersectionObserver(function (entries) {
        if (!entries.some(function (e) { return e.isIntersecting; })) return;
        io.disconnect();
        resolve();
      }, { rootMargin: '600px 0px' });
      targets.forEach(function (el) { io.observe(el); });
    });
  }

  whenNear()
    .then(readFleet)
    .then(function (documents) {
      if (!documents) return;

      var docs = documents.map(fsDoc).filter(Boolean);
      docs.forEach(function (d) { if (d._slug === '_settings') settings = d; });

      /* პანელის შრე ყველა წესამდე: ამის მერე `web` აღარავის აინტერესებს. */
      docs = docs.map(function (d) { return layered(d, settings); });

      var rows = [], onSite = {}, same = Object.create(null);
      docs.forEach(function (d) {
        /* „_"-ით დაწყებული დოკუმენტი მანქანა არასოდესაა: `_settings`, ან
           `_probe` — ნებართვის შემოწმება, რომელსაც სინქრონიზაცია წერს. */
        if (!d._slug || d._slug.charAt(0) === '_') return;
        /* ტელეფონის დოკუმენტი, სანამ phoneLive გამორთულია: არც ფასი, არც
           ბარათი, არც დამალვა — თითქოს არ არსებობდეს. */
        if (!trusted(d, settings)) return;
        var key = slugKey(d._slug);
        (same[key] = same[key] || []).push(d);
      });
      Object.keys(same).forEach(function (key) {
        /* ერთი მანქანა — ერთი დოკუმენტი, რამდენი დაწერილობაც არ უნდა ჰქონდეს. */
        var site = already[key], d = pick(same[key], settings, site);
        if (site) { onSite[site] = d; return; }
        if (!fresh(d, CARD_TRUST_MS, settings)) return;
        /* ნულოვანი ფასი ბარათს უსარგებლოს ხდის — და უფრო საშიშია, ვიდრე
           ბარათის არქონა: „0 ₾ / დღე" შეთავაზებაა. */
        if (!(Number(d.p1) > 0)) return;
        rows.push(d);
      });

      /* საიტზე უკვე მდგომი მანქანა: ბარათი არ იხატება, ფასი კი იმავე
         ფანჯრით იცვლება, რომლითაც ფორმაში. */
      Object.keys(onSite).forEach(function (site) {
        var d = onSite[site];
        d._slug = site;
        if (fresh(d, PRICE_TRUST_MS, settings)) overlay(d);
        /* საფლავის ქვა (retired) YAML მანქანაზე — პატრონმა პანელიდან
           „საიტზე" გამორთო ან (ჩართულმა) ტელეფონმა მოხსნა. ბარათი HTML-შია
           ჩაშენებული, ამიტომ აქ უნდა დაიმალოს; ასაკი არ აინტერესებს — ის
           განზრახ დაიწერა. მანქანის საკუთარი გვერდი მისამართით რჩება (SEO),
           სანამ deploy არ წაშლის, მაგრამ დაჯავშნას აღარ გვთავაზობს. */
        else if (hidden(d, settings)) {
          gone.push(site);
          if (cfg.cars) delete cfg.cars[site];
          closeCarPage(site);
          document.querySelectorAll('[data-car="' + site + '"]').forEach(function (el) {
            if (el.classList && !el.classList.contains('car') && !el.classList.contains('stop-card')) return;
            el.hidden = true;
            /* ბოლო `stop-card`-იც დაიმალა: სათაური არაფრის ზემოთ არ უნდა დარჩეს. */
            var box = el.closest('section');
            if (box && el.classList && el.classList.contains('stop-card') &&
                !box.querySelector('.stop-card:not([hidden])') && !box.querySelector('.btn')) box.hidden = true;
          });
        }
      });
      document.dispatchEvent(new CustomEvent('fh:fleet-hidden', { detail: { slugs: gone.slice() } }));

      if (!rows.length || !Object.keys(grids).length) return;

      /* იაფიდან ძვირისკენ — იგივე რიგი, რაც სტატიკურ ბარათებს აქვთ. */
      rows.sort(function (a, b) { return (Number(a.p1) || 0) - (Number(b.p1) || 0); });

      var html = {}, added = 0;
      rows.forEach(function (d) {
        /* კატეგორიის ბადე, თუ არსებობს; თუ არა — შემკრები. კატეგორიის
           გამოცნობა (მაგ. „ადგილები > 6 ნიშნავს მინივენს") განზრახ არ ხდება:
           მანქანა არასწორ განყოფილებაში იმაზე უარესია, ვიდრე „სხვა"-ში. */
        var key = (d.cat && grids[d.cat]) ? d.cat : '*';
        var into = grids[key];
        if (!into) return;
        html[key] = (html[key] || '') + card(d, plateFor(into));
        added += 1;

        /* ჯავშნის დიალოგი `FH_CFG.cars[slug]`-იდან ითვლის ფასს. ბარათი
           30 დღის დოკუმენტზეც იხატება, მაგრამ ფასი ფორმაში მხოლოდ
           PRICE_TRUST_MS-ში მყოფმა დოკუმენტმა უნდა შევიდეს — ანუ
           ისეთმა, როგორსაც booking.js თავადაც მიიღებდა. ძველი დოკუმენტის
           ფასი ფორმას არ ეძლევა: ფორმა მას არ ითვლის და პატრონი ფასს
           მოთხოვნაზე პასუხისას ასახელებს. */
        if (fresh(d, PRICE_TRUST_MS, settings)) {
          cfg.cars = cfg.cars || {};
          cfg.cars[d._slug] = {
            p1: Number(d.p1) || 0,
            p7: Number(d.p7) || Number(d.p1) || 0,
            p30: Number(d.p30) || Number(d.p7) || Number(d.p1) || 0,
            dep: Number(d.dep) || 0
          };
        }
      });

      Object.keys(html).forEach(function (key) {
        grids[key].insertAdjacentHTML('beforeend', html[key]);
        /* შემკრები განყოფილება — და ნებისმიერი სხვა, რომელიც ცარიელი იყო —
           ახლა ჩნდება. `hidden` ატრიბუტით და არა style-ით: გვერდის CSS-ში
           `[hidden]` ყოველთვის იმარჯვებს, და ატრიბუტი ეკრანის წამკითხველსაც
           ესმის. */
        var section = grids[key].closest('[data-live-other]');
        if (!section) return;
        /* HTML-ში ეს განყოფილება პირველია; უგვერდო მანქანები სტატიკურების
           მერე უნდა იდგნენ და ის, რასაც კლიენტი კითხულობს, ქვემოთ არ
           უნდა ჩაცურდეს. */
        var last = null;
        document.querySelectorAll('[data-live-catalogue]').forEach(function (g) {
          if (g !== grids[key]) last = g.closest('section') || last;
        });
        if (last) last.parentNode.insertBefore(section, last.nextSibling);
        section.hidden = false;
      });

      if (added) {
        document.dispatchEvent(new CustomEvent('fh:live-catalogue', {
          detail: { count: added }
        }));
      }
    })
    .catch(function () {
      /* ქსელი არ არის, ან Firestore არ პასუხობს. გვერდი ისე რჩება, როგორც
         აიწყო — სტატიკური ბარათებით. გაფრთხილება არ ეწერება: კლიენტს
         საიტის შიდა პრობლემა არ ეხება. */
    });
})();
