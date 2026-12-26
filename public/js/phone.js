/* SIAM — the phone app.
   Everything in this file only runs on a phone (or a small touch screen such as
   an open iPhone Duo). On a computer nothing here is used and nothing changes.

   It adds: the home screen, the tab bar, the + menu, the payment screen, the
   step-by-step invoice form, the invoice page with quick actions, page
   movement, and fitting every iPhone. The work itself (saving, issuing,
   sharing, permissions) is still done by the same code as on the computer. */
import * as E from './engine.js';
import * as DL from './deals.js';
import * as LK from './links.js';
import * as AC from './account.js';

let C, ST;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { esc, fmt, num, ddmmyyyy, today } = E;
const MQ = matchMedia('(max-width:900px), (max-width:1024px) and (pointer:coarse)');
const WIDE = () => innerWidth >= 780;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const on = () => MQ.matches;
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
const I = (d, s = 24, w = 1.8) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const G = {
  back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', out: '<path d="M7 17L17 7"/><path d="M9 7h8v8"/>', in: '<path d="M17 7L7 17"/><path d="M15 17H7V9"/>',
  find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>', eyeoff: '<path d="M4 4l16 16"/><path d="M9.5 5.9A9 9 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 01-3 3.7M6.3 7.6A15.600 15.600 0 002.500 12S6 18.500 12 18.500a9 9 0 004-.95"/>',
  bell: '<path d="M6 10a6 6 0 0112 0c0 5 2 6 2 7H4c0-1 2-2 2-7z"/><path d="M10 20a2.200 2.200 0 004 0"/>', repeat: '<path d="M4 9a8 8 0 0114-3l2 2"/><path d="M20 4v4h-4"/><path d="M20 15a8 8 0 01-14 3l-2-2"/><path d="M4 20v-4h4"/>', send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>', pdf: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4"/><path d="M13 11v6M10.500 14.500L13 17l2.500-2.500"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.700 3.100 3 7 3s7-1.300 7-3V6"/><path d="M5 12v6c0 1.700 3.100 3 7 3s7-1.300 7-3v-6"/>', more: '<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  edit: '<path d="M4 20l1-4L16.500 4.500a2.100 2.100 0 013 3L8 19z"/>', chev: '<path d="M9 5l7 7-7 7"/>', check: '<path d="M5 12.500l4.500 4.500L19 7"/>', del: '<path d="M20 6H9l-6 6 6 6h11a1 1 0 001-1V7a1 1 0 00-1-1z"/><path d="M12 9.500l5 5M17 9.500l-5 5"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2.500"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  call: '<path d="M6 3h3l2 5-2.500 1.500a12 12 0 006 6L16 13l5 2v3a3 3 0 01-3 3A15 15 0 013 6a3 3 0 013-3z"/>', wa: '<path d="M4 20l1.200-4A8 8 0 118.500 19z"/><path d="M9 9.500c.3 2.500 2.500 4.800 5.200 5.300l1-1.300-2-1-.8.8a5 5 0 01-1.900-1.900l.8-.8-1-2z"/>', logout: '<path d="M14 4H6a2 2 0 00-2 2v12a2 2 0 002 2h8"/><path d="M10 12h11M17 8l4 4-4 4"/>', save: '<path d="M5 12.500l4.500 4.500L19 7"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'
};
const me = () => String((ST.prof && (ST.prof.name || ST.prof.username)) || '').trim();
const first = () => { const n = me().split(/\s+/)[0] || ''; return n ? n[0].toUpperCase() + n.slice(1).toLowerCase() : ''; };
const route0 = () => C.parseRoute()[0] || 'home';
const tick = () => { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { } };

/* ------------------------------------------------------------------ start */
export function initPhone(ctx) {
  C = ctx; ST = ctx.ST;
  const set = () => { document.documentElement.classList.toggle('mob', on()); };
  set();
  const flip = () => { const was = document.documentElement.classList.contains('mob'); set(); if (was !== on() && ST.prof) { if (ST.view === 'edit') { C.redrawEditor(); return; } C.route(); } };
  MQ.addEventListener ? MQ.addEventListener('change', flip) : MQ.addListener(flip);
  try { if ('scrollRestoration' in history && on()) history.scrollRestoration = 'manual'; } catch (e) { }
  addEventListener('scroll', () => { if (on() && !moving) pos.set(cur, scrollY); }, { passive: true });
  addEventListener('popstate', e => { sysAnim = !!e.hasUAVisualTransition; });
  /* the keyboard: sheets sit on top of it instead of behind it */
  const vv = window.visualViewport; const kb = () => { if (!vv) return; const k = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)); document.documentElement.style.setProperty('--kb', (k > 90 ? k : 0) + 'px'); document.documentElement.classList.toggle('kb', k > 90); };
  if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); }
  document.addEventListener('click', onClick);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && on()) { try { const h = hz(); if (h) h.refresh(); } catch (e) { } } });
  addEventListener('online', netBar); addEventListener('offline', netBar);
  swipeClose(document, '.mbox', '.mhd', () => C.closeModal());
}
/* the installed app: opens at once from its own copy, and renews itself */
export function installed(sa) {
  standalone = sa; const born = Date.now(), sw = 'serviceWorker' in navigator, had = sw && !!navigator.serviceWorker.controller;
  /* a computer keeps no copy, unless its window was once as small as a phone. A copy that exists is always renewed, whatever the size of the window. */
  if (!sw) return watch();
  if (!had && !(sa && on())) { navigator.serviceWorker.getRegistration('/').then(r => r && r.active ? renew() : watch(), watch); return; }      /* after Ctrl+F5 the page goes around the copy, but Hisaab inside it does not: renew it all the same */
  renew();
  function renew() {
  navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) { goTo(e.data.go); return; } if (e.data !== 'new') return;
    const busy = ST.view === 'edit' || open.length || ($('#modal') && !$('#modal').hidden) || $('#hzSlot'); if (Date.now() - born < 9000 && !busy) { location.reload(); return; }
    offerNew(); });
  const ask = async () => { const r = await navigator.serviceWorker.getRegistration('/'), c = navigator.serviceWorker.controller || (r && r.active); if (c) c.postMessage('check'); };
  navigator.serviceWorker.register('/sw.js').then(() => ask()).catch(e => console.warn('app copy', e));
  let last = Date.now(); const again = () => { if (document.visibilityState === 'visible' && Date.now() - last > 60000) { last = Date.now(); ask(); } };
  document.addEventListener('visibilitychange', again); addEventListener('focus', again); setInterval(() => { if (Date.now() - last > 15 * 60000) again(); }, 60000);
  }
}
function offerNew() { if ($('#phNew')) return; const b = document.createElement('button'); b.id = 'phNew'; b.className = 'phbtn gold phnew'; b.textContent = `New version ready. ${on() ? 'Tap' : 'Click'} to update`; b.onclick = () => { if (ST.view === 'edit' && ST.edDirty) return C.toast('Saving your draft first. Try again in a second.'); location.reload(); }; document.body.appendChild(b); }
/* a window left open while a new version is published: say so, never reload by itself */
function watch() {
  const F = ['/hisaab/index.html', '/js/app.js', '/js/phone.js', '/js/deals.js', '/js/links.js', '/css/app.css']; let was = null, last = 0;
  const look = async () => { last = Date.now(); try { const t = await Promise.all(F.map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) return ''; const x = new Uint8Array(await r.arrayBuffer()); let h = x.length; for (let i = 0; i < x.length; i++) h = (h * 31 + x[i]) | 0; return x.length + ':' + h; })); if (t.some(x => !x)) return; if (was && was.some((x, i) => x !== t[i])) offerNew(); was ||= t; } catch (e) { } };
  setTimeout(look, 2000); const again = () => { if (document.visibilityState === 'visible' && Date.now() - last > 5 * 60000) look(); }; document.addEventListener('visibilitychange', again); addEventListener('focus', again); setInterval(again, 60000); window.__siamCheck = look;
}
function netBar() { document.documentElement.classList.toggle('offline', on() && navigator.onLine === false); refreshHome(); }
/* payments still on this phone, not in the Sheet yet */
export const waiting = () => { const s = hzState(); return s ? s.waiting : 0; };

