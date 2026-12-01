/* SIAM Invoice Portal — invoice engine: data model, maths, security seal, A4 rendering with pagination. */
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
export const clone = o => JSON.parse(JSON.stringify(o ?? null));
export const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
export const setP = (o, p, v) => { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null) a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; };
export const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isFinite(n) ? n : 0; };
export const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
const pad = n => String(n).padStart(2, '0');
export const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fdate = s => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return y && m && d ? `${d} ${MON[m - 1]} ${y}` : s; };
export const ddmmyyyy = s => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-'); return d && m && y ? `${d}/${m}/${y}` : s; };
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(y, m - 1, d + n); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); };
const dec = c => c === 'JPY' ? 0 : 2;
export const fmt = (v, c) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: dec(c), maximumFractionDigits: dec(c) });
export const safeColor = (c, d) => /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : d;

/* ---------- SHA-256 / HMAC ---------- */
const utf8 = s => new TextEncoder().encode(s);
const KK = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
export function sha256(bytes) {
  const l = bytes.length, bl = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(bl); m.set(bytes); m[l] = 0x80;
  const bits = l * 8; for (let i = 0; i < 4; i++) m[bl - 1 - i] = (bits >>> (8 * i)) & 255; m[bl - 5] = Math.floor(bits / 4294967296) & 255;
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]; const w = new Uint32Array(64);
  for (let o = 0; o < bl; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o + i * 4] << 24) | (m[o + i * 4 + 1] << 16) | (m[o + i * 4 + 2] << 8) | m[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3); const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) { const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7)); const ch = (e & f) ^ (~e & g); const t1 = (hh + S1 + ch + KK[i] + w[i]) | 0; const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10)); const mj = (a & b) ^ (a & c) ^ (b & c); const t2 = (S0 + mj) | 0; hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
    h = [(h[0] + a) | 0, (h[1] + b) | 0, (h[2] + c) | 0, (h[3] + d) | 0, (h[4] + e) | 0, (h[5] + f) | 0, (h[6] + g) | 0, (h[7] + hh) | 0];
  }
  const out = new Uint8Array(32); h.forEach((v, i) => { out[i * 4] = v >>> 24; out[i * 4 + 1] = (v >>> 16) & 255; out[i * 4 + 2] = (v >>> 8) & 255; out[i * 4 + 3] = v & 255; }); return out;
}
export function hmac(key, msg) { let k = utf8(key); if (k.length > 64) k = sha256(k); const kp = new Uint8Array(64); kp.set(k); const ip = new Uint8Array(64), op = new Uint8Array(64); for (let i = 0; i < 64; i++) { ip[i] = kp[i] ^ 0x36; op[i] = kp[i] ^ 0x5c; } const mb = utf8(msg); const a = new Uint8Array(64 + mb.length); a.set(ip); a.set(mb, 64); const inner = sha256(a); const b = new Uint8Array(96); b.set(op); b.set(inner, 64); return sha256(b); }
export const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
export const unhex = s => { const o = new Uint8Array((s || '').length / 2); for (let i = 0; i < o.length; i++) o[i] = parseInt(s.substr(i * 2, 2), 16); return o; };
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function b32(bytes, n) { let bits = ''; for (const x of bytes) bits += x.toString(2).padStart(8, '0'); let s = ''; for (let i = 0; i < n; i++) s += B32[parseInt(bits.substr(i * 5, 5), 2)]; return s; }
export const keyFp = k => k ? b32(sha256(utf8('fp|' + k)), 4) : '';

/* ---------- words ---------- */
const ONES = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
const TENS = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];
function w3(n) { let s = ''; if (n >= 100) { s += ONES[Math.floor(n / 100)] + ' HUNDRED'; n %= 100; if (n) s += ' AND '; } if (n >= 20) { s += TENS[Math.floor(n / 10)]; if (n % 10) s += '-' + ONES[n % 10]; } else if (n) s += ONES[n]; return s; }
function words(n) { if (n === 0) return 'ZERO'; const sc = ['', ' THOUSAND', ' MILLION', ' BILLION']; let i = 0, out = []; while (n > 0) { const c = n % 1000; if (c) out.unshift(w3(c) + sc[i]); n = Math.floor(n / 1000); i++; } return out.join(' '); }
export const CUR = { USD: ['US DOLLARS', 'CENTS'], AED: ['UAE DIRHAMS', 'FILS'], THB: ['THAI BAHT', 'SATANG'], EUR: ['EUROS', 'CENTS'], GBP: ['POUNDS STERLING', 'PENCE'], SAR: ['SAUDI RIYALS', 'HALALAS'], SGD: ['SINGAPORE DOLLARS', 'CENTS'], AUD: ['AUSTRALIAN DOLLARS', 'CENTS'], JPY: ['JAPANESE YEN', ''], GYD: ['GUYANESE DOLLARS', 'CENTS'], PHP: ['PHILIPPINE PESOS', 'CENTAVOS'] };
export function amountWords(v, c) { const neg = v < 0; v = Math.abs(v); const [maj, min] = CUR[c] || [c, 'CENTS']; const i = Math.floor(v + 1e-9); const f = Math.round((v - i) * 100); return (neg ? 'MINUS ' : '') + maj + ' ' + words(i) + (min && f ? ' AND ' + words(f) + ' ' + min : '') + ' ONLY'; }

