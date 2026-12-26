/* SIAM Invoice Portal — vehicle invoicing for Roni Motors and SIAM B K K.
   Firebase Auth + Firestore. One owner/admin sees everything; staff see the invoices they issue. */
import * as F0 from '../vendor/firebase.js';
import { guardF } from './guard.js';
const F = guardF(F0, () => !!(ST && ST.pv));
import * as E from './engine.js';
import * as DL from './deals.js';
import * as PH from './phone.js';
import * as LK from './links.js';
import * as AC from './account.js';
import { initShare, shareModal, viewShare, sharePdf } from './share.js';
import { initInline, attach as attachInline, isEditingPreview, commit as commitInline } from './inlineedit.js';
const { $, $$, esc, num, fmt, fdate, ddmmyyyy, today, clone, getP, setP, uid } = E;

const ASSET = { roniLogo: 'img/roni-logo.png', roniStamp: 'img/roni-stamp.png', siamStamp: 'img/siam-stamp.png' };
const ST = { app: null, auth: null, db: null, cfg: null, emu: false, user: null, prof: null, settings: E.defaultSettings(), assets: new Map(), secret: '', secretFp: '', invoices: new Map(), customers: new Map(), users: new Map(), unsub: [], ready: { s: 0, i: 0, c: 0 }, view: '', ed: null, edDirty: false, pendingNew: null, f: { q: '', co: '', status: '', by: '', from: '', to: '' }, cq: '', limit: 300, imp: null, setTab: '', book: 'main', changed: new Set(), caps: (() => { try { return new Set(JSON.parse(localStorage.getItem('sc.caps') || '[]')); } catch (e) { return new Set(); } })(), presence: new Map(), acts: new Map(), actF: { by: '', kind: '' }, edShow: new Set(), edFrom: '', priv: new Map(), suppliers: new Map(), stock: new Map(), stockCost: new Map(), enq: new Map() };
const root = () => $('#root');
const BOOKS = () => ST.settings.books || [{ id: 'main', name: 'ALL CUSTOMERS' }, { id: 'dubai', name: 'DUBAI ALL CUSTOMERS' }];
const bookName = id => (BOOKS().find(b => b.id === id) || { name: id }).name;
const booksOf = i => Array.isArray(i.books) && i.books.length ? i.books : [i.book || (ST.settings.co[i.co] || {}).book || 'main'];
const inBook = (i, b = ST.book) => !isAdmin() || b === 'all' || booksOf(i).includes(b);
function custBooks() { const m = new Map(); ST.invoices.forEach(i => { const k = i.customerKey || E.custKey(i.billTo?.name); if (!k) return; if (!m.has(k)) m.set(k, new Set()); booksOf(i).forEach(b => m.get(k).add(b)); }); return m; }
const custInBook = (c, cb, b = ST.book) => !isAdmin() || b === 'all' || (c.books || []).includes(b) || (cb.get(c.id) || new Set()).has(b) || (!(c.books || []).length && !cb.has(c.id) && b === (BOOKS()[0] || {}).id);
function bookTabs(count) { if (!isAdmin()) return ''; const tabs = [...BOOKS().map(b => [b.id, b.name]), ['all', 'Both']]; return `<div class="booktabs" role="tablist" aria-label="Customer book">${tabs.map(([id, n]) => `<button role="tab" data-book="${esc(id)}" aria-selected="${ST.book === id}">${esc(n)}${count ? ` <b>${count(id)}</b>` : ''}</button>`).join('')}</div>`; }
document.addEventListener('click', e => { const t = e.target.closest('[data-book]'); if (!t) return; ST.book = t.dataset.book; ST.limit = 300; route(); });
const isAdmin = () => ST.prof && ST.prof.role === 'admin';
const myName = () => (ST.prof && (ST.prof.name || ST.prof.username)) || '';
/* ----- who is online and what they did ----- */
const DEV = (() => { const u = navigator.userAgent; const os = /iPhone|iPad|iPod/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Macintosh|Mac OS/.test(u) ? 'Mac' : 'Other'; const br = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox/.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : ''; let app = ''; try { app = (matchMedia('(display-mode: standalone)').matches || navigator.standalone) ? ' (home-screen app)' : ''; } catch (e) { } return `${os}${br ? ' · ' + br : ''}${app}`; })();
function doingNow() { const R = parseRoute(); const r0 = R[0] || 'home'; const inv = R[1] && ST.invoices.get(R[1]); const lab = { home: 'Dashboard', invoices: 'Invoice list', customers: 'Customer list', enquiries: 'Enquiries', vehicles: 'Vehicles', stock: 'Stock list', settings: 'Settings', staff: 'Staff & logins', import: 'Importing old invoices', banks: 'Bank accounts', suppliers: 'Suppliers', activity: 'Activity', hisaab: 'Hisaab', v: 'Verify page' };
  if (r0 === 'new' || r0 === 'edit') return 'Making an invoice' + (ST.ed && (ST.ed.billTo.name || '').trim() ? ' for ' + ST.ed.billTo.name.trim() : '');
  if (r0 === 'inv') return 'Looking at ' + (inv ? (inv.no || 'a draft') + (inv.billTo?.name ? ' · ' + inv.billTo.name : '') : 'an invoice');
  if (r0 === 'deal') return 'Deal & payments' + (inv ? ' · ' + (inv.no || '') + ' · ' + (inv.billTo?.name || '') : '');
  if (r0 === 'cust') { const c = ST.customers.get(R[1]); return 'Customer' + (c ? ' · ' + c.name : ''); } return lab[r0] || r0; }
let pT = 0, lastP = '';
function presence(force, extra) { if (!ST.user || !ST.prof || ST.pv || !ST.db) return; const doing = doingNow(); const now = Date.now(); if (!force && doing === lastP && now - pT < 60000) return; lastP = doing; pT = now;
  F.setDoc(D('presence', ST.user.uid), { uid: ST.user.uid, name: myName(), role: ST.prof.role || '', email: AC.realMail(ST.user.email), doing, device: DEV, lastSeen: nowIso(), online: true, ...(extra || {}) }, { merge: true }).catch(() => { }); }
setInterval(() => { if (document.visibilityState === 'visible') presence(true); }, 90000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') presence(true); else if (ST.user && ST.prof && !ST.pv && ST.db) F.setDoc(D('presence', ST.user.uid), { lastSeen: nowIso(), online: false }, { merge: true }).catch(() => { }); });
function logAct(kind, text, ref) { if (!ST.user || !ST.prof || ST.pv || !ST.db) return; F.setDoc(D('activity', uid()), { uid: ST.user.uid, name: myName(), at: nowIso(), kind, text: text || '', ref: ref || '', device: DEV }).catch(e => console.warn('activity', e)); }
const realAdmin = () => ST.pv ? true : isAdmin();
/* ----- Preview as a staff member (admin only, read-only) ----- */
const PVKEYS = ['invoices', 'customers', 'enq', 'priv', 'suppliers', 'stockCost', 'users'];
function pvApply() { const P = ST.pv; if (!P) return; const A = P.all, u = P.uid; const f = (m, fn) => new Map([...m].filter(([, v]) => fn(v)));
  ST.invoices = f(A.invoices, i => i.createdBy === u && i.status !== 'imported'); ST.customers = f(A.customers, c => (c.staff || []).includes(u)); ST.enq = f(A.enq, e => e.createdBy === u);
  ST.priv = new Map(); ST.suppliers = new Map(); ST.stockCost = new Map(); ST.users = new Map([[u, P.prof]]); }
function pvStart(uid) { if (ST.pv || !isAdmin()) return; const prof = ST.users.get(uid); if (!prof) return; if (ST.view === 'edit' && ST.edDirty) saveDraft();
  const all = {}; PVKEYS.forEach(k => all[k] = ST[k]); ST.pv = { uid, prof: { ...prof, id: uid }, all, me: { prof: ST.prof, user: ST.user, f: ST.f, book: ST.book } };
  ST.prof = ST.pv.prof; ST.user = { uid, email: prof.email || '' }; ST.f = { q: '', co: '', status: '', stage: '', by: '', from: '', to: '' }; ST.ed = null; ST.edDirty = false; pvApply(); location.hash = '#/home'; route(); }
function pvStop(to) { const P = ST.pv; if (!P) return; PVKEYS.forEach(k => ST[k] = P.all[k]); ST.prof = P.me.prof; ST.user = P.me.user; ST.f = P.me.f; ST.ed = null; ST.edDirty = false; ST.pv = null; location.hash = to || '#/staff'; route(); }
const clean = o => JSON.parse(JSON.stringify(o, (k, v) => v === undefined ? null : v));
const nowIso = () => new Date().toISOString();
let toastT; function toast(m, bad) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = m; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, bad ? 5200 : 2800); }
const errMsg = e => { const c = (e && e.code) || ''; return c.includes('permission') ? 'You do not have permission for that.' : c.includes('wrong-password') || c.includes('invalid-credential') || c.includes('user-not-found') || c.includes('invalid-login') ? 'Wrong username or password.' : c.includes('email-already') ? 'That login already exists.' : c.includes('weak-password') ? 'Password must be at least 6 characters.' : c.includes('too-many') ? 'Too many attempts. Wait a minute and try again.' : c.includes('network') || c.includes('unavailable') ? 'No connection. Check the internet and try again.' : (e && e.message) || 'Something went wrong.'; };
const assetSrc = v => { if (!v) return ''; if (v.startsWith('asset:')) return ASSET[v.slice(6)] || ''; if (v.startsWith('doc:')) return ST.assets.get(v.slice(4)) || ''; return v; };
const verifyBase = () => { const u = (ST.settings.verifyUrl || '').trim(); return u ? u.replace(/#.*$/, '').replace(/\/?$/, '/') : location.origin + location.pathname.replace(/index\.html$/, ''); };
const applySettings = () => E.setup(ST.settings, assetSrc, verifyBase());
const userName = id => { const u = ST.users.get(id); return u ? (u.name || u.username || u.email) : ''; };
const statusLabel = s => ({ draft: 'Draft', issued: 'Issued', void: 'Void', imported: 'Archive', superseded: 'Superseded' }[s] || s);
const chip = s => `<span class="chip ${esc(s)}">${esc(statusLabel(s))}</span>`;
const coShort = k => (ST.settings.co[k] || {}).short || k;

/* ---------- modal + confirm ---------- */
function openModal(title, html, wide = true) { let m = $('#modal'); if (!m) { m = document.createElement('div'); m.id = 'modal'; m.className = 'modal'; m.innerHTML = '<div class="mbox" role="dialog" aria-modal="true"><div class="mhd"><h2 id="mt"></h2><button class="btn sm" data-x>Close</button></div><div class="mbd" id="mbd"></div></div>'; document.body.appendChild(m); m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-x]')) closeModal(); }); }
  $('#mt').textContent = title; $('#mbd').innerHTML = html; $('.mbox', m).style.width = wide ? '' : 'min(520px,100%)'; m.hidden = false; return $('#mbd'); }
function closeModal() { const m = $('#modal'); if (m) { m.hidden = true; $('#mbd').innerHTML = ''; if (ST.onModalClose) { const f = ST.onModalClose; ST.onModalClose = null; f(); } } }
function confirmBox(text, ok = 'Confirm', danger) { return new Promise(res => { const b = openModal('Please confirm', `<div class="panel" style="padding:16px"><p style="margin:0 0 14px">${text}</p><div class="acts"><button class="btn ${danger ? 'danger' : 'pri'}" id="cfOk">${esc(ok)}</button><button class="btn" id="cfNo">Cancel</button></div></div>`, false); let done = false; ST.onModalClose = () => { if (!done) res(false); }; $('#cfOk', b).onclick = () => { done = true; closeModal(); res(true); }; $('#cfNo', b).onclick = () => closeModal(); $('#cfOk', b).focus(); }); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal') && !$('#modal').hidden) closeModal(); });

/* ---------- boot ---------- */
async function loadConfig() {
  const qs = new URLSearchParams(location.search);
  const emu = ['localhost', '127.0.0.1'].includes(location.hostname) && !qs.has('live');
  let cfg = window.FIREBASE_CONFIG || null;
  if (!cfg) { try { const r = await fetch('/__/firebase/init.json', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j && j.apiKey && j.projectId) cfg = j; } } catch (e) { } }
  if (!cfg && emu) cfg = { apiKey: 'demo-key', projectId: 'demo-siamcars', authDomain: 'localhost', appId: 'demo' };
  return { cfg, emu };
}
async function boot() {
  { const m = location.pathname.match(/^\/i\/([A-Za-z0-9]{6,40})\/?$/); if (m) history.replaceState(null, '', '/#/s/' + m[1].toUpperCase()); }
  const { cfg, emu } = await loadConfig(); ST.cfg = cfg; ST.emu = emu;
  if (!cfg) { root().innerHTML = `<div class="auth"><div class="authcard"><h1>SIAM <i>Invoice Portal</i></h1><p>This copy is not connected to Firebase yet. Deploy it with Firebase Hosting (see README), or add a firebase-config.js file.</p></div></div>`; return; }
  ST.app = F.initializeApp(cfg); ST.auth = F.getAuth(ST.app); ST.db = F.initializeFirestore(ST.app, { ignoreUndefinedProperties: true });
  if (emu) { F.connectAuthEmulator(ST.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(ST.db, '127.0.0.1', 8080); }
  applySettings();
  ST.curHash = location.hash; window.addEventListener('hashchange', () => { ST.prevHash = ST.curHash; ST.curHash = location.hash; const m = $('#modal'); if (m && !m.hidden) closeModal(); PH.leave(location.hash); route(); PH.arrive(); });
  if (['v', 's'].includes(parseRoute()[0])) route();
  F.onAuthStateChanged(ST.auth, onAuth);
}
const db = () => ST.db;
const D = (...p) => F.doc(ST.db, ...p);
async function onAuth(u) {
  if (HZ && (!u || HZ.dataset.uid !== u.uid)) hisaabOff(false);
  stopListeners(); ST.user = u; ST.prof = null; ST.f = { q: '', co: '', status: '', stage: '', by: '', from: '', to: '' }; ST.cq = ''; ST.ed = null; ST.edDirty = false; ST.imp = null; ST.book = 'main';
  if (!u) { ST.authDone = true; let owner = false; try { owner = (await F.getDoc(D('meta', 'owner'))).exists(); } catch (e) { console.warn(e); owner = true; } ST.noOwner = !owner; if (['v', 's'].includes(parseRoute()[0])) return; return owner ? viewLogin() : viewSetup(); }
  let p = null, noNet = false; const pk = 'sc.me.' + u.uid;
  try { const s = await F.getDoc(D('users', u.uid)); p = s.exists() ? { ...s.data(), id: u.uid } : null; try { p && p.active ? localStorage.setItem(pk, JSON.stringify({ name: p.name || '', username: p.username || '', role: p.role || '', active: true, id: u.uid })) : localStorage.removeItem(pk); } catch (e) { } }
  catch (e) { console.warn(e); noNet = !String(e && e.code).includes('permission'); if (noNet) { try { p = JSON.parse(localStorage.getItem(pk) || 'null'); } catch (e2) { } } }
  if (!p && noNet) { root().innerHTML = '<div class="auth"><div class="authcard"><h1>SIAM <i>Invoice Portal</i></h1><p>No internet connection. Connect, then try again.</p><button class="btn dark" id="again">Try again</button></div></div>'; $('#again').onclick = () => location.reload(); return; }
  if (!p || !p.active) { if (['v', 's'].includes(parseRoute()[0])) return; root().innerHTML = `<div class="auth"><div class="authcard"><h1>SIAM <i>Invoice Portal</i></h1><p>${p ? 'This login has been switched off.' : 'This login has no access yet.'} Ask the admin to turn it on.</p><button class="btn dark" id="so">Sign out</button></div></div>`; $('#so').onclick = () => F.signOut(ST.auth); return; }
  if (!noNet && await AC.mustChoose(u, p)) { if (ST.user !== u || ['v', 's'].includes(parseRoute()[0])) return; ST.view = 'ownpw'; return AC.chooseView(root(), p, onAuth); }
  if (ST.user !== u) return;
  ST.prof = p; listen(); route(); if (ST.justIn) { ST.justIn = false; logAct('signin', 'Signed in'); }
  hisaabCheck(); PH.wakeReminders(isStandalone());
}

/* ---------- Hisaab (the accounts, from siamhisaab) ----------
   Hisaab runs unchanged in a frame from /hisaab/, on its own Google Sheet.
   It signs in with this portal login: the Sheet checks the login with Google
   and uses only the Hisaab person BASIL linked it to, with that person's
   accounts. The frame stays loaded while you use other pages, so coming back
   is instant. Signing out of the portal wipes Hisaab off this device. */
const HISAAB_API = 'https://script.google.com/macros/s/AKfycbwdE7x-eQCzLaGlB_P5gJMCvlt_e83QQADldacZMd9krwlHCkJ03ZkmeRRu0Hiynlsb/exec';
let HZ = null;
window.__hisaabPortal = {
  uid: () => (ST.user && !ST.pv ? ST.user.uid : ''),
  name: () => (ST.prof ? ST.prof.name || ST.prof.username || '' : ''),
  token: () => (ST.user && !ST.pv ? ST.user.getIdToken() : Promise.resolve('')),
  changed: () => { PH.hisaabChanged(); LK.changed('hisaab'); },
  links: () => LK.forHisaab(), openLink: id => LK.openLine(id), away: () => !document.getElementById('hzSlot') && !PH.on(),
  pay: id => PH.payFrom(id),
  /* for linking logins in Hisaab's settings — only a portal admin gets the list */
  users: () => (ST.user && !ST.pv && isAdmin() ? [...ST.users.values()].filter(u => u.active).map(u => ({ uid: u.id, name: u.name || '', username: u.username || '', email: u.email || '' })) : [])
};
const hisaabOn = () => !!(ST.user && ST.prof && !ST.pv && ((ST.hisaab && ST.hisaab.uid === ST.user.uid && ST.hisaab.linked) || isAdmin()));
async function hisaabCheck() {
  const uid = ST.user && ST.user.uid; if (!uid || ST.pv) return;
  try { const c = JSON.parse(localStorage.getItem('sc.hisaab.' + uid) || 'null'); if (c && c.uid === uid) { ST.hisaab = c; hzNav(); hisaabWarm(); } } catch (e) { }
  try {
    const t = await ST.user.getIdToken();
    const r = await fetch(HISAAB_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'portalCheck', portalToken: t }), redirect: 'follow' });
    const j = await r.json(); if (!ST.user || ST.user.uid !== uid) return;
    if (j && (j.ok || j.error === 'PORTAL_OFF' || j.error === 'BAD_PORTAL')) {
      ST.hisaab = { uid, linked: !!(j.ok && j.linked) };
      try { localStorage.setItem('sc.hisaab.' + uid, JSON.stringify(ST.hisaab)); } catch (e) { }
      hzNav(); hisaabWarm(); if (document.getElementById('hzSlot') && !hisaabOn()) location.hash = '#/home';
    }
  } catch (e) { console.warn('Hisaab check', e); }
}
/* the menu item, added or removed in place so nothing else on screen redraws */
function hzNav() {
  const nav = document.querySelector('#rail nav'); if (!nav) return;
  const have = !!nav.querySelector('a[href="#/hisaab"]'), want = hisaabOn(); if (have === want) return;
  const cur = nav.querySelector('a[aria-current=page]'), active = cur ? cur.getAttribute('href').replace('#/', '') : '';
  nav.innerHTML = railNav(active);
  const mt = document.querySelector('.mtab'); if (mt) { mt.outerHTML = PH.tabBar(active); } if (PH.on()) { if (want) hisaabWarm(); if ($('#phHome')) PH.viewHome(); }
}
function viewHisaab() {
  if (!hisaabOn()) { location.hash = '#/home'; return; }
  ST.view = 'hisaab'; shell('hisaab', '<div id="hzSlot"></div>');
  hisaabFrame();
  window.scrollTo(0, 0); hisaabPlace();
}
/* on a phone the books are opened quietly behind the home screen, so balances
   are there and a payment can be typed straight away */
function hisaabWarm(force) { if (HZ || !hisaabOn() || !(PH.on() || force || (ST.hisaab && ST.hisaab.linked && (document.getElementById('lkReview') || document.querySelector('.lkslot'))))) return; hisaabFrame(); hisaabPlace(); }
function hisaabFrame() {
  if (!HZ || !document.body.contains(HZ)) {
    HZ = document.createElement('div'); HZ.id = 'hisaabHost'; HZ.dataset.uid = ST.user.uid; HZ.inert = true;
    HZ.innerHTML = '<iframe src="/hisaab/?embed=1" title="Hisaab" allow="clipboard-read; clipboard-write"></iframe>';
    document.body.appendChild(HZ);
  }
}
/* the frame sits over the page's main area; the menus stay where they are */
function hisaabPlace() {
  const on = !!(HZ && document.getElementById('hzSlot'));
  document.body.classList.toggle('hz-on', on); if (!HZ) return; const back = !on; HZ.classList.toggle('behind', back); HZ.inert = back; /* behind a page it can never take the keyboard */ HZ.hidden = !on && !back; if (!on && !back) return;
  const m = $('#main'), top = document.querySelector('.mtop'), tab = document.querySelector('.mtab');
  const vis = el => el && getComputedStyle(el).display !== 'none';
  const r = m.getBoundingClientRect(), t = vis(top) ? top.getBoundingClientRect().bottom : safeTop(), b = vis(tab) ? tab.getBoundingClientRect().top : innerHeight;
  /* on a wide phone (open iPhone Duo, or any phone on its side) the books keep their phone layout, centred */
  const w = PH.on() ? Math.min(760, r.width) : r.width;
  Object.assign(HZ.style, { left: r.left + (r.width - w) / 2 + 'px', width: w + 'px', top: Math.max(0, t) + 'px', height: Math.max(120, b - Math.max(0, t)) + 'px' });
}
window.addEventListener('resize', () => hisaabPlace());
window.addEventListener('hashchange', () => setTimeout(hisaabPlace, 0));
function safeTop() { let p = document.getElementById('saiTop'); if (!p) { p = document.createElement('div'); p.id = 'saiTop'; p.style.cssText = 'position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top)'; document.body.appendChild(p); } return p.offsetHeight || 0; }

