// ---------------------------------------------------------------------------
// Правила вокруг рынка: опрос, прогноз игрока, кредит, причина ошибки прогноза, рейтинг, доигрывание без игрока, реплики.
// Игрок всегда на месте 0. Функции чистые: вход не меняют.
// ---------------------------------------------------------------------------
const Game = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js').Model;
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const C = typeof Scenario !== 'undefined' ? Scenario : require('./scenario.js').Scenario;
  const ME = 0, E = 4, START = 800, CAP = [1000, 1250, 1500, null];
  const copy = S => ({ ...S, firms: S.firms.map(f => ({ ...f })) });
  // Места фирм по РИФ, при равенстве выше та, что раньше в списке
  const places = F => { const p = []; F.map((_, i) => i).sort((a, b) => F[b].rif - F[a].rif || a - b).forEach((i, k) => { p[i] = k + 1; }); return p; };

  // Сводка по соперникам: средняя цена, товар на продажу, маркетинг. D - их решения или отчёты
  function total(S, D) {
    let g = 0, pg = 0, m = 0, sp = 0;
    for (let j = 1; j < S.n; j++) { const x = D[j], q = x.q + S.firms[j].inv; g += q; pg += x.p * q; m += x.m; sp += x.p; }
    return { p: g ? pg / g : sp / (S.n - 1), g, m };
  }

  // Опрос рынка: настоящие решения соперников с погрешностью, за сильным столом она больше
  const BLUR = [.035, .045, .055, .065];
  // В первом периоде отчётов о соперниках ещё нет, поэтому опрос говорит о них чуть больше: s - разброс цен вокруг средней, r - НИОКР на фирму
  const FAN = [0, -1.5, -1, -.5, 0, .5, 1, 1.5];
  function survey({ S, D, table, seed }) {
    const R = B.rng(seed + S.t * 977 + 13), s = BLUR[table], a = total(S, D);
    const p = Math.round(a.p * (1 + s * R.n())), g = Math.round(a.g * (1 + s * .8 * R.n()) / 50) * 50, m = Math.round(a.m * B.exp(s * 3.5 * R.n()) / 500) * 500, as = { p: Math.max(1, p), g: Math.max(0, g), m: Math.max(0, m) };
    if (S.t) return as;
    let v = 0, lab = 0; const mean = M.sum(D.slice(1), d => d.p) / (S.n - 1); for (const d of D.slice(1)) { const x = d.p / mean - 1; v += x * x; lab += d.r; }
    return { ...as, s: Math.round(100 * Math.sqrt(v / (S.n - 1)) * B.exp(s * 2 * R.n())) / 100, r: Math.round(lab / (S.n - 1) * B.exp(s * 3.5 * R.n()) / 100) * 100 };
  }

  // Черновик игрока: пустые и лишние значения приводим к ближайшим допустимым
  const whole = (v, lo, hi) => { v = Math.round(+v); return v > lo ? Math.min(v, hi) : lo; };
  const tidy = (d, f, P) => ({ p: whole(d.p, P.pMin, P.pMax), q: whole(d.q, 0, Math.floor(M.size(f.K))), m: whole(d.m, 0, P.cap), c: whole(d.c, 0, P.cap), r: whole(d.r, 0, P.cap) });

  // Решения всех фирм, если верить предположениям as. Делим их на семерых: товар по мощности,
  // цены и маркетинг в тех же пропорциях, что в прошлом периоде. В первом цены раскладываем веером по их разбросу
  function field(S, prev, T, as, d, P) {
    const t = S.t + 1, F = S.firms, L = prev.firms; let k0 = 0, k1 = 0, a = 0, b = 0;
    for (let j = 1; j < S.n; j++) { k0 += F[j].K; k1 += L[j].m + 400; }
    const g = F.map((f, j) => j ? as.g * f.K / k0 : 0);
    for (let j = 1; j < S.n; j++) { a += L[j].p * g[j]; b += g[j]; }
    const k = a > 0 ? as.p / (a / b) : 1, fan = j => t === 1 && as.s ? Math.max(.3, 1 + as.s * FAN[j]) : 1;
    // в записях прежних выпусков r меньше единицы: доля свободных денег
    const lab = (f, q) => t === T ? 0 : t > 1 ? null : as.r == null ? 6000 : as.r >= 1 ? as.r : as.r * Math.max(0, f.net + P.dep * f.K + P.limit - (q > 0 ? M.unitCost(q, f.K, P) * q : 0));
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
    const power = B.POWER[table] + (hints ? 0 : B.BONUS), e = 1 / (1 + B.pow(10, (power - rating) / 400)), raw = Math.round(70 * ((8 - pl) / 7 - e));
    const delta = raw > 0 && CAP[table] != null ? Math.min(raw, Math.max(0, CAP[table] - rating)) : raw;
    return { delta: delta || 0, capped: delta < raw };
  }

  // Решение на следующий период, если шкалы не трогать: деньги и цена те же, загрузка новой фабрики та же
  const carry = (d, K0, K1) => ({ ...d, q: Math.floor(d.q / M.size(K0) * M.size(K1) + 1e-9) });
  // Доиграть партию без игрока. То же, что закрывать период за периодом, не трогая шкал: первый ход из draft, уже сданные
  // ходы соперников (sealed) не пересчитываем, не хватает денег - урезаем. Вход: запись партии. Генератор, в конце { D } ходы всех фирм
  function* autoSteps({ scen, T, seed, e, bots, moves, sealed, minds, draft }) {
    const sc = C.build(scen, T, seed, e), { S, R } = M.start(bots.length), n = moves.length, out = []; let prev = R, d = draft;
    moves.forEach((D, i) => { prev = M.step(S, D, sc.real[i + 1]); });
    for (let t = n + 1; t <= T; t++) {
      const P = sc.at(t), K = S.firms[ME].K; let D = t === n + 1 && sealed;
      if (!D) { const g = B.steps({ S, prev, path: sc.seen(t), T, bots, seed, minds }); let r; while (!(r = g.next()).done) yield (t - n - 1 + r.value) / (T - n); D = r.value.D; minds = r.value.minds; }
      d = tidy(d, S.firms[ME], P); if (!can(S.firms[ME], d, P).ok) d = B.fit(S, ME, d, P);
      out.push([d, ...D.slice(1)]); prev = M.step(S, out[t - n - 1], sc.real[t]); d = carry(d, K, S.firms[ME].K); yield (t - n) / (T - n);
    }
    return { D: out };
  }

  // Партия на начало периода k из записи законченной: поля, которые меняются в записи, чтобы играть дальше. Память соперников (minds)
  // после финала стёрта, поэтому они думают заново по тем же отчётам, а ход на период k берём из записи. draft - прежний ход игрока
  function* backSteps({ scen, T, seed, e, bots, table, moves, k }) {
    if (!(k >= 1 && k <= moves.length)) throw new Error('Нет периода ' + k);
    const sc = C.build(scen, T, seed, e), { S, R } = M.start(bots.length); let prev = R, minds = null;
    for (let t = 1; t <= k; t++) {
      const g = B.steps({ S, prev, path: sc.seen(t), T, bots, seed, minds }); let r; while (!(r = g.next()).done) yield (t - 1 + r.value) / k;
      minds = r.value.minds; if (t < k) prev = M.step(S, moves[t - 1], sc.real[t]); yield t / k;
    }
    const sealed = [null, ...moves[k - 1].slice(1)];
    return { moves: moves.slice(0, k - 1), sealed, minds, survey: survey({ S, D: sealed, table, seed }), draft: { ...moves[k - 1][ME] } };
  }

  // Реплики после периода t: лидер и тот, кто на место выше игрока. Лидер вы: второй и третий, вы второй: первый и третий.
  // Только факты из отчётов t и t - 1, первое подошедшее. «Склад полон» и «не хватило» те же, что в разборе: 15% и 4% товара
  function says(hist, t) {
    const F = hist[t].firms, W = hist[t - 1].firms, p = places(F), at = k => p.indexOf(k), me = p[ME], mean = M.sum(F, f => f.c) / F.length;
    const most = (i, k) => F[i][k] >= 3000 && F.every((f, j) => j === i || f[k] < F[i][k]);
    return (me === 1 ? [[2, 'below'], [3, 'below']] : me === 2 ? [[1, 'lead'], [3, 'below']] : [[1, 'lead'], [me - 1, 'above']]).map(([k, role]) => {
      const i = at(k), f = F[i], w = W[i], as = (id, x) => ({ i, role, id, ...x });
      if (w.inv > .15 * w.goods && f.p < w.p) return as('full', { p: f.p });
      if (w.lost > .04 * w.goods && f.p > w.p) return as('short', { p: f.p });
      if (f.c >= 1e4 && f.c >= 1.5 * mean && f.sizeNext > f.size) return as('plant', { c: f.c, size: f.sizeNext });
      if (most(i, 'r')) return as('rnd', { r: f.r });
      if (most(i, 'm')) return as('ads', { m: f.m });
      if (f.q > 0 && F.every((g, j) => j === i || !g.q || g.cu > f.cu)) return as('cheap', { cu: f.cu });
      return as('sold', { sold: f.sold, p: f.p, profit: f.profit });
    });
  }
  return { E, START, CAP, BONUS: B.BONUS, BLUR, places, total, survey, field, guess, can, why, rate, carry, autoSteps, backSteps, says };
})();
if (typeof module !== 'undefined') module.exports = { Game };
