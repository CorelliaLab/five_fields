// Sim 1b: three agents in the very same wind, noise and gusts (same seed, same model file as Sim 1):
// no learning, the classical adaptive law (survey Eq. 1 with g = 1, i.e. 1980s adaptive control), and a gated learner.
(function () {
  const root = document.getElementById('sim-compare');
  if (!root || !window.AdapterModel) return;
  const { el, slider, select, check, button, legend, fit, whenVisible } = NB;

  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Three agents tracking the same target in the same wind' });
  const plot = el('canvas', { class: 'sim-strip', 'aria-label': 'Rolling tracking error of the three agents' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });
  const shapeKey = legend([['dot', '--ink', 'agent (its color says which one)'], ['trail', '--ink', 'its recent path'], ['ring', '--ink', 'target all three chase'],
    ['dash', '--muted-2', 'path'], ['line', '--c3', '“gust!” = a gust is blowing']], 'Left panel');
  const plotKey = legend([], 'Right panel');
  plotKey.append(' each line is one agent’s tracking error over the last 60 s. Lower is better.');
  root.append(el('div', { class: 'sim-key-colors' }), shapeKey, plotKey, el('div', { class: 'sim-views' }, world, plot), readout, panel);

  let seed = 1, speed = 2;
  const W = { R: 0.6, noise: 0.02, gusts: true, path: 'circle' };
  const L = { Gamma: 8, sigma: 0.05 };
  let gatedKind = 'err';
  const agents = [
    { name: 'no learning', col: '--muted', prm: () => ({ method: 'none' }) },
    { name: 'classical adaptive (always learning)', col: '--c2', prm: () => ({ method: 'lyap', gate: 'const', ...L }) },
    { name: 'gated', col: '--c1', prm: () => ({ method: 'lyap', gate: gatedKind, ...L }) },
  ];
  function build() {
    agents.forEach(a => { a.sim = AdapterModel.create(seed, { ...W, ...a.prm() }); a.hist = []; a.win = []; a.trail = []; });
  }
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const colorKey = legend(agents.map(a => ['line', a.col, a.name]), 'Colors (both panels)');
  root.querySelector('.sim-key-colors').replaceWith(colorKey);

  const g1 = el('div', { class: 'ctl-group' }), g2 = el('div', { class: 'ctl-group' });
  panel.append(g1, g2);
  g1.append(el('div', { class: 'ctl-head' }, 'Learners'));
  slider(g1, { label: 'gain Γ', min: 1, max: 20, step: 1, value: L.Gamma, fmt: v => (+v).toFixed(0), onInput: v => { L.Gamma = v; agents.slice(1).forEach(a => a.sim.P.Gamma = v); } });
  slider(g1, { label: 'leak σ', min: 0, max: 1, step: 0.05, value: L.sigma, onInput: v => { L.sigma = v; agents.slice(1).forEach(a => a.sim.P.sigma = v); } });
  select(g1, { label: 'red agent’s gate', value: gatedKind, onInput: v => { gatedKind = v; agents[2].sim.P.gate = v; relabel(); }, options: [
    ['err', 'error-sized (learns from big errors)'], ['oracle', 'oracle (ignores gusts perfectly)']] });
  g2.append(el('div', { class: 'ctl-head' }, 'World (shared by all three)'));
  check(g2, { label: 'random gusts', value: W.gusts, onInput: v => { W.gusts = v; agents.forEach(a => a.sim.P.gusts = v); } });
  slider(g2, { label: 'sensor noise', min: 0, max: 0.3, step: 0.01, value: W.noise, onInput: v => { W.noise = v; agents.forEach(a => a.sim.P.noise = v); } });
  slider(g2, { label: 'sim speed', min: 0.5, max: 8, step: 0.5, value: speed, fmt: v => `${(+v).toFixed(1)}×`, onInput: v => speed = v });
  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Shift the wind (all three)', () => agents.forEach(a => a.sim.newWind()));
  button(btns, 'Reset', () => build());
  button(btns, 'New seed', () => { seed++; build(); });
  function relabel() {
    agents[2].name = gatedKind === 'oracle' ? 'gated: oracle, off during gusts' : 'gated: error-sized';
    colorKey.querySelectorAll('span')[2].lastChild.textContent = agents[2].name;
  }
  relabel(); build();

  function drawWorld() {
    const ctx = world.getContext('2d'), Wd = world.width, H = world.height, S = Math.min(Wd, H) / 2.6, d = devicePixelRatio;
    const X = x => Wd / 2 + x * S, Y = y => H / 2 - y * S;
    ctx.clearRect(0, 0, Wd, H);
    ctx.strokeStyle = css('--rule'); ctx.setLineDash([4, 4]); ctx.lineWidth = 1 * d; ctx.beginPath(); ctx.arc(X(0), Y(0), W.R * S, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    agents.forEach(a => {
      ctx.strokeStyle = css(a.col); ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5 * d; ctx.beginPath();
      a.trail.forEach((q, i) => i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))); ctx.stroke(); ctx.globalAlpha = 1;
      const p = a.sim.p; ctx.fillStyle = css(a.col); ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 5 * d, 0, 7); ctx.fill();
    });
    const pd = agents[0].sim.target(agents[0].sim.t).pd;
    ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.5 * d; ctx.beginPath(); ctx.arc(X(pd[0]), Y(pd[1]), 7 * d, 0, 7); ctx.stroke();
    const gu = agents[0].sim.gust;
    if (gu[0] || gu[1]) { ctx.fillStyle = css('--c3'); ctx.font = `${13 * d}px system-ui`; ctx.fillText('gust!', 10 * d, 20 * d); }
  }
  function drawPlot() {
    const ctx = plot.getContext('2d'), Wd = plot.width, H = plot.height, d = devicePixelRatio, span = 60, ymax = 0.25;
    ctx.clearRect(0, 0, Wd, H);
    const t1 = agents[0].sim.t, t0 = t1 - span, top = 22 * d, bot = H - 22 * d;
    const Yv = v => bot - Math.min(v / ymax, 1.05) * (bot - top);
    ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1;
    ctx.fillStyle = css('--muted'); ctx.font = `${11 * d}px system-ui`;
    for (const v of [0, 0.05, 0.1, 0.15, 0.2, 0.25]) { ctx.beginPath(); ctx.moveTo(34 * d, Yv(v)); ctx.lineTo(Wd, Yv(v)); ctx.stroke(); ctx.fillText(v.toFixed(2), 4 * d, Yv(v) + 4 * d); }
    ctx.fillText('tracking error, rolling 2 s RMS (lower is better), last 60 s', 4 * d, 14 * d);
    agents.forEach(a => {
      ctx.strokeStyle = css(a.col); ctx.lineWidth = 2 * d; ctx.beginPath();
      a.hist.forEach(([t, v], i) => { const x = 34 * d + (t - t0) / span * (Wd - 34 * d); i ? ctx.lineTo(x, Yv(v)) : ctx.moveTo(x, Yv(v)); });
      ctx.stroke();
    });
    // name each line at its right end too
    const ends = agents.filter(a => a.hist.length).map(a => ({ a, y: Yv(a.hist[a.hist.length - 1][1]) })).sort((p, q) => p.y - q.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 13 * d);
    ctx.font = `600 ${11 * d}px system-ui`; ctx.textAlign = 'right';
    ends.forEach(({ a, y }) => { ctx.fillStyle = css(a.col); ctx.fillText(a.name.split(' (')[0].split(':')[0], Wd - 4 * d, y - 4 * d); });
    ctx.textAlign = 'left';
  }

  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    const n = Math.round(8 * speed);
    agents.forEach(a => {
      for (let i = 0; i < n; i++) { const e = a.sim.step(); a.win.push(e * e); if (a.win.length > 500) a.win.shift(); }
      const rms = Math.sqrt(a.win.reduce((x, y) => x + y, 0) / a.win.length);
      a.hist.push([a.sim.t, rms]); while (a.hist.length && a.hist[0][0] < a.sim.t - 60) a.hist.shift();
      a.trail.push([...a.sim.p]); if (a.trail.length > 150) a.trail.shift();
      a.rms = rms;
    });
    drawWorld(); drawPlot();
    readout.textContent = `seed ${seed} · t = ${agents[0].sim.t.toFixed(0)} s · ` + agents.map(a => `${a.name.split(' (')[0]}: ${a.rms.toFixed(3)}`).join(' · ');
    raf = requestAnimationFrame(frame);
  }
  function resize() { fit(world); fit(plot); }
  addEventListener('resize', resize); resize();
  whenVisible(root, () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
                    () => { running = false; cancelAnimationFrame(raf); });
})();