/* ------------------------------------------------------ moving between pages */
const pos = new Map(); let cur = location.hash || '#/home', stack = [cur], moving = false, sysAnim = false, dir = '';
const ROOTS = () => tabs().map(t => '#/' + t[0]);
/* called just before a new page is drawn */
export function leave(next) {
  if (!on()) { cur = next; return; }
  closeSheets(true);
  const n = next || '#/home'; moving = true;
  if (ROOTS().includes(n)) { dir = stack.length > 1 && stack[0] === n ? 'pop' : 'fade'; stack = [n]; }
  else if (stack.length > 1 && stack[stack.length - 2] === n) { stack.pop(); dir = 'pop'; }
  else { if (/^#\/(new|edit)/.test(stack[stack.length - 1])) stack.pop(); stack.push(n); dir = 'push'; if (stack.length > 40) stack.shift(); }
  cur = n;
}
export function arrive() {
  if (!on()) return;
  const m = $('#main'); const back = dir === 'pop';
  scrollTo(0, back ? pos.get(cur) || 0 : 0); moving = false;
  if (m && dir && !sysAnim && !calm() && !$('#hzSlot')) { const k = $('.edwrap', m) ? 'pg-fade' : 'pg-' + dir; m.classList.remove('pg-push', 'pg-pop', 'pg-fade'); void m.offsetWidth; m.classList.add(k); setTimeout(() => m.classList.remove(k), 340); }
  dir = ''; sysAnim = false;
}
function goBack() {
  if ($('.edwrap')) { const b = $('#eBack'); if (b) return b.click(); }
  if (stack.length > 1) { location.hash = stack[stack.length - 2]; return; }
  const up = { inv: '#/invoices', deal: '#/invoices', edit: '#/invoices', new: '#/invoices', cust: '#/customers', suppliers: '#/stock' }[route0()] || '#/home'; location.hash = up;
}

/* --------------------------------------------------- the bars top and bottom */
const TITLES = { invoices: 'Invoices', customers: 'Customers', enquiries: 'Enquiries', vehicles: 'Vehicles', stock: 'Cars in stock', activity: 'Activity', banks: 'Bank accounts', suppliers: 'Suppliers', import: 'Old invoices', staff: 'Staff & logins', settings: 'Settings', deals: 'Deals' };
function tabs() { return C.hisaabOn() ? [['home', 'Home'], ['invoices', 'Invoices'], ['hisaab', 'Hisaab'], ['customers', 'Customers']] : [['home', 'Home'], ['invoices', 'Invoices'], ['customers', 'Customers'], ['enquiries', 'Enquiries']]; }
export function tabBar(active) {
  const t = tabs(), r = route0(); const lit = k => (active === k && !['inv', 'edit', 'new'].includes(r)) || (r === 'inv' && k === 'invoices') || (r === 'deal' && k === 'invoices') || (r === 'cust' && k === 'customers');
  const a = ([k, l]) => `<a href="#/${k}" ${lit(k) ? 'aria-current="page"' : ''}>${I(C.NAVICO[k], 24)}<span>${l}</span></a>`;
  return `<nav class="mtab" aria-label="Main">${t.slice(0, 2).map(a).join('')}<button type="button" class="mplus" data-ph="plus" aria-label="New: payment, invoice or enquiry"><i>${I(C.NAVICO.new, 26, 2.2)}</i></button>${t.slice(2).map(a).join('')}</nav>`;
}
/* after every page is drawn: put the right things in the top bar */
export function after(active) {
  document.documentElement.dataset.r = route0();
  if (!on()) return;
  const bar = $('.mtop'); if (!bar) return; const r = route0(), R = C.parseRoute();
  const inv = R[1] && ST.invoices.get(R[1]), root = tabs().some(t => t[0] === r);
  let title = TITLES[r] || '', sub = '', right = `<button type="button" class="phav" data-ph="me" aria-label="Your profile and everything else">${esc((me() || '?')[0].toUpperCase())}</button>`;
  if (ST.view === 'loading') title = 'SIAM';
  if (r === 'inv') { title = inv ? inv.no || 'Draft' : 'Invoice'; sub = inv ? (E.DOCS[inv.type] || {}).t || '' : ''; right = ''; }
  if (r === 'deal') { title = 'Deal & payments'; sub = inv ? inv.no || '' : ''; right = ''; }
  if (r === 'cust') { const c = ST.customers.get(R[1]); title = c ? c.name : 'Customer'; right = ''; }
  if (r === 'new' || r === 'edit') { title = ST.ed && ST.ed.createdAt ? 'Edit draft' : 'New invoice'; sub = '<span id="phSaved"></span>'; right = `<button type="button" class="phic" data-ph="edmore" aria-label="Save, share or delete">${I(G.more, 24, 2.4)}</button>`; }
  bar.className = 'mtop' + (root ? ' root' : ' subpage') + (r === 'home' ? ' home' : '');
  bar.innerHTML = `${root ? '' : `<button type="button" class="phic" data-ph="back" aria-label="Back">${I(G.back, 26, 2.2)}</button>`}<div class="phti"><b>${esc(title)}</b>${sub ? `<small>${sub.startsWith('<span') ? sub : esc(sub)}</small>` : ''}</div>${right || '<span class="phic"></span>'}`;
  netBar();
}

/* ------------------------------------------------------------------- sheets */
const open = [];
function sheet(html, o = {}) {
  const w = document.createElement('div'); w.className = 'phsh ' + (o.cls || '');
  w.innerHTML = `<div class="phscrim"></div><section class="phsheet" role="dialog" aria-modal="true" aria-label="${esc(o.label || 'Menu')}"><div class="phgrab"><i></i></div>${html}</section>`;
  document.body.appendChild(w); document.documentElement.classList.add('sheet-on'); const s = { el: w, onclose: o.onclose }; open.push(s);
  requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('in')));
  $('.phscrim', w).onclick = () => close(s); swipeClose(w, '.phsheet', o.handle || '.phgrab,.phhd', () => close(s));
  s.close = () => close(s); return s;
}
function close(s, now) {
  const i = open.indexOf(s); if (i < 0) return; open.splice(i, 1); if (!open.length) document.documentElement.classList.remove('sheet-on');
  if (document.activeElement && s.el.contains(document.activeElement)) document.activeElement.blur();
  s.el.classList.remove('in'); if (now || calm()) s.el.remove(); else setTimeout(() => s.el.remove(), 300); if (s.onclose) s.onclose();
}
export function closeSheets(now) { [...open].forEach(s => close(s, now)); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && open.length) close(open[open.length - 1]); });
/* drag a sheet down to put it away */
function swipeClose(root, boxSel, handleSel, done) {
  let y0 = 0, y = 0, box = null, t0 = 0;
  root.addEventListener('touchstart', e => { if (!on() || e.touches.length > 1) return; const h = e.target.closest(handleSel); if (!h || e.target.closest('button,a,input,select')) return; box = h.closest(boxSel); if (!box) return; y0 = e.touches[0].clientY; y = 0; t0 = Date.now(); box.style.transition = 'none'; }, { passive: true });
  root.addEventListener('touchmove', e => { if (!box) return; y = Math.max(0, e.touches[0].clientY - y0); box.style.transform = `translateY(${y}px)`; }, { passive: true });
  const end = () => { if (!box) return; const b = box; box = null; b.style.transition = ''; b.style.transform = ''; if (y > 110 || (y > 30 && y / (Date.now() - t0) > .6)) done(); };
  root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
}
const row = (act, icon, t, s, cls = '') => `<button type="button" class="phrow ${cls}" data-ph="${act}"><span class="phri">${icon}</span><span class="phrt"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${I(G.chev, 18, 2)}</button>`;

