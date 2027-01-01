/* ნამდვილი .xlsx-ის ბაიტები ნიმუშ თვეზე: node tests/xlsx_fixture.js <ფაილი>. ხსნის და ამოწმებს tests/test_agents_pages.py. */
const fs = require('fs'), vm = require('vm');
const w = { FH_AGENTS_ADMIN: {} }, sb = { window: w, document: { getElementById: () => null }, console, TextEncoder, setTimeout, clearTimeout };
vm.createContext(sb);
['admin-common.js', 'agent-math.js', 'catalogue.js', 'admin-rates.js', 'xlsx.js', 'admin-agents.js'].forEach((f) => vm.runInContext(fs.readFileSync(__dirname + '/../static/' + f, 'utf8'), sb));
const at = { seconds: 1, nanoseconds: 2 };
const sale = (id, o) => Object.assign({ id, uid: 'a1', agentName: 'x', agentPlace: 'y', carSlug: 'c', carName: 'Kia "GT" <b> & Co', start: '2027-01-10', end: '2027-01-13', days: 3, stdGel: 100, soldGel: 100, basePct: 12.5, markupPct: 50, created: at }, o);
const book = (o) => Object.assign({ status: 'confirmed', rentalGel: 100, created: at, name: 'ანა' }, o);
const api = w.FH_AGENTS_ADMIN_API;
const rows = api.monthRows([sale('s1', { paidAt: { seconds: 1767225600 }, paidNote: '+1' }), sale('s2'), sale('s3', { uid: 'a2', agentName: 'გიორგი' })],
  { s1: book({ name: '=HYPERLINK("http://x")' }), s2: book({ status: 'cancelled', name: 'ხა\u0001ზი\nმეორე 😀' }), s3: book() }, '2027-01', { a1: { name: 'ნინო „ნანა“ ბერიძე', place: "-O'Hotel" } });
fs.writeFileSync(process.argv[2], Buffer.from(w.FH_XLSX.build(api.workbook(rows))));
