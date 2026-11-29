/* SIAM Invoice Portal — friendly dropdowns for text fields.
   Any <input data-combo="name"> gets a list that opens with ALL choices when you click or tab into it
   (the current value highlighted), narrows only once you start typing, and still accepts anything typed.
   Sources are registered with Combo.source(name, input => [{ v, sub, group }]). */
(function () {
  'use strict';
  const S = {}; let pop = null, cur = null, items = [], hi = -1, typed = false;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function ensurePop() { if (pop) return pop; pop = document.createElement('div'); pop.className = 'combo-pop'; pop.setAttribute('role', 'listbox'); pop.hidden = true; document.body.appendChild(pop);
    pop.addEventListener('mousedown', e => e.preventDefault());
    pop.addEventListener('click', e => { const o = e.target.closest('[data-i]'); if (o) pick(+o.dataset.i); }); return pop; }
  function place() { if (!cur || !pop || pop.hidden) return; if (!cur.isConnected) { close(); return; } const r = cur.getBoundingClientRect(); const below = window.innerHeight - r.bottom, above = r.top; const h = Math.min(320, Math.max(below, above) - 12);
    pop.style.left = Math.max(6, Math.min(r.left, window.innerWidth - Math.max(r.width, 260) - 6)) + 'px'; pop.style.width = Math.max(r.width, 260) + 'px'; pop.style.maxHeight = h + 'px';
    if (below < 200 && above > below) { pop.style.top = ''; pop.style.bottom = (window.innerHeight - r.top + 4) + 'px'; } else { pop.style.bottom = ''; pop.style.top = (r.bottom + 4) + 'px'; } }
  function render() {
    const nm = cur.dataset.combo; const src = S[nm] || (nm.startsWith('dl:') ? () => [...document.querySelectorAll('#' + CSS.escape(nm.slice(3)) + ' option')].map(o => ({ v: o.value, sub: o.textContent && o.textContent !== o.value ? o.textContent : '' })) : null); let all = src ? src(cur) || [] : []; const q = norm(cur.value).trim(); const val = norm(cur.value).trim();
    items = typed && q ? all.filter(o => norm(o.v + ' ' + (o.sub || '')).includes(q)).sort((a, b) => (norm(a.v).startsWith(q) ? 0 : 1) - (norm(b.v).startsWith(q) ? 0 : 1)) : all;
    if (typed && q) { const seen = new Set(); items = items.filter(o => { const k = norm(o.v); if (seen.has(k)) return false; seen.add(k); return true; }).map(o => ({ ...o, group: '' })); }
    items = items.slice(0, 400);
    if (!items.length) { pop.innerHTML = `<div class="combo-empty">${all.length ? 'No match. What you typed will be used.' : 'Type it in.'}</div>`; hi = -1; return; }
    if (hi < 0 || hi >= items.length) hi = items.findIndex(o => norm(o.v) === val);
    let g = null, html = '';
    items.forEach((o, i) => { if (o.group && o.group !== g) { g = o.group; html += `<div class="combo-group">${esc(g)}</div>`; } html += `<div class="combo-opt ${i === hi ? 'hi' : ''} ${norm(o.v) === val ? 'sel' : ''}" role="option" data-i="${i}"><span>${esc(o.v)}</span>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</div>`; });
    pop.innerHTML = html; const h = pop.querySelector('.hi') || pop.querySelector('.sel'); if (h) h.scrollIntoView({ block: 'nearest' });
  }
  function open(inp) { cur = inp; typed = false; hi = -1; ensurePop(); pop.hidden = false; cur.setAttribute('aria-expanded', 'true'); render(); place(); }
  function close() { if (pop) pop.hidden = true; if (cur) cur.setAttribute('aria-expanded', 'false'); cur = null; }
  function pick(i) { const o = items[i]; if (!o || !cur) return; const inp = cur; inp.value = o.v; close(); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); if (o.after) o.after(inp); }
  document.addEventListener('focusin', e => { const t = e.target; if (window.__noComboOpen) return; if (t.matches && t.matches('input[data-combo]')) { t.setAttribute('autocomplete', 'off'); open(t); if (t.value) { t._selNext = 1; setTimeout(() => { if (document.activeElement === t) try { t.select(); } catch (er) { } }, 0); } } });
  document.addEventListener('mousedown', e => { const t = e.target; const isOpen = pop && !pop.hidden && cur;
    if (isOpen && pop.contains(t)) return;
    if (t.matches && t.matches('input[data-combo]') && t === document.activeElement) { if (isOpen) close(); else open(t); return; }
    if (isOpen) { const lab = t.closest && t.closest('label'); const own = lab && lab.contains(cur); close(); if (own) e.preventDefault(); } }, true);
  document.addEventListener('touchstart', e => { if (pop && !pop.hidden && cur && !pop.contains(e.target) && e.target !== cur) close(); }, { passive: true, capture: true });
  document.addEventListener('mouseup', e => { const t = e.target; if (t && t._selNext) { t._selNext = 0; if (document.activeElement === t && t.selectionStart === t.selectionEnd) { e.preventDefault(); try { t.select(); } catch (er) { } } } });
  document.addEventListener('keyup', e => { if (e.target && e.target._selNext) e.target._selNext = 0; });
  document.addEventListener('focusout', e => { if (cur && e.target === cur) setTimeout(() => { if (document.activeElement !== cur) close(); }, 120); });
  document.addEventListener('input', e => { if (cur && e.target === cur && e.isTrusted) { typed = true; hi = 0; if (pop.hidden) { pop.hidden = false; place(); } render(); } });
  document.addEventListener('keydown', e => { if (!cur || e.target !== cur) return; if (pop.hidden && (e.key === 'ArrowDown' || e.key === 'Alt')) { open(cur); e.preventDefault(); return; }
    if (e.key === 'ArrowDown') { hi = Math.min(items.length - 1, hi + 1); render(); e.preventDefault(); } else if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { if (!pop.hidden && hi >= 0 && items[hi]) { pick(hi); e.preventDefault(); } } else if (e.key === 'Escape') { if (!pop.hidden) { close(); e.stopPropagation(); e.preventDefault(); } } else if (e.key === 'Tab') close(); }, true);
  window.addEventListener('scroll', place, true); window.addEventListener('resize', place);
  window.Combo = { source(name, fn) { S[name] = fn; }, close };
})();