/* ---------- reference data ---------- */
export const DOCS = { PI: { t: 'Proforma Invoice', valid: 1, sign: 1 }, CI: { t: 'Commercial Invoice' }, SI: { t: 'Sales Invoice' }, TI: { t: 'Tax Invoice', vat: 1 }, QT: { t: 'Quotation', valid: 1, sign: 1 } };
export const INCO = ['CNF', 'CFR', 'CIF', 'FOB', 'EXW'];
// Freight on the invoice means the seller pays the sea freight, so FOB / EXW no longer fit: only CFR / CNF (or CIF with insurance).
export const hasFreight = inv => (inv.items || []).some(i => i.kind === 'charge' && /freight|shipping|ocean|sea\s*fr/i.test(i.desc || ''));
export const hasInsurance = inv => (inv.items || []).some(i => i.kind === 'charge' && /insurance/i.test(i.desc || ''));
export const incoOpts = inv => hasFreight(inv) ? ['CFR', 'CNF', ...(hasInsurance(inv) || inv.incoterm === 'CIF' ? ['CIF'] : [])] : INCO;
export function syncInco(inv) {
  if (!inv || inv.status !== 'draft') return false;
  if (hasFreight(inv)) { if (!['CFR', 'CNF', 'CIF'].includes(inv.incoterm)) { inv.incoPrev = inv.incoterm; inv.incoterm = 'CFR'; return true; } return false; }
  if (inv.incoPrev && ['CFR', 'CNF'].includes(inv.incoterm)) { inv.incoterm = inv.incoPrev; delete inv.incoPrev; return true; }
  return false;
}
export const LISTS = {
  make: ['TOYOTA', 'ISUZU', 'FORD', 'NISSAN', 'MITSUBISHI', 'MAZDA', 'HONDA', 'SUZUKI', 'BYD', 'MG', 'HYUNDAI', 'KIA', 'LEXUS', 'MERCEDES-BENZ', 'BMW', 'CHEVROLET', 'HINO'],
  fuel: ['Diesel', 'Petrol', 'Hybrid', 'Plug-in hybrid', 'Electric', 'LPG'],
  body: ['Double cabin', 'Single cabin', 'Smart cabin', 'Extra / space cabin', 'SUV', 'Sedan', 'Hatchback', 'Van', 'Minibus', 'Truck', 'Cab chassis'],
  trans: ['Automatic (A/T)', 'Manual (M/T)'],
  color: ['Pearl White Crystal', 'Super White', 'Silver Metallic', 'Grey Metallic', 'Attitude Black', 'Emotional Red', 'Oxide Bronze', 'Dark Blue'],
  charge: ['Freight / shipping to destination port', 'Marine insurance', 'Pre-shipment inspection', 'Export documentation & certificate', 'Inland transport to port', 'Port handling & loading', 'Container stuffing & lashing', 'Registration & export plates', 'Courier of original documents', 'Bank charges'],
  by: ['RORO', 'Container 20ft', 'Container 40ft HC', 'Shared container', 'Air freight', 'Land / truck', 'Self-drive / local delivery'],
  pay: ['T.T. (Telegraphic Transfer)', 'T.T. — advance', 'Letter of Credit (L/C) at sight', 'Cash', 'Cheque'],
};
export const TERMS = ['50% advance payment by T.T. to confirm the order; remaining 50% when the draft B/L is sent.', '100% advance payment by T.T. before shipment.', '50% advance by T.T. to confirm the order; balance 50% before shipment.', '30% advance by T.T. to confirm the order; balance 70% against copy of Bill of Lading.', 'Full payment against copy of Bill of Lading.', 'Payment by irrevocable Letter of Credit at sight.'];
export const NOTES = [
  { id: 'pay', t: 'Payment', x: 'All payments must be made by telegraphic transfer to the bank account printed on this {doc} only, quoting the {doc} number as reference. {company} never changes its bank details by e-mail, WhatsApp or phone. If you receive such a request, call us on {phone} before paying.', d: 1 },
  { id: 'valid', t: 'Validity', x: 'This {doc} is valid for {validity} days from its date. Vehicles are offered subject to prior sale and are reserved only once the advance payment has been received in our account.', d: 1, only: ['PI', 'QT'] },
  { id: 'price', t: 'Prices', x: 'Prices are in {currency} on {incoterm} terms as stated above.', d: 1 },
  { id: 'bankfee', t: 'Bank charges', x: 'All bank charges, including intermediary (correspondent) bank fees, are for the buyer\'s account; the amount received must equal the invoice amount. For international transfers please add USD 50 to cover intermediary bank fees.', d: 1 },
  { id: 'fx', t: 'Exchange rate', x: 'Prices are based on the exchange rate shown on this {doc} ({fx}). If the rate changes before full payment is received, the buyer pays the difference.', d: 1, need: 'fx' },
  { id: 'freight', t: 'Freight rates', x: 'Freight and shipping-line charges can change without notice before the vehicle is loaded. Any increase is payable by the buyer.', d: 1 },
  { id: 'dep', t: 'Advance payment', x: 'The advance secures the vehicle and the shipping booking. It is non-refundable once the vehicle has been reserved, purchased or booked for shipment on the buyer\'s behalf.', d: 1 },
  { id: 'title', t: 'Ownership & documents', x: 'Ownership of the goods remains with {company} until this {doc} is paid in full. The original Bill of Lading, export certificate and other shipping documents are released only after full payment.', d: 1 },
  { id: 'ship', t: 'Shipment', x: 'Shipping schedules and transit times are estimates given by the shipping line. {company} is not liable for delays caused by vessel schedules, port congestion, transhipment, customs inspection, weather or other events beyond our control.', d: 1 },
  { id: 'import', t: 'Import rules & duties', x: 'The buyer is responsible for complying with the import rules of the destination country (vehicle age, steering side, emissions, homologation) and for all import duties, taxes, clearance, port, storage and demurrage charges at destination.', d: 1 },
  { id: 'cond', t: 'Condition', x: 'Brand-new vehicles are supplied to manufacturer specification; specifications and colours may change without notice from the manufacturer. Used vehicles are sold as is, where is, in the condition inspected or described, without warranty unless agreed in writing. Mileage is as shown on the odometer at the time of sale.', d: 1 },
  { id: 'ident', t: 'Identification', x: 'Chassis (VIN) and engine numbers are as recorded on the vehicle and the export documents. Please check every detail on this {doc} and tell us of any discrepancy within 48 hours of receipt.', d: 1 },
  { id: 'ins', t: 'Insurance & risk', x: 'Marine insurance is not included unless it is shown as a line on this {doc}. Risk passes to the buyer as defined by the {incoterm} terms stated above.', d: 1 },
  { id: 'acc', t: 'Accessories', x: 'Accessories are supplied and fitted exactly as listed. Items not listed on this {doc} are not included in the price.', d: 1 },
  { id: 'cancel', t: 'Cancellation', x: 'Cancellation after payment is subject to costs already incurred by {company}, including purchase, inland transport, storage and shipping-line cancellation fees.', d: 0 },
  { id: 'law', t: 'Governing law', x: 'This {doc} is governed by the laws of {jurisdiction}, whose courts have jurisdiction over any dispute.', d: 1 },
  { id: 'auth', t: 'Authenticity', x: 'This document carries a unique security code and QR seal registered with {company}; any alteration makes it void. Scan the QR code with your phone camera to confirm it is genuine, or contact us on {phone} or {email}.', d: 1 },
];
export const FX0 = { USD: 1, AED: 3.6725, THB: 34.4, EUR: 0.92, GBP: 0.79, SAR: 3.75, SGD: 1.35, AUD: 1.53, JPY: 150, GYD: 209, PHP: 58 };
export function defaultSettings() {
  return {
    co: {
      roni: { key: 'roni', short: 'Roni Motors', legal: 'RONI MOTORS (THAILAND) CO., LTD.', addr: '499/9 Moo 13, Soi King Kaeo 25/1, Racha Thewa, Bang Phli\nSamut Prakan 10540, Thailand', phone: '+66 64 715 5677', email: '4x4pickupsbkk@gmail.com', web: '', contact2: '', taxLabel: 'Tax ID', taxId: '', reg: '', prefix: 'RM', fxCur: 'THB', color: '#141414', accent: '#b8893a', mono: 'R', aliases: 'RONI MOTORS\nPACE MOTORS', city: 'BANGKOK · THAILAND', country: 'Thailand', jurisdiction: 'the Kingdom of Thailand', fob: 'Bangkok', fobCountry: 'Thailand', preparedBy: '', signatory: 'Authorised Signatory', book: 'main', logo: 'asset:roniLogo', stamp: 'asset:roniStamp', bank: 'scb', order: 1,
        banks: [{ id: 'scb', label: 'SCB · USD account', bank: 'The Siam Commercial Bank Public Company Limited', branch: '0347 King Kaeo Road (On Nut)', name: 'RONI MOTORS (THAILAND) CO., LTD.', type: 'USD account', acc: '347-200093-6-840', iban: '', swift: 'SICOTHBK', addr: '123 Moo 12, King Kaeo Rd, Racha Thewa, Samut Prakan 10540, Thailand', extra: '' },
        { id: 'scbthb', label: 'SCB · THB savings', bank: 'The Siam Commercial Bank Public Company Limited', branch: 'King Kaeo', name: 'RONI MOTORS (THAILAND) CO., LTD.', type: 'Savings account (THB)', acc: '200-2-27148-9', iban: '', swift: 'SICOTHBK', addr: '123 Moo 12, King Kaeo Rd, Racha Thewa, Samut Prakan 10540, Thailand', extra: '' }] },
      siam: { key: 'siam', short: 'SIAM', legal: 'SIAM B K K INTERNATIONAL GENERAL TRADING L.L.C', addr: 'Office 43-44, owned by Dubai Municipality\nAl Fahidi, Bur Dubai, Dubai, United Arab Emirates', phone: '+66 64 715 5677', email: '4x4pickupsbkk@gmail.com', web: '', contact2: 'WhatsApp vehicle export: +66 64 715 5677  ·  WhatsApp auto parts export: +66 94 631 8808', taxLabel: 'TRN', taxId: '', reg: '', prefix: 'SB', fxCur: 'AED', color: '#0f2d63', accent: '#c49a45', mono: 'SIAM', aliases: 'SIAM INTERNATIONAL GENERAL TRADING\nSIAM INTL GEN TRD\nSIAM INTL GENERAL TRADING\nSIAM B K K\nSIAM BKK', city: 'DUBAI · U.A.E.', country: 'the U.A.E.', jurisdiction: 'the Emirate of Dubai and the United Arab Emirates', fob: 'Jebel Ali', fobCountry: 'United Arab Emirates', preparedBy: '', signatory: 'Authorised Signatory', book: 'dubai', logo: '', stamp: 'asset:siamStamp', bank: 'fab', order: 2,
        banks: [{ id: 'fab', label: 'FAB · Dubai', bank: 'First Abu Dhabi Bank (FAB)', branch: '', name: 'SIAM B K K INTERNATIONAL GENERAL TRADING L.L.C', type: '', acc: '1001327188860002', iban: 'AE560351001327188860002', swift: 'NBADAEAAXXX', addr: '', extra: 'Customer ID: 7188860' },
        { id: 'wiousd', label: 'Wio · USD account (international transfers)', bank: 'Wio Bank PJSC', branch: '', name: 'SIAM B K K INTERNATIONAL GENERAL TRADING L.L.C', type: 'USD account', acc: '9249624143', iban: 'AE420860000009249624143', swift: 'WIOBAEADXXX', addr: '', extra: '' },
        { id: 'wioaed', label: 'Wio · AED account (local UAE transfers)', bank: 'Wio Bank PJSC', branch: '', name: 'SIAM B K K INTERNATIONAL GENERAL TRADING L.L.C', type: 'AED account', acc: '9256426428', iban: 'AE870860000009256426428', swift: 'WIOBAEADXXX', addr: '', extra: '' }] },
    },
    notes: NOTES.map(n => ({ ...n })),
    numbering: '{P}-{T}-{YYYY}-{N4}',
    verifyUrl: '',
    fx: { ...FX0 },
    books: [{ id: 'main', name: 'ALL CUSTOMERS' }, { id: 'dubai', name: 'DUBAI ALL CUSTOMERS' }],
  };
}
export function mergeSettings(saved) {
  const d = defaultSettings(); if (!saved) return d;
  const keys = new Set([...Object.keys(d.co), ...Object.keys(saved.co || {})]);
  for (const k of keys) d.co[k] = { ...(d.co[k] || {}), ...((saved.co || {})[k] || {}), key: k };
  if (Array.isArray(saved.notes) && saved.notes.length) d.notes = saved.notes;
  for (const k of ['numbering', 'verifyUrl']) if (saved[k] != null && saved[k] !== '') d[k] = saved[k];
  d.fx = { ...FX0, ...(saved.fx || {}) };
  if (Array.isArray(saved.books) && saved.books.length) d.books = saved.books;
  return d;
}
export const coKeys = s => Object.keys(s.co).sort((a, b) => (s.co[a].order || 9) - (s.co[b].order || 9));
export const liveCoKeys = s => coKeys(s).filter(k => !s.co[k].archiveOnly);
export const archiveCo = (key, name) => ({ key, short: name.replace(/\s*(CO\.?,?\s*LTD\.?|L\.?L\.?C\.?|LIMITED|COMPANY)\s*$/i, '').slice(0, 28) || name, legal: name, addr: '', phone: '', email: '', web: '', contact2: '', taxLabel: 'Tax ID', taxId: '', reg: '', prefix: '', fxCur: 'THB', color: '#33373e', accent: '#8f8a7e', mono: (name.match(/[A-Z]/i) || ['?'])[0].toUpperCase(), aliases: name, city: '', country: '', jurisdiction: '', fob: '', preparedBy: '', signatory: 'Authorised Signatory', logo: '', stamp: '', bank: '', order: 50, banks: [], archiveOnly: true });

