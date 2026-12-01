/* SIAM Invoice Portal — old invoice importer.
   Reads old Excel (.xlsx/.xls/.xlsm) and PDF invoices of any of the house layouts and turns each
   into an invoice object for the app. Works on cell order and labels, not fixed cell addresses,
   so moved columns or extra rows do not break it. Pure functions: usable in the browser or Node. */
(function (root) {
  'use strict';
  const MAKES = ['TOYOTA', 'ISUZU', 'FORD', 'NISSAN', 'MITSUBISHI', 'MAZDA', 'HONDA', 'SUZUKI', 'BYD', 'MG', 'HYUNDAI', 'KIA', 'LEXUS', 'MERCEDES-BENZ', 'MERCEDES', 'BENZ', 'BMW', 'CHEVROLET', 'HINO', 'DAIHATSU', 'SUBARU', 'VOLKSWAGEN', 'VW', 'AUDI', 'LAND ROVER', 'RANGE ROVER', 'JEEP', 'GWM', 'HAVAL', 'CHERY', 'GEELY', 'CHANGAN', 'NETA', 'ORA', 'TESLA', 'PEUGEOT', 'RENAULT', 'JAC', 'FOTON', 'MAXUS', 'DFSK', 'PROTON', 'PERODUA', 'TATA', 'MAHINDRA', 'FUSO', 'UD', 'SCANIA', 'VOLVO', 'DODGE', 'RAM', 'GMC', 'CADILLAC', 'LINCOLN', 'INFINITI', 'ACURA', 'PORSCHE', 'MINI', 'SKODA', 'SEAT', 'FIAT', 'CITROEN', 'OPEL', 'SSANGYONG', 'KGM'];
  const N = s => String(s ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  const U = s => N(s).toUpperCase();
  const LBL = s => U(s).replace(/\./g, '').replace(/\s*:\s*$/, '').replace(/\s*\/\s*/g, ' / ').replace(/\s+/g, ' ').trim();
  const NA = s => /^(N\/?A|NIL|NONE|-+|\.)$/i.test(N(s));
  const toNum = v => { if (typeof v === 'number' && isFinite(v)) return v; const s = N(v).replace(/^(USD|US\$|\$|AED|THB|EUR)\s*/i, '').replace(/,/g, ''); return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : null; };
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function toDate(c) {
    if (!c) return '';
    if (c.ds) return c.ds;
    if (c.d instanceof Date && !isNaN(c.d)) return ymd(c.d);
    if (c.n != null && c.n > 30000 && c.n < 80000) { const d = new Date(Math.round((c.n - 25569) * 864e5)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
    const s = N(c.t); let m;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; let d = +m[1], mo = +m[2]; if (mo > 12 && d <= 12) [d, mo] = [mo, d]; return y + '-' + pad(mo) + '-' + pad(d); }
    const MON = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
    const S2 = s.toUpperCase().replace(/^(MON|TUE|WED|THU|FRI|SAT|SUN)[A-Z]*,?\s*/, '');
    if ((m = S2.match(/^(\d{1,2})(?:ST|ND|RD|TH)?[\s-]*([A-Z]{3})[A-Z]*[\s,-]*(\d{4}|\d{2})\b/)) && MON[m[2]]) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + pad(MON[m[2]]) + '-' + pad(m[1]);
    if ((m = S2.match(/^([A-Z]{3})[A-Z]*\s+(\d{1,2}),?\s+(\d{4})/)) && MON[m[1]]) return m[3] + '-' + pad(MON[m[1]]) + '-' + pad(m[2]);
    return '';
  }
  const cell = (x, v) => { const isD = v instanceof Date; const t = isD ? '' : N(v); return { x, t, raw: isD ? '' : String(v ?? '').replace(/\u00a0/g, ' ').trim(), n: isD ? null : toNum(v), d: isD ? v : null }; };

  /* ---------- turning files into grids ---------- */
  function gridsFromWorkbook(XLSX, data) {
    const wb = XLSX.read(data, { type: 'array', cellDates: false, cellFormula: true, cellStyles: false, cellNF: true, cellHTML: false, bookVBA: false, sheetStubs: false, sheetRows: 3000 });
    return wb.SheetNames.map(name => {
      const ws = wb.Sheets[name]; const rows = [];
      if (ws['!ref']) { const R = XLSX.utils.decode_range(ws['!ref']); const maxR = Math.min(R.e.r, R.s.r + 3000), maxC = Math.min(R.e.c, 40);
        for (let r = R.s.r; r <= maxR; r++) { const row = [];
          for (let c = R.s.c; c <= maxC; c++) { const x = ws[XLSX.utils.encode_cell({ r, c })]; if (!x || x.v == null || x.v === '') continue;
            if (x.t === 'n' && x.z && XLSX.SSF.is_date(x.z)) { const p = XLSX.SSF.parse_date_code(x.v); if (p) { row.push({ x: c, t: '', n: null, d: null, ds: p.y + '-' + pad(p.m) + '-' + pad(p.d), fx: x.f || '' }); continue; } }
            if (x.t === 'e') continue;
            const v = x.t === 'n' ? x.v : (x.w != null && x.t !== 's' ? x.w : x.v); const cc = cell(c, v); if (cc.t || cc.n != null) row.push(cc); }
          rows[r - R.s.r] = row; }
        for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = []; }
      return { sheet: name, rows, tol: 0.5, hidden: !!(wb.Workbook && wb.Workbook.Sheets && (wb.Workbook.Sheets.find(s => s.name === name) || {}).Hidden) };
    });
  }
  async function gridsFromPdf(pdfjsLib, data) {
    const task = pdfjsLib.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false }); const doc = await task.promise; const rows = [];
    try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p); const tc = await page.getTextContent();
      const items = tc.items.filter(i => N(i.str)).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width || 0, s: i.str, h: Math.abs(i.transform[3]) || 8 }));
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      const lines = [];
      for (const it of items) { const L = lines.find(l => Math.abs(l.y - it.y) <= Math.max(2, it.h * 0.35)); if (L) L.items.push(it); else lines.push({ y: it.y, items: [it] }); }
      lines.sort((a, b) => b.y - a.y);
      for (const l of lines) {
        l.items.sort((a, b) => a.x - b.x); const cells = []; let cur = null;
        for (const it of l.items) { if (cur && it.x - (cur.x2) < Math.max(3.2, it.h * 0.45)) { cur.s += (it.x - cur.x2 > 0.6 ? ' ' : '') + it.s; cur.x2 = it.x + it.w; } else { cur = { x: it.x, x2: it.x + it.w, s: it.s }; cells.push(cur); } }
        rows.push(cells.map(c => cell(c.x, c.s)).filter(c => c.t));
      }
      rows.push([]); page.cleanup();
      if (p >= 12) break; // invoices are short; ignore long attachments
    }
    } finally { try { await doc.destroy(); } catch (e) { } try { await task.destroy(); } catch (e) { } }
    return [{ sheet: 'PDF', rows, tol: 28 }];
  }

  /* ---------- labels ---------- */
  const FIELDS = [
    ['no', /^(INVOICE|INVOICE NO|INVOICE NUMBER|INV NO|INVOICE #|INV #|PROFORMA INVOICE NO|PI NO|PI #|QUOTATION NO|DOCUMENT NO)$/],
    ['date', /^(DATE|INVOICE DATE|DATED|ISSUE DATE)$/],
    ['by', /^(INV BY|INVOICE BY|PREPARED BY|ISSUED BY|SALES PERSON|SALESMAN)$/],
    ['pol', /^(FOB POINT|F O B POINT|PORT OF LOADING|LOADING PORT|POL|FROM)$/],
    ['dest', /^(DESTINATION|COUNTRY OF DESTINATION|FINAL DESTINATION|DESTINATION COUNTRY)$/],
    ['pod', /^(PORT|PORT OF DISCHARGE|DISCHARGE PORT|DESTINATION PORT|POD)$/],
    ['shipBy', /^(SHIPPED IN \/ BY|SHIPPED BY|SHIPPED IN|SHIPMENT BY|SHIPPING METHOD|MODE OF SHIPMENT)$/],
    ['transit', /^(TRANSIT TIME|TRANSIT)$/],
    ['pay', /^(PAYMENT BY|PAYMENT METHOD|PAYMENT MODE)$/],
    ['terms', /^(PAYMENT TERMS|TERMS OF PAYMENT)$/],
    ['freight', /^(FREIGHT)$/],
    ['sales', /^(SALES|BRANCH|SALES BRANCH)$/],
    ['fx', /^(USD EXCH RATE|USD EXCHANGE RATE|EXCHANGE RATE|EXCH RATE|RATE)$/],
    ['cust', /^(CUSTOMER|CUSTOMER NAME|BUYER|BUYER NAME|CLIENT|CLIENT NAME|NAME|MESSRS)$/],
    ['addr', /^(ADDRESS|CUSTOMER ADDRESS|BUYER ADDRESS)$/],
    ['phone', /^(PHONE|TEL|TELEPHONE|MOBILE|CONTACT NO|CONTACT NUMBER|PHONE NO|TEL NO|CELL)$/],
    ['email', /^(EMAIL|E-MAIL|E MAIL|EMAIL ID)$/],
    ['contact', /^(CONTACT PERSON|ATTN|ATTENTION|CONTACT)$/],
    ['country', /^(COUNTRY)$/],
    ['ref', /^(YOUR REF|PO NO|PO|REFERENCE|REF)$/],
    ['fax', /^(FAX)$/],
  ];
  const fieldOf = t => { const l = LBL(t); for (const [k, re] of FIELDS) if (re.test(l)) return k; return null; };
  const SPEC = [
    ['make', /^(MAKE|BRAND|MAKER|MANUFACTURER)$/], ['model', /^(MODEL|MODEL NAME)$/], ['variant', /^(GRADE|VARIANT|TRIM)$/], ['year', /^(YEAR|MODEL YEAR|MFG YEAR|MANUFACTURE YEAR|REG YEAR)$/],
    ['fuel', /^(FUEL|FUEL TYPE)$/], ['body', /^(BODY|BODY TYPE|CABIN|BODY STYLE)$/], ['engine', /^(ENGINE CC|CC|ENGINE CAPACITY|DISPLACEMENT|ENGINE SIZE)$/],
    ['trans', /^(TRANSMISSION|GEAR|GEARBOX|TRANS)$/], ['color', /^(COLOR|COLOUR|EXTERIOR COLOR|EXTERIOR COLOUR)$/], ['vin', /^(CHASSIS|CHASSIS #|CHASSIS NO|CHASSIS NUMBER|VIN|VIN NO|VIN #|FRAME|FRAME NO|CHASSIS \/ VIN)$/],
    ['engineNo', /^(ENGINE #|ENGINE NO|ENGINE NUMBER|ENGINE)$/], ['mileage', /^(MILEAGE|KM|KMS|ODOMETER|KILOMETERS|KILOMETRES)$/], ['battery', /^(BATTERY CAPACITY|BATTERY|BATTERY TYPE|BATTERY SIZE)$/],
    ['drive', /^(DRIVE|DRIVE TYPE|DRIVETRAIN|WHEEL DRIVE)$/], ['steer', /^(STEERING|HANDLE)$/], ['hs', /^(HS CODE|HS)$/], ['seats', /^(SEATS|SEATING|SEATING CAPACITY)$/], ['cond', /^(CONDITION)$/],
  ];
  const specOf = t => { const l = LBL(t); for (const [k, re] of SPEC) if (re.test(l)) return k; return null; };
  const CHARGE_RE = /FREIGHT|SHIPPING|SHIPMENT|INSURANCE|INSPECTION|DOCUMENT|HANDLING|CLEARING|CLEARANCE|TRANSPORT|BANK CHARGE|COURIER|REGISTRATION|EXPORT PLATE|LOADING|STORAGE|PORT CHARGE|CERTIFICATE|RORO|CONTAINER|DHL|FUMIGATION|LASHING/i;
  const TOTAL_RE = /GRAND TOTAL|TOTAL\s*(C\s*&\s*F|C\s*N\s*F|CNF|CFR|CIF|FOB|EXW)|^TOTAL(\s*\(|\s*AMOUNT|\s*USD|\s*PRICE)?\s*(\(|$)|^NET TOTAL|^TOTAL DUE|^AMOUNT DUE/i;
  const isVehicleTitle = s => { const u = U(s); return /\b(19[89]\d|20[0-4]\d)\b/.test(u) && MAKES.some(m => new RegExp('\\b' + m.replace('-', '\\-') + '\\b').test(u)) || MAKES.some(m => u.startsWith(m + ' ')); };

  function splitSpecCell(t) { const m = N(t).match(/^([A-Za-z][A-Za-z .#\/()]{0,32}?)\s*[:：]\s*(.*)$/); if (!m) return null; const k = specOf(m[1]); return k ? { k, label: N(m[1]), v: N(m[2]) } : null; }
  function splitFieldCell(t) { const m = N(t).match(/^([A-Za-z][A-Za-z .#\/()-]{0,34}?)\s*[:：]\s*(.+)$/); if (!m) return null; const k = fieldOf(m[1]); return k ? { k, v: N(m[2]) } : null; }
  function parseTitle(s) {
    const o = {}; let u = U(s); let m;
    if ((m = u.match(/\b(19[89]\d|20[0-4]\d)\b/))) { o.year = m[1]; u = N(u.replace(m[0], ' ')); }
    const mk = MAKES.filter(x => new RegExp('(^|\\s)' + x.replace('-', '\\-') + '(\\s|$)').test(u)).sort((a, b) => b.length - a.length)[0];
    if (mk) { o.make = mk === 'MERCEDES' || mk === 'BENZ' ? 'MERCEDES-BENZ' : mk; u = N(u.replace(new RegExp('(^|\\s)' + mk.replace('-', '\\-') + '(\\s|$)'), ' ')); }
    if ((m = u.match(/\b(4X4|4X2|4WD|2WD|AWD)\b/))) { o.drive = m[1].replace('4WD', '4x4').replace('2WD', '4x2').toLowerCase().replace('awd', 'AWD'); }
    if (/\bDIESEL\b/.test(u)) o.fuel = 'Diesel'; else if (/\bPETROL|GASOLINE|BENZINE\b/.test(u)) o.fuel = 'Petrol'; else if (/\bHYBRID\b/.test(u)) o.fuel = 'Hybrid'; else if (/\bELECTRIC|\bEV\b/.test(u)) o.fuel = 'Electric';
    if (/\bBRAND NEW\b/.test(u)) { o.cond = 'Brand new'; u = N(u.replace(/\bBRAND NEW\b/, ' ')); } else if (/\bUSED\b/.test(u)) { o.cond = 'Used'; u = N(u.replace(/\bUSED\b/, ' ')); }
    if ((m = u.match(/\b(SMART CAB(IN)?|DOUBLE CAB(IN)?|SINGLE CAB(IN)?|EXTRA CAB(IN)?|SPACE CAB(IN)?|CAB CHASSIS)\b/))) o.body = m[1].charAt(0) + m[1].slice(1).toLowerCase().replace(/ cab$/, ' cabin');
    o.model = u; return o;
  }
  const titleCase = s => N(s).toLowerCase().replace(/\b([a-z])/g, c => c.toUpperCase());

  /* ---------- main parse ---------- */
  function parse(grid, opt = {}) {
    const rows = grid.rows, tol = grid.tol ?? 0.5, warn = [];
    const all = rows.flat().map(c => c.t).join(' \n ');
    const AU = all.toUpperCase();
    const F = {}; const fieldCells = {};
    // header labels: first occurrence wins, only above the items table
    let itemsRow = rows.findIndex(r => r.some(c => /DESCRIPTION/i.test(c.t) && !/:/.test(c.t)) && (r.some(c => /TOTAL|PRICE|AMOUNT|QTY|QUANTITY/i.test(c.t)) || r.some(c => /VEHICLE DESCRIPTION/i.test(c.t))));
    const headEnd = itemsRow < 0 ? rows.length : itemsRow;
    for (let r = 0; r < headEnd; r++) {
      const row = rows[r];
      for (let i = 0; i < row.length; i++) {
        const c = row[i]; if (!c.t) continue;
        const k = fieldOf(c.t); if (!k) continue; let val = null;
        const nx = row[i + 1]; if (nx && !fieldOf(nx.t) && !(nx.t && /^(TO|SHIP TO|BILL TO)$/i.test(nx.t))) { val = nx; i++; }
        if (val && F[k] == null) { F[k] = val; fieldCells[k] = c; }
        else if (!val && F[k] == null && k === 'cust') fieldCells.custHdr = { r, c };
      }
    }
    for (let r = 0; r < headEnd; r++) for (const c of rows[r]) { if (!c.t || fieldOf(c.t)) continue; const sp = splitFieldCell(c.t); if (sp && F[sp.k] == null && !/\bWHATSAPP|FACEBOOK|DIVISION\b/i.test(c.t)) { F[sp.k] = { t: sp.v.split(/\s{2,}/)[0], n: toNum(sp.v), d: null, x: c.x }; fieldCells[sp.k] = c; } }
    const txt = k => F[k] ? (F[k].t || (F[k].n != null ? String(F[k].n) : '')) : '';
    const clean = s => NA(s) ? '' : N(s);
    // TO / SHIP TO blocks (newer layout) or BILL TO header with lines below
    const block = (re) => {
      for (let r = 0; r < headEnd; r++) { const c = rows[r].find(x => re.test(LBL(x.t))); if (!c) continue; const lines = [];
        for (let k = r + 1; k < Math.min(headEnd, r + 9); k++) { const row = rows[k]; const v = row.filter(x => Math.abs(x.x - c.x) <= tol).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0]; if (!v) { if (lines.length) break; else continue; } const t = v.t || (v.n != null ? String(v.n) : ''); if (fieldOf(t) || /DESCRIPTION|^NO$/i.test(t)) break; lines.push(t); }
        return lines; } return null; };
    const toLines = block(/^(TO|BILL TO|SOLD TO|CUSTOMER DETAILS|BUYER)$/) || (fieldCells.custHdr ? block(/^(CUSTOMER|BUYER|CUSTOMER NAME)$/) : null);
    const shipLines = block(/^(SHIP TO|CONSIGNEE|DELIVER TO)$/);
    const parseLines = L => { const o = { name: '', company: '', addr: [], phone: '', email: '' }; (L || []).forEach((l, i) => { if (/@/.test(l) && !o.email) o.email = l.toLowerCase(); else if (/^[+(]?\d[\d\s\-()+\/]{6,}$/.test(l) && !o.phone) o.phone = l; else if (!o.name) o.name = l; else if (i === 1 && /\b(LTD|LLC|L\.L\.C|INC|CORP|CO\.?|COMPANY|SOLUTIONS|TRADING|ENTERPRISES?|SPARES|MOTORS|AUTO|GROUP|LIMITED|SARL|GMBH|PTY|IMPORT|EXPORT)\b/i.test(l)) o.company = l; else o.addr.push(l); }); return o; };
    const to = parseLines(toLines), sh = parseLines(shipLines);
    const name = clean(txt('cust')) || to.name;
    const dest = clean(txt('dest')), pod = clean(txt('pod'));
    let addr = clean(txt('addr')) || to.addr.join('\n');
    // items
    const items = []; let veh = null, grand = null, grandLbl = '', stop = rows.length;
    const start = itemsRow < 0 ? headEnd : itemsRow + 1;
    for (let r = start; r < rows.length; r++) { const row = rows[r]; if (row.some(c => c.t && TOTAL_RE.test(N(c.t)))) { stop = r; break; } if (row.some(c => /^(BANK|BANK NAME|BANK DETAILS)\b/i.test(c.t) && !/CHARGE/i.test(c.t))) { stop = r; break; } }
    const newVeh = (o) => { veh = { kind: 'vehicle', make: '', model: '', variant: '', year: '', cond: '', fuel: '', body: '', engine: '', trans: '', drive: '', steer: '', color: '', battery: '', vin: '', engineNo: '', mileage: '', hs: '', qty: 1, price: '', extra: '', ...o }; items.push(veh); return veh; };
    const applySpec = (k, v, label) => {
      if (!v) return; if (!veh) newVeh({});
      if (k === 'make') { const t = parseTitle(v); if (!veh.make) veh.make = t.make || U(v).split(' ')[0]; if (!veh.model) veh.model = t.make ? t.model : U(v).split(' ').slice(1).join(' '); return; }
      if (k === 'model') { const t = parseTitle(v); if (t.cond && !veh.cond) veh.cond = t.cond; if (t.year && !veh.year) veh.year = t.year; if (t.drive && !veh.drive) veh.drive = t.drive; const rest = N(U(v).replace(/\bBRAND NEW\b|\bUSED\b/g, '').replace(/\b(19[89]\d|20[0-4]\d)\b/, '')); if (rest) { if (!veh.model) veh.model = rest; else if (!veh.variant && !rest.split(' ').every(w => U(veh.model).split(' ').includes(w))) veh.variant = rest; } return; }
      if (k === 'battery') { const n = toNum(v); veh.battery = N((veh.battery ? veh.battery + ' · ' : '') + (n != null ? n + ' kWh' : titleCase(v))); return; }
      if (k === 'engine') { const n = toNum(String(v).replace(/\s*CC$/i, '')); veh.engine = n != null ? String(n) : v; return; }
      if (k === 'vin' || k === 'engineNo') { veh[k] = N((veh[k] ? veh[k] + '\n' : '') + U(v)); return; }
      if (k === 'seats') { veh.extra = N(veh.extra ? veh.extra + '\n' : '') + 'Seats: ' + v; return; }
      if (k === 'cond') { veh.cond = /NEW/i.test(v) ? 'Brand new' : titleCase(v); return; }
      if (k === 'trans') { veh.trans = /^AUTO/i.test(v) && !/SPEED/i.test(v) ? 'Automatic' : /^MANUAL$/i.test(v) ? 'Manual' : titleCase(v).replace(/(\d) Speed/, '$1-speed'); return; }
      if (['fuel', 'body', 'color'].includes(k)) { veh[k] = titleCase(v); return; }
      if (k === 'drive') { veh.drive = U(v).replace('4WD', '4x4').replace('2WD', '4x2').replace('X', 'x'); return; }
      veh[k] = k === 'year' ? (String(v).match(/\d{4}/) || [v])[0] : v;
    };
    let textMinX = Infinity; for (let r = start; r < stop; r++) for (const c of rows[r]) if (c.t && c.n == null) textMinX = Math.min(textMinX, c.x);
    for (let r = start; r < stop; r++) {
      const row = rows[r]; if (!row.length) continue;
      const firstTextIdx = row.findIndex(c => c.t && c.n == null);
      if (firstTextIdx < 0) { // a row with only numbers (merged cells in PDFs): amounts for the line above
        const ns = row.filter(c => c.n != null && c.x > textMinX + tol).map(c => c.n); if (!ns.length) continue;
        const target = [...items].reverse().find(i => i.price === '' || i.price == null); if (!target) continue;
        let q = 1, u = ns[ns.length - 1]; if (ns.length >= 3) { q = ns[ns.length - 3]; u = ns[ns.length - 2]; } else if (ns.length === 2) { q = Number.isInteger(ns[0]) && ns[0] <= 200 ? ns[0] : 1; u = ns.length === 2 && q === ns[0] ? ns[1] : ns[0]; }
        target.qty = q || 1; target.price = u; continue; }
      const tcell = row[firstTextIdx];
      let after = row.slice(firstTextIdx + 1);
      const sp = splitSpecCell(tcell.t);
      let specK = null, specV = '', specLbl = '';
      if (sp) { specK = sp.k; specV = sp.v; specLbl = sp.label; if (!specV && after.length) { const v = after[0]; specV = v.t || (v.n != null ? String(v.n) : ''); after = after.slice(1); } }
      else { const k = specOf(tcell.t); if (k && /[:#]\s*$|^[A-Z .#\/()]+$/.test(tcell.t) && after.length) { specK = k; specLbl = N(tcell.t).replace(/[:]\s*$/, ''); const v = after[0]; specV = v.t || (v.n != null ? String(v.n) : ''); after = after.slice(1); } else if (k && /:\s*$/.test(tcell.t)) { specK = k; specLbl = N(tcell.t); } }
      const texts = after.filter(c => c.t && c.n == null).map(c => c.t);
      const nums = after.filter(c => c.n != null).map(c => c.n);
      let qty = 1, unit = null, total = null;
      if (nums.length >= 3) { qty = nums[nums.length - 3]; unit = nums[nums.length - 2]; total = nums[nums.length - 1]; }
      else if (nums.length === 2) { if (Number.isInteger(nums[0]) && nums[0] > 0 && nums[0] <= 200 && nums[1] >= nums[0]) { qty = nums[0]; total = nums[1]; unit = total / qty; } else { unit = nums[0]; total = nums[1]; qty = unit ? Math.round(total / unit) || 1 : 1; } }
      else if (nums.length === 1) { total = nums[0]; unit = total; qty = 1; }
      if (!(qty > 0)) qty = 1;
      if (specK) {
        if (specK === 'make' && total != null && (!veh || veh.price !== '')) newVeh({});
        applySpec(specK, specV, specLbl);
        if (total != null) { if (veh.price === '' || veh.price == null) { veh.price = unit; veh.qty = qty; } else { items.push({ kind: 'acc', desc: titleCase(specLbl + ': ' + specV) || 'Additional item', qty, price: unit, _vehRef: veh }); warn.push('An amount was written on a spec line (' + specLbl + '); imported as an extra line.'); } }
        continue;
      }
      const desc = N([tcell.t, ...texts].join(' '));
      if (/^(NOTE|NOTES|REMARKS?|AMOUNT|PAYMENT TERMS)\b/i.test(desc)) continue;
      if (total == null) {
        if (isVehicleTitle(desc)) { const t = parseTitle(desc); newVeh({ ...t, model: t.model }); veh.price = ''; }
        else if (veh && desc.length < 90) veh.extra = N(veh.extra ? veh.extra + '\n' : '') + titleCase(desc);
        continue;
      }
      if (/DISCOUNT/i.test(desc)) { items.push({ kind: 'disc', desc: titleCase(desc), qty: 1, price: Math.abs(total) }); continue; }
      if (CHARGE_RE.test(desc) && !isVehicleTitle(desc)) { items.push({ kind: 'charge', desc: titleCase(desc), qty, price: unit }); continue; }
      if (isVehicleTitle(desc) || !veh) { const t = parseTitle(desc); newVeh({ ...t, qty, price: unit }); continue; }
      items.push({ kind: 'acc', desc: titleCase(desc), qty, price: unit, _vehRef: veh });
    }
    // grand total + incoterm + currency
    for (let r = stop; r < rows.length && r < stop + 6; r++) { const row = rows[r]; const i = row.findIndex(c => c.t && TOTAL_RE.test(N(c.t))); if (i < 0) continue; const nx = row.slice(i + 1).find(c => c.n != null); if (nx && grand == null) { grand = nx.n; grandLbl = row[i].t; } }
    const GL = U(grandLbl);
    let incoterm = /CFR/.test(GL) ? 'CFR' : /C\s*&\s*F|C\s*N\s*F/.test(GL) ? 'CNF' : /CIF/.test(GL) ? 'CIF' : /FOB/.test(GL) ? 'FOB' : /EXW/.test(GL) ? 'EXW' : '';
    if (!incoterm) incoterm = /\bCFR\b/.test(AU) ? 'CFR' : /\bC\s*&\s*F\b|\bCNF\b/.test(AU) ? 'CNF' : /\bCIF\b/.test(AU) ? 'CIF' : items.some(i => i.kind === 'charge' && /FREIGHT|SHIPPING/i.test(i.desc)) ? 'CNF' : 'FOB';
    const curM = GL.match(/\b(USD|AED|THB|EUR|GBP|SAR|JPY|SGD|AUD)\b/) || AU.match(/TOTAL[^\n]{0,30}\((USD|AED|THB|EUR|GBP|SAR|JPY)\)/);
    const currency = curM ? curM[1] : 'USD';
    // company + type
    const co = /RONI MOTORS|PACE MOTORS/.test(AU) ? 'roni' : /\bSIAM\b/.test(AU) ? 'siam' : (opt.defaultCo || 'siam');
    const type = /PROFORMA/.test(AU) ? 'PI' : /COMMERCIAL INVOICE/.test(AU) ? 'CI' : /TAX INVOICE/.test(AU) ? 'TI' : /QUOTATION/.test(AU) ? 'QT' : 'SI';
    // number
    let rawNo = F.no ? (F.no.t || (F.no.n != null ? String(F.no.n) : '')) : '';
    let no = rawNo, title = '';
    const m = N(rawNo).match(/^([A-Z]{0,5}[-\/]?\d{1,4}[-\/]\d{1,6}(?:[-\/]\d{1,6})?)\s+(.+)$/i);
    if (m) { no = m[1]; title = m[2]; }
    const templ = !name || !items.length;
    const dateFormula = !!(F.date && F.date.fx && /TODAY|NOW/i.test(F.date.fx));
    if (/^0*\d{1,2}$/.test(N(rawNo))) warn.push('Invoice number ' + N(rawNo) + ' is not unique (template number).');
    if (!N(no)) warn.push('No invoice number found.');
    if (!name) warn.push('No customer name found.');
    let date = toDate(F.date); if (!date) warn.push('No date found.');
    // link accessories
    let vi = 0; const out = items.map(it => ({ ...it }));
    out.forEach(it => { if (it.kind === 'vehicle') it.id = 'v' + (++vi) + Math.random().toString(36).slice(2, 6); });
    out.forEach((it, i) => { if (it._vehRef) { const k = items.indexOf(it._vehRef); it.parent = out[k] && out[k].id; delete it._vehRef; } if (!it.id) it.id = 'i' + i + Math.random().toString(36).slice(2, 6); });
    const sum = out.reduce((s, i) => s + (i.kind === 'disc' ? -Math.abs(+i.price || 0) : (+i.qty || 0) * (+i.price || 0)), 0);
    if (grand != null && Math.abs(sum - grand) > 0.6) warn.push(`Lines add up to ${sum.toFixed(2)} but the file says ${grand.toFixed ? grand.toFixed(2) : grand}.`);
    const fx = F.fx && F.fx.n && F.fx.n > 1 ? F.fx.n : '';
    const country = clean(txt('country')) || titleCase(dest);
    if (addr && dest && U(addr).endsWith(U(dest)) === false && !U(addr).includes(U(dest))) { /* keep as is */ }
    const sameShip = !shipLines || !sh.name || U(sh.name) === U(name);
    // issuer: the company printed at the top, before the title / first labels
    const COMPANY_RE = /\b(CO\.?,?\s*LTD|COMPANY|LIMITED|L\.?\s?L\.?\s?C|LLC|TRADING|MOTORS?|AUTOMOBILES?|INC\.?|CORP(ORATION)?|FZ-?E|FZCO|FZ-LLC|ENTERPRISES?|INTERNATIONAL|GROUP|PTE|PTY|K\.?K\.?|GMBH|SARL)\b/i;
    let titleRow = rows.findIndex((r, i) => i < 15 && r.some(c => /^(PROFORMA|COMMERCIAL|TAX|SALES)?\s*INVOICE$|^QUOTATION$/i.test(N(c.t))));
    const hdrEnd = Math.min(headEnd, titleRow > 0 ? titleRow : 8, 10);
    const hdrTexts = rows.slice(0, Math.max(hdrEnd, 1)).flat().map(c => N(c.t)).filter(Boolean);
    let issuer = hdrTexts.find(t => COMPANY_RE.test(t) && !/@|WHATSAPP|FACEBOOK|TEL|PHONE|OFFICE|MOO|SOI|ROAD|STREET|P\.?O\.?\s*BOX/i.test(t) && t.length < 90) || '';
    if (!issuer && F.by && COMPANY_RE.test(txt('by'))) issuer = txt('by');
    const headerText = [...hdrTexts, txt('by')].join(' | ');
    // bank accounts printed under the totals
    const banks = []; let cur = null; const BL = [['bank', /^(BANK NAME|NAME OF BANK|BANK)$/], ['branch', /^(BRANCH|BANK BRANCH)$/], ['name', /^(ACCOUNT NAME|ACC NAME|A\/C NAME|BENEFICIARY|BENEFICIARY NAME)$/], ['type', /^(ACCOUNT TYPE|A\/C TYPE|TYPE)$/], ['acc', /^(ACCOUNT NO|ACCOUNT NUMBER|ACC NO|A\/C NO|ACCOUNT #|ACCOUNT)$/], ['iban', /^(IBAN|IBAN NO)$/], ['swift', /^(BANK SWIFT CODE|SWIFT CODE|SWIFT|SWIFT \/ BIC|BIC|SWIFT\/BIC)$/], ['addr', /^(ADDRESS|BANK ADDRESS)$/], ['extra', /^(CUSTOMER ID|ROUTING NO|SORT CODE)$/]];
    const bankKey = t => { const l = LBL(t); for (const [k, re] of BL) if (re.test(l)) return k; return null; };
    let pendingLabel = '';
    for (let r = Math.max(stop, start); r < rows.length; r++) {
      const row = rows[r]; if (!row.length) continue; const t0 = N(row[0].t || (row[0].n != null ? String(row[0].n) : '')); const r0 = row[0].raw || t0;
      if (/ACCOUNT FOR|TRANSFERS?$|^(USD|AED|THB|EUR) ACCOUNT/i.test(t0) && row.length === 1) { pendingLabel = titleCase(t0); if (cur && (cur.acc || cur.iban)) { banks.push(cur); cur = null; } continue; }
      let k = null, v = '';
      const m = r0.match(/^([A-Za-z][A-Za-z .\/#()]{1,28}?)\s*(?::|\.\s{2,}|\s{2,}|\t)\s*[.:]?\s*(.+)$/);
      if (m && bankKey(m[1])) { k = bankKey(m[1]); v = m[2]; } else if (bankKey(t0) && row[1]) { k = bankKey(t0); v = row[1].t || (row[1].n != null ? String(Math.round(row[1].n)) : ''); }
      if (!k) continue; v = N(String(v).replace(/^[.:\s]+/, '')); if (!v || NA(v)) continue;
      if (k === 'addr' && !cur) continue;
      if (k === 'bank' && cur && cur.bank) { if (cur.acc || cur.iban) banks.push(cur); cur = null; }
      if (!cur) { cur = { label: pendingLabel, bank: '', branch: '', name: '', type: '', acc: '', iban: '', swift: '', addr: '', extra: '' }; pendingLabel = ''; }
      if (k === 'extra') cur.extra = N((cur.extra ? cur.extra + ' · ' : '') + N(t0.split(/\s{2,}|:/)[0]) + ': ' + v); else if (!cur[k]) cur[k] = k === 'iban' || k === 'swift' ? v.replace(/\s+/g, '').toUpperCase() : v;
    }
    if (cur && (cur.acc || cur.iban)) banks.push(cur);
    const inv = {
      co, type, no: N(no), date, currency, incoterm, mark: 'ORIGINAL',
      preparedBy: clean(txt('by')), branch: clean(txt('sales')), ref: clean(txt('ref')), fxRate: fx, fxCur: fx ? 'THB' : '',
      billTo: { name: N(name), company: clean(to.company), contact: clean(txt('contact')), addr: addr, country, phone: clean(txt('phone')) || to.phone, email: (clean(txt('email')) || to.email || '').toLowerCase(), taxId: '' },
      cons: sameShip ? { same: true, name: '', addr: '', phone: '' } : { same: false, name: sh.name, addr: [sh.company, ...sh.addr].filter(Boolean).join('\n'), phone: sh.phone },
      notify: { on: false, text: '' },
      ship: { pol: titleCase(clean(txt('pol'))), dest: titleCase(dest), pod: titleCase(pod), by: clean(txt('shipBy')), freight: /PREPAID/i.test(txt('freight')) ? 'Prepaid' : /COLLECT/i.test(txt('freight')) ? 'Collect' : '', vessel: '', etd: '', transit: clean(txt('transit')), bl: '', pay: clean(txt('pay')) },
      oldBanks: banks, items: out, vatRate: 0, advance: '', terms: clean(txt('terms')), remarks: title ? 'Old reference: ' + title : '', notes: {}, stamp: true, buyerSign: false,
      importTotal: grand,
    };
    if (inv.ship.transit && /^\d+(\s*-\s*\d+)?$/.test(inv.ship.transit)) inv.ship.transit += ' days';
    const score = (name ? 2 : 0) + (no ? 1 : 0) + (date ? 1 : 0) + (out.length ? 2 : 0) + (grand != null ? 1 : 0);
    return { inv, warnings: warn, template: templ, score, sum, grand, issuer: N(issuer), headerText, dateFormula };
  }

  const api = { gridsFromWorkbook, gridsFromPdf, parse, parseTitle, MAKES, toDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ImportParser = api;
})(typeof self !== 'undefined' ? self : this);
