// Сила столов: сколько партий выигрывают программы-игроки
const { Model: M } = require('../src/model.js'), { Brain: B } = require('../src/brain.js'), { Scenario: C } = require('../src/scenario.js');
const n = 8, SD = [.035, .045, .055, .065], clone = S => ({ ...S, firms: S.firms.map(f => ({ ...f })) });

// Опрос рынка, как в игре: настоящие ходы соперников с погрешностью, она растёт от стола к столу
function survey(S, D, table, seed) {
  const R = B.rng(seed + S.t * 977 + 13), s = SD[table]; let g = 0, pg = 0, m = 0;
  for (let j = 1; j < n; j++) { const q = D[j].q + S.firms[j].inv; g += q; pg += D[j].p * q; m += D[j].m; }
  return { p: Math.round(pg / g * (1 + s * R.n())), g: Math.round(g * (1 + s * .8 * R.n()) / 50) * 50, m: Math.round(m * B.exp(s * 3.5 * R.n()) / 500) * 500 };
}
// Предположение о соперниках по опросу и прошлым отчётам
function assume(S, prev, as, t, T) {
  const F = S.firms, L = prev.firms; let k0 = 0, k1 = 0, a = 0, b = 0; for (let j = 1; j < n; j++) { k0 += F[j].K; k1 += L[j].m + 400; }
  const G = F.map((f, j) => j ? as.g * f.K / k0 : 0); for (let j = 1; j < n; j++) { a += L[j].p * G[j]; b += G[j]; } const k = as.p / (a / b);
  return F.map((f, j) => j ? { p: Math.max(1, L[j].p * k), q: Math.max(0, G[j] - f.inv), m: as.m * (L[j].m + 400) / k1, c: L[j].c, r: t === T ? 0 : t === 1 ? 6000 : L[j].r } : null);
}
// Цена с самой большой прибылью в прогнозе. От цены зависят только продажи, поэтому полный отчёт не нужен
function bestPrice(S, o, d, t, P) {
  const f = S.firms[0], g = f.inv + d.q, pc = d.q > 0 ? M.unitCost(d.q, f.K) * d.q : 0, uc = g > 0 ? (f.invC + pc) / g : 0;
  let sg = g, spg = 0, sm = d.m, sh = f.Hr + d.r, A = 0, Y = 0;
  for (let j = 1; j < n; j++) { const x = o[j], q = S.firms[j].inv + x.q, y = x.m / x.p; sg += q; spg += x.p * q; sm += x.m; sh += S.firms[j].Hr + x.r; A += 1 / (x.p * x.p * x.p); Y += y * Math.sqrt(y); }
  const mR = M.REF.m * n, mE = sm > 2 * mR ? (sm - 2 * mR) / 4 + 2 * mR : sm, cM = P.kM * Math.sqrt(mE / mR) * M.REF.p, eR = P.kR * sh / (t + 1) / (393.75 * n), h = P.wR * (f.Hr + d.r) / sh;
  let bp = d.p, bv = -1e9;
  for (let p = 6; p <= 200; p += p < 60 ? 1 : 3) {
    const a = 1 / (p * p * p), y = d.m / p, b = y * Math.sqrt(y), tot = P.demand * n * (cM * sg / (spg + p * g) + eR); let s = P.wP * a / (A + a) + (Y + b > 0 ? P.wM * b / (Y + b) : 0) + h; if (p > 40) s *= 40 / p;
    const x = Math.min(Math.round(tot * s), g), v = (p - uc) * x - P.store * Math.min(f.inv, g - x); if (v > bv) { bv = v; bp = p; }
  }
  return bp;
}
// Партия. who: функция вложений или 'strong' (вложения планирует, как гроссмейстер). Цену оба берут из прогноза
function play(g, table, who, { T = 8, scen, seats, seed = g * 131 + 1 } = {}) {
  const sc = C.build(scen || C.LIST[g % C.LIST.length].id, T, g * 31 + 5, 2), z = M.start(n), S = z.S, bots = seats || B.seats(table, g * 3 + 1), me = [{ lv: 3, style: g % 4 }, ...Array(7).fill(null)]; let prev = z.R, minds = null, mine = null;
  for (let t = 1; t <= T; t++) {
    const path = sc.seen(t), P = path[t], x = B.decide({ S, prev, path, T, bots, seed, minds }), D = x.D; minds = x.minds; let d;
    if (who === 'strong') { const y = B.decide({ S, prev, path, T, bots: me, seed: seed + 1, minds: mine }); d = y.D[0]; mine = y.minds; } else d = B.fit(S, 0, who({ t, T, f: S.firms[0], P, fr: (t - 1) / (T - 1) }), P);
    d.p = bestPrice(S, assume(S, prev, survey(S, D, table, seed), t, T), d, t, P); D[0] = d; prev = M.step(S, D, sc.real[t]);
  }
  const r = prev.firms.map(f => f.rif); return { pl: r.filter(v => v > r[0]).length + 1, rif: r[0], best: Math.max(...r.slice(1)), r, bots };
}
// Заученный план: до доли партии sw одни бюджеты, после неё другие, cl - инвестиции в последнем периоде
const sched = v => ({ fr, f, t, T }) => { const sz = f.K / 40, e = fr < v.sw; return { p: 40, q: Math.max(0, Math.round(sz * (e ? .9 : .82) - f.inv)), m: e ? v.m0 : v.m1, c: t === T ? v.cl ?? 3000 : e ? v.c0 : v.c1 ?? 3000, r: e ? v.r0 : 0 }; };
const SIMPLE = sched({ sw: .5, m0: 3000, m1: 8000, c0: 11000, r0: 7000 });
const seq = (a, k) => Array.from({ length: k }, (_, i) => a + i), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sum = xs => ({ N: xs.length, pl: mean(xs.map(x => x.pl)), win: 100 * mean(xs.map(x => +(x.pl === 1))), s: mean(xs.map(x => (8 - x.pl) / 7)), rif: mean(xs.map(x => x.rif)), best: mean(xs.map(x => x.best)) });
module.exports = { M, B, C, n, SD, clone, survey, assume, bestPrice, play, sched, SIMPLE, seq, mean, sum };
