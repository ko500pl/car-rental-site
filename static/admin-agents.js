/* /admin/agents.html — აგენტები (სასტუმროს რისეფშენი) და მათი საკომისიო.
   ═══════════════════════════════════════════════════════════════════════
   აგენტები: პატრონი ამატებს, ასწორებს, რთავს და თიშავს. პროფილი — agents/{uid}.
   საკომისიო: თვის გაყიდვები (agentSales) + მათი ჯავშნები; რომელი ითვლება, ერთი
   ფუნქცია წყვეტს — FH_AGENT_MATH.saleCounts, იგივე, რაც აგენტის გვერდზე.

   * შესვლის ანგარიში მეორე Firebase app-ით იქმნება ('agent-maker'): მთავარი auth
     ახალ მომხმარებელზე გადავიდოდა და პატრონი თავისი ანგარიშიდან გავიდოდა.
   * პაროლს პატრონი კრეფს. ის მხოლოდ SDK-ს გადაეცემა: არც მდგომარეობაში ინახება,
     არც HTML-ში, არც ჟურნალში.
   * წესები გაყიდვის სახელს, ადგილსა და პროცენტებს პროფილს სიტყვასიტყვით ადარებს.
     ამიტომ ტექსტი შენახვისას ერთხელ იჭრება, პროცენტი რიცხვია, `active` — boolean.
   * ჩაწერა ყოველთვის ტრანზაქციაა: ოფლაინ რიგში არ დგება (როგორც admin-fleet.js).

   სუფთა ფუნქციები და createApp — window.FH_AGENTS_ADMIN_API (tests/admin-agents.test.js). */
