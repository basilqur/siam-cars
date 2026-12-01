/* SIAM Invoice Portal — edit the invoice right on the preview.
   Click any text: a toolbar offers bold, italic, underline, smaller/bigger, colour and clear.
   Text tied to a form field (data-ke) can also be retyped; the form updates too.
   Prices, totals, numbers, dates and the security seal carry no data-k, so they can't be touched. */
import * as E from './engine.js';
let C, ST, active = null, bar = null;
export function initInline(ctx) { C = ctx; ST = ctx.ST; }
export const isEditingPreview = () => !!active;

const MULTI = /^(billTo:addr|cons:addr|notify:text|terms|remarks|noteTxt:)/;
const esc = E.esc;

function setField(inv, key, text) {
  const p = key.split(':');
  if (p[0] === 'items') {
    const it = (inv.items || []).find(i => i.id === p[1]); if (!it) return false; const f = p[2];
    if (f === 'engine') { it.engine = text.replace(/\s*CC$/i, '').trim(); return true; }
    if (f === 'mileage') { it.mileage = text.replace(/\s*KMS?$/i, '').trim(); return true; }
    it[f] = text; return true;
  }
  if (p[0] === 'noteTxt') { inv.noteTxt = inv.noteTxt || {}; inv.noteTxt[p[1]] = text; return true; }
  if (['billTo', 'cons', 'ship', 'notify'].includes(p[0])) { inv[p[0]][p[1]] = text; return true; }
  if (['terms', 'remarks', 'ref', 'preparedBy', 'branch'].includes(p[0])) { inv[p[0]] = text; return true; }
  return false;
}

// keep only simple formatting; everything else becomes plain text
function sanitize(root) {
  const out = []; let first = true;
  const walk = (node, inBlock) => {
    node.childNodes.forEach(n => {
      if (n.nodeType === 3) { out.push(esc(n.nodeValue.replace(/ /g, ' ').toUpperCase())); first = false; return; }
      if (n.nodeType !== 1) return; const tg = n.tagName;
      if (tg === 'BR') { out.push('<br>'); return; }
      if (tg === 'DIV' || tg === 'P') { if (!first) out.push('<br>'); walk(n); return; }
      const st = n.style || {}; const css = [];
      let open = '', close = '';
      if (tg === 'B' || tg === 'STRONG' || /^(bold|[6-9]00)$/.test(st.fontWeight || '')) { open += '<b>'; close = '</b>' + close; }
      if (tg === 'I' || tg === 'EM' || st.fontStyle === 'italic') { open += '<i>'; close = '</i>' + close; }
      if (tg === 'U' || /underline/.test(st.textDecoration || st.textDecorationLine || '')) { open += '<u>'; close = '</u>' + close; }
      if (!/^(bold|[6-9]00)$/.test(st.fontWeight || '') && /^(normal|[1-4]00)$/.test(st.fontWeight || '')) css.push('font-weight:400');
      if (st.fontStyle === 'normal') css.push('font-style:normal');
      if (/^none/.test(st.textDecoration || st.textDecorationLine || '')) css.push('text-decoration:none');
      const col = (tg === 'FONT' && n.getAttribute('color')) || st.color; if (col && /^(#[0-9a-f]{3,8}|rgb\([\d\s,.]+\))$/i.test(col.trim())) css.push('color:' + col.trim());
      const fs = st.fontSize; if (fs && /^\d+(\.\d+)?em$/.test(fs)) css.push('font-size:' + fs);
      if (css.length) { open += `<span style="${css.join(';')}">`; close = '</span>' + close; }
      out.push(open); walk(n); out.push(close);
    });
  };
  walk(root);
  return out.join('').replace(/(<br>)+$/, '');
}

function selectAllIn(el) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function ensureSel(el) { const s = getSelection(); if (!s.rangeCount || s.isCollapsed || !el.contains(s.getRangeAt(0).commonAncestorContainer)) selectAllIn(el); }

function place() {
  if (!active || !bar) return; const r = active.el.getBoundingClientRect(); const bh = bar.offsetHeight || 48, bw = bar.offsetWidth || 300;
  let top = r.top - bh - 8; if (top < 8) top = Math.min(window.innerHeight - bh - 8, r.bottom + 8);
  const left = Math.max(8, Math.min(window.innerWidth - bw - 8, r.left));
  bar.style.top = top + 'px'; bar.style.left = left + 'px';
}
function showBar(el, editable) {
  bar = bar || document.createElement('div'); bar.className = 'fmtbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Text formatting');
  const page = el.closest('.page'); const cs = page ? getComputedStyle(page) : null; const cC = cs ? cs.getPropertyValue('--c').trim() : '#141414', cA = cs ? cs.getPropertyValue('--a').trim() : '#b8893a';
  const sw = [['#181a1f', 'Black'], [cC, 'Company colour'], [cA, 'Accent colour'], ['#b3261e', 'Red'], ['#1f5fbf', 'Blue']];
  bar.innerHTML = `<button data-f="bold" aria-label="Bold"><b>B</b></button><button data-f="italic" aria-label="Italic"><i style="font-family:Georgia,serif">I</i></button><button data-f="underline" aria-label="Underline"><u>U</u></button><span class="sep"></span>`
    + `<button data-f="smaller" aria-label="Smaller text">A−</button><button data-f="bigger" aria-label="Bigger text">A+</button><span class="sep"></span>`
    + sw.map(([c, n]) => `<button class="sw" data-c="${esc(c)}" aria-label="${esc(n)}" style="background:${esc(c)}"></button>`).join('')
    + `<span class="sep"></span><button data-f="clear" aria-label="Clear formatting">Clear</button>${editable ? '' : '<span class="lock">Only the look can change here; the words come from Settings or are worked out automatically.</span>'}<button class="done" data-f="done">Done</button>`;
  document.body.appendChild(bar); bar.hidden = false;
  bar.onmousedown = e => { if (e.target.closest('button')) e.preventDefault(); };
  bar.onclick = e => { const b = e.target.closest('button'); if (!b || !active) return; const el2 = active.el; el2.focus();
    if (b.dataset.c) { ensureSel(el2); document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, b.dataset.c); document.execCommand('styleWithCSS', false, false); return; }
    const f = b.dataset.f;
    if (f === 'done') return commit();
    if (f === 'bold' || f === 'italic' || f === 'underline') { ensureSel(el2); document.execCommand('styleWithCSS', false, false); document.execCommand(f); return; }
    if (f === 'bigger' || f === 'smaller') { ensureSel(el2); const s = getSelection(); const rg = s.getRangeAt(0); const sp = document.createElement('span'); sp.style.fontSize = f === 'bigger' ? '1.15em' : '0.87em'; sp.appendChild(rg.extractContents()); rg.insertNode(sp); const r2 = document.createRange(); r2.selectNodeContents(sp); s.removeAllRanges(); s.addRange(r2); return; }
    if (f === 'clear') { const s = getSelection(); if (!s.rangeCount || s.isCollapsed) { el2.innerHTML = esc(el2.innerText).replace(/\n/g, '<br>'); } else { document.execCommand('removeFormat'); } return; }
  };
  requestAnimationFrame(place);
}