/* the + in the middle */
function plus() {
  const s = hzState(), pay = C.hisaabOn() && (!s || s.canEdit);
  sheet(`<div class="phhd"><h2>New</h2></div><div class="phbody">
    ${pay ? `<div class="phduo"><button type="button" class="out" data-ph="payout">${I(G.out, 26, 2.2)}<b>Money out</b><small>You paid someone</small></button><button type="button" class="in" data-ph="payin">${I(G.in, 26, 2.2)}<b>Money in</b><small>Someone paid you</small></button></div>` : ''}
    ${row('newinv', I(C.NAVICO.invoices), 'New invoice', 'Proforma, commercial or any other document')}
    ${[...ST.invoices.values()].some(i => i.status !== 'draft') ? row('repeat', I(G.repeat), 'Repeat an invoice', 'Start from one you made before') : ''}
    ${row('newenq', I(C.NAVICO.enquiries), 'New enquiry', 'Someone asked for a price')}</div>`, { label: 'New' });
}
function repeatSheet() {
  const all = [...ST.invoices.values()].filter(i => i.status === 'issued' || i.status === 'imported').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const s = sheet(`<div class="phhd"><h2>Repeat an invoice</h2></div><div class="phfind"><input type="search" placeholder="Customer, car or number" autocomplete="off"></div><div class="phbody phlist" id="phRep"></div>`, { label: 'Repeat an invoice', cls: 'tall' });
  const box = $('#phRep', s.el), q = $('input', s.el);
  const draw = () => { const k = q.value.trim().toUpperCase(); const r = all.filter(i => !k || [i.no, i.billTo?.name, ...(i.items || []).map(v => E.vTitle(v))].join(' ').toUpperCase().includes(k)).slice(0, 40); box.innerHTML = r.map(i => invRow(i, 'button')).join('') || '<p class="phnone">Nothing matches.</p>'; };
  q.oninput = draw; draw();
  box.onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; ST.pendingNew = C.dupOf(ST.invoices.get(b.dataset.id)); close(s); C.toast('Copied. Check it, then issue.'); if (route0() === 'new') C.route(); else location.hash = '#/new'; };
}
/* profile: who you are, and everything the menu has on a computer */
function meSheet() {
  const A = C.isAdmin(); const pp = $('#pvPick');
  sheet(`<div class="phhd phme"><span class="phav big">${esc((me() || '?')[0].toUpperCase())}</span><div><h2>${esc(me())}</h2><small>${ST.pv ? 'You are previewing this person' : A ? 'Admin' : 'Staff'}</small></div></div><div class="phbody"><div class="phgrid">${apps().map(app).join('')}</div>
    ${ST.pv ? '' : row('account', I(C.NAVICO.staff), 'My account', 'Your e-mail and password')}
    ${ST.pv ? '' : row('remind', I(G.bell), 'Reminders', isOn() ? 'On. Tap to change the times' : 'Hisaab, invoices and payments, at your times')}
    ${pp ? `<label class="phsel"><span>See what a staff member sees</span><select data-ph-pv>${pp.innerHTML}</select></label>` : ''}
    <button type="button" class="phbtn quiet" data-ph="signout">${I(G.logout, 20)} ${ST.pv ? 'Back to me' : 'Sign out'}</button></div>`, { label: 'Everything' });
}
const apps = () => { const A = C.isAdmin(); return [['invoices', 'Invoices'], C.hisaabOn() && ['hisaab', 'Hisaab'], ['customers', 'Customers'], ['enquiries', 'Enquiries'], ['vehicles', 'Vehicles'], ['stock', A ? 'Stock' : 'Cars'], ...(A ? [['banks', 'Banks'], ['suppliers', 'Suppliers'], ['activity', 'Activity'], ['staff', 'Staff'], ['import', 'Import'], ['settings', 'Settings']] : []), ['v', 'Verify']].filter(Boolean); };
const app = ([k, t]) => `<a class="phapp" href="#/${k}${k === 'v' ? '/' : ''}"><span>${I(C.NAVICO[k], 25)}</span><b>${t}</b></a>`;

function onClick(e) {
  const t = e.target.closest('[data-ph]'); if (!t) { const l = e.target.closest('.phsh a[href^="#/"]'); if (l) { if (l.getAttribute('href') === (location.hash || '#/home')) closeSheets(); } const tab = e.target.closest('.mtab a[aria-current]'); if (tab && on() && tab.getAttribute('href') === location.hash) scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); return; }
  const k = t.dataset.ph; const via = f => { closeSheets(); f(); };
  if (k === 'plus') { tick(); plus(); } else if (k === 'back') goBack(); else if (k === 'me') meSheet(); else if (k === 'close') closeSheets();
  else if (k === 'payout') via(() => pay({ sign: -1 })); else if (k === 'payin') via(() => pay({ sign: 1 }));
  else if (k === 'newinv') via(() => { if (route0() === 'new') { C.toast('You are already making one.'); return; } location.hash = '#/new'; });
  else if (k === 'repeat') via(repeatSheet); else if (k === 'newenq') via(() => { const go = () => { const b = $('#enNew'); if (b) b.click(); }; if (route0() === 'enquiries') return go(); location.hash = '#/enquiries'; setTimeout(go, 60); });
  else if (k === 'remind') via(remindSheet); else if (k === 'noremind') { ls.set('sc.noremind', '1'); refreshHome(); }
  else if (k === 'find') { location.hash = '#/invoices'; setTimeout(() => { const q = $('#fq'); if (q) q.focus(); }, 60); }
  else if (k === 'hide') { ls.set('sc.hide', ls.get('sc.hide') ? '' : '1'); refreshHome(); }
  else if (k === 'acc') openHisaab(t.dataset.id);
  else if (k === 'account') via(() => AC.myAccount());
  else if (k === 'signout') via(() => { const b = $('#signout'); if (b) b.click(); });
  else if (k === 'need' && t.dataset.st === 'link') LK.review(); else if (k === 'need') { const f = ST.f; Object.assign(f, { q: '', co: '', status: t.dataset.st || '', stage: t.dataset.sg || '', by: '', from: '', to: '' }); ST.book = C.isAdmin() ? 'all' : ST.book; location.hash = t.dataset.go || '#/invoices'; }
  else if (k === 'edmore') edMore(); else if (k === 'do') { const b = $(t.dataset.sel); closeSheets(); if (b) b.click(); } else if (k === 'invmore') invMore(); else if (k === 'step') step(t.dataset.s); else if (k === 'next') next(); else if (k === 'prev') { const b = $('#ePrev'); if (b) b.click(); }
}
document.addEventListener('change', e => { const s = e.target.closest('[data-ph-pv]'); if (!s || !s.value) return; const p = $('#pvPick'); closeSheets(true); if (p) { p.value = s.value; p.dispatchEvent(new Event('change')); } });

/* --------------------------------------------------------------- reminders */
/* The Google script behind Hisaab sends them (Reminders.gs). The phone only
   says: this is my address, these are my times, and this is what is waiting. */