/* ---------- on the phone: put it on the home screen, like an app ---------- */
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (ST.prof) installHint(parseRoute()[0] || 'home'); });
if (isStandalone()) document.documentElement.classList.add('standalone');
function installHint(active) {
  const old = document.getElementById('instHint'); if (old) old.remove();
  if (active !== 'home' || isStandalone() || ST.pv || window.innerWidth > 900) return;
  try { if (localStorage.getItem('sc.noInstall')) return; } catch (e) { }
  if (!isIOS() && !installEvt) return;
  const share = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/></svg>';
  const el = document.createElement('div'); el.id = 'instHint'; el.className = 'insthint';
  el.innerHTML = `<div class="ihic"><img src="icons/apple-touch-icon.png" alt=""></div><div class="ihtx"><b>Put SIAM on your home screen</b>${isIOS() ? `<span>Tap ${share} <b>Share</b> at the bottom of Safari, then <b>Add to Home Screen</b>. It opens full screen like an app: invoices and Hisaab in one place.</span>` : '<span>Opens full screen like an app: invoices and Hisaab in one place.</span><button class="btn sm pri" id="ihGo">Install</button>'}</div><button class="ihx" id="ihX" aria-label="Hide">✕</button>`;
  const m = $('#instSlot') || $('#main'); if (!m) return; m.prepend(el);
  $('#ihX').onclick = () => { try { localStorage.setItem('sc.noInstall', '1'); } catch (e) { } el.remove(); };
  const go = $('#ihGo'); if (go) go.onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { } installEvt = null; el.remove(); };
}

/* ---------- on the phone: long filter rows fold behind one button ---------- */
const foldOpen = new Set();
function foldFilters(scope) {
  (scope || document).querySelectorAll('.filters:not([data-fold])').forEach(f => {
    const kids = [...f.children]; if (kids.length < 3) { f.dataset.fold = '0'; return; }
    f.dataset.fold = '1'; const key = (parseRoute()[0] || 'home') + ':' + [...document.querySelectorAll('.filters')].indexOf(f);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ftog';
    const count = () => kids.slice(1).filter(k => (k.matches('select,input') && k.value && !(k.tagName === 'SELECT' && k.selectedIndex === 0))).length;
    const draw = () => { const n = count(), on = foldOpen.has(key); f.classList.toggle('fopen', on); b.innerHTML = `${ico('<path d="M4 6h16M7 12h10M10 18h4"/>', 17)}<span>${on ? 'Fewer' : 'Filters'}</span>${n ? `<i>${n}</i>` : ''}`; b.setAttribute('aria-expanded', on); };
    b.onclick = () => { foldOpen.has(key) ? foldOpen.delete(key) : foldOpen.add(key); draw(); };
    f.addEventListener('change', draw); kids[0].after(b); draw();
  });
}
new MutationObserver(() => foldFilters()).observe(document.getElementById('root') || document.body, { childList: true, subtree: true });

function hisaabOff(bye) {
  if (HZ) { try { const w = HZ.querySelector('iframe').contentWindow; if (bye && w && w.hisaabPortalSignOut) w.hisaabPortalSignOut(); } catch (e) { } HZ.remove(); HZ = null; }
  document.body.classList.remove('hz-on');
  try { Object.keys(localStorage).forEach(k => { if (k.indexOf('hisaab.v2') === 0 || k.indexOf('sc.me.') === 0 || k.indexOf('sc.remind.') === 0 || k === 'sc.payacc') localStorage.removeItem(k); }); } catch (e) { }
  ST.hisaab = null;
}
function stopListeners() { ST.unsub.forEach(f => { try { f(); } catch (e) { } }); ST.unsub = []; [ST.invoices, ST.customers, ST.users, ST.priv, ST.suppliers, ST.stock, ST.stockCost, ST.enq].forEach(m => m.clear()); ST.ready = { s: 0, i: 0, c: 0 }; }
let softT; function soft(kind) { if (['invoices', 'enq'].includes(kind)) PH.syncReminders(); if (['invoices', 'private', 'suppliers', 'settings'].includes(kind)) LK.changed(); clearTimeout(softT); softT = setTimeout(() => { if (ST.pv) pvApply(); else backfillStaff(); const chg = ST.changed; const v = ST.view; const id = parseRoute()[1];
  if (v === 'invoices') drawList(); else if (v === 'customers') drawCustomers(); else if (v === 'staff') viewStaff(); else if (v === 'activity' && ['presence', 'acts', 'invoices'].includes(kind)) drawActivity(); else if (v === 'loading') route();
  else if ((v === 'inv' || v === 'deal') && (chg.has(id) || (v === 'deal' && kind === 'private'))) route();
  else if (v === 'deals' && ['invoices', 'private'].includes(kind)) DL.drawBoard(); else if (v === 'stock' && ['stock', 'suppliers'].includes(kind)) DL.drawStock(); else if (v === 'enq' && kind === 'enq') DL.drawEnq(); else if (v === 'veh' && kind === 'invoices') DL.drawVehicles(); else if (v === 'banks' && ['invoices', 'settings'].includes(kind)) route();
  else if (v === 'home' && PH.on()) PH.refreshHome(); else if (['home', 'suppliers', 'cust'].includes(v) && kind !== 'settings') route(); else if (v === 'edit' && kind === 'customers') refreshCustList(); chg.clear(); }, 150); }
function listen() {
  const uidv = ST.user.uid, admin = isAdmin(); const fail = what => e => { console.warn(what, e); if (String(e.code).includes('permission')) toast('No permission to read ' + what, true); };
  const mapSnap = (map, kind) => snap => { snap.docChanges().forEach(ch => { ST.changed.add(ch.doc.id); ch.type === 'removed' ? map.delete(ch.doc.id) : map.set(ch.doc.id, { ...ch.doc.data(), id: ch.doc.id }); }); if (kind === 'invoices') ST.ready.i = 1; if (kind === 'customers') ST.ready.c = 1; soft(kind); };
  ST.unsub.push(F.onSnapshot(D('meta', 'settings'), s => { ST.settings = E.mergeSettings(s.exists() ? s.data() : null); applySettings(); ST.ready.s = 1; soft('settings'); }, e => { fail('settings')(e); ST.ready.s = 1; soft(); }));
  ST.unsub.push(F.onSnapshot(D('meta', 'secret'), s => { ST.secret = s.exists() ? s.data().key || '' : ''; ST.secretFp = E.keyFp(ST.secret); }, fail('secret')));
  ST.unsub.push(F.onSnapshot(F.collection(ST.db, 'assets'), s => { s.docChanges().forEach(ch => ch.type === 'removed' ? ST.assets.delete(ch.doc.id) : ST.assets.set(ch.doc.id, ch.doc.data().data)); applySettings(); soft('settings'); }, fail('images')));
  ST.unsub.push(F.onSnapshot(admin ? F.collection(ST.db, 'customers') : F.query(F.collection(ST.db, 'customers'), F.where('staff', 'array-contains', uidv)), mapSnap(ST.customers, 'customers'), fail('customers')));
  const q = admin ? F.collection(ST.db, 'invoices') : F.query(F.collection(ST.db, 'invoices'), F.where('createdBy', '==', uidv));
  ST.unsub.push(F.onSnapshot(q, mapSnap(ST.invoices, 'invoices'), e => { fail('invoices')(e); ST.ready.i = 1; }));
  const coll = (name, map, kind, q) => ST.unsub.push(F.onSnapshot(q || F.collection(ST.db, name), mapSnap(map, kind), fail(name)));
  coll('stock', ST.stock, 'stock');
  coll('enquiries', ST.enq, 'enq', admin ? null : F.query(F.collection(ST.db, 'enquiries'), F.where('createdBy', '==', uidv)));
  if (admin) { coll('private', ST.priv, 'private'); coll('suppliers', ST.suppliers, 'suppliers'); coll('stockCost', ST.stockCost, 'stock'); }
  if (admin) ST.unsub.push(F.onSnapshot(F.collection(ST.db, 'users'), s => { s.docChanges().forEach(ch => ch.type === 'removed' ? ST.users.delete(ch.doc.id) : ST.users.set(ch.doc.id, { ...ch.doc.data(), id: ch.doc.id })); soft('users'); }, fail('users')));
  else ST.users.set(uidv, ST.prof);
  if (admin) { ST.unsub.push(F.onSnapshot(F.collection(ST.db, 'presence'), s => { s.docChanges().forEach(ch => ch.type === 'removed' ? ST.presence.delete(ch.doc.id) : ST.presence.set(ch.doc.id, ch.doc.data())); soft('presence'); }, fail('presence')));
    ST.unsub.push(F.onSnapshot(F.query(F.collection(ST.db, 'activity'), F.orderBy('at', 'desc'), F.limit(600)), s => { s.docChanges().forEach(ch => ch.type === 'removed' ? ST.acts.delete(ch.doc.id) : ST.acts.set(ch.doc.id, { ...ch.doc.data(), id: ch.doc.id })); soft('acts'); }, fail('activity'))); }
}

/* ---------- auth screens ---------- */
function viewLogin(msg) {
  ST.view = 'login';
  root().innerHTML = `<div class="auth"><div class="authcard"><h1>SIAM <i>Invoice Portal</i></h1><p>Vehicle invoicing for Roni Motors and SIAM.</p>
  <form id="lf"><label class="f"><span>Username or e-mail</span><input name="u" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required autofocus></label><label class="f"><span>Password</span><span class="pwrow"><input name="p" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required><button type="button" class="btn sm" id="pwShow" aria-label="Show password">Show</button></span></label>
  <button class="btn pri" type="submit">Sign in</button></form><div class="row"><button class="linkbtn" id="fp" type="button">Forgot password</button><a class="linkbtn" href="#/v/">Verify a document</a></div>${msg ? `<p style="color:var(--bad);margin-top:10px">${esc(msg)}</p>` : ''}${ST.emu ? '<p class="hint">Test mode: connected to local emulators.</p>' : ''}</div></div>`;
  $('#lf').onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target); const b = $('#lf button[type=submit]'); b.disabled = true; b.textContent = 'Signing in…'; try { ST.justIn = true; await AC.signIn(fd.get('u'), String(fd.get('p'))); } catch (er) { viewLogin(errMsg(er)); } };
  $('#pwShow').onclick = () => { const i = $('[name=p]'); const sh = i.type === 'password'; i.type = sh ? 'text' : 'password'; $('#pwShow').textContent = sh ? 'Hide' : 'Show'; i.focus(); };
  $('#fp').onclick = async () => { const u = $('[name=u]').value.trim(); if (!u.includes('@')) return toast('A reset link needs an e-mail. Type the e-mail of your login first. If your login has only a username, ask the admin.', true); try { await F.sendPasswordResetEmail(ST.auth, u); toast('If ' + u + ' is the e-mail of a login, a reset link is on its way. Look in Spam too.'); } catch (e) { toast(errMsg(e), true); } };
}
function viewSetup() {
  ST.view = 'setup';
  root().innerHTML = `<div class="auth"><div class="authcard"><h1>SIAM <i>Invoice Portal</i></h1><p>First start. Create the owner login. The owner is the admin who sees every invoice and creates staff logins.</p>
  <form id="sf"><label class="f"><span>Your name</span><input name="n" required value="Basil"></label><label class="f"><span>E-mail</span><input name="e" type="email" required autocomplete="username"></label><label class="f"><span>Password (at least 8 characters)</span><input name="p" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn pri" type="submit">Create owner account</button></form></div></div>`;
  $('#sf').onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target); const b = $('#sf button'); b.disabled = true; b.textContent = 'Creating…';
    try { const cred = await F.createUserWithEmailAndPassword(ST.auth, String(fd.get('e')).trim(), String(fd.get('p'))); const bt = F.writeBatch(ST.db); bt.set(D('meta', 'owner'), { uid: cred.user.uid, at: nowIso() }); bt.set(D('users', cred.user.uid), { name: String(fd.get('n')).trim(), email: cred.user.email, username: '', role: 'admin', active: true, createdAt: nowIso() }); await bt.commit(); await onAuth(cred.user); }
    catch (er) { toast(errMsg(er), true); b.disabled = false; b.textContent = 'Create owner account'; } };
}

/* ---------- shell + routing ---------- */
const parseRoute = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent).filter((x, i) => x || i === 1);
function route() {
  const R = parseRoute(); const r0 = R[0] || 'home';
  if (r0 === 's') return viewShare(R[1] || '');
  if (ST.shareMode) { ST.shareMode = false; applySettings(); }
  if (r0 === 'v') return viewVerify(R[1] || '');
  if (!ST.prof) { if (ST.authDone && !ST.user) ST.noOwner ? viewSetup() : viewLogin(); return; }
  if ((!ST.ready.s || !ST.ready.i) && !(PH.on() && ['home', 'hisaab', 'pay'].includes(r0))) { ST.view = 'loading'; shell('invoices', '<div class="empty"><b>Loading…</b>Fetching invoices and settings.</div>'); return; }
  if (ST.view === 'edit' && ST.edDirty) saveDraft();
  const adminOnly = ['import', 'staff', 'settings', 'suppliers', 'banks', 'activity'];
  if (adminOnly.includes(r0) && !isAdmin()) { location.hash = '#/invoices'; return; }
  setTimeout(() => presence(), 0);
  ({ home: () => PH.on() ? PH.viewHome() : DL.viewHome(), vehicles: DL.viewVehicles, banks: DL.viewBanks, deals: DL.viewDeals, deal: () => DL.viewDeal(R[1]), enquiries: DL.viewEnquiries, stock: DL.viewStock, suppliers: DL.viewSuppliers, invoices: viewInvoices, inv: () => viewInvoice(R[1]), edit: () => viewEditor(R[1]), new: () => viewEditor(null, R[1]), customers: viewCustomers, cust: () => viewCustomer(R[1]), import: viewImport, staff: viewStaff, settings: viewSettings, activity: viewActivity, hisaab: viewHisaab, pay: () => { history.replaceState(null, '', '#/home'); ST.curHash = '#/home'; if (!PH.on()) return DL.viewHome(); PH.viewHome(); PH.openPay(); } }[r0] || (() => PH.on() ? PH.viewHome() : DL.viewHome()))();
}
function pvPicker() { if (ST.pv || !isAdmin()) return ''; const st = [...ST.users.values()].filter(u => u.role !== 'admin' && u.id !== ST.user.uid).sort((x, y) => String(x.name).localeCompare(y.name)); if (!st.length) return '';
  return `<label class="pvpick"><span>Preview as</span><select id="pvPick"><option value="">Me (admin)</option>${st.map(u => `<option value="${esc(u.id)}">${esc(u.name || u.username || u.email)}${u.active ? '' : ' (off)'}</option>`).join('')}</select></label>`; }