(function () {
  'use strict';
  var C = window.FH_ADMIN, M = window.FH_AGENT_MATH, R = window.FH_RATES, CFG = window.FH_AGENTS_ADMIN || {};
  var esc = C.esc, TITLE = 'აგენტები და საკომისიო';
  var OPTS = { title: TITLE, lead: 'შედით ადმინისტრატორის ანგარიშით, რომ აგენტები და საკომისიო ნახოთ.' };
  var WAIT_MS = 15000, SIGNUP_MS = 75000 /* SDK თვითონ 30–60 წამში ნებდება */, MIN_PASSWORD = 8, ID_CHUNK = 30 /* Firestore-ის `in`-ის ჭერი */;
  var MONTHS = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];
  var STATUS = { pending: 'ახალი', confirmed: 'დადასტურებული', completed: 'დასრულებული', cancelled: 'გაუქმებული' };

  var NO_RATES = 'დღევანდელ ფასებთან შედარება ვერ მოხერხდა — სტანდარტული თანხა თვითონ გადაამოწმეთ.';

  /* ── სუფთა ფუნქციები ───────────────────────────────────────────────── */

  function text(v) { return String(v == null ? '' : v).trim(); }
  function isPct(v) { return typeof v === 'number' && v >= 0 && v <= 100; }
  function percent(v) {
    var s = text(v).replace(',', '.');
    return /^\d{1,3}(\.\d{1,4})?$/.test(s) && isPct(Number(s)) ? Number(s) : null;
  }
  function money(v) {
    var p = String(M.round2(v)).split('.');
    return p[0].replace(/\B(?=(\d{3})+$)/g, ' ') + (p[1] ? '.' + (p[1] + '0').slice(0, 2) : '') + ' ₾';
  }
  function dmy(v) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : String(v || ''); }
  /* სერვერის დრო → თბილისის თარიღი (UTC+4). */
  function dayOf(v) { var s = C.iso(v); return s ? new Date(Date.parse(s) + 4 * 3600000).toISOString().slice(0, 10) : ''; }

  /* ფორმა → { errors: {ველი: ტექსტი}, data }. mode: 'add' | 'attach' | 'edit'.
     პროცენტს ნაგულისხმევი მნიშვნელობა არ აქვს: ცარიელი შეცდომაა. */
  function validateAgent(f, mode) {
    var e = {}, d = { name: text(f.name), place: text(f.place), phone: text(f.phone) };
    if (d.name.length < 2 || d.name.length > 120) e.name = 'ჩაწერეთ სახელი და გვარი (2–120 სიმბოლო).';
    if (!d.place || d.place.length > 160) e.place = 'ჩაწერეთ, სად მუშაობს (160 სიმბოლომდე).';
    if (d.phone.length > 32) e.phone = 'ნომერი ძალიან გრძელია.';
    if (mode !== 'edit') {
      d.email = text(f.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) || d.email.length > 160) e.email = 'შეამოწმეთ ელფოსტა.';
    }
    d.basePct = percent(f.base); d.markupPct = percent(f.markup); d.note = text(f.note);
    if (d.basePct === null) e.base = 'ჩაწერეთ რიცხვი 0-დან 100-მდე.';
    if (d.markupPct === null) e.markup = 'ჩაწერეთ რიცხვი 0-დან 100-მდე.';
    if (d.note.length > 500) e.note = 'შენიშვნა 500 სიმბოლოზე გრძელია.';
    if (mode === 'add') {
      var p = String(f.password || '');
      if (p.length < MIN_PASSWORD) e.password = 'პაროლი მინიმუმ ' + MIN_PASSWORD + ' სიმბოლო უნდა იყოს.';
      else if (p !== String(f.again || '')) e.again = 'პაროლები ერთმანეთს არ ემთხვევა.';
    }
    if (mode === 'attach' && !/^[A-Za-z0-9_-]{10,128}$/.test(text(f.uid))) e.uid = 'ჩასვით UID ზუსტად ისე, როგორც აგენტის ეკრანზე წერია.';
    return { errors: e, data: d };
  }
  /* რითიც აგენტის გვერდი მუშაობს (იგივე პირობა, რაც agent.js-ში). */
  function complete(a) { return !!text(a.name) && !!text(a.place) && isPct(a.basePct) && isPct(a.markupPct); }

  function nextMonth(m, by) {
    var n = Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 + by;
    return String(Math.floor(n / 12)).padStart(4, '0') + '-' + String(n % 12 + 1).padStart(2, '0');
  }
  function monthRange(m) { return [m + '-01', nextMonth(m, 1) + '-01']; }
  function monthName(m) { return MONTHS[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4); }

  function whyText(reason, sale, b) {
    if (reason === 'missing') return 'ჯავშანი წაშლილია — საკომისიო არ ითვლება.';
    if (reason === 'recreated' || reason === 'amount') {
      return 'ჯავშანი გაყიდვის ჩაწერის მერე შეიცვალა — შეამოწმეთ. საკომისიო არ ითვლება.' +
        (b.rentalGel !== sale.soldGel ? ' ჯავშანში ' + money(Number(b.rentalGel)) + ' წერია, გაყიდვაში — ' + money(sale.soldGel) + '.' : '');
    }
    if (reason === 'status') return b.status === 'pending' ? 'ჯავშანი ჯერ არ დაგიდასტურებიათ — საკომისიო დადასტურების მერე ჩაითვლება.'
      : b.status === 'cancelled' ? 'ჯავშანი გაუქმებულია — საკომისიო არ ითვლება.' : 'ჯავშნის სტატუსი უცნობია — საკომისიო არ ითვლება.';
    return '';
  }
  /* გაყიდვები (`id`-იანი) + ჯავშნები id-ით → ანგარიშის რიგები. თვე — გაქირავების დაწყებით,
     ზუსტად იმ ფარგლით, რომლითაც Firestore-ს ვეკითხებით: არცერთი რიგი ჩუმად არ იკარგება.
     სახელი და ადგილი პროფილიდანაა; წაშლილი პროფილისას — გაყიდვის ასლიდან. */
  function monthRows(sales, bookings, month, agents, prices) {
    var range = monthRange(month);
    return sales.filter(function (s) { return s.start >= range[0] && s.start < range[1]; }).map(function (s) {
      var b = (bookings || {})[s.id] || null, v = M.saleCounts(s, b), a = (agents || {})[s.uid];
      /* შედარება მხოლოდ იქ, სადაც ფული შეიძლება გაიცეს. */
      var look = prices && (v.counts || (v.reason === 'status' && b.status === 'pending')), checked = !look ? { warnings: [], hint: '' } : R ? R.check(s, prices) : { warnings: [], hint: NO_RATES };
      var full = M.commission(s.stdGel, s.soldGel, s.basePct, s.markupPct);
      return {
        id: s.id, uid: s.uid, name: String((a || {}).name || s.agentName || ''), place: String((a || {}).place || s.agentPlace || ''), gone: !a,
        start: s.start, end: s.end, days: s.days, car: String(s.carName || s.carSlug || ''), guest: b ? String(b.name || '') : '',
        std: s.stdGel, sold: s.soldGel, basePct: s.basePct, markupPct: s.markupPct,
        counts: v.counts, reason: v.reason, why: whyText(v.reason, s, b), commission: v.counts ? full : 0, full: full, warnings: checked.warnings, hint: checked.hint,
        status: b ? String(b.status || '') : '', statusLabel: b ? STATUS[b.status] || 'უცნობი' : 'წაშლილი',
        paid: !!s.paidAt, paidOn: dayOf(s.paidAt), paidNote: String(s.paidNote || '')
      };
    }).sort(function (x, y) { return x.start < y.start ? -1 : x.start > y.start ? 1 : x.id < y.id ? -1 : 1; });
  }
  /* გადაუხდელი საკომისიო არჩეული თვის გარდა: 31-ში დაწყებული და 2-ში დადასტურებული ჯავშანი
     წინა თვეშია, რომელიც პატრონს შეიძლება უკვე გასწორებული ჰქონდეს. */
  function unpaidElsewhere(sales, bookings, month) {
    var out = { count: 0, sum: 0, months: [] };
    sales.forEach(function (s) {
      var y = s.start.slice(0, 4), m = s.start.slice(5, 7), due;
      m = m === '00' ? nextMonth(y + '-01', -1) : y + '-' + (m > '12' ? '12' : m);      /* როგორც monthRange-ის ფარგალში */
      if (m === month || s.paidAt || !M.saleCounts(s, bookings[s.id] || null).counts) return;
      due = M.commission(s.stdGel, s.soldGel, s.basePct, s.markupPct);
      if (!due) return;
      out.count += 1; out.sum += due;
      if (out.months.indexOf(m) < 0) out.months.push(m);
    });
    out.sum = M.round2(out.sum); out.months.sort();
    return out;
  }
  /* თანხები მხოლოდ იმ რიგებისა, რომლებიც ითვლება. paidVoid — გადახდილად მონიშნული,
     მაგრამ აღარ ითვლება: ფული გასულია და პატრონმა უნდა დაინახოს. */
  function totals(rows) {
    var t = { sales: rows.length, count: 0, std: 0, sold: 0, commission: 0, paid: 0, unpaid: 0, paidVoid: 0 };
    rows.forEach(function (r) {
      if (!r.counts) { if (r.paid) t.paidVoid += r.full; return; }
      t.count += 1; t.std += r.std; t.sold += r.sold; t.commission += r.commission;
      t[r.paid ? 'paid' : 'unpaid'] += r.commission;
    });
    ['std', 'sold', 'commission', 'paid', 'unpaid', 'paidVoid'].forEach(function (k) { t[k] = M.round2(t[k]); });
    return t;
  }
  function groups(rows) {
    var by = Object.create(null), out = [];
    rows.forEach(function (r) { if (!by[r.uid]) out.push(by[r.uid] = { uid: r.uid, name: r.name, place: r.place, gone: r.gone, rows: [] }); by[r.uid].rows.push(r); });
    return out.sort(function (a, b) { return a.name.localeCompare(b.name) || (a.uid < b.uid ? -1 : 1); });
  }

  /* Excel-ის ორი ფურცელი: გაყიდვები და ჯამი აგენტებით. რიცხვი რიცხვად, თარიღი ტექსტად.
     რაც არ ითვლება, საკომისიოდ 0 უწერია — სვეტის ჯამი ანგარიშისას უდრის. */
  function workbook(rows) {
    var COLS = [['აგენტი', 'name', 22], ['ადგილი', 'place', 28], ['დაწყება', 'start', 12], ['დაბრუნება', 'end', 12], ['დღეები', 'days', 8], ['მანქანა', 'car', 22], ['სტუმარი', 'guest', 22],
      ['სტანდარტული თანხა ₾', 'std', 20], ['სტუმარს აღებული ₾', 'sold', 20], ['% სტანდარტულზე', 'basePct', 16], ['% ზედმეტზე', 'markupPct', 13], ['ითვლება', 'yes', 10], ['საკომისიო ₾', 'commission', 14],
      ['ჯავშნის სტატუსი', 'statusLabel', 18], ['რატომ არ ითვლება', 'why', 40], ['გასაფრთხილებელი', 'alert', 40], ['გადახდილია', 'paidYes', 12], ['გადახდის თარიღი', 'paidOn', 16], ['გადახდის შენიშვნა', 'paidNote', 24], ['ჯავშნის ID', 'id', 24]];
    var SUM = [['აგენტი', 22], ['ადგილი', 28], ['გაყიდვები სულ', 15], ['აქედან ითვლება', 15], ['სტანდარტული თანხა ₾', 20], ['სტუმარს აღებული ₾', 20], ['საკომისიო ₾', 14], ['გადახდილი ₾', 14], ['გადასახდელი ₾', 15], ['გადახდილად მონიშნული, მაგრამ აღარ ითვლება ₾', 44]];
    function sum(name, place, list) { var t = totals(list); return [name, place, t.sales, t.count, t.std, t.sold, t.commission, t.paid, t.unpaid, t.paidVoid]; }
    var byAgent = groups(rows), list = [];
    byAgent.forEach(function (g) {
      g.rows.forEach(function (r) {
        var x = Object.assign({}, r, { yes: r.counts ? 'კი' : 'არა', paidYes: r.paid ? 'კი' : 'არა', alert: r.warnings.concat(r.hint || []).join(' ') });
        list.push(COLS.map(function (c) { return x[c[1]]; }));
      });
    });
    return [
      { name: 'გაყიდვები', widths: COLS.map(function (c) { return c[2]; }), rows: [COLS.map(function (c) { return c[0]; })].concat(list) },
      { name: 'ჯამი', widths: SUM.map(function (c) { return c[1]; }), rows: [SUM.map(function (c) { return c[0]; })].concat(byAgent.map(function (g) { return sum(g.name, g.place, g.rows); }), [sum('სულ', '', rows)]) }
    ];
  }

  function signUpError(err) {
    var c = String((err && err.code) || '');
    if (/email-already-in-use/.test(c)) return 'ამ ელფოსტას შესვლის ანგარიში უკვე აქვს, ახალი არ შექმნილა. თუ ეს იმავე ადამიანისაა, სთხოვეთ rentup.ge/agent/ გვერდზე შევიდეს: იქ მისი UID წერია. მერე პროფილი ამ UID-ით მიაბით.';
    if (/weak-password|password-does-not-meet/.test(c)) return 'პაროლი სუსტია — მოიფიქრეთ უფრო გრძელი და რთული. ანგარიში არ შექმნილა.';
    if (/invalid-email/.test(c)) return 'ელფოსტა არასწორია — შეამოწმეთ. ანგარიში არ შექმნილა.';
    if (/operation-not-allowed|admin-restricted/.test(c)) return 'Firebase-ში ელფოსტით რეგისტრაცია გამორთულია. ანგარიში არ შექმნილა.';
    if (/too-many-requests/.test(c)) return 'ძალიან ბევრი მცდელობა — სცადეთ რამდენიმე წუთში. ანგარიში არ შექმნილა.';
    if (/network|timeout|unavailable/.test(c)) return 'პასუხი არ მოვიდა — შეამოწმეთ ინტერნეტი და სცადეთ თავიდან. თუ მეორე ცდაზე დაიწერება, რომ ელფოსტას ანგარიში უკვე აქვს, პირველმა ცდამ ის მაინც შექმნა.';
    return 'ანგარიში ვერ შეიქმნა' + (c ? ' (' + c + ')' : '') + '. სცადეთ თავიდან.';
  }

  /* ── გვერდი ────────────────────────────────────────────────────────── */
  function createApp(root, ctx, aside) {
    var A = ctx.A, D = ctx.D, db = ctx.db, App = ctx.App, session = 0, run = 0, asked = false, docs = null, docsFailed = false;
    var S = { lost: null };
    function reset() {
      S.user = null; S.view = 'agents'; S.agents = null; S.agentsError = ''; S.form = null; S.busy = ''; S.msg = null; S.half = null;
      S.month = M.monthOf(new Date().toISOString()); S.rows = null; S.raw = null; S.recent = null; S.recentFailed = false; S.reportError = ''; S.notes = {}; S.saving = {};
    }
    reset();
    function say(t, error) { S.msg = t ? { text: t, error: !!error } : null; }
    function agentsById() { var o = Object.create(null); (S.agents || []).forEach(function (a) { o[a.uid] = a; }); return o; }
    function agentOf(uid) { return (S.agents || []).filter(function (a) { return a.uid === uid; })[0]; }
    function denied(e) { return !!e && e.code === 'permission-denied'; }

    /* S.lost: შესვლის ანგარიში შექმნილია, პროფილი არა, და პატრონი ამასობაში გავიდა (მაგალითად,
       სხვა ფანჯარაში). UID შესვლის ეკრანის ზემოთ რჩება, შემოსვლისას კი საქმე გრძელდება. */
    function enter(user) {
      session += 1; var half = S.lost; reset(); S.user = user; S.half = half; S.lost = null; paintLost(); render();
      comparePrices();
      return loadAgents();
    }
    function leave() { session += 1; var half = S.half || S.lost; reset(); S.lost = half; paintLost(); }
    function dismiss() { S.lost = null; paintLost(); }
    function paintLost() {
      var H = S.lost;
      if (aside) aside.innerHTML = H ? '<section class="aa-card"><div class="admin-note error" role="alert">შესვლის ანგარიში შეიქმნა, მაგრამ აგენტის პროფილი არ ჩაწერილა: ' + esc(H.data.name) + ', ' + esc(H.data.email) + '.</div>' +
        '<p>შედით ადმინისტრატორის ანგარიშით და პროფილის ჩაწერას აქვე გააგრძელებთ. თუ გვერდს დახურავთ, ჩაინიშნეთ ანგარიშის UID:</p><p><code class="admin-uid">' + esc(H.uid) + '</code></p>' +
        '<div class="aa-row"><button type="button" class="btn sm ghost" data-act="dismiss">ჩავინიშნე, დახურვა</button></div></section>' : '';
    }
    /* დაგვიანებული პასუხი ღია ფორმას არ ხატავს თავიდან: პაროლი და კურსორი დაიკარგებოდა. */
    function refresh() { if (!(S.view === 'agents' && S.form)) render(); }
    function prices() {
      try { return R.make(CFG.tiers, docs, docsFailed); } catch (e) { return { state: 'failed', least: function () { return 0; }, tier: function () { return 0; } }; }
    }
    function comparePrices() {
      if (asked) return;
      asked = true;
      Promise.resolve().then(function () { return C.withTimeout(R.read(D, db), WAIT_MS); })
        .then(function (d) { docs = d; }, function () { docsFailed = true; }).then(function () { if (S.user && S.rows) remake(); });
    }

    /* მხოლოდ სერვერიდან: ოფლაინში SDK ცარიელ სიას აბრუნებს და „აგენტი არ გყავთ" ტყუილი იქნებოდა. */
    function loadAgents() {
      var mine = session;
      return C.withTimeout(D.getDocsFromServer(D.collection(db, 'agents')), WAIT_MS).then(function (snap) {
        if (mine !== session) return;
        S.agentsError = '';
        S.agents = snap.docs.map(function (d) { return Object.assign({}, d.data(), { uid: d.id }); }).sort(function (a, b) {
          return (b.active === true) - (a.active === true) || String(a.name).localeCompare(String(b.name));
        });
        if (S.rows) remake(); else refresh();     /* ანგარიში სახელებს ამ სიიდან იღებს */
      }, function (e) {
        if (mine !== session) return;
        if (denied(e)) { var u = S.user; leave(); C.deniedScreen(root, ctx, OPTS, u); return; }
        S.agentsError = C.errorText(e); refresh();
      });
    }

    /* ── ჩაწერა ── `dead`: ვადის გასვლის მერე დაგვიანებული ცდა აღარაფერს წერს. */
    function transact(work) {
      var dead = false;
      return C.withTimeout(D.runTransaction(db, function (tx) {
        return work(tx, function () { if (dead) throw new Error('timeout'); });
      }), WAIT_MS).catch(function (e) { dead = true; throw e; });
    }
    function problem(t) { var e = new Error(t); e.plain = t; return e; }
    function said(e) { return e && e.plain ? e.plain : C.errorText(e); }
    function snapData(s) { return s.exists() ? s.data() : null; }

    /* ახალი პროფილი. თუ ზუსტად ასეთი უკვე წერია, წინა ცდის პასუხი დაიკარგა და საქმე
       დასრულებულია; სხვანაირი — სხვისია და ზემოდან არ ვაწერთ. */
    function createProfile(uid, data) {
      return transact(function (tx, alive) {
        var ref = D.doc(db, 'agents', uid);
        return tx.get(ref).then(function (s) {
          var now = snapData(s); alive();
          if (now) {
            if (now.active === true && Object.keys(data).every(function (k) { return now[k] === data[k]; })) return;
            throw problem('ამ UID-ს აგენტის პროფილი უკვე აქვს — ნახეთ სიაში და იქ შეასწორეთ.');
          }
          tx.set(ref, Object.assign({}, data, { active: true, createdAt: D.serverTimestamp(), updatedAt: D.serverTimestamp(), updatedBy: 'panel' }));
        });
      });
    }

    /* შესვლის ანგარიში მეორე app-ით; მეხსიერებაში, რომ აგენტის სესია ამ ბრაუზერში არ დარჩეს.
       დასუფთავების შეცდომა შედეგს არ ცვლის. */
    function makeLogin(email, password) {
      var second, auth2;
      function clean() {
        return Promise.resolve().then(function () { return auth2 && A.signOut(auth2); }).catch(function () {})
          .then(function () { return second && App.deleteApp(second); }).catch(function () {});
      }
      var made = Promise.resolve().then(function () {
        second = App.initializeApp(CFG.firebase, 'agent-maker');
        auth2 = A.getAuth(second);
        return A.setPersistence(auth2, A.inMemoryPersistence);
      }).then(function () { return A.createUserWithEmailAndPassword(auth2, email, password); })
        .then(function (c) { var uid = c.user.uid; return clean().then(function () { return uid; }); },
          function (e) { return clean().then(function () { throw e; }); });
      return C.withTimeout(made, SIGNUP_MS);
    }

    function blank() { return { name: '', place: '', phone: '', email: '', base: '', markup: '', note: '', uid: '' }; }
    function open(form) { S.form = form; say(''); render(); reveal('h2'); }
    function add() { open({ mode: 'add', f: blank(), errors: {} }); }
    /* ელფოსტას ანგარიში უკვე აქვს: აკრეფილი რჩება, პაროლის ნაცვლად UID იწერება. */
    function attach() { open({ mode: 'attach', f: S.form ? S.form.f : blank(), errors: {} }); }
    function edit(uid) {
      var a = agentOf(uid); if (!a) return;
      function pct(v) { return isPct(v) ? String(v) : ''; }
      open({ mode: 'edit', uid: uid, seen: C.iso(a.updatedAt), errors: {},
        f: { name: text(a.name), place: text(a.place), phone: text(a.phone), email: text(a.email), base: pct(a.basePct), markup: pct(a.markupPct), note: text(a.note), uid: uid } });
    }
    function cancel() { S.form = null; say(''); render(); }
    function set(k, v) { if (S.form && k in S.form.f) S.form.f[k] = v; }

    /* `values` პაროლსაც შეიცავს: S-ში მხოლოდ blank()-ის ველები გადადის. */
    function submit(values) {
      var F = S.form, mine = session;
      if (!F || S.busy || S.half) return Promise.resolve();
      Object.keys(F.f).forEach(function (k) { if (values[k] !== undefined && !(F.mode === 'edit' && /^(email|uid)$/.test(k))) F.f[k] = String(values[k]); });
      var v = validateAgent(values, F.mode);
      if (F.mode === 'attach' && !v.errors.uid && text(values.uid) === S.user.uid) v.errors.uid = 'ეს თქვენი საკუთარი UID-ია.';
      F.errors = v.errors; say('');
      if (Object.keys(v.errors).length) { paintErrors(); return Promise.resolve(); }
      S.busy = F.mode; render();
      var job = F.mode === 'add' ? makeLogin(v.data.email, String(values.password)).then(function (uid) {
        var half = { uid: uid, data: v.data, error: '' };
        if (mine !== session) { if (S.user) { S.half = half; S.form = null; render(); } else { S.lost = half; paintLost(); } return; }
        S.form = null; S.half = half;
        return finish(mine);
      }, function (e) { if (mine === session) { S.busy = ''; say(signUpError(e), true); render(); reveal('[data-msg]'); } })
        : (F.mode === 'attach' ? createProfile(text(values.uid), v.data) : saveProfile(F, v.data)).then(function () {
          return saved(mine, F.mode === 'attach' ? 'პროფილი მიება: ' + v.data.name + '. აგენტს უკვე შეუძლია მუშაობა.'
            : 'შენახულია: ' + v.data.name + '. ახალი პროცენტები მხოლოდ მომავალ გაყიდვებზე მოქმედებს.');
        }, function (e) { if (mine === session) { S.busy = ''; say(said(e), true); render(); reveal('[data-msg]'); } });
      return job;
    }
    function saved(mine, t) {
      if (mine !== session) return;
      S.busy = ''; S.form = null; S.half = null; say(t); render(); reveal('[data-msg]');
      return loadAgents();
    }
    /* ანგარიში უკვე არსებობს; აკლია მხოლოდ პროფილი. აქედან ანგარიში აღარასოდეს იქმნება. */
    function finish(mine) {
      var H = S.half; S.busy = 'half'; render();
      return createProfile(H.uid, H.data).then(function () {
        if (S.lost === H) { dismiss(); return; }            /* ამასობაში გავიდა, პროფილი კი ჩაიწერა */
        if (S.half !== H) return;
        return saved(session, 'აგენტი დაემატა: ' + H.data.name + '. გადაეცით მისამართი rentup.ge/agent/, ელფოსტა ' + H.data.email + ' და პაროლი, რომელიც ახლა ჩაწერეთ. პაროლი აქ აღარ ჩანს და არსად ინახება.');
      }, function (e) { H.error = said(e); if (S.half === H && mine === session) { S.busy = ''; H.error = said(e); render(); reveal('[data-half]'); } });
    }
    function retry() { return S.half && !S.busy ? finish(session) : Promise.resolve(); }
    function drop() {
      if (!S.half || S.busy || !window.confirm('პროფილი ჯერ არ ჩაწერილა. ჩაინიშნეთ UID: ' + S.half.uid + '\nმერე პროფილის მიბმა ამ UID-ით შეგეძლებათ. დავხურო?')) return;
      S.half = null; render();
    }

    function saveProfile(F, data) {
      var before = F.sent; F.sent = data;
      return transact(function (tx, alive) {
        var ref = D.doc(db, 'agents', F.uid);
        return tx.get(ref).then(function (s) {
          var now = snapData(s); alive();
          if (!now) throw problem('ეს პროფილი აღარ არსებობს — განაახლეთ გვერდი.');
          /* წინა დაჭერა შეინახა და მხოლოდ პასუხი დაიკარგა: ეს ჩვენივე ცვლილებაა. */
          function is(d) { return !!d && now.updatedBy === 'panel' && Object.keys(d).every(function (k) { return now[k] === d[k]; }); }
          if (is(data)) return;
          if (C.iso(now.updatedAt) !== F.seen && !is(before)) throw problem('პროფილი ამასობაში სხვაგან შეიცვალა და თქვენი ცვლილება არ შენახულა. განაახლეთ გვერდი და სცადეთ თავიდან.');
          tx.update(ref, Object.assign({}, data, { active: now.active === true, updatedAt: D.serverTimestamp(), updatedBy: 'panel' }));
        });
      });
    }
    function toggle(uid) {
      var a = agentOf(uid), mine = session; if (!a || S.busy) return Promise.resolve();
      var on = a.active !== true;
      if (!window.confirm(on ? 'ჩავრთო აგენტი ' + a.name + '? შეძლებს ახალი ჯავშნების გაგზავნას.'
        : 'გამოვრთო აგენტი ' + a.name + '? ახალ ჯავშანს ვეღარ გაგზავნის. უკვე ჩაწერილი გაყიდვები და საკომისიო დარჩება.')) return Promise.resolve();
      S.busy = 'toggle'; say(''); render();
      return transact(function (tx, alive) {
        var ref = D.doc(db, 'agents', uid);
        return tx.get(ref).then(function (s) {
          alive(); if (!s.exists()) throw problem('ეს პროფილი აღარ არსებობს — განაახლეთ გვერდი.');
          tx.update(ref, { active: on, updatedAt: D.serverTimestamp(), updatedBy: 'panel' });
        });
      }).then(function () { return saved(mine, a.name + (on ? ' ჩაირთო.' : ' გამოირთო.')); },
        function (e) { if (mine === session) { S.busy = ''; say(said(e), true); render(); } });
    }

    /* ── ანგარიში ──
       ერთი პირობა ერთ ველზე (start) — კომპოზიტური ინდექსი არ სჭირდება. ჯავშნები id-ით,
       ID_CHUNK-ობით: თითო გაყიდვაზე არაუმეტეს ერთი წაკითხვა. */
    function readSales(from, to, wanted) {
      return C.withTimeout(D.getDocsFromServer(D.query(D.collection(db, 'agentSales'), D.where('start', '>=', from), D.where('start', '<', to))).then(function (snap) {
        var sales = snap.docs.map(function (d) { return Object.assign({}, d.data(), { id: d.id }); }).filter(wanted || function () { return true; }), ids = sales.map(function (s) { return s.id; }), parts = [];
        for (var i = 0; i < ids.length; i += ID_CHUNK) parts.push(ids.slice(i, i + ID_CHUNK));
        return Promise.all(parts.map(function (part) { return D.getDocsFromServer(D.query(D.collection(db, 'bookings'), D.where(D.documentId(), 'in', part))); })).then(function (res) {
          var by = Object.create(null);
          res.forEach(function (r) { r.docs.forEach(function (d) { by[d.id] = d.data(); }); });
          return [sales, by];
        });
      }), 2 * WAIT_MS);
    }
    function loadReport() {
      var mine = session, no = ++run, range = monthRange(S.month);
      S.rows = null; S.raw = null; S.reportError = ''; render();
      return readSales(range[0], range[1]).then(function (got) {
        if (mine !== session || no !== run) return;
        S.raw = got; remake();
      }, function (e) { if (mine === session && no === run) { S.reportError = C.errorText(e); refresh(); } });
    }
    /* სხვა თვეების გადაუხდელი: ბოლო 6 თვე და მიმდინარე, `start`-ის ერთი ფარგლით („paidAt არ არის"
       Firestore-ში არ იძებნება). გვერდის გახსნაზე და „განახლებაზე" ერთხელ, თვის შეცვლაზე — არა.
       ფასი: ფარგლის თითო გაყიდვა + თითო ჯავშანი მხოლოდ გადაუხდელებზე. */
    function loadRecent() {
      var mine = session, now = M.monthOf(new Date().toISOString());
      return readSales(nextMonth(now, -6) + '-01', nextMonth(now, 1) + '-01', function (s) { return !s.paidAt; }).then(function (got) {
        if (mine === session) { S.recent = got; S.recentFailed = false; if (S.view === 'report') refresh(); }
      }, function () { if (mine === session) { S.recentFailed = true; if (S.view === 'report') refresh(); } });
    }
    function report() { return loadReport().then(loadRecent); }
    function otherHtml() {
      if (S.recentFailed) return '<p class="aa-sub">სხვა თვეების გადაუხდელი საკომისიო ვერ შემოწმდა — დააჭირეთ „განახლებას".</p>';
      var o = S.recent && unpaidElsewhere(S.recent[0], S.recent[1], S.month);
      return o && o.count ? '<div class="admin-note"><p>სხვა თვეებში გადაუხდელი საკომისიოა: ' + o.count + ' გაყიდვა, ' + esc(money(o.sum)) + '</p><div class="aa-row">' +
        o.months.map(function (m) { return button('to', monthName(m), 'ghost', ' data-to="' + m + '"'); }).join('') + '</div></div>' : '';
    }
    function remake() { S.rows = monthRows(S.raw[0], S.raw[1], S.month, agentsById(), prices()); refresh(); }
    function month(m) { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return Promise.resolve(); S.month = m; S.notes = {}; say(''); return S.view === 'report' ? loadReport() : Promise.resolve(); }
    function go(view) { if (view === 'agents' && S.view === view && S.form) return Promise.resolve(); S.view = view; say(''); render(); return view === 'report' ? report() : Promise.resolve(); }
    function note(id, v) { S.notes[id] = v; }

    /* გადახდილად მონიშვნა: ჩაწერის წამს ორივე დოკუმენტი თავიდან იკითხება — ჯავშანი შეიძლება
       ამასობაში გაუქმდა, ან სხვა ფანჯარაში უკვე მოინიშნა. */
    function mark(id, paid) {
      var mine = session, no = run; if (S.saving[id]) return Promise.resolve();
      if (!paid && !window.confirm('მოვხსნა გადახდის მონიშვნა? თარიღი და შენიშვნა წაიშლება.')) return Promise.resolve();
      var typed = text(S.notes[id]).slice(0, 300), fresh = null;
      S.saving[id] = 1; say(''); render();
      return transact(function (tx, alive) {
        var ref = D.doc(db, 'agentSales', id);
        return Promise.all([tx.get(ref), paid && tx.get(D.doc(db, 'bookings', id))]).then(function (got) {
          var s = snapData(got[0]), b = paid ? snapData(got[1]) : S.raw && S.raw[1][id]; alive();
          if (!s) throw problem('გაყიდვის ჩანაწერი აღარ არსებობს — განაახლეთ გვერდი.');
          fresh = [s, b];
          if (!paid) { tx.update(ref, { paidAt: D.deleteField(), paidBy: D.deleteField(), paidNote: D.deleteField() }); return; }
          if (!M.saleCounts(s, b).counts) throw problem('არ მოინიშნა: ეს გაყიდვა საკომისიოში აღარ ითვლება. ' + whyText(M.saleCounts(s, b).reason, s, b));
          if (s.paidAt) throw problem('ეს გაყიდვა უკვე მონიშნული იყო გადახდილად (' + dmy(dayOf(s.paidAt)) + ').');
          tx.update(ref, { paidAt: D.serverTimestamp(), paidBy: 'panel', paidNote: typed });
        });
      }).then(function () { return ''; }, function (e) { return said(e); }).then(function (error) {
        if (mine !== session) return;
        delete S.saving[id];
        if (fresh && !error && S.recent) {          /* სხვა თვეების ჯამიც მაშინვე სწორია */
          S.recent[0] = S.recent[0].filter(function (x) { return x.id !== id; });
          if (!paid) { var back = Object.assign({}, fresh[0], { id: id }); delete back.paidAt; S.recent[0].push(back); S.recent[1][id] = fresh[1]; }
        }
        if (no !== run || !S.rows) { if (error) say(error, true); refresh(); return; }      /* სხვა თვე აირჩიეს */
        if (fresh) {
          var s = Object.assign({}, fresh[0], { id: id });
          if (!error) { ['paidAt', 'paidBy', 'paidNote'].forEach(function (k) { delete s[k]; }); if (paid) { s.paidAt = { seconds: Date.now() / 1000 }; s.paidNote = typed; } delete S.notes[id]; }
          S.raw[0] = S.raw[0].map(function (x) { return x.id === id ? s : x; }); S.raw[1][id] = fresh[1];
        }
        if (error) say(error, true);
        remake(); if (error) reveal('[data-msg]');
        else root.querySelectorAll('[data-sale]').forEach(function (el) { if (el.dataset.sale === id) show(el); });     /* სელექტორში უცხო ID არ იწერება */
      });
    }

    /* ── HTML ── */
    function button(act, label, cls, extra) { return '<button type="button" class="btn sm ' + (cls || '') + '" data-act="' + act + '"' + (extra || '') + (S.busy ? ' disabled' : '') + '>' + esc(label) + '</button>'; }
    function msgHtml() { return '<div data-msg role="status" tabindex="-1">' + (S.msg ? '<p class="admin-note ' + (S.msg.error ? 'error' : 'ok') + '">' + esc(S.msg.text) + '</p>' : '') + '</div>'; }
    function field(k, label, attrs, help, wide) {
      var F = S.form, e = F.errors[k] || '';
      return '<label' + (wide ? ' class="aa-wide"' : '') + '>' + esc(label) + '<input name="' + k + '" ' + attrs + (k in F.f ? ' value="' + esc(F.f[k]) + '"' : '') + (e ? ' aria-invalid="true"' : '') + ' aria-describedby="aa-e-' + k + '">' +
        (help ? '<small>' + esc(help) + '</small>' : '') + '<span class="aa-err" id="aa-e-' + k + '" data-err="' + k + '">' + esc(e) + '</span></label>';
    }
    function formHtml() {
      var F = S.form, m = F.mode, off = S.busy ? ' disabled' : '', PCT = 'type="text" inputmode="decimal" autocomplete="off" maxlength="8" dir="ltr" required';
      return '<section class="aa-card"><h2 tabindex="-1">' + (m === 'add' ? 'ახალი აგენტი' : m === 'attach' ? 'პროფილის მიბმა არსებულ ანგარიშზე' : 'აგენტის შესწორება') + '</h2>' +
        (m === 'attach' ? '<p class="aa-sub">აგენტი თავისი ელფოსტითა და პაროლით შევიდეს გვერდზე rentup.ge/agent/ — იქ მისი UID წერია. გამოგიგზავნოთ და აქ ჩასვით. პაროლი არ იცვლება.</p>' : '') +
        '<form class="aa-form" data-form novalidate autocomplete="off"><fieldset' + off + '>' +
        (m === 'attach' ? field('uid', 'აგენტის UID', 'type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="140" dir="ltr" required', '', true) : '') +
        field('name', 'სახელი და გვარი', 'type="text" autocomplete="off" maxlength="120" required') +
        field('place', 'სად მუშაობს', 'type="text" autocomplete="off" maxlength="160" required', 'მაგალითად, სასტუმროს სახელი და ქალაქი') +
        field('phone', 'ტელეფონი', 'type="tel" inputmode="tel" autocomplete="off" maxlength="32"') +
        field('email', 'ელფოსტა', 'type="email" inputmode="email" autocomplete="off" maxlength="160"' + (m === 'edit' ? ' disabled' : ' required'), m === 'edit' ? 'ელფოსტით აგენტი შედის — აქედან არ იცვლება' : 'ამით შევა აგენტი თავის გვერდზე') +
        (m === 'add' ? field('password', 'დროებითი პაროლი', 'type="password" autocomplete="new-password" required', 'თქვენ იფიქრებთ და გადასცემთ; მინიმუმ ' + MIN_PASSWORD + ' სიმბოლო') +
          field('again', 'პაროლი კიდევ ერთხელ', 'type="password" autocomplete="new-password" required') +
          '<label class="aa-check aa-wide"><input type="checkbox" data-show>პაროლის ჩვენება აკრეფისას</label>' : '') +
        field('base', 'საკომისიო სტანდარტულ ფასზე, %', PCT, 'ქირის სტანდარტული თანხიდან, დეპოზიტის გარეშე') +
        field('markup', 'წილი ზედმეტად აღებულზე, %', PCT, 'თუ სტუმარს სტანდარტულზე ძვირად მისცემს — სხვაობიდან') +
        (m === 'edit' ? '<p class="aa-warn aa-wide">შეცვლილი პროცენტი მხოლოდ მომავალ გაყიდვებზე იმოქმედებს: უკვე ჩაწერილ გაყიდვებს თავისი პროცენტები რჩება.</p>' : '') +
        field('note', 'შენიშვნა', 'type="text" autocomplete="off" maxlength="500"', 'აგენტს ამ ტექსტის წაკითხვა შეუძლია — პირადი აზრი აქ ნუ ჩაიწერება', true) +
        '</fieldset>' + msgHtml() + (S.busy === 'add' ? '<p class="aa-sub">ანგარიში იქმნება. ამას შეიძლება ერთ წუთამდე დასჭირდეს — გვერდი ნუ დახურავთ.</p>' : '') +
        '<div class="aa-row"><button class="btn" type="submit"' + off + '>' + (S.busy ? 'ინახება…' : m === 'add' ? 'აგენტის დამატება' : m === 'attach' ? 'პროფილის მიბმა' : 'შენახვა') + '</button>' + button('cancel', 'გაუქმება', 'ghost') +
        (m === 'add' ? button('attach', 'ანგარიში უკვე აქვს — მიბმა UID-ით', 'ghost') : '') + '</div></form></section>';
    }
    function halfHtml() {
      var H = S.half, wait = S.busy === 'half';
      return '<section class="aa-card" data-half tabindex="-1"><h2>' + (wait ? 'პროფილი იწერება…' : 'საქმე ნახევრად დასრულდა') + '</h2>' +
        (wait ? '' : '<div class="admin-note error" role="alert">შესვლის ანგარიში შეიქმნა, მაგრამ აგენტის პროფილი ვერ ჩაიწერა. ' + esc(H.error) + '</div>' +
          '<p>სანამ პროფილი არ ჩაიწერება, ' + esc(H.data.name) + ' ვერაფერს დაჯავშნის. ანგარიში თავიდან აღარ იქმნება — დააჭირეთ მხოლოდ პროფილის ჩაწერას.</p>') +
        '<p class="aa-sub">ელფოსტა: ' + esc(H.data.email) + '</p><p class="aa-sub">ანგარიშის UID:</p><p><code class="admin-uid">' + esc(H.uid) + '</code></p>' +
        '<div class="aa-row">' + button('retry', wait ? 'იწერება…' : 'პროფილის ჩაწერა თავიდან') + (wait ? '' : button('drop', 'დახურვა', 'ghost')) + '</div></section>';
    }
    function agentHtml(a) {
      var on = a.active === true, uid = ' data-uid="' + esc(a.uid) + '"';
      function pct(v) { return isPct(v) ? esc(v) + '%' : '—'; }
      return '<article class="aa-card' + (on ? '' : ' off') + '"><div class="aa-top"><div><h3>' + esc(a.name || 'უსახელო') + '</h3><p class="aa-sub">' + esc(a.place || '') + '</p></div><span class="aa-pill ' + (on ? 'yes' : 'no') + '">' + (on ? 'ჩართულია' : 'გამორთულია') + '</span></div>' +
        '<p class="aa-sub">' + [a.phone, a.email].filter(Boolean).map(esc).join(' · ') + '</p>' +
        '<p>სტანდარტულ ფასზე <b>' + pct(a.basePct) + '</b> · ზედმეტზე <b>' + pct(a.markupPct) + '</b></p>' +
        (complete(a) ? '' : '<p class="aa-warn">პროფილი არასრულია — აგენტი ვერ დაჯავშნის. დააჭირეთ „შესწორებას" და შეავსეთ.</p>') +
        (a.note ? '<p class="aa-sub">' + esc(a.note) + '</p>' : '') +
        '<div class="aa-row">' + button('edit', 'შესწორება', 'ghost', uid) + button('toggle', on ? 'გამორთვა' : 'ჩართვა', 'ghost', uid) + '</div></article>';
    }
    function agentsHtml() {
      if (S.half) return halfHtml();
      if (S.form) return formHtml();
      return msgHtml() + '<div class="aa-row">' + button('add', '+ აგენტის დამატება') + '</div>' +
        (S.agentsError ? '<div class="admin-note error" role="alert">სია ვერ ჩაიტვირთა. ' + esc(S.agentsError) + '</div><div class="aa-row">' + button('reload', 'თავიდან ცდა') + '</div>' : '') +
        (S.agents ? (S.agents.length ? '<div class="aa-list aa-agents">' + S.agents.map(agentHtml).join('') + '</div>' : '<p class="admin-empty">აგენტი ჯერ არ გყავთ.</p>') : S.agentsError ? '' : '<p class="admin-loading">იტვირთება…</p>');
    }

    function num(label, value, cls) { return '<div' + (cls ? ' class="' + cls + '"' : '') + '><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>'; }
    function totalsHtml(t) {
      return '<dl class="aa-nums">' + num('ითვლება', t.count + ' / ' + t.sales) + num('სტანდარტული', money(t.std)) + num('სტუმარს', money(t.sold)) + num('საკომისიო', money(t.commission)) +
        num('გადახდილი', money(t.paid), 'ok') + num('გადასახდელი', money(t.unpaid), 'due') + '</dl>' +
        (t.paidVoid ? '<p class="aa-warn">გადახდილად მონიშნულია კიდევ ' + esc(money(t.paidVoid)) + ', მაგრამ ეს გაყიდვები აღარ ითვლება — ზემოთა ჯამებში არ შედის.</p>' : '');
    }
    function saleHtml(r) {
      var id = ' data-id="' + esc(r.id) + '"', wait = S.saving[r.id], off = wait ? ' disabled' : '';
      return '<article class="aa-sale' + (r.counts ? '' : ' off') + '" data-sale="' + esc(r.id) + '" tabindex="-1"><div><div class="aa-top"><h3>' + esc(r.car) + '</h3><span class="aa-pill ' + (r.counts ? 'yes' : r.status === 'pending' && r.reason === 'status' ? '' : 'no') + '">' + esc(/^(recreated|amount)$/.test(r.reason) ? 'შეცვლილი' : r.statusLabel) + '</span></div>' +
        '<p class="aa-sub">' + esc(dmy(r.start) + ' – ' + dmy(r.end) + ' · ' + r.days + ' დღე') + (r.guest ? ' · სტუმარი: ' + esc(r.guest) : '') + '</p></div>' +
        '<dl class="aa-nums">' + num('სტანდარტული', money(r.std)) + num('სტუმარს', money(r.sold)) + num('საკომისიო ' + r.basePct + '% / ' + r.markupPct + '%', r.counts ? money(r.commission) : '—') + '</dl>' +
        (r.why ? '<p class="aa-warn aa-wide">' + esc(r.why) + '</p>' : '') +
        r.warnings.map(function (w) { return '<p class="aa-warn aa-wide">' + esc(w) + '</p>'; }).join('') + (r.hint ? '<p class="aa-sub aa-wide">' + esc(r.hint) + '</p>' : '') +
        (r.paid ? '<div class="aa-row aa-wide"><p>✓ გადახდილია' + (r.paidOn ? ' ' + esc(dmy(r.paidOn)) : '') + (r.paidNote ? ' · ' + esc(r.paidNote) : '') + '</p>' + button('unpay', wait ? 'ინახება…' : 'მონიშვნის მოხსნა', 'ghost', id + off) + '</div>'
          : r.counts ? '<div class="aa-pay aa-wide"><label>შენიშვნა გადახდაზე (სურვილისამებრ)<input type="text" maxlength="300" autocomplete="off" data-note="' + esc(r.id) + '" value="' + esc(S.notes[r.id] || '') + '"' + off + '></label>' + button('pay', wait ? 'ინახება…' : 'გადახდილად მონიშვნა', 'ok', id + off) + '</div>' : '') + '</article>';
    }
    function reportHtml() {
      var opts = '', i;
      for (i = 12; i >= -12; i--) { var m = nextMonth(S.month, i); opts += '<option value="' + m + '"' + (i ? '' : ' selected') + '>' + esc(monthName(m)) + '</option>'; }
      var html = '<div class="aa-month">' + button('prev', '‹', 'ghost', ' aria-label="წინა თვე"') + '<label>თვე — გაქირავების დაწყებით<select data-month>' + opts + '</select></label>' + button('next', '›', 'ghost', ' aria-label="შემდეგი თვე"') + '</div>' + otherHtml() + msgHtml();
      if (S.reportError) return html + '<div class="admin-note error" role="alert">ანგარიში ვერ ჩაიტვირთა. ' + esc(S.reportError) + '</div><div class="aa-row">' + button('report', 'თავიდან ცდა') + '</div>';
      if (!S.rows) return html + '<p class="admin-loading">იტვირთება…</p>';
      if (!S.rows.length) return html + '<p class="admin-empty">ამ თვეში აგენტის გაყიდვა არ არის.</p>';
      return html + '<section class="aa-card"><h2>სულ: ' + esc(monthName(S.month)) + '</h2>' + totalsHtml(totals(S.rows)) +
        '<p class="aa-sub">თანხებში შედის მხოლოდ ის გაყიდვები, რომელთა ჯავშანი დადასტურებული ან დასრულებულია. დეპოზიტი არ ითვლება.</p>' +
        '<div class="aa-row">' + button('excel', 'Excel-ში ჩამოტვირთვა (.xlsx)', 'ghost') + button('report', 'განახლება', 'ghost') + '</div></section>' +
        groups(S.rows).map(function (g) {
          return '<section class="aa-card"><div><h2>' + esc(g.name || g.uid) + '</h2><p class="aa-sub">' + esc(g.place) + (g.gone && S.agents ? ' · პროფილი წაშლილია' : '') + '</p></div>' + totalsHtml(totals(g.rows)) + g.rows.map(saleHtml).join('') + '</section>';
        }).join('');
    }
    function render() {
      if (!S.user) return;              /* გასული: ეკრანი შესვლის ფორმისაა */
      var on = document.activeElement, typing = on && on.dataset && on.dataset.note, caret = typing && on.selectionStart;
      root.innerHTML = '<header class="admin-head"><div><h1>' + esc(TITLE) + '</h1><p class="admin-user">' + esc(S.user.email || '') + '</p></div>' +
        '<nav class="admin-tools"><a class="btn ghost sm" href="bookings.html">ჯავშნის მოთხოვნები</a><a class="btn ghost sm" href="index.html">მთავარი</a><button class="btn ghost sm" data-act="out" type="button">გასვლა</button></nav></header>' +
        '<nav class="aa-tabs">' + [['agents', 'აგენტები'], ['report', 'საკომისიო']].map(function (v) { return '<button type="button" data-act="go" data-view="' + v[0] + '"' + (S.view === v[0] ? ' aria-current="page"' : '') + '>' + v[1] + '</button>'; }).join('') + '</nav>' +
        '<div class="aa-body">' + (S.view === 'report' ? reportHtml() : agentsHtml()) + '</div>';
      if (typing) root.querySelectorAll('[data-note]').forEach(function (el) { if (el.dataset.note === typing) { el.focus({ preventScroll: true }); el.setSelectionRange(caret, caret); } });
    }
    /* შეცდომები ადგილზე იწერება, გვერდი არ იხატება თავიდან: აკრეფილი პაროლი ველშივე რჩება. */
    function paintErrors() {
      var first = null, box = root.querySelector('[data-msg]');
      if (box) box.innerHTML = '';
      root.querySelectorAll('[data-err]').forEach(function (el) {
        var k = el.getAttribute('data-err'), e = S.form.errors[k] || '', input = root.querySelector('[name="' + k + '"]');
        el.textContent = e; if (e) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
        if (e && !first) first = input;
      });
      if (first) first.focus();
    }
    function show(el) { if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); } }
    function reveal(sel) { show(root.querySelector(sel)); }
    function pending() { return !!S.half || !!S.lost || !!S.busy || Object.keys(S.saving).length > 0; }

    return { state: S, enter: enter, leave: leave, reload: function () { S.agentsError = ''; render(); return loadAgents(); }, add: add, attach: attach, edit: edit, cancel: cancel, set: set, submit: submit, retry: retry, drop: drop, dismiss: dismiss, toggle: toggle,
      go: go, month: month, report: report, step: function (by) { return month(nextMonth(S.month, by)); }, note: note, pay: function (id) { return mark(id, true); }, unpay: function (id) { return mark(id, false); }, pending: pending };
  }

  window.FH_AGENTS_ADMIN_API = { validateAgent: validateAgent, nextMonth: nextMonth, unpaidElsewhere: unpaidElsewhere, monthRange: monthRange, monthRows: monthRows, totals: totals, groups: groups, workbook: workbook, createApp: createApp };

  /* ── გაშვება ───────────────────────────────────────────────────────── */
  var root = document.getElementById('agents-admin');
  if (!root) return;
  C.withTimeout(C.boot(CFG.firebase), 2 * WAIT_MS).then(function (ctx) {
    var aside = document.createElement('div');
    aside.className = 'aa-lost';
    root.parentNode.insertBefore(aside, root);
    var app = createApp(root, ctx, aside), S = app.state;
    aside.addEventListener('click', function (ev) { if (ev.target.closest('[data-act=dismiss]')) app.dismiss(); });
    C.onAdmin(root, ctx, OPTS, function (u) { app.enter(u); });
    ctx.A.onAuthStateChanged(ctx.auth, function (u) { if (C.isGuest(u)) app.leave(); });
    root.addEventListener('click', function (ev) {
      var el = ev.target.closest('[data-act]');
      if (!el) return;
      var act = el.dataset.act, uid = el.dataset.uid, id = el.dataset.id;
      if (act === 'out') { if (!app.pending() || window.confirm('საქმე ჯერ არ დასრულებულა. მაინც გახვიდეთ?')) ctx.A.signOut(ctx.auth); }
      else if (act === 'go') app.go(el.dataset.view);
      else if (act === 'to') app.month(el.dataset.to);
      else if (act === 'prev') app.step(-1);
      else if (act === 'next') app.step(1);
      else if (act === 'edit' || act === 'toggle') app[act](uid);
      else if (act === 'pay' || act === 'unpay') app[act](id);
      else if (act === 'excel') download('rentup-sakomisio-' + S.month + '.xlsx', window.FH_XLSX.build(workbook(S.rows)));
      else app[act]();                   /* add, attach, cancel, retry, drop, reload, report */
    });
    root.addEventListener('input', function (ev) { var f = ev.target; if (f.dataset.note) app.note(f.dataset.note, f.value); else if (f.name) app.set(f.name, f.value); });
    root.addEventListener('change', function (ev) {
      var f = ev.target;
      if (f.hasAttribute('data-month')) app.month(f.value);
      else if (f.hasAttribute('data-show')) root.querySelectorAll('[name=password],[name=again]').forEach(function (p) { p.type = f.checked ? 'text' : 'password'; });
    });
    root.addEventListener('submit', function (ev) {
      if (!ev.target.hasAttribute('data-form')) return;
      ev.preventDefault();
      var values = {};
      Array.prototype.forEach.call(ev.target.elements, function (f) { if (f.name) values[f.name] = f.value; });
      app.submit(values);
    });
    window.addEventListener('beforeunload', function (ev) { if (app.pending()) { ev.preventDefault(); ev.returnValue = ''; } });
  }).catch(function (e) {
    root.innerHTML = '<div class="admin-note error" role="alert">გვერდი ვერ ჩაიტვირთა (' + esc(C.errorText(e)) + ').</div><p><button class="btn" type="button" onclick="location.reload()">თავიდან ცდა</button></p>';
  });

  function download(name, body) {
    var url = URL.createObjectURL(new Blob([body], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
})();