const R = { info: null, reg: null, sub: null, busy: false };
const canPush = () => standalone && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let standalone = false;
const keyBytes = k => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - k.length % 4) % 4)), c => c.charCodeAt(0));
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } };
async function ask(action, o = {}) { const t = await ST.user.getIdToken(); return C.hisaabApi({ action, portalToken: t, ...o }); }
/* what the reminders talk about: names and invoice numbers, never amounts */
function summary() {
  const A = C.isAdmin(), my = i => A || i.createdBy === ST.user.uid, s = { drafts: 0, first: 0, rest: 0, rel: 0, last: '', fu: [], un: [] };
  ST.invoices.forEach(i => { if (!my(i)) return; if (i.status === 'draft') s.drafts++; if (i.status !== 'issued') return; const d = String(i.issuedAt || i.date || '').slice(0, 10); if (d > s.last) s.last = d; const k = DL.stageOf(i); if (k === 'pay') s.first++; if (k === 'full') s.rest++; if (k === 'rel') s.rel++; const m = DL.money(i); if (m.bal > 0.005 && !(m.paid > 0)) s.un.push({ id: i.id, no: i.no || '', c: (i.billTo && i.billTo.name) || '', d }); });
  s.un.sort((a, b) => b.d.localeCompare(a.d)); s.un = s.un.slice(0, 25);
  ST.enq.forEach(e => { if (['new', 'quoted', 'interested'].includes(e.status) && e.followUp) s.fu.push({ d: e.followUp, c: e.customer || '' }); }); s.fu.sort((a, b) => a.d.localeCompare(b.d)); s.fu = s.fu.slice(0, 25); return s;
}
/* keeps the script up to date with what is waiting; from the computer too, so a reminder never talks about something already done */
let sumT = 0;
export function syncReminders() {
  if (!ST.user || !ST.prof || ST.pv || !ST.ready.i || !ST.ready.s) return; const k = 'sc.remind.' + ST.user.uid; clearTimeout(sumT);
  sumT = setTimeout(async () => { if (!ST.user || ST.pv || !ST.ready.i) return; let c = {}; try { c = JSON.parse(ls.get(k) || '{}'); } catch (e) { } const sum = summary(), h = JSON.stringify(sum), age = Date.now() - (c.at || 0);
    if ((c.none && age < 6 * 36e5) || (h === c.h && age < 12 * 36e5) || age < 5 * 6e4) return; try { const r = await ask('remindSave', { sum }); if (r) ls.set(k, JSON.stringify({ at: Date.now(), h, none: !r.devices })); } catch (e) { } }, 12000);
}
async function readyPush() { R.reg = await navigator.serviceWorker.ready; R.sub = await R.reg.pushManager.getSubscription(); return R.sub; }
/* on every opening: the badge goes, and a changed address is passed on */
export function wakeReminders(sa) {
  standalone = sa; if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => { });
  if (!on() || !canPush() || Notification.permission !== 'granted' || !ST.user || ST.pv) return;
  readyPush().then(s => { const k = 'sc.push.' + ST.user.uid; if (s && ls.get(k) && ls.get(k) !== s.endpoint) return ask('remindSave', { sub: s.toJSON(), tz: tz(), sum: summary() }).then(r => { if (r && r.ok) ls.set(k, s.endpoint); }); }).catch(() => { });
}
/* signing out takes this phone off the list */
export async function stopReminders() { try { const k = ST.user && 'sc.push.' + ST.user.uid; if (!k || !ls.get(k)) return; const s = R.sub || await readyPush(); localStorage.removeItem(k); if (s) { await Promise.race([ask('remindOff', { endpoint: s.endpoint }), new Promise(r => setTimeout(r, 2500))]); await s.unsubscribe(); R.sub = null; } } catch (e) { } }
const isOn = () => !!(R.sub && 'Notification' in window && Notification.permission === 'granted' && ST.user && ls.get('sc.push.' + ST.user.uid));
const KINDS = [['hisaab', 'Do the Hisaab', 'Every day, with how much you already added', '15:00'], ['invoices', 'Check invoices', 'Drafts, unpaid and ready to release. Only when something waits', '10:00'], ['sales', 'Follow up, make the invoice', 'When an enquiry is due, or no invoice for some days', '11:00'], ['pay', 'Record payments', 'For invoices with no payment recorded yet', '17:00']];
async function remindSheet() {
  const s = sheet('<div class="phhd"><h2>Reminders</h2></div><div class="phbody" id="phRem"><div class="paywait lite"><span class="phspin"></span></div></div>', { label: 'Reminders' }); const box = $('#phRem', s.el);
  const say = (b, p, x = '') => { box.innerHTML = `<div class="phnote"><b>${b}</b><p>${p}</p>${x}</div>`; };
  if (!canPush()) return say('Add SIAM to your home screen first', 'An iPhone only allows notifications for apps on the home screen. In Safari tap Share, then Add to Home Screen. Open SIAM from there and come back here.');
  try { const [i] = await Promise.all([ask('remindInfo'), readyPush()]); if (!i || !i.ok) return say('Reminders are not ready yet', i && ['BAD_ACTION', 'NO_REMINDERS', 'AUTH'].includes(i.error) ? 'The new Google script has to be put in place first.' : i && /external_request|UrlFetchApp/.test(i.message || '') ? 'Google has not been given permission yet. In Apps Script, open Reminders, choose <b>allowSiam</b> at the top, press <b>Run</b>, and allow everything it asks.' : esc((i && i.message) || 'Try again in a moment.')); R.info = i; }
  catch (e) { return say('No connection', 'Connect to the internet and open this again.'); }
  const P = { ...R.info.prefs };
  function draw() {
    if (Notification.permission === 'denied') return say('Notifications are blocked', 'Open the iPhone Settings, then Notifications, then SIAM, and allow them. Then come back here.');
    if (!isOn()) { box.innerHTML = `<div class="phnote"><span class="phri">${I(G.bell)}</span><b>A nudge at the right moment</b><p>To do the Hisaab, check invoices, follow up customers and record payments. You choose the times. Amounts are never shown.</p><button type="button" class="phbtn gold" id="rmOn">Turn on reminders</button></div>`; $('#rmOn', box).onclick = turnOn; return; }
    box.innerHTML = `<div class="phcard">${KINDS.filter(k => k[0] !== 'hisaab' || R.info.hisaab).map(([k, t, d]) => `<div class="phsw"><label><input type="checkbox" role="switch" data-k="${k}" ${P[k] ? 'checked' : ''}><i></i><span><b>${t}</b><small>${d}</small></span></label>${P[k] ? `<input type="time" data-t="${k}" value="${esc(P[k])}" aria-label="Time: ${t}">` : ''}</div>`).join('')}
      ${R.info.hisaab ? `<div class="phsw"><label><input type="checkbox" role="switch" data-k="match" ${P.match ? 'checked' : ''}><i></i><span><b>Money that looks like a customer’s</b><small>When Hisaab gets a payment that seems to belong to an unpaid invoice</small></span></label></div>` : ''}</div>
      <div class="phcard phdays"><span>On these days</span><div>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${P.days[i] === '1'}">${d}</button>`).join('')}</div></div>
      <button type="button" class="phbtn" id="rmTest">Send a test now</button><button type="button" class="phbtn quiet" id="rmOff">Turn off on this phone</button>`;
    $('#rmTest', box).onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Sending…'; let r; try { r = await ask('remindTest', { endpoint: R.sub.endpoint }); } catch (x) { } C.toast(r && r.ok ? 'Sent. It should appear in a few seconds.' : 'Not sent: ' + ((r && r.message) || 'no connection'), !(r && r.ok)); b.disabled = false; b.textContent = 'Send a test now'; };
    $('#rmOff', box).onclick = async () => { await stopReminders(); C.toast('Reminders are off on this phone'); draw(); };
  }
  let st = 0; const save = () => { clearTimeout(st); st = setTimeout(async () => { try { const r = await ask('remindSave', { prefs: P, tz: tz() }); if (!r || !r.ok) throw 0; } catch (e) { C.toast('Not saved. Check your connection.', true); } }, 500); };
  box.addEventListener('change', e => { const t = e.target; if (t.dataset.k) { const k = t.dataset.k; P[k] = t.checked ? (k === 'match' ? 'on' : (KINDS.find(x => x[0] === k) || [])[3]) : ''; draw(); save(); } else if (t.dataset.t) { if (t.value) { P[t.dataset.t] = t.value; save(); } } });
  box.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; const i = +b.dataset.d; const n = P.days.split(''); n[i] = n[i] === '1' ? '0' : '1'; if (!n.includes('1')) return C.toast('Keep at least one day, or turn reminders off.'); P.days = n.join(''); b.setAttribute('aria-pressed', n[i] === '1'); save(); });
  async function turnOn() {
    const b = $('#rmOn', box); const job = R.sub ? Promise.resolve(R.sub) : R.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(R.info.key) });     /* straight from the tap, as the iPhone requires */
    b.disabled = true; b.textContent = 'One moment…';
    try { let s2 = await job; let r = await ask('remindSave', { sub: s2.toJSON(), prefs: P, tz: tz(), sum: ST.ready.i ? summary() : undefined }); if (!r || !r.ok) throw new Error((r && r.message) || 'the script did not answer'); R.sub = s2; ls.set('sc.push.' + ST.user.uid, s2.endpoint); localStorage.removeItem('sc.remind.' + ST.user.uid); ls.set('sc.noremind', '1'); refreshHome(); draw(); C.toast('Reminders are on'); }
    catch (e) { if (Notification.permission === 'denied') return draw(); C.toast('Could not turn on: ' + (e.message || e), true); b.disabled = false; b.textContent = 'Turn on reminders'; }
  }
  draw();
}
function goTo(h) { if (!ST.prof) return; closeSheets(true); if (h === '#/pay/out') return pay({ sign: -1 }); if (h === '#/new' && route0() === 'edit') return; if (location.hash === h) return; location.hash = h; }

/* --------------------------------------------------------------- Hisaab link */
/* The books run in the same frame as the Hisaab tab, loaded quietly in the
   background so the home screen has balances and a payment opens at once.  */
function hz() { try { const f = $('#hisaabHost iframe'); const w = f && f.contentWindow; return w && w.HisaabApp && w.HisaabApp.ready() ? w.HisaabApp : null; } catch (e) { return null; } }
function hzRaw() { try { const f = $('#hisaabHost iframe'); return (f && f.contentWindow && f.contentWindow.HisaabApp) || null; } catch (e) { return null; } }
function hzState() { const h = hz(); try { return h ? h.state() : null; } catch (e) { return null; } }
export function hisaabChanged() { if (!on()) return; const s = hzState(); document.documentElement.classList.toggle('hz-wait', !!(s && s.waiting)); refreshHome(); if (payUI) payUI.changed(); }
function openHisaab(id) { location.hash = '#/hisaab'; const t0 = Date.now(); (function go() { const h = hz(); if (h) return h.open(id); if (Date.now() - t0 < 12000) setTimeout(go, 150); })(); }
/* "+" inside Hisaab opens this same payment screen, on the account you are looking at */
export function openPay() { setTimeout(() => pay({ sign: -1 }), 80); }
export function payFrom(accountId) { if (!on() || !hz()) return false; pay({ sign: -1, accountId }); return true; }

/* --------------------------------------------------------------------- home */
const hello = () => { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
export function viewHome() {
  ST.view = 'home'; const A = C.isAdmin(), H = C.hisaabOn();
  const q = (act, ic, t, cls = '') => `<button type="button" class="phq ${cls}" data-ph="${act}"><i>${I(ic, 25, 2)}</i><span>${t}</span></button>`;
  C.shell('home', `<div id="phHome"><section class="phhero"><header><div class="phhi"><small>${hello()}</small><b>${esc(first() || 'SIAM')}</b></div><button type="button" class="phav" data-ph="me" aria-label="Your profile and everything else">${esc((me() || '?')[0].toUpperCase())}</button></header>
    <div id="phMoney"></div><div class="phqs">${H ? q('payout', G.out, 'Money out', 'gold') + q('payin', G.in, 'Money in', 'gold') + q('newinv', C.NAVICO.invoices, 'New invoice') + q('find', G.find, 'Find invoice') : q('newinv', C.NAVICO.invoices, 'New invoice', 'gold') + q('repeat', G.repeat, 'Repeat one') + q('newenq', C.NAVICO.enquiries, 'New enquiry') + q('find', G.find, 'Find invoice')}</div></section>
    <div class="phdesk"><div id="instSlot"></div><div id="phAsk"></div><div class="phcols"><div><section class="phsec"><h2>Open</h2><div class="phgrid">${apps().filter(a => a[0] !== 'import').map(app).join('')}</div></section><div id="phNeed"></div></div><div><div id="phInv"></div><div id="phHz"></div></div></div></div></div>`);
  refreshHome();
}
export function refreshHome() {
  if (!on() || !$('#phHome')) return;
  const put = (id, h) => { const el = $('#' + id); if (el && el.__h !== h) { el.__h = h; const sc = $('.phaccs', el), x = sc ? sc.scrollLeft : 0; el.innerHTML = h; const s2 = $('.phaccs', el); if (s2) s2.scrollLeft = x; } };
  put('phAsk', canPush() && Notification.permission === 'default' && !ls.get('sc.noremind') && ST.ready.i ? `<div class="phask"><span class="phri">${I(G.bell)}</span><button type="button" data-ph="remind"><b>Never forget the Hisaab</b><small>Turn on reminders for payments and invoices</small></button><button type="button" class="phic" data-ph="noremind" aria-label="Not now">${I(G.x, 18, 2.2)}</button></div>` : '');
  put('phMoney', moneyCard()); put('phNeed', needs()); put('phInv', latest()); put('phHz', books());
}
const veil = t => ls.get('sc.hide') ? '••••••' : t;
const split = t => { const m = String(t).match(/^(-?)([A-Z]{3}) (.*?)(\.\d+)?$/); return m ? `<i>${m[2]}</i>${m[1]}${m[3]}<em>${m[4] || ''}</em>` : esc(t); };
function moneyCard() {
  const hid = ls.get('sc.hide'), eye = `<button type="button" class="pheye" data-ph="hide" aria-label="${hid ? 'Show' : 'Hide'} amounts" aria-pressed="${!!hid}">${I(hid ? G.eyeoff : G.eye, 21)}</button>`;
  if (!C.hisaabOn()) {
    const ym = today().slice(0, 7), mine = [...ST.invoices.values()].filter(i => i.status === 'issued' && (i.date || '').slice(0, 7) === ym); const sums = {}; mine.forEach(i => { sums[i.currency] = (sums[i.currency] || 0) + num(i.total ?? E.totals(i).total); });
    const top = Object.entries(sums).sort((a, b) => b[1] - a[1]); return `<div class="phtot"><small>Invoiced this month ${eye}</small><b>${ST.ready.i ? (hid ? veil() : top.length ? split(`${top[0][0]} ${fmt(top[0][1], top[0][0])}`) : '0') : '<u class="phsk"></u>'}</b><span>${ST.ready.i ? `${mine.length} invoice${mine.length === 1 ? '' : 's'}${top.length > 1 && !hid ? ' · ' + top.slice(1).map(([c, v]) => `${esc(c)} ${fmt(v, c)}`).join(' · ') : ''}` : '&nbsp;'}</span></div>`;
  }
  const s = hzState();
  if (!s) { const raw = hzRaw(); let need = false; try { need = !!(raw && raw.needsLogin()); } catch (e) { }
    return need ? `<button type="button" class="phtot link" data-ph="acc" data-id=""><small>Hisaab</small><b class="txt">Sign in to Hisaab</b><span>Tap to open it once with your Hisaab password</span></button>` : `<div class="phtot"><small>Hisaab, ALL ${eye}</small><b><u class="phsk"></u></b><span>Opening the books…</span></div>`; }
  const off = s.net === 'offline' || navigator.onLine === false; const st = off ? `No connection${s.waiting ? ` · ${s.waiting} waiting to send` : ''}` : s.waiting ? 'Saving…' : 'Up to date';
  return `<div class="phtot"><small>Hisaab, ALL ${eye}</small><b>${hid ? veil() : split(s.totalText)}</b><span class="${off ? 'warn' : ''}"><i class="phdot ${off ? 'off' : s.waiting ? 'busy' : ''}"></i>${st}</span></div>
    <div class="phaccs">${s.accounts.map(a => `<button type="button" data-ph="acc" data-id="${esc(a.id)}"><small>${esc(a.name)}</small><b class="${a.bal < 0 ? 'neg' : ''}">${hid ? '••••' : esc(a.text)}</b>${a.fx.length && !hid ? `<em>${a.fx.map(esc).join(' · ')}</em>` : ''}</button>`).join('')}${s.cars ? `<button type="button" data-ph="acc" data-id="cars"><small>SARIM CARS</small><b>${s.carCount} cars</b></button>` : ''}</div>`;
}
/* things waiting for somebody, only if there are any */
function needs() {
  if (!ST.ready.i) return ''; const A = C.isAdmin(), t = today(); const n = { draft: 0 }; let owed = {};
  ST.invoices.forEach(i => { if (i.status === 'draft' && (A || i.createdBy === ST.user.uid)) n.draft++; }); DL.activeDeals(true).forEach(i => { const k = DL.stageOf(i); n[k] = (n[k] || 0) + 1; const m = DL.money(i); if (m.bal > 0.005) owed[i.currency] = (owed[i.currency] || 0) + m.bal; });
  const fu = [...ST.enq.values()].filter(e => ['new', 'quoted', 'interested'].includes(e.status) && e.followUp && e.followUp <= t).length; const hid = ls.get('sc.hide');
  const li = [n.draft && ['Drafts to finish', n.draft, 'draft', ''], fu && ['Enquiries to follow up', fu, '', '', '#/enquiries'], LK.waiting() && ['Payments to link to an invoice', LK.waiting(), 'link', ''], n.rel && ['Paid in full: release the originals', n.rel, '', 'rel'], n.pay && ['Waiting for the first payment', n.pay, '', 'pay'], n.full && ['Waiting for the balance', n.full, '', 'full'], n.sup && ['Paid: choose a supplier', n.sup, '', 'sup'], A && n.supPaid && ['Pay the supplier', n.supPaid, '', 'supPaid'], n.load && ['Waiting for loading', n.load, '', 'load']].filter(Boolean);
  if (!li.length) return ''; const o = Object.entries(owed);
  return `<section class="phsec"><h2>Waiting for you</h2><div class="phcard">${li.map(([l, c, st, sg, go]) => `<button type="button" class="phneed" data-ph="need" data-st="${st}" data-sg="${sg}" data-go="${go || ''}"><b>${c}</b><span>${l}</span>${I(G.chev, 17, 2)}</button>`).join('')}${o.length && !hid ? `<p class="phowe">Customers owe ${o.map(([c, v]) => `<b>${esc(c)} ${fmt(v, c)}</b>`).join(' + ')}</p>` : ''}</div></section>`;
}
export function invRow(i, tag = 'a') {
  const T = i.total ?? E.totals(i).total, vs = (i.items || []).filter(x => x.kind === 'vehicle'), n = vs.reduce((a, v) => a + (num(v.qty) || 1), 0); let st = '', cls = '';
  if (i.status === 'issued') { const m = DL.money(i); if (m.bal > 0.005 && m.paid > 0) { st = fmt(m.bal, i.currency) + ' due'; cls = 'due'; } else if (m.bal > 0.005) { st = 'Not paid'; cls = 'due'; } else { st = 'Paid'; cls = 'ok'; } } else { st = C.statusLabel(i.status); cls = i.status; }
  const at = tag === 'a' ? `a class="phinv" href="#/inv/${esc(i.id)}"` : `button type="button" class="phinv" data-id="${esc(i.id)}"`;
  return `<${at}><span class="phco">${esc(C.coShort(i.co).slice(0, 2))}</span><span class="phm"><b>${esc(i.billTo?.name || 'No name yet')}</b><small>${[i.no ? `<span class="mono">${esc(i.no)}</span>` : '', vs.length ? esc(E.vTitle(vs[0])) + (n > 1 ? ' ×' + n : '') : ''].filter(Boolean).join(' · ') || esc((E.DOCS[i.type] || {}).t || '')}</small></span><span class="phn"><b>${esc(i.currency)} ${fmt(T, i.currency).replace(/\.00$/, '')}</b><small class="${cls}">${esc(st)}</small></span></${tag}>`;
}
function latest() {
  if (!ST.ready.i) return `<section class="phsec"><h2>Latest invoices</h2><div class="phcard">${'<div class="phinv"><u class="phsk"></u></div>'.repeat(3)}</div></section>`;
  const r = [...ST.invoices.values()].filter(i => !['void', 'superseded'].includes(i.status)).sort((a, b) => String(b.updatedAt || b.issuedAt || b.date || '').localeCompare(String(a.updatedAt || a.issuedAt || a.date || ''))).slice(0, 5);
  return `<section class="phsec"><h2>Latest invoices <a href="#/invoices">All</a></h2><div class="phcard">${r.map(i => invRow(i)).join('') || `<div class="phnone"><p>No invoices yet.</p><button type="button" class="phbtn" data-ph="newinv">Make the first one</button></div>`}</div></section>`;
}
function books() {
  const h = hz(); if (!h) return ''; let r = []; try { r = h.recent(5); } catch (e) { } if (!r.length) return ''; const hid = ls.get('sc.hide');
  return `<section class="phsec"><h2>Latest in Hisaab <a href="#/hisaab">Open</a></h2><div class="phcard">${r.map(x => `<button type="button" class="phinv" data-ph="acc" data-id="${esc(x.accountId)}"><span class="phco ${x.out ? 'o' : 'i'}">${I(x.out ? G.out : G.in, 18, 2.2)}</span><span class="phm"><b class="low">${esc(hid ? String(x.details).replace(/\$?\d[\d,.]*\d\$?/g, '•••') : x.details)}</b><small>${esc(x.account)} · ${esc(x.by)}</small></span><span class="phn"><b class="${x.out ? '' : 'pos'}">${hid ? '••••' : esc(x.text)}</b><small>${esc(dayName(x.date))}</small></span></button>`).join('')}</div></section>`;
}
const isoAdd = (d, n) => { const p = d.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10); };
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function dayName(d) { const t = localToday(); if (d === t) return 'Today'; if (d === isoAdd(t, -1)) return 'Yesterday'; const p = String(d).split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(p[0] === t.slice(0, 4) ? {} : { year: 'numeric' }) }) : ''; }

/* ------------------------------------------------------------- the payment */
let payUI = null;
function pay(o = {}) {
  if (ST.pv || !C.hisaabOn()) return; closeSheets(true); C.ensureHisaab();
  const P = { sign: o.sign || -1, amt: '', acc: o.accountId || '', det: '', pay: ls.get('sc.payby') || 'CASH', date: localToday(), cur: 'AED', done: null };
  const s = sheet('<div id="phPay"></div>', { label: 'Record a payment', cls: 'full pay', handle: '.phgrab,.payhd', onclose: () => { payUI = null; } });
  const box = $('#phPay', s.el); let drawn = false, slow = 0; const t0 = Date.now();
  const n = () => parseFloat(P.amt) || 0;
  const big = () => { const [a, d] = P.amt.split('.'); return (a ? Number(a).toLocaleString('en-US') : '0') + (P.amt.includes('.') ? '.' + (d || '') : ''); };
  const cur = () => P.cur === 'usd' ? '$' : P.cur;
  function paint() {
    const st = hzState();
    if (!st) { drawn = false; let need = false; try { const r = hzRaw(); need = !!(r && r.needsLogin()); } catch (e) { }
      box.innerHTML = `<div class="payhd"><button type="button" class="phic" data-ph="close" aria-label="Close">${I(G.x, 24, 2.2)}</button></div><div class="paywait">${need ? '<b>Hisaab needs your password once</b><p>Open Hisaab, sign in, then come back here.</p><button type="button" class="phbtn gold" data-ph="acc" data-id="">Open Hisaab</button>' : `<span class="phspin"></span><b>Opening the books</b><p>${Date.now() - t0 > 12000 ? 'This is taking long. Check your connection.' : 'Just a moment.'}</p>`}</div>`;
      clearTimeout(slow); slow = setTimeout(() => { if (payUI && !drawn) paint(); }, 700); return; }
    if (!st.canEdit) { box.innerHTML = `<div class="paywait"><b>You can look, but not add</b><p>Ask BASIL if you need to record payments.</p><button type="button" class="phbtn" data-ph="close">Close</button></div>`; return; }
    if (P.done) return done(st);
    const accs = st.accounts.filter(a => !a.locked); if (!accs.some(a => a.id === P.acc)) P.acc = (accs.find(a => a.id === ls.get('sc.payacc')) || accs[0] || {}).id || '';
    drawn = true;
    box.innerHTML = `<div class="payhd"><button type="button" class="phic" data-ph="close" aria-label="Close">${I(G.x, 24, 2.2)}</button><div class="payseg" role="group" aria-label="Out or in"><button type="button" data-p="out" aria-pressed="${P.sign < 0}">Money out</button><button type="button" data-p="in" aria-pressed="${P.sign > 0}">Money in</button></div><span class="phic"></span></div>
    <div class="paymain"><div class="payleft"><div class="payamt" aria-live="polite"><button type="button" class="paycur" data-p="cur"></button><b></b><small></small></div>
      <div class="payaccs" role="group" aria-label="Account">${accs.map(a => `<button type="button" data-acc="${esc(a.id)}" aria-pressed="${a.id === P.acc}"><b>${esc(a.name)}</b><small>${ls.get('sc.hide') ? '••••' : esc(a.text)}</small></button>`).join('')}</div>
      <div class="paydet"><input id="payDet" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="What is it for?" aria-label="Details of payment" value="${esc(P.det)}"></div><div class="paysug" id="paySug"></div>
      <div class="payopt"><div class="payseg small" role="group" aria-label="Paid by"><button type="button" data-p="CASH">Cash</button><button type="button" data-p="BANK">Bank</button></div><label class="paydate">${I(G.cal, 18)}<span></span><input type="date" id="payDate" value="${P.date}" aria-label="Date"></label></div></div>
      <div class="payright"><div class="paypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map(k => `<button type="button" data-k="${k}" ${k === 'del' ? 'aria-label="Delete last digit"' : ''}>${k === 'del' ? I(G.del, 26) : k}</button>`).join('')}</div><button type="button" class="paygo" data-p="save"></button></div></div>`;
    const sel = $('.payaccs [aria-pressed=true]', box); if (sel) sel.scrollIntoView({ inline: 'center', block: 'nearest' });
    const d = $('#payDet', box); d.oninput = () => { P.det = d.value; sug(); upd(); }; d.onfocus = () => { box.classList.add('typing'); sug(); }; d.onblur = () => setTimeout(() => { box.classList.remove('typing'); }, 120); d.onkeydown = e => { if (e.key === 'Enter') d.blur(); };
    const dt = $('#payDate', box); dt.onchange = () => { if (dt.value) P.date = dt.value; upd(); };
    sug(); upd();
  }
  function sug() { const el = $('#paySug', box), h = hz(); if (!el || !h) return; const l = h.suggest(P.acc, P.det).filter(x => x.details !== P.det.trim().toUpperCase()); el.innerHTML = l.map(x => `<button type="button" data-sug="${esc(x.details)}" data-pay="${esc(x.payBy)}">${esc(x.details)}</button>`).join(''); }
  function upd() {
    if (!drawn) return; const st = hzState(); if (!st) return; const a = st.accounts.find(x => x.id === P.acc) || {}; if (P.pay !== 'BANK' && (P.cur === 'USD' || P.cur === 'EUR')) P.cur = 'AED';
    box.classList.toggle('isin', P.sign > 0); $('.payamt b', box).textContent = big(); $('.payamt b', box).dataset.len = String(big().length > 11 ? 3 : big().length > 8 ? 2 : 1); $('.paycur', box).textContent = cur();
    $('.paycur', box).setAttribute('aria-label', 'Currency ' + cur() + ', tap to change');
    $('.payamt small', box).textContent = P.cur === 'usd' ? (n() ? `= ${a.currency || 'AED'} ${(n() * st.rate).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} at ${st.rate}` : `Turned into dirhams at ${st.rate}`) : P.cur !== 'AED' ? `Stays in ${P.cur} in the bank balance` : 'Tap AED for dollars';
    $$('[data-p]', box).forEach(b => { const k = b.dataset.p; if (k === 'out' || k === 'in') b.setAttribute('aria-pressed', (k === 'out') === (P.sign < 0)); if (k === 'CASH' || k === 'BANK') b.setAttribute('aria-pressed', P.pay === k); }); $$('[data-acc]', box).forEach(b => b.setAttribute('aria-pressed', b.dataset.acc === P.acc));
    $('.paydate span', box).textContent = dayName(P.date); const go = $('.paygo', box); const okk = n() > 0 && P.det.trim(); go.classList.toggle('dim', !okk);
    go.textContent = !n() ? 'Enter the amount' : !P.det.trim() ? 'Write what it is for' : `${P.sign < 0 ? 'Pay' : 'Receive'} ${cur() === '$' ? '$' : cur() + ' '}${big()} ${P.sign < 0 ? 'from' : 'into'} ${a.name || ''}`;
  }
  function save() {
    const h = hz(); if (!h) return C.toast('Hisaab is still opening. Try again in a second.', true); if (!n()) { const b = $('.payamt', box); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; } if (!P.det.trim()) { $('#payDet', box).focus(); return; }
    const r = h.add({ accountId: P.acc, n: n(), sign: P.sign, details: P.det, payBy: P.pay, date: P.date, usd: P.cur === 'usd', keep: P.cur === 'USD' || P.cur === 'EUR' ? P.cur : '' });
    if (r.error) return C.toast(r.error, true); tick(); ls.set('sc.payacc', P.acc); ls.set('sc.payby', P.pay); P.done = r; paint();
  }
  function done(st) {
    const l = P.done.line, wait = st.waiting > 0; drawn = false;
    if ($('.paydone', box)) { const w = $('.paydone p.st', box); w.textContent = wait ? (st.net === 'offline' || navigator.onLine === false ? 'Kept on this phone. It sends by itself when you are back online.' : 'Sending to the Sheet…') : 'Saved in the Sheet'; w.classList.toggle('ok', !wait); return; }
    box.innerHTML = `<div class="paydone"><span class="paytick">${I(G.check, 44, 2.6)}</span><b>${esc(l.text.replace(/^[-+]/, ''))}</b><h3>${l.out ? 'paid from' : 'received in'} ${esc(l.account)}</h3><p class="d">${esc(l.details)}</p><p class="d2">${esc(dayName(l.date))} · ${esc(l.payBy === 'BANK' ? 'Bank' : 'Cash')}${ls.get('sc.hide') ? '' : ` · balance now ${esc(P.done.balance)}`}</p><p class="st"></p>
      <div class="payend"><button type="button" class="phbtn gold" data-p="again">Add another</button><button type="button" class="phbtn dark" data-ph="close">Done</button>${LK.on() && (!l.out || C.isAdmin()) ? '<button type="button" class="phbtn quiet" data-p="link">Link it to an invoice</button>' : ''}${st.canDel ? '<button type="button" class="phbtn quiet" data-p="undo">Undo this payment</button>' : ''}</div></div>`; done(st);
  }
  box.addEventListener('click', e => {
    const k = e.target.closest('[data-k]'); if (k) { key(k.dataset.k); return; }
    const a = e.target.closest('[data-acc]'); if (a) { P.acc = a.dataset.acc; sug(); upd(); return; }
    const g = e.target.closest('[data-sug]'); if (g) { P.det = g.dataset.sug; const d = $('#payDet', box); d.value = P.det; d.blur(); box.classList.remove('typing'); sug(); upd(); return; }
    const b = e.target.closest('[data-p]'); if (!b) return; const v = b.dataset.p;
    if (v === 'out' || v === 'in') P.sign = v === 'out' ? -1 : 1; else if (v === 'CASH' || v === 'BANK') P.pay = v; else if (v === 'save') return save();
    else if (v === 'cur') { const c = P.pay === 'BANK' ? ['AED', 'usd', 'USD', 'EUR'] : ['AED', 'usd']; P.cur = c[(c.indexOf(P.cur) + 1) % c.length]; }
    else if (v === 'again') { P.amt = ''; P.det = ''; P.cur = 'AED'; P.done = null; return paint(); }
    else if (v === 'link') { const id = P.done.line.id; close(s); return LK.openLine(id); }
    else if (v === 'undo') { const h = hz(); if (h && h.undo(P.done.line.id)) { close(s); C.toast('Undone. Nothing was recorded.'); } else C.toast('Could not undo here. Delete it in Hisaab.', true); return; }
    upd();
  });
  function key(k) { tick(); if (k === 'del') P.amt = P.amt.slice(0, -1); else if (k === '.') { if (!P.amt.includes('.')) P.amt = (P.amt || '0') + '.'; } else { const d = P.amt.split('.')[1]; if ((d && d.length >= 2) || P.amt.replace('.', '').length >= 11) return; P.amt = P.amt === '0' ? k : P.amt + k; } upd(); }
  const kd = e => { if (!payUI) { document.removeEventListener('keydown', kd); return; } if (!drawn || e.target.matches('input')) return; if (/^\d$/.test(e.key) || e.key === '.') key(e.key); else if (e.key === 'Backspace') key('del'); else if (e.key === 'Enter') save(); }; document.addEventListener('keydown', kd);
  payUI = { changed: () => { const st = hzState(); if (P.done) { if (st) done(st); } else if (!drawn) paint(); else if (st) { $$('[data-acc]', box).forEach(b => { const a = st.accounts.find(x => x.id === b.dataset.acc); if (a && !ls.get('sc.hide')) $('small', b).textContent = a.text; }); } } };
  paint();
}

