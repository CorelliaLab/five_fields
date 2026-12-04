// nb.js: tiny helpers shared by every simulation on the page.
// Controls (sliders, selects, checkboxes, buttons) and a scrolling strip chart.
// No dependencies. Each sim calls these to build its control panel.

const NB = (() => {
  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const kid of kids) e.append(kid);
    return e;
  }

  // slider(panel, {label, min, max, step, value, fmt, onInput}) -> {get, set}
  function slider(panel, o) {
    const fmt = o.fmt || (v => (+v).toFixed(2));
    const out = el('output', {}, fmt(o.value));
    const inp = el('input', { type: 'range', min: o.min, max: o.max, step: o.step, value: o.value });
    inp.addEventListener('input', () => { out.textContent = fmt(inp.value); o.onInput && o.onInput(+inp.value); });
    const row = el('label', { class: 'ctl' }, el('span', { class: 'ctl-name' }, o.label), inp, out);
    if (o.title) row.title = o.title;
    panel.append(row);
    return { get: () => +inp.value, set: v => { inp.value = v; out.textContent = fmt(v); } };
  }

  function select(panel, o) {
    const s = el('select');
    for (const [val, text] of o.options) s.append(el('option', { value: val }, text));
    s.value = o.value;
    s.addEventListener('change', () => o.onInput && o.onInput(s.value));
    panel.append(el('label', { class: 'ctl' }, el('span', { class: 'ctl-name' }, o.label), s));
    return { get: () => s.value };
  }

  function check(panel, o) {
    const c = el('input', { type: 'checkbox' });
    c.checked = !!o.value;
    c.addEventListener('change', () => o.onInput && o.onInput(c.checked));
    panel.append(el('label', { class: 'ctl ctl-check' }, c, el('span', {}, o.label)));
    return { get: () => c.checked };
  }

  function button(panel, label, fn) {
    const b = el('button', { type: 'button' }, label);
    b.addEventListener('click', fn);
    panel.append(b);
    return b;
  }

  // Scrolling strip chart: several series sharing a time axis, each with its own y-range.
  class StripChart {
    constructor(canvas, series, span = 20) {
      this.c = canvas; this.ctx = canvas.getContext('2d');
      this.series = series; // [{name, color, max}]
      this.span = span; this.t = []; this.ys = series.map(() => []);
    }
    push(t, values) {
      this.t.push(t); values.forEach((v, i) => this.ys[i].push(v));
      while (this.t.length && this.t[0] < t - this.span) { this.t.shift(); this.ys.forEach(y => y.shift()); }
    }
    clear() { this.t = []; this.ys = this.series.map(() => []); }
    draw() {
      const { c, ctx } = this, W = c.width, H = c.height, cs = getComputedStyle(c);
      ctx.clearRect(0, 0, W, H);
      const n = this.series.length, band = H / n;
      const t1 = this.t.length ? this.t[this.t.length - 1] : 0, t0 = t1 - this.span;
      ctx.font = `${11 * devicePixelRatio}px system-ui, sans-serif`;
      this.series.forEach((s, i) => {
        const top = i * band, y0 = top + band - 4 * devicePixelRatio;
        ctx.strokeStyle = cs.getPropertyValue('--rule'); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y0 + 0.5); ctx.lineTo(W, y0 + 0.5); ctx.stroke();
        ctx.fillStyle = cs.getPropertyValue('--muted');
        ctx.fillText(`${s.name}  (0 to ${s.max})`, 6 * devicePixelRatio, top + 14 * devicePixelRatio);
        ctx.strokeStyle = s.color; ctx.lineWidth = 1.5 * devicePixelRatio; ctx.beginPath();
        const ys = this.ys[i], h = band - 20 * devicePixelRatio;
        for (let k = 0; k < ys.length; k++) {
          const x = (this.t[k] - t0) / this.span * W;
          const y = y0 - Math.min(ys[k] / s.max, 1.05) * h;
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      });
    }
  }

  // Match a canvas's backing store to its CSS size (sharp on HiDPI).
  function fit(canvas) {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * devicePixelRatio);
    canvas.height = Math.round(r.height * devicePixelRatio);
  }

  // Seeded RNG (mulberry32) + Gaussian, so runs are repeatable.
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const gauss = () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
    return { u, gauss };
  }

  // Run a sim only while it is on screen.
  function whenVisible(node, start, stop) {
    new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? start() : stop()), { threshold: 0.05 }).observe(node);
  }

  return { el, slider, select, check, button, StripChart, fit, rng, whenVisible };
})();
