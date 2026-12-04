// Compile a LaTeX file with texlive.js (pdfTeX compiled to WebAssembly/asm.js) inside headless Chromium.
// Usage: node build.js <dir-with-tex-and-bbl> <jobname>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PKG = '/home/user/tex/package';
const [, , srcDir, job] = process.argv;

const server = http.createServer((req, res) => {
  const p = path.join(PKG, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(PKG) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200); fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(8765, r));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', m => { if (process.env.VERBOSE) console.log('[page]', m.text()); });
  await page.goto('http://localhost:8765/LICENSE');
  const files = {};
  for (const ext of ['tex', 'bbl']) files[`${job}.${ext}`] = fs.readFileSync(path.join(srcDir, `${job}.${ext}`), 'latin1');
  let result;
  for (let pass = 0; pass < 3; pass++) {
    result = await page.evaluate(async ({ files, job }) => {
      const w = new Worker('/pdftex-worker.js');
      let id = 0; const pend = {}; const log = [];
      const ready = new Promise(r => { pend.ready = r; });
      w.onmessage = ev => {
        const d = JSON.parse(ev.data);
        if (d.command === 'ready') return pend.ready();
        if (d.command === 'stdout' || d.command === 'stderr') { log.push(d.contents); return; }
        if ('msg_id' in d && pend[d.msg_id]) pend[d.msg_id](d.result);
      };
      const send = (command, args) => new Promise(r => { const m = id++; pend[m] = r; w.postMessage(JSON.stringify({ command, arguments: args, msg_id: m })); });
      await ready;
      for (const [n, c] of Object.entries(files)) await send('FS_createDataFile', ['/', n, c, true, true]);
      await send('FS_createLazyFilesFromList', ['/', 'texlive.lst', './texlive', true, true]);
      await send('run', ['-interaction=nonstopmode', '-output-format', 'pdf', `${job}.tex`]);
      const pdf = await send('FS_readFile', [`/${job}.pdf`]);
      const lg = await send('FS_readFile', [`/${job}.log`]);
      const aux = await send('FS_readFile', [`/${job}.aux`]);
      w.terminate();
      return { pdf, lg, aux, out: log.slice(-40).join('\n') };
    }, { files, job });
    files[`${job}.aux`] = result.aux;
  }
  if (result.pdf) fs.writeFileSync(path.join(srcDir, `${job}.pdf`), Buffer.from(result.pdf, 'latin1'));
  if (result.lg) fs.writeFileSync(path.join('/home/user/tex', `${job}.log`), Buffer.from(result.lg, 'latin1'));
  console.log(result.out);
  console.log(result.pdf ? `PDF bytes: ${result.pdf.length}` : 'no PDF');
  await browser.close(); server.close();
})();
