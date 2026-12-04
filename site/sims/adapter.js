// Sim 1: the fast adapter alone (layer ii of the survey's direction).
//
// A unit point mass tracks a moving target in a 2D wind field it does not know.
// Control: u = m(a_d - lambda*v_err) - K*s - w_hat,   s = v_err + lambda*p_err
// Wind estimate: w_hat = Theta^T phi(p), phi = 5x5 Gaussian RBFs + bias (the "slow prior" feature map).
// Fast update (survey Eq. 1):  dTheta = g * Gamma * phi * s^T  - sigma * (Theta - Theta_bar),  Theta_bar = 0.
// With g = 1 and sigma = 0 this is the textbook Lyapunov adaptive law (Slotine & Li); sigma > 0 is
// Ioannou's sigma-modification (leak). Wind parts the features cannot express (velocity drag, gusts)
// are there to show where the fast layer cannot reach.

(function () {
  const root = document.getElementById('sim-adapter');
  if (!root) return;
  const { el, slider, select, check, button, StripChart, fit, rng, whenVisible } = NB;

  // ---- layout ----
  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Point mass tracking a target in a wind field' });
  const strip = el('canvas', { class: 'sim-strip', 'aria-label': 'Tracking error, adapter size and gate over time' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });
  root.append(el('div', { class: 'sim-views' }, world, strip), readout, panel);

  // ---- parameters ----
  const P = { Gamma: 4, sigma: 0, R: 0.6, noise: 0.02, drag: 0, gate: 'const', s0: 0.15, gusts: false, speed: 1 };
  const g1 = el('div', { class: 'ctl-group' }), g2 = el('div', { class: 'ctl-group' });
  panel.append(g1, g2);
  g1.append(el('div', { class: 'ctl-head' }, 'Adapter'));
  slider(g1, { label: 'gain Γ', min: 0, max: 20, step: 0.5, value: P.Gamma, fmt: v => (+v).toFixed(1), onInput: v => P.Gamma = v,
    title: 'How fast the fast parameters move' });
  slider(g1, { label: 'leak σ', min: 0, max: 2, step: 0.05, value: P.sigma, onInput: v => P.sigma = v,
    title: 'Pulls the fast parameters back to zero; bounds drift, but forgets' });
  select(g1, { label: 'gate g', value: P.gate, onInput: v => P.gate = v, options: [
    ['const', 'always on (g = 1)'], ['off', 'off (g = 0, no learning)'], ['err', 'error-sized, with dead zone']] });
  slider(g1, { label: 'gate threshold', min: 0.02, max: 0.5, step: 0.01, value: P.s0, onInput: v => P.s0 = v,
    title: 'For the error-sized gate: errors below half this value do not drive learning' });
  g2.append(el('div', { class: 'ctl-head' }, 'World'));
  slider(g2, { label: 'excitation', min: 0, max: 0.9, step: 0.05, value: P.R, onInput: v => P.R = v,
    title: 'Radius of the target circle. 0 = hold still, so the adapter sees little of the field' });
  slider(g2, { label: 'sensor noise', min: 0, max: 0.3, step: 0.01, value: P.noise, onInput: v => P.noise = v });
  slider(g2, { label: 'unmodeled drag', min: 0, max: 3, step: 0.1, value: P.drag, fmt: v => (+v).toFixed(1), onInput: v => P.drag = v,
    title: 'A velocity-dependent force the position features cannot express' });
  check(g2, { label: 'random gusts (transient, should not be learned)', value: P.gusts, onInput: v => P.gusts = v });
  slider(g2, { label: 'sim speed', min: 0.25, max: 4, step: 0.25, value: P.speed, fmt: v => `${(+v).toFixed(2)}×`, onInput: v => P.speed = v });
  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Shift the wind', () => newWind());
  button(btns, 'Forget (Θ = 0)', () => Theta.fill(0));
  button(btns, 'Reset', () => reset());

  // ---- model ----
  const NC = 5, F = NC * NC + 1, width = 0.35, m = 1, K = 4, lam = 3, dt = 0.004;
  const centers = [];
  for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) centers.push([-1 + 0.5 * i, -1 + 0.5 * j]);
  function phi(x, y, out) {
    for (let k = 0; k < NC * NC; k++) {
      const dx = x - centers[k][0], dy = y - centers[k][1];
      out[k] = Math.exp(-(dx * dx + dy * dy) / (2 * width * width));
    }
    out[F - 1] = 1; return out;
  }
  const Theta = new Float64Array(F * 2); // column-major: [k*2 + axis]
  const ph = new Float64Array(F);
  let R = rng(7), wind, p, v, t, gust, gustT, trail;

  function newWind() {
    const a = R.u() * 2 * Math.PI;
    wind = { cx: 1.2 * Math.cos(a), cy: 1.2 * Math.sin(a), A: 0.8 + 1.2 * R.u(), kx: 1 + R.u() * 1.5, ky: 1 + R.u() * 1.5, ph: R.u() * 6.28 };
  }
  function trueWind(x, y) { // in (approximately) the span of the RBF features
    return [wind.cx + wind.A * Math.sin(wind.ky * Math.PI * y + wind.ph), wind.cy + wind.A * Math.cos(wind.kx * Math.PI * x)];
  }
  function estWind(x, y) {
    phi(x, y, ph); let wx = 0, wy = 0;
    for (let k = 0; k < F; k++) { wx += Theta[2 * k] * ph[k]; wy += Theta[2 * k + 1] * ph[k]; }
    return [wx, wy];
  }
  function reset() {
    R = rng(7); newWind(); Theta.fill(0);
    p = [0.6, 0]; v = [0, 0]; t = 0; gust = [0, 0]; gustT = 0; trail = []; chart.clear(); errWin.length = 0;
  }

  const chart = new StripChart(strip, [
    { name: 'tracking error |p − p_d|', color: 'var(--c1)', max: 0.5 },
    { name: 'adapter size ‖Θ‖', color: 'var(--c2)', max: 20 },
    { name: 'gate g', color: 'var(--c3)', max: 1 }], 20);
  // canvas strokeStyle cannot read CSS variables directly; resolve them once per frame
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();

  const errWin = []; let lastG = 1;
  function step() {
    const w = 0.8; // target angular speed, rad/s
    const pd = [P.R * Math.cos(w * t), P.R * Math.sin(w * t)];
    const vd = [-P.R * w * Math.sin(w * t), P.R * w * Math.cos(w * t)];
    const ad = [-P.R * w * w * Math.cos(w * t), -P.R * w * w * Math.sin(w * t)];
    // the controller and adapter only see noisy measurements
    const pm = [p[0] + 0.2 * P.noise * R.gauss(), p[1] + 0.2 * P.noise * R.gauss()];
    const vm = [v[0] + P.noise * R.gauss(), v[1] + P.noise * R.gauss()];
    const ev = [vm[0] - vd[0], vm[1] - vd[1]], ep = [pm[0] - pd[0], pm[1] - pd[1]];
    const s = [ev[0] + lam * ep[0], ev[1] + lam * ep[1]];
    const wh = estWind(pm[0], pm[1]); // also fills ph = phi(pm)
    const u = [m * (ad[0] - lam * ev[0]) - K * s[0] - wh[0], m * (ad[1] - lam * ev[1]) - K * s[1] - wh[1]];
    // gate
    const sn = Math.hypot(s[0], s[1]);
    let g = 1;
    if (P.gate === 'off') g = 0;
    else if (P.gate === 'err') g = Math.max(0, Math.min(1, (sn - P.s0 / 2) / (P.s0 / 2)));
    lastG = g;
    // fast update, survey Eq. 1
    for (let k = 0; k < F; k++) for (let a = 0; a < 2; a++) {
      const i = 2 * k + a;
      Theta[i] += dt * (g * P.Gamma * ph[k] * s[a] - P.sigma * Theta[i]);
    }
    // world
    if (P.gusts) {
      if (gustT <= 0 && R.u() < dt / 3) { const a = R.u() * 6.28, A = 3 + 3 * R.u(); gust = [A * Math.cos(a), A * Math.sin(a)]; gustT = 0.4; }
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

  function drawWorld() {
    const ctx = world.getContext('2d'), W = world.width, H = world.height, S = Math.min(W, H) / 2.6;
    const X = x => W / 2 + x * S, Y = y => H / 2 - y * S;
    ctx.clearRect(0, 0, W, H);
    // true wind (grey) and the agent's estimate (accent), on a 9x9 grid
    const arrow = (x, y, wx, wy, col) => {
      const k = 0.09, x2 = x + k * wx, y2 = y + k * wy;
      ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(x2), Y(y2), 1.6 * devicePixelRatio, 0, 7); ctx.fill();
    };
    ctx.lineWidth = 1.2 * devicePixelRatio;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
      const x = -1 + i * 0.25, y = -1 + j * 0.25;
      const wt = trueWind(x, y); arrow(x, y, wt[0], wt[1], css('--muted-2'));
      const we = estWind(x, y); arrow(x, y, we[0], we[1], css('--c2'));
    }
    // target path, trail, target, agent
    ctx.strokeStyle = css('--rule'); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(X(0), Y(0), P.R * S, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = css('--c1'); ctx.globalAlpha = 0.5; ctx.beginPath();
    trail.forEach((q, i) => i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))); ctx.stroke(); ctx.globalAlpha = 1;
    const w = 0.8, pd = [P.R * Math.cos(w * t), P.R * Math.sin(w * t)];
    ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.5 * devicePixelRatio;
    ctx.beginPath(); ctx.arc(X(pd[0]), Y(pd[1]), 6 * devicePixelRatio, 0, 7); ctx.stroke();
    ctx.fillStyle = css('--c1'); ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 5 * devicePixelRatio, 0, 7); ctx.fill();
    if (gust[0] || gust[1]) { ctx.fillStyle = css('--c3'); ctx.font = `${12 * devicePixelRatio}px system-ui`; ctx.fillText('gust', X(p[0]) + 8 * devicePixelRatio, Y(p[1]) - 8 * devicePixelRatio); }
    ctx.fillStyle = css('--muted'); ctx.font = `${11 * devicePixelRatio}px system-ui`;
    ctx.fillText('grey: true wind   colour: agent’s estimate Θᵀφ', 8 * devicePixelRatio, H - 8 * devicePixelRatio);
  }

  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    const n = Math.round(4 * P.speed);
    let e = 0;
    for (let i = 0; i < n * 2; i++) e = step();
    errWin.push(e); if (errWin.length > 300) errWin.shift();
    trail.push([...p]); if (trail.length > 400) trail.shift();
    chart.series[0].color = css('--c1'); chart.series[1].color = css('--c2'); chart.series[2].color = css('--c3');
    chart.push(t, [e, thetaNorm(), lastG]);
    drawWorld(); chart.draw();
    const rms = Math.sqrt(errWin.reduce((a, b) => a + b * b, 0) / errWin.length);
    readout.textContent = `t = ${t.toFixed(1)} s · RMS tracking error (last ~5 s) = ${rms.toFixed(3)} · ‖Θ‖ = ${thetaNorm().toFixed(2)}`;
    raf = requestAnimationFrame(frame);
  }
  // Hook for the headless runner (Stage 0): run the same model without drawing.
  root.__sim = { P, step, reset, newWind, thetaNorm, get t() { return t; }, forget: () => Theta.fill(0) };

  function resize() { fit(world); fit(strip); }
  addEventListener('resize', resize);
  resize(); reset();
  whenVisible(root, () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
                    () => { running = false; cancelAnimationFrame(raf); });
})();
