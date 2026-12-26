/* SIAM Invoice Portal — my account: add or change your e-mail, change your password, choose your own at the first sign-in.

   A login made with a username has an address nobody can receive mail at (username@…). Putting a real
   e-mail on it keeps the same login: invoices, customers and the Hisaab link stay. Google only lets the
   owner of the new address do that, by pressing a link it sends there. From then on the person signs
   in with the e-mail, and "Forgot password" works for them. */
import * as E from './engine.js';
const { $, esc } = E;
let C, ST, F;
export function initAccount(ctx) { C = ctx; ST = ctx.ST; F = ctx.F; }

/* new username logins use the company's own domain; the first ones used an address on a domain that is not ours */
export const LOGIN_DOMAIN = 'users.siamintl.ae', OLD_DOMAIN = 'users.siamcars.app';
export const realMail = m => { m = String(m || ''); return !m.includes('@') || m.endsWith('@' + LOGIN_DOMAIN) || m.endsWith('@' + OLD_DOMAIN) ? '' : m; };
const okMail = m => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m);
const wrong = e => /wrong-password|invalid-credential|user-not-found|invalid-login/.test((e && e.code) || '');

/* a username may be on either domain */
export async function signIn(name, pw) {
  const u = String(name).trim(); if (u.includes('@')) return F.signInWithEmailAndPassword(ST.auth, u, pw);
  try { return await F.signInWithEmailAndPassword(ST.auth, `${u.toLowerCase()}@${LOGIN_DOMAIN}`, pw); }
  catch (e) { if (!wrong(e)) throw e; }
  try { return await F.signInWithEmailAndPassword(ST.auth, `${u.toLowerCase()}@${OLD_DOMAIN}`, pw); }
  catch (e) { if (wrong(e)) throw new Error('Wrong username or password. If you have added your e-mail to your login, sign in with the e-mail.'); throw e; }
}
/* the two things the bundled Firebase library has no function for */
async function api(method, body) {
  const r = await fetch(`${ST.emu ? 'http://127.0.0.1:9099/' : 'https://'}identitytoolkit.googleapis.com/v1/accounts:${method}?key=${encodeURIComponent(ST.cfg.apiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error('No connection. Check the internet and try again.'); });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && j.error.message) || 'Something went wrong.'); return j;
}
const mailErr = e => { const m = String((e && e.message) || ''); return /EMAIL_EXISTS/.test(m) ? 'Another login already uses that e-mail.' : /INVALID_NEW_EMAIL|INVALID_EMAIL|MISSING_NEW_EMAIL/.test(m) ? 'That e-mail address is not valid.' : /TOO_MANY|QUOTA/.test(m) ? 'Too many attempts. Wait a few minutes and try again.' : /TOKEN_EXPIRED|INVALID_ID_TOKEN|CREDENTIAL_TOO_OLD|USER_NOT_FOUND/.test(m) ? 'Your sign-in has ended. Sign out, sign in again and retry.' : /OPERATION_NOT_ALLOWED/.test(m) ? 'Google does not allow this change for the portal yet. Tell the admin.' : C.errMsg(e); };
async function confirmMe(pw) { try { await F.reauthenticateWithCredential(ST.auth.currentUser, F.EmailAuthProvider.credential(ST.auth.currentUser.email, pw)); } catch (e) { throw wrong(e) ? new Error('The current password is not right.') : e; } }

const pwField = (name, label, ac) => `<label class="f"><span>${label}</span><span class="pwrow"><input name="${name}" type="password" autocomplete="${ac}" autocapitalize="none" autocorrect="off" spellcheck="false" required ${ac === 'new-password' ? 'minlength="8"' : ''}><button type="button" class="btn sm" data-show>Show</button></span></label>`;
const showBtns = box => box.addEventListener('click', e => { const b = e.target.closest('[data-show]'); if (!b) return; const i = b.previousElementSibling, on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; });
const busy = async (b, f) => { const t = b.textContent; b.disabled = true; b.textContent = 'One moment…'; try { await f(); } catch (e) { C.toast(mailErr(e), true); } finally { b.disabled = false; b.textContent = t; } };

/* ------------------------------------------------------------- My account */
export function myAccount() {
  if (ST.pv || !ST.auth.currentUser) return; const mail = realMail(ST.auth.currentUser.email), name = ST.auth.currentUser.email.split('@')[0];
  const b = C.openModal('My account', `<div class="acc">
    <section class="panel"><h3>E-mail</h3><p>${mail ? `You sign in with <b>${esc(mail)}</b>. If you forget your password, press “Forgot password” on the sign-in page.` : `You sign in with the username <b>${esc(name)}</b>. Add your e-mail so you can reset a forgotten password yourself.`}</p>
      <form id="acM"><label class="f"><span>${mail ? 'New e-mail' : 'Your e-mail'}</span><input name="m" type="email" autocomplete="email" autocapitalize="none" required></label>${pwField('p', 'Current password', 'current-password')}<div><button class="btn ${mail ? '' : 'pri'}" type="submit">Send the confirmation link</button></div></form></section>
    <section class="panel"><h3>Password</h3><form id="acP"><input type="text" autocomplete="username" value="${esc(mail || name)}" hidden>${pwField('p', 'Current password', 'current-password')}${pwField('n', 'New password (at least 8 characters)', 'new-password')}<div><button class="btn" type="submit">Change password</button></div></form></section></div>`, false);
  const f = $('.acc', b); showBtns(f);
  $('#acM', f).onsubmit = e => { e.preventDefault(); const fm = e.target, m = fm.m.value.trim().toLowerCase(); if (!okMail(m) || !realMail(m)) return C.toast('Type a real e-mail address.', true); if (m === mail.toLowerCase()) return C.toast('That is already your e-mail.', true);
    busy(fm.querySelector('[type=submit]'), async () => { await confirmMe(fm.p.value); await api('sendOobCode', { requestType: 'VERIFY_AND_CHANGE_EMAIL', idToken: await ST.auth.currentUser.getIdToken(true), newEmail: m }); C.logAct('account', 'Asked to use an e-mail for signing in');
      fm.outerHTML = `<div class="accok"><b>Now open your e-mail</b><p>We sent a link to <b>${esc(m)}</b>. Press it to finish. Look in Spam too. If nothing comes, check the address, or another login may already use it.</p><p>Nothing changes until you press the link. After that, sign in with the e-mail${mail ? '' : ` instead of “${esc(name)}”`}. The password stays the same.</p></div>`; }); };
  $('#acP', f).onsubmit = e => { e.preventDefault(); const fm = e.target, n = fm.n.value; if (n.length < 8) return C.toast('New password: at least 8 characters.', true); if (n === fm.p.value) return C.toast('Choose a password different from the current one.', true);
    busy(fm.querySelector('[type=submit]'), async () => { await confirmMe(fm.p.value); await F.updatePassword(ST.auth.currentUser, n); C.logAct('account', 'Changed their password'); C.closeModal(); C.toast('Password changed. Other devices have to sign in again.'); }); };
}

/* ------------------------------------- the first sign-in: your own password
   A login the admin made is marked "tempPw". Google remembers when a password was last changed, so the
   question stops by itself once the person chose one, here or through a reset e-mail. */
const KEY = u => 'sc.ownpw.' + u.uid;
export async function mustChoose(u, prof) {
  if (!prof || !prof.tempPw) return false; try { if (localStorage.getItem(KEY(u))) return false; } catch (e) { }
  try { const x = ((await api('lookup', { idToken: await u.getIdToken() })).users || [])[0]; const set = Number(x && x.passwordUpdatedAt), made = Number(x && x.createdAt); return !!set && !!made && set - made < 5000; } catch (e) { return false; }
}
export function chooseView(root, prof, done) {
  root.innerHTML = `<div class="auth"><div class="authcard"><h1>SIAM <i>Invoice Portal</i></h1><p>Welcome${prof.name ? ', ' + esc(prof.name) : ''}. Choose your own password. The one you were given stops working.</p><form id="ownpw"><input type="text" autocomplete="username" value="${esc(realMail(ST.auth.currentUser.email) || prof.username || '')}" hidden>${pwField('n', 'New password (at least 8 characters)', 'new-password')}<button class="btn pri" type="submit">Save and continue</button></form><div class="row"><button class="linkbtn" id="ownOut" type="button">Sign out</button></div></div></div>`;
  const f = $('#ownpw'); showBtns(f); f.n.focus(); $('#ownOut').onclick = () => F.signOut(ST.auth);
  f.onsubmit = e => { e.preventDefault(); const u = ST.auth.currentUser, n = f.n.value; if (n.length < 8) return C.toast('At least 8 characters.', true);
    busy(f.querySelector('[type=submit]'), async () => { try { await F.updatePassword(u, n); } catch (er) { if (/requires-recent-login|token-expired/.test(er.code || '')) { await F.signOut(ST.auth); C.toast('Sign in once more, then choose your password.', true); return; } throw er; }
      try { localStorage.setItem(KEY(u), '1'); } catch (er) { } await done(u); C.toast('Password saved'); }); };
}
