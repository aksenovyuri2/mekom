// ---------------------------------------------------------------------------
// Боты. Новичок играет по правилу. Остальные описывают каждую фирму планом до конца партии и улучшают план
// перебором: партия проигрывается вперёд, остаётся то, что даёт больший РИФ в конце.
// Каждый бот сам прогнозирует остальных и судит о них только по отчётам: чужих планов и решений
// на текущий период он не знает.
// ---------------------------------------------------------------------------
const Brain = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js').Model;
  // Поля плана
  const U0 = 0, M0 = 1, C0 = 2, R0 = 3, R1 = 4, RD = 5, G1 = 6, GD = 7, M1 = 8, U1 = 9, UL = 10, ML = 11, CL = 12, LEN = 13;

  // Степень, экспоненту, логарифм и косинус браузеры считают по-разному в последнем знаке, а партия дня должна идти у всех одинаково.
  // Поэтому в расчётах только + - * /, Math.sqrt и эти три функции.
  const LN2 = 0.6931471805599453;
  function ln(x) {
    if (!(x > 0)) return x === 0 ? -Infinity : NaN; if (x === Infinity) return x;
    let e = 0; while (x > 1.5) { x *= .5; e++; } while (x < .75) { x *= 2; e--; }
    const z = (x - 1) / (x + 1), y = z * z; let s = 0; for (let k = 21; k > 0; k -= 2) s = s * y + 1 / k;
    return e * LN2 + 2 * z * s;
  }
  function exp(x) {
    if (x !== x) return x; if (x > 709) return Infinity; if (x < -740) return 0;
    let k = Math.round(x / LN2), v = 1; const r = x - k * LN2; for (let j = 13; j > 0; j--) v = 1 + v * r / j;
    while (k > 0) { v *= 2; k--; } while (k < 0) { v *= .5; k++; } return v;
  }
  const pow = (x, y) => x <= 0 ? 0 : exp(y * ln(x));

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.n = () => { for (;;) { const u = 2 * f() - 1, v = 2 * f() - 1, w = u * u + v * v; if (w > 0 && w < 1) return u * Math.sqrt(-2 * ln(w) / w); } };
    return f;
  }

  class Sim {
    constructor(n) {
      this.n = n;
      for (const k of ['K', 'inv', 'invC', 'net', 'Hm', 'Hr', 'ret', 'sold', 'p', 'g', 'gC', 'ig', 'm', 'c', 'r', 'o', 'dep', 'early', 'u', 'a', 'b', 'e', 'mu', 'hr', 'fl', 'rif', 'gr', 'rk', 'gk']) this[k] = new Float64Array(n);
      this.warm = []; this.count = 0;
    }
    // S - состояние рынка перед ходом, plans - планы фирм, path[t] - параметры периода t, T - последний период
    // fix: {i, p} - фирма i ставит в текущем периоде цену p; log - сюда складывать ход партии
    run(S, plans, path, T, fix, log) {
      this.count++;
      const n = this.n, F = S.firms, { K, inv, invC, net, Hm, Hr, ret, sold, p, g, gC, ig, m, c, r, o, dep, early, u, a, b, e, mu, hr, fl, gr, rk, gk } = this;
      for (let i = 0; i < n; i++) { const f = F[i]; K[i] = f.K; inv[i] = f.inv; invC[i] = f.invC; net[i] = f.net; Hm[i] = f.Hm; Hr[i] = f.Hr; ret[i] = f.ret; sold[i] = f.sold; rk[i] = 1; gk[i] = 1; }
      let soldAll = S.soldAll, mkt = 1;
      const h = T - S.t, mR = 1050 * n, held = fix ? fix.i : -1;
      for (let k = 0; k < h; k++) {
        const t = S.t + 1 + k, P = path[t], last = k === h - 1, kc = P.cS * M.REF.K;
        let sg = 0, sm = 0, sh = 0;
        for (let i = 0; i < n; i++) {
          const q = plans[i], Ki = K[i], di = .05 * Ki, sz = .025 * Ki;
          let ui, mi, ci, ri;
          if (k === 0) { ui = q[U0]; mi = q[M0]; ci = q[C0]; ri = q[R0]; }
          else {
            if (k > 1) { rk[i] *= q[RD]; gk[i] *= q[GD]; }
            ui = last ? q[UL] : q[U1];
            mi = last ? q[ML] : q[M1];
            ri = last ? 0 : q[R1] * rk[i];
            ci = last ? q[CL] * di : Math.max(0, di + q[G1] * gk[i] * Ki);
          }
          let qty = ui * sz;
          if (k > 0 && inv[i] > 0) qty = Math.max(0, qty - inv[i]); // непроданное закрывает часть плана
          ui = qty / sz;
          const d = ui - .8, cu = (d > 0 ? 69 : 138) * d * d + kc / Ki + P.c0;
          let pc = cu * qty, sp = pc + ci - di + mi + ri;
          const room = P.limit + net[i];
          if (sp > room) { // денег не хватает: режем инвестиции, потом НИОКР, маркетинг и выпуск
            let over = sp - room, x;
            x = Math.min(ci, over); ci -= x; over -= x;
            x = Math.min(ri, over); ri -= x; over -= x;
            x = Math.min(mi, over); mi -= x; over -= x;
            if (over > 0 && pc > 0) { x = Math.min(1, over / pc); qty *= 1 - x; pc *= 1 - x; ui *= 1 - x; }
            sp = pc + ci - di + mi + ri;
          }
          u[i] = ui; m[i] = mi; c[i] = ci; r[i] = ri; dep[i] = di; early[i] = net[i] - sp;
          g[i] = inv[i] + qty; gC[i] = invC[i] + pc; Hm[i] += mi; Hr[i] += ri; K[i] = Ki + ci - di;
          ig[i] = g[i] > 0 ? 1 / g[i] : 0; mu[i] = mi * Math.sqrt(mi); fl[i] = Math.max(5, cu);
          sg += g[i]; sm += mi; sh += Hr[i];
        }
        // Цены, при которых каждый распродаёт свой товар: шаг по своей эластичности и общая поправка на весь рынок.
        // Обычно хватает двух проходов, цены прошлого прогона служат началом
        const mE = sm > 2 * mR ? (sm - 2 * mR) / 4 + 2 * mR : sm;
        const cM = P.kM * Math.sqrt(mE / mR) * 30, eR = P.kR * sh / (t + 1) / (393.75 * n), B = P.demand * n, wR = sh > 0 ? P.wR / sh : 0;
        const w = this.warm[t] || (this.warm[t] = new Float64Array(n).fill(45));
        for (let i = 0; i < n; i++) { p[i] = g[i] > 0 ? Math.max(fl[i], w[i]) : 200; hr[i] = wR * Hr[i]; }
        if (k === 0 && fix) p[held] = fix.p;
        for (let it = 0; ; it++) {
          let spg = 0, s1 = 0, s2 = 0;
          for (let i = 0; i < n; i++) { const y = 1 / p[i], z = y * Math.sqrt(y); spg += p[i] * g[i]; a[i] = z * z; b[i] = mu[i] * z; s1 += a[i]; s2 += b[i]; }
          const avg = sg > 0 ? spg / sg : 30, eM = cM / avg, tot = B * (eM + eR), k1 = tot * P.wP / s1, k2 = s2 > 0 ? tot * P.wM / s2 : 0;
          let so = 0, sf = 0, hi = 0, err = 0;
          for (let i = 0; i < n; i++) {
            const x = k1 * a[i], y = k2 * b[i]; let z = x + y + tot * hr[i]; e[i] = z > 0 ? (3 * x + 1.5 * y) / z : 1;
            if (p[i] > 40) { z *= 40 / p[i]; e[i] += 1; }
            o[i] = z;
            if (g[i] <= 0 || (k === 0 && i === held) || (p[i] <= fl[i] && z <= g[i])) continue; // цену этой фирмы не двигаем
            so += z; sf += g[i]; if (p[i] > 40) hi += z;
            const q = z * ig[i]; err = Math.max(err, q > 1 ? q - 1 : 1 - q);
          }
          if (err < .004 || it === 12) break;
          const rr = Math.min(1.6, Math.max(.6, so / sf)), EJ = Math.max(.35, eM / (eM + eR) + hi / so), j1 = EJ + 1, j2 = EJ - 1, rj = (j1 * rr + j2) / (j2 * rr + j1), ir = sf / so;
          for (let i = 0; i < n; i++) {
            if (g[i] <= 0 || (k === 0 && i === held)) continue;
            // (x+1)/(x-1)-дробь вместо степени: x^(1/e) рядом с единицей
            const q = Math.min(1.8, Math.max(.55, o[i] * ig[i] * ir)), y = Math.max(.8, e[i]), f = rj * ((y + 1) * q + y - 1) / ((y - 1) * q + y + 1);
            p[i] = Math.min(200, Math.max(fl[i], p[i] * (f > 1.6 ? 1.6 : f < .6 ? .6 : f)));
          }
        }
        let sa = 0;
        for (let i = 0; i < n; i++) {
          if (g[i] > 0 && !(k === 0 && i === held)) w[i] = p[i];
          const x = o[i] < g[i] ? o[i] : g[i], rev = p[i] * x, cg = gC[i] * x * ig[i], iv = g[i] - x;
          const loan = early[i] < 0 ? -early[i] : 0;
          const ic = loan > 0 ? (P.rate + .01) / 4 * Math.min(loan, P.limit) + P.xrate / 4 * Math.max(0, loan - P.limit) : -P.rate / 8 * early[i];
          const st = P.store * Math.min(inv[i], iv);
          const pbt = rev - cg - dep[i] - m[i] - r[i] - ic - st, tax = P.tax * pbt;
          ret[i] += pbt - tax;
          net[i] = early[i] + rev - dep[i] - ic - st - tax;
          inv[i] = iv; invC[i] = gC[i] - cg; gr[i] = sold[i] > 0 ? x / sold[i] : x > 0 ? 9 : P.e >= 2 ? 0 : 1; sold[i] = x; sa += x;
        }
        mkt = sa / (soldAll || 1); soldAll = sa;
        if (log) log.push({ t, p: [...p], g: [...g], m: [...m], c: [...c], r: [...r], o: [...o], K: [...K], ret: [...ret], u: [...u], Hr: [...Hr], sold: [...sold], net: [...net], inv: [...inv] });
      }
      // РИФ на конец партии
      let sK = 0, sH = 0; for (let i = 0; i < n; i++) { sK += K[i]; sH += Hm[i] + Hr[i]; }
      for (let i = 0; i < n; i++) {
        this.rif[i] = 50 * ret[i] / (T + 1) / S.ret0 + Math.min(20, 10 * n * (Hm[i] + Hr[i]) / sH) + Math.min(20, 10 * n * K[i] / sK)
          + 10 * (1 - Math.abs(u[i] - .8)) + Math.min(20, 10 * n * sold[i] / (soldAll || 1)) + Math.min(20, 10 * gr[i] / (mkt || 1));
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
    plan(.88, 6500, 10000, 10000, 8000, .8, .3, .5, 9000,  .86, .8, 20000, 2), // «слон»: НИОКР и высокая цена
    plan(.91, 8500, 14000, 900,   300,  .5, .4, .6, 15000, .88, .8, 25000, 2),  // «витрина»: ставка на рекламу
    plan(.90, 1500, 14000, 8500,  6500, .6, .45, .6, 3000,  .86, .8, 6000,  2)   // «середняк»
  ];
  const clampPlan = q => { for (let d = 0; d < LEN; d++) q[d] = Math.min(HI[d], Math.max(LO[d], q[d])); return q; };
  // Вкусы покупателей другие, чем были: если НИОКР весит больше, растёт и бюджет на него. С маркетингом так же
  function bend(q, a, b) {
    const x = q.slice(); if (a.wR === b.wR && a.wM === b.wM) return x;
    const kr = b.wR / a.wR, km = pow(b.wM / a.wM, .8), dr = 22000 * (b.wR - a.wR), dm = 10000 * (b.wM - a.wM);
    for (const d of [R0, R1]) x[d] = x[d] * kr + dr; for (const d of [M0, M1, ML]) x[d] = x[d] * km + dm; return clampPlan(x);
  }
  // План сыгранного периода превращаем в план следующего
  function shift(q, K, last) {
    const x = q.slice();
    if (last) { x[U0] = q[UL]; x[M0] = q[ML]; x[R0] = 0; x[C0] = q[CL] * .05 * K; }
    else { x[U0] = q[U1]; x[M0] = q[M1]; x[R0] = q[R1]; x[R1] = q[R1] * q[RD]; x[C0] = Math.max(0, K * (.05 + q[G1])); x[G1] = q[G1] * q[GD]; }
    return clampPlan(x);
  }
  function mutate(q, x, R, free, plans) { // x - куда писать новый план
    const z = R();
    x.set(free && z < .05 ? plans[Math.floor(R() * plans.length)] : free && z < .09 ? BOOK[Math.floor(R() * BOOK.length)] : q);
    const c = 1 + (R() < .5 ? 1 : 0) + (R() < .2 ? 1 : 0), z2 = R(), sc = z2 < .33 ? 1 : z2 < .66 ? .4 : .13;
    for (let j = 0; j < c; j++) { const d = Math.floor(R() * LEN); x[d] = Math.min(HI[d], Math.max(LO[d], x[d] + R.n() * STEP[d] * sc)); }
  }
  // Чего хочет фирма i: свой РИФ минус k от среднего РИФ остальных. С k > 0 она готова потерять немного сама, чтобы соперники потеряли больше
  function gain(r, i, k) { if (!k) return r[i]; let v = 0; for (let j = 0; j < r.length; j++) v += r[j]; return r[i] - k * (v - r[i]) / (r.length - 1); }
  // Улучшаем план фирмы i против планов остальных
  function improve(sim, S, plans, path, T, R, i, evals, free, k) {
    let best = gain(sim.run(S, plans, path, T), i, k), cur = plans[i].slice(), next = new Float64Array(LEN);
    for (let e = 0; e < evals; e++) {
      plans[i] = cur; mutate(cur, next, R, free, plans); plans[i] = next;
      const v = gain(sim.run(S, plans, path, T), i, k);
      if (v > best) { best = v; const x = cur; cur = next; next = x; }
    }
    plans[i] = cur; return best;
  }
  // В сохранении планы лежат целыми числами. Бот и сам считает по округлённым, иначе после перезагрузки сыграл бы иначе
  const GRID = [.001, 10, 10, 10, 10, .001, .001, .001, 10, .001, .001, 10, .01];
  const pack = plans => { const a = []; for (const q of plans) for (let d = 0; d < LEN; d++) a.push(Math.round(q[d] / GRID[d]) + 0); return a; };
  const unpack = a => Array.from({ length: a.length / LEN }, (_, k) => Float64Array.from({ length: LEN }, (_, d) => a[k * LEN + d] * GRID[d]));

  // --- Выученные планы -------------------------------------------------------
  // Второй и третий уровни знают по плану на каждый вид рынка: w - веса покупателя, l - предел кредита, turn - вкусы после
  // известного всем перелома, plans и pro - планы четырёх стилей для второго уровня и для старших. В каждом u - загрузка, m, c, r - маркетинг, фабрика
  // и НИОКР: до доли партии sw первые числа, после неё вторые. calm - рынок, где долгий перебор ведёт гроссмейстеров к общему
  // разорению: спрос узкий, кредит мал. Там и они держатся плана. Планы найдены так: стили по очереди ищут лучший ответ друг на друга
  const SCHOOL = [
    { w: [.7, .15, .15], l: 30000, // Классика
      plans: [[.88, 700, 600, 23500, 8000, 300, 300, .42], [.89, 4100, 11700, 14000, 7600, 7200, 500, .55], [.86, 3200, 11200, 18100, 3600, 2900, 0, .58], [.85, 1800, 2000, 17000, 8100, 1300, 100, .43]],
      pro: [[.88, 1300, 600, 23500, 4000, 700, 300, .42], [.89, 4100, 11700, 14000, 1700, 10500, 300, .55], [.86, 3200, 10100, 18100, 3600, 4400, 0, .58], [.91, 1800, 2000, 17000, 4000, 1300, 100, .43]] },
    { w: [.35, .45, .2], l: 30000, // Сила бренда
      plans: [[.9, 6100, 12500, 19200, 8300, 3100, 700, .36], [.9, 8000, 5100, 14000, 8000, 7400, 100, .72], [.9, 9000, 16000, 20000, 8100, 5500, 500, .62], [.89, 9000, 13400, 17000, 8000, 8000, 200, .65]],
      pro: [[.91, 2900, 1100, 19500, 1700, 2100, 200, .46], [.89, 7400, 2300, 14000, 7400, 12700, 800, .64], [.93, 9000, 24100, 20000, 2600, 5500, 500, .7], [.92, 9000, 17500, 16300, 7900, 8000, 0, .65]] },
    { w: [.65, .2, .15], l: 30000, turn: [.35, .45, .2], // Перегрев
      plans: [[.91, 1200, 16300, 23700, 8000, 2100, 300, .5], [.9, 2500, 14400, 14000, 7200, 4100, 200, .56], [.89, 4300, 16400, 20000, 8000, 1600, 0, .45], [.9, 4800, 14000, 17000, 8000, 3400, 0, .53]],
      pro: [[.92, 400, 5100, 16000, 3000, 1200, 200, .46], [.84, 1600, 4300, 10400, 2400, 10300, 2400, .5], [.89, 4300, 16400, 20000, 6000, 2600, 0, .45], [.93, 4800, 11100, 17000, 4000, 3400, 0, .45]] },
    { w: [.5, .2, .3], l: 10000, calm: true, // Дорогие деньги
      plans: [[.85, 2300, 11000, 16300, 7600, 4300, 300, .63], [.86, 3300, 7400, 12300, 7200, 8800, 300, .55], [.9, 3100, 8900, 11800, 7300, 5800, 500, .5], [.86, 2100, 8900, 10400, 7800, 7000, 400, .64]],
      pro: [[.85, 1400, 2800, 19400, 5200, 3900, 100, .41], [.87, 500, 6000, 3500, 3000, 27000, 1500, .75], [.9, 3000, 8900, 10100, 6000, 2000, 300, .5], [.86, 2100, 8900, 14200, 6000, 7000, 900, .72]] },
    { w: [.45, .12, .43], l: 12000, calm: true, // Гонка технологий
      plans: [[.88, 1700, 7200, 16100, 8000, 5900, 0, .66], [.81, 2200, 1300, 2900, 5800, 27500, 700, .77], [.84, 3000, 10000, 18500, 8000, 7800, 100, .58], [.83, 1500, 5300, 16200, 8000, 12300, 600, .57]],
      pro: [[.91, 1100, 7200, 11900, 4000, 5900, 0, .74], [.87, 500, 6000, 3500, 3000, 27000, 1500, .75], [.87, 3000, 7900, 18500, 6000, 7800, 0, .5], [.89, 800, 5300, 16200, 6000, 7100, 600, .65]] },
    { w: [.65, .2, .15], l: 25000, // Туман: цена
      plans: [[.91, 1400, 10600, 19700, 6900, 1800, 200, .73], [.89, 2800, 11200, 14000, 8000, 8500, 700, .45], [.92, 4500, 13900, 19200, 3800, 5000, 500, .69], [.92, 6300, 9900, 14100, 4800, 3600, 600, .54]],
      pro: [[.89, 800, 12300, 21700, 3700, 1600, 100, .69], [.86, 1400, 3400, 6400, 3900, 17700, 2500, .5], [.92, 4400, 13900, 19200, 3800, 5000, 500, .77], [.89, 4600, 7800, 14100, 4000, 6500, 600, .62]] },
    { w: [.3, .45, .25], l: 25000, // Туман: маркетинг
      plans: [[.88, 6600, 13900, 23700, 8000, 3700, 200, .71], [.9, 8000, 9400, 14000, 8000, 13300, 200, .7], [.92, 12000, 16500, 20000, 7900, 6000, 100, .61], [.9, 9000, 14000, 16400, 8300, 9000, 900, .71]],
      pro: [[.91, 6600, 13900, 23900, 4000, 3700, 200, .71], [.9, 8000, 7400, 14000, 4000, 9600, 200, .7], [.92, 12000, 16500, 20000, 6000, 6000, 100, .69], [.9, 9000, 8800, 16800, 6000, 9000, 500, .71]] },
    { w: [.3, .25, .45], l: 25000, // Туман: НИОКР
      plans: [[.9, 4200, 13000, 23900, 8000, 6100, 100, .57], [.85, 5300, 9300, 14000, 8000, 28000, 100, .55], [.9, 11100, 17700, 20000, 8000, 8000, 0, .62], [.92, 8900, 14000, 17000, 8000, 13000, 100, .5]],
      pro: [[.9, 4200, 10300, 23900, 4000, 6100, 0, .57], [.89, 2800, 5800, 14000, 7400, 28000, 100, .55], [.93, 11100, 14000, 20000, 4000, 8000, 0, .54], [.95, 6400, 11100, 17000, 6000, 13000, 100, .42]] }
  ];
  for (const x of SCHOOL) for (const k of ['plans', 'pro']) x[k] = x[k].map(([u, m0, m1, c0, c1, r0, r1, sw]) => ({ u, m0, m1, c0, c1, r0, r1, sw }));
  // Ближайший рынок: по вкусам в первом периоде, по пределу кредита и, если перелом известен заранее, по вкусам после него
  const far = (w, P) => Math.abs(w[0] - P.wP) + Math.abs(w[1] - P.wM) + Math.abs(w[2] - P.wR);
  function lesson(path, T) {
    let b = SCHOOL[0], bd = 1e9; const P = path[1];
    for (const x of SCHOOL) { const d = far(x.w, P) + Math.abs(x.l - P.limit) / 1e5 + (x.turn ? far(x.turn, path[T]) : 0); if (d < bd) { bd = d; b = x; } }
    return b;
  }
  // Выученный план на период t в записи перебора: первые поля это ход, остальные его продолжение в среднем
  function recall(v, t, T, K) {
    const e = k => (k - 1) / (T - 1) < v.sw, now = e(t), x = new Float64Array(LEN), left = Math.max(1, T - 1 - t); let m = 0, c = 0, r = 0;
    for (let k = t + 1; k < T; k++) { m += (e(k) ? v.m0 : v.m1) / left; c += (e(k) ? v.c0 : v.c1) / left; r += (e(k) ? v.r0 : v.r1) / left; }
    x[U0] = x[U1] = v.u; x[UL] = .8; x[M0] = now ? v.m0 : v.m1; x[C0] = t === T ? 3000 : now ? v.c0 : v.c1; x[R0] = t === T ? 0 : now ? v.r0 : v.r1;
    x[M1] = m; x[ML] = v.m1; x[R1] = r; x[RD] = 1; x[G1] = c / K - .05; x[GD] = .9; x[CL] = 3000 / (.05 * K); return clampPlan(x);
  }

  // --- Уровни --------------------------------------------------------------
  // own - сколько вариантов своего плана бот пробует, blur - погрешность прогноза чужих решений, slip - своих бюджетов,
  // push - насколько важно обойти соседей, а не просто заработать, см. gain. У гроссмейстера это press: столько он добавляет,
  // только если соперники слабее. school - играет выученный план своего стиля и ждёт таких же от остальных; число - насколько
  // он верит их последнему отчёту. odd - слабость на всю партию: на что-то тратит в разы больше или меньше, чем в плане.
  // hold - готов придержать склад и просить дороже цены распродажи, first - осторожность в первом периоде.
  // sweeps/evals - сколько раз бот пересчитывает планы соперников, free - готов сменить стиль на чужой, starts - сколько попыток
  // даёт каждому из четырёх стилей, learn - как быстро поправляет прогноз по отчётам. calm - как играет на рынках с пометкой calm
  const LEVELS = [
    { rule: true, slip: .15 },
    { school: .5, own: 14, blur: .06, slip: .08, push: .7, hold: true, first: .95, odd: 2.2 },
    { school: .5, own: 14, blur: .04, slip: .04, push: .7, hold: true, first: .95 },
    { sweeps: 8, evals: 30, own: 260, blur: .02, slip: 0, free: true, learn: .5, press: .5, starts: 60,
      calm: { school: .5, own: 60, blur: .02, slip: 0, push: .7, hold: true } }
  ];
  // Стили новичков: доли денег на НИОКР и маркетинг, загрузка, цена в первом периоде
  const STYLE = [
    { rd: .06, mk: .00, u: .93, p1: 36 },  // заяц
    { rd: .48, mk: .14, u: .84, p1: 52 },  // слон
    { rd: .10, mk: .34, u: .88, p1: 46 },  // витрина
    { rd: .28, mk: .10, u: .87, p1: 42 }   // середняк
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

  // Новичок: выпускает столько, сколько заказали в прошлый раз, цену двигает вслед за спросом,
  // боится кредита и не готовится к концу партии
  function novice(S, i, bot, prev, t, P, R) {
    const f = S.firms[i], s = STYLE[bot.style], sz = f.K / 40, dep = .05 * f.K, last = prev.firms[i], jit = k => 1 + R.n() * LEVELS[bot.lv].slip * k;
    const want = t === 1 ? sz * s.u : last.orders * 1.03;
    const q = Math.round(clamp((want - f.inv) * jit(.4), sz * .2, sz * Math.min(1, s.u + .05))), pc = M.unitCost(q, f.K, P) * q;
    const money = Math.max(0, f.net + dep + P.limit * .6 - pc);
    const m = Math.min(12000, money * s.mk * jit(1.5)), r = Math.min(9000, money * s.rd * .8 * jit(1.5));
    const c = want > .72 * sz ? clamp((money - m - r) * .6, 0, dep + 9000) * jit(1) : dep * .4;
    const p = t === 1 ? s.p1 - 6 + R() * 10 : last.p * pow(clamp(want / Math.max(1, f.inv + q), .4, 2.2), .45) * jit(.25);
    return fit(S, i, { p, q, m, c, r }, P);
  }

  // Приводим решение к целым числам и к пределу кредита. Если долг выше предела и без новых трат, остаются нули
  function fit(S, i, d, P) {
    const f = S.firms[i], x = { p: clamp(Math.round(d.p), P.pMin, P.pMax), q: clamp(Math.round(d.q), 0, Math.floor(f.K / 40)), m: d.m, c: d.c, r: d.r };
    for (const k of ['m', 'c', 'r']) x[k] = clamp(Math.round(x[k] / 10) * 10, 0, P.cap);
    if (M.need(f, { q: 0, m: 0, c: 0, r: 0 }, P) >= P.limit) return { p: x.p, q: 0, m: 0, c: 0, r: 0 };
    let over = M.need(f, x, P) - P.limit;
    for (const k of ['c', 'r', 'm']) if (over > 0) { const y = Math.min(x[k], Math.ceil(over / 10) * 10); x[k] -= y; over -= y; }
    while (over > 0 && x.q > 0) { x.q = Math.max(0, Math.floor(x.q * .95) - 1); over = M.need(f, x, P) - P.limit; }
    return x;
  }

  // --- Ход бота с перебором --------------------------------------------------
  // Поправки: во сколько раз фирма на деле грузит фабрику и тратит на маркетинг, фабрику и НИОКР больше или меньше,
  // чем расчётливый игрок на её месте
  const OFF = 1500, more = (x, k) => Math.max(0, (x + OFF) * k - OFF);
  function skew(q, k) {
    const x = q.slice(); for (const d of [U0, U1]) x[d] *= k[0]; for (const d of [M0, M1, ML]) x[d] = more(q[d], k[1]);
    x[C0] = more(q[C0], k[2]); x[G1] = (.05 + q[G1]) * k[2] - .05; for (const d of [R0, R1]) x[d] = more(q[d], k[3]); return clampPlan(x);
  }
  // Сначала прогноз: как доиграют партию все фирмы, если судить только по отчётам. Потом свой план против этого прогноза.
  // old - память с прошлого периода: прогноз, свой план и поправки, null в начале партии
  function* search(S, i, bot, prev, path, T, R, old, luck) {
    const n = S.n, t = S.t + 1, P = path[t], as = lesson(path, T), L = as.calm && LEVELS[bot.lv].calm || LEVELS[bot.lv], sim = new Sim(n), twice = old ? 1 : 2, size = (n + 1) * LEN; let Q, own, fix = Array.from({ length: n }, () => [0, 0, 0, 0]);
    // Выученный план на период t с поправкой, если новость сменила вкусы. На рынке с переломом (turn) она уже в плане
    const at = path[1], set = bot.lv > 1 && as.pro || as.plans, turned = !as.turn && (P.wM !== at.wM || P.wR !== at.wR), km = pow(P.wM / at.wM, .5), kr = pow(P.wR / at.wR, .5), dm = 8000 * Math.max(0, P.wM - at.wM), dr = 16000 * Math.max(0, P.wR - at.wR) * (T - t) / T;
    const fresh = (v, t, f) => { const x = recall(v, t, T, f.K); if (turned) { for (const d of [M0, M1, ML]) x[d] = x[d] * km + dm; if (t < T) for (const d of [R0, R1]) x[d] = x[d] * kr + dr; clampPlan(x); } return x; };
    if (old) {
      Q = unpack(old.slice(0, size)); own = Q.pop();
      if (L.learn) fix = Q.map((q, j) => { // сверяем прошлый прогноз с отчётом. Храним логарифмы, в тысячных
        const x = prev.firms[j], a = [x.u, x.m, x.c, x.r], b = [q[U0], q[M0], q[C0], q[R0]];
        return a.map((v, d) => { const w = (old[size + j * 4 + d] || 0) / 1000, o = d ? OFF : .05; return Math.round(1000 * (w + L.learn * (clamp(ln((v + o) / (b[d] + o)), -1.4, 1.1) - w))) / 1000 + 0; });
      });
    } else { const k = Math.floor(R() * 4); Q = S.firms.map((f, j) => fresh(set[(j + k) % 4], t, f)); own = fresh(set[bot.style], t, S.firms[i]); }
    if (t > 1 && !L.school) {
      const was = path[t - 1], plus = (y, v, f) => { const a = recall(v, t - 1, T, f.K), b = recall(v, t, T, f.K); for (const d of [M0, C0, R0]) y[d] = Math.max(0, y[d] + b[d] - a[d]); return y; }; // известный всем перелом: меняем бюджеты, как в выученном плане
      const next = (q, j) => { const f = S.firms[j], y = old ? shift(q, f.K, t === T) : q; return as.turn && was.wM !== P.wM ? plus(y, set[(i + j) % 4], f) : old ? bend(y, was, P) : y; }; own = next(own, i);
      Q = Q.map((q, j) => {
        const x = prev.firms[j], y = next(q, j); y[M0] = (y[M0] + x.m) / 2; // привычки фирмы из последнего отчёта
        if (t < T) { y[M1] = (y[M1] + x.m) / 2; y[R0] = (y[R0] + x.r) / 2; y[R1] = (y[R1] + x.r * .8) / 2; y[C0] = (y[C0] + x.c) / 2; }
        return clampPlan(y);
      });
    }
    if (L.school) { // второй уровень берёт свой план заново каждый период, а от соседей ждёт таких же планов с поправкой на их прошлый ход
      own = fresh(set[bot.style], t, S.firms[i]);
      Q = S.firms.map((f, j) => {
        const v = set[(i + j) % 4], y = fresh(v, t, f); if (t === 1) return y; const z = recall(v, t - 1, T, f.K), x = prev.firms[j];
        for (const [d, w] of [[M0, x.m], [C0, x.c], [R0, x.r]]) y[d] = Math.max(0, y[d] + (w - z[d]) * L.school); y[M1] = Math.max(0, y[M1] + (x.m - z[M0]) * L.school * .7); y[R1] = Math.max(0, y[R1] + (x.r - z[R0]) * L.school * .7); return clampPlan(y);
      });
    }
    // Соперники вкладывают в фабрику меньше, чем расчётливый игрок: значит они слабее, и гроссмейстер идёт на обострение.
    // Семь равных так разорили бы друг друга, поэтому за своим столом он бережёт прибыль
    const soft = -fix.reduce((a, x, j) => a + (j === i ? 0 : x[2]), 0) / (n - 1), k = L.push || (L.press || 0) * clamp((soft - .05) / .25, 0, 1);
    const K = fix.map(a => a.map(exp)), W = Q.map((q, j) => skew(q, K[j])), sweeps = (L.sweeps || 0) * twice, part = L.own * twice / 2, from = L.starts ? [own, ...(L.free ? set : [set[bot.style]]).map(v => fresh(v, t, S.firms[i]))] : [], tries = from.length * (L.starts || 0), all = sweeps * n * (L.evals || 0) + tries + 2 * part;
    for (let s = 1; s <= sweeps; s++) { for (let j = 0; j < n; j++) { W[j] = Q[j]; improve(sim, S, W, path, T, R, j, L.evals, true); Q[j] = W[j]; W[j] = skew(Q[j], K[j]); } yield s * n * L.evals / all; }
    // бюджеты, урезанные по деньгам, пишем в прогноз как есть, чтобы потом сверить их с отчётом
    let log = []; sim.run(S, Q, path, T, null, log); Q.forEach((q, j) => { q[U0] = log[0].u[j]; q[M0] = log[0].m[j]; q[C0] = log[0].c[j]; q[R0] = log[0].r[j]; });
    const V = W.map((q, j) => {
      if (j === i) return own;
      const x = q.slice(), b = L.blur; x[U0] *= 1 + b * R.n(); x[M0] = more(x[M0], exp(5 * b * R.n())); x[R0] = more(x[R0], exp(4 * b * R.n())); x[C0] = more(x[C0], exp(3 * b * R.n()));
      return clampPlan(x);
    });
    if (tries) { // пробуем прошлый план и все четыре стиля, продолжаем с лучшего: одно начало часто заводит в тупик
      let top = null;
      for (const q of from) { V[i] = q; const v = improve(sim, S, V, path, T, R, i, L.starts, L.free, k); if (!top || v > top.v) top = { v, q: V[i] }; }
      V[i] = top.q; yield 1 - 2 * part / all;
    }
    for (let s = 1; s <= 2; s++) { improve(sim, S, V, path, T, R, i, part, L.free, k); yield 1 - (2 - s) * part / all; }
    const mind = pack([...Q, V[i]]); if (L.learn) for (const a of fix) for (const v of a) mind.push(Math.round(v * 1000) + 0);
    if (L.slip) for (const d of [M0, C0, R0]) V[i][d] *= exp(L.slip * 1.5 * R.n() + (L.odd || 0) * luck.n());
    log = []; sim.run(S, V, path, T, null, log); const x = log[0], p0 = Math.round(x.p[i] * (1 + L.slip * .3 * R.n()) * (t === 1 && L.first || 1)); let bp = p0;
    if (!L.slip || L.hold) { // цена распродажи, рядом с ней или заметно выше: иногда выгоднее придержать склад
      let bv = -1e9; const list = L.slip ? [p0] : [-2, -1, 0, 1, 2, 3].map(z => p0 + z); if (L.hold) for (const z of [1.12, 1.3, 1.6, 2, 2.8, 4]) list.push(Math.round(p0 * z));
      for (const p of list) { if (p < P.pMin || p > P.pMax) continue; const v = gain(sim.run(S, V, path, T, { i, p }), i, k); if (v > bv) { bv = v; bp = p; } }
    }
    return { d: fit(S, i, { p: bp, q: x.u[i] * S.firms[i].K / 40, m: x.m[i], c: x.c[i], r: x.r[i] }, P), mind };
  }

  // Решения всех ботов на период S.t + 1. bots[i] === null: место игрока. path[t] - условия, какими их знают все.
  // minds - память ботов: null в начале партии, дальше то, что вернул прошлый вызов. Вход не меняется.
  // Каждый бот считает отдельно: его ход не зависит от того, кто ещё сидит за столом
  function* steps({ S, prev, path, T, bots, seed, minds }) {
    const t = S.t + 1, D = bots.map(() => null), out = bots.map(() => null), deep = bots.filter(b => b && !LEVELS[b.lv].rule).length; let k = 0;
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i]; if (!b) continue;
      const R = rng(seed ^ (t * 7919 + i * 65537));
      if (LEVELS[b.lv].rule) { D[i] = novice(S, i, b, prev, t, path[t], R); continue; }
      const g = search(S, i, b, prev, path, T, R, minds && minds[i], rng(seed ^ (i * 65537 + 40503))); let x;
      while (!(x = g.next()).done) yield (k + x.value) / deep;
      D[i] = x.value.d; out[i] = x.value.mind; k++;
    }
    return { D, minds: out };
  }
  function decide(ctx) { const g = steps(ctx); let x; while (!(x = g.next()).done); return x.value; }

  // Кто сидит за столом: уровни семи соперников
  const TABLES = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 1, 1, 1, 1, 2], [1, 1, 1, 2, 2, 2, 2], [2, 2, 2, 3, 3, 3, 3]];
  // Сила столов для рейтинга. Числа подобраны по прогонам, см. test/ladder.js
  const POWER = [630, 1000, 1200, 1300];
  // Без прогноза играть труднее: стол считаем сильнее на столько. Замер: простому игроку прогноз даёт около 200, сильному около 40
  const BONUS = 100;
  // Рассадка по зерну партии: уровни и стили перемешаны
  function seats(table, seed) {
    const R = rng(seed + 5), mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const lv = mix(TABLES[table]), st = mix([0, 0, 1, 1, 2, 3, 3]);
    return [null, ...lv.map((l, i) => ({ lv: l, style: st[i] }))];
  }
  return { Sim, rng, ln, exp, pow, TABLES, POWER, BONUS, BOOK, LEVELS, STYLE, seats, shift, improve, steps, decide, fit, clearing, F: { U0, M0, C0, R0, R1, RD, G1, GD, M1, U1, UL, ML, CL, LEN } };
})();
if (typeof module !== 'undefined') module.exports = { Brain };
