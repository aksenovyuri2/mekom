// ---------------------------------------------------------------------------
// Разбор: до какого РИФ ещё можно было дойти с начала каждого периода.
// Ходы соперников берём из партии, меняем только ходы игрока. Идём с конца: начинаем с его хода
// и лучшего продолжения следующего периода, поэтому потолок к концу партии не растёт.
// ---------------------------------------------------------------------------
const Review = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js').Model;
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const C = typeof Scenario !== 'undefined' ? Scenario : require('./scenario.js').Scenario;
  // Перебор ограничен числом прогонов, а не временем: ответ одинаков на любом устройстве
  const EVALS = 2500, PART = 1200, SEEDS = [11, 5003];
  // Решения в плане: u загрузка, m маркетинг, c инвестиции, r НИОКР, z множитель к цене, при которой товар разойдётся
  const KEYS = ['u', 'm', 'c', 'r', 'z'], STEP = { u: .08, m: 3000, c: 5000, r: 4000, z: .06 }, MIN = { u: 0, m: 0, c: 0, r: 0, z: .8 }, MAX = { u: 1, m: 5e4, c: 5e4, r: 5e4, z: 1.3 };

  // Проигрыватель: считает то же, что Model.step, но без отчётов, только итоговый РИФ игрока.
  // plan[i] - ход периода k + i. p: готовая цена или null. raw: ход из партии, его кредитом режем только по жёсткому пределу
  function replayer({ snaps, moves, real, T }) {
    const n = moves[0].length, K = new Float64Array(n), inv = new Float64Array(n), Hm = new Float64Array(n), Hr = new Float64Array(n), g = new Float64Array(n);
    const col = (D, f) => Float64Array.from(D, f), mv = moves.map(D => ({ p: col(D, d => d.p), q: col(D, d => d.q), m: col(D, d => d.m), c: col(D, d => d.c), r: col(D, d => d.r), a: col(D, d => 1 / (d.p * d.p * d.p)), b: col(D, d => { const y = d.m / d.p; return y * Math.sqrt(y); }) }));
    return function run(k, plan, out) {
      const S0 = snaps[k - 1], f0 = S0.firms[0];
      for (let i = 0; i < n; i++) { const f = S0.firms[i]; K[i] = f.K; inv[i] = f.inv; Hm[i] = f.Hm; Hr[i] = f.Hr; }
      let invC = f0.invC, net = f0.net, ret = f0.ret, sold = f0.sold, all = S0.soldAll, u = 0, grow = 1, mkt = 1;
      for (let t = k; t <= T; t++) {
        const P = real[t], v = mv[t - 1], x = plan[t - k], sz = K[0] / 40, dep = P.dep * K[0], own = net + dep + P.limit + (x.raw ? P.xlimit : 0);
        let q = Math.min(Math.floor(sz + 1e-9), Math.max(0, Math.round(x.u * sz))), m = Math.round(x.m), c = Math.round(x.c), r = Math.round(x.r), pc = q > 0 ? M.unitCost(q, K[0]) * q : 0, over = pc + m + c + r - own, y;
        if (over > 1e-6) { // не хватает денег: режем инвестиции, НИОКР, маркетинг, потом выпуск
          over = Math.ceil(over); y = Math.min(c, over); c -= y; over -= y; y = Math.min(r, over); r -= y; over -= y; y = Math.min(m, over); m -= y; over -= y;
          while (over > 0 && q > 0) { q = Math.max(0, Math.floor(q * .96) - 1); pc = q > 0 ? M.unitCost(q, K[0]) * q : 0; over = pc - own; }
        }
        let sg = 0, spg = 0, sm = m, sH = 0, A = 0, Y = 0, pp = 0;
        g[0] = inv[0] + q; Hr[0] += r; Hm[0] += m;
        for (let j = 1; j < n; j++) { g[j] = inv[j] + v.q[j]; sg += g[j]; spg += v.p[j] * g[j]; pp += v.p[j]; sm += v.m[j]; Hr[j] += v.r[j]; Hm[j] += v.m[j]; sH += Hr[j]; A += v.a[j]; Y += v.b[j]; }
        sg += g[0]; sH += Hr[0];
        const mR = 1050 * n, cM = P.kM * Math.sqrt((sm > 2 * mR ? (sm - 2 * mR) / 4 + 2 * mR : sm) / mR) * 30, eR = P.kR * (sH / (t + 1) / (393.75 * n)), base = P.demand * n, hs = sH > 0 ? P.wR * Hr[0] / sH : 0, m15 = m * Math.sqrt(m);
        const mine = p => { const avg = sg > 0 ? (spg + p * g[0]) / sg : (pp + p) / n, a = 1 / (p * p * p), b = m15 / (p * Math.sqrt(p)); let s = P.wP * a / (A + a) + (Y + b > 0 ? P.wM * b / (Y + b) : 0) + hs; if (p > 40) s *= 40 / p; return base * (cM / avg + eR) * s; };
        let p = x.p;
        if (p == null) { let lo = P.pMin, hi = P.pMax; for (let i = 0; i < 16; i++) { const h = (lo + hi) / 2; if (mine(h) > g[0]) lo = h; else hi = h; } p = Math.min(P.pMax, Math.max(P.pMin, Math.round(lo * x.z))); }
        if (out) out.push({ p, q, m, c, r });
        const avg = sg > 0 ? (spg + p * g[0]) / sg : (pp + p) / n, tot = base * (cM / avg + eR), a0 = 1 / (p * p * p), b0 = m15 / (p * Math.sqrt(p)), i0 = inv[0]; let sa = 0, my = 0;
        for (let i = 0; i < n; i++) { const pi = i ? v.p[i] : p; let s = P.wP * (i ? v.a[i] : a0) / (A + a0) + (Y + b0 > 0 ? P.wM * (i ? v.b[i] : b0) / (Y + b0) : 0) + (sH > 0 ? P.wR * Hr[i] / sH : 0); if (pi > 40) s *= 40 / pi; const sl = Math.min(Math.round(tot * s), g[i]); sa += sl; inv[i] = g[i] - sl; if (!i) my = sl; }
        const early = net - (pc + c - dep + m + r), loan = Math.max(0, -early), ic = (P.rate + .01) / 4 * Math.min(loan, P.limit) + P.xrate / 4 * Math.max(0, loan - P.limit) - (early > 0 ? P.rate / 8 * early : 0);
        const gC = invC + pc, cg = g[0] > 0 ? gC * my / g[0] : 0, st = P.store * Math.min(i0, inv[0]), pbt = p * my - cg - dep - m - r - ic - st, tax = P.tax * pbt;
        ret += pbt - tax; net = early + p * my - dep - ic - st - tax; invC = gC - cg; grow = sold > 0 ? my / sold : my > 0 ? 9 : P.e === 2 ? 0 : 1; sold = my; mkt = sa / (all || 1); all = sa; u = q / sz; K[0] += c - dep;
        for (let j = 1; j < n; j++) K[j] += v.c[j] - P.dep * K[j];
      }
      let sK = 0, sH = 0; for (let i = 0; i < n; i++) { sK += K[i]; sH += Hm[i] + Hr[i]; }
      return 50 * ret / (T + 1) / S0.ret0 + Math.min(20, 10 * n * (Hm[0] + Hr[0]) / sH) + Math.min(20, 10 * n * K[0] / sK) + 10 * (1 - Math.abs(u - .8)) + Math.min(20, 10 * n * (all ? sold / all : 0)) + Math.min(20, 10 * grow / (mkt || 1));
    };
  }

  // Сдвигаем одно решение. От вложений цена не меняется, от остального ищем её заново
  const nudge = (x, key, R, sc) => { const y = { ...x, raw: false }; y[key] = Math.min(MAX[key], Math.max(MIN[key], y[key] + R.n() * STEP[key] * sc)); if (key !== 'c' && key !== 'r') y.p = null; return y; };
  // Улучшаем план с периода k на месте. first: какие решения можно менять в первом ходе, остальные как у игрока
  function* search(run, k, plan, evals, R, first = KEYS) {
    let best = run(k, plan); const h = plan.length, one = i => i ? KEYS : first, pick = a => a[Math.floor(R() * a.length)];
    for (let e = 1; e <= evals; e++) {
      const w = R(), sc = w < .3 ? 1.4 : w < .65 ? .5 : .15, i = R() < .25 ? 0 : Math.floor(R() * h), a = plan[i]; let j = -1, b;
      plan[i] = nudge(a, pick(one(i)), R, sc); if (R() < .45) plan[i] = nudge(plan[i], pick(one(i)), R, sc);
      if (h > 1 && R() < .3) { j = Math.floor(R() * h); if (j === i) j = -1; else { b = plan[j]; plan[j] = nudge(b, pick(one(j)), R, sc); } }
      const v = run(k, plan); if (v > best) best = v; else { plan[i] = a; if (j >= 0) plan[j] = b; }
      if (e % 100 === 0) yield 100 * h;
    }
    return best;
  }

  // Генератор: yield доля готового, в конце { V, best, gain, worst, start, next }.
  // start: цена первых двух периодов вместе, next: самый дорогой период начиная с третьего
  function* steps({ scen, T, seed, e, moves }, seeds = SEEDS) {
    const sc = C.build(scen, T, seed, e), S = M.start(moves[0].length).S, snaps = []; let rep;
    for (let t = 1; t <= T; t++) { snaps.push({ ...S, firms: S.firms.map(f => ({ ...f })) }); rep = M.step(S, moves[t - 1], sc.real[t]); }
    const run = replayer({ snaps, moves, real: sc.real, T }), fact = rep.firms[0].rif, V = new Array(T + 1).fill(-Infinity), sols = new Array(T + 2), len = (n, h) => Math.round(n * (h + 1) / 2);
    const mine = t => { const d = moves[t - 1][0]; return { u: d.q / (snaps[t - 1].firms[0].K / 40), m: d.m, c: d.c, r: d.r, p: d.p, z: 1, raw: true }; };
    let all = 0, done = 0; for (let h = 1; h <= T; h++) all += h * (seeds.length * len(EVALS, h) + 2 * len(PART, h));
    const seek = function* (...a) { const g = search(...a); let s; while (!(s = g.next()).done) yield (done += s.value) / all; return s.value; };
    V[T] = fact; sols[T + 1] = [];
    for (const s of seeds) {
      let plan = [], top = fact;
      for (let k = T; k >= 1; k--) { plan = [mine(k), ...plan]; top = Math.max(top, yield* seek(run, k, plan, len(EVALS, T - k + 1), B.rng(s + k * 101))); if (top > V[k - 1]) { V[k - 1] = top; sols[k] = plan.slice(); } }
    }
    const best = [], gain = [];
    for (let k = 1; k <= T; k++) {
      const out = [], row = []; run(k, sols[k], out); best.push(out[0]);
      for (const keys of [['c', 'r'], ['u', 'm', 'z']]) row.push(Math.max(0, (yield* seek(run, k, [mine(k), ...sols[k + 1]], len(PART, T - k + 1), B.rng(77 + k), keys)) - V[k]));
      gain.push(row);
    }
    const top = from => { let w = from; for (let k = from; k <= T; k++) if (V[k - 1] - V[k] > V[w - 1] - V[w]) w = k; return w; };
    return { V, best, gain, worst: top(1), start: V[0] - V[2], next: top(3) };
  }
  const run = (x, seeds) => { const g = steps(x, seeds); let r; while (!(r = g.next()).done); return r.value; };
  return { steps, run, replayer };
})();
if (typeof module !== 'undefined') module.exports = { Review };
