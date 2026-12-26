/* SIAM — payments in Hisaab and invoices in the portal, working as one.

   HOW IT IS KEPT: a link lives in one place, on the invoice. A payment, cost or
   supplier payment recorded there carries the id of its Hisaab line (hz) and how
   much of that line it used (hzv, in the line's own currency). Hisaab asks for the
   map and shows it, so the two sides can never say different things.

   WHAT A PAYMENT IS: the line in the bank sheet. The copies made from it (SIAM,
   AUS/JPN...) are where the money went, and are followed from there. Money that
   never touched a bank sheet is the line itself.

   WHO SEES WHAT: Hisaab only ever answers with accounts the signed-in person may
   open; the portal only with invoices they may open. Costs are for admins only. */
import * as E from './engine.js';
import * as DL from './deals.js';
const { $, $$, esc, num, fmt, ddmmyyyy, today, uid, r2 } = E;
let C, ST;
export function initLinks(ctx) { C = ctx; ST = ctx.ST; }
const nowIso = () => new Date().toISOString();
const me = () => (ST.prof && (ST.prof.name || ST.prof.username)) || '';
const A = () => C.isAdmin();
const H = () => { try { const f = $('#hisaabHost iframe'), w = f && f.contentWindow; return w && w.HisaabApp && w.HisaabApp.line && w.HisaabApp.ready() ? w.HisaabApp : null; } catch (e) { return null; } };
export const on = () => !ST.pv && C.hisaabOn() && !!(ST.hisaab && ST.hisaab.linked || H());
const safe = (f, d) => { try { return f(); } catch (e) { console.warn('hisaab', e); return d; } };
const money = (c, v) => `${esc(c)} ${fmt(v, c)}`;
const day = d => ddmmyyyy(d);
const live = i => i && (i.status === 'issued' || i.status === 'imported');

/* ------------------------------------------------------------------ the map */
const FOR = [['freight', 'Freight / shipping line'], ['repairs', 'Garage / repairs'], ['switchbl', 'Switch B/L charges'], ['transport', 'Inland transport'], ['docs', 'Documents & courier'], ['insp', 'Inspection'], ['port', 'Port & handling'], ['commission', 'Commission'], ['bank', 'Bank charges'], ['other', 'Something else']];
let IDX = null, SUG = null, sugAt = '', OUT = null, outAt = '';
const stamp = () => { const h = H(); return h ? safe(() => h.stamp(), 0) : -1; };
/* every link, by Hisaab line */
function index() {
  if (IDX) return IDX; IDX = new Map(); const add = (hz, o) => { if (!hz) return; if (!IDX.has(hz)) IDX.set(hz, []); IDX.get(hz).push(o); };
  ST.invoices.forEach(inv => { DL.dealOf(inv).payments.forEach(p => add(p.hz, { inv, kind: 'pay', rec: p })); });
  if (A()) ST.priv.forEach((p, id) => { const inv = ST.invoices.get(id); if (!inv) return; (p.costs || []).forEach(c => add(c.hz, { inv, kind: 'cost', rec: c })); Object.entries(p.supply || {}).forEach(([vid, s]) => (s.payments || []).forEach(x => add(x.hz, { inv, kind: 'sup', vid, rec: x }))); });
  return IDX;
}
/* invoices or books changed: forget what was worked out, tell the other side */
let tell = 0;
export function changed(from) { if (from !== 'hisaab') { IDX = null; SUG = null; OUT = null; CARD.clear(); } clearTimeout(tell); tell = setTimeout(() => { if (from !== 'hisaab') { const h = H(); if (h) safe(() => h.linksChanged()); } paintSlots(); }, 250); }
/* what Hisaab shows on its lines */
export function forHisaab() {
  if (ST.pv || !ST.ready.i) return { own: {}, sug: {} }; const at = String(stamp()); if (OUT) { if (outAt !== at) guessSoon(); return OUT; } const own = {}, sug = {};
  index().forEach((l, hz) => { own[hz] = l.map(x => { const m = DL.money(x.inv); return { id: x.inv.id, no: x.inv.no || 'Draft', tip: `${x.inv.no || 'Draft'} · ${x.inv.billTo?.name || ''} · ${what(x)}${x.kind === 'pay' && x.inv.status === 'issued' ? (m.bal > 0.005 ? ` · ${x.inv.currency} ${fmt(m.bal, x.inv.currency)} still due` : ' · paid in full') : ''}` }; }); });
  for (const k in GUESS) if (!own[k]) sug[k] = GUESS[k];
  outAt = ''; guessSoon(); return OUT = { own, sug };
}
/* finding likely invoices takes a moment: the sheet is drawn first, the "?" tags follow */
let GUESS = {}, guessT = 0;
function guessSoon() { if (guessT) return; guessT = setTimeout(() => { guessT = 0; const h = H(); if (!h || !OUT) return; const at = String(stamp()), sug = {}; suggestions().forEach(s => { sug[s.line.id] = { no: s.inv.no, tip: `${s.inv.no} · ${s.inv.billTo?.name || ''} (${s.why})` }; }); outAt = at; GUESS = sug; if (JSON.stringify(sug) !== JSON.stringify(OUT.sug)) { OUT = { own: OUT.own, sug }; safe(() => h.linksChanged()); } }, 350); }
const what = x => x.kind === 'pay' ? `${num(x.rec.credit) < 0 ? 'refund' : 'payment'} ${x.inv.currency} ${fmt(Math.abs(num(x.rec.credit)), x.inv.currency)}` : x.kind === 'sup' ? 'supplier payment' : (x.rec.desc || 'cost');

/* -------------------------------------------------------------------- money */
const RATE = l => num(l && l.rate) || 3.67;
const aed = (v, c, rate = 3.67) => c === 'AED' ? num(v) : c === 'USD' ? num(v) * rate : DL.conv(v, c, 'AED');
const lineAed = l => aed(l.n, l.cur, RATE(l));
/* how much of this payment is not on an invoice yet, in the line's own currency. A bank line and its copies share one pot. */
function left(l) {
  const ix = index(), h = H(); const used = x => (ix.get(x.id) || []).reduce((t, k) => t + (num(k.rec.hzv) ? aed(k.rec.hzv, k.rec.hzc || l.cur, RATE(l)) : aed(Math.abs(num(k.rec.credit) || num(k.rec.amount)), k.kind === 'pay' ? k.inv.currency : k.rec.cur || l.cur, RATE(l))), 0);
  const whole = lineAed(l); let rest = whole - used(l);
  if (l.bank) l.parts.forEach(p => { if (p.id) rest -= used(p); });
  else if (h) l.from.forEach(b => { const B = b.id && safe(() => h.line(b.id), null); if (B) { let r = lineAed(B) - used(B); B.parts.forEach(p => { if (p.id) r -= used(p); }); rest = Math.min(rest, r); } });
  return whole > 0 ? Math.max(0, r2(l.n * rest / whole)) : 0;
}
/* what `v` of this line counts for in another currency */
function worth(l, v, to) {
  if (l.cur === to) return r2(v);
  if (l.cur === 'AED' || to === 'AED' || to === 'USD') {
    const a = aed(v, l.cur, RATE(l)); if (to === 'AED') return r2(a);
    const b = [...String(l.details).matchAll(to === 'EUR' ? /(?:EUR[O]?|€)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:EUR[O]?|€)/gi : /\$\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*\$/g)].map(m => num(m[1] || m[2])).filter(n => n > 0 && Math.abs(aed(n, to, RATE(l)) - lineAed(l)) <= lineAed(l) * .06);      /* "($17,990)" is what was really paid */
    if (b.length && Math.abs(v - l.n) < 0.01 && (to === 'USD' || to === 'EUR')) return r2(b[0]);
    if (to === 'USD') return r2(a / RATE(l));
  }
  return r2(DL.conv(v, l.cur, to));
}

