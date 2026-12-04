// Stage 3 (gate) and Stage 2b (memory) sweeps in the foraging world. Runs site/sims/forage_model.js in Node.
// Writes site/data/stage3.json. Tests as pre-registered on the page (Stage 3 pre-registration).
const M = require('../site/sims/forage_model.js');
const fs = require('fs');
const dt = M.dt;
const EVAL = Array.from({ length: 30 }, (_, i) => i + 1), TUNE = Array.from({ length: 10 }, (_, i) => i + 101);
const CONDS = { '00': { transients: false, irrelevant: false }, '10': { transients: true, irrelevant: false }, '01': { transients: false, irrelevant: true }, '11': { transients: true, irrelevant: true } };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const ci = a => { const m = mean(a), h = 2.045 * sd(a) / Math.sqrt(a.length); return { mean: +m.toFixed(3), lo: +(m - h).toFixed(3), hi: +(m + h).toFixed(3) }; };

function run(seed, prm) {
  const s = M.create(seed, prm), n = Math.round(s.duration / dt), L = Math.round(s.P.seasonLen / dt), W = Math.round(60 / dt);
  const seen = new Set([s.sched[0]]); let post = 0, postN = 0, ret = 0, retN = 0;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / L), j = i % L, ate = s.step();
    if (k > 0 && j < W) { post += ate; if (seen.has(s.sched[k])) ret += ate; }
    if (k > 0 && j === W - 1) { postN++; if (seen.has(s.sched[k])) retN++; }
    if (j === L - 1) seen.add(s.sched[k]);
  }
  return { intake: s.intake / (s.duration / 60), starve: s.starveT / s.duration, meanG: s.meanG, post: postN ? post / postN : 0, ret: retN ? ret / retN : NaN };
}
const objective = prm => mean(Object.values(CONDS).flatMap(c => TUNE.map(s => run(s, { ...prm, ...c }).intake)));
function pick(base, knob, vals) {
  let best; const grid = vals.map(v => { const sc = objective({ ...base, [knob]: v }); if (!best || sc > best.sc) best = { sc, v }; return { [knob]: v, intake: +sc.toFixed(3) }; });
  return { best: best.v, grid };
}

// ---- tuning (equal budget: four values of one knob each) ----
const tuning = {};
tuning.const = pick({ gate: 'const' }, 'alpha', [0.05, 0.1, 0.2, 0.4]);
const a = tuning.const.best;
tuning.dead = pick({ gate: 'dead', alpha: a }, 'theta', [0.3, 0.5, 0.7, 0.9]);
tuning.ph = pick({ gate: 'ph', alpha: a }, 'A0', [0.15, 0.25, 0.35, 0.5]);
tuning.phc = pick({ gate: 'phc', alpha: a }, 'A0', [0.15, 0.25, 0.35, 0.5]);
tuning.idbd = pick({ gate: 'idbd', alpha: a }, 'metaRate', [0.005, 0.01, 0.02, 0.05]);
tuning.homeo = pick({ gate: 'homeo', alpha: a }, 'd0', [0.1, 0.2, 0.3, 0.5]);
tuning.homeoph = pick({ gate: 'homeoph', alpha: a, A0: tuning.ph.best }, 'd0', [0.1, 0.2, 0.3, 0.5]);
tuning.field = pick({ mem: 'field', alpha: a }, 'novelty', [0.2, 0.3, 0.45, 0.7]);
const gates = {
  const: { gate: 'const', alpha: a }, dead: { gate: 'dead', alpha: a, theta: tuning.dead.best }, ph: { gate: 'ph', alpha: a, A0: tuning.ph.best },
  phc: { gate: 'phc', alpha: a, A0: tuning.phc.best }, idbd: { gate: 'idbd', alpha: a, metaRate: tuning.idbd.best },
  homeo: { gate: 'homeo', alpha: a, d0: tuning.homeo.best }, homeoph: { gate: 'homeoph', alpha: a, A0: tuning.ph.best, d0: tuning.homeoph.best },
};
const mems = { single: { mem: 'single', alpha: a }, oracle: { mem: 'oracle', alpha: a }, field: { mem: 'field', alpha: a, novelty: tuning.field.best } };

