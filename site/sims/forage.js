// Sim 3 view: draws sims/forage_model.js (the same model the Stage 3 sweeps run).
(function () {
  const root = document.getElementById('sim-forage');
  if (!root || !window.ForageModel) return;
  const { el, slider, select, check, button, StripChart, legend, fit, whenVisible } = NB;

  const world = el('canvas', { class: 'sim-world', 'aria-label': 'Forager moving between four food sites' });
  const strip = el('canvas', { class: 'sim-strip', 'aria-label': 'Energy, food intake and gate over time' });
  const panel = el('div', { class: 'sim-panel' });
  const readout = el('div', { class: 'sim-readout' });
  root.append(legend([['dot', '--c1', 'forager'], ['disc', '--c3', 'true chance of food at a site (bigger = more)'],
    ['ring', '--c2', 'forager’s guess of that chance'], ['bar', '--c3', 'energy bar (turns red when starving)']], 'Key, left panel'),
    el('div', { class: 'sim-views' }, world, strip), readout, panel);

  let seed = 1, speed = 4;
  const prm = { gate: 'const', mem: 'single', alpha: 0.4, A0: 0.5, d0: 0.3, metaRate: 0.02, theta: 0.3, novelty: 0.3, transients: false, irrelevant: false, nSeasons: 100000, betaS: 0.01 };
  let sim = ForageModel.create(seed, prm);
  const rebuild = () => { sim = ForageModel.create(seed, prm); chart.clear(); eats.length = 0; };

  const g1 = el('div', { class: 'ctl-group' }), g2 = el('div', { class: 'ctl-group' });
  panel.append(g1, g2);
  g1.append(el('div', { class: 'ctl-head' }, 'Agent'));
  select(g1, { label: 'gate', value: prm.gate, onInput: v => { prm.gate = v; sim.P.gate = v; }, options: [
    ['const', 'constant'], ['homeo', 'homeostatic (hunger)'], ['homeoph', 'hunger × surprise'], ['ph', 'surprise, global'],
    ['phc', 'surprise, per channel'], ['idbd', 'IDBD, per prediction'], ['dead', 'dead zone']] });
  select(g1, { label: 'memory', value: prm.mem, onInput: v => { prm.mem = v; rebuild(); }, options: [
    ['single', 'one table'], ['oracle', 'oracle: one table per season'], ['field', 'field bank'], ['bayes', 'Bayesian bank (Stage 2c)'], ['twospeed', 'two-speed bank (Stage 5)']] });
  slider(g1, { label: 'learning rate α', min: 0.02, max: 0.8, step: 0.02, value: prm.alpha, onInput: v => { prm.alpha = v; sim.P.alpha = v; } });
  g2.append(el('div', { class: 'ctl-head' }, 'World'));
  check(g2, { label: 'transient blights', value: prm.transients, onInput: v => { prm.transients = v; sim.P.transients = v; } });
  check(g2, { label: 'irrelevant channel z', value: prm.irrelevant, onInput: v => { prm.irrelevant = v; sim.P.irrelevant = v; } });
  slider(g2, { label: 'season (s)', min: 30, max: 300, step: 10, value: 120, fmt: v => (+v).toFixed(0), onInput: v => { prm.seasonLen = v; rebuild(); } });
  slider(g2, { label: 'sim speed', min: 1, max: 60, step: 1, value: speed, fmt: v => `${(+v).toFixed(0)}×`, onInput: v => speed = v });
  const btns = el('div', { class: 'ctl-buttons' }); panel.append(btns);
  button(btns, 'Reset', () => rebuild());
  button(btns, 'New seed', () => { seed++; rebuild(); });

  const chart = new StripChart(strip, [
    { name: 'energy h', color: '#888', max: 1 },
    { name: 'food intake (per min, last 30 s)', color: '#888', max: 30 },
    { name: 'gate g', color: '#888', max: 2 }], 240);
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const eats = [];

  function drawWorld() {
    const ctx = world.getContext('2d'), W = world.width, H = world.height, S = Math.min(W, H) / 2.6, d = devicePixelRatio;
    const X = x => W / 2 + x * S, Y = y => H / 2 - y * S;
    ctx.clearRect(0, 0, W, H);
    ctx.font = `${11 * d}px system-ui`;
    const Q = sim.Q;
    ForageModel.SITES.forEach(([x, y], i) => {
      const p = sim.pFood(i), cx = X(x), cy = Y(y), R = 26 * d;
      ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1 * d; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
      // true probability (filled disc) and agent's prediction (ring)
      ctx.fillStyle = css('--c3'); ctx.globalAlpha = 0.25 + 0.6 * p; ctx.beginPath(); ctx.arc(cx, cy, R * Math.sqrt(p), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = css('--c2'); ctx.lineWidth = 2 * d; ctx.beginPath(); ctx.arc(cx, cy, R * Math.sqrt(Math.max(0, Math.min(1, Q[i]))), 0, 7); ctx.stroke();
      ctx.fillStyle = css('--muted');
      ctx.fillText(`true ${p.toFixed(1)}  agent ${Q[i].toFixed(2)}${sim.blight[i] > 0 ? '  blight' : ''}`, cx - 48 * d, cy + R + 14 * d);
    });
    const p = sim.pos;
    ctx.fillStyle = css('--c1'); ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 6 * d, 0, 7); ctx.fill();
    // energy bar
    ctx.fillStyle = css('--rule'); ctx.fillRect(8 * d, 8 * d, 120 * d, 8 * d);
    ctx.fillStyle = sim.h < 0.1 ? css('--c1') : css('--c3'); ctx.fillRect(8 * d, 8 * d, 120 * d * sim.h, 8 * d);
    ctx.fillStyle = css('--ink'); ctx.font = `${12 * d}px system-ui`;
    ctx.fillText(`energy${sim.h < 0.1 ? ' (starving)' : ''}   season ${'ABC'[sim.season]}${prm.mem !== 'single' ? `   table ${sim.table + 1}` : ''}`, 136 * d, 17 * d);
  }

  let raf = 0, running = false;
  function frame() {
    if (!running) return;
    const n = Math.round(speed / ForageModel.dt / 60);
    for (let i = 0; i < Math.max(1, n); i++) { if (sim.step()) eats.push(sim.t); }
    while (eats.length && eats[0] < sim.t - 30) eats.shift();
    chart.series[0].color = css('--c3'); chart.series[1].color = css('--c1'); chart.series[2].color = css('--c2');
    chart.push(sim.t, [sim.h, eats.length * 2, sim.g]);
    drawWorld(); chart.draw();
    readout.textContent = `seed ${seed} · t = ${sim.t.toFixed(0)} s · intake so far ${(sim.intake / Math.max(1, sim.t / 60)).toFixed(1)} per min · starving ${(100 * sim.starveT / Math.max(1, sim.t)).toFixed(0)}% of the time`;
    raf = requestAnimationFrame(frame);
  }
  function resize() { fit(world); fit(strip); }
  addEventListener('resize', resize); resize();
  whenVisible(root, () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
                    () => { running = false; cancelAnimationFrame(raf); });
})();