function activate(el) {
  const editable = el.hasAttribute('data-ke');
  active = { el, key: el.dataset.k, editable, orig: el.innerHTML, origTxt: el.innerText };
  el.setAttribute('contenteditable', 'true'); el.setAttribute('spellcheck', 'false'); el.focus();
  el.onbeforeinput = e => { if (!editable && !/^(format|history)/.test(e.inputType)) e.preventDefault(); };
  el.onpaste = e => { e.preventDefault(); if (!editable) return; const t = (e.clipboardData || window.clipboardData).getData('text/plain') || ''; document.execCommand('insertText', false, t.toUpperCase()); };
  el.ondrop = e => e.preventDefault();
  el.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); cancel(); } else if (e.key === 'Enter') { e.preventDefault(); if (editable && MULTI.test(active.key)) document.execCommand('insertLineBreak'); else commit(); } };
  showBar(el, editable);
}
function finish() { const el = active.el; el.removeAttribute('contenteditable'); el.onbeforeinput = el.onpaste = el.ondrop = el.onkeydown = null; if (bar) bar.hidden = true; active = null; }
function cancel() { if (!active) return; active.el.innerHTML = active.orig; finish(); }
export function commit() {
  if (!active) return; const { el, key, editable, orig } = active; const inv = ST.ed;
  const html = sanitize(el); const plain = E.plainOf(html).replace(/ /g, ' ').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).join('\n').trim();
  finish(); if (!inv) return;
  let changed = false;
  if (editable) { const v = plain === '—' ? '' : plain; const before = JSON.stringify(inv); setField(inv, key, v); changed = JSON.stringify(inv) !== before; }
  const fmtd = /<(b|i|u|span)\b/.test(html); inv.rich = inv.rich || {};
  if (fmtd) { if (inv.rich[key] !== html) { inv.rich[key] = html; changed = true; } }
  else if (inv.rich[key] != null) { delete inv.rich[key]; changed = true; }
  if (!changed && el.innerHTML !== orig) changed = true;
  if (changed) { C.dirty(); C.renderEditor(); } else C.preview();
}

export function attach(host) {
  if (!host || host.dataset.inl) return; host.dataset.inl = '1'; host.classList.add('editable');
  host.addEventListener('click', e => {
    const el = e.target.closest('[data-k]'); if (!el || !host.contains(el)) return;
    if (active && active.el === el) return;
    if (active) commit();
    // after a commit the preview is redrawn: find the same piece of text again
    const k = el.dataset.k; const again = el.isConnected ? el : host.querySelector(`[data-k="${CSS.escape(k)}"]`); if (again) activate(again);
  });
}
document.addEventListener('mousedown', e => { if (!active) return; if (active.el.contains(e.target) || (bar && bar.contains(e.target))) return; commit(); }, true);
window.addEventListener('scroll', () => place(), true); window.addEventListener('resize', () => place());
