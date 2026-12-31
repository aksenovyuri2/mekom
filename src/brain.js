// ---------------------------------------------------------------------------
// Боты. Каждая фирма описана планом до конца партии; план улучшается перебором:
// партия проигрывается вперёд, остаётся то, что даёт больший РИФ в конце.
// Решение игрока на текущий период ботам неизвестно: вместо него стоит прогноз.
// ---------------------------------------------------------------------------
const Brain = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js').Model;
  // Поля плана
  const U0 = 0, M0 = 1, C0 = 2, R0 = 3, R1 = 4, RD = 5, G1 = 6, GD = 7, M1 = 8, U1 = 9, UL = 10, ML = 11, CL = 12, LEN = 13;

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.n = () => { let u = 0; while (!u) u = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * f()); };
    return f;
  }

  class Sim {
    constructor(n) {
      this.n = n;
      for (const k of ['K', 'inv', 'invC', 'net', 'Hm', 'Hr', 'ret', 'sold', 'p', 'g', 'gC', 'm', 'c', 'r', 'o', 'dep', 'early', 'u', 'a', 'b', 'fl', 'rif', 'gr']) this[k] = new Float64Array(n);
      this.warm = []; this.count = 0;
    }
    // S - состояние рынка перед ходом, plans - планы фирм, path[t] - параметры периода t, T - последний период
    // fix: {i, p} - фирма i ставит в текущем периоде цену p; log - сюда складывать ход партии
    run(S, plans, path, T, fix, log) {
      this.count++;
      const n = this.n, F = S.firms, { K, inv, invC, net, Hm, Hr, ret, sold, p, g, gC, m, c, r, o, dep, early, u, a, b, fl, gr } = this;
      for (let i = 0; i < n; i++) { const f = F[i]; K[i] = f.K; inv[i] = f.inv; invC[i] = f.invC; net[i] = f.net; Hm[i] = f.Hm; Hr[i] = f.Hr; ret[i] = f.ret; sold[i] = f.sold; }
      let soldAll = S.soldAll, mkt = 1;
      const h = T - S.t;
      for (let k = 0; k < h; k++) {
        const t = S.t + 1 + k, P = path[t], last = k === h - 1, mR = 1050 * n;
        let sg = 0, sm = 0, sh = 0;
        for (let i = 0; i < n; i++) {
          const q = plans[i], Ki = K[i], di = 0.05 * Ki, sz = Ki / 40;
          let ui, mi, ci, ri;
          if (k === 0) { ui = q[U0]; mi = q[M0]; ci = q[C0]; ri = q[R0]; }
          else {
            ui = last ? q[UL] : q[U1];
            mi = last ? q[ML] : q[M1];
            ri = last ? 0 : q[R1] * Math.pow(q[RD], k - 1);
            ci = last ? q[CL] * di : Math.max(0, di + q[G1] * Math.pow(q[GD], k - 1) * Ki);
          }
          let qty = ui * sz;
          if (k > 0 && inv[i] > 0) qty = Math.max(0, qty - inv[i]); // непроданное закрывает часть плана
          ui = qty / sz;
          const d = ui - 0.8, cu = (d > 0 ? 69 : 138) * d * d + 315000 / Ki + 3;
          let pc = cu * qty, sp = pc + ci - di + mi + ri;
          const room = P.limit + net[i];
          if (sp > room) { // денег не хватает: режем инвестиции, потом НИОКР, маркетинг и выпуск
            let over = sp - room, x;
            x = Math.min(ci, over); ci -= x; over -= x;
            x = Math.min(ri, over); ri -= x; over -= x;
            x = Math.min(mi, over); mi -= x; over -= x;
            if (over > 0 && pc > 0) { x = Math.min(1, over / pc); qty *= 1 - x; pc *= 1 - x; }
            sp = pc + ci - di + mi + ri;
          }
          u[i] = ui; m[i] = mi; c[i] = ci; r[i] = ri; dep[i] = di; early[i] = net[i] - sp;
          g[i] = inv[i] + qty; gC[i] = invC[i] + pc; Hm[i] += mi; Hr[i] += ri; K[i] = Ki + ci - di;
          fl[i] = Math.max(5, cu);
          sg += g[i]; sm += mi; sh += Hr[i];
        }
        // цены, при которых каждый распродаёт свой товар
        const mE = sm > 2 * mR ? (sm - 2 * mR) / 4 + 2 * mR : sm;
        const cM = P.kM * Math.sqrt(mE / mR) * 30, eR = P.kR * sh / (t + 1) / (393.75 * n), B = P.demand * n;
        const w = this.warm[t] || (this.warm[t] = new Float64Array(n).fill(45));
        for (let i = 0; i < n; i++) p[i] = w[i];
        if (k === 0 && fix) p[fix.i] = fix.p;
        const its = k === 0 ? 9 : 6;
        for (let it = 0; ; it++) {
          let spg = 0; for (let i = 0; i < n; i++) spg += p[i] * g[i];
          const avg = sg > 0 ? spg / sg : 30, eM = cM / avg, tot = B * (eM + eR);
          let s1 = 0, s2 = 0;
          for (let i = 0; i < n; i++) { const x = avg / p[i], y = m[i] / p[i]; a[i] = x * x * x; b[i] = y * Math.sqrt(y); s1 += a[i]; s2 += b[i]; }
          let so = 0, hi = 0;
          for (let i = 0; i < n; i++) {
            let s = P.wP * a[i] / s1 + (s2 > 0 ? P.wM * b[i] / s2 : 0) + P.wR * Hr[i] / sh;
            if (p[i] > 40) s *= 40 / p[i];
            o[i] = tot * s; so += o[i]; if (p[i] > 40) hi += o[i];
          }
          if (it === its) break;
          const EJ = Math.max(0.35, eM / (eM + eR) + hi / so), rr = so / sg, rj = Math.pow(rr, 0.8 / EJ);
          for (let i = 0; i < n; i++) {
            if (k === 0 && fix && fix.i === i) continue;
            const f = g[i] > 0 ? rj * Math.pow(o[i] / g[i] / rr, 0.4) : 1.05;
            p[i] = Math.min(200, Math.max(fl[i], p[i] * (f > 1.6 ? 1.6 : f < 0.6 ? 0.6 : f)));
          }
        }
        let sa = 0;
        for (let i = 0; i < n; i++) {
          if (!(k === 0 && fix && fix.i === i)) w[i] = p[i];
          const x = o[i] < g[i] ? o[i] : g[i], rev = p[i] * x, cg = g[i] > 0 ? gC[i] * x / g[i] : 0, iv = g[i] - x;
          const loan = early[i] < 0 ? -early[i] : 0;
          const ic = loan > 0 ? (P.rate + 0.01) / 4 * Math.min(loan, P.limit) + P.xrate / 4 * Math.max(0, loan - P.limit) : -P.rate / 8 * early[i];
          const st = P.store * Math.min(inv[i], iv);
          const pbt = rev - cg - dep[i] - m[i] - r[i] - ic - st, tax = P.tax * pbt;
          ret[i] += pbt - tax;
          net[i] = early[i] + rev - dep[i] - ic - st - tax;
          inv[i] = iv; invC[i] = gC[i] - cg; gr[i] = sold[i] > 0 ? x / sold[i] : 9; sold[i] = x; sa += x;
        }
        mkt = sa / (soldAll || 1); soldAll = sa;
        if (log) log.push({ t, p: [...p], g: [...g], m: [...m], c: [...c], r: [...r], o: [...o], K: [...K], ret: [...ret], u: [...u], Hr: [...Hr], sold: [...sold], net: [...net], inv: [...inv] });
      }
      // РИФ на конец партии
      let sK = 0, sH = 0; for (let i = 0; i < n; i++) { sK += K[i]; sH += Hm[i] + Hr[i]; }
      for (let i = 0; i < n; i++) {
        this.rif[i] = 50 * ret[i] / (T + 1) / S.ret0 + Math.min(20, 10 * n * (Hm[i] + Hr[i]) / sH) + Math.min(20, 10 * n * K[i] / sK)
          + 10 * (1 - Math.abs(u[i] - 0.8)) + Math.min(20, 10 * n * sold[i] / (soldAll || 1)) + Math.min(20, 10 * gr[i] / (mkt || 1));
      }
      return this.rif;
    }
  }

  // --- Планы: поиск и сдвиг на период -------------------------------------
  const STEP = [.06, 1500, 3000, 2500, 2500, .15, .12, .15, 2000, .05, .05, 2500, .8];
  const LO = [0, 0, 0, 0, 0, 0, -.05, 0, 0, .3, .3, 0, 0], HI = [1, 5e4, 5e4, 5e4, 5e4, 1, 1.5, 1, 5e4, 1, 1, 5e4, 10];
  const plan = (...v) => Float64Array.from(v);
  //            U0   M0    C0     R0     R1    RD  G1  GD  M1     U1   UL   ML     CL
  const BOOK = [
    plan(.92, 0,    22000, 800,   800,  .5, .5, .6, 0,     .86, .8, 0,     3),  // «заяц»: дёшево и много
    plan(.88, 6500, 5000,  15000, 11000, .8, .3, .5, 9000,  .86, .8, 20000, 2), // «слон»: НИОКР и высокая цена
    plan(.91, 8500, 14000, 900,   300,  .5, .4, .6, 15000, .88, .8, 25000, 2),  // «витрина»: ставка на рекламу
    plan(.90, 1500, 12000, 9500,  7500, .6, .4, .6, 3000,  .86, .8, 6000,  2)   // «середняк»
  ];
  const clampPlan = q => { for (let d = 0; d < LEN; d++) q[d] = Math.min(HI[d], Math.max(LO[d], q[d])); return q; };
  // План сыгранного периода превращаем в план следующего
  function shift(q, K, last) {
    const x = q.slice();
    if (last) { x[U0] = q[UL]; x[M0] = q[ML]; x[R0] = 0; x[C0] = q[CL] * .05 * K; }
    else { x[U0] = q[U1]; x[M0] = q[M1]; x[R0] = q[R1]; x[R1] = q[R1] * q[RD]; x[C0] = Math.max(0, K * (.05 + q[G1])); x[G1] = q[G1] * q[GD]; }
    return clampPlan(x);
  }
  function mutate(q, R, free, plans) {
    const z = R(); let x;
    if (free && z < .05) x = plans[Math.floor(R() * plans.length)].slice();
    else if (free && z < .09) x = BOOK[Math.floor(R() * BOOK.length)].slice();
    else x = q.slice();
    const c = 1 + (R() < .5 ? 1 : 0) + (R() < .2 ? 1 : 0), z2 = R(), sc = z2 < .33 ? 1 : z2 < .66 ? .4 : .13;
    for (let j = 0; j < c; j++) { const d = Math.floor(R() * LEN); x[d] = Math.min(HI[d], Math.max(LO[d], x[d] + R.n() * STEP[d] * sc)); }
    return x;
  }
  // Улучшаем план фирмы i против планов остальных
  function improve(sim, S, plans, path, T, R, i, evals, free) {
    let best = sim.run(S, plans, path, T)[i];
    for (let e = 0; e < evals; e++) {
      const old = plans[i]; plans[i] = mutate(old, R, free, plans);
      const v = sim.run(S, plans, path, T)[i];
      if (v > best) best = v; else plans[i] = old;
    }
    return best;
  }

  // --- Уровни --------------------------------------------------------------
  // sweeps/evals - сколько раз пересматриваются планы, own - личная доработка плана,
  // blur - погрешность прогноза чужих решений, slip - погрешность собственных бюджетов
  const LEVELS = [
    { rule: 1, slip: .15 },
    { rule: 2, slip: .07 },
    { sweeps: 3, evals: 16, own: 60, blur: .05, slip: .06, free: false },
    { sweeps: 8, evals: 30, own: 260, blur: .02, slip: 0, free: true }
  ];
  // Стили для ботов, которые играют по правилам, а не перебором
  const STYLE = [
    { rd: .06, mk: .00, u: .93, p1: [36, 46], hi: 0 },  // заяц
    { rd: .48, mk: .14, u: .84, p1: [52, 66], hi: 1 },  // слон
    { rd: .10, mk: .34, u: .88, p1: [46, 58], hi: 0 },  // витрина
    { rd: .28, mk: .10, u: .87, p1: [42, 54], hi: 0 }   // середняк
  ];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // Цена, при которой фирма i распродаёт товар goods, если остальные ведут себя как в dRef
  const tp = new Float64Array(16), tg = new Float64Array(16), tm = new Float64Array(16), th = new Float64Array(16), to = new Float64Array(16);
  function clearing(S, i, me, ref, t, P) {
    const n = S.n;
    for (let j = 0; j < n; j++) {
      const f = S.firms[j], d = j === i ? me : ref[j];
      tp[j] = d.p; tg[j] = Math.max(1, f.inv + d.q); tm[j] = d.m; th[j] = f.Hr + d.r;
    }
    let a = P.pMin, b = P.pMax; const goods = tg[i];
    for (let k = 0; k < 22; k++) { const x = (a + b) / 2; tp[i] = x; M.orders(tp.subarray(0, n), tg.subarray(0, n), tm.subarray(0, n), th.subarray(0, n), t, P, to); if (to[i] > goods) a = x; else b = x; }
    return a;
  }

  function byRule(S, i, bot, prev, t, T, P, R, lv) {
    const f = S.firms[i], L = LEVELS[lv], s = STYLE[bot.style], sz = f.K / 40, dep = .05 * f.K, left = T - t;
    const jit = k => 1 + R.n() * L.slip * k, last = prev.firms[i];
    if (lv === 0) {
      // Новичок: выпускает столько, сколько заказали в прошлый раз, цену двигает вслед за спросом,
      // боится кредита и не готовится к концу партии
      const want = t === 1 ? sz * s.u : last.orders * 1.03;
      const q = Math.round(clamp((want - f.inv) * jit(.4), sz * .2, sz * Math.min(1, s.u + .05))), pc = M.unitCost(q, f.K) * q;
      const money = Math.max(0, f.net + dep + P.limit * .6 - pc);
      const m = Math.min(12000, money * s.mk * jit(1.5)), r = Math.min(9000, money * s.rd * .8 * jit(1.5));
      const c = want > .72 * sz ? clamp((money - m - r) * .6, 0, dep + 9000) * jit(1) : dep * .4;
      const goods = f.inv + q;
      const p = t === 1 ? s.p1[0] - 6 + R() * 10 : last.p * Math.pow(clamp(want / Math.max(1, goods), .4, 2.2), .45) * jit(.25);
      return fit(S, i, { p, q, m, c, r }, P);
    }
    // Городской уровень: занимает смело, вовремя сворачивает вложения, цену и выпуск считает
    // на один период вперёд, ожидая, что соперники тоже захотят распродаться
    const n = S.n, early = t <= Math.ceil(T * .55), cap = P.limit * .92;
    const ref = prev.firms.map((x, j) => { const z = S.firms[j].K / 40; return {
      p: x.p * (t === 1 ? 1.8 : 1), q: Math.max(0, z * (t === 1 ? .9 : .82) - S.firms[j].inv), m: x.m, r: t === 1 ? 5000 : early ? x.r : x.r * .4 }; });
    for (let k = 0; k < 2; k++) { const np = ref.map((x, j) => Math.sqrt(x.p * clearing(S, j, x, ref, t, P))); ref.forEach((x, j) => { x.p = np[j]; }); }
    // поправка на прошлую ошибку прогноза: если товар залежался, ждём меньше заказов
    const bias = t > 1 && last.goods > 0 ? Math.pow(clamp(last.orders / last.goods, .4, 1.15), .7) : 1;
    let best = null;
    const r = early ? Math.min(16000, Math.max(0, f.net + dep + cap - 9 * sz) * s.rd * jit(1)) : 0;
    for (const u0 of [.35, .5, .65, .78, .86, .93, 1]) {
      const q = Math.round(sz * Math.min(1, u0 * jit(.15))), pc = M.unitCost(q, f.K) * q, money = Math.max(0, f.net + dep + cap - pc - r);
      for (const m0 of [0, 3000, 6000, 10000, 15000, 22000]) {
        if (s.mk < .12 && m0 > 6000 || m0 > money) continue;
        // рекламный бюджет меняют плавно, дешевле себестоимости товар не отдают
        const m1 = Math.min(money, t > 1 ? (m0 + last.m) / 2 : m0), goods = f.inv + q, me = { p: 40, q: goods / bias - f.inv, m: m1, r };
        const floor = (f.invC + pc) / Math.max(1, goods) * (left ? 1.1 : .8), pc0 = clearing(S, i, me, ref, t, P);
        const p = Math.max(Math.floor(pc0), Math.ceil(floor)), sell = goods * Math.min(1, Math.pow(pc0 / p, 2.2)), v = p * sell + (goods - sell) * (left ? 4 : 0) - pc - m1;
        if (!best || v > best.v) best = { v, m: m1, p, q, money: money - m1 };
      }
    }
    let c = left === 0 ? dep * 2 : left === 1 ? dep * .6 : best.money * (.85 - s.rd * .6) * jit(1);
    if (f.K > 75000) c = Math.min(c, dep * 1.1);
    let p = best.p * jit(.3) * (s.hi ? 1.03 : 1);
    if (t === 1) p = clamp(p, s.p1[0], s.p1[1] + 14);
    return fit(S, i, { p, q: best.q, m: best.m * jit(1), c, r }, P);
  }

  // Приводим решение к целым числам и к пределу кредита
  function fit(S, i, d, P) {
    const f = S.firms[i], x = { p: clamp(Math.round(d.p), P.pMin, P.pMax), q: clamp(Math.round(d.q), 0, Math.floor(f.K / 40)), m: d.m, c: d.c, r: d.r };
    for (const k of ['m', 'c', 'r']) x[k] = clamp(Math.round(x[k] / 10) * 10, 0, P.cap);
    let over = M.need(f, x, P) - P.limit;
    for (const k of ['c', 'r', 'm']) if (over > 0) { const y = Math.min(x[k], Math.ceil(over / 10) * 10); x[k] -= y; over -= y; }
    while (over > 0 && x.q > 0) { x.q = Math.max(0, Math.floor(x.q * .95) - 1); over = M.need(f, x, P) - P.limit; }
    return x;
  }

  // Общий прогноз рынка: как доиграют партию все фирмы, если судить только по отчётам.
  // Им пользуются и боты, и вкладка «Прогноз» у игрока. Ничьих текущих решений в нём нет.
  function outlook(ctx, sweeps, evals) {
    const { S, prev, path, T } = ctx, n = S.n, t = S.t + 1, R = rng((ctx.seed ^ 0x5bd1e995) + t * 104729);
    const sim = ctx.sim || (ctx.sim = new Sim(n));
    let Q = ctx.pub;
    if (!Q) { const k = Math.floor(R() * 4); Q = Array.from({ length: n }, (_, i) => BOOK[(i + k) % 4].slice()); }
    else Q = Q.map((q, i) => {
      const x = prev.firms[i], K = S.firms[i].K, y = shift(q, K, t === T);
      if (t < T) { // привычки фирмы из последнего отчёта
        y[M0] = (y[M0] + x.m) / 2; y[M1] = (y[M1] + x.m) / 2; y[R0] = (y[R0] + x.r) / 2; y[R1] = (y[R1] + x.r * .8) / 2; y[C0] = (y[C0] + x.c) / 2;
      } else y[M0] = (y[M0] + x.m) / 2;
      return clampPlan(y);
    });
    const k = sweeps * (t === 1 ? 2 : 1);
    for (let s = 0; s < k; s++) { for (let i = 0; i < n; i++) improve(sim, S, Q, path, T, R, i, evals, true); if (ctx.tick) ctx.tick((s + 1) / k * .5); }
    ctx.pub = Q;
    const log = []; sim.run(S, Q, path, T, null, log); const x = log[0];
    return S.firms.map((f, i) => ({ p: x.p[i], q: x.u[i] * f.K / 40, m: x.m[i], c: x.c[i], r: x.r[i] }));
  }

  // Решения всех ботов на период t.
  // ctx: { S, prev, path, T, bots:[{style, lv}|null], seed, tick }; bots[i] === null - место игрока
  function decide(ctx) {
    const { S, prev, path, T, bots } = ctx, n = S.n, t = S.t + 1, P = path[t], D = new Array(n).fill(null);
    const top = Math.max(2, ...bots.map(b => b ? b.lv : 0));
    const forecast = outlook(ctx, LEVELS[top].sweeps, LEVELS[top].evals), sim = ctx.sim, own = ctx.own || (ctx.own = bots.map(b => b && BOOK[b.style].slice()));
    for (let i = 0; i < n; i++) {
      if (!bots[i]) continue;
      const L = LEVELS[bots[i].lv], R = rng(ctx.seed ^ (t * 7919 + i * 65537));
      if (L.rule) { D[i] = byRule(S, i, bots[i], prev, t, T, P, R, bots[i].lv); continue; }
      if (t > 1) own[i] = shift(own[i], S.firms[i].K, t === T);
      const V = ctx.pub.map((q, j) => {
        if (j === i) return own[i];
        const x = q.slice(), b = L.blur; x[U0] *= 1 + b * R.n(); x[M0] *= Math.exp(5 * b * R.n()); x[R0] *= Math.exp(4 * b * R.n()); x[C0] *= Math.exp(3 * b * R.n());
        return clampPlan(x);
      });
      improve(sim, S, V, path, T, R, i, L.own * (t === 1 ? 2 : 1), L.free);
      own[i] = V[i].slice();
      if (L.slip) for (const d of [M0, C0, R0]) V[i][d] *= Math.exp(L.slip * 1.5 * R.n());
      const log = []; sim.run(S, V, path, T, null, log); const x = log[0], p0 = Math.round(x.p[i] * (1 + L.slip * .3 * R.n()));
      let bp = p0;
      if (!L.slip) { let bv = -1e9; for (let p = Math.max(P.pMin, p0 - 2); p <= p0 + 3; p++) { const v = sim.run(S, V, path, T, { i, p })[i]; if (v > bv) { bv = v; bp = p; } } }
      D[i] = fit(S, i, { p: bp, q: x.u[i] * S.firms[i].K / 40, m: x.m[i], c: x.c[i], r: x.r[i] }, P);
      if (ctx.tick) ctx.tick(.5 + .5 * (i + 1) / n);
    }
    return { D, forecast };
  }

  // Кто сидит за столом: уровни семи соперников
  const TABLES = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1, 1, 1, 1], [1, 1, 2, 2, 2, 2, 2], [3, 3, 3, 3, 3, 3, 3]];
  return { Sim, rng, TABLES, BOOK, LEVELS, STYLE, shift, improve, decide, outlook, fit, clearing, F: { U0, M0, C0, R0, R1, RD, G1, GD, M1, U1, UL, ML, CL, LEN } };
})();
if (typeof module !== 'undefined') module.exports = { Brain };
