// Stage 5: two-speed bank (slow summary to recognise, fast table to act) context inference, in the Stage 3 foraging world. Writes site/data/stage5.json.
const M = require('../site/sims/forage_model.js');
const fs = require('fs');
const S3 = require('../site/data/stage3.json');
const dt = M.dt, a = S3.tuning.const.best;
const EVAL = Array.from({ length: 30 }, (_, i) => i + 1), TUNE = Array.from({ length: 10 }, (_, i) => i + 101);
const CONDS = { '00': { transients: false, irrelevant: false }, '10': { transients: true, irrelevant: false }, '01': { transients: false, irrelevant: true }, '11': { transients: true, irrelevant: true } };
const mean = x => x.reduce((p, q) => p + q, 0) / x.length;
const sd = x => { const m = mean(x); return Math.sqrt(x.reduce((p, q) => p + (q - m) ** 2, 0) / (x.length - 1)); };
const ci = x => { const m = mean(x), h = 2.045 * sd(x) / Math.sqrt(x.length); return { mean: +m.toFixed(3), lo: +(m - h).toFixed(3), hi: +(m + h).toFixed(3) }; };
function run(seed, prm) { // same bookkeeping as tools/stage3.js
  const s = M.create(seed, prm), n = Math.round(s.duration / dt), L = Math.round(s.P.seasonLen / dt), W = Math.round(60 / dt);
  const seen = new Set([s.sched[0]]); let ret = 0, retN = 0; const cnt = {};
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / L), j = i % L, ate = s.step();
    const key = s.season + '_' + s.table; cnt[key] = (cnt[key] || 0) + 1;
    if (k > 0 && j < W && seen.has(s.sched[k])) ret += ate;
    if (k > 0 && j === W - 1 && seen.has(s.sched[k])) retN++;
    if (j === L - 1) seen.add(s.sched[k]);
  }
  const byT = {}; for (const [kk, c] of Object.entries(cnt)) { const [se, tb] = kk.split('_'); if (!byT[tb] || byT[tb][1] < c) byT[tb] = [se, c]; }
  return { intake: s.intake / (s.duration / 60), starve: s.starveT / s.duration, ret: ret / retN, agree: Object.values(byT).reduce((p, q) => p + q[1], 0) / n };
}
const objective = prm => mean(Object.values(CONDS).flatMap(c => TUNE.map(s => run(s, { ...prm, ...c }).intake)));
const H = require('../site/data/stage2c.json').tuning.hazard;
let best; const grid = [0.01, 0.03, 0.1, 0.3].map(B => { const sc = objective({ mem: 'twospeed', alpha: a, hazard: H, betaS: B }); if (!best || sc > best.sc) best = { sc, B }; return { betaS: B, intake: +sc.toFixed(3) }; });
if (process.argv[2] === 'tune') { console.log(JSON.stringify(grid), best.B); process.exit(0); }
const arms = { single: { mem: 'single', alpha: a }, oracle: { mem: 'oracle', alpha: a }, bayes: { mem: 'twospeed', alpha: a, hazard: H, betaS: best.B }, fieldbayes: { mem: 'fieldtwo', alpha: a, hazard: H, betaS: best.B } };
const out = { generated: new Date().toISOString().slice(0, 10), tuning: { hazard: H, betaS: best.B, grid }, conds: {} };
for (const [cn, c] of Object.entries(CONDS)) {
  const res = Object.fromEntries(Object.entries(arms).map(([nm, prm]) => [nm, EVAL.map(s => run(s, { ...prm, ...c }))]));
  const summ = Object.fromEntries(Object.entries(res).map(([nm, rows]) => [nm, { intake: ci(rows.map(r => r.intake)), starve: ci(rows.map(r => r.starve)), ret: ci(rows.map(r => r.ret)), agree: +mean(rows.map(r => r.agree)).toFixed(3) }]));
  const d = nm => ci(res[nm].map((r, i) => r.ret - res.single[i].ret));
  const oAdv = d('oracle'), bAdv = d('bayes'), fAdv = d('fieldbayes');
  out.conds[cn] = { summ, oracle_minus_single_ret: oAdv, bayes_minus_single_ret: bAdv, fieldbayes_minus_single_ret: fAdv,
    whiff_bayes: bAdv.lo > 0 && bAdv.mean >= 0.5 * oAdv.mean, whiff_field: fAdv.lo > 0 && fAdv.mean >= 0.5 * oAdv.mean, kill: !(bAdv.lo > 0) };
}
fs.writeFileSync(__dirname + '/../site/data/stage5.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.tuning));
for (const [cn, v] of Object.entries(out.conds)) console.log(cn, JSON.stringify(Object.fromEntries(Object.entries(v.summ).map(([k, x]) => [k, [x.ret.mean, x.intake.mean, x.starve.mean, x.agree]]))), 'bayes-single', JSON.stringify(v.bayes_minus_single_ret), 'field-single', JSON.stringify(v.fieldbayes_minus_single_ret), 'kill', v.kill);
