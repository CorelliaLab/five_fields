// Stage 2 sweeps: does a persistent context state make returning winds cheap?
// Runs site/sims/context_model.js in Node. Writes site/data/stage2.json. Tests as pre-registered on the page.
const M = require('../site/sims/context_model.js');
const fs = require('fs');
const dt = M.dt;
const EVAL = Array.from({ length: 30 }, (_, i) => i + 1), TUNE = Array.from({ length: 10 }, (_, i) => i + 101);
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const ci = a => { const m = mean(a), h = 2.045 * sd(a) / Math.sqrt(a.length); return { mean: +m.toFixed(4), lo: +(m - h).toFixed(4), hi: +(m + h).toFixed(4) }; };

function run(seed, prm) {
  const s = M.create(seed, prm), L = s.P.segLen;
  const segN = Math.round(L / dt), n = segN * s.P.nSeg;
  const win = Math.round((L <= 5 ? 2 : 5) / dt), tail = Math.round(2 / dt);
  let acc = 0; const seen = new Set(), lastTail = {}, cnt = {};
  const rc = [], ret = [];
  let segRet = 0, segTail = 0;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / segN), j = i % segN, lab = s.sched[k];
    const e = s.step(); acc += e * e;
    const key = lab + '_' + s.head; cnt[key] = (cnt[key] || 0) + 1;
    if (j < win) segRet += e * e;
    if (j >= segN - tail) segTail += e * e;
    if (j === segN - 1) {
      if (seen.has(lab)) { const r = Math.sqrt(segRet / win); rc.push(r); ret.push(lastTail[lab] / r); }
      lastTail[lab] = Math.sqrt(segTail / tail); seen.add(lab); segRet = 0; segTail = 0;
    }
  }
  const byHead = {}; for (const [kk, c] of Object.entries(cnt)) { const [l, h] = kk.split('_'); if (!byHead[h] || byHead[h][1] < c) byHead[h] = [l, c]; }
  return { rms: Math.sqrt(acc / n), returnCost: mean(rc), retention: mean(ret), agree: Object.values(byHead).reduce((a, b) => a + b[1], 0) / n };
}
const objective = prm => mean(TUNE.map(s => run(s, { ...prm, segLen: 20 }).rms));

// ---- tuning (equal budget: 4 values each) ----
const tuning = {};
const pick = (base, knob, vals) => { let best; const grid = vals.map(v => { const sc = objective({ ...base, [knob]: v }); if (!best || sc < best.sc) best = { sc, v }; return { [knob]: v, rms: +sc.toFixed(5) }; }); return { best: best.v, grid }; };
const tG = pick({ arm: 'single', sigma: 0.05 }, 'Gamma', [8, 16, 32, 64]); tuning.single = tG;
const G = tG.best;
const tN = pick({ arm: 'field', Gamma: G, sigma: 0.05 }, 'novelty', [0.15, 0.3, 0.6, 1.2]); tuning.field = tN;
const tM = pick({ arm: 'switch', Gamma: G, sigma: 0.05, novelty: tN.best }, 'margin', [0.1, 0.25, 0.5, 0.75]); tuning.switch = tM;
const arms = {
  single: { arm: 'single', Gamma: G, sigma: 0.05 },
  oracle: { arm: 'oracle', Gamma: G, sigma: 0.05 },
  field: { arm: 'field', Gamma: G, sigma: 0.05, novelty: tN.best },
  switch: { arm: 'switch', Gamma: G, sigma: 0.05, novelty: tN.best, margin: tM.best },
};

// ---- evaluation ----
const out = { generated: new Date().toISOString().slice(0, 10), tuning, arms, settings: {} };
let anyWhiff = false, allKill = true;
for (const L of [5, 20, 60]) {
  const res = {};
  for (const [name, prm] of Object.entries(arms)) res[name] = EVAL.map(s => run(s, { ...prm, segLen: L }));
  const summ = {};
  for (const [name, rows] of Object.entries(res)) summ[name] = { rms: ci(rows.map(r => r.rms)), returnCost: ci(rows.map(r => r.returnCost)), retention: ci(rows.map(r => r.retention)), agree: ci(rows.map(r => r.agree)) };
  const ratio = ci(EVAL.map((_, i) => res.field[i].returnCost / res.single[i].returnCost));
  const diff = ci(EVAL.map((_, i) => res.field[i].returnCost - res.single[i].returnCost));
  const oracleRatio = ci(EVAL.map((_, i) => res.oracle[i].returnCost / res.single[i].returnCost));
  const whiff = ratio.mean <= 0.5 && ratio.hi < 1 && summ.field.retention.mean >= 0.8 * summ.oracle.retention.mean;
  const kill = !(diff.hi < 0);   // interval includes zero or favours single
  anyWhiff = anyWhiff || whiff; allKill = allKill && kill;
  out.settings[L] = { summ, field_over_single_returnCost: ratio, field_minus_single_returnCost: diff, oracle_over_single_returnCost: oracleRatio, whiff, kill };
}
out.verdict = { whiff: anyWhiff, kill: allKill };
fs.writeFileSync(__dirname + '/../site/data/stage2.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ tuning, verdict: out.verdict, settings: Object.fromEntries(Object.entries(out.settings).map(([L, v]) => [L, { ratio: v.field_over_single_returnCost, oracleRatio: v.oracle_over_single_returnCost, diff: v.field_minus_single_returnCost, ret: { field: v.summ.field.retention.mean, oracle: v.summ.oracle.retention.mean, single: v.summ.single.retention.mean }, agree: { field: v.summ.field.agree.mean, switch: v.summ.switch.agree.mean }, rc: Object.fromEntries(Object.entries(v.summ).map(([k, x]) => [k, x.returnCost.mean])) }])) }, null, 1));
