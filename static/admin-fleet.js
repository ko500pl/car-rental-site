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

  var SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';
  var WARN = 'ტელეფონის შემდეგი გამოქვეყნება (12 სთ-ში ერთხელ, გახსნილი აპიდან) ხელით ჩასწორებულ ფასს გადაწერს.';
  var L = cfg.labels || {};

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function note(t, c) { root.innerHTML = '<div class="admin-note ' + (c || '') + '">' + esc(t) + '</div>'; }
  if (!cfg.firebase || !cfg.firebase.apiKey) { note('Firebase-ის კონფიგურაცია აკლია.', 'error'); return; }

  Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')])
    .then(function (m) {
      var app = m[0].initializeApp(cfg.firebase), A = m[1], D = m[2];
      var auth = A.getAuth(app), db = D.getFirestore(app);
      var F = { serverTimestamp: D.serverTimestamp, deleteField: D.deleteField };
      var rows = [];

      function login(err) {
        root.innerHTML =
          '<section class="admin-login"><h1>ავტოპარკი — ფასები და ჩვენება</h1>' +
          '<p>შედით ადმინისტრატორის ანგარიშით (ტელეფონის app@rentup.ge ან Firebase-ში დამატებული).</p>' +
          '<button class="btn" id="fa-google" type="button">Google-ით შესვლა</button>' +
          '<form id="fa-email"><input name="email" type="email" placeholder="ელფოსტა" required autocomplete="username">' +
          '<input name="password" type="password" placeholder="პაროლი" required autocomplete="current-password">' +
          '<button class="btn ghost" type="submit">ელფოსტით შესვლა</button></form>' +
          (err ? '<div class="admin-note error">' + esc(err) + '</div>' : '') + '</section>';
        root.querySelector('#fa-google').onclick = function () {
          var provider = new A.GoogleAuthProvider();
          A.signInWithPopup(auth, provider).catch(function (e) {
            if (/popup/i.test(e && e.code || '')) return A.signInWithRedirect(auth, provider).catch(function (e2) { login(errorText(e2)); });
            login(errorText(e));
          });
        };
        root.querySelector('#fa-email').onsubmit = function (ev) {
          ev.preventDefault();
          var f = ev.target;
          A.signInWithEmailAndPassword(auth, f.email.value, f.password.value).catch(function (e) { login(errorText(e)); });
        };
      }

      A.onAuthStateChanged(auth, function (user) { if (user) shell(user); else login(); });

      function shell(user) {
        root.innerHTML =
          '<header class="admin-head"><div><h1>ავტოპარკი — ფასები და ჩვენება</h1><p>' + esc(user.email || '') + '</p></div>' +
          '<div class="admin-tools"><button class="btn ghost" id="fa-refresh" type="button">განახლება</button>' +
          '<button class="btn ghost" id="fa-out" type="button">გასვლა</button></div></header>' +
          '<div class="admin-warn">⚠ ' + esc(WARN) + '</div>' +
          '<div id="fa-list">იტვირთება…</div>' +
          '<div class="admin-tools"><button class="btn" data-new type="button">+ ახალი მანქანა</button></div><div id="fa-new"></div>';
        root.querySelector('#fa-out').onclick = function () { A.signOut(auth); };
        root.querySelector('#fa-refresh').onclick = load;
        root.querySelector('[data-new]').onclick = newCarForm;
        load();
      }

      function load() {
        var box = root.querySelector('#fa-list');
        D.getDocs(D.collection(db, 'fleet')).then(function (snap) {
          var docs = [];
          snap.forEach(function (d) { docs.push(Object.assign({ _slug: d.id }, normalize(d.data()))); });
          rows = mergeRows(cfg.cars || [], docs, Date.now());
          draw();
        }).catch(function (e) { box.innerHTML = '<div class="admin-note error">' + esc(errorText(e)) + '</div>'; });
      }

      /* SDK-ის Timestamp → ISO სტრიქონი, რომ manual()/sourceLabel იგივე იყოს, რაც საიტზე. */
      function normalize(data) {
        var out = {};
        Object.keys(data || {}).forEach(function (k) {
          var v = data[k];
          if (v && typeof v.toDate === 'function') v = v.toDate().toISOString();
          else if (v && typeof v.seconds === 'number') v = new Date(v.seconds * 1000).toISOString();
          out[k] = v;
        });
        return out;
      }

      function selectHtml(name, table, value, blank) {
        var h = '<select name="' + name + '"><option value="">' + esc(blank || '—') + '</option>';
        Object.keys(table || {}).forEach(function (k) {
          h += '<option value="' + esc(k) + '"' + (k === value ? ' selected' : '') + '>' + esc(table[k]) + '</option>';
        });
        return h + '</select>';
      }
      function numInput(name, value, extra) {
        return '<input name="' + name + '" type="number" min="0" step="any" value="' + (value === null || value === undefined ? '' : esc(value)) + '"' + (extra || '') + '>';
      }

      function rowHtml(r) {
        var srcCls = 'src ' + r.source + (r.stale ? ' stale' : '') + (r.retired ? ' hidden' : '');
        return '<tr data-slug="' + esc(r.slug) + '">' +
          '<td><button class="expand" type="button" data-expand title="მახასიათებლები">▸</button> <b>' + esc(r.name) + '</b><br><small class="slugline">' + esc(r.slug) + '</small></td>' +
          '<td><span class="' + srcCls + '">' + esc(sourceLabel(r)) + '</span></td>' +
          '<td>' + numInput('p1', r.p1 || '') + '</td><td>' + numInput('p7', r.p7 || '') + '</td><td>' + numInput('p30', r.p30 || '') + '</td>' +
          '<td>' + numInput('dep', r.dep) + '</td><td>' + numInput('units', r.units, ' step="1"') + '</td>' +
          '<td>' + selectHtml('cat', cfg.cats, r.cat, 'სხვა').replace('<select', '<select class="cat"') + '</td>' +
          '<td><input name="shown" type="checkbox"' + (r.retired ? '' : ' checked') + '></td>' +
          '<td><button class="btn sm" type="button" data-save>შენახვა</button> ' +
          (r.hasDoc ? '<button class="btn sm ghost danger" type="button" data-remove title="ხელით ჩანაწერის წაშლა — საიტი YAML-ზე/ტელეფონზე ბრუნდება">↩</button>' : '') +
          '<div class="rowerr" data-err></div></td></tr>' +
          '<tr class="specs" data-specs="' + esc(r.slug) + '" hidden><td colspan="10"><div class="specgrid">' +
          '<label>სახელი<input name="name" class="wide" value="' + esc(r.name) + '"></label>' +
          '<label>' + esc(L.year || 'წელი') + numInput('year', r.year, ' step="1"') + '</label>' +
          '<label>' + esc(L.seats || 'ადგილი') + numInput('seats', r.seats, ' step="1"') + '</label>' +
          '<label>' + esc(L.bags || 'ჩემოდანი') + numInput('bags', r.bags, ' step="1"') + '</label>' +
          '<label>' + esc(L.clear || 'კლირენსი (მმ)') + numInput('clear', r.clear, ' step="1"') + '</label>' +
          '<label>' + esc(L.engine || 'ძრავი (ლ)') + numInput('engine', r.engine) + '</label>' +
          '<label>' + esc(L.gear || 'გადაცემათა კოლოფი') + selectHtml('gear', (cfg.specs || {}).gear, r.gear) + '</label>' +
          '<label>' + esc(L.fuel || 'საწვავი') + selectHtml('fuel', (cfg.specs || {}).fuel, r.fuel) + '</label>' +
          '<label>' + esc(L.drive || 'წამყვანი') + selectHtml('drive', (cfg.specs || {}).drive, r.drive) + '</label>' +
          '<label data-l100>' + esc(L.l100 || 'ხარჯი ლ/100 კმ') + numInput('l100', r.l100) + '</label>' +
          '<label data-range' + (r.fuel === 'electric' ? '' : ' hidden') + '>' + esc(L.range || 'გარბენი დატენვაზე (კმ)') + numInput('range', r.range, ' step="1"') + '</label>' +
          '</div></td></tr>';
      }

      function draw() {
        var box = root.querySelector('#fa-list');
        box.innerHTML = '<div class="fleet-wrap"><table class="fleet"><thead><tr>' +
          '<th>მანქანა</th><th>წყარო</th><th>1–6 დღე</th><th>7–29</th><th>30+</th><th>დეპ.</th><th>' + esc(L.units || 'ერთ.') + '</th><th>კატეგორია</th><th>საიტზე</th><th></th>' +
          '</tr></thead><tbody>' + rows.map(rowHtml).join('') + '</tbody></table></div>';
        rows.forEach(bind);
      }

      function rowOf(slug) { return rows.filter(function (r) { return r.slug === slug; })[0]; }
      function trOf(slug) { return root.querySelector('tr[data-slug="' + slug + '"]'); }
      function specsOf(slug) { return root.querySelector('tr[data-specs="' + slug + '"]'); }

      function readForm(slug) {
        var tr = trOf(slug), sp = specsOf(slug), form = {};
        ['p1', 'p7', 'p30', 'dep', 'units', 'cat'].forEach(function (k) { form[k] = tr.querySelector('[name="' + k + '"]').value; });
        form.shown = tr.querySelector('[name="shown"]').checked;
        ['name'].concat(SPEC_KEYS).forEach(function (k) { var el = sp.querySelector('[name="' + k + '"]'); form[k] = el ? el.value : ''; });
        return form;
      }

      function bind(r) {
        var tr = trOf(r.slug), sp = specsOf(r.slug);
        if (!tr) return;
        tr.querySelector('[data-expand]').onclick = function () { sp.hidden = !sp.hidden; this.textContent = sp.hidden ? '▸' : '▾'; };
        sp.querySelector('[name="fuel"]').onchange = function () { sp.querySelector('[data-range]').hidden = this.value !== 'electric'; };
        tr.querySelector('[data-save]').onclick = function () { save(r.slug, this); };
        var rm = tr.querySelector('[data-remove]');
        if (rm) rm.onclick = function () { remove(r.slug, this); };
      }

      function save(slug, button) {
        var row = rowOf(slug), err = trOf(slug).querySelector('[data-err]');
        var p = buildPayload(readForm(slug), row, F);
        err.textContent = p.error || '';
        if (p.error) return;
        button.disabled = true;
        D.setDoc(D.doc(db, 'fleet', slug), p.fields, { merge: true }).then(function () {
          button.disabled = false; button.textContent = '✓';
          setTimeout(function () { button.textContent = 'შენახვა'; }, 2000);
          var src = trOf(slug).querySelector('.src');
          src.className = 'src manual' + (p.fields.retired ? ' hidden' : '');
          src.textContent = 'ხელით · ახლა' + (p.fields.retired ? ' · დამალული' : '');
          row.hasDoc = true; row.source = 'manual'; row.retired = p.fields.retired;
          row.p1 = p.fields.p1; row.p7 = p.fields.p7; row.p30 = p.fields.p30; row.dep = p.fields.dep; row.units = p.fields.units;
          if (!trOf(slug).querySelector('[data-remove]')) { load(); }
        }).catch(function (e) { button.disabled = false; err.textContent = errorText(e); });
      }

      function remove(slug, button) {
        if (!window.confirm('ხელით ჩანაწერი წაიშლება. საიტი YAML-ზე, ტელეფონი — შემდეგ გამოქვეყნებაზე. გაგრძელება?')) return;
        button.disabled = true;
        D.deleteDoc(D.doc(db, 'fleet', slug)).then(load)
          .catch(function (e) { button.disabled = false; trOf(slug).querySelector('[data-err]').textContent = errorText(e); });
      }

      function newCarForm() {
        var box = root.querySelector('#fa-new');
        box.innerHTML = '<form class="newcar"><label>სახელი (ლათინურად, მაგ. Kia EV6)<br><input name="newname" required></label>' +
          '<label>მისამართი საიტზე (slug)<br><input name="newslug" required pattern="[a-z0-9]+(-[a-z0-9]+)*"></label>' +
          '<div class="rowerr" data-err></div><div><button class="btn" type="submit" data-create>დამატება</button> ' +
          '<button class="btn ghost" type="button" data-cancel>გაუქმება</button></div></form>';
        var f = box.querySelector('form');
        f.newname.oninput = function () { f.newslug.value = slugify(this.value); };
        f.querySelector('[data-cancel]').onclick = function () { box.innerHTML = ''; };
        f.onsubmit = function (ev) {
          ev.preventDefault();
          var slug = f.newslug.value.trim();
          var e = slugError(slug, new Set(rows.map(function (r) { return r.slug; })));
          f.querySelector('[data-err]').textContent = e;
          if (e) return;
          /* ჯერ მხოლოდ რიგი ჩნდება; Firestore-ში „შენახვა"-ზე იწერება — ფასის გარეშე
             მანქანა საიტზე უფასოდ არ უნდა გამოჩნდეს. */
          rows.push({ slug: slug, name: f.newname.value.trim() || slug, cat: '', p1: 0, p7: 0, p30: 0, dep: 0, units: 1,
                      retired: false, source: 'yaml', at: null, stale: false, hasDoc: false, inYaml: false,
                      year: null, seats: null, bags: null, clear: null, engine: null, gear: null, fuel: null, drive: null, l100: null, range: null });
          box.innerHTML = '';
          draw();
          var tr = trOf(slug);
          tr.querySelector('.src').textContent = 'ახალი — ჯერ არ შენახულა';
          tr.scrollIntoView({ block: 'center' });
          tr.querySelector('[name="p1"]').focus();
        };
      }
    })
    .catch(function (e) { note('Firebase ვერ ჩაიტვირთა: ' + (e && e.message ? e.message : e), 'error'); });
})();
