// Prints the Stage 1 results table rows and the trade-off figure (inline SVG) from site/data/stage1.json.
// Paste output into site/index.html. (Kept as a script so numbers on the page are never typed by hand.)
const R = require('../site/data/stage1.json'), T = R.tests.T4;
const names = { none: 'no learning', lyap_textbook: 'gradient law, Γ = 4 (textbook)', lyap: 'gradient law, tuned Γ', lyap_leak: 'gradient law + leak (survey Eq. 1)',
  rls: 'recursive least squares', rls_bounded: 'RLS, bounded covariance', refit: 'periodic refit, replay all (mini arm A)' };
const f = (c, d = 3) => `${c.mean.toFixed(d)} <span class="ci">[${c.lo.toFixed(d)}, ${c.hi.toFixed(d)}]</span>`;
const g = x => x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(3);
const fg = c => `${g(c.mean)} <span class="ci">[${g(c.lo)}, ${g(c.hi)}]</span>`;
let rows = '';
for (const [k, v] of Object.entries(T)) {
  const prm = Object.entries(v.params).filter(([a]) => a !== 'method').map(([a, b]) => `${a}=${b}`).join(', ');
  rows += `<tr><td>${names[k]}${prm ? ` <span class="ci">(${prm})</span>` : ''}</td><td>${f(v.steadyRMS)}</td><td>${v.latency_s.mean.toFixed(1)}</td><td>${fg(v.modelErr_arena)}</td><td>${fg(v.transferRMS)}</td><td>${v.frozen_same_path_diverged}/30</td></tr>\n`;
}
console.log(rows);
// figure: x = tracking RMS on the trained path, y = error after moving to a new path with learning frozen (log-log)
const W = 640, H = 360, L = 64, Rr = 20, Tp = 16, B = 48;
const lx = Math.log10, x0 = lx(0.002), x1 = lx(0.3), y0 = lx(0.05), y1 = lx(300);
const X = v => L + (lx(v) - x0) / (x1 - x0) * (W - L - Rr), Y = v => H - B - (lx(v) - y0) / (y1 - y0) * (H - B - Tp);
let s = `<svg viewBox="0 0 ${W} ${H}" class="fig" role="img" aria-label="Tracking error on the trained path against error after the path changes, per method">\n`;
for (const v of [0.003, 0.01, 0.03, 0.1, 0.3]) s += `<line x1="${X(v)}" y1="${Tp}" x2="${X(v)}" y2="${H - B}" class="grid"/><text x="${X(v)}" y="${H - B + 16}" class="tick" text-anchor="middle">${v}</text>\n`;
for (const v of [0.1, 1, 10, 100]) s += `<line x1="${L}" y1="${Y(v)}" x2="${W - Rr}" y2="${Y(v)}" class="grid"/><text x="${L - 8}" y="${Y(v) + 4}" class="tick" text-anchor="end">${v}</text>\n`;
s += `<line x1="${L}" y1="${Y(T.none.transferRMS.mean)}" x2="${W - Rr}" y2="${Y(T.none.transferRMS.mean)}" class="ref"/><text x="${L + 6}" y="${Y(T.none.transferRMS.mean) - 6}" class="tick" text-anchor="start">no learning, after path change</text>\n`;
s += `<text x="${(L + W - Rr) / 2}" y="${H - 10}" class="axis" text-anchor="middle">tracking error on the trained path (RMS, log) → worse</text>\n`;
s += `<text transform="translate(16 ${(Tp + H - B) / 2}) rotate(-90)" class="axis" text-anchor="middle">error on a new path, learning frozen (log) → worse</text>\n`;
const short = { none: 'none', lyap_textbook: 'gradient Γ=4', lyap: 'gradient tuned', lyap_leak: 'gradient + leak', rls: 'RLS', rls_bounded: 'RLS bounded', refit: 'refit + replay' };
const off = { none: [0, -12, 'middle'], lyap_textbook: [8, 18], lyap: [0, -12, 'middle'], lyap_leak: [-8, 18, 'end'], rls: [10, 4], rls_bounded: [10, 4], refit: [0, -12, 'middle'] };
for (const [k, v] of Object.entries(T)) {
  const cx = X(v.steadyRMS.mean), cy = Y(v.transferRMS.mean), o = off[k];
  s += `<g class="pt"><title>${names[k]}: path RMS ${v.steadyRMS.mean.toFixed(4)}, new-path RMS ${g(v.transferRMS.mean)}</title>`;
  s += `<line x1="${cx}" y1="${Y(Math.max(v.transferRMS.lo, 0.051))}" x2="${cx}" y2="${Y(v.transferRMS.hi)}" class="err"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="5"/><circle cx="${cx}" cy="${cy}" r="14" class="hit"/>`;
  s += `<text x="${cx + o[0]}" y="${cy + o[1]}" class="lab" text-anchor="${o[2] || 'start'}">${short[k]}</text></g>\n`;
}
s += '</svg>';
console.log(s);
