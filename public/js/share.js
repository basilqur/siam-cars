/* SIAM Invoice Portal — sharing: real PDF from the phone/computer, and private links that show as a card in WhatsApp. */
import * as E from './engine.js';
const { $, $$, esc, fmt, ddmmyyyy } = E;
let C, ST, F;
export function initShare(ctx) { C = ctx; ST = ctx.ST; F = ctx.F; }
const D = (...p) => F.doc(ST.db, ...p);
const nowIso = () => new Date().toISOString();
const isPhone = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

/* ---------- PDF ---------- */
let libs = null;
function loadLibs() { return libs ||= Promise.all([C.loadScript('vendor/html2canvas.min.js'), C.loadScript('vendor/jspdf.umd.min.js')]).catch(e => { libs = null; throw e; }); }

// SVG pictures inside the invoice point at shared patterns; a PDF snapshot needs each picture to carry its own copy.
function flattenSvgs(root) {
  const defs = document.getElementById('defsIn'); const page = root.closest('.page') || root;
  const cs = getComputedStyle(page); const vC = cs.getPropertyValue('--c').trim() || '#141414', vA = cs.getPropertyValue('--a').trim() || '#b8893a';
  $$('svg', root).forEach(svg => {
    const need = new Set(), seen = new Set();
    const scan = el => $$('[href],[*|href]', el).concat(el.matches && el.matches('[href]') ? [el] : []).forEach(u => { const h = u.getAttribute('href') || u.getAttribute('xlink:href') || ''; if (h.startsWith('#')) need.add(h.slice(1)); });
    scan(svg);
    if (need.size && defs) {
      const box = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      while (need.size) { const id = need.values().next().value; need.delete(id); if (seen.has(id)) continue; seen.add(id); const src = defs.querySelector('#' + CSS.escape(id)); if (!src) continue; const cl = src.cloneNode(true); box.appendChild(cl); scan(cl); [...need].forEach(n => { if (seen.has(n)) need.delete(n); }); }
      svg.insertBefore(box, svg.firstChild);
    }
    const col = getComputedStyle(svg).color; svg.style.color = col;
    svg.querySelectorAll('*').forEach(el => { for (const a of ['fill', 'stroke', 'style', 'stop-color']) { const v = el.getAttribute(a); if (v && v.includes('var(')) el.setAttribute(a, v.replace(/var\(--c\)/g, vC).replace(/var\(--a\)/g, vA)); } });
    if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  });
}

export async function makePdf(inv, onStep) {
  await loadLibs();
  const host = document.createElement('div'); host.style.cssText = `position:fixed;left:-20000px;top:0;width:${E.PW}px;background:#fff;z-index:-1`; host.className = 'pdfhost'; document.body.appendChild(host);
  try {
    await E.renderInto(host, inv, 1); await new Promise(r => setTimeout(r, 120));
    const pages = $$('.page', host); const { jsPDF } = window.jspdf; const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    pdf.setProperties({ title: `${(E.DOCS[inv.type] || {}).t || 'Invoice'} ${inv.no || ''}`.trim(), subject: inv.billTo?.name || '', creator: 'SIAM Invoice Portal' });
    for (let i = 0; i < pages.length; i++) {
      onStep && onStep(i + 1, pages.length); flattenSvgs(pages[i]);
      const cv = await window.html2canvas(pages[i], { scale: 2.6, backgroundColor: '#ffffff', useCORS: true, logging: false, width: Math.round(E.PW), height: Math.round(E.PH), windowWidth: Math.round(E.PW) });
      if (i) pdf.addPage('a4', 'portrait');
      pdf.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }
    return pdf.output('blob');
  } finally { host.remove(); }
}
export const pdfName = inv => `${inv.no || 'DRAFT'} ${inv.billTo?.name || ''}`.trim().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 90) + '.pdf';

/* An iPhone only opens its share menu straight after a tap. If making the PDF took
   longer than that, ask for one more tap instead of failing. */
function askShare(file, inv) {
  const b = C.openModal('PDF ready', '<div class="sharebox"><section><h3>' + esc(file.name) + '</h3><p class="hint">Tap to choose WhatsApp, Mail, Print or Files.</p><button class="btn pri" id="shNow">Share PDF</button></section></div>', false);
  $('#shNow', b).onclick = async () => { try { await navigator.share({ files: [file], title: file.name.replace(/\.pdf$/, '') }); C.logAct('share', `Shared the PDF of ${inv.no}`, inv.id); const x = document.querySelector('#modal [data-x]'); if (x) x.click(); } catch (e) { if (e.name !== 'AbortError') C.toast('Could not share: ' + (e.message || e), true); } };
}
export async function sharePdf(inv, btn) {
  const old = btn ? btn.innerHTML : ''; const set = t => { if (btn) btn.innerHTML = t; };
  if (btn) btn.disabled = true;
  try {
    set('Making PDF…'); const blob = await makePdf(inv, (i, n) => set(`Making PDF… ${i}/${n}`)); const name = pdfName(inv);
    const file = new File([blob], name, { type: 'application/pdf' });
    if (isPhone() && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name.replace(/\.pdf$/, '') }); C.logAct('share', `Shared the PDF of ${inv.no}`, inv.id); } catch (e) { if (e.name === 'NotAllowedError') askShare(file, inv); else if (e.name !== 'AbortError') throw e; }
    } else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); C.toast('PDF downloaded'); C.logAct('share', `Downloaded the PDF of ${inv.no}`, inv.id); }
  } catch (e) { console.warn(e); C.toast('Could not make the PDF: ' + (e.message || e), true); }
  finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}

