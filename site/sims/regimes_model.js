// Stage 6 model: the Stage 1 point mass chasing a target round a circle, in a world that changes in kind:
//   'wind'  a steady spatial wind (fixed per seed) plus random gusts
//   'rocks' no wind; three rocks on the path (fixed per seed); contact pushes back and a bump sensor reports it
//   'both'  wind and rocks together
// Schedules (P.schedule): 'random' next kind drawn from the other two, period 40-120 s (used for all results);
//   'fixed' wind, rocks, wind, both (90 s each, repeating); 'manual' only P.setRegime / next() changes it.
// Learners (P.learner), all with the same controller and features:
//   'none' | 'classic' gradient law on tracking error s (Slotine-Li) with leak sigma
//   'plastic' same law, error e = s - kappa * f_bump (bump sensor), one set of weights
//   'bank' up to 3 copies of the plastic weights; winner-take-all with memory of each copy's last cost; a fresh
//          copy when all copies do worse than P.novelty | 'oracle' one copy per kind, told the kind.
// Shared by the page (sims/regimes.js) and the sweeps (tools/stage6.js).
(function (root) {
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }
  const KINDS = ['wind', 'rocks', 'both'];
  const DEFAULTS = {
    learner: 'plastic', Gamma: 8, sigma: 0.05, kappa: 1, novelty: 0.12, tauE: 1, minDwell: 2,
    schedule: 'random', nPeriods: 16, pMin: 40, pMax: 120, fixedLen: 90,
    noise: 0.02, gusts: true, gustAmp: 3, windAmp: 1,
    rockR: 0.09, agentR: 0.03, kc: 300, bc: 10, touchCost: 0.5,
  };
  const NC = 9, F = NC * NC + 1, WIDTH = 0.16, m = 1, K = 4, lam = 3, dt = 0.004, OMEGA = 0.8, R = 0.6;
  const centers = [];
  for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) centers.push([-1 + 0.25 * i, -1 + 0.25 * j]);
  function phi(x, y, out) {
    for (let k = 0; k < NC * NC; k++) {
      const dx = x - centers[k][0], dy = y - centers[k][1], q = (dx * dx + dy * dy) / (2 * WIDTH * WIDTH);
      out[k] = q > 12 ? 0 : Math.exp(-q);
    }
    out[F - 1] = 1; return out;
  }

  function create(seed = 1, params = {}) {
    const P = Object.assign({}, DEFAULTS, params);
    const nH = P.learner === 'bank' || P.learner === 'oracle' ? 3 : 1;
    const heads = Array.from({ length: nH }, () => new Float64Array(F * 2));
    const ph = new Float64Array(F), buf = new Float64Array(F);
    let Rs, Rw, Rr, Rg, Rn, wind, rocks, sched, kind, periodIdx, t, p, v, gust, gustT, cur, used, E, dwell, touching, fb, lastCost;

    function reset(newSeed = seed) {
      seed = newSeed;
      Rs = rng(seed * 7 + 1); Rw = rng(seed * 7 + 2); Rr = rng(seed * 7 + 3); Rg = rng(seed * 7 + 4); Rn = rng(seed * 7 + 5);
      const a = Rw.u() * 2 * Math.PI;
      wind = { cx: P.windAmp * Math.cos(a), cy: P.windAmp * Math.sin(a), A: 0.8 + 1.2 * Rw.u(), kx: 1 + Rw.u() * 1.5, ky: 1 + Rw.u() * 1.5, ph: Rw.u() * 6.28 };
      const a0 = Rr.u() * 2 * Math.PI;
      rocks = [0, 1, 2].map(i => { const b = a0 + i * 2 * Math.PI / 3 + (Rr.u() - 0.5) * 0.8; return [R * Math.cos(b), R * Math.sin(b)]; });
      sched = []; let st = 0, k = 'wind';
      for (let i = 0; i < P.nPeriods; i++) {
        const len = P.schedule === 'fixed' ? P.fixedLen : P.pMin + (P.pMax - P.pMin) * Rs.u();
        sched.push({ kind: P.schedule === 'fixed' ? ['wind', 'rocks', 'wind', 'both'][i % 4] : k, start: st, end: st + len });
        st += len;
        const others = KINDS.filter(x => x !== k); k = others[Math.floor(Rs.u() * 2)];
      }
      periodIdx = 0; kind = sched[0].kind; t = 0;
      const s0 = target(0); p = [...s0.pd]; v = [...s0.vd];
      gust = [0, 0]; gustT = 0; heads.forEach(h => h.fill(0));
      cur = 0; used = new Array(nH).fill(false); used[0] = true; E = new Float64Array(nH).fill(P.novelty); E[0] = 0; dwell = 0;
      touching = false; fb = [0, 0]; lastCost = 0;
    }
    function target(tt) {
      return { pd: [R * Math.cos(OMEGA * tt), R * Math.sin(OMEGA * tt)], vd: [-R * OMEGA * Math.sin(OMEGA * tt), R * OMEGA * Math.cos(OMEGA * tt)],
               ad: [-R * OMEGA * OMEGA * Math.cos(OMEGA * tt), -R * OMEGA * OMEGA * Math.sin(OMEGA * tt)] };
    }
    const hasWind = () => kind !== 'rocks', hasRocks = () => kind !== 'wind';
    function trueWind(x, y) {
      if (!hasWind()) return [0, 0];
      return [wind.cx + wind.A * Math.sin(wind.ky * Math.PI * y + wind.ph), wind.cy + wind.A * Math.cos(wind.kx * Math.PI * x)];
    }
    function headOut(h, x, y) { // the learned push the agent subtracts from its command (wind estimate + learned avoidance)
      phi(x, y, buf); const T = heads[h]; let wx = 0, wy = 0;
      for (let k = 0; k < F; k++) if (buf[k]) { wx += T[2 * k] * buf[k]; wy += T[2 * k + 1] * buf[k]; }
      return [wx, wy];
    }
    function setRegime(k) { kind = k; }
    function advanceSchedule() {
      if (P.schedule === 'manual') return;
      while (periodIdx < sched.length - 1 && t >= sched[periodIdx].end) { periodIdx++; kind = sched[periodIdx].kind; }
    }
    function next() { // manual: jump to one of the other two kinds at random
      const others = KINDS.filter(x => x !== kind); kind = others[Math.floor(Rs.u() * 2)];
    }

    function step() {
      advanceSchedule();
      const { pd, vd, ad } = target(t);
      const pm = [p[0] + 0.2 * P.noise * Rn.gauss(), p[1] + 0.2 * P.noise * Rn.gauss()];
      const vm = [v[0] + P.noise * Rn.gauss(), v[1] + P.noise * Rn.gauss()];
      const ev = [vm[0] - vd[0], vm[1] - vd[1]], ep = [pm[0] - pd[0], pm[1] - pd[1]];
      const s = [ev[0] + lam * ep[0], ev[1] + lam * ep[1]];
      // memory: which copy of the weights to use
      if (P.learner === 'oracle') cur = KINDS.indexOf(kind);
      else if (P.learner === 'bank') {
        dwell += dt;
        if (dwell >= P.minDwell) {
          let best = -1; for (let k = 0; k < nH; k++) if (k !== cur && used[k] && (best < 0 || E[k] < E[best])) best = k;
          const free = used.indexOf(false);
          if (best >= 0 && E[cur] > E[best] && (free < 0 || E[best] < P.novelty)) { cur = best; dwell = 0; E[cur] = 0.5 * (E[cur] + P.novelty); }
          else if (free >= 0 && E[cur] > P.novelty && (best < 0 || E[best] >= P.novelty)) {
            used[free] = true; heads[free].set(heads[cur]); E[free] = 0; cur = free; dwell = 0;
          }
        }
      }
      const T = heads[cur];
      phi(pm[0], pm[1], ph);
      let wx = 0, wy = 0; for (let k = 0; k < F; k++) if (ph[k]) { wx += T[2 * k] * ph[k]; wy += T[2 * k + 1] * ph[k]; }
      const u = [m * (ad[0] - lam * ev[0]) - K * s[0] - wx, m * (ad[1] - lam * ev[1]) - K * s[1] - wy];
      // learning
      if (P.learner !== 'none') {
        const kap = P.learner === 'classic' ? 0 : P.kappa;
        const e0 = s[0] - kap * fb[0], e1 = s[1] - kap * fb[1];
        for (let k = 0; k < F; k++) {
          const i = 2 * k;
          if (ph[k]) { T[i] += dt * (P.Gamma * ph[k] * e0 - P.sigma * T[i]); T[i + 1] += dt * (P.Gamma * ph[k] * e1 - P.sigma * T[i + 1]); }
          else if (P.sigma) { T[i] -= dt * P.sigma * T[i]; T[i + 1] -= dt * P.sigma * T[i + 1]; }
        }
      }
      // world
      if (P.gusts && hasWind()) {
        if (gustT <= 0 && Rg.u() < dt / 3) { const a = Rg.u() * 6.28, A = P.gustAmp * (1 + Rg.u()); gust = [A * Math.cos(a), A * Math.sin(a)]; gustT = 0.4; }
        if (gustT > 0) gustT -= dt; else gust = [0, 0];
      } else { gust = [0, 0]; gustT = 0; }
      const wt = trueWind(p[0], p[1]);
      let fc = [0, 0]; touching = false;
      if (hasRocks()) for (const c of rocks) {
        const dx = p[0] - c[0], dy = p[1] - c[1], d = Math.hypot(dx, dy), pen = P.rockR + P.agentR - d;
        if (pen > 0 && d > 1e-9) {
          const n = [dx / d, dy / d], vn = v[0] * n[0] + v[1] * n[1];
          const f = P.kc * pen - P.bc * Math.min(0, vn);
          fc[0] += f * n[0]; fc[1] += f * n[1]; touching = true;
        }
      }
      fb = fc;   // bump sensor (read at the next step)
      v = [v[0] + dt * (u[0] + wt[0] + gust[0] + fc[0]) / m, v[1] + dt * (u[1] + wt[1] + gust[1] + fc[1]) / m];
      p = [p[0] + dt * v[0], p[1] + dt * v[1]];
      t += dt;
      const err = Math.hypot(p[0] - pd[0], p[1] - pd[1]);
      lastCost = err + (touching ? P.touchCost : 0);
      if (P.learner === 'bank') E[cur] += dt / P.tauE * (lastCost - E[cur]);
      return lastCost;
    }
    reset(seed);
    return {
      P, step, reset, setRegime, next, target, trueWind, headOut, rocks: () => rocks, KINDS,
      get t() { return t; }, get p() { return p; }, get kind() { return kind; }, get sched() { return sched; }, get periodIdx() { return periodIdx; },
      get touching() { return touching; }, get gust() { return gust; }, get head() { return cur; }, get used() { return used; }, get E() { return E; },
      get err() { const { pd } = target(t); return Math.hypot(p[0] - pd[0], p[1] - pd[1]); }, get cost() { return lastCost; },
      get duration() { return sched[sched.length - 1].end; },
    };
  }
  const api = { create, DEFAULTS, dt, KINDS, F };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RegimesModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
