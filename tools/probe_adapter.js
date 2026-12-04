// Headless check of Sim 1 (Stage 0 harness, first version).
// Serves nothing itself: run `python3 -m http.server 8765` inside site/ first, then `node tools/probe_adapter.js`.
// Uses the same model code as the page through the element's __sim hook, so page and numbers cannot diverge.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto(process.env.URL || 'http://localhost:8765/'); await p.waitForTimeout(1000);
  const r = await p.evaluate(() => {
    const S = document.getElementById('sim-adapter').__sim, dt = 0.004;
    function run(cfg, secs) {
      S.reset(); Object.assign(S.P, cfg);
      let acc = 0, k = 0, maxTh = 0; const n = Math.round(secs / dt), tail = Math.round(10 / dt);
      for (let i = 0; i < n; i++) { const e = S.step(); if (i >= n - tail) { acc += e * e; k++; } maxTh = Math.max(maxTh, S.thetaNorm()); }
      return { rms_last10s: +Math.sqrt(acc / k).toFixed(4), theta_final: +S.thetaNorm().toFixed(2), theta_max: +maxTh.toFixed(2) };
    }
    const base = { Gamma: 4, sigma: 0, R: 0.6, noise: 0.02, drag: 0, gate: 'const', gusts: false };
    return {
      no_adaptation: run({ ...base, gate: 'off' }, 30),
      adaptation: run(base, 30),
      no_excitation_noisy_sigma0: run({ ...base, R: 0, noise: 0.3 }, 300),
      no_excitation_noisy_sigma05: run({ ...base, R: 0, noise: 0.3, sigma: 0.5 }, 300),
      drag2_no_adaptation: run({ ...base, drag: 2, gate: 'off' }, 30),
      drag2_adaptation: run({ ...base, drag: 2 }, 30),
      gusts_gate_const: run({ ...base, gusts: true }, 60),
      gusts_gate_error: run({ ...base, gusts: true, gate: 'err' }, 60),
    };
  });
  console.log(JSON.stringify(r, null, 2));
  await b.close();
})();
