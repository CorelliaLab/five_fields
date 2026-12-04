// Stage 6: wind, rocks, both, random cycling. Runs the page's own model (site/sims/regimes_model.js).
// Usage: node tools/stage6.js tune   -> site/data/stage6_tuning.json (tuning seeds 101-110 only)
//        node tools/stage6.js eval   -> site/data/stage6.json (evaluation seeds 1-30, uses the frozen tuning file)
// Tests and pass marks are the ones written on the page under Stage 6.
const M = require('../site/sims/regimes_model.js');
const fs = require('fs');
const dt = M.dt;
const EVAL = Array.from({ length: 30 }, (_, i) => i + 1), TUNE = Array.from({ length: 10 }, (_, i) => i + 101);
const mean = x => x.reduce((p, q) => p + q, 0) / x.length;
const sd = x => { const m = mean(x); return Math.sqrt(x.reduce((p, q) => p + (q - m) ** 2, 0) / (x.length - 1)); };
const ci = x => { const m = mean(x), h = 2.045 * sd(x) / Math.sqrt(x.length); return { mean: +m.toFixed(4), lo: +(m - h).toFixed(4), hi: +(m + h).toFixed(4) }; };
const W20 = Math.round(20 / dt);

function run(seed, prm) {
  const s = M.create(seed, { schedule: 'random', ...prm }), N = Math.round(s.duration / dt);
  const per = s.sched.map(p => ({ kind: p.kind, c: 0, tch: 0, err: 0, n: 0, c20: 0, n20: 0, cEnd: [] }));
  const headCount = {};
  let pi = 0, j = 0, total = 0;
  for (let i = 0; i < N; i++) {
    const c = s.step();
    if (s.periodIdx !== pi) { pi = s.periodIdx; j = 0; }
    const P = per[pi];
    P.c += c; P.tch += s.touching ? 1 : 0; P.err += s.err; P.n++; total += c;
    if (j < W20) { P.c20 += c; P.n20++; }
    const left = Math.round((s.sched[pi].end - s.t) / dt);
    if (left < W20) P.cEnd.push(c);
    const key = s.kind + '_' + s.head; headCount[key] = (headCount[key] || 0) + 1;
    j++;
  }
  const out = { total: total / N, byKind: {}, ret: 0, forget: 0 };
  for (const k of M.KINDS) {
    const ps = per.filter(p => p.kind === k && p.n);
    const n = ps.reduce((a, p) => a + p.n, 0);
    out.byKind[k] = { cost: ps.reduce((a, p) => a + p.c, 0) / n, touch: ps.reduce((a, p) => a + p.tch, 0) / n, err: ps.reduce((a, p) => a + p.err, 0) / n };
  }
  const seen = {}, rets = [], fgs = [];
  per.forEach((p, i) => {
    if (!p.n) return;
    if (seen[p.kind]) { const r = p.c20 / p.n20; rets.push(r); fgs.push(r - seen[p.kind]); }
    seen[p.kind] = p.cEnd.length ? mean(p.cEnd) : p.c / p.n;
  });
  out.ret = mean(rets); out.forget = mean(fgs);
  // how often the copy in use is the one most used for the current kind
  const best = {}; for (const [kk, c] of Object.entries(headCount)) { const [k, h] = kk.split('_'); if (!best[k] || best[k][1] < c) best[k] = [h, c]; }
  out.agree = Object.values(best).reduce((a, b) => a + b[1], 0) / N;
  out.distinct = new Set(Object.values(best).map(b => b[0])).size;
  return out;
}

