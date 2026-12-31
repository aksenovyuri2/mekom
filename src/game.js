// ---------------------------------------------------------------------------
// Правила вокруг рынка: опрос, прогноз игрока, кредит, причина ошибки прогноза, рейтинг.
// Игрок всегда на месте 0. Функции чистые: вход не меняют.
// ---------------------------------------------------------------------------
const Game = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js').Model;
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const ME = 0, E = 2, START = 800, CAP = [1000, 1250, 1500, null];
  const BONUS = B.BONUS ?? 60; // на столько сильнее считаем стол, если играть без прогноза. Число даёт калибровка ботов
  const copy = S => ({ ...S, firms: S.firms.map(f => ({ ...f })) });

  // Сводка по соперникам: средняя цена, товар на продажу, маркетинг. D - их решения или отчёты
  function total(S, D) {
    let g = 0, pg = 0, m = 0, sp = 0;
    for (let j = 1; j < S.n; j++) { const x = D[j], q = x.q + S.firms[j].inv; g += q; pg += x.p * q; m += x.m; sp += x.p; }
    return { p: g ? pg / g : sp / (S.n - 1), g, m };
  }

  // Опрос рынка: настоящие решения соперников с погрешностью, за сильным столом она больше
  const BLUR = [.035, .045, .055, .065];
  // В первом периоде отчётов о соперниках ещё нет, поэтому к опросу добавляем обычаи стола, известные всем:
  // s - разброс цен, r - какая доля свободных денег уходит в НИОКР. Замер и новые числа: node test/first.test.js
  const FIRST = [{ s: .18, r: .11 }, { s: .25, r: .2 }, { s: .17, r: .3 }, { s: .22, r: .3 }], FAN = [0, -1.5, -1, -.5, 0, .5, 1, 1.5];
  function survey({ S, D, table, seed }) {
    const R = B.rng(seed + S.t * 977 + 13), s = BLUR[table], a = total(S, D);
    const p = Math.round(a.p * (1 + s * R.n())), g = Math.round(a.g * (1 + s * .8 * R.n()) / 50) * 50, m = Math.round(a.m * B.exp(s * 3.5 * R.n()) / 500) * 500;
    return { p: Math.max(1, p), g: Math.max(0, g), m: Math.max(0, m), ...(S.t === 0 ? FIRST[table] : {}) };
  }

  // Черновик игрока: пустые и лишние значения приводим к ближайшим допустимым
  const whole = (v, lo, hi) => { v = Math.round(+v); return v > lo ? Math.min(v, hi) : lo; };
  const tidy = (d, f, P) => ({ p: whole(d.p, P.pMin, P.pMax), q: whole(d.q, 0, Math.floor(M.size(f.K))), m: whole(d.m, 0, P.cap), c: whole(d.c, 0, P.cap), r: whole(d.r, 0, P.cap) });

  // Решения всех фирм, если верить предположениям as. Делим их на семерых: товар по мощности,
  // цены и маркетинг в тех же пропорциях, что в прошлом периоде, а в первом по обычаям стола
  function field(S, prev, T, as, d, P) {
    const t = S.t + 1, F = S.firms, L = prev.firms; let k0 = 0, k1 = 0, a = 0, b = 0;
    for (let j = 1; j < S.n; j++) { k0 += F[j].K; k1 += L[j].m + 400; }
    const g = F.map((f, j) => j ? as.g * f.K / k0 : 0);
    for (let j = 1; j < S.n; j++) { a += L[j].p * g[j]; b += g[j]; }
    const k = a > 0 ? as.p / (a / b) : 1, fan = j => t === 1 && as.s ? 1 + as.s * FAN[j] : 1;
    const lab = (f, q) => t === T ? 0 : t > 1 ? null : as.r == null ? 6000 : as.r * Math.max(0, f.net + P.dep * f.K + P.limit - (q > 0 ? M.unitCost(q, f.K) * q : 0));
    return F.map((f, j) => { if (!j) return d; const q = Math.max(0, g[j] - f.inv); return { p: Math.max(1, L[j].p * k * fan(j)), q, m: as.m * (L[j].m + 400) / k1, c: L[j].c, r: lab(f, q) ?? L[j].r }; });
  }

  // Прогноз периода для игрока. budget: сколько можно потратить в следующем периоде вместе с обычным кредитом
  function guess({ S, prev, path, T, as, d }) {
    const t = S.t + 1, P = path[t], next = path[t + 1];
    const x = M.step(copy(S), field(S, prev, T, as || total(S, prev.firms), tidy(d, S.firms[ME], P), P), P).firms[ME];
    return { orders: x.orders, goods: x.goods, inv: x.inv, profit: x.profit, budget: t < T ? Math.max(0, x.net + next.dep * x.K + next.limit) : null, firm: x };
  }

  // Можно ли закрыть период. Если долг выше предела банка даже без трат (broke), закрыть можно только без трат:
  // недостающее модель переносит под 99%
  const ZERO = { q: 0, m: 0, c: 0, r: 0 };
  function can(f, d, P) {
    const need = M.need(f, d, P), hard = P.limit + P.xlimit, broke = M.need(f, ZERO, P) > hard;
    return { ok: broke ? !(d.q || d.m || d.c || d.r) : need <= hard, need, hard, broke };
  }

  // Почему прогноз не сошёлся. Подставляем в него то, что вышло на деле, по одному числу и смотрим, что сильнее
  // всего двигает заказы в сторону факта. id: null, если ни одно не объясняет и пятой части расхождения:
  // средние опрос угадал, но соперники разделили их между собой иначе.
  // was и now: числа для текста, у demand это спрос в долях от исходного
  function why({ S, prev, path, T, as, d, D, real }) {
    as = as || total(S, prev.firms);
    const P = path[S.t + 1], a = total(S, D), firm = (x, Q) => M.step(copy(S), field(S, prev, T, x, d, Q), Q).firms[ME];
    const fc = firm(as, P), fact = M.step(copy(S), [d, ...D.slice(1)], real).firms[ME], gap = fact.orders - fc.orders, near = (x, y) => x === y || Math.abs(x - y) < .05 * Math.abs(y);
    // причину, у которой «ждали» и «вышло» на экране совпадут, не называем
    const list = [
      { id: 'price', was: as.p, now: a.p, on: Math.round(as.p) !== Math.round(a.p), x: firm({ ...as, p: a.p }, P) },
      { id: 'goods', was: as.g, now: a.g, on: Math.abs(a.g - as.g) >= .01 * as.g, x: firm({ ...as, g: a.g }, P) },
      { id: 'ads', was: as.m, now: a.m, on: Math.abs(a.m - as.m) >= 500, x: firm({ ...as, m: a.m }, P) },
      { id: 'demand', was: P.idx, now: real.idx, on: Math.abs(real.idx - P.idx) >= .005 * P.idx, x: firm(as, { ...P, idx: real.idx, demand: real.demand }) }
    ].map(z => ({ ...z, part: z.on && gap ? (z.x.orders - fc.orders) / gap : 0 })).sort((x, y) => y.part - x.part)[0];
    const ok = near(fact.orders, fc.orders) && near(fact.profit, fc.profit);
    return list.part >= .2 ? { ok, id: list.id, was: list.was, now: list.now } : { ok, id: null, was: null, now: null };
  }

  // Рейтинг после партии: доля обойдённых соперников против ожидаемой. Победа не поднимает его выше потолка стола
  function rate({ rating, table, hints, pl }) {
    const power = B.POWER[table] + (hints ? 0 : BONUS), e = 1 / (1 + B.pow(10, (power - rating) / 400)), raw = Math.round(70 * ((8 - pl) / 7 - e));
    const delta = raw > 0 && CAP[table] != null ? Math.min(raw, Math.max(0, CAP[table] - rating)) : raw;
    return { delta: delta || 0, capped: delta < raw };
  }
  return { E, START, CAP, BONUS, BLUR, FIRST, total, survey, field, guess, can, why, rate };
})();
if (typeof module !== 'undefined') module.exports = { Game };
