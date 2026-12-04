// Sim 1 model: a unit point mass tracking a moving target in an unknown 2D wind field.
// Pure computation, no drawing: the page (sims/adapter.js) and the Node sweeps (tools/stage1.js) both run this file,
// so the numbers in the verdict come from the same code as the sliders.
//
// Control:   u = m(a_d - lam*v_err) - K*s - w_hat,      s = v_err + lam*p_err
// Prior:     w_hat = Theta^T phi(p), phi = 5x5 Gaussian RBFs + bias (fixed; the "slow prior" feature map)
// Methods for the fast layer (P.method):
//   'lyap'  survey Eq. 1: dTheta = g*Gamma*phi*s^T - sigma*(Theta - 0). g=1, sigma=0 is the textbook law
//           (Slotine & Li); sigma>0 is Ioannou's sigma-modification.
//   'rls'   recursive least squares with forgetting on a filtered force observation (a classical "identify then
//           cancel" baseline; uses the same features), with a bounded covariance (P.rlsCap).
//   'refit' Theta frozen between refits; every P.refitEvery seconds, ridge least squares on everything logged so far
//           (a miniature of the survey's arm A: periodic offline fine-tune with replay).
//   'none'  no learning.
// Randomness comes from three separate seeded streams (wind, sensor noise, gusts), so different methods run on the
// same seed meet exactly the same winds, noise and gusts.