/* ---------- link card picture for WhatsApp (1200 × 630) ---------- */
const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
async function cardJpeg(inv, co) {
  try { await Promise.all(['700 40px Cinzel', '600 30px Inter', '700 64px Inter'].map(f => document.fonts.load(f))); } catch (e) { }
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const navy = E.safeColor(co.color, '#0f2d63'), gold = E.safeColor(co.accent, '#c49a45'); const T = E.totals(inv); const doc = (E.DOCS[inv.type] || {}).t || 'Invoice';
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  g.fillStyle = navy; g.fillRect(0, 0, W, 150);
  g.fillStyle = gold; g.fillRect(0, 150, W, 6);
  const logo = await loadImg(C.assetSrc(co.logo));
  let x = 56; if (logo) { const h = 96, w = Math.min(300, logo.width * h / logo.height); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect ? g.roundRect(44, 27, w + 24, h, 12) : g.rect(44, 27, w + 24, h); g.fill(); g.drawImage(logo, 56, 27, w, h); x = 56 + w + 40; }
  g.fillStyle = '#ffffff'; g.font = '700 40px Cinzel, serif'; g.textBaseline = 'middle'; fitText(g, (co.legal || '').toUpperCase(), x, 75, W - x - 50, 40, 'Cinzel, serif', 700);
  g.textBaseline = 'alphabetic';
  g.fillStyle = gold; g.font = '700 30px Inter, sans-serif'; g.fillText(doc.toUpperCase(), 56, 232);
  g.fillStyle = '#121417'; g.font = '700 60px Inter, sans-serif'; fitText(g, inv.no || '', 56, 300, 1090, 60, 'Inter, sans-serif', 700);
  g.fillStyle = '#4a4e57'; g.font = '500 32px Inter, sans-serif'; fitText(g, 'For ' + (inv.billTo?.name || ''), 56, 360, 1090, 32, 'Inter, sans-serif', 500);
  const vs = (inv.items || []).filter(i => i.kind === 'vehicle').map(v => `${E.vTitle(v)}${Number(v.qty) > 1 ? ' × ' + v.qty : ''}`); if (vs.length) { g.fillStyle = '#4a4e57'; g.font = '500 28px Inter, sans-serif'; fitText(g, vs.slice(0, 3).join(' · ') + (vs.length > 3 ? ` +${vs.length - 3}` : ''), 56, 408, 1090, 28, 'Inter, sans-serif', 500); }
  g.fillStyle = navy; g.beginPath(); g.roundRect ? g.roundRect(56, 450, 1088, 112, 16) : g.rect(56, 450, 1088, 112); g.fill();
  g.fillStyle = gold; g.font = '700 26px Inter, sans-serif'; g.fillText(`TOTAL ${inv.incoterm || ''}`.trim(), 86, 515);
  g.fillStyle = '#ffffff'; g.font = '700 54px Inter, sans-serif'; g.textAlign = 'right'; fitText(g, `${inv.currency} ${fmt(T.total, inv.currency)}`, 1114, 527, 760, 54, 'Inter, sans-serif', 700, 'right'); g.textAlign = 'left';
  g.fillStyle = '#6b7079'; g.font = '500 24px Inter, sans-serif'; g.fillText(`Dated ${ddmmyyyy(inv.date)} · Security code ${inv.code || ''} · Tap to view and download`, 56, 604);
  return cv.toDataURL('image/jpeg', 0.82);
}
function fitText(g, t, x, y, maxW, size, fam, wt, align) { let s = size; g.font = `${wt} ${s}px ${fam}`; while (g.measureText(t).width > maxW && s > 14) { s -= 2; g.font = `${wt} ${s}px ${fam}`; } g.textAlign = align || 'left'; g.fillText(t, x, y); }

