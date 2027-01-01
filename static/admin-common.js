/* admin-common.js — /admin/-ის გვერდებისა და /agent/-ის საერთო ნაწილი:
   შესვლა, შეცდომების ტექსტი, პატარა დამხმარეები.
   ═══════════════════════════════════════════════════════════════════════

   რატომ ცალკე ფაილი: ორ გვერდს შესვლა სხვადასხვანაირად ჰქონდა დაწერილი და
   ერთი მათგანი (ჯავშნები) ნამდვილ ადმინს არ უშვებდა — მხოლოდ Google-ით შესვლა
   ჰქონდა და custom claim-ს ითხოვდა, ადმინის ანგარიში კი ელფოსტა+პაროლია და
   UID-ების სიითაა ადმინი (firestore.rules → adminUids()). ერთი ადგილი —
   ერთი ქცევა:

   * შესვლა Google-ით ან ელფოსტა+პაროლით;
   * სტუმრის (ანონიმური) სესია ადმინი არ არის. საიტის ჯავშნის ფორმა სტუმარს
     ანონიმურად შეჰყავს; თუ პატრონმა იმავე ბრაუზერში ფორმა დატესტა, პანელი
     „შესულივით" იხსნებოდა და პირველ შენახვაზე ამბობდა, რომ უფლება არ აქვს;
   * უფლებას წესები წყვეტს და არა ეს სკრიპტი: ვცდილობთ წაკითხვას, და
     უარყოფისას ვაჩვენებთ ანგარიშს, მის UID-ს და „გასვლა"-ს;
   * ყველა შეცდომა ქართულად.

   სუფთა ფუნქციები (esc, iso, isGuest, errorText) window.FH_ADMIN-ზეა, რომ
   tests/admin-bookings.test.js-მა ბრაუზერის გარეშე შეამოწმოს. */
