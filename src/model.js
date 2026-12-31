// ---------------------------------------------------------------------------
// Модель рынка МЭКОМ (она же MESE). Чистые функции, без интерфейса.
// n фирм, пять решений: p цена, q производство, m маркетинг, c инвестиции, r НИОКР.
// ---------------------------------------------------------------------------
const Model = (() => {
  // Нулевой период: одинаковый старт на фирму
  const REF = { p: 30, q: 394, m: 1050, c: 1050, r: 394, K: 21000, net: 1837.5, unit: 40 };

  // Параметры периода по умолчанию (классические настройки)
  const BASE = {
    demand: 62.5,           // заказов на фирму при эталонных условиях, до множителей
    kM: 5.3, kR: 1,         // вклад маркетинга с ценой и вклад НИОКР в общий спрос
    wP: 0.7, wM: 0.15, wR: 0.15, // чем покупатель выбирает фирму
    rate: 0.10, limit: 30000,    // годовая ставка и основной предел кредита
    xrate: 0.99, xlimit: 5000,   // экстренный кредит сверх предела
    tax: 0.25, store: 1, dep: 0.05,
    cS: 15, c0: 3,          // себестоимость штуки: cS дешевеет вместе с ростом фабрики, c0 не зависит от неё
    cap: 50000,             // предел каждой статьи: маркетинг, инвестиции, НИОКР
    pMin: 1, pMax: 200
  };

  const size = K => K / REF.unit;
  const unitCost = (q, K, P = BASE) => {
    const u = q / size(K), d = u - 0.8;
    return (d > 0 ? 69 : 138) * d * d + P.cS * REF.K / K + P.c0;
  };
  const marginalCost = (q, K, P = BASE) => {
    const u = q / size(K), d = u - 0.8;
    return (d > 0 ? 69 : 138) * 2 * u * d + unitCost(q, K, P);
  };

  // Общий спрос и заказы каждой фирмы (без округления).
  // Hr - накопленный НИОКР вместе с текущим, t - номер периода (1, 2, ...)
  function orders(p, goods, m, Hr, t, P, out) {
    const n = p.length;
    let sg = 0, spg = 0, sp = 0, sm = 0, sh = 0;
    for (let i = 0; i < n; i++) {
      sg += goods[i]; spg += p[i] * goods[i]; sp += p[i]; sm += m[i]; sh += Hr[i];
    }
    const avg = sg > 0 ? spg / sg : sp / n;
    const mRef = REF.m * n;
    const mEff = sm > 2 * mRef ? (sm - 2 * mRef) / 4 + 2 * mRef : sm;
    const eM = P.kM * Math.sqrt(mEff / mRef) / (avg / REF.p);
    const eR = P.kR * (sh / (t + 1) / (393.75 * n));
    const total = P.demand * n * (eM + eR);
    let s1 = 0, s2 = 0;
    const a = orders.a, b = orders.b;
    for (let i = 0; i < n; i++) {
      const x = avg / p[i]; a[i] = x * x * x; s1 += a[i];
      const y = m[i] / p[i]; b[i] = y * Math.sqrt(y); s2 += b[i];
    }
    for (let i = 0; i < n; i++) {
      let s = P.wP * a[i] / s1 + (s2 > 0 ? P.wM * b[i] / s2 : 0) + (sh > 0 ? P.wR * Hr[i] / sh : 0);
      if (p[i] > 40) s *= 40 / p[i];
      out[i] = total * s;
    }
    return { total, avg };
  }
  orders.a = new Float64Array(16); orders.b = new Float64Array(16);

  // Сколько денег нужно занять в начале периода при таком решении
  function need(f, d, P) {
    const pc = d.q > 0 ? unitCost(d.q, f.K, P) * d.q : 0;
    const dep = P.dep * f.K;
    return Math.max(0, pc + d.c - dep + d.m + d.r - f.net);
  }

  // Рынок до первого хода: проигрываем нулевой период на эталонных решениях
  function start(n) {
    const f = () => ({ K: REF.K, inv: 0, invC: 0, net: REF.net, Hm: 0, Hr: 0, ret: 0, sold: REF.q });
    const S = { t: -1, n, firms: Array.from({ length: n }, f), soldAll: REF.q * n, ret0: 1 };
    const d = { p: REF.p, q: REF.q, m: REF.m, c: REF.c, r: REF.r };
    const R = step(S, Array.from({ length: n }, () => ({ ...d })), BASE);
    S.ret0 = R.firms[0].profit;
    R.firms.forEach(x => { x.rif = 100; });
    return { S, R };
  }

  // Один период. Меняет S, возвращает полный отчёт
  function step(S, D, P) {
    const n = S.n; S.t += 1;
    const t = S.t;
    const F = S.firms.map((f, i) => {
      const d = D[i], dep = P.dep * f.K, sz = size(f.K);
      const cu = d.q > 0 ? unitCost(d.q, f.K, P) : 0;
      const pc = cu * d.q;
      const early = f.net - (pc + d.c - dep + d.m + d.r);
      const loan = Math.max(0, -early);
      const intCost = (P.rate + 0.01) / 4 * Math.min(loan, P.limit) + P.xrate / 4 * Math.max(0, loan - P.limit);
      const intInc = early > 0 ? P.rate / 8 * early : 0;
      f.Hm += d.m; f.Hr += d.r;
      return { ...d, dep, size: sz, u: d.q / sz, cu, mc: d.q > 0 ? marginalCost(d.q, f.K, P) : 0, pc,
        inv0: f.inv, goods: f.inv + d.q, goodsC: f.invC + pc, early, loan, intCost, intInc, K0: f.K };
    });
    const o = new Float64Array(n);
    const mk = orders(F.map(x => x.p), F.map(x => x.goods), F.map(x => x.m), S.firms.map(f => f.Hr), t, P, o);
    let soldAll = 0;
    F.forEach((x, i) => {
      const f = S.firms[i];
      x.orders = Math.round(o[i]);
      x.sold = Math.min(x.orders, x.goods);
      x.lost = x.orders - x.sold;
      x.inv = x.goods - x.sold;
      x.revenue = x.p * x.sold;
      x.cogs = x.goods > 0 ? x.goodsC * x.sold / x.goods : 0;
      x.invC = x.goodsC - x.cogs;
      x.storage = P.store * Math.min(x.inv0, x.inv);
      x.pbt = x.revenue - x.cogs - x.dep - x.m - x.r - x.intCost + x.intInc - x.storage;
      x.tax = P.tax * x.pbt;
      x.profit = x.pbt - x.tax;
      x.net = x.early + x.revenue - x.dep - x.intCost + x.intInc - x.storage - x.tax;
      // два периода без продаж: рост 0. В партиях первой версии остаётся 1, иначе их итоги изменятся
      x.growth = f.sold > 0 ? x.sold / f.sold : (x.sold > 0 ? 9 : P.e >= 2 ? 0 : 1);
      f.K += x.c - x.dep; f.inv = x.inv; f.invC = x.invC; f.net = x.net; f.ret += x.profit;
      x.K = f.K; x.ret = f.ret; x.Hm = f.Hm; x.Hr = f.Hr; x.sizeNext = size(f.K);
      soldAll += x.sold;
    });
    const mkt = soldAll / (S.soldAll || 1);
    const sK = sum(S.firms, f => f.K), sH = sum(S.firms, f => f.Hm + f.Hr);
    F.forEach((x, i) => {
      const f = S.firms[i];
      x.share = soldAll ? x.sold / soldAll : 0;
      x.parts = [
        50 * f.ret / (t + 1) / S.ret0,
        Math.min(20, 10 * n * (f.Hm + f.Hr) / sH),
        Math.min(20, 10 * n * f.K / sK),
        10 * (1 - Math.abs(x.u - 0.8)),
        Math.min(20, 10 * n * x.share),
        Math.min(20, 10 * x.growth / (mkt || 1))
      ];
      x.rif = x.parts.reduce((a, b) => a + b, 0);
      f.sold = x.sold;
    });
    S.soldAll = soldAll;
    return { t, P, firms: F, demand: mk.total, planPrice: mk.avg,
      avgPrice: soldAll ? sum(F, x => x.revenue) / soldAll : mk.avg };
  }

  const sum = (a, g) => { let s = 0; for (let i = 0; i < a.length; i++) s += g(a[i], i); return s; };
  return { REF, BASE, size, unitCost, marginalCost, orders, need, start, step, sum };
})();
if (typeof module !== 'undefined') module.exports = { Model };
