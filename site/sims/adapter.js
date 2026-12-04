// Sim 1 view: draws sims/adapter_model.js (the same model the Stage 1 sweeps run) and wires its sliders.
(function () {
  const root = document.getElementById('sim-adapter');
  if (!root || !window.AdapterModel) return;
  const { el, slider, select, check, button, StripChart, legend, fit, whenVisible } = NB;

  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Point mass tracking a target in a wind field' });
  const strip = el('canvas', { class: 'sim-strip', 'aria-label': 'Tracking error, adapter size and gate over time' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });
  root.append(legend([['dot', '--c1', 'agent'], ['trail', '--c1', 'its recent path'], ['ring', '--ink', 'target it chases'],
    ['dash', '--muted-2', 'path to follow'], ['arrow', '--muted-2', 'true wind'], ['arrow', '--c2', 'agent’s guess of the wind'],
    ['line', '--c3', '“gust” = a gust is blowing']], 'Key, left panel'),
    el('div', { class: 'sim-views' }, world, strip), readout, panel);

  let seed = 1;
  const sim = AdapterModel.create(seed);
  const P = sim.P;
  let speed = 1;

  const g1 = el('div', { class: 'ctl-group' }), g2 = el('div', { class: 'ctl-group' });
  panel.append(g1, g2);
  g1.append(el('div', { class: 'ctl-head' }, 'Fast layer'));
  select(g1, { label: 'learner', value: P.method, onInput: v => { P.method = v; if (v === 'rls_b') { P.method = 'rls'; P.rlsCap = 100; } else P.rlsCap = Infinity; }, options: [
    ['lyap', 'gradient law (survey Eq. 1)'], ['rls', 'recursive least squares'], ['rls_b', 'RLS, bounded covariance'],
    ['refit', 'periodic refit with replay'], ['none', 'no learning']] });
  slider(g1, { label: 'gain Γ', min: 0, max: 20, step: 0.5, value: P.Gamma, fmt: v => (+v).toFixed(1), onInput: v => P.Gamma = v,
    title: 'Gradient law only: how fast the fast parameters move' });
  slider(g1, { label: 'leak σ', min: 0, max: 2, step: 0.05, value: P.sigma, onInput: v => P.sigma = v,
    title: 'Gradient law only: pulls the fast parameters back to zero; bounds drift, but forgets' });
  select(g1, { label: 'gate g', value: P.gate, onInput: v => P.gate = v, options: [
    ['const', 'always on (g = 1)'], ['off', 'off (g = 0, freeze)'], ['err', 'error-sized, with dead zone'], ['oracle', 'oracle: off during gusts']] });
  slider(g1, { label: 'gate threshold', min: 0.02, max: 0.5, step: 0.01, value: P.s0, onInput: v => P.s0 = v,
    title: 'Error-sized gate: errors below half this value do not drive learning' });
  g2.append(el('div', { class: 'ctl-head' }, 'World'));
  select(g2, { label: 'target path', value: P.path, onInput: v => P.path = v, options: [['circle', 'circle'], ['lissajous', 'figure (self-crossing)']] });
  slider(g2, { label: 'excitation', min: 0, max: 0.9, step: 0.05, value: P.R, onInput: v => P.R = v,
    title: 'Size of the target path. 0 = hold still, so the learner sees little of the field' });
  slider(g2, { label: 'sensor noise', min: 0, max: 0.3, step: 0.01, value: P.noise, onInput: v => P.noise = v });
  slider(g2, { label: 'unmodeled drag', min: 0, max: 3, step: 0.1, value: P.drag, fmt: v => (+v).toFixed(1), onInput: v => P.drag = v,
    title: 'A velocity-dependent force the position features cannot express' });
  check(g2, { label: 'random gusts (transient, should not be learned)', value: P.gusts, onInput: v => P.gusts = v });
  slider(g2, { label: 'sim speed', min: 0.25, max: 4, step: 0.25, value: speed, fmt: v => `${(+v).toFixed(2)}×`, onInput: v => speed = v });
  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Shift the wind', () => sim.newWind());
  button(btns, 'Forget (Θ = 0)', () => sim.forget());
  button(btns, 'Reset', () => { sim.reset(seed); clear(); });
  button(btns, 'New seed', () => { seed++; sim.reset(seed); clear(); });

  const chart = new StripChart(strip, [
    { name: 'tracking error |p − p_d|', color: '#888', max: 0.5 },
    { name: 'adapter size ‖Θ‖', color: '#888', max: 20 },
    { name: 'gate g', color: '#888', max: 1 }], 20);
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const errWin = [], trail = [];
  function clear() { chart.clear(); errWin.length = 0; trail.length = 0; }

  function drawWorld() {
    const ctx = world.getContext('2d'), W = world.width, H = world.height, S = Math.min(W, H) / 2.6, d = devicePixelRatio;
    const X = x => W / 2 + x * S, Y = y => H / 2 - y * S;
    ctx.clearRect(0, 0, W, H);
    const arrow = (x, y, wx, wy, col) => {
      const k = 0.09, n = Math.hypot(wx, wy), c = n > 4 ? 4 / n : 1, x2 = x + k * wx * c, y2 = y + k * wy * c;
      ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(x2), Y(y2), 1.6 * d, 0, 7); ctx.fill();
    };
    ctx.lineWidth = 1.2 * d;
    const grey = css('--muted-2'), blue = css('--c2');
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
      const x = -1 + i * 0.25, y = -1 + j * 0.25;
      const wt = sim.trueWind(x, y); arrow(x, y, wt[0], wt[1], grey);
      const we = sim.estWind(x, y); arrow(x, y, we[0], we[1], blue);
    }
    // target path
    ctx.strokeStyle = css('--rule'); ctx.setLineDash([4, 4]); ctx.beginPath();
    for (let k = 0; k <= 200; k++) { const q = sim.target(k / 200 * 4 * Math.PI / AdapterModel.OMEGA).pd; k ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = css('--c1'); ctx.globalAlpha = 0.5; ctx.beginPath();
    trail.forEach((q, i) => i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))); ctx.stroke(); ctx.globalAlpha = 1;
    const pd = sim.target(sim.t).pd, p = sim.p;
    ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.5 * d;
    ctx.beginPath(); ctx.arc(X(pd[0]), Y(pd[1]), 6 * d, 0, 7); ctx.stroke();
    ctx.fillStyle = css('--c1'); ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 5 * d, 0, 7); ctx.fill();
    ctx.font = `${12 * d}px system-ui`;
    if (sim.gust[0] || sim.gust[1]) { ctx.fillStyle = css('--c3'); ctx.fillText('gust', X(p[0]) + 8 * d, Y(p[1]) - 8 * d); }
    if (Math.abs(p[0]) > 1.3 || Math.abs(p[1]) > 1.3) { ctx.fillStyle = css('--c1'); ctx.fillText('agent has left the arena (press Reset)', 8 * d, 18 * d); }
  }

  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    const n = Math.round(8 * speed);
    let e = 0;
    for (let i = 0; i < n; i++) e = sim.step();
    if (!isFinite(e)) { sim.reset(seed); clear(); }
    errWin.push(e); if (errWin.length > 300) errWin.shift();
    trail.push([...sim.p]); if (trail.length > 400) trail.shift();
    chart.series[0].color = css('--c1'); chart.series[1].color = css('--c2'); chart.series[2].color = css('--c3');
    chart.push(sim.t, [e, sim.thetaNorm(), sim.g]);
    drawWorld(); chart.draw();
    const rms = Math.sqrt(errWin.reduce((a, b) => a + b * b, 0) / errWin.length);
    readout.textContent = `seed ${seed} · t = ${sim.t.toFixed(1)} s · RMS tracking error (last ~5 s) = ${rms.toFixed(3)} · ‖Θ‖ = ${sim.thetaNorm().toFixed(2)}`;
    raf = requestAnimationFrame(frame);
  }
  function resize() { fit(world); fit(strip); }
  addEventListener('resize', resize);
  resize();
  root.__sim = sim;
  whenVisible(root, () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
                    () => { running = false; cancelAnimationFrame(raf); });
})();