/* ---------- invoice model ---------- */
export function blankVehicle() { return { id: uid(), kind: 'vehicle', make: 'TOYOTA', model: '', variant: '', year: String(new Date().getFullYear()), cond: 'Brand new', fuel: 'Diesel', body: '', engine: '', trans: '', drive: '', steer: 'RHD', color: '', battery: '', vin: '', engineNo: '', mileage: '', hs: '', qty: 1, price: '', extra: '' }; }
export function blankInv(S, co, type = 'PI') {
  const c = (S.co[co] && !S.co[co].archiveOnly) ? S.co[co] : S.co[liveCoKeys(S)[0]];
  return { v: 2, id: uid(), co: c.key, book: c.book || (S.books[0] || {}).id || 'main', type, no: '', date: today(), validDays: 14, status: 'draft', mark: 'ORIGINAL', currency: 'USD', incoterm: 'CNF', preparedBy: c.preparedBy || '', ref: '', branch: '', fxRate: '', fxCur: c.fxCur || 'THB', bankId: c.bank || (c.banks[0] || {}).id || '', bankId2: '',
    billTo: { name: '', company: '', contact: '', addr: '', country: '', phone: '', email: '', taxId: '' }, cons: { same: true, name: '', addr: '', phone: '' }, notify: { on: false, text: '' },
    ship: { polCountry: c.fobCountry || '', pol: c.fob, dest: '', pod: '', by: '', freight: '', vessel: '', etd: '', transit: '', bl: '', pay: 'T.T. (Telegraphic Transfer)' },
    items: [blankVehicle()], vatRate: 0, advance: '', terms: TERMS[0], remarks: '', notes: {}, stamp: true, buyerSign: true };
}
export function fixInv(i, S) { if (!i.rich || typeof i.rich !== 'object') i.rich = {}; if (!i.noteTxt || typeof i.noteTxt !== 'object') i.noteTxt = {}; i.billTo = { name: '', company: '', contact: '', addr: '', country: '', phone: '', email: '', taxId: '', ...(i.billTo || {}) }; i.cons = { same: true, name: '', addr: '', phone: '', ...(i.cons || {}) }; i.notify = { on: false, text: '', ...(i.notify || {}) }; i.ship = { polCountry: '', pol: '', dest: '', pod: '', by: '', freight: '', vessel: '', etd: '', transit: '', bl: '', pay: '', ...(i.ship || {}) }; i.notes = i.notes || {}; i.items = Array.isArray(i.items) ? i.items : []; if (!INCO.includes(i.incoterm)) i.incoterm = /CFR|C&F|CNF/i.test(i.incoterm || '') ? 'CNF' : 'CNF'; if (!S.co[i.co]) i.co = liveCoKeys(S)[0] || coKeys(S)[0]; i.mark = i.mark || 'ORIGINAL'; if (!i.book && !i.books) i.book = (S.co[i.co] || {}).book || 'main'; return i; }
export const lineAmt = it => it.kind === 'disc' ? -Math.abs(num(it.price)) : num(it.qty) * num(it.price);
export function ordered(inv) { const ids = new Set(inv.items.filter(i => i.kind === 'vehicle').map(i => i.id)); const out = []; let n = 0; for (const t of inv.items) { if (t.kind === 'acc' && ids.has(t.parent)) continue; n++; out.push({ it: t, no: String(n) }); if (t.kind === 'vehicle') { let c = 0; for (const a of inv.items) if (a.kind === 'acc' && a.parent === t.id) out.push({ it: a, no: n + '.' + (++c), child: 1 }); } } return out; }
export function totals(inv) { let goods = 0, chg = 0, disc = 0; for (const it of inv.items) { const a = lineAmt(it); if (it.kind === 'charge') chg += a; else if (it.kind === 'disc') disc += -a; else goods += a; } goods = r2(goods); chg = r2(chg); disc = r2(disc); const sub = r2(goods + chg - disc); const rate = num(inv.vatRate); const vat = r2(sub * rate / 100); const total = r2(sub + vat); const adv = r2(num(inv.advance)); return { goods, chg, disc, sub, rate, vat, total, adv, bal: r2(total - adv) }; }
export const vinsOf = inv => (inv.items || []).filter(i => i.kind === 'vehicle').flatMap(i => String(i.vin || '').toUpperCase().split(/[\s,;]+/)).filter(Boolean);
export const normName = s => String(s || '').toUpperCase().replace(/\s+/g, ' ').trim().slice(0, 40);
export const custKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9฀-๿؀-ۿ]+/g, '').slice(0, 80) || '';
export function unitsOf(it) {
  if (Array.isArray(it.units) && it.units.some(u => u.vin || u.eng)) return it.units.filter(u => u.vin || u.eng || u.color);
  const v = String(it.vin || '').toUpperCase().split(/[\s,;]+/).filter(Boolean), e = String(it.engineNo || '').toUpperCase().split(/[\s,;]+/).filter(Boolean);
  return Array.from({ length: Math.max(v.length, e.length) }, (_, i) => ({ vin: v[i] || '', eng: e[i] || '', color: '' }));
}
export function parseUnits(text) {
  return String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    let p = l.split(/\t|,|;|\s{2,}|\s\|\s/).map(x => x.trim()).filter(Boolean);
    if (p.length === 1) { const sp = l.split(/\s+/); if (sp.length >= 2 && /^[A-Z0-9-]{8,}$/i.test(sp[0]) && /^[A-Z0-9-]{4,}$/i.test(sp[1])) p = [sp[0], sp[1], sp.slice(2).join(' ')]; }
    return { vin: (p[0] || '').toUpperCase(), eng: (p[1] || '').toUpperCase(), color: p.slice(2).join(' ') };
  });
}
export const unitsText = it => unitsOf(it).map(u => { const a = [u.vin, u.eng, u.color]; while (a.length && !a[a.length - 1]) a.pop(); return a.join('\t'); }).join('\n');
export const vTitle = v => [v.make, v.model, v.variant].filter(Boolean).join(' ') || 'Vehicle';
const itemDesc = it => it.kind === 'vehicle' ? [vTitle(it), it.year, it.vin].join(' ') : (it.desc || '');
export const placeOf = (inv, co) => ['EXW', 'FOB'].includes(inv.incoterm) ? (inv.ship.pol || (co && co.fob) || '') : (inv.ship.pod || inv.ship.dest || '');
export const fpOf = inv => hex(sha256(utf8(JSON.stringify(ordered(inv).map(o => [o.no, o.it.kind, itemDesc(o.it), num(o.it.qty), num(o.it.price)]))))).slice(0, 8).toUpperCase();
export function signFields(inv, T) { return { issuer: String(inv.co).toUpperCase(), type: inv.type, no: String(inv.no).trim(), date: inv.date, cur: inv.currency, total: T.total.toFixed(2), to: normName(inv.billTo.name || inv.billTo.company), vin: vinsOf(inv).join(','), fp: fpOf(inv) }; }
export const msgOf = f => ['SV2', f.issuer, f.type, f.no, f.date, f.cur, f.total, f.to, f.vin, f.fp].join('|');
export function sign(f, key) { const raw = hmac(key || 'unset', msgOf(f)); const c = b32(raw, 12); return { code: c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8, 12), id: c, raw, seal: hex(raw) }; }
export function formatNo(pattern, p) { return String(pattern || '{P}-{T}-{YYYY}-{N4}').replace(/\{(\w+)\}/g, (m, k) => { if (/^N\d?$/.test(k)) return String(p.N).padStart(+(k.slice(1) || 1), '0'); if (k === 'YYYY') return p.YYYY; if (k === 'YY') return String(p.YYYY).slice(2); if (k === 'P') return p.P; if (k === 'T') return p.T; if (k === 'CUST') return p.CUST || ''; return m; }).trim(); }