(function (root) {
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }

  const DEFAULTS = {
    method: 'lyap', Gamma: 4, sigma: 0, gate: 'const', s0: 0.15,
    rlsForget: 5, rlsCap: Infinity, refitEvery: 30,
    R: 0.6, path: 'circle', noise: 0.02, drag: 0, gusts: false,
  };
  const NC = 5, F = NC * NC + 1, WIDTH = 0.35, m = 1, K = 4, lam = 3, dt = 0.004, OMEGA = 0.8, TAU = 0.1;
  const centers = [];
  for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) centers.push([-1 + 0.5 * i, -1 + 0.5 * j]);

  function phi(x, y, out) {
    for (let k = 0; k < NC * NC; k++) {
      const dx = x - centers[k][0], dy = y - centers[k][1];
      out[k] = Math.exp(-(dx * dx + dy * dy) / (2 * WIDTH * WIDTH));
    }
    out[F - 1] = 1; return out;
  }

  function create(seed = 1, params = {}) {
    const P = Object.assign({}, DEFAULTS, params);
    const Theta = new Float64Array(F * 2);      // [k*2 + axis]
    const ph = new Float64Array(F);
    let Rw, Rn, Rg, wind, p, v, t, gust, gustT, lastG, lastS;
    // RLS / refit state
    let Pm, phf, vlp, uf, logX, logY, nextRefit;

    function newWind() {
      const a = Rw.u() * 2 * Math.PI;
      wind = { cx: 1.2 * Math.cos(a), cy: 1.2 * Math.sin(a), A: 0.8 + 1.2 * Rw.u(),
               kx: 1 + Rw.u() * 1.5, ky: 1 + Rw.u() * 1.5, ph: Rw.u() * 6.28 };
    }
    function trueWind(x, y) {
      return [wind.cx + wind.A * Math.sin(wind.ky * Math.PI * y + wind.ph), wind.cy + wind.A * Math.cos(wind.kx * Math.PI * x)];
    }
    function estWind(x, y, buf = new Float64Array(F)) {
      phi(x, y, buf); let wx = 0, wy = 0;
      for (let k = 0; k < F; k++) { wx += Theta[2 * k] * buf[k]; wy += Theta[2 * k + 1] * buf[k]; }
      return [wx, wy];
    }
    function target(tt) {
      const R = P.R, w = OMEGA;
      if (P.path === 'lissajous') { // self-crossing path: velocity is not a function of position
        const w2 = 1.5 * w;
        return { pd: [R * Math.sin(w * tt), R * Math.sin(w2 * tt)], vd: [R * w * Math.cos(w * tt), R * w2 * Math.cos(w2 * tt)],
                 ad: [-R * w * w * Math.sin(w * tt), -R * w2 * w2 * Math.sin(w2 * tt)] };
      }
      return { pd: [R * Math.cos(w * tt), R * Math.sin(w * tt)], vd: [-R * w * Math.sin(w * tt), R * w * Math.cos(w * tt)],
               ad: [-R * w * w * Math.cos(w * tt), -R * w * w * Math.sin(w * tt)] };
    }
    function reset(newSeed = seed) {
      seed = newSeed;
      Rw = rng(seed * 3 + 1); Rn = rng(seed * 3 + 2); Rg = rng(seed * 3 + 3);
      newWind(); Theta.fill(0);
      const s0 = target(0); p = [...s0.pd]; v = [...s0.vd];
      t = 0; gust = [0, 0]; gustT = 0; lastG = 1; lastS = 0;
      Pm = new Float64Array(F * F); for (let k = 0; k < F; k++) Pm[k * F + k] = 10;
      phf = new Float64Array(F); vlp = [v[0], v[1]]; uf = [0, 0];
      logX = []; logY = []; nextRefit = P.refitEvery;
    }

    function rlsUpdate(x, y) { // shared covariance, two outputs
      const lamF = 1 - dt / P.rlsForget;
      const Px = new Float64Array(F); let den = lamF;
      for (let i = 0; i < F; i++) { let s = 0; for (let j = 0; j < F; j++) s += Pm[i * F + j] * x[j]; Px[i] = s; den += x[i] * s; }
      for (let a = 0; a < 2; a++) {
        let pred = 0; for (let k = 0; k < F; k++) pred += Theta[2 * k + a] * x[k];
        const err = y[a] - pred;
        for (let k = 0; k < F; k++) Theta[2 * k + a] += Px[k] * err / den;
      }
      for (let i = 0; i < F; i++) for (let j = 0; j < F; j++) Pm[i * F + j] = (Pm[i * F + j] - Px[i] * Px[j] / den) / lamF;
      // Bounded covariance: without it, forgetting makes the covariance grow without limit in directions the path
      // never excites ("covariance wind-up"). P.rlsCap = Infinity turns the bound off.
      let tr = 0; for (let i = 0; i < F; i++) tr += Pm[i * F + i];
      if (tr > P.rlsCap * F) { const sc = P.rlsCap * F / tr; for (let i = 0; i < F * F; i++) Pm[i] *= sc; }
    }
    function refit() { // ridge least squares on all logged (phi_f, y_f)
      const A = new Float64Array(F * F), b0 = new Float64Array(F), b1 = new Float64Array(F);
      for (let n = 0; n < logX.length; n++) {
        const x = logX[n], y = logY[n];
        for (let i = 0; i < F; i++) { b0[i] += x[i] * y[0]; b1[i] += x[i] * y[1]; for (let j = 0; j < F; j++) A[i * F + j] += x[i] * x[j]; }
      }
      for (let i = 0; i < F; i++) A[i * F + i] += 1e-2 * Math.max(1, logX.length / 100);
      const s0 = solve(A, b0), s1 = solve(A, b1);
      for (let k = 0; k < F; k++) { Theta[2 * k] = s0[k]; Theta[2 * k + 1] = s1[k]; }
    }

    function step() {
      const { pd, vd, ad } = target(t);
      const pm = [p[0] + 0.2 * P.noise * Rn.gauss(), p[1] + 0.2 * P.noise * Rn.gauss()];
      const vm = [v[0] + P.noise * Rn.gauss(), v[1] + P.noise * Rn.gauss()];
      const ev = [vm[0] - vd[0], vm[1] - vd[1]], ep = [pm[0] - pd[0], pm[1] - pd[1]];
      const s = [ev[0] + lam * ep[0], ev[1] + lam * ep[1]];
      const wh = estWind(pm[0], pm[1], ph);
      const u = [m * (ad[0] - lam * ev[0]) - K * s[0] - wh[0], m * (ad[1] - lam * ev[1]) - K * s[1] - wh[1]];
      const sn = Math.hypot(s[0], s[1]); lastS = sn;
      let g = 1;
      if (P.gate === 'off' || P.method === 'none') g = 0;
      else if (P.gate === 'err') g = Math.max(0, Math.min(1, (sn - P.s0 / 2) / (P.s0 / 2)));
      else if (P.gate === 'oracle') g = gustT > 0 ? 0 : 1;     // knows when a gust is on: the best any gate could do
      lastG = g;

      if (P.method === 'lyap') {
        for (let k = 0; k < F; k++) for (let a = 0; a < 2; a++) {
          const i = 2 * k + a; Theta[i] += dt * (g * P.Gamma * ph[k] * s[a] - P.sigma * Theta[i]);
        }
      } else if (P.method === 'rls' || P.method === 'refit') {
        // filtered force observation: LP(m*dv/dt - u) = m*(v - LP(v))/TAU - LP(u); features filtered the same way
        const al = dt / TAU;
        const y = [m * (vm[0] - vlp[0]) / TAU - uf[0], m * (vm[1] - vlp[1]) / TAU - uf[1]];
        vlp[0] += al * (vm[0] - vlp[0]); vlp[1] += al * (vm[1] - vlp[1]);
        uf[0] += al * (u[0] - uf[0]); uf[1] += al * (u[1] - uf[1]);
        for (let k = 0; k < F; k++) phf[k] += al * (ph[k] - phf[k]);
        if (P.method === 'rls') { if (g > 0) rlsUpdate(phf, y); }
        else {
          if (g > 0 && Math.round(t / dt) % 10 === 0) { logX.push(Float64Array.from(phf)); logY.push(y); }
          if (t >= nextRefit) { refit(); nextRefit += P.refitEvery; }
        }
      }

      if (P.gusts) {
        if (gustT <= 0 && Rg.u() < dt / 3) { const a = Rg.u() * 6.28, A = 3 + 3 * Rg.u(); gust = [A * Math.cos(a), A * Math.sin(a)]; gustT = 0.4; }
        if (gustT > 0) gustT -= dt; else gust = [0, 0];
      } else gust = [0, 0];
      const wt = trueWind(p[0], p[1]);
      const f = [wt[0] - P.drag * v[0] + gust[0], wt[1] - P.drag * v[1] + gust[1]];
      v = [v[0] + dt * (u[0] + f[0]) / m, v[1] + dt * (u[1] + f[1]) / m];
      p = [p[0] + dt * v[0], p[1] + dt * v[1]];
      t += dt;
      return Math.hypot(p[0] - pd[0], p[1] - pd[1]);
    }

    function thetaNorm() { let s = 0; for (const x of Theta) s += x * x; return Math.sqrt(s); }
    reset(seed);
    return {
      P, step, reset, newWind, thetaNorm, trueWind, estWind, target, forget: () => Theta.fill(0),
      get t() { return t; }, get p() { return p; }, get gust() { return gust; }, get g() { return lastG; }, get s() { return lastS; },
    };
  }

  function solve(A, b) { // Gaussian elimination with partial pivoting (F is small)
    const n = b.length, M = Float64Array.from(A), x = Float64Array.from(b);
    for (let c = 0; c < n; c++) {
      let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r * n + c]) > Math.abs(M[piv * n + c])) piv = r;
      if (piv !== c) { for (let k = 0; k < n; k++) { const tmp = M[c * n + k]; M[c * n + k] = M[piv * n + k]; M[piv * n + k] = tmp; } const tb = x[c]; x[c] = x[piv]; x[piv] = tb; }
      for (let r = c + 1; r < n; r++) { const f = M[r * n + c] / M[c * n + c]; if (!f) continue; for (let k = c; k < n; k++) M[r * n + k] -= f * M[c * n + k]; x[r] -= f * x[c]; }
    }
    for (let r = n - 1; r >= 0; r--) { let s = x[r]; for (let k = r + 1; k < n; k++) s -= M[r * n + k] * x[k]; x[r] = s / M[r * n + r]; }
    return x;
  }

  const api = { create, DEFAULTS, dt, OMEGA, F };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AdapterModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
