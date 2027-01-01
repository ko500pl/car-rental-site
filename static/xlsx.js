/* xlsx.js — ნამდვილი Excel-ის ფაილი ბიბლიოთეკისა და ქსელის გარეშე.
   ═══════════════════════════════════════════════════════════════════════
   რატომ არა CSV: ქართულ Windows-ზე Excel სვეტებს `;`-ით ყოფს და ათწილადს `,`-ით წერს —
   მძიმიანი CSV ერთ სვეტში ეწყობოდა, 12.5 კი შეიძლება თარიღად ქცეულიყო.

   .xlsx არის ZIP რამდენიმე XML-ით. აქ შეუკუმშავად იწერება. ტექსტი ყოველთვის inlineStr-ია,
   ამიტომ „="-ით დაწყებული სტუმრის სახელი ფორმულად ვერ გაეშვება.

   FH_XLSX.build([{ name, widths, rows: [[ტექსტი ან რიცხვი, …], …] }]) → Uint8Array */
(function () {
  'use strict';
  var HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', MAIN = NS + 'spreadsheetml/2006/main', REL = NS + 'officeDocument/2006/relationships';

  function xml(v) {
    /* XML 1.0-ში აკრძალული სიმბოლო მთელ ფაილს აფუჭებს. */
    return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function column(i) { var s = ''; for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
  function sheetXml(sheet) {
    return HEAD + '<worksheet xmlns="' + MAIN + '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + sheet.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' +
      sheet.rows.map(function (row, r) {
        return '<row r="' + (r + 1) + '">' + row.map(function (v, c) {
          var ref = ' r="' + column(c) + (r + 1) + '"';
          if (typeof v === 'number' && isFinite(v)) return '<c' + ref + '><v>' + v + '</v></c>';
          return v === null || v === undefined || v === '' ? '' : '<c' + ref + ' t="inlineStr"><is><t xml:space="preserve">' + xml(v) + '</t></is></c>';
        }).join('') + '</row>';
      }).join('') + '</sheetData></worksheet>';
  }

  var TABLE = [];
  for (var n = 0; n < 256; n++) { var k = n; for (var b = 0; b < 8; b++) k = k & 1 ? 0xEDB88320 ^ (k >>> 1) : k >>> 1; TABLE[n] = k >>> 0; }
  function crc32(bytes) { var c = 0xFFFFFFFF; for (var i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function le(pairs) { var out = []; pairs.forEach(function (p) { for (var i = 0; i < p[1]; i++) out.push((p[0] >>> (8 * i)) & 255); }); return out; }

  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], at = 0, size = 0;
    function push(to, bytes) { to.push(bytes); return bytes.length; }
    files.forEach(function (f) {
      var name = enc.encode(f[0]), data = enc.encode(f[1]), start = at;
      /* ვერსია 2.0; 0x0800 — სახელი UTF-8-ია; მეთოდი 0 — შეუკუმშავი; დრო 1980-01-01. */
      var common = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
      at += push(parts, le([[0x04034B50, 4]].concat(common))) + push(parts, name) + push(parts, data);
      size += push(central, le([[0x02014B50, 4], [20, 2]].concat(common, [[0, 2], [0, 2], [0, 2], [0, 4], [start, 4]]))) + push(central, name);
    });
    var end = le([[0x06054B50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]]);
    var out = new Uint8Array(at + size + end.length), pos = 0;
    parts.concat(central, [end]).forEach(function (p) { out.set(p, pos); pos += p.length; });
    return out;
  }

  function build(sheets) {
    var ids = sheets.map(function (_s, i) { return i + 1; }), TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    function rel(id, type, target) { return '<Relationship Id="rId' + id + '" Type="' + REL + '/' + type + '" Target="' + target + '"/>'; }
    function rels(body) { return HEAD + '<Relationships xmlns="' + NS + 'package/2006/relationships">' + body + '</Relationships>'; }
    return zip([
      ['[Content_Types].xml', HEAD + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="' + TYPE + 'sheet.main+xml"/>' + ids.map(function (i) { return '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="' + TYPE + 'worksheet+xml"/>'; }).join('') + '</Types>'],
      ['_rels/.rels', rels(rel(1, 'officeDocument', 'xl/workbook.xml'))],
      ['xl/workbook.xml', HEAD + '<workbook xmlns="' + MAIN + '" xmlns:r="' + REL + '"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + xml(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', rels(ids.map(function (i) { return rel(i, 'worksheet', 'worksheets/sheet' + i + '.xml'); }).join(''))]
    ].concat(sheets.map(function (s, i) { return ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s)]; })));
  }

  window.FH_XLSX = { build: build };
})();
