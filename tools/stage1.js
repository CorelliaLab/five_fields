// Stage 1 sweeps: the fast adapter alone. Runs the page's own model (site/sims/adapter_model.js) in Node.
// Usage: node tools/stage1.js   -> writes site/data/stage1.json
// Tests and pass marks are the ones written on the page under "Stage 1 pre-registration".
const M = require('../site/sims/adapter_model.js');
const fs = require('fs');
const dt = M.dt, STEPS = s => Math.round(s / dt);
const EVAL = Array.from({ length: 30 }, (_, i) => i + 1);      // evaluation seeds
const TUNE = Array.from({ length: 10 }, (_, i) => i + 101);    // tuning seeds (disjoint)

// ---------- helpers ----------
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const ci = a => { const m = mean(a), h = 2.045 * sd(a) / Math.sqrt(a.length); return { mean: +m.toFixed(4), lo: +(m - h).toFixed(4), hi: +(m + h).toFixed(4) }; };
const median = a => { const b = [...a].sort((x, y) => x - y); const n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
function modelError(sim, ring) { // RMS of (estimated - true) wind, either on the target path or over the arena disc
  let acc = 0, n = 0;
  const pts = [];
  if (ring) for (let k = 0; k < 64; k++) pts.push([ring * Math.cos(k / 64 * 6.283), ring * Math.sin(k / 64 * 6.283)]);
  else for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const x = i / 9, y = j / 9; if (x * x + y * y <= 0.81) pts.push([x, y]); }
  for (const [x, y] of pts) { const a = sim.trueWind(x, y), b = sim.estWind(x, y); acc += (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2; n++; }
  return Math.sqrt(acc / n);
}

// One "lifetime" for T1/T4: 3 segments of 40 s, wind changes at 40 and 80 s; then a transfer check:
// freeze learning, move the target to a smaller circle (R = 0.3) for 10 s.
function lifetime(seed, prm) {
  const sim = M.create(seed, Object.assign({ R: 0.6 }, prm));
  const seg = 40, errs = [];
  const out = { steady: [], modelPath: [], modelArena: [] };
  for (let sgi = 0; sgi < 3; sgi++) {
    if (sgi > 0) sim.newWind();
    const e = [];
    for (let i = 0; i < STEPS(seg); i++) e.push(sim.step());
    errs.push(e);
    const tail = e.slice(-STEPS(10));
    out.steady.push(Math.sqrt(mean(tail.map(x => x * x))));
    out.modelPath.push(modelError(sim, 0.6)); out.modelArena.push(modelError(sim, 0));
  }
  out.theta = sim.thetaNorm();
  // transfer: frozen model, new path
  sim.P.gate = 'off'; sim.P.R = 0.3;
  if (sim.P.method === 'refit') sim.P.refitEvery = 1e9;
  const e2 = []; for (let i = 0; i < STEPS(10); i++) e2.push(sim.step());
  out.transfer = Math.sqrt(mean(e2.slice(STEPS(3)).map(x => x * x)));
  out.errs = errs;
  return out;
}
// latency after the shifts at 40 and 80 s: time until 2-s rolling RMS <= half the no-learning RMS of that segment
function latency(errs, noneSteady) {
  const W = STEPS(2), lats = [];
  for (const sgi of [1, 2]) {
    const e = errs[sgi], thr = 0.5 * noneSteady[sgi];
    let acc = 0, lat = 40;
    for (let i = 0; i < e.length; i++) {
      acc += e[i] * e[i]; if (i >= W) acc -= e[i - W] ** 2;
      if (i >= W && Math.sqrt(acc / W) <= thr) { lat = i * dt; break; }
    }
    lats.push(lat);
  }
  return lats;
}

const R = { generated: new Date().toISOString().slice(0, 10), seeds: EVAL.length, tests: {} };

// ---------- T0: repeatability ----------
{
  const a = lifetime(1, { method: 'lyap' }), b = lifetime(1, { method: 'lyap' });
  R.tests.T0 = { identical: JSON.stringify(a.steady) === JSON.stringify(b.steady) && a.transfer === b.transfer, steady: a.steady };
}

// ---------- tuning (equal budget: 4 values of each method's main knob, 10 tuning seeds) ----------
const noneTune = Object.fromEntries(TUNE.map(s => [s, lifetime(s, { method: 'none' }).steady]));
function score(prm) { // mean over tuning seeds of (mean steady RMS + mean latency/40 * 0.1): accuracy first, speed second
  return mean(TUNE.map(s => { const r = lifetime(s, prm); return mean(r.steady) + 0.1 * mean(latency(r.errs, noneTune[s])) / 40; }));
}
const grids = {
  lyap: ['Gamma', [2, 4, 8, 16]],
  lyap_leak: ['sigma', [0.05, 0.1, 0.2, 0.5]],    // with Gamma fixed at the tuned lyap value
  rls: ['rlsForget', [2, 5, 10, 20]],
  refit: ['refitEvery', [5, 10, 20, 30]],
};
const tuned = {};
for (const [name, [knob, vals]] of Object.entries(grids)) {
  const base = name === 'lyap_leak' ? { method: 'lyap', Gamma: tuned.lyap.Gamma } : { method: name };
  let best = null;
  const tried = vals.map(v => { const prm = { ...base, [knob]: v }; const sc = score(prm); if (!best || sc < best.sc) best = { sc, prm }; return { [knob]: v, score: +sc.toFixed(4) }; });
  tuned[name] = best.prm; tuned[name + '_grid'] = tried;
}
// Bounded-covariance RLS: the textbook fix for wind-up. Not tuned (cap fixed at 100), forgetting from the RLS tuning.
tuned.rls_bounded = { ...tuned.rls, rlsCap: 100 };
R.tuning = tuned;

// ---------- T1 + T4: learning and baselines ----------
{
  const arms = { none: { method: 'none' }, lyap_textbook: { method: 'lyap', Gamma: 4 }, lyap: tuned.lyap, lyap_leak: tuned.lyap_leak, rls: tuned.rls, rls_bounded: tuned.rls_bounded, refit: tuned.refit };
  const res = {}; const noneSteady = {};
  for (const s of EVAL) noneSteady[s] = null;
  for (const [name, prm] of Object.entries(arms)) {
    const rows = EVAL.map(s => lifetime(s, prm));
    if (name === 'none') rows.forEach((r, i) => noneSteady[EVAL[i]] = r.steady);
    res[name] = { prm, rows };
  }
  const summ = {};
  for (const [name, { prm, rows }] of Object.entries(res)) {
    const steady = rows.map(r => mean(r.steady));
    const lats = rows.map((r, i) => mean(latency(r.errs, noneSteady[EVAL[i]])));
    summ[name] = {
      params: prm,
      steadyRMS: ci(steady), latency_s: ci(lats), latency_median_s: +median(lats).toFixed(2),
      modelErr_path: ci(rows.map(r => mean(r.modelPath))), modelErr_arena: ci(rows.map(r => mean(r.modelArena))),
      theta: ci(rows.map(r => r.theta)), transferRMS: ci(rows.map(r => r.transfer)),
    };
  }
  // pass mark T1: textbook law halves the no-learning error in >= 90% of seeds; median latency <= 3 laps
  const lapS = 2 * Math.PI / M.OMEGA;
  const halved = res.lyap_textbook.rows.filter((r, i) => mean(r.steady) <= 0.5 * mean(noneSteady[EVAL[i]])).length / EVAL.length;
  R.tests.T1 = { fraction_halved: halved, median_latency_s: summ.lyap_textbook.latency_median_s, lap_s: +lapS.toFixed(2),
                 pass: halved >= 0.9 && summ.lyap_textbook.latency_median_s <= 3 * lapS };
  // T4b: freeze each learner after 60 s on the SAME path and count runs whose error ever exceeds 0.5 (divergence)
  for (const [name, prm] of Object.entries(arms)) {
    let div = 0;
    for (const s of EVAL) {
      const sim = M.create(s, prm); for (let i = 0; i < STEPS(60); i++) sim.step();
      sim.P.gate = 'off'; if (prm.method === 'refit') sim.P.refitEvery = 1e9;
      let mx = 0; for (let i = 0; i < STEPS(10); i++) mx = Math.max(mx, sim.step());
      if (mx > 0.5) div++;
    }
    summ[name].frozen_same_path_diverged = div;
  }
  R.tests.T4 = summ;
}

// ---------- T2: drift without excitation ----------
{
  const rows = {};
  for (const sigma of [0, 0.5]) {
    rows[sigma] = EVAL.map(s => {
      const sim = M.create(s, { method: 'lyap', Gamma: 4, sigma, R: 0, noise: 0.3 });
      let mid = 0, mx = 0, acc = 0, n = 0;
      for (let i = 0; i < STEPS(300); i++) {
        const e = sim.step(); mx = Math.max(mx, sim.thetaNorm()); if (i === STEPS(150)) mid = sim.thetaNorm();
        if (i >= STEPS(200)) { acc += e * e; n++; }
      }
      return { mid, end: sim.thetaNorm(), max: mx, rms: Math.sqrt(acc / n), modelArena: modelError(sim, 0) };
    });
  }
  const grew = rows[0].filter(r => r.end > r.mid).length / EVAL.length;
  const bounded = rows[0.5].every(r => r.max <= 5);
  R.tests.T2 = {
    sigma0: { theta150: ci(rows[0].map(r => r.mid)), theta300: ci(rows[0].map(r => r.end)), rms: ci(rows[0].map(r => r.rms)), modelArena: ci(rows[0].map(r => r.modelArena)) },
    sigma05: { theta300: ci(rows[0.5].map(r => r.end)), max: +Math.max(...rows[0.5].map(r => r.max)).toFixed(3), rms: ci(rows[0.5].map(r => r.rms)), modelArena: ci(rows[0.5].map(r => r.modelArena)) },
    fraction_still_growing_sigma0: grew, sigma05_all_below_5: bounded, pass: grew >= 0.8 && bounded,
  };
}

// ---------- T3: forces outside the feature span ----------
{
  const steadyL = (s, prm) => { const sim = M.create(s, prm); const e = []; for (let i = 0; i < STEPS(60); i++) e.push(sim.step()); return Math.sqrt(mean(e.slice(-STEPS(20)).map(x => x * x))); };
  const byGain = {};
  for (const G of [2, 4, 8, 16]) {
    const d0 = EVAL.map(s => steadyL(s, { method: 'lyap', Gamma: G, path: 'lissajous', drag: 0 }));
    const d2 = EVAL.map(s => steadyL(s, { method: 'lyap', Gamma: G, path: 'lissajous', drag: 2 }));
    byGain[G] = { drag0: ci(d0), drag2: ci(d2), ratio: +(mean(d2) / mean(d0)).toFixed(2) };
  }
  const bestDrag2 = Math.min(...Object.values(byGain).map(r => r.drag2.mean));
  const sameGainNoDrag = Object.values(byGain).find(r => r.drag2.mean === bestDrag2).drag0.mean;
  // circle: learn with drag, then freeze and move to R = 0.3
  const transfer = drag => EVAL.map(s => lifetime(s, { method: 'lyap', Gamma: 4, drag }).transfer);
  const tr0 = transfer(0), tr2 = transfer(2);
  const noneTr2 = EVAL.map(s => lifetime(s, { method: 'none', drag: 2 }).transfer);
  R.tests.T3 = { lissajous_by_gain: byGain, circle_transfer: { drag0: ci(tr0), drag2: ci(tr2), drag2_no_learning: ci(noneTr2) },
                 pass: bestDrag2 >= 1.5 * sameGainNoDrag && mean(tr2) >= 1.5 * mean(tr0) };
}

// ---------- T5: gusts, and how much a perfect gate would buy ----------
{
  const frozenAfterGusts = prm => EVAL.map(s => {
    const sim = M.create(s, Object.assign({ gusts: true }, prm));
    for (let i = 0; i < STEPS(60); i++) sim.step();
    sim.P.gusts = false; sim.P.gate = 'off';
    const e = []; for (let i = 0; i < STEPS(10); i++) e.push(sim.step());
    return { rms: Math.sqrt(mean(e.slice(STEPS(3)).map(x => x * x))), model: modelError(sim, 0.6) };
  });
  const out = {};
  for (const m of ['lyap', 'rls_bounded']) for (const gate of ['const', 'err', 'oracle']) {
    const rows = frozenAfterGusts({ ...tuned[m], gate });
    out[`${m}_${gate}`] = { frozenRMS: ci(rows.map(r => r.rms)), modelErr_path: ci(rows.map(r => r.model)) };
  }
  // reference: same training without gusts
  for (const m of ['lyap', 'rls_bounded']) {
    const rows = EVAL.map(s => { const sim = M.create(s, tuned[m]); for (let i = 0; i < STEPS(60); i++) sim.step(); sim.P.gate = 'off';
      const e = []; for (let i = 0; i < STEPS(10); i++) e.push(sim.step()); return { rms: Math.sqrt(mean(e.slice(STEPS(3)).map(x => x * x))), model: modelError(sim, 0.6) }; });
    out[`${m}_nogusts`] = { frozenRMS: ci(rows.map(r => r.rms)), modelErr_path: ci(rows.map(r => r.model)) };
  }
  R.tests.T5 = out;
}

fs.writeFileSync(__dirname + '/../site/data/stage1.json', JSON.stringify(R, null, 1));
console.log(JSON.stringify({ T0: R.tests.T0.identical, T1: R.tests.T1, T2pass: R.tests.T2.pass, T3pass: R.tests.T3.pass, tuning: R.tuning }, null, 1));
