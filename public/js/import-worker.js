/* Reads one old invoice file at a time, away from the page, so big folders cannot exhaust the page's memory.
   The page throws this worker away every 100 files, which frees everything it used. */
importScripts('../vendor/xlsx.full.min.js', 'import-parser.js');
let pdfReady = false;
function ensurePdf() { if (pdfReady) return; importScripts('../vendor/pdf.worker.min.js', '../vendor/pdf.min.js'); pdfReady = true; }
self.onmessage = async e => {
  const { id, file, name } = e.data;
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    let grids;
    if (/\.pdf$/i.test(name)) { ensurePdf(); grids = await ImportParser.gridsFromPdf(self.pdfjsLib, buf); }
    else grids = ImportParser.gridsFromWorkbook(self.XLSX, buf);
    const out = [];
    for (const g of grids) {
      if (g.hidden || !g.rows.length) continue;
      const r = ImportParser.parse(g, {});
      if (r.score < 3) continue;
      r.headerText = String(r.headerText || '').slice(0, 600);
      out.push({ sheet: g.sheet, res: r });
    }
    self.postMessage({ id, ok: true, out });
  } catch (err) { self.postMessage({ id, ok: false, err: String((err && err.message) || err) }); }
};
