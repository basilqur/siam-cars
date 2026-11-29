/* SIAM Invoice Portal — Cloudflare Worker for invoice.siamintl.ae
   1. Serves the app from Firebase (same as the ERP's Worker).
   2. For shared links /i/<code>, adds the title, text and picture WhatsApp shows as a card.
   3. Serves that picture at /i/<code>.jpg.  */
const ORIGIN = 'siam-cars.web.app';
let CFG = null;
async function config() {
  if (CFG) return CFG;
  const r = await fetch(`https://${ORIGIN}/__/firebase/init.json`);
  CFG = await r.json();
  return CFG;
}
async function readDoc(path) {
  const c = await config();
  const base = globalThis.FIRESTORE_BASE || 'https://firestore.googleapis.com/v1';
  const r = await fetch(`${base}/projects/${c.projectId}/databases/(default)/documents/${path}?key=${c.apiKey}`);
  if (!r.ok) return null;
  const j = await r.json();
  return j.fields || null;
}
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const str = (f, k) => (f && f[k] && f[k].stringValue) || '';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/i\/([A-Za-z0-9]{6,40})(\.jpg)?\/?$/);
    if (m) {
      const sid = m[1].toUpperCase();
      if (m[2]) {
        const f = await readDoc('shareimg/' + sid);
        if (!f || !str(f, 'jpg')) return new Response('Not found', { status: 404 });
        const bin = Uint8Array.from(atob(str(f, 'jpg')), ch => ch.charCodeAt(0));
        return new Response(bin, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
      }
      const [f, page] = await Promise.all([readDoc('shares/' + sid), fetch(`https://${ORIGIN}/index.html`)]);
      let html = await page.text();
      if (f && f.active && f.active.booleanValue) {
        const t = str(f, 'title'), d = str(f, 'desc'), here = `${url.origin}/i/${sid}`;
        const meta = `<title>${esc(t)}</title><meta property="og:type" content="website"><meta property="og:site_name" content="SIAM Invoice Portal">`
          + `<meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(d)}"><meta property="og:url" content="${here}">`
          + `<meta property="og:image" content="${here}.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`
          + `<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="noindex">`;
        html = html.replace(/<!--og-->[\s\S]*?<!--\/og-->/, meta);
      }
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
    }
    url.hostname = ORIGIN;
    const r = await fetch(new Request(url, request));
    const res = new Response(r.body, r);
    if ((res.headers.get('content-type') || '').includes('text/html')) res.headers.set('Cache-Control', 'no-cache');
    return res;
  }
};