/* menu icons (rail, collapsed rail and phone tabs) */
const NAVICO = { home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>', enquiries: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>', invoices: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4"/><path d="M10 12h6M10 16h6"/>',
  vehicles: '<path d="M3 16v-4l2-5h14l2 5v4z"/><path d="M3 12h18"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>', customers: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>',
  stock: '<path d="M3 8l9-4 9 4-9 4z"/><path d="M3 8v8l9 4 9-4V8"/><path d="M12 12v8"/>', hisaab: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>', banks: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20h18"/>', suppliers: '<path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  import: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/>', staff: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  v: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>', new: '<path d="M12 5v14M5 12h14"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>' };
const ico = (d, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
function railNav(active) {
  const a = isAdmin(); const nav = [['home', a ? 'Today' : 'My work'], ['enquiries', 'Enquiries'], ['invoices', 'Invoices'], ['vehicles', 'Vehicles'], ['customers', 'Customers'], ['stock', a ? 'Supplier stock' : 'Available cars']]; const adm = [['activity', 'Activity'], ['banks', 'Bank accounts'], ['suppliers', 'Suppliers'], ['import', 'Import old invoices'], ['staff', 'Staff & logins'], ['settings', 'Settings']];
  if (hisaabOn()) nav.push(['hisaab', 'Hisaab']);
  const link = ([k, t]) => `<a href="#/${k}" title="${esc(t)}" ${active === k ? 'aria-current="page"' : ''}>${ico(NAVICO[k] || '', 20)}<span class="nl">${t}</span></a>`;
  return `<a class="new" href="#/new" title="New invoice">${ico(NAVICO.new, 20)}<span class="nl">New invoice</span></a>${nav.map(link).join('')}${a ? '<div class="sep"></div>' + adm.map(link).join('') : ''}<div class="sep"></div><a href="#/v/" title="Verify a document">${ico(NAVICO.v, 20)}<span class="nl">Verify a document</span></a>`;
}
const railMini = () => { try { return localStorage.getItem('sc.rail') === 'mini'; } catch (e) { return false; } };
function shell(active, html) {
  const a = isAdmin();
  const mtab = PH.tabBar(active);
  root().innerHTML = `<div class="shell${railMini() ? ' mini' : ''}"><header class="mtop"><button type="button" class="mmenu" id="mMenu" aria-label="Open menu">${ico('<path d="M4 7h16M4 12h16M4 17h16"/>')}</button><div class="brand">SIAM <i>Invoice Portal</i></div><span class="mwho">${esc(ST.prof.name || ST.prof.username || '')}</span></header><div class="mscrim" id="mScrim"></div><aside class="rail" id="rail"><div class="brand"><span class="bfull">SIAM <i>Invoice Portal</i></span><span class="bmini">S</span><button type="button" class="railtog" id="railTog" title="${railMini() ? 'Show the full menu' : 'Make the menu narrow'}" aria-label="Collapse or expand the menu">${ico('<path d="M15 6l-6 6 6 6"/>', 18)}</button></div><nav>${railNav(active)}</nav>
  ${pvPicker()}<div class="me"><span class="meav" title="${esc(ST.prof.name || ST.prof.username || '')}">${esc(String(ST.prof.name || ST.prof.username || '?').trim().slice(0, 1).toUpperCase())}</span><span class="metx"><b>${esc(ST.prof.name || ST.prof.username || '')}</b>${ST.pv ? 'Staff · ' : '<button class="linkbtn" id="myacc">My account</button> · '}<button class="linkbtn" id="signout">${ST.pv ? 'Back to me' : 'Sign out'}</button></span></div></aside><main class="main" id="main">${ST.pv ? `<div class="pvbar"><span><b>Preview: ${esc(ST.prof.name || ST.prof.username || '')}</b> (staff). This is exactly what they see. Nothing you do here is saved.</span><button class="btn sm dark" id="pvBack">Back to me</button></div>` : ''}${html}</main>${mtab}</div>`;
  const drawer = on => { $('#rail').classList.toggle('open', on); $('#mScrim').classList.toggle('on', on); document.body.classList.toggle('noscroll', on); };
  $('#railTog').onclick = () => { const on = !railMini(); try { localStorage.setItem('sc.rail', on ? 'mini' : ''); } catch (e) { } document.querySelector('.shell').classList.toggle('mini', on); $('#railTog').title = on ? 'Show the full menu' : 'Make the menu narrow'; hisaabPlace(); };
  $('#mMenu').onclick = () => drawer(true); $('#mScrim').onclick = () => drawer(false); $('#rail').addEventListener('click', e => { if (e.target.closest('a')) drawer(false); });
  document.body.classList.remove('noscroll');
  const pb = $('#pvBack'); if (pb) pb.onclick = () => pvStop(); const pp = $('#pvPick'); if (pp) pp.onchange = () => { if (pp.value) pvStart(pp.value); };
  const ma = $('#myacc'); if (ma) ma.onclick = () => AC.myAccount();
  $('#signout').onclick = async () => { if (ST.pv) return pvStop(); const w = PH.waiting(); if (w && !await confirmBox(`<b>${w} Hisaab change${w > 1 ? 's are' : ' is'} still waiting to be sent to the Sheet.</b><br>If you sign out now ${w > 1 ? 'they are' : 'it is'} lost. Wait until you have a connection and the home screen says “Up to date”.`, 'Sign out and lose ' + (w > 1 ? 'them' : 'it'), true)) return; if (ST.view === 'edit' && ST.edDirty) await saveDraft(); await PH.stopReminders(); hisaabOff(true); if (ST.db && ST.user) { logAct('signout', 'Signed out'); await F.setDoc(D('presence', ST.user.uid), { lastSeen: nowIso(), online: false }, { merge: true }).catch(() => { }); } F.signOut(ST.auth); location.hash = ''; };
  PH.after(active); setTimeout(() => { hisaabPlace(); LK.paintSlots(); }, 0); clearTimeout(shell.w); shell.w = setTimeout(() => hisaabWarm(), PH.on() ? 0 : 1500); installHint(active);
  if (window.ResizeObserver) { if (!shell.ro) shell.ro = new ResizeObserver(() => hisaabPlace()); shell.ro.disconnect(); shell.ro.observe($('#main')); }
  return $('#main');
}
function cardify(rootEl) { $$('table.tbl', rootEl).forEach(t => { if (t.dataset.lab === String(t.rows.length)) return; const hs = $$('thead th', t).map(th => th.textContent.trim()); $$('tbody tr', t).forEach(tr => { let i = 0; [...tr.cells].forEach(td => { if (!td.hasAttribute('data-label')) td.setAttribute('data-label', hs[i] || ''); i += td.colSpan || 1; }); }); t.dataset.lab = String(t.rows.length); }); }
let cardT; new MutationObserver(() => { clearTimeout(cardT); cardT = setTimeout(() => cardify(document), 30); }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('click', e => { const t = e.target.closest('[data-go]'); if (t && !e.target.closest('a,button,input,select,label')) location.hash = t.dataset.go; });

/* ---------- invoice list ---------- */
const searchOf = i => (i._s ||= [i.no, i.billTo?.name, i.billTo?.company, i.billTo?.country, i.ship?.pod, i.createdByName, ...(i.items || []).map(x => x.kind === 'vehicle' ? [E.vTitle(x), x.year, x.vin, x.engineNo].join(' ') : x.desc)].join(' ').toUpperCase());
function viewInvoices() {
  ST.view = 'invoices'; const a = isAdmin(); const f = ST.f; const S = ST.settings;
  const staffOpts = [...ST.users.values()].sort((x, y) => String(x.name).localeCompare(y.name)).map(u => `<option value="${esc(u.id)}" ${f.by === u.id ? 'selected' : ''}>${esc(u.name || u.username || u.email)}</option>`).join('');
  shell('invoices', `<div class="ph"><div><h1>Invoices</h1><div class="sub">${a ? 'Every invoice issued by you and your staff, plus imported old invoices.' : 'The invoices you have made.'}</div></div><span class="sp"></span><a class="btn pri" href="#/new">+ New invoice</a></div>${bookTabs(b => [...ST.invoices.values()].filter(i => inBook(i, b)).length)}
  <div class="panel"><div class="filters"><input type="search" id="fq" placeholder="Search number, customer, VIN, model…" value="${esc(f.q)}">
  <select id="fco"><option value="">All companies</option>${E.coKeys(S).filter(k => !S.co[k].archiveOnly || [...ST.invoices.values()].some(i => i.co === k)).map(k => `<option value="${k}" ${f.co === k ? 'selected' : ''}>${esc(coShort(k))}</option>`).join('')}</select>
  <select id="fst"><option value="">Any status</option>${['draft', 'issued', 'imported', 'void', 'superseded'].map(s => `<option value="${s}" ${f.status === s ? 'selected' : ''}>${statusLabel(s)}</option>`).join('')}</select>
  <select id="fstage"><option value="">Any stage</option>${DL.COLS.map(([k, t]) => `<option value="${k}" ${f.stage === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
  ${a ? `<select id="fby"><option value="">Everyone</option>${staffOpts}</select>` : ''}
  <input type="date" id="ffrom" value="${esc(f.from)}" aria-label="From date"><input type="date" id="fto" value="${esc(f.to)}" aria-label="To date"></div><div id="listBody"></div></div>`);
  const bind = (id, k) => { const el = $('#' + id); if (el) el.addEventListener('input', () => { f[k] = el.value; ST.limit = 300; drawList(); }); };
  bind('fq', 'q'); bind('fco', 'co'); bind('fst', 'status'); bind('fstage', 'stage'); bind('fby', 'by'); bind('ffrom', 'from'); bind('fto', 'to');
  drawList();
}
function filtered() { const f = ST.f, q = f.q.trim().toUpperCase(); return [...ST.invoices.values()].filter(i => inBook(i) && (!f.co || i.co === f.co) && (!f.status || i.status === f.status) && (!f.stage || (i.status === 'issued' && DL.stageOf(i) === f.stage)) && (!f.by || i.createdBy === f.by) && (!f.from || (i.date || '') >= f.from) && (!f.to || (i.date || '') <= f.to) && (!q || searchOf(i).includes(q))).sort((x, y) => (y.date || '').localeCompare(x.date || '') || String(y.issuedAt || y.updatedAt || '').localeCompare(String(x.issuedAt || x.updatedAt || ''))); }
function drawList() {
  const host = $('#listBody'); if (!host) return; const a = isAdmin(); const rows = filtered();
  const sums = {}; if (a) rows.forEach(i => { if (i.status === 'issued' || i.status === 'imported') { sums[i.currency] = (sums[i.currency] || 0) + (i.total ?? E.totals(i).total); } });
  const counts = rows.reduce((o, i) => (o[i.status] = (o[i.status] || 0) + 1, o), {});
  const vehCount = rows.reduce((s, i) => s + (i.status === 'void' || i.status === 'superseded' ? 0 : (i.items || []).filter(x => x.kind === 'vehicle').reduce((t, v) => t + (num(v.qty) || 1), 0)), 0);
  const stats = `<div class="stats"><span><b>${rows.length}</b> invoices</span>${Object.entries(counts).map(([k, v]) => `<span>${statusLabel(k)} <b>${v}</b></span>`).join('')}<span>Vehicles <b>${vehCount}</b></span>${a ? Object.entries(sums).map(([c, v]) => `<span>${esc(c)} <b>${fmt(v, c)}</b></span>`).join('') : ''}</div>`;
  if (!rows.length) { host.innerHTML = stats + `<div class="empty"><b>${ST.invoices.size ? 'Nothing matches these filters' : 'No invoices yet'}</b>${ST.invoices.size ? 'Clear the search or filters.' : 'Press New invoice to make the first one.' + (a ? ' Or import your old invoices.' : '')}</div>`; return; }
  const shown = rows.slice(0, ST.limit);
  if (PH.on()) { host.innerHTML = stats + PH.invoiceRows(shown) + (rows.length > shown.length ? `<div class="more"><button class="btn" id="moreBtn">Show ${Math.min(300, rows.length - shown.length)} more</button></div>` : ''); const mb = $('#moreBtn'); if (mb) mb.onclick = () => { ST.limit += 300; drawList(); }; return; }
  host.innerHTML = stats + `<div class="scroll"><table class="tbl"><thead><tr><th>Date</th><th>Number</th><th>Customer</th><th class="hm">Vehicles</th><th class="hm">Company</th><th class="n">Total</th><th>Status</th>${a ? '<th class="hm">Made by</th>' : ''}</tr></thead><tbody>${shown.map(i => { const vs = (i.items || []).filter(x => x.kind === 'vehicle'); const T = i.total ?? E.totals(i).total; const vin = E.vinsOf(i);
    return `<tr class="click" data-go="#/inv/${esc(i.id)}"><td>${esc(ddmmyyyy(i.date))}</td><td><a class="mono" href="#/inv/${esc(i.id)}">${esc(i.no || 'Draft')}</a></td><td><b>${esc(i.billTo?.name || '—')}</b><br><small>${esc([i.billTo?.country || i.ship?.dest, i.ship?.pod].filter(Boolean).join(' · '))}</small></td><td class="hm">${vs.length ? esc(E.vTitle(vs[0]) + (vs[0].year ? ' ' + vs[0].year : '')) + (vs.length > 1 ? ` <small>+${vs.length - 1} more</small>` : '') + (vin.length ? `<br><small class="mono">${esc(vin[0])}${vin.length > 1 ? ' …' : ''}</small>` : '') : '<small>—</small>'}</td><td class="hm"><span class="chip co">${esc(coShort(i.co))}</span> <small>${esc(i.type)}</small>${ST.book === 'all' ? `<br><small>${booksOf(i).map(bookName).map(esc).join(' + ')}</small>` : ''}${i.status === 'imported' && i.issuerName && normCo(i.issuerName) !== normCo((ST.settings.co[i.co] || {}).legal) ? '<br><small>old name</small>' : ''}</td><td class="n">${esc(i.currency)} ${fmt(T, i.currency)}</td><td>${chip(i.status)}${i.status === 'issued' ? (() => { const st = DL.stageOf(i); const m = DL.money(i); return `<br><a class="stg" href="#/deal/${esc(i.id)}">${esc(DL.stageName(st))}</a>${m.bal > 0.005 ? `<br><small class="due">${fmt(m.bal, i.currency)} due</small>` : ''}`; })() : ''}</td>${a ? `<td class="hm"><small>${esc(i.createdByName || userName(i.createdBy))}</small></td>` : ''}</tr>`; }).join('')}</tbody></table></div>${rows.length > shown.length ? `<div class="more"><button class="btn" id="moreBtn">Show ${Math.min(300, rows.length - shown.length)} more</button></div>` : ''}`;
  const mb = $('#moreBtn'); if (mb) mb.onclick = () => { ST.limit += 300; drawList(); };
}

/* ---------- invoice detail ---------- */
let roPages = null;
function mountPages(host, inv) { const draw = () => { const s = Math.min(1, (host.clientWidth - 8) / E.PW); return E.renderInto(host, inv, s > 0 ? s : 0.5); }; draw(); if (roPages) roPages.disconnect(); let w = host.clientWidth; roPages = new ResizeObserver(() => { if (Math.abs(host.clientWidth - w) < 2) return; w = host.clientWidth; const s = Math.min(1, (host.clientWidth - 8) / E.PW); $$('.pw', host).forEach(p => E.applyScale(p, s)); }); roPages.observe(host); }
function viewInvoice(id) {
  ST.view = 'inv'; const inv0 = ST.invoices.get(id);
  if (!inv0) { shell('invoices', `<div class="empty"><b>Invoice not found</b>It may have been deleted, or it belongs to another staff member. <a href="#/invoices">Back to invoices</a></div>`); return; }
  const inv = E.fixInv(clone(inv0), ST.settings); const a = isAdmin(), mine = inv.createdBy === ST.user.uid; const T = E.totals(inv); const vs = inv.items.filter(x => x.kind === 'vehicle'); const co = ST.settings.co[inv.co];
  const cust = ST.customers.get(inv.customerKey || E.custKey(inv.billTo.name));
  const canEdit = inv.status === 'draft' && (a || mine);
  const vcode = inv.code ? String(inv.code).replace(/-/g, '') : '';
  const main = shell('invoices', `<div class="ph"><div><a href="#/invoices" class="linkbtn">← All invoices</a><h1>${esc(E.DOCS[inv.type]?.t || 'Invoice')}</h1></div></div>
  <div class="detail"><div class="dcard">${chip(inv.status)} <span class="chip co">${esc(coShort(inv.co))}</span><h2>${esc(inv.no || 'Draft — not issued')}</h2><div class="sub">${esc(inv.status === 'imported' && inv.issuerName ? inv.issuerName : co?.legal || '')}</div>${inv.status === 'issued' ? `<div class="sub">Deal stage: <b>${esc(DL.stageName(DL.stageOf(inv)))}</b></div>` : ''}
  <div class="kv"><b>Date</b><span>${esc(ddmmyyyy(inv.date))}</span><b>Customer</b><span>${cust ? `<a href="#/cust/${esc(cust.id)}">${esc(inv.billTo.name)}</a>` : esc(inv.billTo.name || '—')}</span><b>Book</b><span>${booksOf(inv).map(bookName).map(esc).join(' + ')}</span><b>Destination</b><span>${esc([inv.ship.pod, inv.ship.dest].filter(Boolean).join(', ') || '—')}</span><b>Terms</b><span>${esc(inv.incoterm)} · ${esc(inv.currency)}</span>
  <b>Made by</b><span>${esc(inv.createdByName || userName(inv.createdBy) || '—')}</span>${inv.issuedAt && inv.status !== 'imported' ? `<b>Issued</b><span>${esc(ddmmyyyy(inv.issuedAt))} ${esc(String(inv.issuedAt).slice(11, 16))}${inv.issuedByName && inv.issuedByName !== inv.createdByName ? ' by ' + esc(inv.issuedByName) : ''}</span>` : ''}${inv.code ? `<b>Security code</b><span class="mono">${esc(inv.code)}</span>` : ''}${inv.importFile ? `<b>Imported from</b><span>${esc(inv.importFile)}${inv.importSheet && inv.importSheet !== 'PDF' ? ' · ' + esc(inv.importSheet) : ''}</span>` : ''}${inv.voidedAt ? `<b>Voided</b><span>${esc(ddmmyyyy(inv.voidedAt))}${inv.voidReason ? ' — ' + esc(inv.voidReason) : ''}</span>` : ''}</div>
  <h3>Total</h3><div class="big">${esc(inv.currency)} ${fmt(T.total, inv.currency)}</div>${T.adv ? `<div class="sub">Advance ${fmt(T.adv, inv.currency)} · balance ${fmt(T.bal, inv.currency)}</div>` : ''}
  ${LK.invoiceBlock(inv)}<h3>Vehicles (${vs.length})</h3><ul class="vlist">${vs.map(v => `<li><b>${esc(E.vTitle(v))} ${esc(v.year || '')}</b>${esc([v.color, v.trans, v.fuel].filter(Boolean).join(' · '))}${E.unitsOf(v).length ? `<div class="vin">${E.unitsOf(v).map(u => esc(u.vin) + (u.eng ? ' · ' + esc(u.eng) : '')).join('<br>')}</div>` : ''}<div>${esc(inv.currency)} ${fmt(num(v.qty) * num(v.price), inv.currency)}</div></li>`).join('') || '<li>No vehicles on this invoice</li>'}</ul>
  <div class="acts">${inv.status === 'issued' ? `<a class="btn dark" href="#/deal/${esc(inv.id)}">Deal & payments</a>` : ''}${inv.status === 'issued' ? '<button class="btn pri" id="aShare">Send / share</button>' : ''}<button class="btn ${inv.status === 'issued' ? '' : 'pri'}" id="aPrint">Print / Save PDF</button>${canEdit ? `<a class="btn dark" href="#/edit/${esc(inv.id)}">Edit draft</a>` : ''}<button class="btn" id="aDup">Duplicate</button>${vcode ? `<a class="btn" href="#/v/${esc(vcode)}">Public check page</a>` : ''}
  ${a && inv.status === 'issued' ? '<button class="btn" id="aUnlock">Unlock to change</button><button class="btn danger" id="aVoid">Void</button>' : ''}${(inv.status === 'draft' && (a || mine)) || (a && inv.status === 'imported') ? '<button class="btn danger" id="aDel">Delete</button>' : ''}</div></div>
  <div class="pagesbox"><div class="pages" id="pagesHost"></div></div></div>`);
  PH.invoice(inv); mountPages($('#pagesHost', main), inv);
  $('#aPrint').onclick = e => printInv(inv, e.currentTarget); const ash = $('#aShare'); if (ash) ash.onclick = () => shareModal(inv);
  $('#aDup').onclick = () => { ST.pendingNew = dupOf(inv); location.hash = '#/new'; };
  const un = $('#aUnlock'); if (un) un.onclick = async () => { if (!await confirmBox(`Unlock ${esc(inv.no)} for changes? Its current security code will stop verifying and it will print as a draft until it is issued again. The number stays the same.`, 'Unlock')) return; try { const b = F.writeBatch(ST.db); b.update(D('invoices', inv.id), { status: 'draft', prevCodes: [...(inv.prevCodes || []), inv.code], code: null, seal: null, updatedAt: nowIso() }); b.update(D('verify', vcode), { status: 'superseded', supersededAt: nowIso() }); await b.commit(); logAct('unlock', `Unlocked ${inv.no} for changes`, inv.id); toast('Unlocked. Make the changes, then issue it again.'); location.hash = '#/edit/' + inv.id; } catch (e) { toast(errMsg(e), true); } };
  const vo = $('#aVoid'); if (vo) vo.onclick = async () => { if (!await confirmBox(`Void ${esc(inv.no)}? Anyone who checks its QR code will see that it is void. This cannot be undone.`, 'Void invoice', true)) return; try { const b = F.writeBatch(ST.db); b.update(D('invoices', inv.id), { status: 'void', voidedAt: nowIso(), voidedBy: ST.user.uid, updatedAt: nowIso() }); b.update(D('verify', vcode), { status: 'void', voidedAt: nowIso() }); await b.commit(); toast(inv.no + ' is void'); logAct('void', `Voided ${inv.no} · ${inv.billTo?.name || ''}`, inv.id); } catch (e) { toast(errMsg(e), true); } };
  const de = $('#aDel'); if (de) de.onclick = async () => { if (!await confirmBox(`Delete ${inv.status === 'imported' ? 'imported invoice ' + esc(inv.no) : 'this draft'}? This cannot be undone.`, 'Delete', true)) return; try { await F.deleteDoc(D('invoices', inv.id)); toast('Deleted'); logAct('delete', `Deleted ${inv.status === 'imported' ? 'imported invoice ' + inv.no : 'a draft' + (inv.billTo?.name ? ' for ' + inv.billTo.name : '')}`); location.hash = '#/invoices'; } catch (e) { toast(errMsg(e), true); } };
}
function dupOf(inv) { const n = E.fixInv(clone(inv), ST.settings); ['deal', 'share', 'enqId', 'customerKey', 'customNo', 'books', 'no', 'code', 'seal', 'fp', 'issuedAt', 'issuedBy', 'issuedByName', 'createdBy', 'createdByName', 'createdAt', 'updatedAt', 'importFile', 'importSheet', 'source', 'prevCodes', 'voidedAt', 'voidedBy', 'total', 'vinList', 'importTotal', '_s'].forEach(k => delete n[k]); n.id = uid(); n.status = 'draft'; n.date = today(); n.preparedBy = myName() || n.preparedBy; n.book = booksOf(inv)[0]; n.bookSet = true; n.items.forEach(i => { const old = i.id; i.id = uid(); n.items.forEach(a => { if (a.parent === old) a._np = i.id; }); }); n.items.forEach(a => { if (a._np) { a.parent = a._np; delete a._np; } }); if (n.remarks && /^Old reference:/.test(n.remarks)) n.remarks = ''; return n; }
/* In the iPhone home-screen app there is no browser print button, so Print hands over the PDF: the share sheet that opens has Print, WhatsApp, Mail and Save to Files. */
async function printInv(inv, btn) { if (isIOS() && isStandalone()) return sharePdf(inv, btn || document.activeElement); const pr = $('#printroot'); await E.renderInto(pr, inv, 1); document.body.classList.add('printing'); const t = document.title; document.title = `${inv.no || 'DRAFT'} ${inv.billTo.name || ''}`.trim().replace(/[\\/:*?"<>|]+/g, '-'); const done = () => { document.body.classList.remove('printing'); pr.innerHTML = ''; document.title = t; window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); setTimeout(() => window.print(), 80); }

/* ---------- editor ---------- */
const LISTSRC = { make: 'make', fuel: 'fuel', body: 'body', trans: 'trans', color: 'color', charge: 'charge', by: 'by', pay: 'pay' };
let PORTS = null, portsP = null;
function loadPorts() { if (PORTS) return Promise.resolve(PORTS); if (!portsP) portsP = fetch('data/ports.json').then(r => r.json()).then(d => { PORTS = d; const k = Object.keys(d.ports); d.lc = new Map(k.map(c => [E.normName ? c.toLowerCase() : c.toLowerCase(), c])); return d; }).catch(() => (portsP = null, null)); return portsP; }
const CALIAS = { uae: 'United Arab Emirates', 'u.a.e.': 'United Arab Emirates', 'u.a.e': 'United Arab Emirates', dubai: 'United Arab Emirates', usa: 'United States', 'u.s.a.': 'United States', us: 'United States', uk: 'United Kingdom', 'great britain': 'United Kingdom', england: 'United Kingdom', ksa: 'Saudi Arabia', drc: 'DR Congo', 'congo (drc)': 'DR Congo', 'democratic republic of congo': 'DR Congo', 'ivory coast': "Ivory Coast (Côte d'Ivoire)", "cote d'ivoire": "Ivory Coast (Côte d'Ivoire)", 'viet nam': 'Vietnam', korea: 'South Korea', 'cape verde': 'Cabo Verde', swaziland: 'Eswatini', burma: 'Myanmar', turkiye: 'Turkey', 'the gambia': 'Gambia', 'east timor': 'Timor-Leste' };
function countryOf(txt) { if (!PORTS || !txt) return ''; const t = String(txt).trim().toLowerCase().replace(/\s+/g, ' '); return PORTS.lc.get(t) || (CALIAS[t] && (PORTS.ports[CALIAS[t]] || PORTS.transit[CALIAS[t]] ? CALIAS[t] : CALIAS[t])) || ([...PORTS.lc.entries()].find(([k]) => k.startsWith(t) && t.length > 3) || [])[1] || (PORTS.transit[Object.keys(PORTS.transit).find(k => k.toLowerCase() === t)] ? Object.keys(PORTS.transit).find(k => k.toLowerCase() === t) : ''); }
const SZN = ['Main ports', 'Other ports', 'Small ports'];
function initCombos() {
  if (!window.Combo || initCombos.done) return; initCombos.done = 1; loadPorts();
  for (const [k, l] of Object.entries(LISTSRC)) Combo.source(k, () => (E.LISTS[l] || []).map(v => ({ v })));
  Combo.source('cust', () => [...ST.customers.values()].filter(c => c.name).sort((a, b) => String(a.name).localeCompare(b.name)).map(c => ({ v: c.name, sub: [c.country, c.lastNo].filter(Boolean).join(' · ') })));
  Combo.source('country', () => { if (!PORTS) { loadPorts().then(() => { const a = document.activeElement; if (a && a.dataset.combo === 'country') { Combo.close(); a.blur(); a.focus(); } }); return []; } const common = ['United Arab Emirates', 'Thailand', 'Philippines', 'Vietnam', 'Japan', 'Guyana', 'Ghana', 'Nigeria', 'Kenya', 'Tanzania', 'Uganda', 'Saudi Arabia', 'Lebanon']; const all = [...new Set([...Object.keys(PORTS.ports), ...Object.keys(PORTS.transit)])].sort(); return [...common.filter(c => all.includes(c)).map(v => ({ v, group: 'Common' })), ...all.map(v => ({ v, group: 'All countries' }))]; });
  Combo.source('port', inp => { if (!PORTS) { loadPorts().then(() => { if (document.activeElement === inp) { Combo.close(); inp.blur(); inp.focus(); } }); return []; } const src = inp.dataset.countryFrom && document.querySelector(inp.dataset.countryFrom); const c = countryOf(src ? src.value : ''); const out = [];
    if (c && PORTS.ports[c]) PORTS.ports[c].forEach(p => out.push({ v: p[0], group: SZN[p[2]] || SZN[2] }));
    if (c && PORTS.transit[c]) PORTS.transit[c].forEach(([n, cc]) => out.push({ v: n + ', ' + cc, sub: 'usual sea port for ' + c, group: c + ' has no sea port — usual ports' }));
    if (!c) { Object.entries(PORTS.ports).forEach(([cc, ps]) => ps.filter(p => p[2] === 0).forEach(p => out.push({ v: p[0], sub: cc, group: src && src.value ? 'Country not recognised — main ports worldwide' : 'Pick the country first — main ports worldwide' }))); }
    return out; });
}
const dl = () => Object.entries(E.LISTS).map(([k, v]) => `<datalist id="dl-${k}">${v.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`).join('') + `<datalist id="dl-cust"></datalist>`;
function refreshCustList() { const d = $('#dl-cust'); if (d) d.innerHTML = [...ST.customers.values()].sort((a, b) => String(a.name).localeCompare(b.name)).map(c => `<option value="${esc(c.name)}">${esc([c.country, c.lastNo].filter(Boolean).join(' · '))}</option>`).join(''); }
const fld = (label, path, o = {}) => { const v = getP(ST.ed, path) ?? ''; const at = `data-b="${path}" id="f-${path.replace(/\./g, '-')}"`; let ctl;
  if (o.ta) ctl = `<textarea ${at} rows="${o.rows || 2}" placeholder="${esc(o.ph || '')}">${esc(v)}</textarea>`;
  else if (o.sel) ctl = `<select ${at}>${o.sel.map(x => { const [val, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
  else ctl = `<input ${at} type="${o.type || 'text'}" value="${esc(v)}" ${o.list ? `list="dl-${o.list}"` : ''} ${o.combo ? `data-combo="${o.combo}" aria-autocomplete="list"` : ''} ${o.from ? `data-country-from="${o.from}"` : ''} ${o.type === 'number' ? 'step="any" inputmode="decimal"' : ''} placeholder="${esc(o.ph || '')}" autocomplete="off">`;
  return `<label class="f ${o.cls || ''}"><span>${label}</span>${ctl}</label>`; };
const ifld = (it, label, f, o = {}) => { const v = it[f] ?? ''; const at = `data-i="${it.id}" data-f="${f}"`; let ctl;
  if (o.ta) ctl = `<textarea ${at} rows="${o.rows || 2}" placeholder="${esc(o.ph || '')}">${esc(v)}</textarea>`;
  else if (o.sel) ctl = `<select ${at}>${o.sel.map(x => { const [val, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
  else ctl = `<input ${at} type="${o.type || 'text'}" value="${esc(v)}" ${o.combo ? `data-combo="${o.combo}"` : o.list ? `list="dl-${o.list}"` : ''} ${o.type === 'number' ? 'step="any" inputmode="decimal"' : ''} placeholder="${esc(o.ph || '')}" autocomplete="off">`;
  return `<label class="f ${o.cls || ''}"><span>${label}</span>${ctl}</label>`; };
const ck = (label, path) => `<label class="chk"><input type="checkbox" data-b="${path}" ${getP(ST.ed, path) ? 'checked' : ''}><span>${label}</span></label>`;
const unitCount = it => { const n = E.unitsOf(it).length, q = num(it.qty); return `<b class="ucount ${n === q ? 'okc' : n ? 'due' : ''}" data-ucount="${it.id}">${n} of ${q} VINs</b>`; };
function unitsField(it) { const q = num(it.qty); return `<label class="f full"><span>Units: one line each, <i>VIN · engine no. · colour</i> (paste the columns from Excel) ${unitCount(it)}</span><textarea data-units="${it.id}" rows="${Math.min(14, Math.max(3, q))}" class="mono" spellcheck="false" placeholder="MR0KA3CC901177301	1GD1234567	Super White">${esc(E.unitsText(it))}</textarea></label>`; }
function vOpt(it) { const sh = k => ST.edShow.has('v:' + it.id + ':' + k); const chips = []; let h = '';
  const o = (k, label, has, html) => { if (has || sh(k)) h += html; else chips.push(`<button type="button" class="addf" data-addf="v:${it.id}:${k}">+ ${label}</button>`); };
  o('mileage', 'Mileage', !!String(it.mileage || '').trim() || (it.cond && it.cond !== 'Brand new'), ifld(it, 'Mileage (KMS)', 'mileage'));
  o('battery', 'Battery', !!String(it.battery || '').trim() || /electric|hybrid/i.test(it.fuel || ''), ifld(it, 'Battery (EV / hybrid)', 'battery', { cls: 'w2', ph: '49.92 kWh BYD Blade' }));
  o('hs', 'HS code', !!String(it.hs || '').trim(), ifld(it, 'HS code', 'hs', { ph: '8704.21' }));
  o('extra', 'Extra specs', !!String(it.extra || '').trim(), ifld(it, 'Extra specs (one per line, e.g. Seats: 5)', 'extra', { cls: 'full', ta: 1, rows: 2 }));
  return h + (chips.length ? `<div class="full addfs">${chips.join('')}</div>` : ''); }
function itemCard(o) {
  const it = o.it, cur = ST.ed.currency; const acts = `<div class="ia"><button class="ib" title="Move up" aria-label="Move up" data-act="up" data-id="${it.id}">↑</button><button class="ib" title="Move down" aria-label="Move down" data-act="down" data-id="${it.id}">↓</button><button class="ib" title="Duplicate line" aria-label="Duplicate line" data-act="copy" data-id="${it.id}">⧉</button><button class="ib" title="Remove line" aria-label="Remove line" data-act="del" data-id="${it.id}">✕</button></div>`;
  const amt = `<span class="amt" data-amt="${it.id}">${it.kind === 'disc' ? '− ' : ''}${fmt(Math.abs(E.lineAmt(it)), cur)}</span>`;
  if (it.kind === 'vehicle') return `<div class="item veh"><div class="ih"><b>${o.no} · Vehicle</b>${amt}${acts}</div><div class="ig">
    ${ifld(it, 'Make', 'make', { combo: 'make' })}${ifld(it, 'Model', 'model', { ph: 'HILUX REVO' })}${ifld(it, 'Variant / grade', 'variant', { ph: 'Rocco 2.8' })}
    ${ifld(it, 'Model year', 'year')}${ifld(it, 'Condition', 'cond', { sel: ['Brand new', 'Used', 'Reconditioned', 'Demo / ex-display'] })}${ifld(it, 'Fuel', 'fuel', { combo: 'fuel' })}
    ${ifld(it, 'Body type', 'body', { combo: 'body' })}${ifld(it, 'Engine (cc)', 'engine', { ph: '2800' })}${ifld(it, 'Transmission', 'trans', { sel: [['', '— choose —'], 'Automatic (A/T)', 'Manual (M/T)', ...(it.trans && !['Automatic (A/T)', 'Manual (M/T)'].includes(it.trans) ? [it.trans] : [])] })}
    ${ifld(it, 'Drive', 'drive', { sel: ['', '4x2', '4x4', 'AWD', '2WD', 'FWD', 'RWD'] })}${ifld(it, 'Steering', 'steer', { sel: ['RHD', 'LHD'] })}${ifld(it, 'Colour', 'color', { combo: 'color' })}
    ${ifld(it, 'Quantity', 'qty', { type: 'number' })}${ifld(it, `Unit price (${cur})`, 'price', { type: 'number', cls: 'w2' })}
    ${num(it.qty) > 1 ? unitsField(it) : ifld(it, 'Chassis / VIN', 'vin', { cls: 'w2' }) + ifld(it, 'Engine no.', 'engineNo')}
    ${vOpt(it)}</div>
    <button class="btn sm subadd" data-act="addAcc" data-parent="${it.id}">+ Accessory for this vehicle</button></div>`;
  if (it.kind === 'acc') { const vs = ST.ed.items.filter(i => i.kind === 'vehicle'); return `<div class="item ${it.parent && vs.some(v => v.id === it.parent) ? 'acc' : ''}"><div class="ih"><b>${o.no} · Accessory</b>${amt}${acts}</div><div class="ig g2">
    ${ifld(it, 'Description', 'desc', { cls: 'w2', ph: 'Canopy, roof rack, bed liner…' })}${ifld(it, 'Part no. (optional)', 'pn')}${ifld(it, 'Belongs to', 'parent', { sel: [['', '— Not linked —'], ...vs.map(v => [v.id, 'Vehicle: ' + E.vTitle(v)])] })}
    ${ifld(it, 'Quantity', 'qty', { type: 'number' })}${ifld(it, `Unit price (${cur})`, 'price', { type: 'number' })}</div></div>`; }
  if (it.kind === 'disc') return `<div class="item chg"><div class="ih"><b>${o.no} · Discount</b>${amt}${acts}</div><div class="ig g2">${ifld(it, 'Description', 'desc')}${ifld(it, `Amount (${cur})`, 'price', { type: 'number' })}</div></div>`;
  return `<div class="item chg"><div class="ih"><b>${o.no} · Charge</b>${amt}${acts}</div><div class="ig">${ifld(it, 'Description', 'desc', { cls: 'full', combo: 'charge' })}${ifld(it, 'Qty', 'qty', { type: 'number' })}${ifld(it, `Amount (${cur})`, 'price', { type: 'number', cls: 'w2' })}</div></div>`;
}
function viewEditor(id, custKeyArg) {
  if (id) { const src = ST.invoices.get(id); if (!src) { shell('invoices', '<div class="empty"><b>Invoice not found</b><a href="#/invoices">Back to invoices</a></div>'); return; } if (src.status !== 'draft' || (!isAdmin() && src.createdBy !== ST.user.uid)) { location.hash = '#/inv/' + id; return; } if (!ST.ed || ST.ed.id !== id) { ST.ed = E.fixInv(clone(src), ST.settings); ST.edDirty = false; } }
  else { if (ST.pendingNew) { ST.ed = ST.pendingNew; ST.pendingNew = null; ST.edDirty = true; } else if (!ST.ed || ST.ed.createdAt || ST.view !== 'edit' || custKeyArg) { ST.ed = E.blankInv(ST.settings, localStorage.getItem('sc.co') || E.coKeys(ST.settings)[0], 'PI'); ST.ed.preparedBy = myName() || ST.ed.preparedBy; if (ST.book !== 'all') { ST.ed.book = ST.book; ST.ed.bookSet = true; } ST.edDirty = false; if (custKeyArg && ST.customers.get(custKeyArg)) fillFromCustomer(ST.customers.get(custKeyArg), false, true); } }
  if (ST.ed && ST.settings.co[ST.ed.co] && ST.settings.co[ST.ed.co].archiveOnly) ST.ed.co = E.liveCoKeys(ST.settings)[0];
  if (ST.view !== 'edit') { ST.edFrom = ST.prevHash || ''; ST.edShow = new Set(); }
  ST.view = 'edit';
  const main = shell(id ? 'invoices' : 'new', `<div class="edwrap"><div class="edcol"><div class="edbar"><button class="btn sm ghost" id="eBack" title="Go back (your draft is kept)">← Back</button><span class="saved" id="savedLbl">${ST.ed.createdAt ? 'Draft saved' : 'Not saved yet'}</span><button class="btn sm mshow" id="ePrev">Preview</button><div class="edacts"><button class="btn sm" id="ePrint">Print<span class="dl"> draft</span></button>${ST.ed.createdAt ? '<button class="btn sm danger" id="eDel" aria-label="Delete draft"><span class="dl">Delete draft</span><span class="ml">Delete</span></button>' : ''}<button class="btn sm dark" id="eDone">Save<span class="dl"> & close</span></button><button class="btn pri" id="eIssue">Issue<span class="dl"> invoice</span></button></div></div><div id="editor"></div></div><div class="prevcol" id="prevCol"><div class="prevhd mshow"><b>Preview</b><button class="btn sm dark" id="ePrevX">Close preview</button></div><p class="prevtip">Click any text on the invoice to make it bold, underlined, bigger or coloured, or to change the words. Prices, totals and numbers stay locked.</p><div class="pages" id="prevHost"></div></div></div>`);
  if (E.syncInco(ST.ed) && ST.ed.createdAt) { ST.edDirty = true; clearTimeout(svT); svT = setTimeout(() => saveDraft(), 1200); }
  renderEditor(); preview(); attachInline($('#prevHost'));
  $('#ePrint').onclick = e => printInv(ST.ed, e.currentTarget);
  const pv = on => { $('#prevCol').classList.toggle('show', on); document.body.classList.toggle('noscroll', on); if (on) { pvForce = 1; preview(); } };
  $('#ePrev').onclick = () => pv(true); $('#ePrevX').onclick = () => pv(false);
  $('#eBack').onclick = async () => { const meaningful = ST.ed && (ST.ed.createdAt || String(ST.ed.billTo.name || '').trim() || E.ordered(ST.ed).some(o => (o.it || o).model || (o.it || o).price)); if (ST.edDirty && meaningful) await saveDraft(true); else if (!ST.ed.createdAt) ST.edDirty = false; const to = ST.edFrom && !/^#\/(edit|new)/.test(ST.edFrom) ? ST.edFrom : (ST.ed && ST.ed.createdAt ? '#/inv/' + ST.ed.id : '#/invoices'); location.hash = to; };
  $('#eDone').onclick = async () => { if (await saveDraft(true)) location.hash = ST.ed.createdAt ? '#/inv/' + ST.ed.id : '#/invoices'; else if (!ST.ed.createdAt) location.hash = '#/invoices'; };
  const d = $('#eDel'); if (d) d.onclick = async () => { if (!await confirmBox('Delete this draft? This cannot be undone.', 'Delete draft', true)) return; try { const dn = (ST.ed.billTo.name || '').trim(); await F.deleteDoc(D('invoices', ST.ed.id)); logAct('delete', 'Deleted a draft' + (dn ? ' for ' + dn : '')); ST.ed = null; ST.edDirty = false; location.hash = '#/invoices'; } catch (e) { toast(errMsg(e), true); } };
  $('#eIssue').onclick = issueInvoice;
  const ed = $('#editor', main);
  ed.addEventListener('input', onEdInput); ed.addEventListener('change', onEdChange); ed.addEventListener('click', onEdClick);
}
const SECS = [['doc', 'Document'], ['bill', 'Buyer & consignee'], ['ship', 'Shipment'], ['items', 'Vehicles, accessories & charges'], ['pay', 'Payment'], ['notes', 'Terms & notes']];
function nextBtn(k, sk) { sk = sk || k; const i = SECS.findIndex(x => x[0] === k); const nx = SECS[i + 1]; return `<div class="secnext">${nx ? `<button type="button" class="btn sm dark" data-next="${nx[0]}">Next: ${esc(nx[1])} ↓</button>` : '<button type="button" class="btn sm dark" data-next="done">Done: check the preview and issue</button>'}</div>`; }
function optRow() { const chips = []; let h = ''; return { add(key, label, has, html) { if (has || ST.edShow.has(key)) h += html; else chips.push(`<button type="button" class="addf" data-addf="${key}">+ ${label}</button>`); }, html() { return h + (chips.length ? `<div class="w2 addfs">${chips.join('')}</div>` : ''); } }; }
function docSec(inv, co, doc, a) {
  const bankOpts = [['', '— No bank details —'], ...co.banks.map(b => [b.id, b.label || b.bank])]; const r = optRow();
  r.add('bank2', 'Second bank account', !!inv.bankId2, fld('Second bank account', 'bankId2', { sel: [['', '— None —'], ...co.banks.map(b => [b.id, b.label || b.bank])] }));
  r.add('fx', 'Exchange rate', num(inv.fxRate) > 0, fld('Exchange rate', 'fxRate', { type: 'number', ph: 'e.g. 34.40' }) + fld('Show equivalent in', 'fxCur', { sel: Object.keys(E.CUR) }));
  r.add('ref', 'Your reference / PO', !!String(inv.ref || '').trim(), fld('Your reference / PO', 'ref'));
  r.add('branch', 'Sales / branch', !!String(inv.branch || '').trim(), fld('Sales / branch', 'branch'));
  r.add('mark', 'Mark as COPY', inv.mark === 'COPY', fld('Copy mark', 'mark', { sel: ['ORIGINAL', 'COPY'] }));
  return `<div class="grid">${fld('Document type', 'type', { sel: Object.entries(E.DOCS).map(([k, v]) => [k, v.t]) })}${fld('Date', 'date', { type: 'date' })}
    ${fld('Currency', 'currency', { sel: Object.keys(E.CUR) })}${fld('Incoterm', 'incoterm', { sel: E.incoOpts(inv) })}
    ${fld('Bank account', 'bankId', { sel: bankOpts, cls: isAdmin() ? '' : 'w2' })}${isAdmin() ? fld('Book', 'book', { sel: BOOKS().map(b => [b.id, b.name]) }) : ''}
    ${doc.valid ? fld('Valid for (days)', 'validDays', { type: 'number' }) : ''}${fld('Prepared by', 'preparedBy', { cls: doc.valid ? '' : 'w2' })}
    ${r.html()}</div>${nextBtn('doc')}`;
}
function billSec(inv, cm) {
  const r = optRow(); const b = inv.billTo;
  r.add('contact', 'Contact person', !!String(b.contact || '').trim(), fld('Contact person', 'billTo.contact'));
  r.add('tax', 'Tax ID / TRN', !!String(b.taxId || '').trim(), fld('Buyer tax ID / TRN', 'billTo.taxId'));
  return `<div class="grid">${fld('Buyer name', 'billTo.name', { cls: 'w2', combo: 'cust', ph: 'Type or pick a customer' })}</div>
    ${cm && cm.lastInvId !== inv.id ? `<div class="fillbar"><span>Customer on file · last invoice ${esc(cm.lastNo || '')} ${cm.lastDate ? 'on ' + esc(ddmmyyyy(cm.lastDate)) : ''}</span><button class="btn sm" data-act="fill">Fill details</button>${(cm.lastItems || []).length ? '<button class="btn sm" data-act="fillAll">Fill details + vehicles</button>' : ''}</div>` : ''}
    <div class="grid">${fld('Company', 'billTo.company', { cls: 'w2' })}${fld('Address', 'billTo.addr', { ta: 1, cls: 'w2' })}${fld('Country', 'billTo.country', { combo: 'country' })}${fld('Phone', 'billTo.phone')}${fld('E-mail', 'billTo.email', { cls: 'w2' })}
    ${r.html()}
    <div class="w2">${ck('Consignee is the same as the buyer', 'cons.same')}</div>
    ${inv.cons.same ? '' : fld('Consignee name', 'cons.name', { cls: 'w2' }) + fld('Consignee address', 'cons.addr', { ta: 1, cls: 'w2' }) + fld('Consignee phone', 'cons.phone', { cls: 'w2' })}
    <div class="w2">${ck('Add a notify party', 'notify.on')}</div>${inv.notify.on ? fld('Notify party', 'notify.text', { ta: 1, cls: 'w2', rows: 3 }) : ''}</div>${nextBtn('bill')}`;
}
function shipSec(inv) {
  const sh = inv.ship; const r = optRow();
  r.add('vessel', 'Vessel / voyage', !!String(sh.vessel || '').trim(), fld('Vessel / voyage', 'ship.vessel'));
  r.add('etd', 'ETD', !!sh.etd, fld('ETD', 'ship.etd', { type: 'date' }));
  r.add('bl', 'B/L number', !!String(sh.bl || '').trim(), fld('B/L number', 'ship.bl'));
  return `<div class="grid">${fld('Loading country', 'ship.polCountry', { combo: 'country' })}${fld('Port of loading', 'ship.pol', { combo: 'port', from: '#f-ship-polCountry' })}
    ${fld('Destination country', 'ship.dest', { combo: 'country' })}${fld('Port of discharge', 'ship.pod', { combo: 'port', from: '#f-ship-dest' })}
    ${fld('Shipped by', 'ship.by', { combo: 'by' })}${fld('Transit time', 'ship.transit', { ph: '70 days' })}
    ${fld('Freight', 'ship.freight', { sel: ['', 'Prepaid', 'Collect'] })}${fld('Payment method', 'ship.pay', { combo: 'pay' })}
    ${r.html()}</div>${nextBtn('ship')}`;
}
function paySec(inv, doc) {
  const r = optRow();
  const adv = num(inv.advance) > 0 || ST.edShow.has('adv');
  r.add('vat', 'VAT', num(inv.vatRate) > 0 || !!doc.vat, fld('VAT %', 'vatRate', { type: 'number' }));
  r.add('remarks', 'Remarks', !!String(inv.remarks || '').trim(), fld('Remarks (printed under payment terms)', 'remarks', { ta: 1, cls: 'w2', rows: 2 }));
  return `<div class="grid"><label class="f w2"><span>Payment terms</span><select id="termsPick"><option value="">Choose a common wording…</option>${E.TERMS.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>
    ${fld('', 'terms', { ta: 1, cls: 'w2', rows: 2 })}
    <label class="f"><span>Advance already received?</span><select id="advPick"><option value="no" ${adv ? '' : 'selected'}>No</option><option value="yes" ${adv ? 'selected' : ''}>Yes</option></select></label>${adv ? fld(`Amount received (${inv.currency})`, 'advance', { type: 'number', ph: '0.00' }) : '<span></span>'}
    ${r.html()}
    <div class="w2">${ck('Apply company stamp & signature (added when issued)', 'stamp')}${doc.sign ? ck('Show buyer acceptance signature box', 'buyerSign') : ''}</div></div>${nextBtn('notes', 'pay')}`;
}
function renderEditor() {
  initCombos();
  const inv = ST.ed, S = ST.settings, co = S.co[inv.co], ed = $('#editor'); if (!ed) return; const ae = document.activeElement; const fsel = ae && ae.dataset && (ae.dataset.i ? `[data-i="${ae.dataset.i}"][data-f="${ae.dataset.f}"]` : ae.dataset.b ? `[data-b="${ae.dataset.b}"]` : null); const keep = ed.closest('.main') ? window.scrollY : 0;
  const open = new Set($$('details.sec', ed).filter(d => d.open).map(d => d.dataset.s)); const isOpen = k => ed.querySelector('details.sec') ? open.has(k) : k === 'doc';
  const sec = (k, t, sub, body) => `<details class="sec" data-s="${k}" ${isOpen(k) ? 'open' : ''}><summary>${t}${sub ? ` <small>${sub}</small>` : ''}</summary>${body}</details>`;
  const T = E.totals(inv); const doc = E.DOCS[inv.type] || E.DOCS.PI; const a = isAdmin();
  const cm = findCust(inv.billTo.name);
  ed.innerHTML = dl() +
    (!ST.secret ? `<div class="locked">${a ? 'Set the security passphrase in Settings → Security before issuing invoices.' : 'The admin has not set up invoice security yet, so invoices cannot be issued. You can still prepare drafts.'}</div>` : '') +
    (inv.prevCodes && inv.prevCodes.length ? `<div class="locked">This invoice was issued before and unlocked for changes. Issue it again to give it a new security code.</div>` : '') +
    `<div class="seg" role="group" aria-label="Company">${E.liveCoKeys(S).map(k => `<button data-co="${k}" aria-pressed="${k === inv.co}">${esc(S.co[k].short || k)}</button>`).join('')}</div>` +
    sec('doc', 'Document', esc([doc.t, inv.currency, inv.incoterm].join(' · ')), docSec(inv, co, doc, a)) +
    sec('bill', 'Buyer & consignee', esc(inv.billTo.name), billSec(inv, cm)) +
    sec('ship', 'Shipment', esc([inv.ship.pol, inv.ship.pod].filter(Boolean).join(' → ')), shipSec(inv)) +
    sec('items', 'Vehicles, accessories & charges', `<span id="sumItems">${esc(inv.currency)} ${fmt(T.total, inv.currency)}</span>`, `<div class="items">${E.ordered(inv).map(itemCard).join('') || '<p class="hint" style="padding:0 4px">No lines yet.</p>'}</div>
    <div class="addrow"><button class="btn sm" data-act="addVeh">+ Vehicle</button><button class="btn sm" data-act="addAcc">+ Accessory</button><button class="btn sm" data-act="addChg" data-desc="Freight / shipping to destination port">+ Freight</button><button class="btn sm" data-act="addChg" data-desc="Marine insurance">+ Insurance</button><button class="btn sm" data-act="addChg">+ Other charge</button><button class="btn sm" data-act="addDisc">+ Discount</button></div>${nextBtn('items')}`) +
    sec('pay', 'Payment', esc((inv.terms || '').slice(0, 40)), paySec(inv, doc)) +
    sec('notes', 'Terms & notes', `${E.notesFor(inv, S).length} printed`, `<div class="grid"><div class="w2">${S.notes.filter(n => !n.only || n.only.includes(inv.type)).map(n => `<label class="chk"><input type="checkbox" data-note="${esc(n.id)}" ${(inv.notes[n.id] ?? !!n.d) ? 'checked' : ''}><span><b>${esc(n.t)}</b></span></label>`).join('')}${a ? '<p class="hint">Change the wording in Settings → Notes.</p>' : ''}</div></div>`);
  PH.editor(); refreshCustList(); if (keep) window.scrollTo(0, keep); if (fsel) { const el = $(fsel, ed); if (el) { window.__noComboOpen = 1; el.focus(); window.__noComboOpen = 0; try { const L = String(el.value).length; el.setSelectionRange(L, L); } catch (er) { } } }
}
let pvT, pvForce = 0; function preview() { clearTimeout(pvT); pvT = setTimeout(() => { const h = $('#prevHost'); if (!h || !ST.ed) return; if (isEditingPreview()) return; if (!h.clientWidth && !pvForce) return; pvForce = 0; const s = Math.min(1, (h.clientWidth - 4) / E.PW); E.renderInto(h, ST.ed, s > 0 ? s : 0.6); }, 160); }
let svT; function dirty() { if (ST.ed && E.syncInco(ST.ed)) { const box = $('#f-incoterm'); if (box) setTimeout(() => renderEditor(), 0); toast(ST.ed.incoterm === 'CFR' ? 'Freight is on this invoice, so the Incoterm is now CFR (no longer FOB/EXW).' : 'No freight line any more: Incoterm back to ' + ST.ed.incoterm + '.'); } ST.edDirty = true; PH.editorTouched(); const l = $('#savedLbl'); if (l) l.textContent = 'Unsaved changes'; clearTimeout(svT); svT = setTimeout(() => saveDraft(), 1200); preview(); }
const RERENDER = new Set(['type', 'cons.same', 'notify.on', 'currency', 'bankId', 'fxRate', 'billTo.name']);
const capsOk = t => (t.tagName === 'TEXTAREA' || t.type === 'text');
function capsOn(t) { const d = t.closest && t.closest('details.sec'); return d && ST.caps.has(d.dataset.s); }
function upIt(t) { const v = t.value, up = v.toUpperCase(); if (v === up) return false; const a = t.selectionStart, b = t.selectionEnd; t.value = up; try { if (document.activeElement === t) t.setSelectionRange(a, b); } catch (e) { } return true; }
function onEdInput(e) {
  const t = e.target; const inv = ST.ed; if (!inv) return;
  if (t.dataset.caps !== undefined) return;
  if (capsOk(t)) upIt(t);
  if (t.id === 'advPick') { if (t.value === 'yes') { ST.edShow.add('adv'); renderEditor(); const a = $('[data-b="advance"]'); if (a) a.focus(); } else { ST.edShow.delete('adv'); inv.advance = ''; renderEditor(); dirty(); } return; }
  if (t.id === 'termsPick') { if (t.value) { inv.terms = t.value; const ta = $('[data-b="terms"]'); if (ta) ta.value = t.value; t.value = ''; dirty(); } return; }
  if (t.dataset.b === 'incoterm') delete inv.incoPrev;
  if (t.dataset.b) { setP(inv, t.dataset.b, t.type === 'checkbox' ? t.checked : t.value); if (t.dataset.b === 'book') inv.bookSet = true; if (t.dataset.b === 'billTo.name') { const s = $('#sumBill'); } if (RERENDER.has(t.dataset.b) && t.dataset.b !== 'billTo.name') renderEditor(); dirty(); return; }
  if (t.dataset.units) { const it = inv.items.find(i => i.id === t.dataset.units); if (!it) return; it.units = E.parseUnits(t.value); it.vin = it.units.map(u => u.vin).filter(Boolean).join('\n'); it.engineNo = it.units.map(u => u.eng).filter(Boolean).join('\n'); const c = $(`[data-ucount="${it.id}"]`); if (c) c.outerHTML = unitCount(it); dirty(); return; }
  if (t.dataset.i) { const it = inv.items.find(i => i.id === t.dataset.i); if (!it) return; const wasMulti = num(it.qty) > 1; it[t.dataset.f] = t.value; if (t.dataset.f === 'qty' && it.kind === 'vehicle') { if ((num(it.qty) > 1) !== wasMulti) { if (num(it.qty) > 1 && !Array.isArray(it.units)) it.units = E.unitsOf(it); renderEditor(); dirty(); return; } const c = $(`[data-ucount="${it.id}"]`); if (c) c.outerHTML = unitCount(it); } const a = $(`[data-amt="${it.id}"]`); if (a) a.textContent = (it.kind === 'disc' ? '− ' : '') + fmt(Math.abs(E.lineAmt(it)), inv.currency); const s = $('#sumItems'); if (s) s.textContent = inv.currency + ' ' + fmt(E.totals(inv).total, inv.currency); if (t.dataset.f === 'parent' || t.dataset.f === 'cond') renderEditor(); dirty(); return; }
  if (t.dataset.note) { inv.notes[t.dataset.note] = t.checked; dirty(); }
}
function onEdChange(e) { const t = e.target;
  if (t.dataset.caps) { const k = t.dataset.caps; if (t.checked) ST.caps.add(k); else ST.caps.delete(k); try { localStorage.setItem('sc.caps', JSON.stringify([...ST.caps])); } catch (er) { } if (t.checked) { const d = t.closest('details.sec'); let n = 0; $$('input,textarea', d).forEach(el => { if (capsOk(el) && upIt(el)) { n++; el.dispatchEvent(new Event('input', { bubbles: true })); } }); if (n) toast(`${n} field${n > 1 ? 's' : ''} changed to capitals`); } return; }
  if (t.dataset.i && t.dataset.f === 'fuel') { setTimeout(renderEditor, 0); return; }
  if ((t.dataset.b === 'ship.dest' || t.dataset.b === 'ship.polCountry' || t.dataset.b === 'billTo.country') && PORTS) { const a = CALIAS[String(t.value).trim().toLowerCase()]; if (a) { t.value = a; setP(ST.ed, t.dataset.b, a); dirty(); } }
  if (t.dataset.b === 'ship.dest' || t.dataset.b === 'ship.polCountry') { const pk = t.dataset.b === 'ship.dest' ? 'ship.pod' : 'ship.pol'; loadPorts().then(() => { const c = countryOf(t.value); if (!c) return; const cur = getP(ST.ed, pk); const lst = (PORTS.ports[c] || []).map(p => p[0]).concat((PORTS.transit[c] || []).map(([n, cc]) => n + ', ' + cc)); if (cur && !lst.some(x => x.toLowerCase() === String(cur).toLowerCase())) { setP(ST.ed, pk, ''); const el = $('#f-' + pk.replace('.', '-')); if (el) el.value = ''; dirty(); } if (lst.length === 1 && !getP(ST.ed, pk)) { setP(ST.ed, pk, lst[0]); const el = $('#f-' + pk.replace('.', '-')); if (el) el.value = lst[0]; dirty(); } }); } if (t.dataset.b === 'billTo.name') { const val = t.value; setTimeout(() => { const c = findCust(val); if (!c) return; if (!ST.ed.billTo.addr && !ST.ed.billTo.phone) { fillFromCustomer(c, false); toast('Filled from ' + (c.lastNo ? 'last invoice ' + c.lastNo : 'customer file')); } else renderEditor(); }, 0); } }
function onEdClick(e) {
  const af = e.target.closest('[data-addf]'); if (af) { const k = af.dataset.addf; ST.edShow.add(k); renderEditor(); focusAdded(k); return; }
  const nx = e.target.closest('[data-next]'); if (nx) { const cur = nx.closest('details.sec'); if (cur) cur.open = false; const k = nx.dataset.next; if (k === 'done') { if (window.matchMedia('(max-width: 1100px)').matches) { $('#ePrev').click(); return; } const p = $('#prevHost'); (p || cur).scrollIntoView({ behavior: 'smooth', block: 'start' }); const ib = $('#eIssue'); if (ib) { ib.classList.add('pulse'); setTimeout(() => ib.classList.remove('pulse'), 1600); } return; } const d = $(`details.sec[data-s="${k}"]`); if (d) { d.open = true; const bar = $('.edbar'); const y = d.getBoundingClientRect().top + window.scrollY - ((bar && bar.offsetHeight) || 0) - 70; window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); const f = $('input:not([disabled]),select,textarea', d); if (f && !f.matches('[data-combo]')) setTimeout(() => f.focus({ preventScroll: true }), 350); } return; }
  const seg = e.target.closest('[data-co]'); if (seg) { const k = seg.dataset.co; if (k === ST.ed.co) return; const c = ST.settings.co[k]; const old = ST.settings.co[ST.ed.co]; ST.ed.co = k; ST.ed.bankId = c.bank || (c.banks[0] || {}).id || ''; ST.ed.bankId2 = ''; ST.ed.fxCur = c.fxCur || ST.ed.fxCur; if (!ST.ed.preparedBy || (ST.ed.preparedBy === old.preparedBy && ST.ed.preparedBy !== myName())) ST.ed.preparedBy = myName() || c.preparedBy || ''; if (!ST.ed.ship.pol || ST.ed.ship.pol === old.fob) { ST.ed.ship.pol = c.fob; ST.ed.ship.polCountry = c.fobCountry || ''; } if (!ST.ed.bookSet && c.book) ST.ed.book = c.book; try { localStorage.setItem('sc.co', k); } catch (er) { } renderEditor(); dirty(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return; const inv = ST.ed, id = b.dataset.id, ix = inv.items.findIndex(i => i.id === id); const act = b.dataset.act;
  if (act === 'fill' || act === 'fillAll') { const c = findCust(inv.billTo.name); if (c) fillFromCustomer(c, act === 'fillAll'); toast('Filled from ' + (c && c.lastNo ? 'last invoice ' + c.lastNo : 'customer file')); return; }
  if (act === 'addVeh') inv.items.push(E.blankVehicle());
  else if (act === 'addAcc') { const p = b.dataset.parent || ''; const it = { id: uid(), kind: 'acc', parent: p, desc: '', pn: '', qty: 1, price: '' }; if (p) { let at = inv.items.findIndex(i => i.id === p); inv.items.forEach((x, i) => { if (x.kind === 'acc' && x.parent === p) at = i; }); inv.items.splice(at + 1, 0, it); } else inv.items.push(it); }
  else if (act === 'addChg') inv.items.push({ id: uid(), kind: 'charge', desc: b.dataset.desc || '', qty: 1, price: '' });
  else if (act === 'addDisc') inv.items.push({ id: uid(), kind: 'disc', desc: 'Discount', qty: 1, price: '' });
  else if (act === 'del') { const it = inv.items[ix]; inv.items.splice(ix, 1); if (it && it.kind === 'vehicle') inv.items.forEach(a => { if (a.parent === it.id) a.parent = ''; }); }
  else if (act === 'copy') { const it = clone(inv.items[ix]); it.id = uid(); if (it.kind === 'vehicle') { it.vin = ''; it.engineNo = ''; it.units = []; } inv.items.splice(ix + 1, 0, it); }
  else if (act === 'up' || act === 'down') { const it = inv.items[ix]; const grp = x => x.kind === 'acc' && x.parent && inv.items.some(v => v.id === x.parent) ? 'p:' + x.parent : 'top'; const g = grp(it); const d = act === 'up' ? -1 : 1; let j = ix + d; while (j >= 0 && j < inv.items.length && grp(inv.items[j]) !== g) j += d; if (j < 0 || j >= inv.items.length) return; [inv.items[ix], inv.items[j]] = [inv.items[j], inv.items[ix]]; }
  else return;
  renderEditor(); dirty();
}
const ADDF = { bank2: 'bankId2', fx: 'fxRate', ref: 'ref', branch: 'branch', mark: 'mark', contact: 'billTo.contact', tax: 'billTo.taxId', vessel: 'ship.vessel', etd: 'ship.etd', bl: 'ship.bl', vat: 'vatRate', remarks: 'remarks' };
function focusAdded(k) { let el; if (k.startsWith('v:')) { const [, id, f] = k.split(':'); el = $(`[data-i="${id}"][data-f="${f}"]`); } else el = $(`[data-b="${ADDF[k]}"]`); if (el) { if (k === 'mark') { ST.ed.mark = 'COPY'; el.value = 'COPY'; dirty(); } el.focus(); } }
function fillFromCustomer(c, withItems, silent) {
  const inv = ST.ed; inv.billTo = { name: c.name || inv.billTo.name, company: c.company || '', contact: c.contact || '', addr: c.addr || '', country: c.country || '', phone: c.phone || '', email: c.email || '', taxId: c.taxId || '' };
  if (c.cons) inv.cons = { same: true, name: '', addr: '', phone: '', ...c.cons }; if (c.notify) inv.notify = { on: false, text: '', ...c.notify };
  const sh = c.ship || {}; for (const k of ['dest', 'pod', 'by', 'transit', 'pay', 'freight']) if (sh[k]) inv.ship[k] = sh[k]; if (sh.pol && (!c.co || c.co === inv.co)) { inv.ship.pol = sh.pol; if (sh.polCountry) inv.ship.polCountry = sh.polCountry; }
  if (c.co && ST.settings.co[c.co] && c.co !== inv.co) { const co = ST.settings.co[c.co]; inv.co = c.co; inv.bankId = co.bank || (co.banks[0] || {}).id || ''; inv.ship.pol = co.fob; inv.ship.polCountry = co.fobCountry || ''; inv.fxCur = co.fxCur || inv.fxCur; }
  if (c.currency) inv.currency = c.currency; if (E.INCO.includes(c.incoterm)) inv.incoterm = c.incoterm; if (c.terms) inv.terms = c.terms;
  if (withItems && Array.isArray(c.lastItems) && c.lastItems.length) { const map = {}; inv.items = clone(c.lastItems).map(i => { const n = uid(); map[i.id] = n; return { ...i, id: n }; }); inv.items.forEach(i => { if (i.parent) i.parent = map[i.parent] || ''; if (i.kind === 'vehicle') { i.vin = ''; i.engineNo = ''; i.units = []; } }); }
  if (!silent) { renderEditor(); dirty(); }
}
function findCust(name) { const k = E.custKey(name); if (!k) return null; return ST.customers.get(k) || [...ST.customers.values()].find(c => (c.aliases || []).includes(k)) || null; }
function payloadOf(inv) { if (!isAdmin()) { inv.book = (BOOKS()[0] || {}).id || 'main'; inv.bookSet = true; } const T = E.totals(inv); return clean({ ...inv, total: T.total, customerKey: inv.status === 'imported' ? (inv.customerKey || E.custKey(inv.billTo.name)) : ((findCust(inv.billTo.name) || {}).id || E.custKey(inv.billTo.name)), vinList: E.vinsOf(inv), _s: null }); }
function startInvoice(o) {
  const S = ST.settings; const inv = E.blankInv(S, localStorage.getItem('sc.co') || E.liveCoKeys(S)[0], 'PI'); inv.preparedBy = myName() || inv.preparedBy; ST.ed = inv; if (ST.book !== 'all') { inv.book = ST.book; inv.bookSet = true; }
  const c = o.customer ? findCust(o.customer) : null; if (c) fillFromCustomer(c, false, true); else if (o.customer) inv.billTo.name = o.customer;
  const v = inv.items[0];
  if (o.unit) { const u = o.unit; Object.assign(v, { make: u.make || '', model: u.model || '', variant: u.variant || '', year: u.year || '', color: u.color || '', trans: u.trans || '', fuel: u.fuel || v.fuel, drive: u.drive || '', mileage: u.mileage || '', vin: u.vin || '', cond: /used/i.test(u.notes || '') ? 'Used' : v.cond }); }
  else if (o.wants) { const t = window.ImportParser ? ImportParser.parseTitle(o.wants) : {}; Object.assign(v, { make: t.make || v.make, model: t.model || o.wants.toUpperCase(), year: t.year || v.year, drive: t.drive || '', fuel: t.fuel || v.fuel, body: t.body || '' }); }
  if (o.book) { inv.book = o.book; inv.bookSet = true; }
  if (o.qty) v.qty = o.qty; if (num(o.price) > 0) v.price = num(o.price); if (o.cur && E.CUR[o.cur]) inv.currency = o.cur; if (o.enqId) inv.enqId = o.enqId;
  ST.pendingNew = inv; ST.ed = null; location.hash = '#/new';
}
PH.initPhone({ ST, isAdmin, parseRoute: () => parseRoute(), route: () => route(), shell, hisaabOn: () => hisaabOn(), ensureHisaab: () => hisaabWarm(), hisaabApi: o => fetch(HISAAB_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o), redirect: 'follow' }).then(r => r.json()), NAVICO, coShort, statusLabel, toast, dupOf, closeModal, fillFromCustomer, redrawEditor: () => renderEditor(), dirty: () => dirty() });
PH.installed(isStandalone());
AC.initAccount({ ST, F, openModal, closeModal, toast, errMsg, logAct: (...x) => logAct(...x) });
LK.initLinks({ ST, isAdmin, hisaabOn: () => hisaabOn(), ensureHisaab: f => hisaabWarm(f), openModal, closeModal, toast, errMsg });
DL.initDeals({ ST, logAct: (...x) => logAct(...x), isAdmin, clean, route: () => route(), shell, openModal, closeModal, confirmBox, toast, errMsg, coShort, statusLabel, verifyBase, findCust, startInvoice, loadScript: (...x) => loadScript(...x), inBook: (...x) => inBook(...x), bookTabs: (...x) => bookTabs(...x), BOOKS: () => BOOKS(), download: (...x) => download(...x), csv: x => csv(x), saveSettingsNow: async () => { const s2 = clean(ST.settings); await F.setDoc(D('meta', 'settings'), s2); } });
const meaningful = inv => (inv.billTo.name || '').trim() || inv.items.some(i => num(i.price) > 0 || (i.model || '').trim() || (i.desc || '').trim());
async function saveDraft(force) { if (ST.pv) { const l = $('#savedLbl'); if (l) l.textContent = 'Preview: not saved'; ST.edDirty = false; return false; }
  clearTimeout(svT); const inv = ST.ed; if (!inv || inv.status !== 'draft') return false;
  if (!meaningful(inv)) { if (force) toast('Nothing to save yet.'); return false; }
  const now = nowIso(); if (!inv.createdBy) { inv.createdBy = ST.user.uid; inv.createdByName = ST.prof.name || ST.prof.username || ST.prof.email || ''; inv.createdAt = now; }
  inv.updatedAt = now; const l = $('#savedLbl'); if (l) l.textContent = 'Saving…';
  const first = !ST.invoices.has(inv.id);
  try { await F.setDoc(D('invoices', inv.id), payloadOf(inv)); ST.edDirty = false; if (first) logAct('draft', 'Started a draft' + ((inv.billTo.name || '').trim() ? ' for ' + inv.billTo.name.trim() : ''), inv.id); if (first && ST.view === 'edit' && parseRoute()[0] === 'new') history.replaceState(null, '', '#/edit/' + inv.id); const l2 = $('#savedLbl'); if (l2) l2.textContent = 'Draft saved ' + now.slice(11, 16); return true; }
  catch (e) { const l2 = $('#savedLbl'); if (l2) l2.textContent = 'Not saved'; toast('Could not save: ' + errMsg(e), true); return false; }
}
let bfDone = false;
function backfillStaff() { if (bfDone || !isAdmin() || !ST.ready.i || !ST.ready.c || !ST.users.size) return; bfDone = true;
  const need = new Map(); ST.invoices.forEach(i => { if (i.status === 'imported' || i.status === 'draft' || !i.createdBy) return; const u = ST.users.get(i.createdBy); if (!u || u.role === 'admin') return; const k = i.customerKey || E.custKey(i.billTo?.name); const c = k && ST.customers.get(k); if (c && !(c.staff || []).includes(i.createdBy)) { if (!need.has(k)) need.set(k, new Set()); need.get(k).add(i.createdBy); } });
  if (!need.size) return; const b = F.writeBatch(ST.db); need.forEach((s, k) => b.update(D('customers', k), { staff: F.arrayUnion(...s) })); b.commit().catch(e => console.warn('staff backfill', e)); }
function custFromInv(inv, prev, countInc) {
  const newer = !prev || !prev.lastDate || (inv.date || '') >= prev.lastDate;
  const o = { key: E.custKey(inv.billTo.name), name: inv.billTo.name.trim(), count: F.increment(countInc || 1), updatedAt: nowIso(), books: [...new Set([...(prev && prev.books || []), ...booksOf(inv)])] };
  if (newer) Object.assign(o, { company: inv.billTo.company || '', contact: inv.billTo.contact || '', addr: inv.billTo.addr || '', country: inv.billTo.country || inv.ship.dest || '', phone: inv.billTo.phone || '', email: inv.billTo.email || '', taxId: inv.billTo.taxId || '', cons: inv.cons, notify: inv.notify, ship: { polCountry: inv.ship.polCountry || '', pol: inv.ship.pol || '', dest: inv.ship.dest || '', pod: inv.ship.pod || '', by: inv.ship.by || '', transit: inv.ship.transit || '', pay: inv.ship.pay || '', freight: inv.ship.freight || '' }, currency: inv.currency, incoterm: inv.incoterm, terms: inv.terms || '', co: inv.co, lastNo: inv.no || '', lastDate: inv.date || '', lastInvId: inv.id, lastItems: clean(inv.items).map(i => (i.kind === 'vehicle' ? { ...i, vin: '', engineNo: '', units: [] } : i)) });
  return o;
}
async function issueInvoice() {
  if (ST.ed) E.syncInco(ST.ed);
  if (isEditingPreview()) commitInline();
  if (ST.pv) return toast('Preview only: nothing is saved. Click "Back to me" to make changes.', true);
  const inv = ST.ed; const S = ST.settings, co = S.co[inv.co]; const T = E.totals(inv);
  const probs = []; if (!(inv.billTo.name || '').trim()) probs.push('the buyer name'); if (!inv.date) probs.push('the date'); if (!(T.total > 0)) probs.push('at least one line with a price'); if (inv.items.some(i => i.kind === 'vehicle' && !(num(i.price) > 0))) probs.push('a price for every vehicle');
  if (probs.length) return toast('Add ' + probs.join(', ') + ' before issuing.', true);
  if (!ST.secret) return toast(isAdmin() ? 'Set the security passphrase in Settings → Security first.' : 'The admin has to set up invoice security before invoices can be issued.', true);
  const custom = isAdmin() ? String(inv.customNo || '').trim() : ''; if (custom && [...ST.invoices.values()].some(x => x.id !== inv.id && x.co === inv.co && x.no === custom)) return toast('Number ' + custom + ' is already used.', true);
  const vinWarn = inv.items.filter(i => i.kind === 'vehicle' && num(i.qty) > 1 && E.unitsOf(i).length && E.unitsOf(i).length !== num(i.qty)).map(i => `${esc(E.vTitle(i))}: ${E.unitsOf(i).length} VINs for ${num(i.qty)} units`);
  if (!await confirmBox(`${vinWarn.length ? `<span class="due">Check: ${vinWarn.join('; ')}.</span><br><br>` : ''}Issue this ${esc((E.DOCS[inv.type] || {}).t || 'invoice').toLowerCase()} to <b>${esc(inv.billTo.name)}</b> for <b>${esc(inv.currency)} ${fmt(T.total, inv.currency)}</b>? It gets its number, stamp and security code, and is locked after this.`, 'Issue invoice')) return;
  const btn = $('#eIssue'); if (btn) { btn.disabled = true; btn.textContent = 'Issuing…'; }
  try {
    if (!await saveDraft()) throw new Error('Could not save the draft first.');
    const year = (inv.date || today()).slice(0, 4); const cid = `${inv.co}_${inv.type}_${year}`; const ckey = (findCust(inv.billTo.name) || {}).id || E.custKey(inv.billTo.name);
    const fin = await F.runTransaction(ST.db, async tx => {
      const cRef = D('counters', cid), uRef = D('customers', ckey), iRef = D('invoices', inv.id);
      const staffIss = !isAdmin(); const cs = await tx.get(cRef); const us = staffIss ? null : await tx.get(uRef); const is = await tx.get(iRef);
      if (is.exists() && is.data().status !== 'draft') throw new Error('This invoice has already been issued.');
      let no = (inv.no || '').trim() || custom; let n = null;
      if (!no) { n = (cs.exists() ? cs.data().n || 0 : 0) + 1; no = E.formatNo(S.numbering, { P: co.prefix, T: inv.type, YYYY: year, N: n, CUST: E.normName(inv.billTo.name) }); }
      const f2 = { ...clone(inv), no }; delete f2.customNo; const T2 = E.totals(f2); const sf = E.signFields(f2, T2); const sg = E.sign(sf, ST.secret); const now = nowIso();
      Object.assign(f2, { status: 'issued', code: sg.code, seal: sg.seal, fp: sf.fp, total: T2.total, customerKey: ckey, vinList: E.vinsOf(f2), issuedAt: now, issuedBy: ST.user.uid, issuedByName: ST.prof.name || ST.prof.username || '', updatedAt: now });
      if (n != null) tx.set(cRef, { n, co: inv.co, type: inv.type, year }, { merge: true });
      tx.set(iRef, payloadOf(f2));
      const banks = [f2.bankId, f2.bankId2].filter(Boolean).map(id => co.banks.find(b => b.id === id)).filter(Boolean).map(b => ({ label: b.label || '', bank: b.bank || '', name: b.name || '', acc: b.acc || '', iban: b.iban || '', swift: b.swift || '' }));
      tx.set(D('verify', sg.id), clean({ code: sg.code, co: f2.co, legal: co.legal, type: f2.type, no, date: f2.date, buyer: sf.to, total: T2.total, cur: f2.currency, incoterm: f2.incoterm, place: E.placeOf(f2, co), vins: E.vinsOf(f2), vehicles: f2.items.filter(i => i.kind === 'vehicle').map(v => [E.vTitle(v), v.year].filter(Boolean).join(' ')), fp: sf.fp, seal: sg.seal, banks, status: 'issued', issuedAt: now, by: ST.user.uid, invId: f2.id }));
      if (staffIss) { const co2 = custFromInv(f2, null); co2.books = F.arrayUnion(...booksOf(f2)); co2.staff = F.arrayUnion(ST.user.uid); tx.set(uRef, co2, { merge: true }); }
      else tx.set(uRef, custFromInv(f2, us.exists() ? us.data() : null), { merge: true });
      return f2;
    });
    ST.invoices.set(fin.id, fin); ST.ed = null; ST.edDirty = false; toast('Issued ' + fin.no); logAct('issue', `Issued ${fin.no} · ${fin.billTo.name} · ${fin.currency} ${fmt(fin.total, fin.currency)}`, fin.id);
    if (fin.enqId) F.setDoc(D('enquiries', fin.enqId), { status: 'invoiced', invId: fin.id, invNo: fin.no, updatedAt: nowIso() }, { merge: true }).catch(e => console.warn(e));
    location.hash = '#/inv/' + fin.id;
  } catch (e) { toast('Not issued: ' + errMsg(e), true); if (btn) { btn.disabled = false; btn.textContent = 'Issue invoice'; } }
}

/* ---------- customers ---------- */
function viewCustomers() { ST.view = 'customers'; const cb = custBooks(); shell('customers', `<div class="ph"><div><h1>Customers</h1><div class="sub">${isAdmin() ? 'Built from every issued and imported invoice.' : 'Your customers: the ones you have issued invoices to.'} Picking a customer on a new invoice fills it from their last one.</div></div></div>${bookTabs(b => [...ST.customers.values()].filter(c => custInBook(c, cb, b)).length)}<div class="panel"><div class="filters"><input type="search" id="cq" placeholder="Search name, country, phone, e-mail…" value="${esc(ST.cq)}"></div><div id="custBody"></div></div>`); $('#cq').addEventListener('input', e => { ST.cq = e.target.value; drawCustomers(); }); drawCustomers(); }
function drawCustomers() {
  const myCnt = {}; if (!isAdmin()) ST.invoices.forEach(i => { if (i.status !== 'draft') { const k = i.customerKey || E.custKey(i.billTo?.name); myCnt[k] = (myCnt[k] || 0) + 1; } });
  const host = $('#custBody'); if (!host) return; const q = ST.cq.trim().toUpperCase(); const cb = custBooks();
  const rows = [...ST.customers.values()].filter(c => custInBook(c, cb)).filter(c => !q || [c.name, c.company, c.country, c.phone, c.email, c.ship?.pod].join(' ').toUpperCase().includes(q)).sort((a, b) => String(b.lastDate || '').localeCompare(String(a.lastDate || '')) || String(a.name).localeCompare(b.name));
  if (!rows.length) { host.innerHTML = `<div class="empty"><b>${ST.customers.size ? 'No match' : 'No customers yet'}</b>${ST.customers.size ? '' : 'Customers appear when an invoice is issued or old invoices are imported.'}</div>`; return; }
  if (PH.on()) { host.innerHTML = PH.customerRows(rows.slice(0, 600), c => isAdmin() ? (c.count || 0) : (myCnt[c.id] || 0)); return; }
  host.innerHTML = `<div class="stats"><span><b>${rows.length}</b> customers</span></div><div class="scroll"><table class="tbl"><thead><tr><th>Customer</th><th>Country</th><th class="hm">Phone</th><th class="hm">E-mail</th><th class="n">Invoices</th><th>Last invoice</th></tr></thead><tbody>${rows.slice(0, 600).map(c => `<tr class="click" data-go="#/cust/${esc(c.id)}"><td><a href="#/cust/${esc(c.id)}"><b>${esc(c.name)}</b></a>${c.company ? `<br><small>${esc(c.company)}</small>` : ''}</td><td>${esc(c.country || '')}${c.ship?.pod ? `<br><small>${esc(c.ship.pod)}</small>` : ''}</td><td class="hm">${esc(c.phone || '')}</td><td class="hm">${esc(c.email || '')}</td><td class="n">${esc(isAdmin() ? (c.count || 0) : (myCnt[c.id] || 0))}</td><td><span class="mono">${esc(c.lastNo || '')}</span><br><small>${esc(ddmmyyyy(c.lastDate))}</small></td></tr>`).join('')}</tbody></table></div>`;
}
function viewCustomer(key) {
  ST.view = 'cust'; const c = ST.customers.get(key);
  if (!c) { shell('customers', '<div class="empty"><b>Customer not found</b><a href="#/customers">Back to customers</a></div>'); return; }
  const invs = [...ST.invoices.values()].filter(i => inBook(i) && (i.customerKey || E.custKey(i.billTo?.name)) === key).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const cf = (l, k, o = {}) => `<label class="f ${o.cls || ''}"><span>${l}</span>${o.ta ? `<textarea data-c="${k}" rows="2">${esc(getP(c, k) || '')}</textarea>` : `<input data-c="${k}" value="${esc(getP(c, k) || '')}">`}</label>`;
  shell('customers', `<div class="ph"><div><a href="#/customers" class="linkbtn">← All customers</a><h1>${esc(c.name)}</h1><div class="sub">${esc([c.country, c.ship?.pod].filter(Boolean).join(' · '))}</div></div><span class="sp"></span><a class="btn pri" href="#/new/${esc(key)}">+ New invoice for this customer</a></div>${bookTabs(b => [...ST.invoices.values()].filter(i => inBook(i, b) && (i.customerKey || E.custKey(i.billTo?.name)) === key).length)}
  <div class="detail"><div class="dcard"><h3 style="margin-top:0">Details used to fill new invoices</h3><div class="sgrid" style="padding:0">${cf('Company', 'company')}${cf('Contact person', 'contact')}${cf('Address', 'addr', { ta: 1, cls: 'w2' })}${cf('Country', 'country')}${cf('Phone', 'phone')}${cf('E-mail', 'email')}${cf('Tax ID / TRN', 'taxId')}${cf('Usual port of discharge', 'ship.pod')}${cf('Usual destination', 'ship.dest')}</div>
  <div class="acts"><button class="btn dark" id="cSave">Save details</button>${isAdmin() ? '<button class="btn danger" id="cDel">Delete customer</button>' : ''}</div><p class="hint">Issuing a newer invoice for this customer updates these details automatically.</p>${(c.aliases || []).length ? `<p class="hint">Also matched as: ${c.aliases.map(esc).join(', ')}</p>` : ''}</div>
  <div><div class="panel"><div class="stats"><span><b>${invs.length}</b> ${isAdmin() ? '' : 'of your '}invoices</span>${c.count && isAdmin() ? `<span>Issued over time <b>${esc(c.count)}</b></span>` : ''}</div>${invs.length && PH.on() ? PH.invoiceRows(invs) : invs.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Date</th><th>Number</th><th>Vehicles</th><th class="n">Total</th><th>Status</th></tr></thead><tbody>${invs.map(i => `<tr class="click" data-go="#/inv/${esc(i.id)}"><td>${esc(ddmmyyyy(i.date))}</td><td class="mono">${esc(i.no || 'Draft')}</td><td>${esc((i.items || []).filter(x => x.kind === 'vehicle').map(v => E.vTitle(v)).join(', ') || '—')}</td><td class="n">${esc(i.currency)} ${fmt(i.total ?? E.totals(i).total, i.currency)}</td><td>${chip(i.status)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No invoices you can see for this customer.</div>'}</div>${DL.statementBlock(key)}</div></div>`);
  const sp = $('#stmtPrint'); if (sp) sp.onclick = () => DL.printStatement(key);
  $('#cSave').onclick = async () => { const upd = { updatedAt: nowIso() }; $$('[data-c]').forEach(el => { setP(upd, el.dataset.c, el.value.trim()); }); if (upd.ship) upd.ship = { ...(c.ship || {}), ...upd.ship }; try { await F.setDoc(D('customers', key), upd, { merge: true }); toast('Saved'); logAct('customer', `Edited customer ${c.name}`); } catch (e) { toast(errMsg(e), true); } };
  const d = $('#cDel'); if (d) d.onclick = async () => { if (!await confirmBox(`Delete ${esc(c.name)} from the customer list? Their invoices stay.`, 'Delete', true)) return; try { await F.deleteDoc(D('customers', key)); location.hash = '#/customers'; } catch (e) { toast(errMsg(e), true); } };
}

/* ---------- import old invoices (admin) ---------- */
const loadScript = src => new Promise((res, rej) => { if ($(`script[data-src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.dataset.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
const normCo = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function issuerToCo(r) {
  const S = ST.settings; const hay = normCo(r.issuer + ' ' + r.headerText); let best = null, bestLen = 0;
  for (const k of E.coKeys(S)) { const c = S.co[k]; const names = [c.legal, ...String(c.aliases || '').split('\n')].map(normCo).filter(n => n.length >= 5); for (const n of names) if (hay.includes(n) && n.length > bestLen) { best = k; bestLen = n.length; } }
  if (best) return best;
  if (r.issuer && r.issuer.length >= 5) { const key = 'x-' + normCo(r.issuer).toLowerCase().slice(0, 30); if (!S.co[key]) { S.co[key] = E.archiveCo(key, r.issuer.toUpperCase()); ST.imp.newCos.add(key); applySettings(); } return key; }
  return null;
}
function pathInfo(path) { const parts = String(path).split('/'); const file = parts.pop(); const iAll = parts.findIndex(p => /ALL\s*CUSTOMERS?/i.test(p)); let cust = ''; if (iAll >= 0 && parts.length > iAll + 1) cust = parts[iAll + 1]; else if (iAll < 0 && parts.length >= 2) cust = parts[parts.length - 1]; return { file, cust: cust.trim(), root: iAll >= 0 ? parts[iAll] : (parts[0] || ''), dubai: parts.some(p => /DUBAI/i.test(p)) }; }
function impKey(r) { const v = r.res.inv; const noK = normCo(v.no); const weak = !noK || /^0*\d{1,2}$/.test(noK); return weak ? ['W', r.co, r.custKey, noK, Math.round(E.totals(v).total), E.vinsOf(v).join(',')].join('|') : [r.co, noK, r.custKey].join('|'); }
function existingKeys() { const k = new Map(); ST.invoices.forEach(i => { if (i.importKey) k.set(i.importKey, i); else if (i.no) k.set([i.co, normCo(i.no), i.customerKey || E.custKey(i.billTo?.name)].join('|'), i); }); return k; }
const bookOfRoot = (root, dubai) => dubai ? ((BOOKS().find(b => /DUBAI/i.test(b.name)) || BOOKS()[1] || BOOKS()[0]).id) : BOOKS()[0].id;
function dedupe() {
  const rows = ST.imp.rows, ex = existingKeys(), groups = new Map();
  rows.forEach(r => { if (!r.res) return; r.key = impKey(r); if (!groups.has(r.key)) groups.set(r.key, []); groups.get(r.key).push(r); });
  groups.forEach(g => {
    g.sort((a, b) => (a.ext === 'pdf') - (b.ext === 'pdf') || b.res.score - a.res.score || (b.res.grand != null) - (a.res.grand != null));
    const keep = g[0]; const pdfDate = g.find(x => x.ext === 'pdf' && x.res.inv.date); keep.dateFrom = keep.res.dateFormula && pdfDate ? pdfDate.res.inv.date : null; keep.also = g.slice(1).map(x => x.path + (x.sheet && x.sheet !== 'PDF' ? ' · ' + x.sheet : ''));
    keep.books = [...new Set(g.map(x => x.book))]; g.forEach(x => x.keeper = keep);
    const old = ex.get(keep.key);
    if (old) { const have = booksOf(old); const add = keep.books.filter(b => !have.includes(b)); if (!add.length) { if (ST.imp.refresh && old.status === 'imported') { keep.status = 'refresh'; keep.existing = old.id; keep.newBooks = have; if (!keep.userSet) keep.include = true; keep.note = 'Already imported: will be refreshed'; g.slice(1).forEach(x => { x.status = 'dup'; x.include = false; x.note = 'Same invoice as ' + keep.path.split('/').pop(); }); return; } g.forEach(x => { x.status = 'indb'; x.include = false; x.note = 'Already in the system'; }); return; }
      keep.status = 'addbook'; keep.existing = old.id; keep.newBooks = [...new Set([...have, ...add])]; if (!keep.userSet) keep.include = true; keep.note = 'Already imported; will now also show under ' + add.map(bookName).join(', ');
      g.slice(1).forEach(x => { x.status = 'dup'; x.include = false; x.note = 'Same invoice as ' + keep.path.split('/').pop(); }); return; }
    if (!keep.userSet) { keep.status = keep.res.template ? 'template' : 'ok'; keep.include = keep.status === 'ok' && !!keep.co; keep.note = keep.res.template ? 'No customer or no lines found' : !keep.co ? 'Company not printed on it: choose one' : keep.books.length > 1 ? 'Found in both folders: shows on both tabs, stored once' : ''; }
    g.slice(1).forEach(x => { x.status = 'dup'; x.include = false; x.note = (x.book !== keep.book ? 'Also in ' + bookName(keep.book) + ' (stored once, shows on both tabs): ' : 'Same invoice as ') + keep.path.split('/').pop() + (keep.sheet && keep.sheet !== 'PDF' ? ' · ' + keep.sheet : ''); });
  });
}
function viewImport() {
  ST.view = 'import'; const S = ST.settings; if (!ST.imp) ST.imp = { rows: [], busy: false, newCos: new Set(), filter: 'all', limit: 150 };
  shell('import', `<div class="ph"><div><h1>Import old invoices</h1><div class="sub">Choose your <b>ALL CUSTOMERS</b> folder, then add the <b>DUBAI ALL CUSTOMERS</b> folder to the same list. Each customer sub-folder becomes one customer. Excel (.xlsx, .xls, .xlsm, every sheet) and PDF files are read. When the same invoice is there as Excel and PDF, or in both folders, it is imported once.</div></div></div>
  <div class="panel" style="padding:16px"><div class="drop"><b>${ST.imp.rows.length ? 'Add another folder or more files' : 'Choose a folder or files'}</b><span class="hint">Sub-folders are included. Nothing is saved until you press Import.</span>
  <div class="acts"><label class="btn pri">Choose folder<input type="file" id="impDir" webkitdirectory directory multiple hidden></label><label class="btn">Choose files<input type="file" id="impFiles" multiple accept=".xlsx,.xls,.xlsm,.pdf" hidden></label>${ST.imp.rows.length ? '<button class="btn danger" id="impClear">Clear the list</button>' : ''}</div>
  <div class="acts" style="margin-top:10px"><label class="chk" style="align-self:end"><input type="checkbox" id="impRefresh" ${ST.imp.refresh ? 'checked' : ''}><span>Refresh invoices already imported (adds their bank details)</span></label><label class="f" style="min-width:240px"><span>Company when the invoice does not print one</span><select id="impCo"><option value="">Decide from the folder (Dubai → SIAM)</option>${E.liveCoKeys(S).map(k => `<option value="${k}">${esc(S.co[k].short)}</option>`).join('')}</select></label></div></div>
  <div class="prog" id="impProg" hidden><i></i></div><div id="impStatus" class="hint">${esc(ST.imp.msg || '')}</div><div id="impTable"></div></div>`);
  const go = async files => { files = [...files].filter(f => /\.(xlsx|xlsm|xls|pdf)$/i.test(f.name) && !f.name.startsWith('~$')); if (!files.length) return toast('No Excel or PDF files found there.', true); await parseFiles(files); };
  $('#impDir').onchange = e => go(e.target.files); $('#impFiles').onchange = e => go(e.target.files);
  const c = $('#impClear'); if (c) c.onclick = () => { ST.imp = null; viewImport(); };
  $('#impRefresh').onchange = e => { ST.imp.refresh = e.target.checked; dedupe(); drawImport(); };
  drawImport();
}
async function parseFiles(files) {
  const st = $('#impStatus'), pg = $('#impProg'); pg.hidden = false; const bar = $('i', pg); ST.imp.busy = true;
  const pick = $('#impCo').value; const seenPaths = new Set(ST.imp.rows.map(r => r.path + '|' + r.sheet)); let i = 0, bad = 0, found = 0; const t0 = Date.now();
  let W = null; const fresh = () => { if (W) W.terminate(); W = new Worker('js/import-worker.js'); };
  const readOne = f => new Promise(res => { const id = Math.random().toString(36).slice(2); let done = false; const fin = v => { if (done) return; done = true; clearTimeout(to); res(v); };
    const to = setTimeout(() => fin({ ok: false, err: 'Took too long to read (over 60 seconds)', restart: true }), 60000);
    W.onmessage = e => { if (e.data && e.data.id === id) fin(e.data); }; W.onerror = ev => { ev.preventDefault(); fin({ ok: false, err: ev.message || 'Could not read', restart: true }); };
    W.postMessage({ id, file: f, name: f.name }); });
  fresh();
  try {
    for (const f of files) {
      i++; if (i > 1 && (i - 1) % 100 === 0) fresh();
      const path = f.webkitRelativePath || f.name; const pi = pathInfo(path); const ext = /\.pdf$/i.test(f.name) ? 'pdf' : 'xlsx';
      bar.style.width = (i / files.length * 100) + '%';
      if (i % 3 === 0 || i === files.length) { const left = Math.round((Date.now() - t0) / i * (files.length - i) / 1000); st.textContent = `Reading ${i} of ${files.length} · ${found} invoices so far${left > 5 ? ` · about ${left > 90 ? Math.round(left / 60) + ' min' : left + ' s'} left` : ''} · ${f.name}`; }
      if (f.size > 25e6) { bad++; ST.imp.rows.push({ path, file: pi.file, root: pi.root, book: bookOfRoot(pi.root, pi.dubai), sheet: '', ext, res: null, include: false, status: 'unread', note: 'File is too big (' + Math.round(f.size / 1e6) + ' MB) for an invoice' }); continue; }
      const out = await readOne(f);
      if (!out.ok) { bad++; if (out.restart) fresh(); ST.imp.rows.push({ path, file: pi.file, root: pi.root, book: bookOfRoot(pi.root, pi.dubai), sheet: '', ext, res: null, include: false, status: 'unread', note: 'Could not read this file' + (out.err ? ': ' + out.err : '') }); continue; }
      for (const { sheet, res: r } of out.out) {
        if (seenPaths.has(path + '|' + sheet)) continue; found++;
        let co = issuerToCo(r); let guessed = false; if (!co) { co = pick || (pi.dubai ? 'siam' : ''); guessed = !!co; }
        if (!r.inv.billTo.name && pi.cust) r.inv.billTo.name = pi.cust;
        const cust = pi.cust || r.inv.billTo.name; ST.imp.rows.push({ path, file: pi.file, root: pi.root, book: bookOfRoot(pi.root, pi.dubai), sheet, ext, res: r, co, guessed, cust, custKey: E.custKey(cust), include: false, status: 'ok' });
      }
    }
  } finally { if (W) W.terminate(); W = null; }
  ST.imp.busy = false; pg.hidden = true; dedupe();
  ST.imp.msg = `Read ${files.length} file${files.length === 1 ? '' : 's'} and found ${found} invoices${bad ? `; ${bad} files could not be read (see the Unreadable tab)` : ''}. Check the list, then import. You can add the other folder first.`; viewImport();
}
const IMPF = [['all', 'All'], ['ok', 'To import'], ['addbook', 'Add to other tab'], ['refresh', 'Refresh'], ['dup', 'Duplicates'], ['indb', 'Already in the system'], ['warn', 'Need a look'], ['template', 'No customer / lines'], ['unread', 'Unreadable']];
function drawImport() {
  const host = $('#impTable'); if (!host || !ST.imp) return; const rows = ST.imp.rows; if (!rows.length) { host.innerHTML = ''; return; } const S = ST.settings;
  const hasWarn = r => r.res && (r.res.warnings.length || r.guessed || !r.co);
  const inF = r => { const f = ST.imp.filter; return f === 'all' || (f === 'ok' ? r.include : f === 'warn' ? (r.include && hasWarn(r)) : r.status === f); };
  const cnt = k => rows.filter(r => k === 'all' || (k === 'ok' ? r.include : k === 'warn' ? (r.include && hasWarn(r)) : r.status === k)).length;
  const inc = rows.filter(r => r.include && r.res); const byCo = {}; inc.forEach(r => { const c = S.co[r.co]; const old = r.res.issuer && c && normCo(r.res.issuer) !== normCo(c.legal) && !c.archiveOnly; const lbl = (c ? c.short : r.co) + (old ? ' (old name)' : '') + (c && c.archiveOnly ? ' · other company' : ''); byCo[lbl] = (byCo[lbl] || 0) + 1; });
  const custs = new Set(inc.map(r => r.custKey)).size;
  const shown = rows.filter(inF); const page = shown.slice(0, ST.imp.limit);
  const coOpts = sel => `<option value="" ${!sel ? 'selected' : ''}>— choose —</option>` + E.coKeys(S).map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(S.co[k].short)}${S.co[k].archiveOnly ? ' (other)' : ''}</option>`).join('');
  const perBook = {}; inc.forEach(r => (r.books || [r.book]).forEach(b => perBook[b] = (perBook[b] || 0) + 1));
  host.innerHTML = `<div class="stats" style="padding:10px 0"><span>Will import <b>${inc.length}</b> invoices for <b>${custs}</b> customers</span>${Object.entries(perBook).map(([b, n]) => `<span>${esc(bookName(b))} <b>${n}</b></span>`).join('')}${Object.entries(byCo).map(([k, v]) => `<span>${esc(k)} <b>${v}</b></span>`).join('')}</div>
  <div class="acts" style="margin:0 0 10px"><button class="btn pri" id="impGo" ${inc.length && !ST.imp.busy ? '' : 'disabled'}>Import ${inc.length} invoice${inc.length === 1 ? '' : 's'}</button></div>
  <div class="tabs">${IMPF.map(([k, t]) => `<button data-if="${k}" aria-pressed="${ST.imp.filter === k}">${t} <b>${cnt(k)}</b></button>`).join('')}</div>
  <div class="scroll"><table class="tbl"><thead><tr><th></th><th>Customer folder · file</th><th>Company</th><th>Number</th><th>Date</th><th class="hm">Vehicles</th><th class="n">Total</th><th></th></tr></thead><tbody>${page.map(r => { const k = rows.indexOf(r); if (!r.res) return `<tr class="skip"><td></td><td colspan="7"><small>${esc(r.path)}</small><div class="wl">${esc(r.note)}</div></td></tr>`; const v = r.res.inv; const vs = v.items.filter(x => x.kind === 'vehicle'); const T = E.totals(v).total; const c = S.co[r.co]; const oldName = r.res.issuer && c && normCo(r.res.issuer) !== normCo(c.legal) ? r.res.issuer : ''; const w = [r.note, r.guessed ? 'Company taken from the folder' : '', r.dateFrom ? 'Date taken from the PDF copy' : '', ...r.res.warnings].filter(Boolean);
    return `<tr class="${r.include ? '' : 'skip'} ${w.length && r.include ? 'warnrow' : ''}"><td><input type="checkbox" data-inc="${k}" ${r.include ? 'checked' : ''} aria-label="Include"></td><td><span class="chip ${r.book === 'main' ? 'co' : 'issued'}" style="font-size:11px">${esc(bookName(r.book))}</span> <b>${esc(r.cust || v.billTo.name || '—')}</b><br><small>${esc(r.root ? r.root + ' / ' : '')}${esc(r.file)}${r.sheet && r.sheet !== 'PDF' ? ' · ' + esc(r.sheet) : ''}</small>${(r.also || []).length ? `<div class="hint" style="margin:2px 0 0">Also as: ${r.also.map(x => esc(x.split('/').pop())).join(', ')}</div>` : ''}${w.map(x => `<div class="wl">${esc(x)}</div>`).join('')}</td><td><select data-ico="${k}">${coOpts(r.co)}</select>${oldName ? `<br><small>${esc(oldName)}</small>` : ''}</td><td><input data-ino="${k}" value="${esc(v.no)}" style="height:34px;width:120px" class="mono"></td><td>${esc(ddmmyyyy(r.dateFrom || v.date))}</td><td class="hm">${vs.map(x => esc(E.vTitle(x))).join('<br>') || '—'}</td><td class="n">${esc(v.currency)} ${fmt(T, v.currency)}</td><td><button class="btn sm" data-prev="${k}">Preview</button></td></tr>`; }).join('')}</tbody></table></div>${shown.length > page.length ? `<div class="more"><button class="btn" id="impMore">Show more (${shown.length - page.length} left)</button></div>` : ''}`;
  host.onclick = async e => { const f = e.target.closest('[data-if]'); if (f) { ST.imp.filter = f.dataset.if; ST.imp.limit = 150; return drawImport(); } if (e.target.id === 'impMore') { ST.imp.limit += 300; return drawImport(); }
    const p = e.target.closest('[data-prev]'); if (p) { const inv = asImported(rows[+p.dataset.prev]); const b = openModal('Preview · ' + (inv.no || rows[+p.dataset.prev].file), '<div class="pages" id="mPages"></div>'); const h = $('#mPages', b); const s = Math.min(1, (h.clientWidth - 8) / E.PW); await E.renderInto(h, inv, s); } };
  host.onchange = e => { const t = e.target; if (t.dataset.inc != null) { const r = rows[+t.dataset.inc]; r.include = t.checked; r.userSet = true; drawImport(); } if (t.dataset.ico != null) { const r = rows[+t.dataset.ico]; r.co = t.value; r.guessed = false; r.userSet = false; dedupe(); drawImport(); } if (t.dataset.ino != null) { const r = rows[+t.dataset.ino]; r.res.inv.no = t.value.trim(); r.userSet = false; dedupe(); drawImport(); } };
  $('#impGo').onclick = runImport;
}
function asImported(r) { const v = E.fixInv(clone(r.res.inv), ST.settings); v.co = r.co || v.co; v.id = 'imp_' + E.hex(E.sha256(new TextEncoder().encode(r.key || r.path + r.sheet))).slice(0, 24); v.importKey = r.key; v.status = 'imported'; v.source = 'import'; v.issuerName = r.res.issuer || ''; v.customerKey = r.custKey; v.importFile = r.path; v.importSheet = r.sheet; v.importAlso = r.also || []; v.books = r.books || [r.book]; v.book = v.books[0]; if (r.dateFrom) v.date = r.dateFrom; if (!v.billTo.name) v.billTo.name = r.cust; v.bankId = ''; v.bankId2 = ''; v.stamp = false; return v; }
async function runImport() {
  const all = ST.imp.rows.filter(r => r.include && r.res && r.co); const adds = all.filter(r => r.status === 'addbook'); const refr = all.filter(r => r.status === 'refresh'); const rows = all.filter(r => r.status !== 'addbook' && r.status !== 'refresh'); if (!all.length) return; const btn = $('#impGo'); btn.disabled = true; const st = $('#impStatus');
  const invs = rows.map(asImported); const now = nowIso();
  const custs = new Map(); rows.forEach((r, i) => { const v = invs[i]; const k = r.custKey; if (!k) return; let c = custs.get(k); if (!c) custs.set(k, c = { name: r.cust || v.billTo.name, inv: v, n: 0, aliases: new Set(), books: new Set() }); c.n++; c.aliases.add(E.custKey(v.billTo.name)); (v.books || []).forEach(b => c.books.add(b)); if ((v.date || '') >= (c.inv.date || '')) c.inv = v; });
  const used = new Set(invs.map(v => v.co)); const S = ST.settings; ST.imp.newCos.forEach(k => { if (!used.has(k)) delete S.co[k]; });
  const ops = []; invs.forEach(v => ops.push(['inv', v])); adds.forEach(r => ops.push(['add', r])); refr.forEach(r => ops.push(['refresh', r])); custs.forEach((c, k) => ops.push(['cust', k, c])); adds.forEach(r => { if (!custs.has(r.custKey)) ops.push(['custbook', r.custKey, r.newBooks]); });
  try {
    if ([...used].some(k => ST.imp.newCos.has(k))) await F.setDoc(D('meta', 'settings'), clean(S));
    for (let i = 0; i < ops.length; i += 200) { const b = F.writeBatch(ST.db); for (const op of ops.slice(i, i + 200)) { if (op[0] === 'refresh') { const r = op[1]; const v = asImported(r); const old = ST.invoices.get(r.existing) || {}; v.id = r.existing; v.books = r.newBooks; v.book = v.books[0]; b.set(D('invoices', v.id), payloadOf({ ...v, createdBy: old.createdBy || ST.user.uid, createdByName: 'Imported', createdAt: old.createdAt || now, updatedAt: now, issuedAt: v.date || now })); } else if (op[0] === 'add') { b.set(D('invoices', op[1].existing), { books: op[1].newBooks, updatedAt: now }, { merge: true }); } else if (op[0] === 'custbook') { const prev = ST.customers.get(op[1]); if (op[1]) b.set(D('customers', op[1]), { books: [...new Set([...(prev && prev.books || []), ...op[2]])] }, { merge: true }); } else if (op[0] === 'inv') { const v = op[1]; b.set(D('invoices', v.id), payloadOf({ ...v, createdBy: ST.user.uid, createdByName: 'Imported', createdAt: now, updatedAt: now, issuedAt: v.date || now })); } else { const [, k, c] = op; const prev = ST.customers.get(k); const o = custFromInv(c.inv, prev, c.n); o.key = k; o.name = prev && prev.name ? prev.name : c.name; o.aliases = [...new Set([...(prev && prev.aliases || []), ...c.aliases])].filter(x => x && x !== k); o.books = [...new Set([...(prev && prev.books || []), ...c.books])]; b.set(D('customers', k), o, { merge: true }); } } await b.commit(); st.textContent = `Saving ${Math.min(i + 200, ops.length)} of ${ops.length}… keep this page open`; }
    logAct('import', `Imported ${invs.length} old invoices for ${custs.size} customers`); toast(`Imported ${invs.length} invoices for ${custs.size} customers${adds.length ? `; ${adds.length} added to the other tab` : ''}${refr.length ? `; ${refr.length} refreshed` : ''}`); ST.imp = null; ST.f = { q: '', co: '', status: 'imported', by: '', from: '', to: '' }; ST.book = 'all'; location.hash = '#/invoices';
  } catch (e) { toast('Import stopped: ' + errMsg(e), true); btn.disabled = false; }
}

/* ---------- staff (admin) ---------- */
function viewStaff() {
  ST.view = 'staff'; const me = ST.user.uid; const users = [...ST.users.values()].sort((a, b) => (a.role === 'admin' ? 0 : 1) - (b.role === 'admin' ? 0 : 1) || String(a.name).localeCompare(b.name));
  /* a person who put an e-mail on their login tells it with “who is online” */
  const mailOf = u => u.id === me ? AC.realMail(ST.user.email) : AC.realMail((ST.presence.get(u.id) || {}).email) || AC.realMail(u.email);
  const counts = {}; ST.invoices.forEach(i => { if (i.status !== 'imported') counts[i.createdBy] = (counts[i.createdBy] || 0) + 1; });
  shell('staff', `<div class="ph"><div><h1>Staff & logins</h1><div class="sub">Staff start fresh: they see only the invoices, enquiries and customers they made themselves, and the available cars without suppliers or buying prices. Admins see everything. Use <b>See what they see</b> to look through their eyes.</div></div></div>
  <div class="detail"><div class="dcard"><h3 style="margin-top:0">Add a login</h3><form id="nf" class="sgrid" style="padding:0"><label class="f w2"><span>Name</span><input name="n" required></label><label class="f w2"><span>E-mail (best) or a username</span><input name="u" required autocomplete="off" placeholder="name@example.com"></label><label class="f w2"><span>First password (at least 8 characters)</span><input name="p" type="text" minlength="8" required autocomplete="off"></label><label class="f w2"><span>Role</span><select name="r"><option value="staff">Staff</option><option value="admin">Admin</option></select></label><div class="w2"><button class="btn pri" type="submit">Create login</button></div></form><p class="hint">They choose their own password when they sign in for the first time. With an e-mail they can also reset it themselves later. Someone with only a username can add an e-mail in <b>My account</b>, next to Sign out.</p></div>
  <div class="panel"><div class="scroll"><table class="tbl"><thead><tr><th>Name</th><th>Sign-in</th><th>Role</th><th class="n">Invoices made</th><th>Last seen</th><th>Status</th><th></th></tr></thead><tbody>${users.map(u => `<tr><td><b>${esc(u.name || '—')}</b>${u.id === me ? ' <small>(you)</small>' : ''}</td><td class="mono"><small>${mailOf(u) ? esc(mailOf(u)) : `${esc(u.username || '')} <span class="chip draft" title="Cannot reset a forgotten password. They can add their e-mail in My account.">no e-mail</span>`}</small></td><td>${u.role === 'admin' ? 'Admin' : 'Staff'}</td><td class="n">${counts[u.id] || 0}</td><td>${isOnline(ST.presence.get(u.id)) ? '<span class="chip issued">Online</span>' : esc(ST.presence.get(u.id) ? agoTxt(ST.presence.get(u.id).lastSeen) : 'never')}</td><td>${u.active ? '<span class="chip issued">Active</span>' : '<span class="chip void">Off</span>'}</td><td>${u.id === me ? '' : `<div class="acts" style="margin:0">${u.role === 'admin' ? '' : `<button class="btn sm" data-pv="${esc(u.id)}">See what they see</button><button class="btn sm" data-uinv="${esc(u.id)}">Their invoices</button>`}<button class="btn sm" data-ur="${esc(u.id)}">${u.role === 'admin' ? 'Make staff' : 'Make admin'}</button><button class="btn sm ${u.active ? 'danger' : ''}" data-ua="${esc(u.id)}">${u.active ? 'Switch off' : 'Switch on'}</button></div>`}</td></tr>`).join('')}</tbody></table></div></div></div>`);
  $('#nf').onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target); const name = String(fd.get('n')).trim(), u = String(fd.get('u')).trim(), pw = String(fd.get('p')), role = String(fd.get('r')); const isEmail = u.includes('@'); if (!isEmail && !/^[a-z0-9._-]{3,30}$/i.test(u)) return toast('Username: 3–30 letters, numbers, dot, dash or underscore.', true); if (pw.length < 8) return toast('Password: at least 8 characters.', true);
    if (!isEmail && [...ST.users.values()].some(x => (x.username || '').toLowerCase() === u.toLowerCase())) return toast('That username is already taken.', true);
    const email = isEmail ? u.toLowerCase() : `${u.toLowerCase()}@${AC.LOGIN_DOMAIN}`; const b = $('#nf button'); b.disabled = true;
    let sec; try { sec = F.initializeApp(ST.cfg, 'sec' + Date.now()); const sa = F.getAuth(sec); if (ST.emu) F.connectAuthEmulator(sa, 'http://127.0.0.1:9099', { disableWarnings: true }); const cred = await F.createUserWithEmailAndPassword(sa, email, pw); await F.setDoc(D('users', cred.user.uid), { name, username: isEmail ? '' : u.toLowerCase(), email, role, active: true, tempPw: true, createdAt: nowIso(), createdBy: ST.user.uid }); await F.signOut(sa); logAct('staff', `Created a login for ${name}`); toast(`Login created. ${name} signs in with “${isEmail ? email : u.toLowerCase()}”.`); }
    catch (er) { toast(errMsg(er), true); b.disabled = false; } finally { if (sec) F.deleteApp(sec).catch(() => 0); } };
  $('#main').onclick = async e => { const pv = e.target.closest('[data-pv]'); if (pv) return pvStart(pv.dataset.pv); const ui = e.target.closest('[data-uinv]'); if (ui) { ST.f = { q: '', co: '', status: '', stage: '', by: ui.dataset.uinv, from: '', to: '' }; ST.book = 'all'; location.hash = '#/invoices'; return; } const r = e.target.closest('[data-ur]'), a = e.target.closest('[data-ua]'); try { if (r) { const u = ST.users.get(r.dataset.ur); await F.updateDoc(D('users', u.id), { role: u.role === 'admin' ? 'staff' : 'admin' }); } if (a) { const u = ST.users.get(a.dataset.ua); await F.updateDoc(D('users', u.id), { active: !u.active }); toast(u.active ? u.name + ' can no longer sign in' : u.name + ' can sign in again'); } } catch (er) { toast(errMsg(er), true); } };
}

/* ---------- settings (admin) ---------- */
let saveSetT; function saveSettings() { clearTimeout(saveSetT); saveSetT = setTimeout(async () => { try { const s = clean(ST.settings); await F.setDoc(D('meta', 'settings'), s); await F.setDoc(D('meta', 'public'), { co: Object.fromEntries(E.coKeys(s).map(k => [k, { legal: s.co[k].legal, short: s.co[k].short, phone: s.co[k].phone, email: s.co[k].email, color: s.co[k].color, accent: s.co[k].accent }])) }); const l = $('#setSaved'); if (l) l.textContent = 'All changes saved'; } catch (e) { toast('Settings not saved: ' + errMsg(e), true); } }, 700); const l = $('#setSaved'); if (l) l.textContent = 'Saving…'; }
async function viewSettings() {
  ST.view = 'settings'; const S = ST.settings; const keys = E.coKeys(S); if (!ST.setTab) ST.setTab = keys[0]; const tab = ST.setTab;
  const tabs = [...keys.map(k => [k, (S.co[k].short || k) + (S.co[k].archiveOnly ? ' (other)' : '')]), ['fx', 'Exchange rates'], ['numbering', 'Numbering & QR'], ['security', 'Security'], ['notes', 'Notes'], ['backup', 'Backup']];
  let body = '';
  if (S.co[tab]) { const c = S.co[tab], p = 'co.' + tab; const SF = (l, k, o = {}) => `<label class="f ${o.cls || ''}"><span>${l}</span>${o.ta ? `<textarea data-s="${p}.${k}" rows="${o.rows || 2}">${esc(c[k])}</textarea>` : `<input data-s="${p}.${k}" type="${o.type || 'text'}" value="${esc(c[k])}">`}</label>`;
    body = `<div class="sgrid">${SF('Legal name (as on licence)', 'legal', { cls: 'w2' })}${SF('Address', 'addr', { ta: 1, cls: 'w2' })}${SF('Phone', 'phone')}${SF('E-mail', 'email')}${SF('Website', 'web')}${SF('Short name (menus & footer)', 'short')}${SF('Extra contact line (WhatsApp, Facebook…)', 'contact2', { cls: 'w2' })}
    ${SF('Tax label', 'taxLabel')}${SF('Tax ID / TRN', 'taxId')}${SF('Registration / licence no.', 'reg')}${SF('Number prefix', 'prefix')}
    ${SF('Main colour', 'color', { type: 'color' })}${SF('Accent colour', 'accent', { type: 'color' })}${SF('Monogram in watermark', 'mono')}${SF('City line in seal', 'city')}
    ${SF('Other names on old invoices (one per line)', 'aliases', { ta: 1, cls: 'w2', rows: 3 })}<label class="chk w2"><input type="checkbox" data-arch="${tab}" ${c.archiveOnly ? '' : 'checked'}><span>Use this company for new invoices</span></label>${SF('Country (bank charges note)', 'country')}${SF('Governing law', 'jurisdiction')}${SF('Default loading country', 'fobCountry')}${SF('Default port of loading', 'fob')}${SF('Default prepared by', 'preparedBy')}${SF('Signatory title', 'signatory')}${SF('Exchange-rate currency', 'fxCur')}<label class="f"><span>Default book for new invoices</span><select data-s="${p}.book">${BOOKS().map(b => `<option value="${esc(b.id)}" ${c.book === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>
    <h3>Logo and stamp</h3><div class="w2 imgrow"><span style="width:60px;font-weight:600">Logo</span>${assetSrc(c.logo) ? `<img src="${esc(assetSrc(c.logo))}" alt="">` : '<span class="hint">Using the generated seal emblem</span>'}<label class="btn sm">Upload<input type="file" accept="image/*" data-up="${p}.logo" hidden></label>${c.logo ? `<button class="btn sm" data-clr="${p}.logo">Use emblem</button>` : ''}</div>
    <div class="w2 imgrow"><span style="width:60px;font-weight:600">Stamp</span>${assetSrc(c.stamp) ? `<img src="${esc(assetSrc(c.stamp))}" alt="">` : '<span class="hint">None</span>'}<label class="btn sm">Upload<input type="file" accept="image/png,image/*" data-up="${p}.stamp" hidden></label>${c.stamp ? `<button class="btn sm" data-clr="${p}.stamp">Remove</button>` : ''}</div>
    <h3>Bank accounts</h3>${c.banks.map((b, i) => { const BF = (l, k, cls = '') => `<label class="f ${cls}"><span>${l}</span><input data-s="${p}.banks.${i}.${k}" value="${esc(b[k])}"></label>`; return `<div class="bankcard">${BF('Label (for the picker)', 'label')}<label class="chk" style="align-self:end"><input type="radio" name="defbank" data-defbank="${esc(b.id)}" ${c.bank === b.id ? 'checked' : ''}><span>Default account</span></label>${BF('Bank', 'bank', 'w2')}${BF('Branch', 'branch')}${BF('Account type / currency', 'type')}${BF('Account name', 'name', 'w2')}${BF('Account no.', 'acc')}${BF('IBAN', 'iban')}${BF('SWIFT / BIC', 'swift')}${BF('Other line', 'extra')}${BF('Bank address', 'addr', 'w2')}<div class="w2"><button class="btn sm danger" data-bdel="${i}">Remove this account</button></div></div>`; }).join('')}
    <div class="w2"><button class="btn sm" id="badd">+ Add bank account</button></div></div>`; }
  else if (tab === 'fx') body = `<div class="sgrid"><p class="w2" style="margin:0">How many of each currency make 1 US dollar. Used for payments and costs in another currency, profit, and the dashboard totals. Update them when the rate moves.</p>${Object.keys(E.CUR).map(c => `<label class="f"><span>${c} per 1 USD</span><input type="number" step="any" data-s="fx.${c}" value="${esc((S.fx || {})[c] ?? E.FX0[c] ?? '')}" ${c === 'USD' ? 'disabled' : ''}></label>`).join('')}</div>`;
  else if (tab === 'numbering') {
    const year = today().slice(0, 4); let counters = {}; try { const snap = await F.getDocs(F.collection(ST.db, 'counters')); snap.forEach(d => counters[d.id] = d.data().n || 0); } catch (e) { }
    body = `<div class="sgrid"><label class="f w2"><span>Number pattern</span><input data-s="numbering" value="${esc(S.numbering)}"></label><p class="hint w2">{P} company prefix · {T} type (PI, CI, SI, TI, QT) · {YYYY} or {YY} year · {N4} running number with 4 digits ({N3}, {N5}…). Example now: <b class="mono">${esc(E.formatNo(S.numbering, { P: S.co[keys[0]].prefix, T: 'PI', YYYY: year, N: 1 }))}</b>. Each company, type and year counts on its own.</p>
    <h3>Customer books</h3>${BOOKS().map((b, i) => `<label class="f"><span>Name of book ${i + 1}</span><input data-s="books.${i}.name" value="${esc(b.name)}"></label>`).join('')}<p class="hint w2">Invoices and customers are kept in these two books and shown on separate tabs, like your two folders.</p>
    <label class="f w2"><span>Public address (QR codes and shared links)</span><input data-s="verifyUrl" value="${esc(S.verifyUrl)}" placeholder="https://invoice.siamintl.ae/"></label><p class="hint w2">The QR on every issued invoice opens this address. Use your own domain once it is set up, e.g. https://cars.siamintl.ae/</p>
    <h3>Next numbers for ${year}</h3>${keys.map(k => Object.keys(E.DOCS).map(t => { const id = `${k}_${t}_${year}`; return `<label class="f"><span>${esc(S.co[k].short)} · ${esc(E.DOCS[t].t)} — next</span><input type="number" min="1" data-ctr="${id}" data-co="${k}" data-t="${t}" value="${(counters[id] || 0) + 1}"></label>`; }).join('')).join('')}
    <p class="hint w2">Changing a next number takes effect straight away. Use it to continue from your old numbering.</p></div>`; }
  else if (tab === 'security') body = `<div class="sgrid"><p class="w2" style="margin:0">The passphrase signs every invoice. Each security code, seal and dot pattern comes from the invoice's number, date, buyer, total, VINs and lines together with this passphrase, and is registered for the public QR check.</p><ul class="hint w2" style="font-size:14px"><li>Set it once. If you change it later, old invoices still verify through the QR check, which reads the register.</li><li>Staff never type it; the app uses it when they press Issue.</li></ul>
    <label class="f"><span>Passphrase</span><input type="password" id="skey" placeholder="${ST.secret ? '•••••••• (already set)' : 'At least 12 characters'}" autocomplete="new-password"></label><label class="f"><span>Type it again</span><input type="password" id="skey2" autocomplete="new-password"></label>
    <div class="w2 imgrow"><button class="btn pri" id="ksave">Save passphrase</button>${ST.secret ? `<span>Key check <span class="fp">${esc(ST.secretFp)}</span></span>` : ''}</div></div>`;
  else if (tab === 'notes') body = `<div class="sgrid"><p class="hint w2" style="margin:0">Placeholders: {company} {phone} {email} {currency} {incoterm} {country} {jurisdiction} {validity} {doc} {fx}. Ticked notes print on new invoices by default.</p>${S.notes.map((n, i) => `<div class="bankcard"><label class="f"><span>Title</span><input data-s="notes.${i}.t" value="${esc(n.t)}"></label><label class="chk" style="align-self:end"><input type="checkbox" data-sc="notes.${i}.d" ${n.d ? 'checked' : ''}><span>On by default</span></label><label class="f w2"><span>Wording</span><textarea data-s="notes.${i}.x" rows="3">${esc(n.x)}</textarea></label><div class="w2"><button class="btn sm danger" data-ndel="${i}">Delete note</button></div></div>`).join('')}<div class="w2 imgrow"><button class="btn sm" id="nadd">+ Add note</button><button class="btn sm" id="nreset">Restore standard notes</button></div></div>`;
  else body = `<div class="sgrid"><p class="w2" style="margin:0">Download everything in the database: settings, customers and every invoice. Keep a copy somewhere safe now and then.</p><div class="w2 imgrow"><button class="btn pri" id="bJson">Download full backup (.json)</button><button class="btn" id="bCsv">Download invoice list (.csv)</button><button class="btn" id="bCust">Download customers (.csv)</button></div></div>`;
  shell('settings', `<div class="ph"><div><h1>Settings</h1><div class="sub" id="setSaved">Changes save automatically.</div></div></div><div class="tabs">${tabs.map(t => `<button data-tab="${t[0]}" aria-pressed="${t[0] === tab}">${esc(t[1])}</button>`).join('')}</div><div class="panel" id="setBody">${body}</div>`);
  const mb = $('#main');
  mb.oninput = e => { const t = e.target; if (t.dataset.s) { setP(ST.settings, t.dataset.s, t.value); applySettings(); saveSettings(); } if (t.dataset.sc) { setP(ST.settings, t.dataset.sc, t.checked ? 1 : 0); saveSettings(); } if (t.dataset.defbank) { ST.settings.co[tab].bank = t.dataset.defbank; saveSettings(); } if (t.dataset.arch) { ST.settings.co[t.dataset.arch].archiveOnly = !t.checked; if (t.checked && !ST.settings.co[t.dataset.arch].prefix) ST.settings.co[t.dataset.arch].prefix = t.dataset.arch.replace(/^x-/, '').slice(0, 3).toUpperCase(); saveSettings(); } };
  mb.onchange = async e => { const t = e.target;
    if (t.dataset.ctr) { const n = Math.max(1, parseInt(t.value) || 1) - 1; try { await F.setDoc(D('counters', t.dataset.ctr), { n, co: t.dataset.co, type: t.dataset.t, year: t.dataset.ctr.split('_')[2] }, { merge: true }); toast('Next number set'); } catch (er) { toast(errMsg(er), true); } }
    if (t.dataset.up) { const f = t.files[0]; if (!f) return; const img = new Image(); img.onload = async () => { const k = Math.min(1, 700 / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); const data = cv.toDataURL('image/png'); const id = t.dataset.up.replace(/\./g, '_') + '_' + Date.now().toString(36); try { await F.setDoc(D('assets', id), { data, at: nowIso() }); ST.assets.set(id, data); setP(ST.settings, t.dataset.up, 'doc:' + id); applySettings(); saveSettings(); viewSettings(); } catch (er) { toast(errMsg(er), true); } URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(f); } };
  mb.onclick = async e => { const t = e.target; const c = ST.settings.co[tab];
    if (t.dataset.tab) { ST.setTab = t.dataset.tab; return viewSettings(); }
    if (t.dataset.clr) { setP(ST.settings, t.dataset.clr, ''); applySettings(); saveSettings(); return viewSettings(); }
    if (t.dataset.bdel != null) { if (!await confirmBox('Remove this bank account from the settings? Issued invoices keep what they printed.', 'Remove', true)) return; c.banks.splice(+t.dataset.bdel, 1); saveSettings(); return viewSettings(); }
    if (t.id === 'badd') { c.banks.push({ id: uid(), label: 'New account', bank: '', branch: '', name: c.legal, type: '', acc: '', iban: '', swift: '', addr: '', extra: '' }); saveSettings(); return viewSettings(); }
    if (t.dataset.ndel != null) { ST.settings.notes.splice(+t.dataset.ndel, 1); saveSettings(); return viewSettings(); }
    if (t.id === 'nadd') { ST.settings.notes.push({ id: uid(), t: 'New note', x: '', d: 1 }); saveSettings(); return viewSettings(); }
    if (t.id === 'nreset') { if (!await confirmBox('Replace all notes with the standard wording?', 'Restore')) return; ST.settings.notes = E.NOTES.map(n => ({ ...n })); saveSettings(); return viewSettings(); }
    if (t.id === 'ksave') { const a = $('#skey').value, b = $('#skey2').value; if (a.length < 12) return toast('Use at least 12 characters.', true); if (a !== b) return toast('The two entries do not match.', true); if (ST.secret && !await confirmBox('Replace the current passphrase? Already issued invoices keep verifying through the QR register.', 'Replace')) return; try { await F.setDoc(D('meta', 'secret'), { key: a, fp: E.keyFp(a), setAt: nowIso(), by: ST.user.uid }); ST.secret = a; ST.secretFp = E.keyFp(a); toast('Passphrase saved'); viewSettings(); } catch (er) { toast(errMsg(er), true); } return; }
    if (t.id === 'bJson') { download(`siam-cars-backup-${today()}.json`, JSON.stringify({ app: 'siam-cars', exported: nowIso(), settings: ST.settings, customers: [...ST.customers.values()], invoices: [...ST.invoices.values()].map(i => ({ ...i, _s: undefined })) }, null, 1)); return; }
    if (t.id === 'bCsv') { const L = [['Company', 'Type', 'Number', 'Date', 'Status', 'Buyer', 'Country', 'Currency', 'Total', 'Vehicles', 'VINs', 'Made by', 'Security code']].concat([...ST.invoices.values()].sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(i => [i.co, i.type, i.no, i.date, i.status, i.billTo?.name, i.billTo?.country, i.currency, i.total ?? E.totals(i).total, (i.items || []).filter(x => x.kind === 'vehicle').map(v => E.vTitle(v)).join(' / '), E.vinsOf(i).join(' '), i.createdByName, i.code])); download(`siam-cars-invoices-${today()}.csv`, csv(L), 'text/csv'); return; }
    if (t.id === 'bCust') { const L = [['Name', 'Company', 'Country', 'Phone', 'E-mail', 'Address', 'Invoices', 'Last invoice', 'Last date']].concat([...ST.customers.values()].map(c => [c.name, c.company, c.country, c.phone, c.email, c.addr, c.count, c.lastNo, c.lastDate])); download(`siam-cars-customers-${today()}.csv`, csv(L), 'text/csv'); }
  };
}
const csv = L => '﻿' + L.map(x => x.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
function download(name, text, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

/* ---------- public verify ---------- */

/* ---------- activity (admin) ---------- */
const AKIND = { signin: 'Signed in', signout: 'Signed out', draft: 'Drafts', issue: 'Issued invoices', void: 'Voided', delete: 'Deleted', unlock: 'Unlocked', deal: 'Payments & deals', share: 'Sent / shared', enquiry: 'Enquiries', customer: 'Customers', staff: 'Logins', import: 'Imports' };
const agoTxt = iso => { const m = Math.floor((Date.now() - Date.parse(iso || 0)) / 60000); if (!iso || isNaN(m)) return 'never'; if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.floor(m / 60); if (h < 24) return h + ' h ago'; const d = Math.floor(h / 24); return d === 1 ? 'yesterday' : d + ' days ago'; };
const isOnline = p => p && p.online !== false && Date.now() - Date.parse(p.lastSeen || 0) < 3 * 60000;
const tLocal = iso => { try { return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
const dLocal = iso => { const d = new Date(iso); const k = d.toLocaleDateString('en-GB'); const t = new Date(), y = new Date(Date.now() - 864e5); return k === t.toLocaleDateString('en-GB') ? 'Today' : k === y.toLocaleDateString('en-GB') ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }); };
let actTimer = null;
function viewActivity() {
  ST.view = 'activity'; const f = ST.actF; const users = [...ST.users.values()].sort((a, b) => String(a.name).localeCompare(b.name));
  shell('activity', `<div class="ph"><div><h1>Activity</h1><div class="sub">Who is using the portal right now, and what everyone did. Times are your local time.</div></div></div>
  <div id="actOnline"></div>
  <div class="panel" style="margin-top:16px"><div class="filters"><select id="afBy"><option value="">Everyone</option>${users.map(u => `<option value="${esc(u.id)}" ${f.by === u.id ? 'selected' : ''}>${esc(u.name || u.username || u.email)}</option>`).join('')}</select><select id="afKind"><option value="">All actions</option>${Object.entries(AKIND).map(([k, v]) => `<option value="${k}" ${f.kind === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div><div id="actLog"></div></div>`);
  $('#afBy').onchange = e => { f.by = e.target.value; drawActivity(); }; $('#afKind').onchange = e => { f.kind = e.target.value; drawActivity(); };
  clearInterval(actTimer); actTimer = setInterval(() => { if (ST.view !== 'activity') return clearInterval(actTimer); drawActivity(); }, 30000);
  drawActivity();
}
function drawActivity() {
  const on = $('#actOnline'), lg = $('#actLog'); if (!on || !lg) return; const f = ST.actF;
  const ppl = [...ST.users.values()].map(u => ({ u, p: ST.presence.get(u.id) })).sort((a, b) => (isOnline(b.p) - isOnline(a.p)) || String((b.p || {}).lastSeen || '').localeCompare(String((a.p || {}).lastSeen || '')));
  const online = ppl.filter(x => isOnline(x.p));
  on.innerHTML = `<h2 class="acth">Online now <span class="cnt">${online.length}</span></h2>${online.length ? `<div class="onlinegrid">${online.map(({ u, p }) => `<div class="oncard"><div class="onhd"><i class="dot"></i><b>${esc(u.name || u.username)}</b><span class="chip">${u.role === 'admin' ? 'Admin' : 'Staff'}</span></div><div class="ondo">${esc(p.doing || '')}</div><small>${esc(p.device || '')} · ${esc(agoTxt(p.lastSeen))}</small></div>`).join('')}</div>` : '<p class="hint">Nobody has the portal open right now.</p>'}
  <details class="everyone"><summary>Everyone · last seen</summary><div class="scroll"><table class="tbl"><thead><tr><th>Name</th><th>Last seen</th><th>Was doing</th><th>Device</th></tr></thead><tbody>${ppl.map(({ u, p }) => `<tr><td><b>${esc(u.name || u.username)}</b>${u.active ? '' : ' <small>(switched off)</small>'}</td><td>${isOnline(p) ? '<span class="chip issued">Online</span>' : esc(p ? agoTxt(p.lastSeen) : 'never')}</td><td>${esc((p || {}).doing || '')}</td><td><small>${esc((p || {}).device || '')}</small></td></tr>`).join('')}</tbody></table></div></details>`;
  const rows = [...ST.acts.values()].filter(a => (!f.by || a.uid === f.by) && (!f.kind || a.kind === f.kind)).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (!rows.length) { lg.innerHTML = `<div class="empty"><b>No activity yet</b>Actions appear here as people sign in, make drafts, issue and send invoices.</div>`; return; }
  let day = '', html = '';
  for (const a of rows.slice(0, 500)) { const d = dLocal(a.at); if (d !== day) { day = d; html += `<div class="actday">${esc(d)}</div>`; } const linkable = a.ref && ST.invoices.has(a.ref);
    html += `<div class="actrow"><span class="t mono">${esc(tLocal(a.at))}</span><span class="who"><b>${esc(a.name || '')}</b></span><span class="what">${linkable ? `<a href="#/inv/${esc(a.ref)}">${esc(a.text)}</a>` : esc(a.text)}<small>${esc(AKIND[a.kind] || a.kind)}${a.device ? ' · ' + esc(a.device) : ''}</small></span></div>`; }
  lg.innerHTML = `<div class="stats"><span><b>${rows.length}</b> actions</span><span>showing the latest 600 overall</span></div><div class="actlist">${html}</div>`;
}

async function viewVerify(code) {
  const backTo = ST.prof ? (ST.prevHash && !/^#\/v(\/|$)/.test(ST.prevHash) ? ST.prevHash : '#/home') : '#/';
  const vback = `<a class="vback" href="${esc(backTo)}">← ${ST.prof ? 'Back' : 'Sign in'}</a>`;
  ST.view = 'verify'; const back = ST.prof ? '<a class="linkbtn" href="#/invoices" style="color:#c9ccd2">← Back to SIAM Invoice Portal</a>' : '';
  const id = String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (!id) { root().innerHTML = `${vback}<div class="vpage"><div class="vcard"><div class="vtop"><div class="who">Document check</div><div class="res"><span>Is this invoice genuine?</span></div></div><div class="vbody"><p style="margin-top:0">Scan the QR code on the invoice with your phone camera, or type the security code printed on it.</p><form id="vf" class="imgrow"><input id="vcode" class="mono" placeholder="XXXX-XXXX-XXXX" style="flex:1;min-width:200px;text-transform:uppercase" autocomplete="off"><button class="btn pri">Check</button></form><div class="vfoot">${back}</div></div></div></div>`; $('#vf').onsubmit = e => { e.preventDefault(); location.hash = '#/v/' + $('#vcode').value.trim(); }; return; }
  root().innerHTML = `${vback}<div class="vpage"><div class="vcard"><div class="vbody">Checking…</div></div></div>`;
  let v = null, pub = null; try { const [a, b] = await Promise.all([F.getDoc(D('verify', id)), F.getDoc(D('meta', 'public')).catch(() => null)]); v = a.exists() ? a.data() : null; pub = b && b.exists() ? b.data() : null; } catch (e) { console.warn(e); }
  const co = v && pub && pub.co ? pub.co[v.co] || {} : {}; const color = E.safeColor(co.color, '#121417');
  if (!v) { root().innerHTML = `${vback}<div class="vpage"><div class="vcard"><div class="vtop" style="--c:#121417"><div class="who">Document check</div><div class="res bad"><i>✕</i><span>Not found</span></div></div><div class="vbody"><p style="margin-top:0">No invoice with the code <b class="mono">${esc(id.replace(/(.{4})(?=.)/g, '$1-'))}</b> is registered. Do not pay against this document. Contact the seller by phone using a number you already know.</p><div class="vfoot"><a class="linkbtn" href="#/v/">Check another code</a> ${back}</div></div></div></div>`; return; }
  const ok = v.status === 'issued'; const label = ok ? 'Genuine invoice' : v.status === 'void' ? 'This invoice is VOID' : 'Replaced by a newer version';
  const raw = E.unhex(v.seal || '');
  root().innerHTML = `${vback}<div class="vpage"><div class="vcard" style="--c:${color}"><div class="vtop"><div class="who">${esc(v.legal || co.legal || '')}</div><div class="res ${ok ? 'ok' : 'bad'}"><i>${ok ? '✓' : '!'}</i><span>${label}</span></div></div><div class="vbody">
  <div class="kv"><b>Document</b><span>${esc((E.DOCS[v.type] || {}).t || v.type)} <b class="mono" style="color:var(--ink)">${esc(v.no)}</b></span><b>Date</b><span>${esc(ddmmyyyy(v.date))}</span><b>Buyer</b><span>${esc(v.buyer || '—')}</span><b>Total</b><span><b style="color:var(--ink)">${esc(v.cur)} ${fmt(v.total, v.cur)}</b> ${esc(v.incoterm || '')} ${esc(v.place || '')}</span>${(v.vehicles || []).length ? `<b>Vehicles</b><span>${v.vehicles.map(esc).join('<br>')}</span>` : ''}${(v.vins || []).length ? `<b>VIN</b><span class="mono">${v.vins.map(esc).join('<br>')}</span>` : ''}<b>Security code</b><span class="mono">${esc(v.code)}</span></div>
  ${ok && (v.banks || []).length ? `<div class="vbank"><h4>Pay only to ${v.banks.length > 1 ? 'these accounts' : 'this account'}</h4>${v.banks.map(b => `<div style="margin-bottom:6px"><b>${esc(b.bank)}</b>${b.label ? ` <small>· ${esc(b.label)}</small>` : ''}<br>${esc(b.name)}<br><span class="mono">${esc(b.iban || b.acc)}</span>${b.swift ? ` <span class="mono">· ${esc(b.swift)}</span>` : ''}</div>`).join('')}<small>If anyone asks you to pay to a different account, do not pay and call ${esc(co.phone || 'the seller')}.</small></div>` : ''}
  ${!ok ? `<p style="color:var(--bad);font-weight:600">${v.status === 'void' ? 'This invoice was cancelled by the seller. Do not pay against it.' : 'The seller changed this invoice and issued it again with a new code. Ask the seller for the current version.'}</p>` : ''}
  <div class="vseal">${E.sealSVG(raw, 'big')}<div><b>Seal and dot pattern on the genuine paper</b><br>${E.dotsSVG(raw, 'dots', 'width:100%;max-width:200px;height:auto;aspect-ratio:200/14;display:block;margin-top:6px')}<small class="hint">The seal and dots on your copy must look exactly like these.</small></div></div>
  <div class="vfoot">${co.phone ? 'Questions: ' + esc(co.phone) + (co.email ? ' · ' + esc(co.email) : '') + '<br>' : ''}<a class="linkbtn" href="#/v/">Check another code</a> ${back}</div></div></div></div>`;
}

initInline({ ST, dirty: () => dirty(), renderEditor: () => renderEditor(), preview: () => preview() });
initShare({ ST, F, logAct: (...x) => logAct(...x), loadScript: (...x) => loadScript(...x), toast, openModal, errMsg, clean, assetSrc, printInv, verifyBase });
window.SC = { ST, E, printInv };
if (!window.__noBoot) { window.__booted = 1; boot(); }