/* ---------- private share links ---------- */
const AB = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newSid = () => { const b = crypto.getRandomValues(new Uint8Array(12)); return [...b].map(x => AB[x % 32]).join(''); };
export const shareBase = () => C.verifyBase();
export const shareUrl = sid => shareBase() + 'i/' + sid;
function strip(inv) { const o = JSON.parse(JSON.stringify(inv)); for (const k of ['deal', 'prevCodes', '_s', 'importFile', 'importSheet', 'source', 'share', 'createdBy', 'issuedBy', 'customerKey', 'enqId', 'bookSet', 'books']) delete o[k]; return o; }
async function ensureShare(inv) {
  if (inv.share && inv.share.sid) { try { const s = await F.getDoc(D('shares', inv.share.sid)); if (s.exists()) return { ...s.data(), sid: inv.share.sid }; } catch (e) { console.warn(e); } }
  const S = ST.settings, co = S.co[inv.co]; const sid = newSid(); const T = E.totals(inv); const doc = (E.DOCS[inv.type] || {}).t || 'Invoice';
  const vs = (inv.items || []).filter(i => i.kind === 'vehicle').map(v => `${E.vTitle(v)}${Number(v.qty) > 1 ? ' × ' + v.qty : ''}`);
  const sh = { sid, invId: inv.id, no: inv.no || '', code: inv.code || '', co: inv.co, active: true, views: 0, lastView: '', by: ST.user.uid, byName: ST.prof.name || ST.prof.username || '', createdAt: nowIso(),
    title: `${doc} ${inv.no || ''} · ${co.short || co.legal}`.trim(), desc: `${co.legal} · ${inv.currency} ${fmt(T.total, inv.currency)} ${inv.incoterm || ''} · For ${inv.billTo?.name || ''}${vs.length ? ' · ' + vs.slice(0, 2).join(', ') : ''}`,
    inv: strip(inv), set: { co: { [inv.co]: co }, notes: S.notes, numbering: S.numbering, fx: S.fx, verifyUrl: S.verifyUrl || '' } };
  const jpg = await cardJpeg(inv, co);
  const b = F.writeBatch(ST.db); b.set(D('shares', sid), C.clean(sh)); b.set(D('shareimg', sid), { jpg: jpg.split(',')[1], at: nowIso() });
  b.update(D('invoices', inv.id), { share: { sid, at: nowIso() }, updatedAt: nowIso() }); await b.commit();
  inv.share = { sid }; const live = ST.invoices.get(inv.id); if (live) live.share = { sid }; C.logAct('share', `Created a share link for ${inv.no}`, inv.id); return sh;
}
const msgText = (inv, url) => { const co = ST.settings.co[inv.co] || {}; const T = E.totals(inv); return `${(E.DOCS[inv.type] || {}).t || 'Invoice'} ${inv.no} from ${co.legal || ''}\n${inv.currency} ${fmt(T.total, inv.currency)} ${inv.incoterm || ''}\n\nView and download: ${url}`; };
const waDigits = p => String(p || '').replace(/[^\d]/g, '').replace(/^00/, '');

export function shareModal(inv) {
  const co = ST.settings.co[inv.co] || {}; const phone = waDigits(inv.billTo?.phone);
  const body = C.openModal('Send ' + (inv.no || ''), `<div class="sharebox">
    <section><h3>Send the PDF</h3><p class="hint">${isPhone() ? 'Opens your phone\'s share menu: pick WhatsApp, Mail or Files. It arrives as a normal PDF document.' : 'Downloads the PDF, ready to attach in WhatsApp Web or e-mail.'}</p><button class="btn pri" id="shPdf">${isPhone() ? 'Share PDF' : 'Download PDF'}</button></section>
    <section><h3>Send a link</h3><p class="hint">A private link. In WhatsApp it shows as a card with the invoice number and total; tapping it opens the invoice with a Download PDF button. You can see when it was opened, and switch it off.</p><div id="shLink"><button class="btn dark" id="shMake">${inv.share?.sid ? 'Show the link' : 'Create the link'}</button></div></section>
  </div>`, false);
  $('#shPdf', body).onclick = e => sharePdf(inv, e.currentTarget);
  const draw = sh => { const url = shareUrl(sh.sid); const txt = msgText(inv, url); const host = $('#shLink', body);
    if (!sh.active) { host.innerHTML = `<p class="due">This link is switched off. Anyone who opens it sees "no longer available".</p><button class="btn sm" id="shOn">Switch it on again</button>`; $('#shOn', host).onclick = () => toggle(sh, true); return; }
    host.innerHTML = `<div class="shurl mono">${esc(url)}</div><p class="hint">${sh.views ? `Opened <b>${sh.views}</b> time${sh.views > 1 ? 's' : ''}${sh.lastView ? ', last on ' + esc(new Date(sh.lastView).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })) : ''}.` : 'Not opened yet.'}</p>
      <div class="acts" style="margin:0">${navigator.share && isPhone() ? '<button class="btn pri" id="shSend">Share link</button>' : ''}${phone ? `<a class="btn" id="shWa" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${encodeURIComponent(txt)}">WhatsApp to ${esc(inv.billTo.phone)}</a>` : `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Open WhatsApp</a>`}<button class="btn" id="shCopy">Copy</button><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Open</a><button class="btn danger" id="shOff">Switch off</button></div>`;
    const sb = $('#shSend', host); if (sb) sb.onclick = async () => { try { await navigator.share({ title: sh.title, text: txt.replace(/\n\nView and download: .*$/, '\nView and download:'), url }); } catch (e) { if (e.name !== 'AbortError') C.toast(e.message, true); } };
    $('#shCopy', host).onclick = async () => { try { await navigator.clipboard.writeText(txt); C.toast('Message and link copied'); } catch (e) { C.toast('Copy failed: select the link and copy it', true); } };
    $('#shOff', host).onclick = () => toggle(sh, false); };
  const toggle = async (sh, on) => { try { await F.updateDoc(D('shares', sh.sid), { active: on }); sh.active = on; draw(sh); C.toast(on ? 'Link is on' : 'Link switched off'); C.logAct('share', `${on ? 'Switched on' : 'Switched off'} the link for ${inv.no}`, inv.id); } catch (e) { C.toast(C.errMsg(e), true); } };
  $('#shMake', body).onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Preparing…'; try { draw(await ensureShare(inv)); } catch (er) { console.warn(er); C.toast(C.errMsg(er), true); b.disabled = false; b.textContent = 'Create the link'; } };
  if (inv.share?.sid) $('#shMake', body).click();
}

