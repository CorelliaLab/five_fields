// Sim 2 view: draws sims/context_model.js (the same model the Stage 2 sweeps run).
(function () {
  const root = document.getElementById('sim-context');
  if (!root || !window.ContextModel) return;
  const { el, slider, select, button, StripChart, legend, fit, whenVisible } = NB;

  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Point mass in a wind that switches among three recurring winds' });
  const strip = el('canvas', { class: 'sim-strip', 'aria-label': 'Tracking error, true wind and chosen head over time' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });
  root.append(legend([['dot', '--c1', 'agent'], ['ring', '--ink', 'target it chases'], ['dash', '--muted-2', 'path'],
    ['arrow', '--muted-2', 'true wind'], ['arrow', '--c2', 'wind guessed by the head in use'],
    ['bar', '--c1', 'head in use: its error'], ['bar', '--muted-2', 'other heads: their error (shorter = better fit)']], 'Key, left panel'),
    el('div', { class: 'sim-views' }, world, strip), readout, panel);

  let seed = 1, speed = 2;
  const prm = { arm: 'field', Gamma: 64, sigma: 0.05, novelty: 0.15, margin: 0.1, segLen: 10, nSeg: 1000 };
  let sim = ContextModel.create(seed, prm);
  const rebuild = () => { sim = ContextModel.create(seed, prm); chart.clear(); errWin.length = 0; };

  const g1 = el('div', { class: 'ctl-group' }), g2 = el('div', { class: 'ctl-group' });
  panel.append(g1, g2);
  g1.append(el('div', { class: 'ctl-head' }, 'Memory'));
  select(g1, { label: 'arm', value: prm.arm, onInput: v => { prm.arm = v; rebuild(); }, options: [
    ['field', 'field bank (persistent state)'], ['switch', 'switching bank'], ['oracle', 'oracle bank (told the wind)'], ['single', 'single head']] });
  slider(g1, { label: 'novelty', min: 0.05, max: 1.5, step: 0.05, value: prm.novelty, onInput: v => { prm.novelty = v; sim.P.novelty = v; },
    title: 'Field: how bad every known head must be before a fresh head is recruited' });
  g2.append(el('div', { class: 'ctl-head' }, 'How cheap is relearning?'));
  slider(g2, { label: 'gain Γ', min: 1, max: 64, step: 1, value: prm.Gamma, fmt: v => (+v).toFixed(0), onInput: v => { prm.Gamma = v; sim.P.Gamma = v; },
    title: 'High gain relearns a wind in under a second; low gain takes many seconds' });
  slider(g2, { label: 'segment (s)', min: 3, max: 60, step: 1, value: prm.segLen, fmt: v => (+v).toFixed(0), onInput: v => { prm.segLen = v; rebuild(); } });
  slider(g2, { label: 'sim speed', min: 0.5, max: 8, step: 0.5, value: speed, fmt: v => `${(+v).toFixed(1)}×`, onInput: v => speed = v });
  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Reset', () => rebuild());
  button(btns, 'New seed', () => { seed++; rebuild(); });

  const chart = new StripChart(strip, [
    { name: 'tracking error', color: '#888', max: 0.1 },
    { name: 'true wind (A, B, C)', color: '#888', max: 3 },
    { name: 'head in use (1 to 4)', color: '#888', max: 4 }], 60);
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const errWin = [];

  function drawWorld() {
    const ctx = world.getContext('2d'), W = world.width, H = world.height, S = Math.min(W, H) / 2.6, d = devicePixelRatio;
    const X = x => W / 2 + x * S, Y = y => H / 2 - y * S;
    ctx.clearRect(0, 0, W, H);
    const buf = new Float64Array(ContextModel.F);
    const arrow = (x, y, wx, wy, col) => {
      const k = 0.09, x2 = x + k * wx, y2 = y + k * wy;
      ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x2), Y(y2)); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(x2), Y(y2), 1.6 * d, 0, 7); ctx.fill();
    };
    ctx.lineWidth = 1.2 * d;
    const grey = css('--muted-2'), blue = css('--c2');
    // only near the path: that is where the heads learn
    for (let k = 0; k < 24; k++) {
      const a = k / 24 * 2 * Math.PI, x = 0.6 * Math.cos(a), y = 0.6 * Math.sin(a);
      const wt = sim.windAt(x, y); arrow(x, y, wt[0], wt[1], grey);
      const we = sim.headWind(sim.head, x, y, buf); arrow(x, y, we[0], we[1], blue);
    }
    ctx.strokeStyle = css('--rule'); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(X(0), Y(0), 0.6 * S, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    const pd = sim.target(sim.t), p = sim.p;
    ctx.strokeStyle = css('--ink'); ctx.lineWidth = 1.5 * d; ctx.beginPath(); ctx.arc(X(pd[0]), Y(pd[1]), 6 * d, 0, 7); ctx.stroke();
    ctx.fillStyle = css('--c1'); ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 5 * d, 0, 7); ctx.fill();
    // field / head panel
    ctx.font = `${12 * d}px system-ui`; ctx.fillStyle = css('--ink');
    ctx.fillText(`true wind: ${'ABC'[sim.label]}    head in use: ${sim.head + 1}`, 8 * d, 18 * d);
    const used = sim.used, E = sim.E, u = sim.u;
    for (let i = 0; i < E.length; i++) {
      const y0 = 34 * d + i * 16 * d;
      ctx.fillStyle = css('--muted'); ctx.fillText(`head ${i + 1}${used[i] ? '' : ' (unused)'}`, 8 * d, y0 + 10 * d);
      const bw = Math.min(1, E[i] / 2) * 90 * d;
      ctx.fillStyle = i === sim.head ? css('--c1') : css('--muted-2'); ctx.fillRect(110 * d, y0, used[i] ? bw : 0, 10 * d);
    }
    ctx.fillStyle = css('--muted'); ctx.font = `${11 * d}px system-ui`;
    ctx.fillText('bars: each head’s error', 8 * d, H - 8 * d);
  }

  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    const n = Math.round(8 * speed); let e = 0;
    for (let i = 0; i < n; i++) e = sim.step();
    errWin.push(e); if (errWin.length > 300) errWin.shift();
    chart.series[0].color = css('--c1'); chart.series[1].color = css('--muted'); chart.series[2].color = css('--c2');
    chart.push(sim.t, [e, sim.label + 1, sim.head + 1]);
    drawWorld(); chart.draw();
    const rms = Math.sqrt(errWin.reduce((a, b) => a + b * b, 0) / errWin.length);
    readout.textContent = `seed ${seed} · t = ${sim.t.toFixed(0)} s · RMS tracking error (recent) = ${rms.toFixed(4)}`;
    raf = requestAnimationFrame(frame);
  }
  function resize() { fit(world); fit(strip); }
  addEventListener('resize', resize); resize();
  whenVisible(root, () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
                    () => { running = false; cancelAnimationFrame(raf); });
})();
