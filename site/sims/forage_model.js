// Stage 3 (and 2b) model: a forager with an energy reserve, four food sites, recurring seasons, optional transient
// "blights" and an optional irrelevant sensed channel z. Learning is sparse: one outcome per visit.
// Shared by the page (sims/forage.js) and the sweeps (tools/stage3.js). Pre-registration: see the page, Stage 3.
//
// Fast parameters: per-site food predictions Q_i and readings Z_i, updated after each visit by Eq. 1 in discrete form
//   Q_i += g*alpha*(r - Q_i) - sigma*(Q_i - 0.5)
// Gates (P.gate), global unless named per channel:
//   'const' g=1 | 'dead' g=2 if any |PE| > theta else 0 | 'ph' Pearce-Hall associability over all channels
//   'phc' Pearce-Hall per channel | 'idbd' IDBD step size per prediction | 'homeo' g=min(2, d/d0), d = 1 - energy
//   'homeoph' (d/d0)*(A/A0) clipped to [0, 2]
// Memory (P.mem): 'single' one table | 'oracle' one table per season, told the season | 'field' four tables chosen by a
//   dynamic neural field over their recent food prediction error (log scale), as in Stage 2.
//   'bayes' / 'fieldbayes' Stage 2c Bayesian bank (field-carried) | 'twospeed' / 'fieldtwo' Stage 5: the belief uses a slow
//   per-season summary S (rate max(betaS, 1/(n+2))) while the fast table (alpha) drives choices.