/* ---------- rendering context ---------- */
const CFG = { settings: defaultSettings(), asset: v => v, verifyBase: '' };
export function setup(settings, assetFn, verifyBase) { CFG.settings = settings; if (assetFn) CFG.asset = assetFn; CFG.verifyBase = verifyBase || ''; defsKey = ''; }
export const verifyLink = id => `${CFG.verifyBase}#/v/${id}`;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const seedOf = s => { const h = sha256(utf8(s)); return (h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0; };
function rosette(cx, cy, R, rnd, lines = 16, pts = 320, depth = .17) { const n = 4 + Math.floor(rnd() * 6), m = 9 + Math.floor(rnd() * 11), a = R * depth * (.6 + rnd() * .6), b = R * depth * .45 * (.5 + rnd()), sk = rnd() * Math.PI; let d = ''; for (let k = 0; k < lines; k++) { const ph = 2 * Math.PI * k / lines; for (let i = 0; i <= pts; i++) { const t = 2 * Math.PI * i / pts; const r = R - a - b + a * Math.cos(n * t + ph) + b * Math.sin(m * t - 2 * ph + sk); d += (i ? 'L' : 'M') + (cx + r * Math.cos(t)).toFixed(2) + ' ' + (cy + r * Math.sin(t)).toFixed(2); } d += 'Z'; } return d; }
function waves(W, H, rnd, lines = 14, step = .9) { const l1 = W / (6 + rnd() * 5), l2 = W / (1.3 + rnd() * 1.6), q = rnd() * 6; let d = ''; for (let k = 0; k < lines; k++) { const ph = 2 * Math.PI * k / lines; for (let x = 0, i = 0; x <= W + .01; x += step, i++) { const y = H / 2 + H * .44 * Math.sin(2 * Math.PI * x / l1 + ph) * Math.cos(2 * Math.PI * x / l2 - ph / 2 + q); d += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2); } } return d; }
export function sealSVG(raw, cls = 'seal') {
  if (!raw) return `<svg class="${cls}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#9aa0a8" stroke-width="1.2" stroke-dasharray="4 3"/><text x="50" y="55" text-anchor="middle" font-size="12" font-weight="700" fill="#9aa0a8" font-family="Inter">NO SEAL</text></svg>`;
  const rnd = mulberry((raw[10] << 24 | raw[11] << 16 | raw[12] << 8 | raw[13]) >>> 0);
  return `<svg class="${cls}" viewBox="0 0 100 100"><g fill="none" stroke="currentColor"><circle cx="50" cy="50" r="48.5" stroke-width=".8"/><path d="${rosette(50, 50, 44, rnd, 14, 300, .2)}" stroke-width=".25"/><path d="${rosette(50, 50, 27, rnd, 10, 240, .25)}" stroke-width=".3"/></g><circle cx="50" cy="50" r="10" fill="currentColor"/><text x="50" y="53.2" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" font-family="'JetBrains Mono',monospace">${b32([raw[14], raw[15]], 2)}</text></svg>`;
}
export function dotsSVG(raw, cls = 'dots', style = '') { const v = raw ? (raw[8] << 8 | raw[9]) : 0; let s = ''; for (let i = 0; i < 16; i++) { const on = (v >> (15 - i)) & 1; s += on ? `<circle cx="${1.25 + i * 2.4}" cy="1.25" r=".95" fill="currentColor"/>` : `<circle cx="${1.25 + i * 2.4}" cy="1.25" r=".75" fill="none" stroke="currentColor" stroke-width=".35"/>`; } return `<svg class="${cls}" style="${style}" viewBox="0 0 38.5 2.5">${s}</svg>`; }
export function qrSVG(text, cls = 'qrs') { try { const q = window.qrcode(0, 'M'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`; return `<svg class="${cls}" viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><path d="${d}" fill="#111"/></svg>`; } catch (e) { return `<svg class="${cls}"></svg>`; } }
let defsKey = '';
export function ensureDefs() {
  const S = CFG.settings; const k = JSON.stringify(coKeys(S).map(c => { const x = S.co[c]; return [c, x.legal, x.mono, x.city]; })); if (k === defsKey) return; defsKey = k; let out = '';
  for (const c of coKeys(S)) {
    const co = S.co[c]; const rnd = mulberry(seedOf(c + '|' + co.legal));
    const ring = (co.legal + ' ★ ' + co.city + ' ★ ').toUpperCase(); const mono = (co.mono || co.legal[0] || '').toUpperCase().slice(0, 5); const ms = mono.length < 2 ? 34 : mono.length < 3 ? 25 : mono.length < 5 ? 17 : 13;
    out += `<symbol id="wm-${c}" viewBox="0 0 200 200"><g fill="none" stroke="currentColor"><circle cx="100" cy="100" r="99" stroke-width=".5"/><path d="${rosette(100, 100, 96, rnd, 24, 420, .09)}" stroke-width=".22"/><circle cx="100" cy="100" r="78" stroke-width=".5"/><circle cx="100" cy="100" r="62" stroke-width=".5"/><path d="${rosette(100, 100, 60, rnd, 18, 360, .18)}" stroke-width=".22"/></g><path id="wmr-${c}" d="M100 100m-70 0a70 70 0 1 1 140 0a70 70 0 1 1-140 0" fill="none"/><text font-family="Cinzel,serif" font-weight="700" font-size="9.4" fill="currentColor"><textPath href="#wmr-${c}" textLength="430" lengthAdjust="spacing">${esc(ring)}</textPath></text><text x="100" y="${100 + ms * .36}" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="${ms * 1.6}" fill="currentColor">${esc(mono)}</text></symbol>`;
    out += `<symbol id="lg-${c}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="49.5" style="fill:var(--c)"/><circle cx="50" cy="50" r="46.5" fill="none" stroke="currentColor" stroke-width=".7"/><path d="${rosette(50, 50, 30, mulberry(seedOf('lg' + c)), 12, 240, .22)}" fill="none" stroke="currentColor" stroke-width=".28" opacity=".7"/><circle cx="50" cy="50" r="31.5" fill="none" stroke="currentColor" stroke-width=".6"/><path id="lgr-${c}" d="M50 50m-38.5 0a38.5 38.5 0 1 1 77 0a38.5 38.5 0 1 1-77 0" fill="none"/><text font-family="Cinzel,serif" font-weight="700" font-size="6.4" fill="currentColor"><textPath href="#lgr-${c}" textLength="236" lengthAdjust="spacing">${esc(ring)}</textPath></text><text x="50" y="${50 + ms * .2}" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="${ms * .62}" fill="currentColor">${esc(mono)}</text></symbol>`;
    out += `<symbol id="wv-${c}" viewBox="0 0 184 14" preserveAspectRatio="none"><path d="${waves(184, 14, rnd, 16, .7)}" fill="none" stroke="currentColor" stroke-width=".13"/></symbol>`;
    out += `<symbol id="gw-${c}" viewBox="0 0 80 12" preserveAspectRatio="none"><path d="${waves(80, 12, rnd, 12, .5)}" fill="none" stroke="currentColor" stroke-width=".12"/></symbol>`;
  }
  out += `<path id="mtpath" d="M5.2 5.2H204.8V291.8H5.2Z"/>`;
  const host = document.getElementById('defsIn'); if (host) host.innerHTML = out;
}
export function secOf(inv) {
  const issued = ['issued', 'void', 'superseded'].includes(inv.status) && inv.code;
  if (issued) return { ok: true, code: inv.code, raw: unhex(inv.seal || ''), fp: inv.fp || fpOf(inv), qr: verifyLink(String(inv.code).replace(/-/g, '')) };
  return { ok: false, raw: null, fp: fpOf(inv), qr: null, imported: inv.status === 'imported' };
}
function ctxOf(inv) { const S = CFG.settings; let co = S.co[inv.co] || S.co[coKeys(S)[0]]; if (inv.status === 'imported' && inv.issuerName && normName(inv.issuerName) !== normName(co.legal)) co = { ...co, legal: inv.issuerName }; const T = totals(inv), sec = secOf(inv), doc = DOCS[inv.type] || DOCS.PI; const banks = inv.status === 'imported' && Array.isArray(inv.oldBanks) && inv.oldBanks.length ? inv.oldBanks.slice(0, 3) : [inv.bankId, inv.bankId2].filter((x, i, a) => x && a.indexOf(x) === i).map(id => (co.banks || []).find(b => b.id === id)).filter(Boolean); const hs = inv.items.some(i => String(i.hs || '').trim()); return { inv, co, T, sec, doc, banks, hs, cur: inv.currency, place: placeOf(inv, co), S }; }
const logoHTML = (c, cls = 'lgi') => { const src = CFG.asset(c.co.logo); return src ? `<img class="${cls}" src="${esc(src)}" alt="">` : `<svg class="${cls} lgsvg" viewBox="0 0 100 100"><use href="#lg-${c.co.key}"/></svg>`; };
const stLabel = inv => inv.status === 'draft' ? 'DRAFT' : inv.status === 'void' ? 'VOID' : inv.status === 'imported' ? 'ARCHIVE' : inv.status === 'superseded' ? 'SUPERSEDED' : (inv.mark || 'ORIGINAL');
function microString(c) { const s = `${c.co.legal} • GENUINE DOCUMENT • ${c.inv.no || 'DRAFT'} • ${fdate(c.inv.date)} • `.toUpperCase(); return s.repeat(Math.ceil(2300 / s.length)); }
function bgHTML(c) {
  const st = c.inv.status; const big = (t, col, op, fs = 40) => `<text x="105" y="170" text-anchor="middle" transform="rotate(-32 105 160)" font-family="Cinzel,serif" font-weight="700" font-size="${fs}" fill="${col}" opacity="${op}">${t}</text>`;
  return `<svg class="bg" viewBox="0 0 210 297" preserveAspectRatio="none">
  <use href="#wm-${c.co.key}" x="35" y="96" width="140" height="140" style="color:var(--a)" opacity=".085"/>
  <rect x="3.6" y="3.6" width="202.8" height="289.8" fill="none" stroke="var(--a)" stroke-width=".35"/>
  <rect x="6.6" y="6.6" width="196.8" height="283.8" fill="none" stroke="var(--a)" stroke-width=".12"/>
  <text font-family="Inter,sans-serif" font-size=".78" font-weight="600" fill="var(--a)" opacity=".9" letter-spacing=".04"><textPath href="#mtpath">${esc(microString(c))}</textPath></text>
  ${st === 'draft' ? big('DRAFT · NOT VALID', '#b3261e', .11) : st === 'void' ? big('VOID', '#b3261e', .16, 80) : st === 'superseded' ? big('SUPERSEDED', '#b3261e', .12, 44) : st === 'imported' ? big('ARCHIVE RECORD', '#60656e', .07, 38) : c.inv.mark === 'COPY' ? big('COPY', 'var(--c)', .06, 58) : ''}
  </svg>`;
}
/* ---------- editable / formattable text on the invoice ----------
   data-k = which piece of text this is (key into inv.rich); data-ke = it can also be retyped (it maps back to a form field). */
let RICH = null;
export const plainOf = h => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
export const normTxt = t => String(t || '').replace(/\s+/g, ' ').trim().toUpperCase();
export const kLab = l => 'L_' + String(l).replace(/[^A-Za-z0-9]+/g, '_');
const ka = (k, ed) => ` data-k="${esc(k)}"${ed ? ' data-ke="1"' : ''}`;
const tx = (k, t) => { const r = RICH && RICH[k]; return r && normTxt(plainOf(r)) === normTxt(t) ? r : esc(t); };
const T = (tag, cls, k, t, ed) => `<${tag}${cls ? ` class="${cls}"` : ''}${ka(k, ed)}>${tx(k, t)}</${tag}>`;
const L = (tag, cls, label) => T(tag, cls, kLab(label), label, false);
function head1(c) {
  const { inv, co, doc } = c; const st = stLabel(inv);
  const meta = [['no', doc.t.replace(/^(Proforma |Commercial |Sales |Tax )/, '') + ' no.', inv.no || (inv.status === 'draft' ? 'Not issued yet' : '—')], ['', 'Date', fdate(inv.date)]]; const mk = { 'Your ref.': ['ref', 1], 'Prepared by': ['preparedBy', 1], 'Sales': ['branch', 1], 'Terms': ['m:terms', 0], 'Currency': ['m:cur', 0] };
  if (doc.valid) meta.push(['', 'Valid until', fdate(addDays(inv.date, num(inv.validDays) || 0))]);
  meta.push(['', 'Terms', inv.incoterm + (c.place ? ' ' + c.place : '')], ['', 'Currency', inv.currency]);
  if (inv.ref) meta.push(['', 'Your ref.', inv.ref]);
  if (inv.preparedBy) meta.push(['', 'Prepared by', inv.preparedBy]);
  if (inv.branch) meta.push(['', 'Sales', inv.branch]);
  const cols = meta.map((m, i) => i === 0 ? '1.5fr' : (m[1] === 'Terms' ? '1.5fr' : '1fr')).join(' ');
  const b = inv.billTo, cs = inv.cons, sh = inv.ship;
  const notify = inv.notify.on && inv.notify.text ? `\n\nNotify party:\n${esc(inv.notify.text)}` : '';
  const ln = (k, t, pre) => t ? `<span class="ln">${pre ? esc(pre) : ''}${T('span', '', k, t, 1)}</span>` : '';
  const nfy = inv.notify.on && inv.notify.text ? `<span class="ln nf">${L('span', '', 'Notify party:')}${T('span', 'ln', 'notify:text', inv.notify.text, 1)}</span>` : '';
  const billPL = ln('billTo:company', b.company) + ln('billTo:contact', b.contact, 'Attn: ') + ln('billTo:addr', b.addr) + ln('billTo:country', b.country) + ln('billTo:phone', b.phone) + ln('billTo:email', b.email) + ln('billTo:taxId', b.taxId, 'Tax ID / TRN: ');
  const consCard = cs.same ? `<div class="card">${L('h4', '', 'Consignee / ship to')}${T('div', 'pname', 'billTo:name', b.name || '—', 1)}<div class="pl">${L('span', 'ln', 'Same as buyer')}${nfy}</div></div>` : `<div class="card">${L('h4', '', 'Consignee / ship to')}${T('div', 'pname', 'cons:name', cs.name || '—', 1)}<div class="pl">${ln('cons:addr', cs.addr)}${ln('cons:phone', cs.phone)}${nfy}</div></div>`;
  const polTxt = sh.pol ? sh.pol + (sh.polCountry && !String(sh.pol).toLowerCase().includes(String(sh.polCountry).toLowerCase()) ? ', ' + sh.polCountry : '') : '';
  const shipRows = [['Port of loading', polTxt, 'ship:pol'], ['Destination', sh.dest, 'ship:dest'], ['Port of discharge', sh.pod, 'ship:pod'], ['Shipped by', sh.by, 'ship:by'], ['Freight', sh.freight, 'ship:freight'], ['Vessel / voyage', sh.vessel, 'ship:vessel'], ['ETD', sh.etd ? fdate(sh.etd) : '', ''], ['Transit time', sh.transit, 'ship:transit'], ['B/L no.', sh.bl, 'ship:bl'], ['Payment by', sh.pay, 'ship:pay']].filter(r => String(r[1] || '').trim());
  const shipCard = shipRows.length ? `<div class="card">${L('h4', '', 'Shipment')}<div class="kvp">${shipRows.map(r => `${L('b', '', r[0])}${r[2] ? T('span', '', r[2], r[1], 1) : T('span', '', 'ship:etdtxt', r[1], 0)}`).join('')}</div></div>` : '';
  return `<div class="h1"><div class="brand">${logoHTML(c)}<div>${T('div', 'legal', 'co:legal', co.legal)}${T('div', 'addr', 'co:addr', co.addr)}${T('div', 'cont', 'co:cont', [co.phone, co.email, co.web].filter(Boolean).join('  ·  '))}${co.contact2 ? T('div', 'cont', 'co:contact2', co.contact2) : ''}${co.taxId || co.reg ? T('div', 'cont', 'co:tax', [co.taxId ? co.taxLabel + ': ' + co.taxId : '', co.reg ? 'Reg. no.: ' + co.reg : ''].filter(Boolean).join('  ·  ')) : ''}</div></div>
  <div class="doc">${T('div', 'dt', 'doc:t', doc.t)}<div class="st ${st === 'DRAFT' || st === 'VOID' || st === 'SUPERSEDED' ? 'DRAFT' : ''}">${st}</div></div></div>
  <div class="mb" style="grid-template-columns:${cols}"><svg class="wv" preserveAspectRatio="none"><use href="#wv-${co.key}" width="100%" height="100%"/></svg>${meta.map(m => `<div class="m ${m[0]}">${L('b', '', m[1])}${mk[m[1]] ? T('span', '', mk[m[1]][0], m[2], mk[m[1]][1]) : `<span>${esc(m[2])}</span>`}</div>`).join('')}</div>
  <div class="parties" style="grid-template-columns:${shipCard ? '1fr 1fr 1.12fr' : '1fr 1fr'}"><div class="card">${L('h4', '', 'Bill to / buyer')}${T('div', 'pname', 'billTo:name', b.name || '—', 1)}<div class="pl">${billPL}</div></div>${consCard}${shipCard}</div>`;
}
const head2 = c => `<div class="h2">${logoHTML(c)}<div class="legal">${esc(c.co.legal)}</div><div class="r"><b>${esc(c.doc.t)} · continued</b>${esc(c.inv.no || 'Draft')} · ${esc(fdate(c.inv.date))}</div></div>`;
function footHTML(c) { const s = `${c.co.legal} • ${c.inv.no || 'DRAFT'} • AUTHENTIC • `.toUpperCase(); const code = c.sec.ok ? c.sec.code : c.inv.status === 'imported' ? 'ARCHIVE RECORD' : 'NOT ISSUED'; return `<div class="ft"><svg class="mr" viewBox="0 0 184 1.5" preserveAspectRatio="none"><line x1="0" y1=".15" x2="184" y2=".15" stroke="currentColor" stroke-width=".18"/><text x="0" y="1.32" font-family="Inter,sans-serif" font-size=".95" font-weight="600" fill="currentColor" textLength="184" lengthAdjust="spacing">${esc(s.repeat(Math.ceil(420 / s.length)).slice(0, 410))}</text></svg>
  <div class="frow"><span class="fno">${esc(c.inv.no || 'DRAFT')}</span><span class="fsec">${dotsSVG(c.sec.raw)}<span>Security code</span><b>${esc(code)}</b></span><span class="pgno">Page</span></div>
  <div class="fnote">Computer-generated document. Verify authenticity and bank details with ${esc(c.co.short || c.co.legal)} on ${esc(c.co.phone)} before making any payment.</div></div>`; }
const colsN = c => c.hs ? 6 : 5;
function tableHTML(c, bf) { const cols = `<colgroup><col style="width:8mm"><col>${c.hs ? '<col style="width:17mm">' : ''}<col style="width:11mm"><col style="width:25mm"><col style="width:27mm"></colgroup>`; const span = colsN(c) - 2; return `<table class="it">${cols}<thead><tr><th>#</th>${L('th', '', 'Description')}${c.hs ? L('th', '', 'HS code') : ''}${L('th', 'n', 'Qty')}${L('th', 'n', 'Unit price')}<th class="n">${tx(kLab('Amount'), 'Amount')} ${esc(c.cur)}</th></tr></thead>${bf != null ? `<tbody class="bf"><tr class="cfr"><td></td><td colspan="${span}">Brought forward from previous page</td><td class="n b">${fmt(bf, c.cur)}</td></tr></tbody>` : ''}<tfoot><tr class="cfr"><td></td><td colspan="${span}">Carried forward to next page</td><td class="n b cfv"></td></tr></tfoot></table>`; }
function rowHTML(c, o) {
  const it = o.it, cur = c.cur, amt = lineAmt(it); const hs = c.hs ? `<td>${esc(it.hs || '')}</td>` : '';
  if (it.kind === 'vehicle') {
    const sub = [it.cond, it.year ? 'Model year ' + it.year : '', it.drive, it.steer].filter(Boolean).join('  ·  ');
    const isN = v => isFinite(+String(v).replace(/,/g, '')) && String(v).trim() !== '';
    const I = 'items:' + it.id + ':';
    const sp = [['Fuel', it.fuel, I + 'fuel'], ['Body', it.body, I + 'body'], ['Engine', it.engine ? (isN(it.engine) ? num(it.engine).toLocaleString('en-US') + ' cc' : it.engine) : '', I + 'engine'], ['Transmission', it.trans, I + 'trans'], ['Battery', it.battery, I + 'battery'], ['Colour', it.color, I + 'color'], ['Mileage', it.mileage !== '' && it.mileage != null ? (isN(it.mileage) ? num(it.mileage).toLocaleString('en-US') + ' KMS' : it.mileage) : '', I + 'mileage']];
    let xi = 0; for (const ln of String(it.extra || '').split('\n')) { const m = ln.split(':'); if (ln.trim()) sp.push(m.length > 1 ? [m[0].trim(), m.slice(1).join(':').trim(), I + 'x' + (xi++), 0] : ['', ln.trim(), I + 'x' + (xi++), 0]); }
    const units = unitsOf(it); const multi = units.length > 1; let ids = '';
    if (!multi && units.length) { const u = units[0]; if (u.vin) ids += `<div>${L('i', '', 'Chassis / VIN')}${T('span', 'vin', I + 'vin', u.vin, 1)}</div>`; if (u.eng) ids += `<div>${L('i', '', 'Engine no.')}${T('span', 'vin', I + 'engineNo', u.eng, 1)}</div>`; }
    const parts = []; let ulist = '';
    if (multi) {
      const hasEng = units.some(u => u.eng), hasCol = units.some(u => u.color); const two = !hasCol; const first = two ? 16 : 12, next = two ? 40 : 30;
      const block = (arr, start, cont) => `<div class="units ${two ? 'two' : ''}"><div class="uh">${cont ? esc(vTitle(it)) + ' · units continued' : `${units.length} units · Chassis / VIN${hasEng ? ' · Engine no.' : ''}${hasCol ? ' · Colour' : ''}`}</div><ol start="${start}">${arr.map(u => `<li><span class="vin">${esc(u.vin || '—')}</span>${hasEng ? `<span class="ue">${esc(u.eng || '—')}</span>` : ''}${hasCol ? `<span class="uc">${esc(u.color)}</span>` : ''}</li>`).join('')}</ol></div>`;
      ulist = block(units.slice(0, first), 1, false);
      for (let i = first; i < units.length; i += next) parts.push(`<tbody class="r cont"><tr class="veh"><td class="no"></td><td class="d">${block(units.slice(i, i + next), i + 1, true)}</td>${hs ? '<td></td>' : ''}<td></td><td></td><td></td></tr></tbody>`);
    }
    return [`<tbody class="r"><tr class="veh"><td class="no">${o.no}</td><td class="d"><div class="vt">${[['make', it.make], ['model', it.model], ['variant', it.variant]].filter(x => x[1]).map(x => T('span', '', I + x[0], x[1], 1)).join(' ') || 'Vehicle'}</div>${sub ? T('div', 'vs', I + 'sub', sub, 0) : ''}<div class="spec">${sp.filter(s => String(s[1] || '').trim()).map(s => `<div>${s[0] ? L('i', '', s[0]) : '<i>&nbsp;</i>'}${T('span', '', s[2], s[1], s[3] !== 0)}</div>`).join('')}${ids}</div>${ulist}</td>${hs}<td class="n">${esc(num(it.qty))}</td><td class="n">${fmt(it.price, cur)}</td><td class="n b">${fmt(amt, cur)}</td></tr></tbody>`, ...parts];
  }
  if (it.kind === 'acc') return `<tbody class="r"><tr class="acc"><td class="no">${o.no}</td><td class="d">${L('span', 'tag', 'Accessory')}${T('span', '', 'items:' + it.id + ':desc', it.desc || 'Accessory', 1)}${it.pn ? ' ' + T('span', 'pn', 'items:' + it.id + ':pn', it.pn, 1) : ''}</td>${hs}<td class="n">${esc(num(it.qty))}</td><td class="n">${fmt(it.price, cur)}</td><td class="n b">${fmt(amt, cur)}</td></tr></tbody>`;
  if (it.kind === 'disc') return `<tbody class="r"><tr class="disc"><td class="no">${o.no}</td>${T('td', 'd', 'items:' + it.id + ':desc', it.desc || 'Discount', 1)}${hs}<td class="n"></td><td class="n"></td><td class="n b">− ${fmt(Math.abs(num(it.price)), cur)}</td></tr></tbody>`;
  return `<tbody class="r"><tr class="chg"><td class="no">${o.no}</td>${T('td', 'd', 'items:' + it.id + ':desc', it.desc || 'Charge', 1)}${hs}<td class="n">${esc(num(it.qty) || 1)}</td><td class="n">${fmt(it.price, cur)}</td><td class="n b">${fmt(amt, cur)}</td></tr></tbody>`;
}
const Tx = (...a) => T(...a);
function summaryHTML(c) {
  const { T, cur, inv } = c; const rows = [];
  if (T.chg || T.disc || T.rate || c.doc.vat) { rows.push(['Vehicles & accessories', fmt(T.goods, cur)]); if (T.chg) rows.push(['Freight & other charges', fmt(T.chg, cur)]); if (T.disc) rows.push(['Discount', '− ' + fmt(T.disc, cur), 'neg']); if (T.rate || c.doc.vat) { rows.push(['Total before VAT', fmt(T.sub, cur)]); rows.push([`VAT ${T.rate}%${T.rate ? '' : ' (zero-rated export)'}`, fmt(T.vat, cur)]); } }
  const label = `Total ${inv.incoterm}${c.place ? ' ' + c.place : ''} (${cur})`;
  return `<div class="sum"><div>${L('div', 'lbl', 'Amount in words')}${Tx('div', 'words', 'sum:words', amountWords(T.total, cur), 0)}${inv.terms ? `${L('div', 'lbl', 'Payment terms')}${Tx('div', 'ptxt', 'terms', inv.terms, 1)}` : ''}${inv.remarks ? `${L('div', 'lbl', 'Remarks')}${Tx('div', 'ptxt', 'remarks', inv.remarks, 1)}` : ''}</div>
  <div>${rows.map(r => `<div class="tr ${r[2] || ''}"><span>${esc(r[0])}</span><b>${r[1]}</b></div>`).join('')}<div class="grand"><svg class="wv" preserveAspectRatio="none"><use href="#gw-${c.co.key}" width="100%" height="100%"/></svg>${Tx('span', '', 'sum:grand', label, 0)}<b>${fmt(T.total, cur)}</b></div>
  ${num(inv.fxRate) > 0 ? `<div class="tr"><span>Equivalent in ${esc(inv.fxCur || 'THB')} @ ${esc(inv.fxRate)}</span><b>${esc(inv.fxCur || 'THB')} ${fmt(T.total * num(inv.fxRate), inv.fxCur)}</b></div>` : ''}
  ${T.adv ? `<div class="tr"><span>Advance received</span><b>− ${fmt(T.adv, cur)}</b></div><div class="tr bal"><span><b>Balance due</b></span><b>${fmt(T.bal, cur)}</b></div>` : ''}</div></div>`;
}
function verHTML(c, wide) {
  const s = c.sec; const host = (CFG.verifyBase || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  let inner;
  if (s.ok) inner = `${qrSVG(s.qr)}<div><div class="lbl" style="margin:0">Security code</div><div class="code">${esc(s.code)}</div><div class="sealrow">${sealSVG(s.raw)}${dotsSVG(s.raw)}</div><div class="vtxt">Scan the QR with your phone camera to confirm this document is genuine${host ? ' on ' + esc(host) : ''}. Fingerprint <b>${esc(s.fp)}</b>.</div></div>`;
  else if (s.imported) inner = `<svg class="qrs" viewBox="0 0 10 10"><rect width="10" height="10" fill="none" stroke="#c9ccd2" stroke-width=".3" stroke-dasharray=".8 .6"/></svg><div><div class="code unset" style="color:#60656e">ARCHIVE RECORD</div><div class="vtxt">Imported from an old file${c.inv.importFile ? ': ' + esc(c.inv.importFile) : ''}. Issued before the security seal existed.</div></div>`;
  else inner = `<svg class="qrs" viewBox="0 0 10 10"><rect width="10" height="10" fill="none" stroke="#c9ccd2" stroke-width=".3" stroke-dasharray=".8 .6"/></svg><div><div class="code unset">NOT ISSUED — DRAFT</div><div class="vtxt">The security code, QR and seal are added when this document is issued.</div></div>`;
  return `<div class="card ver ${wide ? 'wide' : ''}"><h4>Security seal</h4>${inner}</div>`;
}
function bankVerHTML(c) {
  const bs = c.banks; const b = bs.length; let bank = '';
  if (b) { const one = x => { const rows = [['Bank', x.bank], ['Branch', x.branch], ['Account name', x.name], ['Account type', x.type], ['Account no.', x.acc, 1], ['IBAN', x.iban, 1], ['SWIFT / BIC', x.swift, 1], ['Bank address', x.addr]].filter(r => String(r[1] || '').trim()); const bk = 'bank:' + (x.id || '') + ':'; return `${bs.length > 1 ? T('div', 'bh', bk + 'label', x.label || x.bank, 0) : ''}<div class="kvp">${rows.map(r => `${L('b', '', r[0])}${T('span', r[2] ? 'mono' : '', bk + kLab(r[0]), r[1], 0)}`).join('')}${x.extra ? `${L('b', '', 'Other')}${T('span', '', bk + 'extra', x.extra, 0)}` : ''}</div>`; };
    bank = `<div class="card bank">${L('h4', '', 'Bank details for payment')}${bs.length > 1 ? `<div class="b2">${bs.map(x => `<div>${one(x)}</div>`).join('')}</div>` : bs.map(one).join('')}<div class="warn">Pay only to ${bs.length > 1 ? 'these accounts' : 'this account'} and quote ${esc(c.inv.no || 'the invoice number')}. We never change bank details by e-mail or chat.</div></div>`; }
  if (b > 1) return [`<div class="bv" style="grid-template-columns:1fr">${bank}</div>`, `<div class="bv" style="grid-template-columns:1fr">${verHTML(c, true)}</div>`];
  return [`<div class="bv" style="grid-template-columns:${b ? 'minmax(0,1fr) 74mm' : '1fr'}">${bank}${verHTML(c, !b)}</div>`];
}
export function notesFor(inv, S) { const co = S.co[inv.co] || {}; const doc = DOCS[inv.type] || DOCS.PI; const vars = { company: co.legal, phone: co.phone, email: co.email, currency: inv.currency, incoterm: inv.incoterm, country: co.country, jurisdiction: co.jurisdiction, validity: inv.validDays, doc: doc.t.toLowerCase(), fx: `1 ${inv.currency} = ${inv.fxRate} ${inv.fxCur || 'THB'}` };
  const ov = inv.noteTxt || {};
  return S.notes.filter(n => (inv.notes[n.id] ?? !!n.d) && (!n.only || n.only.includes(inv.type)) && (n.need !== 'fx' || num(inv.fxRate) > 0)).map(n => `<li>${T('b', '', 'nt:' + n.id, n.t + '.', 0)} ${T('span', '', 'noteTxt:' + n.id, ov[n.id] != null && String(ov[n.id]).trim() ? ov[n.id] : String(n.x || '').replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m), 1)}</li>`); }
function sigHTML(c) { const { inv, co, doc } = c; const st = inv.stamp && inv.status !== 'draft' ? CFG.asset(co.stamp) : ''; return `<div class="sig"><div><div class="sbox">${st ? `<img src="${esc(st)}" alt="">` : ''}</div><div class="s1">For and on behalf of</div><div class="s2">${esc(co.legal)}</div><div class="s3">${esc(co.signatory || '')}</div></div>${inv.buyerSign && doc.sign ? `<div><div class="sbox"></div><div class="s1">Accepted by buyer</div><div class="s2">${esc(inv.billTo.name || 'Buyer')}</div><div class="s3">Name, signature, date and company stamp</div></div>` : '<div></div>'}</div>`; }

/* ---------- pagination ---------- */
export const PW = 793.7, PH = 1122.5;
export function applyScale(pw, s) { pw.style.width = PW * s + 'px'; pw.style.height = PH * s + 'px'; pw.firstElementChild.style.transform = s === 1 ? 'none' : `scale(${s})`; }
let fontsOk = null; export const fontsReady = () => fontsOk || (fontsOk = Promise.all(['700 10px Cinzel', '400 10px Inter', '500 10px Inter', '600 10px Inter', '700 10px Inter', '500 10px "JetBrains Mono"'].map(f => document.fonts.load(f).catch(() => 0))).then(() => document.fonts.ready));
export async function renderInto(host, inv, scale = 1) {
  await fontsReady(); ensureDefs();
  const c = ctxOf(inv); host.innerHTML = ''; RICH = inv.rich && typeof inv.rich === 'object' ? inv.rich : null;
  const vars = `--c:${safeColor(c.co.color, '#141414')};--a:${safeColor(c.co.accent, '#b8893a')}`; const pages = []; let pg;
  const mk = first => { const pw = document.createElement('div'); pw.className = 'pw'; pw.innerHTML = `<div class="page" style="${vars}">${bgHTML(c)}<div class="pc">${first ? head1(c) : head2(c)}<div class="flow"></div>${footHTML(c)}</div></div>`; host.appendChild(pw); applyScale(pw, scale); pg = { pw, flow: pw.querySelector('.flow') }; pages.push(pg); return pg; };
  const over = () => pg.flow.scrollHeight > pg.flow.clientHeight + 1;
  mk(true);
  const rows = ordered(inv);
  if (rows.length) { let running = 0; pg.flow.insertAdjacentHTML('beforeend', tableHTML(c, null)); let tbl = pg.flow.lastElementChild;
    for (const o of rows) { const parts = rowHTML(c, o); const list = Array.isArray(parts) ? parts : [parts];
      list.forEach((html, pi) => { const tf = tbl.querySelector('tfoot'); tf.insertAdjacentHTML('beforebegin', html); const tb = tf.previousElementSibling;
        if (over() && tb !== tbl.querySelector('tbody.r')) { tb.remove(); tbl.querySelector('.cfv').textContent = fmt(running, c.cur); mk(false); pg.flow.insertAdjacentHTML('beforeend', tableHTML(c, running)); tbl = pg.flow.lastElementChild; tbl.querySelector('tfoot').insertAdjacentHTML('beforebegin', html); }
        if (pi === 0) running += lineAmt(o.it); }); }
    tbl.querySelector('tfoot').remove(); }
  const place = html => { pg.flow.insertAdjacentHTML('beforeend', html); const el = pg.flow.lastElementChild; if (over() && pg.flow.children.length > 1) { el.remove(); mk(false); pg.flow.insertAdjacentHTML('beforeend', html); } };
  place(summaryHTML(c)); bankVerHTML(c).forEach(place);
  let notes = notesFor(inv, c.S), start = 1;
  while (notes.length) { let k = notes.length, ok = false;
    while (k > 0) { pg.flow.insertAdjacentHTML('beforeend', `<div class="notes">${start > 1 ? `<div class="lbl">${tx(kLab('Terms & conditions'), 'Terms & conditions')} (continued)</div>` : L('div', 'lbl', 'Terms & conditions')}<ol start="${start}">${notes.slice(0, k).join('')}</ol></div>`); const el = pg.flow.lastElementChild; if (!over()) { ok = true; break; } el.remove(); k--; }
    if (!ok) { if (pg.flow.children.length === 0) { k = 1; pg.flow.insertAdjacentHTML('beforeend', `<div class="notes"><ol start="${start}">${notes[0]}</ol></div>`); } else { mk(false); continue; } }
    notes = notes.slice(k); start += k; if (notes.length) mk(false); }
  place(sigHTML(c));
  pages.forEach((p, i) => p.pw.querySelectorAll('.pgno').forEach(e => e.textContent = `Page ${i + 1} of ${pages.length}`));
  return pages.length;
}
