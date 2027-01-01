/* აგენტის საკომისიო (static/agent-math.js): ერთი ფუნქცია, ორი გვერდი
   (/agent/ და /admin/agents.html). აქ ფულია — შეცდომა ადამიანს ხელფასში აკლდება. */
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const box = { window: {} };
vm.runInNewContext(fs.readFileSync(__dirname + '/../static/agent-math.js', 'utf8'), box);   /* DOM-ის გარეშე */
const M = box.window.FH_AGENT_MATH;

const tests = {
  'პატრონის მაგალითი: 3 დღე, 100 → 120, 10% და 50%'() { assert.strictEqual(M.commission(300, 360, 10, 50), 60); },
  'სტანდარტულ ფასზე მხოლოდ პირველი პროცენტია'() {
    assert.strictEqual(M.commission(300, 300, 10, 50), 30);
    assert.strictEqual(M.commission(300, 400, 0, 50), 50);
    assert.strictEqual(M.commission(300, 400, 0, 0), 0);
  },
  'დამრგვალება 0.01-მდე'() {
    assert.strictEqual(M.commission(100, 100, 12.5, 50), 12.5);
    assert.strictEqual(M.commission(715, 716.03, 7.5, 33), 53.96);
    assert.strictEqual(M.round2(1.005), 1.01);
    assert.strictEqual(M.round2(2.675), 2.68);
    assert.strictEqual(M.round2(102.142857), 102.14);
  },
  'უვარგისი რიცხვი 0-ია და არასოდეს NaN'() {
    [[NaN, 1, 1, 1], [undefined, 360, 10, 50], [300, null, 10, 50], [300, 360, 'x', 50], [300, 360, 10, {}], [300, 360, Infinity, 50],
      [-300, 360, 10, 50], [0, 360, 10, 50], [300, 360, -10, 50], [300, 360, 10, 101], [300, 299, 10, 50], []]
      .forEach((a) => assert.strictEqual(M.commission(...a), 0, JSON.stringify(a)));
    [NaN, undefined, null, 'x', Infinity].forEach((v) => assert.strictEqual(M.round2(v), 0));
  },
  'ითვლება მხოლოდ დადასტურებული და დასრულებული'() {
    assert.strictEqual(M.counts('confirmed'), true);
    assert.strictEqual(M.counts('completed'), true);
    ['pending', 'cancelled', 'declined', '', undefined, null, 'Confirmed', 'toString'].forEach((s) => assert.strictEqual(M.counts(s), false, String(s)));
  },
  'გაყიდვა ითვლება მხოლოდ მაშინ, როცა ჯავშანი ისევ ის არის და დადასტურებულია'() {
    const t = (s, n) => ({ seconds: s, nanoseconds: n }), sale = { soldGel: 360, created: t(100, 5) };
    const of = (b) => JSON.parse(JSON.stringify(M.saleCounts(sale, b && Object.assign({ status: 'confirmed', rentalGel: 360, created: t(100, 5) }, b))));
    const no = (reason) => ({ counts: false, reason });
    assert.deepStrictEqual(of({}), { counts: true, reason: '' });
    assert.deepStrictEqual(of({ status: 'completed' }), { counts: true, reason: '' });
    [null, undefined].forEach((b) => assert.deepStrictEqual(of(b), no('missing')));
    /* წაშლილი და იმავე id-ით თავიდან შექმნილი: წამიც და ნანოწამიც უნდა ემთხვეოდეს */
    [t(101, 5), t(100, 6), null, undefined, 'x', {}].forEach((c) => assert.deepStrictEqual(of({ created: c }), no('recreated'), JSON.stringify(c)));
    assert.deepStrictEqual(JSON.parse(JSON.stringify(M.saleCounts({ soldGel: 360 }, { status: 'confirmed', rentalGel: 360 }))), no('recreated'));
    [200, 361, '360', undefined, NaN].forEach((g) => assert.deepStrictEqual(of({ rentalGel: g }), no('amount'), String(g)));
    ['pending', 'cancelled', '', undefined].forEach((s) => assert.deepStrictEqual(of({ status: s }), no('status'), String(s)));
    /* ხელახლა შექმნილი ჯერ მოლოდინშია — მიზეზად მაინც შეცვლა ითქმის */
    assert.deepStrictEqual(of({ status: 'pending', created: t(200, 0), rentalGel: 1 }), no('recreated'));
    /* SDK-ის Timestamp: seconds და nanoseconds პროტოტიპის getter-ებია */
    class TS { constructor(a, b) { this.a = a; this.b = b; } get seconds() { return this.a; } get nanoseconds() { return this.b; } }
    assert.strictEqual(M.saleCounts({ soldGel: 1, created: new TS(1, 2) }, { rentalGel: 1, status: 'confirmed', created: new TS(1, 2) }).counts, true);
    assert.strictEqual(M.saleCounts({ soldGel: 1, created: new TS(1, 2) }, { rentalGel: 1, status: 'confirmed', created: new TS(1, 3) }).reason, 'recreated');
  },
  'თვე: თარიღი და სერვერის დრო თბილისით'() {
    assert.strictEqual(M.monthOf('2027-01-31'), '2027-01');
    assert.strictEqual(M.monthOf('2027-01-31T19:59:59.000Z'), '2027-01');
    assert.strictEqual(M.monthOf('2027-01-31T20:00:00.000Z'), '2027-02');
    ['', 'x', null, undefined, '2027-13-01', '31.01.2027'].forEach((v) => assert.strictEqual(M.monthOf(v), '', String(v)));
  },
};
let failed = 0;
Object.keys(tests).forEach((name) => {
  try { tests[name](); console.log('  ✓ ' + name); } catch (e) { failed += 1; console.log('  ✗ ' + name + '\n    ' + e.message); }
});
console.log(failed ? `\n${failed} ჩავარდა` : `\nყველა ${Object.keys(tests).length} გავიდა`);
process.exit(failed ? 1 : 0);