const mode = process.argv[2];
if (mode === 'tune') {
  const obj = prm => mean(TUNE.map(s => run(s, prm).total));
  const pick = (name, vals, base) => { let best; const grid = vals.map(v => { const sc = obj({ ...base, [name]: v }); if (!best || sc < best.sc) best = { sc, v }; return { [name]: v, cost: +sc.toFixed(4) }; }); return { best: best.v, grid }; };
  const classic = pick('Gamma', [2, 4, 8, 16], { learner: 'classic' });
  const plastic = pick('kappa', [0.5, 1, 2, 4], { learner: 'plastic', Gamma: classic.best });
  const bank = pick('novelty', [0.06, 0.1, 0.15, 0.25], { learner: 'bank', Gamma: classic.best, kappa: plastic.best });
  const out = { generated: new Date().toISOString().slice(0, 10), classic, plastic, bank };
  fs.writeFileSync(__dirname + '/../site/data/stage6_tuning.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
} else if (mode === 'eval') {
  const T = require('../site/data/stage6_tuning.json');
  const G = T.classic.best, kap = T.plastic.best;
  const arms = { none: { learner: 'none' }, classic: { learner: 'classic', Gamma: G }, plastic: { learner: 'plastic', Gamma: G, kappa: kap },
    bank: { learner: 'bank', Gamma: G, kappa: kap, novelty: T.bank.best }, oracle: { learner: 'oracle', Gamma: G, kappa: kap } };
  const res = Object.fromEntries(Object.entries(arms).map(([nm, prm]) => [nm, EVAL.map(s => run(s, prm))]));
  const col = (nm, f) => res[nm].map(f);
  const summ = Object.fromEntries(Object.keys(arms).map(nm => [nm, {
    total: ci(col(nm, r => r.total)), ret: ci(col(nm, r => r.ret)), forget: ci(col(nm, r => r.forget)), agree: +mean(col(nm, r => r.agree)).toFixed(3),
    byKind: Object.fromEntries(M.KINDS.map(k => [k, { cost: ci(col(nm, r => r.byKind[k].cost)), touch: ci(col(nm, r => r.byKind[k].touch)), err: ci(col(nm, r => r.byKind[k].err)) }])),
  }]));
  const diff = (a, b, f) => ci(res[a].map((r, i) => f(r) - f(res[b][i])));
  const tA_touch = diff('plastic', 'classic', r => r.byKind.rocks.touch);
  const tA_ratio = summ.plastic.byKind.rocks.touch.mean / summ.classic.byKind.rocks.touch.mean;
  const tA_wind = summ.plastic.byKind.wind.cost.mean / summ.classic.byKind.wind.cost.mean;
  const testA = { touch_diff: tA_touch, touch_ratio: +tA_ratio.toFixed(3), wind_cost_ratio: +tA_wind.toFixed(3), pass: tA_touch.hi < 0 && tA_ratio <= 0.5 && tA_wind <= 1.2 };
  const bAdv = diff('plastic', 'bank', r => r.ret), oAdv = diff('plastic', 'oracle', r => r.ret);
  const testB = { bank_gain: bAdv, oracle_gain: oAdv, whiff: bAdv.lo > 0 && bAdv.mean >= 0.5 * oAdv.mean, kill: !(bAdv.lo > 0) };
  const out = { generated: new Date().toISOString().slice(0, 10), tuning: T, summ, testA, testB, extra: {
    plastic_vs_classic_rocks_cost: diff('plastic', 'classic', r => r.byKind.rocks.cost), plastic_vs_classic_both_touch: diff('plastic', 'classic', r => r.byKind.both.touch),
    bank_vs_plastic_total: diff('bank', 'plastic', r => r.total) } };
  fs.writeFileSync(__dirname + '/../site/data/stage6.json', JSON.stringify(out, null, 1));
  for (const [nm, v] of Object.entries(summ)) console.log(nm.padEnd(8), 'total', v.total.mean, 'ret', v.ret.mean, 'forget', v.forget.mean, 'agree', v.agree,
    M.KINDS.map(k => `${k}: c ${v.byKind[k].cost.mean} t ${v.byKind[k].touch.mean}`).join(' | '));
  console.log('A', JSON.stringify(testA)); console.log('B', JSON.stringify(testB)); console.log('extra', JSON.stringify(out.extra));
} else console.log('usage: node tools/stage6.js tune|eval');
