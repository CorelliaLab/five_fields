// Stage 2 model: the same point mass and wind as Sim 1, but the wind switches among three recurring winds (A, B, C)
// without warning. The fast layer is a bank of heads (each a Theta, trained with the gradient law of Eq. 1);
// what differs between arms is how the current head is chosen.
//   'single'  one head, re-adapts at every switch
//   'oracle'  the true wind label picks the head (upper bound, not a method)
//   'field'   a dynamic neural field with one site per head (persistent state z): sites are driven by how well their
//             head predicts the measured force, excite themselves and inhibit each other; unused sites get a fixed
//             novelty input so a new wind recruits a fresh head
//   'switch'  plain rule: move to the head with the lowest prediction error once it beats the current one by a
//             relative margin; take a fresh head if every used head's error is above a threshold
// Shared by the page (sims/context.js) and the sweeps (tools/stage2.js).

(function (root) {
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }
  const NC = 5, F = NC * NC + 1, WIDTH = 0.35, m = 1, K = 4, lam = 3, dt = 0.004, OMEGA = 0.8, TAU = 0.1;
  const centers = [];
  for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) centers.push([-1 + 0.5 * i, -1 + 0.5 * j]);
  function phi(x, y, out) {
    for (let k = 0; k < NC * NC; k++) { const dx = x - centers[k][0], dy = y - centers[k][1]; out[k] = Math.exp(-(dx * dx + dy * dy) / (2 * WIDTH * WIDTH)); }
    out[F - 1] = 1; return out;
  }
  const DEFAULTS = {
    arm: 'field', Gamma: 16, sigma: 0.05, H: 4, R: 0.6, noise: 0.02,
    segLen: 20, nSeg: 12, nWinds: 3,
    tauE: 0.5,                      // filter on each head's squared prediction error (s)
    novelty: 1, margin: 0.25, minDwell: 2,   // switch: no new decision within minDwell s of the last one
    tauU: 0.1, hRest: -0.5, wExc: 1.0, wInh: 1.5, beta: 4, kappa: 2, eps: 0.02,   // field
  };

  function create(seed = 1, params = {}) {
    const P = Object.assign({}, DEFAULTS, params);
    let Rw, Rn, Rs, winds, sched, wind, label, p, v, t, seg;
    let heads, used, lastUse, cur, E, u, vlp, uf, phf, lastSwitch;
    const ph = new Float64Array(F);

    function makeWind() {
      const a = Rw.u() * 2 * Math.PI;
      return { cx: 1.2 * Math.cos(a), cy: 1.2 * Math.sin(a), A: 0.8 + 1.2 * Rw.u(), kx: 1 + Rw.u() * 1.5, ky: 1 + Rw.u() * 1.5, ph: Rw.u() * 6.28 };
    }
    function windAt(w, x, y) { return [w.cx + w.A * Math.sin(w.ky * Math.PI * y + w.ph), w.cy + w.A * Math.cos(w.kx * Math.PI * x)]; }
    function headWind(h, x, y, buf) {
      phi(x, y, buf); const T = heads[h]; let wx = 0, wy = 0;
      for (let k = 0; k < F; k++) { wx += T[2 * k] * buf[k]; wy += T[2 * k + 1] * buf[k]; }
      return [wx, wy];
    }
    function reset(newSeed = seed) {
      seed = newSeed;
      Rw = rng(seed * 3 + 1); Rn = rng(seed * 3 + 2); Rs = rng(seed * 7 + 5);
      winds = Array.from({ length: P.nWinds }, makeWind);
      sched = []; for (let k = 0; k < P.nSeg; k++) { let c; do c = Math.floor(Rs.u() * P.nWinds); while (k && c === sched[k - 1]); sched.push(c); }
      seg = 0; label = sched[0]; wind = winds[label];
      const H = P.arm === 'single' ? 1 : P.H;
      heads = Array.from({ length: H }, () => new Float64Array(F * 2));
      lastSwitch = 0; used = new Array(H).fill(false); lastUse = new Array(H).fill(-1); cur = 0; used[0] = true;
      E = new Float64Array(H); u = new Float64Array(H).fill(P.hRest); u[0] = 1;
      p = [P.R, 0]; v = [0, P.R * OMEGA]; t = 0;
      vlp = [...v]; uf = [0, 0]; phf = new Float64Array(F);
    }

    const sg = x => 1 / (1 + Math.exp(-P.beta * x));
    function chooseHead() {
      const H = heads.length;
      if (P.arm === 'single') return 0;
      if (P.arm === 'oracle') return label % H;
      if (P.arm === 'switch') {
        if (t - lastSwitch < P.minDwell) return cur;
        let best = -1; for (let i = 0; i < H; i++) if (used[i] && (best < 0 || E[i] < E[best])) best = i;
        if (E[cur] > P.novelty && E[best] > P.novelty) { lastSwitch = t; return freshHead(); }   // threshold = the novelty level
        if (best !== cur && E[best] < E[cur] * (1 - P.margin)) { lastSwitch = t; return best; }
        return cur;
      }
      // field: tau u' = -u + h + wExc*f(u_i) - wInh*sum_{j!=i} f(u_j) + input_i
      let S = 0; for (let i = 0; i < H; i++) S += sg(u[i]);
      for (let i = 0; i < H; i++) {
        // evidence on a log scale, like a log-likelihood: the field compares error ratios, not differences
        const inp = -P.kappa * Math.log((used[i] ? E[i] : P.novelty) + P.eps);
        const fi = sg(u[i]);
        u[i] += dt / P.tauU * (-u[i] + P.hRest + P.wExc * fi - P.wInh * (S - fi) + inp);
      }
      let w = 0; for (let i = 1; i < H; i++) if (u[i] > u[w]) w = i;
      if (!used[w]) { used[w] = true; heads[w].fill(0); E[w] = P.novelty; }  // a fresh head starts at the novelty level, not at zero error
      return w;
    }
    function freshHead() {
      let i = used.indexOf(false);
      if (i < 0) { i = 0; for (let j = 1; j < heads.length; j++) if (lastUse[j] < lastUse[i]) i = j; } // recycle least recently used
      used[i] = true; heads[i].fill(0); E[i] = P.novelty; return i;
    }

    function step() {
      const tt = t, R = P.R, w = OMEGA;
      const pd = [R * Math.cos(w * tt), R * Math.sin(w * tt)], vd = [-R * w * Math.sin(w * tt), R * w * Math.cos(w * tt)], ad = [-R * w * w * Math.cos(w * tt), -R * w * w * Math.sin(w * tt)];
      const pm = [p[0] + 0.2 * P.noise * Rn.gauss(), p[1] + 0.2 * P.noise * Rn.gauss()];
      const vm = [v[0] + P.noise * Rn.gauss(), v[1] + P.noise * Rn.gauss()];
      const ev = [vm[0] - vd[0], vm[1] - vd[1]], ep = [pm[0] - pd[0], pm[1] - pd[1]];
      const s = [ev[0] + lam * ep[0], ev[1] + lam * ep[1]];
      // every head's prediction error on the filtered force observation (as in Sim 1's RLS baseline)
      const al = dt / TAU;
      const y = [m * (vm[0] - vlp[0]) / TAU - uf[0], m * (vm[1] - vlp[1]) / TAU - uf[1]];
      phi(pm[0], pm[1], ph);
      for (let k = 0; k < F; k++) phf[k] += al * (ph[k] - phf[k]);
      const aE = dt / P.tauE;
      for (let h = 0; h < heads.length; h++) {
        const T = heads[h]; let px = 0, py = 0;
        for (let k = 0; k < F; k++) { px += T[2 * k] * phf[k]; py += T[2 * k + 1] * phf[k]; }
        E[h] += aE * ((y[0] - px) ** 2 + (y[1] - py) ** 2 - E[h]);
      }
      cur = chooseHead(); lastUse[cur] = t;
      const T = heads[cur];
      let wx = 0, wy = 0; for (let k = 0; k < F; k++) { wx += T[2 * k] * ph[k]; wy += T[2 * k + 1] * ph[k]; }
      const uu = [m * (ad[0] - lam * ev[0]) - K * s[0] - wx, m * (ad[1] - lam * ev[1]) - K * s[1] - wy];
      for (let k = 0; k < F; k++) for (let a = 0; a < 2; a++) { const i = 2 * k + a; T[i] += dt * (P.Gamma * ph[k] * s[a] - P.sigma * T[i]); }
      vlp[0] += al * (vm[0] - vlp[0]); vlp[1] += al * (vm[1] - vlp[1]);
      uf[0] += al * (uu[0] - uf[0]); uf[1] += al * (uu[1] - uf[1]);
      const wt = windAt(wind, p[0], p[1]);
      v = [v[0] + dt * (uu[0] + wt[0]) / m, v[1] + dt * (uu[1] + wt[1]) / m];
      p = [p[0] + dt * v[0], p[1] + dt * v[1]];
      t += dt;
      const ns = Math.min(P.nSeg - 1, Math.floor(t / P.segLen));
      if (ns !== seg) { seg = ns; label = sched[seg]; wind = winds[label]; }
      return Math.hypot(p[0] - pd[0], p[1] - pd[1]);
    }

    reset(seed);
    return {
      P, step, reset, headWind, windAt: (x, y) => windAt(wind, x, y),
      get t() { return t; }, get p() { return p; }, get label() { return label; }, get head() { return cur; }, get seg() { return seg; },
      get sched() { return sched; }, get E() { return E; }, get u() { return u; }, get used() { return used; },
      get duration() { return P.segLen * P.nSeg; }, target: tt => [P.R * Math.cos(OMEGA * tt), P.R * Math.sin(OMEGA * tt)],
    };
  }

  const api = { create, DEFAULTS, dt, F };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ContextModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