/* ---------- the public page behind a link: #/s/<sid> ---------- */
export async function viewShare(sid) {
  ST.view = 'share'; ST.shareMode = true; const root = document.getElementById('root');
  root.innerHTML = `<div class="spage"><div class="sbar"><b>Loading…</b></div></div>`;
  let sh = null, v = null; try { const s = await F.getDoc(D('shares', String(sid || '').toUpperCase())); sh = s.exists() ? s.data() : null; } catch (e) { console.warn(e); }
  if (!sh || !sh.active) { root.innerHTML = `<div class="vpage"><div class="vcard"><div class="vtop" style="--c:#121417"><div class="who">Shared document</div><div class="res bad"><i>!</i><span>Not available</span></div></div><div class="vbody"><p style="margin-top:0">This link is no longer available. Ask the sender for a new one.</p></div></div></div>`; return; }
  try { const s = await F.getDoc(D('verify', String(sh.code).replace(/-/g, ''))); v = s.exists() ? s.data() : null; } catch (e) { }
  const set = E.mergeSettings(sh.set); const co = set.co[sh.co] || {}; const need = [co.logo, co.stamp].filter(x => x && x.startsWith('doc:')).map(x => x.slice(4)); const assets = {};
  await Promise.all(need.map(async id => { try { const a = await F.getDoc(D('assets', id)); if (a.exists()) assets[id] = a.data().data; } catch (e) { } }));
  E.setup(set, x => (x && x.startsWith('doc:') ? assets[x.slice(4)] || '' : C.assetSrc(x)), C.verifyBase());
  const inv = E.fixInv(sh.inv, set); if (v && v.status && v.status !== 'issued') inv.status = v.status;
  const ok = !v || v.status === 'issued'; const st = !v ? '' : ok ? '<span class="chip issued">Genuine · checked</span>' : v.status === 'void' ? '<span class="chip void">VOID: do not pay</span>' : '<span class="chip void">Replaced by a newer version</span>';
  root.innerHTML = `<div class="spage"><div class="sbar"><div class="sinfo"><b>${esc(co.short || co.legal || '')}</b><span>${esc((E.DOCS[inv.type] || {}).t || '')} ${esc(inv.no)} ${st}</span></div><div class="acts" style="margin:0"><button class="btn pri" id="spPdf">${isPhone() ? 'Save / share PDF' : 'Download PDF'}</button><button class="btn" id="spPrint">Print</button><a class="btn" href="#/v/${esc(String(sh.code).replace(/-/g, ''))}">Check it's genuine</a></div></div><div class="spages" id="spHost"></div></div>`;
  const host = $('#spHost'); const draw = () => { const s = Math.min(1, (host.clientWidth - 2) / E.PW); E.renderInto(host, inv, s > 0 ? s : 0.45); }; draw();
  let rt; window.addEventListener('resize', () => { if (ST.view !== 'share') return; clearTimeout(rt); rt = setTimeout(draw, 200); });
  $('#spPdf').onclick = e => sharePdf(inv, e.currentTarget); $('#spPrint').onclick = () => C.printInv(inv);
  setTimeout(async () => { if (ST.user && ST.user.uid === sh.by) return; try { await F.updateDoc(D('shares', sh.sid), { views: F.increment(1), lastView: nowIso() }); } catch (e) { } }, 1500);
}