(function () {
  'use strict';

  var SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Firestore-ის Timestamp / {seconds} / ISO სტრიქონი → ISO სტრიქონი; სხვა
     ყველაფერი → ''. გატეხილი ველი გვერდს არ უნდა აგდებდეს. */
  function iso(v) {
    try {
      if (!v) return '';
      if (typeof v === 'string') { var t = Date.parse(v); return isFinite(t) ? new Date(t).toISOString() : ''; }
      if (typeof v.toDate === 'function') return v.toDate().toISOString();
      if (typeof v.seconds === 'number') return new Date(v.seconds * 1000).toISOString();
    } catch (e) { /* ქვემოთ */ }
    return '';
  }

  function isGuest(user) { return !user || !!user.isAnonymous; }

  var ERRORS = [
    [/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/, 'ელფოსტა ან პაროლი არასწორია.'],
    [/too-many-requests/, 'ძალიან ბევრი მცდელობა — სცადეთ რამდენიმე წუთში.'],
    [/network-request-failed|unavailable|failed-precondition.*offline|client is offline/, 'ქსელი არ არის — შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.'],
    [/popup-closed-by-user|cancelled-popup-request|user-cancelled/, 'შესვლის ფანჯარა დაიხურა — სცადეთ თავიდან.'],
    [/popup-blocked/, 'ბრაუზერმა შესვლის ფანჯარა დაბლოკა — სცადეთ თავიდან.'],
    [/unauthorized-domain|operation-not-allowed/, 'ამ გზით შესვლა Firebase-ში ჩართული არ არის.'],
    [/user-disabled/, 'ეს ანგარიში გათიშულია.'],
    [/permission-denied/, 'ამ ანგარიშს ადმინისტრატორის უფლება არ აქვს.'],
    [/timeout|deadline-exceeded/, 'პასუხი არ მოვიდა — შეამოწმეთ ინტერნეტი; ცვლილება შეიძლება არ შენახულიყო.'],
    [/not-found/, 'ჩანაწერი აღარ არსებობს — განაახლეთ გვერდი.']
  ];
  function errorText(err) {
    var code = String((err && err.code) || '');
    var msg = String((err && err.message) || '');
    for (var i = 0; i < ERRORS.length; i++) {
      if (ERRORS[i][0].test(code) || (!code && ERRORS[i][0].test(msg.toLowerCase()))) return ERRORS[i][1];
    }
    return msg || String(err || 'უცნობი შეცდომა');
  }

  /* დაპირება, რომელიც `ms`-ში {code:'timeout'}-ით ვარდება: Firestore-ის SDK
     ოფლაინში ჩაწერას რიგში სვამს და არც სრულდება, არც ვარდება — ღილაკი
     სამუდამოდ „ინახება…"-ზე რჩებოდა. */
  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { var e = new Error('timeout'); e.code = 'timeout'; reject(e); }, ms);
      p.then(function (v) { clearTimeout(timer); resolve(v); }, function (e) { clearTimeout(timer); reject(e); });
    });
  }

  /* ── მხოლოდ ბრაუზერში ───────────────────────────────────────────────── */

  /* Firebase შესვლას app-ის სახელით ინახავს, მთელ დომენზე ერთად. /agent/-ს ამიტომ საკუთარი
     სახელი აქვს: საერთოზე აგენტის შესვლა პატრონის ღია პანელს აგენტის ანგარიშზე გადართავდა,
     მისი გასვლა კი — გათიშავდა. პანელები ნაგულისხმევ app-ზე რჩება (შენახული შესვლები). */
  function connect(m, firebaseCfg, name) {
    var app = name ? m[0].initializeApp(firebaseCfg, name) : m[0].initializeApp(firebaseCfg);
    return { App: m[0], A: m[1], D: m[2], auth: m[1].getAuth(app), db: m[2].getFirestore(app) };
  }
  function boot(firebaseCfg, name) {
    return Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')])
      .then(function (m) { return connect(m, firebaseCfg, name); });
  }

  function loginScreen(root, ctx, opts, err, keepEmail) {
    var A = ctx.A, auth = ctx.auth;
    root.innerHTML =
      '<section class="admin-login"><h1>' + esc(opts.title) + '</h1>' +
      '<p>' + esc(opts.lead || 'შედით ადმინისტრატორის ანგარიშით.') + '</p>' +
      '<button class="btn" data-google type="button">Google-ით შესვლა</button>' +
      '<p class="admin-or">ან ელფოსტით</p>' +
      '<form data-email><label>ელფოსტა<input name="email" type="email" required autocomplete="username" inputmode="email" value="' + esc(keepEmail || '') + '"></label>' +
      '<label>პაროლი<input name="password" type="password" required autocomplete="current-password"></label>' +
      '<button class="btn ghost" type="submit">შესვლა</button></form>' +
      (err ? '<div class="admin-note error" role="alert">' + esc(err) + '</div>' : '') +
      '<p class="admin-links"><a href="index.html">← მართვის მთავარი გვერდი</a></p></section>';
    root.querySelector('[data-google]').onclick = function () {
      var provider = new A.GoogleAuthProvider();
      A.signInWithPopup(auth, provider).catch(function (e) {
        /* გადამისამართება მხოლოდ მაშინ, როცა ფანჯარა ბრაუზერმა დაბლოკა;
           მომხმარებლის მიერ დახურული ფანჯარა გვერდიდან არ უნდა გვაგდებდეს. */
        if (/popup-blocked|operation-not-supported/.test(String(e && e.code))) {
          return A.signInWithRedirect(auth, provider).catch(function (e2) { loginScreen(root, ctx, opts, errorText(e2)); });
        }
        loginScreen(root, ctx, opts, errorText(e));
      });
    };
    root.querySelector('[data-email]').onsubmit = function (ev) {
      ev.preventDefault();
      var f = ev.target, email = f.email.value;
      var button = f.querySelector('[type="submit"]');
      button.disabled = true; button.textContent = 'შედის…';
      A.signInWithEmailAndPassword(auth, email, f.password.value)
        .catch(function (e) { loginScreen(root, ctx, opts, errorText(e), email); });
    };
  }

  /* უფლების უქონლობა: ვინ არის შესული, მისი UID (ადმინად დასამატებლად) და გასვლა. */
  function deniedScreen(root, ctx, opts, user) {
    root.innerHTML =
      '<section class="admin-login"><h1>' + esc(opts.title) + '</h1>' +
      '<div class="admin-note error" role="alert">ამ ანგარიშს ადმინისტრატორის უფლება არ აქვს.</div>' +
      '<p>შესული ხართ როგორც <b>' + esc(user.email || 'უსახელო ანგარიში') + '</b>.</p>' +
      '<p>თუ ეს თქვენი ანგარიშია და ადმინი უნდა იყოს, ეს კოდი გადაეცით იმას, ვინც საიტს მართავს:</p>' +
      '<p><code class="admin-uid">' + esc(user.uid || '') + '</code></p>' +
      '<button class="btn" data-out type="button">გასვლა და სხვა ანგარიშით შესვლა</button></section>';
    root.querySelector('[data-out]').onclick = function () { ctx.A.signOut(ctx.auth); };
  }

  /* onAdmin: შესვლის ეკრანი სტუმარს და გასულს; შესულზე `cb(user)`. */
  function onAdmin(root, ctx, opts, cb) {
    ctx.A.onAuthStateChanged(ctx.auth, function (user) {
      if (isGuest(user)) loginScreen(root, ctx, opts);
      else cb(user);
    });
  }

  window.FH_ADMIN = {
    esc: esc, iso: iso, isGuest: isGuest, errorText: errorText, withTimeout: withTimeout,
    boot: boot, connect: connect, loginScreen: loginScreen, deniedScreen: deniedScreen, onAdmin: onAdmin
  };
})();