// ---- evaluation ----
const out = { generated: new Date().toISOString().slice(0, 10), tuning, gates, mems, conds: {} };
const paired = (A, B, key) => ci(A.map((r, i) => r[key] - B[i][key]));
let gateWhiff = false, gateWhiffQualified = null, gateKill = true;
for (const [cn, c] of Object.entries(CONDS)) {
  const res = {};
  for (const [nm, prm] of Object.entries(gates)) res[nm] = EVAL.map(s => run(s, { ...prm, ...c }));
  for (const [nm, prm] of Object.entries(mems)) if (nm !== 'single') res['mem_' + nm] = EVAL.map(s => run(s, { ...prm, ...c }));
  const summ = {};
  for (const [nm, rows] of Object.entries(res)) summ[nm] = { intake: ci(rows.map(r => r.intake)), starve: ci(rows.map(r => r.starve)), meanG: +mean(rows.map(r => r.meanG)).toFixed(3), post: ci(rows.map(r => r.post)), ret: ci(rows.map(r => r.ret)) };
  // matched-rate constants (added before evaluation): a constant whose alpha equals the gate's mean effective rate
  const matched = {};
  for (const nm of ['dead', 'ph', 'phc', 'idbd', 'homeo', 'homeoph']) {
    const rows = EVAL.map(s => run(s, { gate: 'const', alpha: a * summ[nm].meanG, ...c }));
    matched[nm] = { alpha: +(a * summ[nm].meanG).toFixed(3), intake: ci(rows.map(r => r.intake)), gate_minus_matched: paired(res[nm], rows, 'intake') };
  }
  // tests
  const classical = ['const', 'dead', 'ph', 'phc', 'idbd'];
  const bestClassical = classical.reduce((b, nm) => summ[nm].intake.mean > summ[b].intake.mean ? nm : b, 'const');
  const homeoVsBest = {}, homeoVsConst = {};
  for (const hn of ['homeo', 'homeoph']) { homeoVsBest[hn] = paired(res[hn], res[bestClassical], 'intake'); homeoVsConst[hn] = paired(res[hn], res.const, 'intake'); }
  if (c.irrelevant) for (const hn of ['homeo', 'homeoph']) if (homeoVsBest[hn].lo > 0) { gateWhiff = true; }
  if (c.irrelevant && !gateWhiff && ['phc', 'idbd'].includes(bestClassical)) {
    const vsGlobal = ['homeo', 'homeoph'].map(hn => paired(res[hn], res.ph, 'intake'));
    if (vsGlobal.some(d => d.lo > 0)) gateWhiffQualified = 'the homeostatic gate only beats a global surprise signal';
  }
  for (const hn of ['homeo', 'homeoph']) if (homeoVsConst[hn].lo > 0) gateKill = false;
  // memory (2b)
  const single = res.const, oracle = res.mem_oracle, field = res.mem_field;
  const fMinusS = paired(field, single, 'ret'), oMinusS = paired(oracle, single, 'ret');
  const memWhiff = fMinusS.lo > 0 && fMinusS.mean >= 0.5 * oMinusS.mean, memKill = !(fMinusS.lo > 0);
  out.conds[cn] = { summ, matched, bestClassical, homeo_minus_bestClassical: homeoVsBest, homeo_minus_const: homeoVsConst,
    memory: { field_minus_single_ret: fMinusS, oracle_minus_single_ret: oMinusS, whiff: memWhiff, kill: memKill } };
}
out.verdict = { gateWhiff, gateWhiffQualified, gateKill, memory00: { whiff: out.conds['00'].memory.whiff, kill: out.conds['00'].memory.kill } };
fs.writeFileSync(__dirname + '/../site/data/stage3.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ tuning: Object.fromEntries(Object.entries(tuning).map(([k, v]) => [k, v.best])), verdict: out.verdict }, null, 1));
for (const [cn, v] of Object.entries(out.conds)) {
  console.log('cond', cn, 'best classical', v.bestClassical);
  for (const [nm, x] of Object.entries(v.summ)) console.log('  ', nm.padEnd(11), 'intake', x.intake.mean, 'starve', x.starve.mean, 'g', x.meanG, 'post', x.post.mean, 'ret', x.ret.mean);
  console.log('   homeo-best', JSON.stringify(v.homeo_minus_bestClassical), 'homeo-const', JSON.stringify(v.homeo_minus_const));
  console.log('   matched', JSON.stringify(Object.fromEntries(Object.entries(v.matched).map(([k, m]) => [k, m.gate_minus_matched]))));
  console.log('   memory', JSON.stringify(v.memory));
}
