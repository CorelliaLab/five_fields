// Sim 6 view: three agents in the same changing world (sims/regimes_model.js, the model the Stage 6 sweeps run).
(function () {
  const root = document.getElementById('sim-regimes');
  if (!root || !window.RegimesModel) return;
  const { el, slider, select, check, button, legend, fit, whenVisible } = NB;
  const T = { Gamma: 16, kappa: 1, novelty: 0.1 };   // tuned values from site/data/stage6_tuning.json

  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Three agents chasing a target through wind and rocks' });
  const plot = el('canvas', { class: 'sim-strip', 'aria-label': 'Rolling cost of the three agents, with the kind of world shaded' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });

  let seed = 1, speed = 2, schedule = 'random';
  const W = { noise: 0.02, gusts: true };
  const agents = [
    { name: 'classic adaptive control', col: '--c2', prm: { learner: 'classic' }, show: false },
    { name: 'one plastic model (+ bump sensor)', col: '--c1', prm: { learner: 'plastic' }, show: true },
    { name: 'layered (memory of copies)', col: '--c3', prm: { learner: 'bank' }, show: false },
  ];
  const BAND = { wind: '--b-fast', rocks: '--b-world', both: '--b-gate' };
  const colorKey = legend(agents.map(a => ['line', a.col, a.name]), 'Colors (both panels)');
  const syncKey = () => colorKey.querySelectorAll('span').forEach((sp, i) => { sp.style.display = agents[i].show ? '' : 'none'; });
  syncKey();
  const shapeKey = legend([['dot', '--ink', 'agent (its color says which)'], ['trail', '--ink', 'its recent path'], ['ring', '--ink', 'target all three chase'],
    ['disc', '--muted', 'rock'], ['arrow', '--muted-2', 'wind (when on)']], 'Left panel');
  const bandKey = legend([['bar', BAND.wind, 'wind'], ['bar', BAND.rocks, 'rocks'], ['bar', BAND.both, 'both']], 'Right panel, shading = kind of world');
  bandKey.append(' Lines: each agent’s cost (distance from target, +0.5 while touching a rock), 2 s average.');
  root.append(colorKey, shapeKey, bandKey, el('div', { class: 'sim-views' }, world, plot), readout, panel);

  function build() {
    agents.forEach(a => { a.sim = RegimesModel.create(seed, { ...W, ...T, ...a.prm, schedule: schedule === 'manual' ? 'manual' : schedule, nPeriods: 400 }); a.hist = []; a.win = []; a.trail = []; a.touches = 0; a.n = 0; });
    bands = [];
  }
  let bands = [];
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();

  const g1 = el('div', { class: 'ctl-group' }), g2 = el('div', { class: 'ctl-group' });
  panel.append(g1, g2);
  const g0 = el('div', { class: 'ctl-group', style: 'grid-column: 1 / -1' }); panel.prepend(g0);
  g0.append(el('div', { class: 'ctl-head' }, 'Agents shown (all three always run in the same world)'));
  agents.forEach(a => check(g0, { label: a.name, value: a.show, onInput: v => { a.show = v; syncKey(); } }));
  g1.append(el('div', { class: 'ctl-head' }, 'How the world changes'));
  select(g1, { label: 'schedule', value: schedule, onInput: v => { schedule = v; build(); }, options: [
    ['random', 'random order and timing (as in the test)'], ['fixed', 'fixed: wind, rocks, wind, both (90 s each)'], ['manual', 'manual: use the button']] });
  check(g1, { label: 'random gusts in wind', value: W.gusts, onInput: v => { W.gusts = v; agents.forEach(a => a.sim.P.gusts = v); } });
  g2.append(el('div', { class: 'ctl-head' }, 'Display'));
  slider(g2, { label: 'sensor noise', min: 0, max: 0.2, step: 0.01, value: W.noise, onInput: v => { W.noise = v; agents.forEach(a => a.sim.P.noise = v); } });
  slider(g2, { label: 'sim speed', min: 0.5, max: 16, step: 0.5, value: speed, fmt: v => `${(+v).toFixed(1)}×`, onInput: v => speed = v });
  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Next world now (random)', () => {
    if (schedule !== 'manual') { schedule = 'manual'; root.querySelector('.sim-panel select').value = 'manual'; agents.forEach(a => a.sim.P.schedule = 'manual'); }
    const k0 = agents[0].sim.kind, others = RegimesModel.KINDS.filter(k => k !== k0), k = others[Math.floor(Math.random() * 2)];
    agents.forEach(a => a.sim.setRegime(k));
  });
  button(btns, 'Reset', () => build());
  button(btns, 'New seed', () => { seed++; build(); });
  build();

  function drawWorld() {
    const ctx = world.getContext('2d'), Wd = world.width, H = world.height, S = Math.min(Wd, H) / 2.6, d = devicePixelRatio;
    const X = x => Wd / 2 + x * S, Y = y => H / 2 - y * S, s0 = agents[0].sim;
    ctx.clearRect(0, 0, Wd, H);
    if (s0.kind !== 'rocks') {
      ctx.strokeStyle = css('--muted-2'); ctx.fillStyle = css('--muted-2'); ctx.lineWidth = 1.2 * d;
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
        const x = -1 + i * 0.25, y = -1 + j * 0.25, w = s0.trueWind(x, y), x2 = x + 0.06 * w[0], y2 = y + 0.06 * w[1];
        ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke(); ctx.beginPath(); ctx.arc(X(x2), Y(y2), 1.6 * d, 0, 7); ctx.fill();
      }
    }
    ctx.strokeStyle = css('--muted-2'); ctx.setLineDash([4, 4]); ctx.lineWidth = 1 * d; ctx.beginPath(); ctx.arc(X(0), Y(0), 0.6 * S, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    if (s0.kind !== 'wind') { ctx.fillStyle = css('--muted'); for (const c of s0.rocks()) { ctx.beginPath(); ctx.arc(X(c[0]), Y(c[1]), s0.P.rockR * S, 0, 7); ctx.fill(); } }
    agents.filter(a => a.show).forEach(a => {
      ctx.strokeStyle = css(a.col); ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5 * d; ctx.beginPath();
      a.trail.forEach((q, i) => i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))); ctx.stroke(); ctx.globalAlpha = 1;
      const p = a.sim.p; ctx.fillStyle = css(a.col); ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 5 * d, 0, 7); ctx.fill();
    });
    const pd = s0.target(s0.t).pd;
    ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.5 * d; ctx.beginPath(); ctx.arc(X(pd[0]), Y(pd[1]), 7 * d, 0, 7); ctx.stroke();
    ctx.fillStyle = css('--ink'); ctx.font = `600 ${13 * d}px system-ui`;
    ctx.fillText(`world now: ${s0.kind}${s0.gust[0] || s0.gust[1] ? '  (gust!)' : ''}`, 10 * d, 20 * d);
  }
  function drawPlot() {
    const ctx = plot.getContext('2d'), Wd = plot.width, H = plot.height, d = devicePixelRatio, span = 120, ymax = 0.4;
    ctx.clearRect(0, 0, Wd, H);
    const t1 = agents[0].sim.t, t0 = t1 - span, top = 22 * d, bot = H - 22 * d, L = 34 * d;
    const Xt = t => L + (t - t0) / span * (Wd - L), Yv = v => bot - Math.min(v / ymax, 1.05) * (bot - top);
    bands.forEach(b => {
      const a = Math.max(b.start, t0), e = b.end ?? t1; if (e < t0) return;
      ctx.fillStyle = css(BAND[b.kind]); ctx.fillRect(Xt(a), top, Xt(e) - Xt(a), bot - top);
      ctx.fillStyle = css('--muted'); ctx.font = `${11 * d}px system-ui`; ctx.fillText(b.kind, Xt(a) + 4 * d, top + 13 * d);
    });
    ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1; ctx.fillStyle = css('--muted'); ctx.font = `${11 * d}px system-ui`;
    for (const v of [0, 0.1, 0.2, 0.3, 0.4]) { ctx.beginPath(); ctx.moveTo(L, Yv(v)); ctx.lineTo(Wd, Yv(v)); ctx.stroke(); ctx.fillText(v.toFixed(1), 4 * d, Yv(v) + 4 * d); }
    ctx.fillText('cost, last 2 minutes (lower is better)', 4 * d, 14 * d);
    agents.filter(a => a.show).forEach(a => {
      ctx.strokeStyle = css(a.col); ctx.lineWidth = 2 * d; ctx.beginPath();
      a.hist.forEach(([t, v], i) => i ? ctx.lineTo(Xt(t), Yv(v)) : ctx.moveTo(Xt(t), Yv(v))); ctx.stroke();
    });
  }

  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    const n = Math.round(8 * speed);
    agents.forEach(a => {
      for (let i = 0; i < n; i++) { const c = a.sim.step(); a.win.push(c); if (a.win.length > 500) a.win.shift(); a.touches += a.sim.touching ? 1 : 0; a.n++; }
      a.rms = a.win.reduce((x, y) => x + y, 0) / a.win.length;
      a.hist.push([a.sim.t, a.rms]); while (a.hist.length && a.hist[0][0] < a.sim.t - 120) a.hist.shift();
      a.trail.push([...a.sim.p]); if (a.trail.length > 150) a.trail.shift();
    });
    const s0 = agents[0].sim, last = bands[bands.length - 1];
    if (!last || last.kind !== s0.kind) { if (last) last.end = s0.t; bands.push({ kind: s0.kind, start: s0.t }); }
    while (bands.length > 1 && bands[1].start < s0.t - 120) bands.shift();
    drawWorld(); drawPlot();
    const L = agents[2].sim, vis = agents.filter(a => a.show);
    readout.textContent = `seed ${seed} · t = ${s0.t.toFixed(0)} s` + (vis.length ? ' · time touching rocks so far: ' : '') +
      vis.map(a => `${a.name.split(' (')[0]} ${(100 * a.touches / Math.max(1, a.n)).toFixed(0)}%`).join(' · ') +
      (agents[2].show ? ` · layered agent uses copy ${L.head + 1} of ${L.used.filter(Boolean).length}` : '');
    raf = requestAnimationFrame(frame);
  }
  function resize() { fit(world); fit(plot); }
  addEventListener('resize', resize); resize();
  whenVisible(root, () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
                    () => { running = false; cancelAnimationFrame(raf); });
})();
