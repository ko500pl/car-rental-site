/* აგენტის საკომისიოს ერთადერთი ფორმულა: /agent/ და /admin/agents.html ორივე აქედან ითვლის.
   სუფთა ფუნქციები, DOM-ის გარეშე (tests/agent-math.test.js). */
(function () {
  'use strict';
  function ok(v) { return typeof v === 'number' && isFinite(v); }
  /* toFixed(6): 1.005 * 100 ორობითში 100.49999…-ია და თეთრი იკარგებოდა. */
  function round2(n) { return ok(n) ? Math.round(Number((n * 100).toFixed(6))) / 100 : 0; }
  function percent(v) { return ok(v) && v >= 0 && v <= 100; }
  /* პროცენტი სტანდარტულ თანხაზე + პროცენტი მასზე მეტად აღებულზე. წესებთან
     შეუთავსებელი რიცხვი (უარყოფითი, სტანდარტულზე იაფი) 0-ია. */
  function commission(stdGel, soldGel, basePct, markupPct) {
    if (!ok(stdGel) || !ok(soldGel) || stdGel <= 0 || soldGel < stdGel || !percent(basePct) || !percent(markupPct)) return 0;
    return round2(stdGel * basePct / 100 + (soldGel - stdGel) * markupPct / 100);
  }
  function counts(status) { return status === 'confirmed' || status === 'completed'; }
  /* ერთი ჩაწერის დრო ორივე დოკუმენტში ბოლო ნანოწამამდე ერთია. */
  function sameTime(a, b) { return !!a && !!b && ok(a.seconds) && a.seconds === b.seconds && a.nanoseconds === b.nanoseconds; }
  /* ითვლება თუ არა გაყიდვა საკომისიოში. აგენტს მოლოდინში მყოფი ჯავშნის წაშლა და იმავე
     ნომრით უფრო იაფად შექმნა შეუძლია, გაყიდვის ჩანაწერი კი ძველი რჩება — ამიტომ მარტო
     სტატუსი არ კმარა. `booking` არ არის → 'missing'. */
  function saleCounts(sale, booking) {
    var reason = !booking ? 'missing'
      : !sameTime(sale.created, booking.created) ? 'recreated'
      : !ok(booking.rentalGel) || booking.rentalGel !== sale.soldGel ? 'amount'
      : !counts(booking.status) ? 'status' : '';
    return { counts: !reason, reason: reason };
  }
  /* 'YYYY-MM-DD' → 'YYYY-MM'. სერვერის სრული დრო (UTC) თბილისის თვეს იძლევა (UTC+4,
     გადაწევის გარეშე): 1-ში, 00:00–04:00-ზე გაყიდული წინა თვეში არ უნდა ჩავარდეს. */
  function monthOf(isoDate) {
    var s = String(isoDate == null ? '' : isoDate);
    if (/T/.test(s)) { var t = Date.parse(s); s = isFinite(t) ? new Date(t + 4 * 3600000).toISOString() : ''; }
    return /^\d{4}-(0[1-9]|1[0-2])-\d{2}/.test(s) ? s.slice(0, 7) : '';
  }
  window.FH_AGENT_MATH = { round2: round2, commission: commission, counts: counts, saleCounts: saleCounts, monthOf: monthOf };
})();