/* ------------------------------------------------- which invoice is it for? */
const COMMON = new Set('THE AND LLC LTD LIMITED CO COMPANY CORP INC FZE FZCO FZC DMCC SARL SRL GMBH PLC EST GENERAL TRADING TRADE MOTOR MOTORS AUTO AUTOS AUTOMOBILE AUTOMOBILES AUTOMOTIVE CAR CARS VEHICLE VEHICLES USED EXPORT IMPORT INTERNATIONAL GROUP GLOBAL ENTERPRISE ENTERPRISES CENTER CENTRE HOUSE GARAGE NEW MR MRS PAYMENT FROM MIDDLE EAST BUSINESS'.split(' '));
const words = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
function sameName(text, name) { const w = words(name).split(' ').filter(x => x.length > 2 && !COMMON.has(x)).slice(0, 2); if (!w.length || (w.length === 1 && w[0].length < 4)) return false; const t = ' ' + text + ' '; return w.every(x => t.includes(' ' + x + ' ')); }
const CARD = new Map();
/* the parts of an invoice that never change while matching, worked out once */
function card(inv) { let c = CARD.get(inv.id); if (c) return c; const k = n => words(n).split(' ').filter(x => x.length > 2 && !COMMON.has(x)).slice(0, 2); const names = [inv.billTo?.name, inv.billTo?.company].map(k).filter(w => w.length > 1 || (w[0] || '').length > 3).map(w => w.map(x => ' ' + x + ' ')); const p = A() && ST.priv.get(inv.id); const sup = p ? Object.values(p.supply || {}).map(x => ST.suppliers.get(x.supplierId)).filter(Boolean).map(x => x.name) : [];
  c = { no: flat(inv.no), vins: E.vinsOf(inv).map(flat).filter(x => x.length > 7), names, sup, m: DL.money(inv) }; CARD.set(inv.id, c); return c; }
const flat = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function score(l, inv, rest) {
  if (!inv.no) return null; const K = card(inv), m = K.m, t = l.__t ||= ' ' + words(l.details) + ' ', fl = l.__f ||= flat(l.details); let s = 0; const why = [];
  if (K.no.length > 5 && fl.includes(K.no)) { s += 100; why.push('the invoice number is in the details'); }
  if (K.vins.some(x => fl.includes(x) || fl.includes(x.slice(-7)))) { s += 80; why.push('the chassis number is in the details'); }
  const name = K.names.some(w => w.every(x => t.includes(x))); if (name) { s += 50; why.push('same name'); }
  if (!l.out) { const c = worth(l, rest, inv.currency), near = (x, tol = .004) => x > 0 && Math.abs(c - x) <= Math.max(1, x * tol); if (inv.status === 'issued' && m.bal <= 0.005) s -= 60;
    if (near(m.bal)) { s += 40; why.push(m.paid > 0 ? 'exactly the balance' : 'exactly the total'); } else if (!m.paid && [.1, .2, .25, .3, .4, .5, .6, .7, .8].some(k => near(m.total * k))) { s += 18; why.push(Math.round(c / m.total * 100) + '% advance'); } else if (c > m.bal * 1.02 && m.bal > 0) s -= 12;
    const age = (Date.parse(l.date) - Date.parse(inv.date || l.date)) / 864e5; if (age < -20) s -= 40; else if (age > 240) s -= 15; else s += 5 - Math.min(5, age / 30);
  } else if (K.sup.some(n => sameName(t.trim(), n))) { s += 45; why.push('the supplier of this order'); }
  return { inv, s, why: why.join(', '), name, sure: s >= 85 || (name && s >= 52) };
}
function rank(l, rest = left(l)) { const o = []; ST.invoices.forEach(i => { if (!live(i)) return; const r = score(l, i, rest); if (r) o.push(r); }); return o.sort((a, b) => b.s - a.s || (b.inv.date || '').localeCompare(a.inv.date || '')); }
/* money that arrived and most likely belongs to an unpaid invoice. Only pointed out, never linked by itself: releasing originals depends on it. */
export function suggestions() {
  const h = H(); if (!h || ST.pv || !ST.ready.i) return []; const at = String(stamp()); if (SUG && sugAt === at) return SUG; sugAt = at; SUG = []; const ix = index(), from = new Date(Date.now() - 150 * 864e5).toISOString().slice(0, 10), used = new Map();
  const ls = safe(() => h.lines({ from }), []).filter(l => !l.none && !ix.has(l.id) && !l.parts.some(p => ix.has(p.id)) && !l.from.some(p => ix.has(p.id)) && (!l.out || A()));
  const open = [...ST.invoices.values()].filter(i => i.status === 'issued' && i.no);
  ls.reverse().forEach(l => { const r = open.map(i => score(l, i, l.n)).filter(Boolean).sort((a, b) => b.s - a.s || (a.inv.date || '').localeCompare(b.inv.date || '')).filter(x => x.inv.status === 'issued' && (l.out ? x.s >= 80 : x.sure && DL.money(x.inv).bal > 0.005)); if (!r.length) return;
    const c = r.find(x => l.out || (used.get(x.inv.id) || 0) + worth(l, l.n, x.inv.currency) <= DL.money(x.inv).bal * 1.02 + 1) || (r[0].s >= 100 ? r[0] : null); if (!c) return; if (!l.out) used.set(c.inv.id, (used.get(c.inv.id) || 0) + worth(l, l.n, c.inv.currency)); SUG.push({ line: l, inv: c.inv, why: c.why, s: c.s, several: r.filter(x => x.s >= c.s - 4 && x.inv.id !== c.inv.id).length > 0 }); });
  return SUG = SUG.reverse();
}
/* links whose Hisaab line was deleted or changed since */
function broken() {
  const h = H(); if (!h || !safe(() => h.seesAll(), false)) return []; const o = [];
  index().forEach((l, hz) => { const x = safe(() => h.line(hz), null); l.forEach(k => { if (!x) o.push({ ...k, why: 'gone' }); else if (moved(k.rec, x)) o.push({ ...k, why: 'amount', line: x }); }); }); return o;
}