/* ------------------------------------------------- the invoice, step by step */
const STEPS = [['doc', 'Document'], ['bill', 'Buyer'], ['ship', 'Shipping'], ['items', 'Cars'], ['pay', 'Payment'], ['notes', 'Notes']];
const complete = k => { const v = ST.ed; return { doc: true, bill: !!String(v.billTo.name || '').trim(), ship: !!(v.ship.pod || v.ship.dest), items: E.totals(v).total > 0, pay: !!String(v.terms || '').trim(), notes: true }[k]; };
const curStep = () => { const d = $('#editor details.sec[open]'); return d ? d.dataset.s : 'doc'; };
/* the invoice form was drawn again: show one step, and what helps on that step */
export function editor() {
  if (!on() || !$('#editor') || !ST.ed) return; const ds = $$('#editor details.sec'); const op = ds.filter(d => d.open); if (!op.length && ds[0]) ds[0].open = true; op.slice(0, -1).forEach(d => { d.open = false; });
  let bar = $('#phSteps'); if (!bar) { bar = document.createElement('div'); bar.id = 'phSteps'; bar.className = 'phsteps'; $('.edcol').prepend(bar); const f = document.createElement('div'); f.id = 'phEd'; f.className = 'phed'; $('.edwrap').appendChild(f); const l = $('#savedLbl'), m = () => { const s = $('#phSaved'); if (s && l) s.textContent = l.textContent; }; if (l) { new MutationObserver(m).observe(l, { childList: true, characterData: true, subtree: true }); m(); } }
  const k = curStep(); $('#editor').dataset.step = k; helpers(k); editorBar();
}
function editorBar() {
  const bar = $('#phSteps'), f = $('#phEd'); if (!bar || !f || !ST.ed) return; const k = curStep(), i = STEPS.findIndex(s => s[0] === k), T = E.totals(ST.ed);
  const h = STEPS.map(([s, t], n) => `<button type="button" data-ph="step" data-s="${s}" ${s === k ? 'aria-current="step"' : ''} class="${complete(s) && (n < i || (ST.ed.createdAt && s !== k)) ? 'ok' : ''}"><i>${complete(s) && s !== k && (n < i || ST.ed.createdAt) ? I(G.check, 13, 3.2) : n + 1}</i>${t}</button>`).join('');
  if (bar.__h !== h) { bar.__h = h; const x = bar.scrollLeft; bar.innerHTML = h; bar.scrollLeft = x; const c = $('[aria-current]', bar); if (c) bar.scrollTo({ left: Math.max(0, c.offsetLeft - (bar.clientWidth - c.offsetWidth) / 2), behavior: calm() ? 'auto' : 'smooth' }); }
  const last = i === STEPS.length - 1; const g = `<div><small>Total</small><b>${esc(ST.ed.currency)} ${fmt(T.total, ST.ed.currency)}</b></div><button type="button" class="phbtn see" data-ph="prev">Preview</button><button type="button" class="phbtn gold" data-ph="next">${last ? 'Issue' : 'Next'}</button>`; if (f.__h !== g) { f.__h = g; f.innerHTML = g; }
}
export function editorTouched() { if (on() && $('#phEd')) editorBar(); }
function step(k) { const ds = $$('#editor details.sec'); ds.forEach(d => { d.open = d.dataset.s === k; }); editor(); scrollTo(0, 0); const e = $('#editor'); if (e && !calm()) { e.classList.remove('stepin'); void e.offsetWidth; e.classList.add('stepin'); } }
function next() { const i = STEPS.findIndex(s => s[0] === curStep()); if (i < STEPS.length - 1) return step(STEPS[i + 1][0]); const b = $('#eIssue'); if (b) b.click(); }
/* one-tap customers and cars you already used */
function helpers(k) {
  $$('.phhelp').forEach(x => x.remove()); const sec = $(`#editor details.sec[data-s="${k}"]`); if (!sec) return;
  if (k === 'bill' && !String(ST.ed.billTo.name || '').trim()) {
    const cs = [...ST.customers.values()].filter(c => c.name).sort((a, b) => String(b.lastDate || '').localeCompare(String(a.lastDate || ''))).slice(0, 12); if (!cs.length) return;
    const d = document.createElement('div'); d.className = 'phhelp'; d.innerHTML = `<h4>Recent customers</h4><div>${cs.map(c => `<button type="button" data-c="${esc(c.id)}"><b>${esc(c.name)}</b><small>${esc(c.country || c.lastNo || '')}</small></button>`).join('')}</div>`;
    d.onclick = e => { const b = e.target.closest('[data-c]'); const c = b && ST.customers.get(b.dataset.c); if (c) { C.fillFromCustomer(c, false); C.toast('Filled from their last invoice'); } }; sec.querySelector('summary').after(d);
  }
  if (k === 'items') {
    const seen = new Map(); [...ST.invoices.values()].sort((a, b) => (b.date || '').localeCompare(a.date || '')).some(i => { (i.items || []).forEach(v => { if (v.kind !== 'vehicle' || !v.model) return; const key = [v.make, v.model, v.variant, v.year, v.color].join('|').toUpperCase(); if (!seen.has(key)) seen.set(key, v); }); return seen.size >= 14; });
    const vs = [...seen.values()].slice(0, 14); if (!vs.length) return; const d = document.createElement('div'); d.className = 'phhelp'; d.innerHTML = `<h4>Cars you sold before</h4><div>${vs.map((v, n) => `<button type="button" data-v="${n}"><b>${esc(E.vTitle(v))}</b><small>${esc([v.year, v.color].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>`;
    d.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const it = JSON.parse(JSON.stringify(vs[+b.dataset.v])); const base = E.blankVehicle(); Object.assign(it, { id: base.id, vin: '', engineNo: '', units: [], qty: 1, price: '' }); const L = ST.ed.items, blank = L.findIndex(x => x.kind === 'vehicle' && !String(x.model || '').trim() && !(num(x.price) > 0)); if (blank > -1) { it.id = L[blank].id; L[blank] = it; } else L.push(it); C.redrawEditor(); C.dirty(); C.toast('Added. Put the price and chassis number.'); const p = $(`[data-i="${it.id}"][data-f="price"]`); if (p) p.scrollIntoView({ block: 'center' }); }; sec.querySelector('summary').after(d);
  }
}
function edMore() {
  sheet(`<div class="phhd"><h2>This draft</h2></div><div class="phbody">${row('do" data-sel="#eDone', I(G.save), 'Save and close', 'Finish it later from Invoices')}${row('do" data-sel="#ePrint', I(G.pdf), 'Send the draft as a PDF', 'Marked as a draft')}${$('#eDel') ? row('do" data-sel="#eDel', I(G.trash), 'Delete this draft', '', 'bad') : ''}</div>`, { label: 'This draft' });
}

/* ------------------------------------------------------------ invoice page */
export function invoice(inv) {
  if (!on()) return; const m = $('#main .detail'); if (!m) return; const T = E.totals(inv), n = DL.money(inv), iss = inv.status === 'issued'; const btn = (sel, ic, t, cls = '') => $(sel) ? `<button type="button" class="phq ${cls}" data-ph="do" data-sel="${esc(sel)}"><i>${I(ic, 24, 2)}</i><span>${t}</span></button>` : '';
  const d = document.createElement('section'); d.className = 'phinvhd';
  d.innerHTML = `<div class="top"><span class="chip ${esc(inv.status)}">${esc(C.statusLabel(inv.status))}</span><span>${esc(C.coShort(inv.co))} · ${esc(ddmmyyyy(inv.date))}</span></div><h2>${esc(inv.billTo.name || 'No buyer yet')}</h2><b class="amt">${split(`${inv.currency} ${fmt(T.total, inv.currency)}`)}</b>${iss ? `<div class="phbarx"><i style="width:${T.total > 0 ? Math.min(100, Math.round(n.paid / T.total * 100)) : 0}%"></i></div><small>${n.bal > 0.005 ? `${fmt(n.paid, inv.currency)} received, <b>${fmt(n.bal, inv.currency)} due</b>` : 'Paid in full'}</small>` : ''}
    <div class="phqs">${btn('#aShare', G.send, 'Send', 'gold')}${btn('.dcard .acts a[href^="#/edit/"]', G.edit, 'Edit', 'gold')}${btn('.dcard .acts a[href^="#/deal/"]', G.coins, 'Payments')}${btn('#aPrint', G.pdf, 'PDF', iss || $('.dcard .acts a[href^="#/edit/"]') ? '' : 'gold')}${btn('#aDup', G.copy, 'Repeat')}<button type="button" class="phq" data-ph="invmore"><i>${I(G.more, 24, 2.6)}</i><span>More</span></button></div>`;
  m.before(d); const q = $$('.phq', d); if (q.length > 5) q[q.length - 2].remove();
}
function invMore() {
  const a = $$('.dcard .acts > *').filter(b => !b.matches('#aShare,#aPrint,a[href^="#/deal/"],a[href^="#/edit/"]')); a.forEach((b, i) => { b.dataset.phx = i; });
  sheet(`<div class="phhd"><h2>More</h2></div><div class="phbody">${a.map((b, i) => `<button type="button" class="phrow plain ${b.classList.contains('danger') ? 'bad' : ''}" data-ph="do" data-sel="[data-phx='${i}']"><span class="phrt"><b>${esc(b.textContent.trim())}</b></span>${I(G.chev, 18, 2)}</button>`).join('')}</div>`, { label: 'More' });
}

/* ------------------------------------------------------------------- lists */
const monthOf = d => { const p = String(d || '').split('-'); return p.length > 1 ? new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : 'No date'; };
export function invoiceRows(rows) { let last = ''; return `<div class="phlist">${rows.map(i => { const m = monthOf(i.date); const h = m !== last ? `<h3>${esc(last = m)}</h3>` : ''; return h + invRow(i); }).join('')}</div>`; }
const digits = p => String(p || '').replace(/[^\d+]/g, '').replace(/^00/, '+');
export function customerRows(rows, count) { return `<div class="phlist">${rows.map(c => { const p = digits(c.phone); return `<div class="phcust"><a class="phinv" href="#/cust/${esc(c.id)}"><span class="phco r">${esc(String(c.name || '?').trim().slice(0, 1).toUpperCase())}</span><span class="phm"><b>${esc(c.name)}</b><small>${esc([c.country, count(c) ? `${count(c)} invoice${count(c) === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · '))}</small></span></a>${p.replace(/\D/g, '').length > 6 ? `<a class="phdial" href="tel:${esc(p)}" aria-label="Call ${esc(c.name)}">${I(G.call, 20)}</a><a class="phdial" target="_blank" rel="noopener" href="https://wa.me/${esc(p.replace(/\D/g, ''))}" aria-label="WhatsApp ${esc(c.name)}">${I(G.wa, 21)}</a>` : ''}</div>`; }).join('')}</div>`; }