(function (root) {
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }
  const dt = 0.05;
  const SITES = [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]];
  const DEFAULTS = {
    gate: 'const', mem: 'single', alpha: 0.2, sigma: 0.01,
    theta: 0.5, A0: 0.3, etaA: 0.1, metaRate: 0.01, d0: 0.3,
    hazard: 1 / 40, betaS: 0.1,
    novelty: 0.3, etaE: 0.3, kappa: 2, eps: 0.02, Eref: 0.3, tauU: 1, hRest: -0.5, wExc: 1, wInh: 1.5, beta: 4,
    transients: false, irrelevant: false,
    seasonLen: 120, nSeasons: 20, speed: 0.5, visitTime: 2, drain: 0.05, foodGain: 0.25,
    temp: 0.1, travelCost: 0.1, pGood: 0.8, pBad: 0.2, blightRate: 1 / 60, blightLen: 15, zJumpRate: 1 / 10, zNoise: 0.3,
  };

  function create(seed = 1, params = {}) {
    const P = Object.assign({}, DEFAULTS, params);
    let Rw, Rn, Rc, Rb, Rz;
    let goods, sched, season, t, pos, target, eating, eatT, h, intake, starveT;
    let tables, S, Sn, used, E, u, cur, A, Af, Az, Zp, beta, htr, blight, zMu, log, curSeasonIdx = 0, lastG = 1, gSum = 0, gN = 0, bel, belNew;

    function reset(newSeed = seed) {
      seed = newSeed;
      Rw = rng(seed * 5 + 1); Rn = rng(seed * 5 + 2); Rc = rng(seed * 5 + 3); Rb = rng(seed * 5 + 4); Rz = rng(seed * 5 + 5);
      const perm = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(Rw.u() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
      goods = perm.slice(0, 3);
      sched = []; for (let k = 0; k < P.nSeasons; k++) { let c; do c = Math.floor(Rw.u() * 3); while (k && c === sched[k - 1]); sched.push(c); }
      season = sched[0]; t = 0; pos = [0, 0]; target = Math.floor(Rc.u() * 4); eating = false; eatT = 0;
      h = 1; intake = 0; starveT = 0;
      const nT = P.mem === 'single' ? 1 : 4;
      tables = Array.from({ length: nT }, () => new Float64Array(4).fill(0.5));
      S = Array.from({ length: nT }, () => new Float64Array(4).fill(0.5)); Sn = Array.from({ length: nT }, () => new Float64Array(4));
      used = new Array(nT).fill(false); used[0] = true; cur = 0;
      E = new Float64Array(nT).fill(P.novelty); u = new Float64Array(nT).fill(P.hRest); u[0] = 1;
      A = P.A0; Af = P.A0; Az = P.A0; Zp = new Float64Array(4).fill(1);
      const b0 = Math.log(P.alpha);
      beta = { f: new Float64Array(4).fill(b0), z: new Float64Array(4).fill(b0) }; htr = { f: new Float64Array(4), z: new Float64Array(4) };
      blight = new Float64Array(4); zMu = Float64Array.from({ length: 4 }, () => 2 * Rz.u());
      log = []; curSeasonIdx = 0; lastG = 1; gSum = 0; gN = 0;
      bel = new Float64Array(nT); bel[0] = 1; belNew = 0;
    }
    const pFood = i => blight[i] > 0 ? 0 : (i === goods[season] ? P.pGood : P.pBad);
    const sg = x => 1 / (1 + Math.exp(-P.beta * x));
    const clip = x => Math.max(0, Math.min(2, x));

    function chooseNext() {
      const Q = tables[cur]; const w = [];
      let mx = -Infinity;
      for (let i = 0; i < 4; i++) { const d = Math.hypot(SITES[i][0] - pos[0], SITES[i][1] - pos[1]); w[i] = (Q[i] - P.travelCost * d) / P.temp; mx = Math.max(mx, w[i]); }
      let s = 0; for (let i = 0; i < 4; i++) { w[i] = Math.exp(w[i] - mx); s += w[i]; }
      let r = Rc.u() * s; for (let i = 0; i < 4; i++) { r -= w[i]; if (r <= 0) return i; } return 3;
    }

    function learn(i, r, z) {
      const Q = tables[cur];
      const pef = r - Q[i], pez = P.irrelevant ? z - Zp[i] : 0;
      const ape = P.irrelevant ? (Math.abs(pef) + Math.abs(pez)) / 2 : Math.abs(pef);
      const d = 1 - h;
      let gf = 1, gz = 1;
      switch (P.gate) {
        case 'dead': gf = gz = (Math.abs(pef) > P.theta || Math.abs(pez) > P.theta) ? 2 : 0; break;
        case 'ph': A += P.etaA * (ape - A); gf = gz = clip(A / P.A0); break;
        case 'phc': Af += P.etaA * (Math.abs(pef) - Af); Az += P.etaA * (Math.abs(pez) - Az); gf = clip(Af / P.A0); gz = clip(Az / P.A0); break;
        case 'homeo': gf = gz = Math.min(2, d / P.d0); break;
        case 'homeoph': A += P.etaA * (ape - A); gf = gz = clip((d / P.d0) * (A / P.A0)); break;
      }
      let af = gf * P.alpha, az = gz * P.alpha;
      if (P.gate === 'idbd') { // Sutton (1992), scalar input x = 1; step size clipped to [0, 2*alpha]
        for (const [c, pe] of [['f', pef], ['z', pez]]) {
          beta[c][i] += P.metaRate * pe * htr[c][i];
          const a = Math.min(2 * P.alpha, Math.exp(beta[c][i])); beta[c][i] = Math.log(a);
          htr[c][i] = htr[c][i] * Math.max(0, 1 - a) + a * pe;
          if (c === 'f') af = a; else az = a;
        }
      }
      // memory evidence: every table's food prediction error at this site
      for (let k = 0; k < tables.length; k++) if (used[k]) E[k] += P.etaE * ((r - tables[k][i]) ** 2 - E[k]);
      if (P.mem === 'bayes' || P.mem === 'fieldbayes' || P.mem === 'twospeed' || P.mem === 'fieldtwo') bayesUpdate(i, r, af);
      else Q[i] += af * pef - P.sigma * (Q[i] - 0.5);
      if (P.irrelevant) Zp[i] += az * pez - P.sigma * (Zp[i] - 1);
      log.push({ t, site: i, r, g: (P.gate === 'idbd' ? af / P.alpha : gf) });
      if (log.length > 400) log.shift();
      lastG = P.gate === 'idbd' ? af / P.alpha : gf; gSum += lastG; gN++;
    }

    // Bayesian bank (Stage 2c): belief over stored tables and a "new season" hypothesis, with a hazard rate per visit.
    function bayesUpdate(i, r, af) {
      const n = tables.length, U = []; for (let k = 0; k < n; k++) if (used[k]) U.push(k);
      const unif = P.hazard / (U.length + 1);
      let Z = 0;
      const two = P.mem === 'twospeed' || P.mem === 'fieldtwo';
      for (const k of U) { const q = Math.min(0.95, Math.max(0.05, (two ? S : tables)[k][i])); bel[k] = ((1 - P.hazard) * bel[k] + unif) * (r ? q : 1 - q); Z += bel[k]; }
      belNew = ((1 - P.hazard) * belNew + unif) * 0.5; Z += belNew;
      for (const k of U) bel[k] /= Z; belNew /= Z;
      // every stored table learns in proportion to its belief
      for (const k of U) { const T = tables[k]; T[i] += af * bel[k] * (r - T[i]) - P.sigma * (T[i] - 0.5); }
      if (two) for (const k of U) { Sn[k][i] += bel[k]; const b = Math.max(P.betaS, 1 / (Sn[k][i] + 2)); S[k][i] += b * bel[k] * (r - S[k][i]); }
      if (P.mem === 'bayes' || P.mem === 'twospeed') {
        let best = U[0]; for (const k of U) if (bel[k] > bel[best]) best = k;
        if (belNew > bel[best]) { const k = recruit(); bel[k] = belNew; belNew = 0; T0fill(k, i, r); best = k; }
        cur = best;
      }
    }
    function T0fill(k, i, r) { tables[k].fill(0.5); tables[k][i] += P.alpha * (r - 0.5); S[k].fill(0.5); Sn[k].fill(0); Sn[k][i] = 1; S[k][i] += 0.5 * (r - 0.5); }
    function recruit() {
      let k = used.indexOf(false);
      if (k < 0) { k = 0; for (let j = 1; j < tables.length; j++) if (bel[j] < bel[k]) k = j; }
      used[k] = true; return k;
    }

    function updateMemory() {
      if (P.mem === 'bayes' || P.mem === 'twospeed') return;
      if (P.mem === 'fieldbayes' || P.mem === 'fieldtwo') { // field carries the choice; its input is the log belief (centred on a uniform belief)
        const n = tables.length; let nU = 0; for (let k = 0; k < n; k++) if (used[k]) nU++;
        const ref = Math.log(1 / (nU + 1));
        let Su = 0; for (let k = 0; k < n; k++) Su += sg(u[k]);
        for (let k = 0; k < n; k++) {
          const inp = P.kappa * (Math.log((used[k] ? bel[k] : belNew) + 1e-3) - ref);
          const fk = sg(u[k]);
          u[k] += dt / P.tauU * (-u[k] + P.hRest + P.wExc * fk - P.wInh * (Su - fk) + inp);
        }
        let w = 0; for (let k = 1; k < n; k++) if (u[k] > u[w]) w = k;
        if (!used[w]) { used[w] = true; tables[w].fill(0.5); S[w].fill(0.5); Sn[w].fill(0); bel[w] = belNew; belNew = 0; }
        cur = w; return;
      }
      const n = tables.length;
      if (P.mem === 'single') { cur = 0; return; }
      if (P.mem === 'oracle') { cur = season; used[season] = true; return; }
      let Su = 0; for (let k = 0; k < n; k++) Su += sg(u[k]);
      for (let k = 0; k < n; k++) {
        const inp = -P.kappa * Math.log(((used[k] ? E[k] : P.novelty) + P.eps) / P.Eref);   // centred: E = Eref gives zero input
        const fk = sg(u[k]);
        u[k] += dt / P.tauU * (-u[k] + P.hRest + P.wExc * fk - P.wInh * (Su - fk) + inp);
      }
      let w = 0; for (let k = 1; k < n; k++) if (u[k] > u[w]) w = k;
      if (!used[w]) { used[w] = true; tables[w].fill(0.5); E[w] = P.novelty; }
      cur = w;
    }

    function step() {
      // world events
      for (let i = 0; i < 4; i++) if (blight[i] > 0) blight[i] -= dt;
      if (P.transients && Rb.u() < P.blightRate * dt) blight[Math.floor(Rb.u() * 4)] = P.blightLen;
      if (P.irrelevant) for (let i = 0; i < 4; i++) if (Rz.u() < P.zJumpRate * dt) zMu[i] = 2 * Rz.u();
      // agent
      let ate = 0;
      if (eating) {
        eatT -= dt;
        if (eatT <= 0) {
          eating = false;
          const r = Rn.u() < pFood(target) ? 1 : 0;
          const z = zMu[target] + P.zNoise * Rn.gauss();
          if (r) { h = Math.min(1, h + P.foodGain); intake++; ate = 1; }
          learn(target, r, z);
          target = chooseNext();
        }
      } else {
        const g = SITES[target], dx = g[0] - pos[0], dy = g[1] - pos[1], dist = Math.hypot(dx, dy), stepL = P.speed * dt;
        if (dist <= stepL) { pos = [g[0], g[1]]; eating = true; eatT = P.visitTime; }
        else { pos = [pos[0] + dx / dist * stepL, pos[1] + dy / dist * stepL]; }
      }
      updateMemory();
      h = Math.max(0, h - P.drain * dt);
      if (h < 0.1) starveT += dt;
      t += dt;
      const k = Math.min(P.nSeasons - 1, Math.floor(t / P.seasonLen));
      if (sched[k] !== season || k !== curSeasonIdx) { curSeasonIdx = k; season = sched[k]; }
      return ate;
    }
    reset(seed);
    return {
      P, step, reset, SITES,
      get t() { return t; }, get pos() { return pos; }, get h() { return h; }, get intake() { return intake; }, get starveT() { return starveT; },
      get season() { return season; }, get seasonIdx() { return curSeasonIdx; }, get sched() { return sched; }, get goods() { return goods; },
      get Q() { return tables[cur]; }, get S() { return S[cur]; }, get bel() { return bel; }, get table() { return cur; }, get used() { return used; }, get E() { return E; }, get g() { return lastG; }, get meanG() { return gN ? gSum / gN : 1; },
      get blight() { return blight; }, get target() { return target; }, get eating() { return eating; }, get Zp() { return Zp; }, get zMu() { return zMu; },
      pFood, get duration() { return P.seasonLen * P.nSeasons; },
    };
  }
  const api = { create, DEFAULTS, dt, SITES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ForageModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