/* ----------------------------------------------------------- saving a link
   Staff can read their own invoices, so nothing about the accounts may be written there: no account
   name, no details, and when only a part of a line was used not even its full amount (just a mark
   that tells whether it changed). All of that is read live from Hisaab, by those who may see it. */
const mark = (id, n) => { let h = 5381; for (const c of id + ':' + r2(n).toFixed(2)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return (h % 9973).toString(36); };
const seen = (l, v) => Math.abs(num(v) - l.n) < 0.01 ? { hzn: l.n, hzm: '' } : { hzn: 0, hzm: mark(l.id, l.n) };
const moved = (r, l) => num(r.hzn) ? Math.abs(num(r.hzn) - l.n) > 0.01 : !!r.hzm && r.hzm !== mark(l.id, l.n);
async function link(l, inv, o) {
  const rec = { id: uid(), hz: l.id, hzv: r2(o.v), hzc: l.cur, ...seen(l, o.v), by: ST.user.uid, byName: me(), at: nowIso() };
  if (o.kind === 'pay') { await DL.putPayment(inv, { ...rec, date: l.date, amount: r2(o.v), cur: l.cur, credit: r2(o.credit), method: l.bank || /BANK/i.test(o.method || '') ? 'T.T.' : o.method || 'Cash', ref: '' }, `${num(o.credit) < 0 ? 'Refund' : 'Payment received'} ${l.cur} ${fmt(o.v, l.cur)}`); }
  else if (o.kind === 'sup') await DL.putSupplierPayment(inv, o.vid, { ...rec, date: l.date, amount: r2(o.v), cur: l.cur, ref: String(l.details || '').slice(0, 140) }, o.cost);
  else await DL.putCost(inv, { ...rec, date: l.date, amount: r2(o.v), cur: l.cur, desc: o.desc, to: String(l.details || '').replace(/^TO\s+/, '').slice(0, 80) });
  if (l.none) { const h = H(); if (h) safe(() => h.notForInvoice(l.id, false)); } changed();
}
async function unlink(x) { if (x.kind === 'pay') await DL.dropPayment(x.inv, x.rec.id, 'Payment record removed'); else if (x.kind === 'cost') await DL.dropCost(x.inv, x.rec.id); else await DL.dropSupplierPayment(x.inv, x.vid, x.rec.id); changed(); }
const run = async (b, f) => { if (b) b.disabled = true; try { return await f(); } catch (e) { console.warn(e); C.toast(C.errMsg(e), true); } finally { if (b) b.disabled = false; } };

/* ---------------------------------------------------------------- the parts */
/* "FAB BANK → SIAM 9,500 + AUS/JPN 8,490" */
const route = l => l.bank ? `<b>${esc(l.account)}</b>${l.parts.length ? ' <i>→</i> ' + l.parts.map(p => `<b>${esc(p.account)}</b>${l.parts.length > 1 && p.text ? ' ' + esc(p.text) : ''}`).join(' <i>+</i> ') : l.nocopy ? '' : ' <em>not copied to anyone yet</em>'}` : `${l.from.length ? l.from.map(p => `<b>${esc(p.account)}</b>`).join(' + ') + ' <i>→</i> ' : ''}<b>${esc(l.account)}</b>`;
const lineCard = (l, x = '') => `<div class="lkline"><div><b>${esc(l.details || 'No details')}</b><small>${esc(day(l.date))} · ${route(l)}</small></div><span class="${l.out ? 'due' : 'okc'}">${l.out ? '−' : '+'}${esc(l.text)}</span>${x}</div>`;
const invLine = (r, l) => { const i = r.inv, m = DL.money(i); return `<span class="lkm"><b>${esc(i.no || 'Draft')}</b> ${esc(i.billTo?.name || '')}<small>${esc(day(i.date))} · ${money(i.currency, m.total)}${l && l.out ? '' : i.status === 'imported' ? ' · archive' : m.bal > 0.005 ? ` · <span class="due">${fmt(m.bal, i.currency)} due</span>` : ' · paid'}${r.why ? ` · <em>${esc(r.why)}</em>` : ''}</small></span>`; };
const waitH = cb => { const t0 = Date.now(); C.ensureHisaab(true); (function go() { if (H()) return cb(true); if (Date.now() - t0 > 20000) return cb(false); setTimeout(go, 250); })(); };
const need = body => `<div class="lkwait"><span class="lkspin"></span><p>Opening Hisaab…</p></div>${body || ''}`;
const noH = '<div class="lkwait"><p><b>Hisaab did not open.</b><br>Open the Hisaab tab once, then try again.</p></div>';

/* =============================================== from a Hisaab line: its invoice */
export function openLine(id, o = {}) {
  const h = H(); if (!h) return; const l = safe(() => h.line(id), null); if (!l) return C.toast('That line is not there any more.', true);
  const ix = index(), fam = [l.id, ...l.parts.map(p => p.id), ...l.from.map(p => p.id)].filter(Boolean), have = fam.flatMap(x => ix.get(x) || []); const rest = left(l);
  const b = C.openModal(have.length ? 'Invoice of this payment' : 'Link to an invoice', `<div class="lk">${lineCard(l)}<div id="lkHave"></div><div id="lkPick"></div></div>`, false); const hv = $('#lkHave', b);
  hv.innerHTML = have.map((x, n) => { const m = DL.money(x.inv); return `<div class="lkcard"><div class="lkhd"><a href="#/${x.inv.status === 'issued' ? 'deal' : 'inv'}/${esc(x.inv.id)}">${esc(x.inv.no || 'Draft')}</a><span>${esc(x.inv.billTo?.name || '')}</span></div><p>${esc(what(x))[0].toUpperCase() + esc(what(x)).slice(1)}${x.kind === 'pay' ? ` of ${money(x.inv.currency, m.total)}. ${m.bal > 0.005 ? `<b class="due">${fmt(m.bal, x.inv.currency)} still due</b>` : '<b class="okc">Paid in full</b>'}` : ''}</p><div class="acts"><a class="btn sm pri" href="#/${x.inv.status === 'issued' ? 'deal' : 'inv'}/${esc(x.inv.id)}">Open the invoice</a><button class="btn sm" data-un="${n}">Unlink</button></div></div>`; }).join('');
  hv.onclick = async e => { const u = e.target.closest('[data-un]'); if (u) { await run(u, async () => { await unlink(have[+u.dataset.un]); C.closeModal(); C.toast('Unlinked. The money stays in Hisaab.'); }); return; } if (e.target.closest('a')) C.closeModal(); };
  const pk = $('#lkPick', b); if (l.out && !A()) { if (!have.length) pk.innerHTML = '<p class="hint">Only an admin can link money that goes out.</p>'; return; }
  const some = have.length && rest > 0.009, go = () => pickInvoice(pk, l, rest, { ...o, done: () => { const L = H() && H().line(l.id), r = L ? left(L) : 0; if (r > 0.009 && r > l.n * .01) { openLine(l.id); C.toast(`Linked. ${l.cur} ${fmt(r, l.cur)} of it is not on an invoice yet.`); } else { C.closeModal(); C.toast('Linked'); } } });
  if (!have.length) go(); else if (some) { pk.innerHTML = `<button class="btn" id="lkMore">Link the other ${money(l.cur, rest)} to another invoice</button>`; $('#lkMore', pk).onclick = go; }
}
function pickInvoice(host, l, rest, o) {
  const all = rank(l, rest); const mine = o.pre && all.find(x => x.inv.id === o.pre), best = all.filter(x => x.s >= 45 && x !== mine).slice(0, 4); if (mine) best.unshift(mine);
  host.innerHTML = `<input type="search" class="lkq" placeholder="Search invoice number, customer or car" autocomplete="off"><div class="lklist"></div><div class="acts lkft"><button class="btn" data-none>${l.none ? 'It may be for an invoice after all' : 'Not for an invoice'}</button></div>`;
  const q = $('.lkq', host), box = $('.lklist', host); let cur = null;
  const draw = () => { const k = q.value.trim().toUpperCase(); let r; if (k) r = all.filter(x => [x.inv.no, x.inv.billTo?.name, x.inv.billTo?.company, x.inv.billTo?.country, ...(x.inv.items || []).map(v => E.vTitle(v)), ...E.vinsOf(x.inv)].join(' ').toUpperCase().includes(k)).slice(0, 40);
    const row = x => `<div class="lkrow${cur === x.inv.id ? ' on' : ''}"><button type="button" data-inv="${esc(x.inv.id)}">${invLine(k ? { inv: x.inv, why: x.why } : x, l)}<i>${cur === x.inv.id ? '' : 'Choose'}</i></button>${cur === x.inv.id ? form(x) : ''}</div>`;
    const others = all.filter(x => !best.includes(x)).sort((a, b) => (b.inv.date || '').localeCompare(a.inv.date || '')).slice(0, 12);
    box.innerHTML = k ? (r.length ? r.map(row).join('') : '<p class="hint">No invoice matches.</p>') : (best.length ? `<h4>${mine ? 'This invoice' + (best.length > 1 ? ', and others that fit' : '') : 'Looks like it'}</h4>${best.map(row).join('')}` : '') + (others.length ? `<h4>${best.length ? 'Other invoices' : 'Latest invoices'}</h4>${others.map(row).join('')}` : ''); wire(); };
  const form = x => { const i = x.inv, m = DL.money(i), v = rest;
    if (!l.out) { let c = worth(l, v, i.currency); const over = m.bal > 0.005 && c > m.bal + 0.01 && i.status === 'issued'; const use = over ? m.bal : c, uv = over ? r2(v * m.bal / c) : v; return `<div class="lkform" data-kind="pay"><div class="sgrid"><label class="f"><span>Use from this payment (${esc(l.cur)})</span><input name="v" type="number" step="any" inputmode="decimal" value="${uv}"></label><label class="f"><span>Counts on the invoice as (${esc(i.currency)})</span><input name="credit" type="number" step="any" inputmode="decimal" value="${use}"></label></div><p class="hint" data-say></p><button class="btn pri" data-save>Link to ${esc(i.no)}</button></div>`; }
    const vs = (i.items || []).filter(y => y.kind === 'vehicle'), p = ST.priv.get(i.id) || {}; const guess = vs.length && (/supplier/.test(x.why) || /UNIT|HILUX|PURCHASE|TOYOTA|CAR\b/i.test(l.details)) ? 'v:' + vs[0].id : /FREIGHT|SHIPP|LINE\b|OCEAN/i.test(l.details) ? 'freight' : /GARAGE|REPAIR|WORKSHOP|PAINT/i.test(l.details) ? 'repairs' : /SWITCH/i.test(l.details) ? 'switchbl' : 'freight';
    return `<div class="lkform" data-kind="out"><div class="sgrid"><label class="f w2"><span>What was it for?</span><select name="what">${vs.map(y => `<option value="v:${esc(y.id)}" ${guess === 'v:' + y.id ? 'selected' : ''}>Buying the car: ${esc(E.vTitle(y))} ${esc(y.year || '')}</option>`).join('')}${FOR.map(([k, t]) => `<option value="${k}" ${guess === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="refund">Refund to the customer</option></select></label><label class="f"><span>Amount (${esc(l.cur)})</span><input name="v" type="number" step="any" inputmode="decimal" value="${v}"></label><label class="f" data-other hidden><span>What exactly?</span><input name="desc" autocomplete="off"></label><label class="f" data-cost><span>Full buying price (${esc(l.cur)})</span><input name="cost" type="number" step="any" inputmode="decimal"></label></div><p class="hint" data-say></p><button class="btn pri" data-save>Link to ${esc(i.no)}</button></div>`; };
  const wire = () => { const f = $('.lkform', box); if (!f) return; const x = all.find(y => y.inv.id === cur), i = x.inv, m = DL.money(i), g = n => f.querySelector(`[name=${n}]`), say = $('[data-say]', f);
    const upd = () => { const v = num(g('v').value); if (f.dataset.kind === 'pay') { const after = r2(m.bal - num(g('credit').value)); say.innerHTML = v > rest + 0.01 ? `<b class="due">Only ${money(l.cur, rest)} of this payment is free.</b>` : i.status === 'imported' ? 'This is an old invoice from the archive. The payment is kept with it for reference.' : after > 0.005 ? `${money(i.currency, after)} stays due after this.` : after < -0.005 ? `<b class="due">${money(i.currency, -after)} more than what is due.</b>` : '<b class="okc">Paid in full with this.</b>'; }
      else { const w = g('what').value, car = w.startsWith('v:'), s = car ? ((ST.priv.get(i.id) || {}).supply || {})[w.slice(2)] || {} : {}; $('[data-other]', f).hidden = w !== 'other'; $('[data-cost]', f).hidden = !car || num(s.cost) > 0; if (car && !g('cost').value) g('cost').placeholder = 'Same as this payment'; const sup = car && ST.suppliers.get(s.supplierId); say.innerHTML = v > rest + 0.01 ? `<b class="due">Only ${money(l.cur, rest)} of this payment is free.</b>` : w === 'refund' ? 'Goes back on what the customer still owes.' : car ? (num(s.cost) > 0 ? `${sup ? esc(sup.name) + ': b' : 'B'}uying price ${money(s.cur || 'USD', s.cost)}.` : 'Leave the full price empty if this paid for the whole car.') : 'Comes off the profit of this invoice. Only admins see it.'; } };
    if (f.dataset.kind === 'pay') { g('v').oninput = () => { g('credit').value = worth(l, num(g('v').value), i.currency); upd(); }; g('credit').oninput = upd; } else { g('v').oninput = upd; g('what').onchange = upd; } upd();
    $('[data-save]', f).onclick = async e => { const v = num(g('v').value); if (!(v > 0)) return C.toast('Enter the amount', true); if (v > rest + 0.01) return C.toast(`Only ${l.cur} ${fmt(rest, l.cur)} of this payment is free.`, true); let q2;
      if (f.dataset.kind === 'pay') { const c = num(g('credit').value); if (!(c > 0)) return C.toast('Enter what it counts as', true); q2 = { kind: 'pay', v, credit: c }; }
      else { const w = g('what').value; if (w === 'refund') q2 = { kind: 'pay', v, credit: -worth(l, v, i.currency) }; else if (w.startsWith('v:')) { const s = ((ST.priv.get(i.id) || {}).supply || {})[w.slice(2)] || {}; q2 = { kind: 'sup', vid: w.slice(2), v, cost: num(s.cost) > 0 ? null : { cost: num(g('cost').value) || v, cur: l.cur } }; } else { const t = w === 'other' ? g('desc').value.trim() : (FOR.find(y => y[0] === w) || [])[1]; if (!t) return C.toast('Write what it was for', true); q2 = { kind: 'cost', v, desc: t }; } }
      await run(e.currentTarget, async () => { await link(l, ST.invoices.get(i.id), q2); o.done(i); }); }; };
  box.onclick = e => { const r = e.target.closest('[data-inv]'); if (!r) return; cur = cur === r.dataset.inv ? null : r.dataset.inv; draw(); const f = $('.lkform', box); if (f) f.scrollIntoView({ block: 'nearest' }); };
  $('[data-none]', host).onclick = () => { const h = H(); if (h && safe(() => h.notForInvoice(l.id, !l.none), false)) { C.closeModal(); C.toast(l.none ? 'Back to normal' : 'Marked: not for an invoice'); changed(); } else C.toast('You cannot change that line in Hisaab.', true); };
  q.oninput = () => { cur = null; draw(); }; const g = o.pre || (best[0] && best[0].sure ? best[0].inv.id : null); if (g) cur = g; draw();
}

/* =================================================== from an invoice: its payment */
/* The window behind "+ Payment received": first what is already in Hisaab, then "it is not there yet". */
/* the bank picked last time comes first; until one is picked, FAB (WIO is closed). A new bank only has to be chosen once. */
const BK = 'siam.paybank';
function bankOrder(l) { let last = ''; try { last = localStorage.getItem(BK) || ''; } catch (e) {} const k = a => a.id === last ? 0 : !l.some(x => x.id === last) && /\bFAB\b/i.test(a.name) ? 0 : 1; return [...l].sort((a, b) => k(a) - k(b)); }
export function payWindow(inv, fallback) {
  if (!on()) return fallback(); const m = DL.money(inv), cur = inv.currency;
  const b = C.openModal('Payment received · ' + inv.no, need(`<div class="acts"><button class="btn" id="lkSkip">Record it without Hisaab</button></div>`), false); $('#lkSkip', b).onclick = () => { C.closeModal(); fallback(); };
  waitH(good => { if (!document.body.contains(b) || !$('.lkwait', b) || $('#modal').hidden) return; if (!good) { $('.lkwait', b).outerHTML = noH; return; } show(); });
  function show() {
    const h = H(), st = h.state(), banks = bankOrder(h.banks()), others = h.others(); const ix = index();
    const free = safe(() => h.lines({ out: false }), []).filter(l => !l.none && !(ix.has(l.id) && left(l) < 0.01)); const rk = free.map(l => ({ l, ...(score(l, inv, left(l)) || { s: -99 }) })).filter(x => left(x.l) > 0.009);
    const good = rk.filter(x => x.s >= 40).sort((a, b) => b.s - a.s).slice(0, 5), rest = rk.filter(x => !good.includes(x)).sort((a, b) => b.l.date.localeCompare(a.l.date));
    const due = Math.max(0, m.bal), hc = ['AED', 'USD', 'EUR'].includes(cur) ? cur : 'AED';
    b.innerHTML = `<div class="lk"><p class="lktop">${esc(inv.billTo.name)} · ${m.bal > 0.005 ? `<b class="due">${money(cur, m.bal)} due</b>` : '<b class="okc">paid in full</b>'}</p>
      <section class="lkcard"><h3>Is it already in Hisaab?</h3><input type="search" class="lkq" placeholder="Search name, amount or account" autocomplete="off"><div class="lklist" id="lkL"></div></section>
      <details class="lkcard" id="lkNew" ${good.length ? '' : 'open'}><summary><h3>Not there yet: add it</h3></summary>${st.canEdit && (banks.length || others.length) ? `<form id="lkF" class="sgrid" style="padding:0">
        <label class="f"><span>Amount received</span><input name="n" type="number" step="any" inputmode="decimal" required placeholder="${due ? fmt(hc === cur ? due : DL.conv(due, cur, hc), hc) : '0.00'}"></label><label class="f"><span>Currency</span><select name="cur">${['AED', 'USD', 'EUR'].map(c => `<option ${c === hc ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="f w2"><span>Which bank did it come into?</span><select name="to">${banks.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}${others.length ? `<optgroup label="Not through a bank">${others.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</optgroup>` : ''}<option value="">Do not put it in Hisaab</option></select></label>
        <label class="f"><span>Date</span><input name="date" type="date" value="${today()}" required></label><label class="f"><span>Counts as (${esc(cur)})</span><input name="credit" type="number" step="any" inputmode="decimal" placeholder="Filled in for you"></label>
        <label class="f w2"><span>Details in Hisaab</span><input name="d" autocomplete="off" value="${esc(`FROM ${String(inv.billTo.name || '').toUpperCase()} — ${inv.no}`)}"></label><p class="hint w2" data-say></p><div class="w2 acts" style="margin:0"><button class="btn pri" type="submit">Save payment</button></div></form>` : '<p class="hint">You cannot add to Hisaab. Record it without Hisaab instead.</p><button class="btn" id="lkSkip2">Record it without Hisaab</button>'}</details></div>`;
    const s2 = $('#lkSkip2', b); if (s2) s2.onclick = () => { C.closeModal(); fallback(); };
    const L = $('#lkL', b), q = $('.lkq', b); let pick = null; const lrow = x => { const v = left(x.l), c = worth(x.l, v, cur), use = due && c > due + .01 ? due : c; return `<div class="lkrow${pick === x.l.id ? ' on' : ''}"><button type="button" data-l="${esc(x.l.id)}">${lineCard(x.l)}${x.why ? `<small class="lkwhy">${esc(x.why)}</small>` : ''}</button>${pick === x.l.id ? `<div class="lkform"><div class="sgrid"><label class="f"><span>Counts on this invoice as (${esc(cur)})</span><input name="credit" type="number" step="any" inputmode="decimal" value="${use}"></label></div><button class="btn pri" data-save>Link this payment</button></div>` : ''}</div>`; };
    const draw = () => { const k = q.value.trim().toUpperCase().replace(/,/g, ''); const r = k ? rk.filter(x => [x.l.details, x.l.account, x.l.text, ddmmyyyy(x.l.date), ...x.l.parts.map(p => p.account)].join(' ').toUpperCase().replace(/,/g, '').includes(k)).sort((a, b) => b.l.date.localeCompare(a.l.date)).slice(0, 40) : good.length ? good : rest.slice(0, 3);
      L.innerHTML = (k || good.length ? '' : '<p class="hint">Nothing with this name or amount. The latest money in:</p>') + (r.map(lrow).join('') || '<p class="hint">Nothing matches.</p>'); };
    L.onclick = async e => { const sv = e.target.closest('[data-save]'); if (sv) { const x = rk.find(y => y.l.id === pick), c = num($('.lkform [name=credit]', L).value); if (!(c > 0)) return C.toast('Enter what it counts as', true); const v0 = left(x.l), full = worth(x.l, v0, cur); await run(sv, async () => { await link(x.l, ST.invoices.get(inv.id), { kind: 'pay', v: c < full - 0.01 ? r2(v0 * c / full) : v0, credit: c }); C.closeModal(); C.toast('Payment linked'); }); return; } const r = e.target.closest('[data-l]'); if (r) { pick = pick === r.dataset.l ? null : r.dataset.l; draw(); } };
    q.oninput = () => { pick = null; draw(); }; draw(); const f = $('#lkF', b); if (!f) return;
    const say = $('[data-say]', f), asCur = () => { const n = num(f.n.value); return f.cur.value === cur ? n : f.cur.value === 'AED' && cur === 'USD' ? r2(n / st.rate) : f.cur.value === 'USD' && cur === 'AED' ? r2(n * st.rate) : r2(DL.conv(n, f.cur.value, cur)); };
    const upd = () => { const c = num(f.credit.value) || asCur(), a = r2(m.bal - c), bank = banks.some(x => x.id === f.to.value); f.credit.placeholder = c ? fmt(c, cur) : 'Filled in for you'; f.d.closest('label').hidden = !f.to.value;
      say.innerHTML = (c > 0 ? (a > 0.005 ? `${money(cur, a)} stays due. ` : a < -0.005 ? `<b class="due">${money(cur, -a)} more than what is due.</b> ` : '<b class="okc">Paid in full with this.</b> ') : '') + (bank ? `It waits in ${esc(f.to.selectedOptions[0].textContent)} as “expected” until the bank statement confirms it. Copy or split it from there as usual.` : ''); };
    f.oninput = upd; f.onchange = upd; upd();
    f.onsubmit = async e => { e.preventDefault(); const n = num(f.n.value), credit = num(f.credit.value) || asCur(); if (!(n > 0)) return C.toast('Enter the amount', true); const btn = $('button[type=submit]', f), rec = { id: uid(), date: f.date.value, amount: n, cur: f.cur.value, credit, by: ST.user.uid, byName: me(), at: nowIso(), ref: '' }, bank = banks.find(x => x.id === f.to.value);
      const twin = f.to.value && rk.find(x => x.l.cur === f.cur.value && Math.abs(x.l.n - n) < 0.01 && Math.abs(Date.parse(x.l.date) - Date.parse(f.date.value)) <= 10 * 864e5); if (twin && !f.dataset.sure) { f.dataset.sure = 1; q.value = ''; pick = twin.l.id; good.unshift(twin); draw(); L.scrollIntoView({ block: 'nearest' }); return C.toast('This looks like one already in Hisaab. Link that one, or press Save again to add another.', true); }
      await run(btn, async () => { let id = '';
        if (f.to.value) { const r = H().addForInvoice({ accountId: f.to.value, n, cur: f.cur.value, date: f.date.value, details: f.d.value, bankPaid: false }); if (r.error) { C.toast(r.error, true); return; } id = r.id; const L2 = H().line(id); Object.assign(rec, { hz: id, hzv: L2.n, hzc: L2.cur, ...seen(L2, L2.n), hzNew: true }); }
        rec.method = bank ? 'T.T.' : /CASH/i.test((others.find(x => x.id === f.to.value) || {}).name || '') ? 'Cash' : 'T.T.';
        try { await DL.putPayment(ST.invoices.get(inv.id), rec, `Payment received ${rec.cur} ${fmt(n, rec.cur)}`); } catch (er) { if (id) safe(() => H().removeLine(id)); throw er; }
        if (bank) try { localStorage.setItem(BK, bank.id); } catch (er) {}
        changed(); C.closeModal(); C.toast(id ? `Saved on ${inv.no} and in Hisaab` : 'Payment saved'); }); };
  }
}
/* money that went out for this order */
export function costWindow(inv) {
  const b = C.openModal('Money out for ' + inv.no, need(), false);
  waitH(good => { if ($('#modal').hidden || !$('.lkwait', b)) return; if (!good) { $('.lkwait', b).outerHTML = noH; return; } const h = H(), ix = index(); const rk = safe(() => h.lines({ out: true }), []).filter(l => !l.none && left(l) > 0.009).map(l => ({ l, ...(score(l, inv, left(l)) || { s: 0, why: '' }) })); const good2 = rk.filter(x => x.s >= 40).sort((a, b) => b.s - a.s).slice(0, 6);
    b.innerHTML = `<div class="lk"><p class="lktop">Pick the payment in Hisaab: freight, garage, switch B/L, the car itself…</p><section class="lkcard"><input type="search" class="lkq" placeholder="Search name, amount or account" autocomplete="off"><div class="lklist" id="lkL"></div></section></div>`; const q = $('.lkq', b), L = $('#lkL', b);
    const draw = () => { const k = q.value.trim().toUpperCase().replace(/,/g, ''); const r = k ? rk.filter(x => [x.l.details, x.l.account, x.l.text, ddmmyyyy(x.l.date), ...x.l.parts.map(p => p.account)].join(' ').toUpperCase().replace(/,/g, '').includes(k)).slice(0, 40) : [...good2, ...rk.filter(x => !good2.includes(x)).slice(0, 12)]; L.innerHTML = r.map(x => `<div class="lkrow"><button type="button" data-l="${esc(x.l.id)}">${lineCard(x.l)}${x.why ? `<small class="lkwhy">${esc(x.why)}</small>` : ''}</button></div>`).join('') || '<p class="hint">Nothing matches.</p>'; }; q.oninput = draw; draw();
    L.onclick = e => { const r = e.target.closest('[data-l]'); if (r) openLine(r.dataset.l, { pre: inv.id }); }; });
}
/* give a payment that was typed on the invoice its Hisaab line */
export function attach(inv, recId) {
  const rec = DL.dealOf(inv).payments.find(p => p.id === recId); if (!rec) return; const b = C.openModal('Find this payment in Hisaab', need(), false);
  waitH(good => { if ($('#modal').hidden || !$('.lkwait', b)) return; if (!good) { $('.lkwait', b).outerHTML = noH; return; } const h = H(), amt = aed(rec.amount, rec.cur, h.state().rate); const near = l => Math.abs(lineAed(l) - amt) / (amt || 1) + Math.abs(Date.parse(l.date) - Date.parse(rec.date || l.date)) / 864e5 / 60 - (sameName(words(l.details), inv.billTo?.name) ? .5 : 0); const all = safe(() => h.lines({ out: num(rec.credit) < 0 }), []).filter(l => left(l) > 0.009).sort((x, y) => near(x) - near(y));
    b.innerHTML = `<div class="lk"><p class="lktop">${money(rec.cur, rec.amount)} on ${esc(day(rec.date))}. Which line is it?</p><section class="lkcard"><input type="search" class="lkq" placeholder="Search name, amount or account" autocomplete="off"><div class="lklist" id="lkL"></div></section></div>`; const q = $('.lkq', b), L = $('#lkL', b); const draw = () => { const k = q.value.trim().toUpperCase().replace(/,/g, ''); L.innerHTML = (k ? all.filter(l => [l.details, l.account, l.text].join(' ').toUpperCase().replace(/,/g, '').includes(k)) : all).slice(0, k ? 40 : 8).map(l => `<div class="lkrow"><button type="button" data-l="${esc(l.id)}">${lineCard(l)}</button></div>`).join('') || '<p class="hint">Nothing matches.</p>'; }; q.oninput = draw; draw();
    L.onclick = async e => { const r = e.target.closest('[data-l]'); if (!r) return; const l = all.find(x => x.id === r.dataset.l); await run(r, async () => { const v = Math.min(left(l), l.cur === rec.cur ? num(rec.amount) : r2(l.n * Math.min(1, amt / lineAed(l)))); await DL.patchPayment(ST.invoices.get(inv.id), recId, { hz: l.id, hzv: r2(v), hzc: l.cur, ...seen(l, v) }, ''); changed(); C.closeModal(); C.toast('Linked'); }); }; });
}
/* remove a payment from an invoice */
export async function removePayment(inv, recId) {
  const rec = DL.dealOf(inv).payments.find(p => p.id === recId); if (!rec) return; const h = H(), l = rec.hz && h && safe(() => h.line(rec.hz), null); const both = rec.hzNew && l && l.pend;
  const b = C.openModal('Remove this payment?', `<div class="panel" style="padding:16px"><p style="margin:0 0 14px">${money(rec.cur, rec.amount)} on ${esc(day(rec.date))} comes off ${esc(inv.no)}.${rec.hz ? both ? ' You added it from here, and no bank statement has confirmed it yet.' : ' The money itself stays in Hisaab.' : ''}</p><div class="acts">${both ? '<button class="btn danger" data-r="both">Remove it here and in Hisaab</button>' : ''}<button class="btn ${both ? '' : 'danger'}" data-r="one">${both ? 'Only here' : 'Remove'}</button><button class="btn" data-x>Cancel</button></div></div>`, false);
  b.onclick = async e => { const r = e.target.closest('[data-r]'); if (!r) return; await run(r, async () => { await DL.dropPayment(ST.invoices.get(inv.id), recId, 'Payment record deleted'); if (r.dataset.r === 'both') safe(() => H().removeLine(rec.hz)); changed(); C.closeModal(); C.toast('Removed'); }); };
}

/* ==================================================== shown on the invoice pages */
/* where a recorded payment is in Hisaab. Filled in once Hisaab is open. */
export const slot = (inv, kind, rec, vid = '') => on() || (rec.hz && C.hisaabOn()) ? `<div class="lkslot" data-lk="${esc(rec.hz || '')}" data-kind="${kind}" data-inv="${esc(inv.id)}" data-rec="${esc(rec.id)}" data-vid="${esc(vid)}"></div>` : '';
export function paintSlots() {
  const ss = $$('.lkslot'); if (!ss.length) { paintReview(); return; } const h = H();
  ss.forEach(s => { const hz = s.dataset.lk, inv = ST.invoices.get(s.dataset.inv); let t = '';
    if (!hz) { if (s.dataset.kind === 'pay' && h) t = '<button class="linkbtn" data-lkdo="attach">Find it in Hisaab</button>'; }
    else if (!h) t = '<small>In Hisaab</small>';
    else { const l = safe(() => h.line(hz), null), r = l && inv && s.dataset.kind === 'pay' ? DL.dealOf(inv).payments.find(p => p.id === s.dataset.rec) : null;
      if (l) t = `<button class="lkgo" data-lkdo="go" title="Show it in Hisaab">🧾 ${route(l)}</button>${l.details ? `<small>${esc(l.details)}</small>` : ''}${l.pend ? '<small class="lkpend">expected, not on a bank statement yet</small>' : ''}${r && moved(r, l) ? `<small class="due">Hisaab now says ${esc(l.text)}. ${num(r.hzn) ? '<button class="linkbtn" data-lkdo="sync">Update this payment</button>' : '<button class="linkbtn" data-lkdo="check">Check it</button>'}</small>` : ''}`;
      else t = safe(() => h.seesAll(), false) ? '<small class="due">This line is no longer in Hisaab. <button class="linkbtn" data-lkdo="attach">Find it again</button></small>' : '<small>In an account you cannot open</small>'; }
    if (s.__t !== t) { s.__t = t; s.innerHTML = t; } }); paintReview();
}
document.addEventListener('click', async e => { const b = e.target.closest('[data-lkdo]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const s = b.closest('.lkslot'), inv = s && ST.invoices.get(s.dataset.inv);
  if (b.dataset.lkdo === 'review') return review(); if (!s) return; if (b.dataset.lkdo === 'go') return goLine(s.dataset.lk); if (b.dataset.lkdo === 'check') return openLine(s.dataset.lk); if (b.dataset.lkdo === 'attach') return attach(inv, s.dataset.rec);
  if (b.dataset.lkdo === 'sync') { const l = H() && H().line(s.dataset.lk), r = DL.dealOf(inv).payments.find(p => p.id === s.dataset.rec); if (!l || !r) return; const v = l.n; await run(b, async () => { await DL.patchPayment(inv, r.id, { hzv: v, ...seen(l, v), hzc: l.cur, amount: l.cur === r.cur ? v : r.amount, date: l.date, credit: r2(num(r.credit) * l.n / num(r.hzn)) }, `Payment corrected: ${l.cur} ${fmt(v, l.cur)}`); changed(); C.toast('Updated'); }); } });
export function goLine(id) { location.hash = '#/hisaab'; const t0 = Date.now(); (function go() { const h = H(); if (h && $('#hzSlot')) { if (!safe(() => h.goTo(id), false)) C.toast('That line is not there any more.', true); return; } if (Date.now() - t0 < 15000) setTimeout(go, 200); })(); }
/* the short list on the invoice page */
export function invoiceBlock(inv) {
  const ps = DL.dealOf(inv).payments; if (!live(inv) || !ps.length) return ''; const m = DL.money(inv);
  return `<h3>Payments (${ps.length})</h3><ul class="vlist lkpays">${ps.map(p => `<li><b>${num(p.credit) < 0 ? 'Refund ' : ''}${esc(p.cur)} ${fmt(p.amount, p.cur)}</b>${esc(day(p.date))}${p.cur !== inv.currency ? ` · counts as ${money(inv.currency, p.credit)}` : ''}${slot(inv, 'pay', p)}</li>`).join('')}</ul>${inv.status === 'issued' ? `<div class="sub">${m.bal > 0.005 ? `<b class="due">${money(inv.currency, m.bal)} still due</b>` : '<b class="okc">Paid in full</b>'}</div>` : ''}`;
}

/* =============================================== the list of matches to confirm */
export const waiting = () => on() && H() ? suggestions().length + broken().length : 0;
let REV = '';      /* what the card said last, so it does not blink when the page is drawn again */
export const reviewCard = () => on() ? `<div id="lkReview">${H() ? REV : ''}</div>` : '';
export function paintReview() { const el = $('#lkReview'); if (!el) return; const n = waiting(), t = n ? `<button type="button" class="lkbanner" data-lkdo="review"><b>${n}</b><span>${n === 1 ? 'payment' : 'payments'} to check between Hisaab and your invoices</span></button>` : ''; REV = t; if (el.__t !== t) { el.__t = t; el.innerHTML = t; } }
export function review() {
  const b = C.openModal('Payments and invoices', need(), true);
  waitH(good => { if ($('#modal').hidden || !$('.lkwait', b)) return; if (!good) { $('.lkwait', b).outerHTML = noH; return; } draw(); });
  function draw() {
    SUG = null; const s = suggestions(), br = broken(); if (!s.length && !br.length) { b.innerHTML = '<div class="lkwait"><p><b>Everything is in order.</b><br>No payment in Hisaab is waiting for an invoice.</p></div>'; return; }
    b.innerHTML = `<div class="lk wide">${br.length ? `<section class="lkcard"><h3>Needs a look</h3>${br.map(x => `<div class="lkpair"><div><b>${esc(x.inv.no)}</b> ${esc(x.inv.billTo?.name || '')}<small>${esc(what(x))}: ${x.why === 'gone' ? 'its line is no longer in Hisaab' : 'the amount was changed in Hisaab to ' + esc(x.line.text)}</small></div><a class="btn sm" data-x2 href="#/${x.inv.status === 'issued' ? 'deal' : 'inv'}/${esc(x.inv.id)}">Open</a></div>`).join('')}</section>` : ''}
      ${s.length ? `<section class="lkcard"><h3>Looks like these belong together</h3><p class="hint">Untick what is wrong. Nothing is linked until you press the button.</p>${s.map((x, n) => { const l = x.line, m = DL.money(x.inv), c = worth(l, l.n, x.inv.currency); return `<div class="lkpair"><label><input type="checkbox" data-n="${n}" ${!l.out && !x.several && x.s >= 52 ? 'checked' : ''}><span>${lineCard(l)}</span></label><div class="lkto"><b>${esc(x.inv.no)}</b> ${esc(x.inv.billTo?.name || '')}<small>${l.out ? 'money out' : `counts as ${money(x.inv.currency, Math.min(c, m.bal || c))} of ${fmt(m.bal, x.inv.currency)} due`} · ${esc(x.why)}${x.several ? ' · <b class="due">other invoices fit too</b>' : ''}</small></div><div class="lkb"><button class="btn sm" data-o="${n}">${l.out ? 'Link…' : 'Other…'}</button><button class="btn sm" data-no="${n}">Not for an invoice</button></div></div>`; }).join('')}<div class="acts"><button class="btn pri" id="lkAll"></button></div></section>` : ''}</div>`;
    const go = $('#lkAll', b), cnt = () => { if (!go) return; const k = $$('[data-n]:checked', b).length; go.textContent = k ? `Link ${k} payment${k === 1 ? '' : 's'}` : 'Tick the right ones'; go.disabled = !k; }; $$('[data-n]', b).forEach(c => { if (s[+c.dataset.n].line.out) c.disabled = true; c.onchange = cnt; }); cnt();
    if (go) go.onclick = () => run(go, async () => { let k = 0; for (const c of $$('[data-n]:checked', b)) { const x = s[+c.dataset.n], inv = ST.invoices.get(x.inv.id), l = x.line, m = DL.money(inv), w = worth(l, l.n, inv.currency), over = w > m.bal + 0.01 && m.bal > 0; if (m.bal <= 0.005) continue; await link(l, inv, { kind: 'pay', v: over ? r2(l.n * m.bal / w) : l.n, credit: over ? m.bal : w }); k++; } C.toast(k + (k === 1 ? ' payment' : ' payments') + ' linked'); draw(); });
    b.onclick = e => { if (e.target.closest('[data-x2]')) return C.closeModal(); const n = e.target.closest('[data-no]'), o = e.target.closest('[data-o]'); if (n) { const h = H(); if (h && safe(() => h.notForInvoice(s[+n.dataset.no].line.id, true), false)) { changed(); draw(); } } if (o) openLine(s[+o.dataset.o].line.id, { pre: s[+o.dataset.o].inv.id }); };
  }
}
