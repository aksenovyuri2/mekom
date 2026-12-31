// ---------------------------------------------------------------------------
// Разбор: до какого РИФ ещё можно было дойти с начала каждого периода.
// Ходы соперников берём из партии, меняем только ходы игрока, в пределах обычного кредита. Идём с конца: начинаем
// с его хода и лучшего продолжения следующего периода, поэтому потолок к концу партии не растёт.
// ---------------------------------------------------------------------------
const Review = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js').Model;
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const C = typeof Scenario !== 'undefined' ? Scenario : require('./scenario.js').Scenario;
  // Прогонов на период и на причину. Перебор ограничен числом прогонов, а не временем: ответ одинаков на любом устройстве
  const RUNS = 3500, PART = 1500, SEEDS = [11, 5003], DRAFTS = 5;
  // План: по семь чисел на период. Загрузка, маркетинг, инвестиции, НИОКР, множитель к цене, при которой товар разойдётся,
  // готовая цена (0: найти самим) и 1, если это ход игрока из партии
  const U = 0, AD = 1, INV = 2, RD = 3, Z = 4, PR = 5, RAW = 6, W = 7;
  const STEP = [.08, 3000, 5000, 4000, .06], LO = [0, 0, 0, 0, .8], HI = [1, 5e4, 5e4, 5e4, 1.3];

  // Проигрыватель считает то же, что Model.step, но без отчётов и в несколько раз быстрее: вклад соперников в спрос
  // свёрнут в суммы заранее, а после правки хода пересчитываются только периоды начиная с него
  function replayer({ snaps, moves, real, T }) {
    const n = moves[0].length, F0 = snaps[0].firms, turn = [null], Kj = F0.map(f => f.K), Hj = F0.map(f => f.Hr), mR = 1050 * n; let sK = 0, sH = 0;
    for (let j = 1; j < n; j++) sH += F0[j].Hm;
    for (let t = 1; t <= T; t++) {
      const P = real[t], row = () => new Float64Array(n), g = { P, q: row(), p: row(), a: row(), b: row(), r: row(), A: 0, Y: 0, m: 0, H: 0, sp: 0 };
      for (let j = 1; j < n; j++) {
        const d = moves[t - 1][j], f = d.p > 40 ? 40 / d.p : 1, a = 1 / (d.p * d.p * d.p), y = d.m / d.p, b = y * Math.sqrt(y);
        Hj[j] += d.r; Kj[j] += d.c - P.dep * Kj[j]; sH += d.m; g.q[j] = d.q; g.p[j] = d.p; g.A += a; g.Y += b; g.m += d.m; g.H += Hj[j]; g.sp += d.p;
        g.a[j] = P.wP * a * f; g.b[j] = P.wM * b * f; g.r[j] = P.wR * Hj[j] * f;
      }
      turn.push(g);
    }
    for (let j = 1; j < n; j++) { sK += Kj[j]; sH += Hj[j]; }
    // Состояние перед периодом: 8 чисел игрока и склады всех фирм. now - по лучшему плану, next - по пробному
    const L = 8 + n, now = new Float64Array((T + 2) * L), next = new Float64Array((T + 2) * L), X = new Float64Array((T + 2) * W), inv = new Float64Array(n), made = new Float64Array((T + 1) * 5);
    function load(t) { const S = snaps[t - 1], f = S.firms[0]; now.set([f.K, f.invC, f.net, f.ret, f.sold, S.soldAll, f.Hm, f.Hr, ...S.firms.map(x => x.inv)], t * L); }
    // Доигрываем партию по плану X с периода k. lock: в нём нельзя урезать инвестиции и НИОКР. Возвращает РИФ игрока
    function run(k, lock) {
      let o = k * L, K = now[o], invC = now[o + 1], net = now[o + 2], ret = now[o + 3], sold = now[o + 4], all = now[o + 5], Hm = now[o + 6], Hr = now[o + 7], u = 0, grow = 1, mkt = 1;
      for (let j = 0; j < n; j++) inv[j] = now[o + 8 + j];
      for (let t = k; t <= T; t++) {
        const g = turn[t], P = g.P, w = t * W, raw = X[w + RAW], sz = K / 40, dep = P.dep * K, own = net + dep + P.limit + (raw ? P.xlimit : 0), cost = q => q > 0 ? M.unitCost(q, K, P) * q : 0, by = raw ? 1 : 100;
        if (t > k) { o = t * L; next[o] = K; next[o + 1] = invC; next[o + 2] = net; next[o + 3] = ret; next[o + 4] = sold; next[o + 5] = all; next[o + 6] = Hm; next[o + 7] = Hr; for (let j = 0; j < n; j++) next[o + 8 + j] = inv[j]; }
        let q = Math.min(Math.floor(sz + 1e-9), Math.max(0, Math.round(X[w + U] * sz))), m = Math.round(X[w + AD] / by) * by, c = Math.round(X[w + INV] / by) * by, r = Math.round(X[w + RD] / by) * by, pc = cost(q), over = pc + m + c + r - own;
        if (over > 1e-6) { // не хватает денег: режем инвестиции, НИОКР, маркетинг, потом выпуск
          let y; over = Math.ceil(over / by) * by;
          if (!lock || t > k) { y = Math.min(c, over); c -= y; over -= y; y = Math.min(r, over); r -= y; over -= y; }
          y = Math.min(m, over); m -= y; over -= y;
          while (over > 0 && q > 0) { q = Math.max(0, Math.floor(q * .96) - 1); pc = cost(q); over = pc + c + r - own; }
        }
        const i0 = inv[0], g0 = i0 + q; Hr += r; Hm += m;
        let sg = g0, spg = 0; for (let j = 1; j < n; j++) { inv[j] += g.q[j]; sg += inv[j]; spg += g.p[j] * inv[j]; }
        const sm = g.m + m, H = g.H + Hr, eM = P.kM * Math.sqrt((sm > 2 * mR ? (sm - 2 * mR) / 4 + 2 * mR : sm) / mR) * 30, eR = P.kR * H / (t + 1) / (393.75 * n), m15 = m * Math.sqrt(m), { A, Y } = g; let p = X[w + PR];
        if (!p) p = g0 > 0 ? Math.min(P.pMax, Math.max(P.pMin, Math.round(X[w + Z] * clearing(g, g0, spg, eM * sg, eR, m15, H > 0 ? P.wR * Hr / H : 0)))) : P.pMax;
        o = t * 5; made[o] = p; made[o + 1] = q; made[o + 2] = m; made[o + 3] = c; made[o + 4] = r;
        const avg = sg > 0 ? (spg + p * g0) / sg : (g.sp + p) / n, tot = P.demand * n * (eM / avg + eR), a0 = 1 / (p * p * p), b0 = m15 / (p * Math.sqrt(p)), kA = tot / (A + a0), kY = Y + b0 > 0 ? tot / (Y + b0) : 0, kH = H > 0 ? tot / H : 0;
        let mine = P.wP * a0 * kA + P.wM * b0 * kY + P.wR * Hr * kH, sum = 0; if (p > 40) mine *= 40 / p;
        for (let j = 1; j < n; j++) { const x = Math.min(Math.round(g.a[j] * kA + g.b[j] * kY + g.r[j] * kH), inv[j]); inv[j] -= x; sum += x; }
        const x = Math.min(Math.round(mine), g0), early = net - (pc + c - dep + m + r), loan = Math.max(0, -early); inv[0] = g0 - x; sum += x;
        const fee = (P.rate + .01) / 4 * Math.min(loan, P.limit) + P.xrate / 4 * Math.max(0, loan - P.limit) - (early > 0 ? P.rate / 8 * early : 0) + P.store * Math.min(i0, inv[0]), gC = invC + pc, cg = g0 > 0 ? gC * x / g0 : 0, pbt = p * x - cg - dep - m - r - fee, tax = P.tax * pbt;
        ret += pbt - tax; net = early + p * x - dep - fee - tax; invC = gC - cg; grow = sold > 0 ? x / sold : x > 0 ? 9 : P.e >= 2 ? 0 : 1; sold = x; mkt = sum / (all || 1); all = sum; u = q / sz; K += c - dep;
      }
      return 50 * ret / (T + 1) / snaps[0].ret0 + Math.min(20, 10 * n * (Hm + Hr) / (sH + Hm + Hr)) + Math.min(20, 10 * n * K / (sK + K)) + 10 * (1 - Math.abs(u - .8)) + (all ? Math.min(20, 10 * n * sold / all) : 0) + Math.min(20, 10 * grow / (mkt || 1));
    }
    // Цена, при которой заказов ровно столько, сколько товара. Метод Ньютона по x = 1 / √цены: так формула спроса обходится без корней
    function clearing({ P, A, Y, sp }, goods, spg, eM, eR, m15, own) {
      let lo = .07, hi = 1, x = 1 / Math.sqrt(sp / (n - 1)); const want = goods / (P.demand * n);
      for (let i = 0; i < 9; i++) {
        const x2 = x * x, x3 = x2 * x, x6 = x3 * x3, dn = spg * x2 + goods, em = eM * x2 / dn, da = A + x6, db = Y + m15 * x3;
        let s = P.wP * x6 / da + (db > 0 ? P.wM * m15 * x3 / db : 0) + own, ds = 6 * P.wP * x2 * x3 * A / (da * da) + (db > 0 ? 3 * P.wM * m15 * x2 * Y / (db * db) : 0);
        if (x2 < .025) { ds = 40 * x2 * ds + 80 * x * s; s *= 40 * x2; }
        const f = (em + eR) * s - want; if (f > 0) hi = x; else lo = x; if (Math.abs(f) < 1e-3 * want) break;
        const y = x - f / (2 * em * goods / (x * dn) * s + (em + eR) * ds); x = y > lo && y < hi ? y : (lo + hi) / 2;
      }
      return 1 / (x * x);
    }
    return { X, T, n, moves, snaps, load, run,
      keep(k) { now.set(next.subarray((k + 1) * L, (T + 1) * L), (k + 1) * L); }, // пробный план принят
      mine(t) { const d = moves[t - 1][0]; X.set([d.q / (snaps[t - 1].firms[0].K / 40), d.m, d.c, d.r, 1, d.p, 1], t * W); },
      made(t) { const [p, q, m, c, r] = made.subarray(t * 5, t * 5 + 5); return { p, q, m, c, r }; } }; // ход, каким он вышел в последнем прогоне
  }

  // Улучшаем план с периода k: случайная правка, прогон до конца, стало хуже - возвращаем как было.
  // only: какие решения можно менять в самом периоде k. Возвращает РИФ, yield - сколько прогонов сделано
  function* search(E, k, runs, R, only) {
    const { X, T, n, moves, snaps } = E, h = T - k + 1, old = new Float64Array(X.length), lock = !!only && !only.includes(INV), upTo = x => Math.floor(R() * x), pick = a => a[upTo(a.length)];
    E.load(k); let best = E.run(k, lock); E.keep(k);
    const set = (t, y, v) => { const w = t * W; X[w + y] = Math.min(HI[y], Math.max(LO[y], v)); X[w + RAW] = 0; if (y !== INV && y !== RD) X[w + PR] = 0; }; // от вложений цена не меняется
    const key = t => t === k && only ? pick(only) : upTo(5), shift = (t, sc) => { const y = key(t); set(t, y, X[t * W + y] + R.n() * STEP[y] * sc); };
    for (let e = 1; e <= runs; e++) {
      const t = R() < .25 ? k : k + upTo(h), w = t * W, z = R(), sc = z < .3 ? 1.4 : z < .65 ? .5 : .15; let way = upTo(9), from = t, till = t;
      if (t === k && only && way > 5) way = 0;
      if (way < 4) { const s = R() < .45 ? k + upTo(h) : t; from = Math.min(s, t); till = Math.max(s, t); } else if (way === 5 || way === 6) till = T;
      old.set(X.subarray(from * W, (till + 1) * W));
      if (way < 4) { shift(t, sc); if (R() < .6) shift(t, sc); if (from < till) shift(from + till - t, sc); } // немного сдвигаем одно-три решения
      else if (way === 4) { const y = key(t), v = R(); set(t, y, y === U ? .3 + .7 * v : y === Z ? .8 + .5 * v : 5e4 * v * v); if (R() < .5) shift(t, 1); } // бросаем одно решение куда угодно
      else if (way === 5) { const y = key(t), d = R.n() * STEP[y] * sc; for (let s = t; s <= T; s++) if (s > k || !only || only.includes(y)) set(s, y, X[s * W + y] + d); } // сдвигаем его до конца партии
      else if (way === 6) { const j = 1 + upTo(n - 1), end = R() < .5 ? t : T; for (let s = t; s <= end; s++) { const d = moves[s - 1][j]; X.set([Math.min(1, d.q / (snaps[s - 1].firms[j].K / 40)), d.m, d.c, d.r, 1, 0, 0], s * W); } } // ходим, как один из соперников
      else if (way === 7) { const a = 1 + upTo(3), b = 1 + (a + upTo(2)) % 3, d = R() < .3 ? X[w + a] * R() : Math.min(X[w + a], Math.abs(R.n()) * 5000 * sc); set(t, a, X[w + a] - d); set(t, b, X[w + b] + d); } // переносим деньги между статьями
      else { const s = t + (R() < .5 ? 1 : -1); if (s < k || s > T) shift(t, sc); else for (let y = 0; y < 5; y++) set(t, y, X[s * W + y]); } // повторяем соседний период
      const v = E.run(from, lock && from === k); if (v > best) { best = v; E.keep(from); } else X.set(old.subarray(0, (till - from + 1) * W), from * W);
      if (e % 200 === 0) yield 200 * h;
    }
    return best;
  }
  // Заготовка плана: s периодов все деньги в НИОКР, потом все в фабрику. Лишнее срежет предел кредита.
  // Мелкими правками из одной стратегии в другую не перейти, поэтому пробуем с нескольких начал
  function draft(E, k, s) { for (let t = k; t <= E.T; t++) { const left = E.T - t, lab = t - k < s && left > 0; E.X.set([left ? .88 : .82, left > 1 ? lab ? 0 : 4000 : left ? 1e4 : 2e4, lab ? 0 : left ? 5e4 : 2e4, lab ? 5e4 : 0, 1, 0, 0], t * W); } return E.X.slice(); }
  // Отбор: всем началам поровну прогонов, худшую половину отбрасываем, пока не останется одно
  function* climb(E, k, pool, runs, R, only) {
    pool = pool.map(x => ({ x, v: 0 })); let e = Math.round(runs / 4 / pool.length);
    while (pool.length > 1) {
      for (const c of pool) { E.X.set(c.x); c.v = yield* search(E, k, e, R, only); c.x = E.X.slice(); runs -= e; }
      pool = pool.sort((a, b) => b.v - a.v).slice(0, Math.ceil(pool.length / 2)); e *= 2;
    }
    E.X.set(pool[0].x); const v = yield* search(E, k, Math.max(200, runs), R, only); return { v, x: E.X.slice() };
  }

  // Генератор: yield доля готового, в конце { V, best, gain, worst, start, next }.
  // start: цена первых двух периодов вместе, next: самый дорогой период начиная с третьего
  function* steps({ scen, T, seed, e, moves }, seeds = SEEDS) {
    const sc = C.build(scen, T, seed, e), S = M.start(moves[0].length).S, snaps = []; let rep;
    for (let t = 1; t <= T; t++) { snaps.push({ ...S, firms: S.firms.map(f => ({ ...f })) }); rep = M.step(S, moves[t - 1], sc.real[t]); }
    const E = replayer({ snaps, moves, real: sc.real, T }), V = new Array(T + 1), best = [], gain = [], len = (n, h) => n * (h + 1) / 2; let all = 0, done = 0, plan = null;
    for (let h = 1; h <= T; h++) all += h * (seeds.length * len(RUNS, h) + 2 * len(PART, h));
    const go = function* (...a) { const g = climb(...a); let s; while (!(s = g.next()).done) yield Math.min(1, (done += s.value) / all); return s.value; };
    V[T] = rep.firms[0].rif; const own = seeds.map(() => null);
    for (let k = T; k >= 1; k--) {
      const h = T - k + 1, after = x => { if (x) E.X.set(x); E.mine(k); return E.X.slice(); }, played = after(plan); let top = null;
      for (const [i, s] of seeds.entries()) { const pool = [after(own[i]), ...Array.from({ length: Math.min(h, DRAFTS) }, (_, s) => draft(E, k, s))], y = yield* go(E, k, pool, len(RUNS, h), B.rng(s + k * 101)); own[i] = y.x; if (!top || y.v > top.v) top = y; }
      // причина: меняем в этом периоде только вложения или только цену, выпуск и маркетинг. Второе начало: лучший план, где остальное как у игрока
      const row = [];
      for (const only of [[INV, RD], [U, AD, Z]]) {
        E.X.set(top.x); const w = k * W, me = played.subarray(w, w + W); for (let y = 0; y < W; y++) if (y === RAW) E.X[w + y] = 0; else if (!only.includes(y) && (y !== PR || only[0] === INV)) E.X[w + y] = me[y];
        const y = yield* go(E, k, [played, E.X.slice()], len(PART, h), B.rng(77 + k), only); row.push(y.v); if (y.v > top.v) top = { ...y, lock: only[0] !== INV };
      }
      V[k - 1] = Math.max(V[k], top.v); gain[k - 1] = row.map(v => Math.max(0, v - V[k]));
      E.X.set(top.x); E.load(k); E.run(k, top.lock); const d = best[k - 1] = E.made(k); E.X.set([d.q / (snaps[k - 1].firms[0].K / 40), d.m, d.c, d.r], k * W); plan = E.X.slice(); // в план пишем уже урезанный ход
    }
    const top = from => { let w = from; for (let k = from; k <= T; k++) if (V[k - 1] - V[k] > V[w - 1] - V[w]) w = k; return w; };
    return { V, best, gain, worst: top(1), start: V[0] - V[2], next: top(3) };
  }
  const run = (x, seeds) => { const g = steps(x, seeds); let r; while (!(r = g.next()).done); return r.value; };
  return { steps, run, replayer, W };
})();
if (typeof module !== 'undefined') module.exports = { Review };
