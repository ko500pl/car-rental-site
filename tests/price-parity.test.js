/* ერთი ფასის წესი, სამი ადგილი: დიალოგი, მგზავრობის დამგეგმავი, /app/.
   ═══════════════════════════════════════════════════════════════════════
   static/booking.js → quoteFor, static/workspace.js → rental და
   static/app-mobile.js → rental ცალკე იტვირთება და წესი სამივეგან წერია. აქ
   სამივეს ნამდვილი ტექსტი ერთსა და იმავე მანქანებსა და თარიღებზე ითვლის:
   დღეები და ჯამი ერთნაირი უნდა იყოს.

   მანქანები: PARITY_DATA (ფაილი, რომელსაც tests/test_price_parity_js.py build-ის
   ნამდვილი მონაცემით ავსებს), უამისოდ — ქვემოთა ნიმუში. */

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const src = (f) => fs.readFileSync(__dirname + '/../static/' + f, 'utf8');
const DATA = process.env.PARITY_DATA ? JSON.parse(fs.readFileSync(process.env.PARITY_DATA, 'utf8')) : {
  season: { peakMonths: [7, 8], peakPercent: 15 },
  cars: { 'toyota-prius': { p1: 75, p7: 68, p30: 56, dep: 300 }, 'mitsubishi-pajero': { p1: 240, p7: 216, p30: 180, dep: 1200 } },
  fleet: [{ s: 'toyota-prius', price: 75, price7: 68, price30: 56 }, { s: 'mitsubishi-pajero', price: 240, price7: 216, price30: 180 }],
};

/* დიალოგის გამომთვლელი: მთელი booking.js იტვირთება, quoteFor კი მხოლოდ
   ტესტისთვის გამოგვაქვს გარეთ. */
function dialog() {
  const text = src('booking.js'), at = '  window.FH_BOOKING={';
  assert.strictEqual(text.split(at).length, 2);
  const w = { FH_CFG: { season: DATA.season, cars: DATA.cars } };
  const sb = { window: w, console, document: { readyState: 'complete', querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    FormData: function (form) { this.get = (k) => form[k]; } };
  vm.runInNewContext(text.replace(at, '  window.__quoteFor=quoteFor;\n' + at), sb);
  return (car, start, end) => { const q = w.__quoteFor({ car_slug: car.s, start, end }); return { days: q.days, total: q.rental }; };
}
/* `function name(...) {…}` სკრიპტის ტექსტიდან (ორსივრციანი დონე). */
function fn(text, name) {
  const m = text.match(new RegExp('^  function ' + name + '\\(.*(?:\\}$|\\n(?:.*\\n)*?  \\}$)', 'm'));
  assert.ok(m, name + ' ვერ მოიძებნა');
  return m[0];
}
function planner(file, names, cfg) {
  const st = {}, text = src(file);
  const rental = vm.runInNewContext('(function () {' + names.map((n) => fn(text, n)).join('\n') + '\nreturn rental; })()', { st, window: { FH_CFG: cfg } });
  return (car, start, end) => { st.start = start; st.end = end; const q = rental(car); return { days: q.days, total: q.total }; };
}
const PLACES = {
  'დამგეგმავი': planner('workspace.js', ['rentalDates', 'rental'], { season: DATA.season, cars: DATA.cars }),
  /* FH_CFG.cars-ის გარეშე ბარათი PLANNER_DATA-ს ფასებზე გადადის. */
  'დამგეგმავი, FH_CFG.cars-ის გარეშე': planner('workspace.js', ['rentalDates', 'rental'], { season: DATA.season }),
  '/app/': planner('app-mobile.js', ['rental'], { season: DATA.season }),
};
const quote = dialog();

const Y = new Date().getFullYear() + 1;
const plus = (ymd, n) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);
const STARTS = { 'სეზონის გარეთ': '-05-10', 'ივნისიდან ივლისში': '-06-29', 'სრულად ივლის–აგვისტოში': '-07-05', 'აგვისტოდან სექტემბერში': '-08-31', 'ახალი წელი': '-12-20' };
const NIGHTS = [0, 1, 6, 7, 29, 30, 45];

let failed = 0, checked = 0;
function check(label, got, want) {
  checked += 1;
  try { assert.deepStrictEqual(Object.assign({}, got), want); }
  catch (e) { failed += 1; if (failed < 12) console.log('  ✗ ' + label + ': ' + JSON.stringify(got) + ', უნდა იყოს ' + JSON.stringify(want)); }
}

assert.ok(DATA.fleet.length && DATA.fleet.every((c) => DATA.cars[c.s]));
DATA.fleet.forEach((car) => Object.keys(STARTS).forEach((when) => NIGHTS.forEach((n) => {
  const start = Y + STARTS[when], end = plus(start, n), want = quote(car, start, end);
  assert.strictEqual(want.days, n || 1);
  Object.keys(PLACES).forEach((p) => check([p, car.s, when, n + ' ღამე'].join(' · '), PLACES[p](car, start, end), want));
})));

/* ეტალონიც მოწმდება: სამივე ერთნაირად შემცდარი ცხრილს გაივლიდა. */
if (!process.env.PARITY_DATA) {
  [['-05-10', 1, 75], ['-05-10', 6, 450], ['-05-10', 7, 476], ['-05-10', 29, 1972], ['-05-10', 30, 1680], ['-05-10', 45, 2520],
    ['-06-29', 6, 495], ['-07-05', 30, 1932], ['-07-05', 0, 86]]
    .forEach(([d, n, total]) => check('დიალოგი ' + d + ' ' + n, quote(DATA.fleet[0], Y + d, plus(Y + d, n)), { days: n || 1, total }));
}

console.log(failed ? `\n${failed} / ${checked} ჩავარდა` : `\nყველა ${checked} გავიდა`);
process.exit(failed ? 1 : 0);
