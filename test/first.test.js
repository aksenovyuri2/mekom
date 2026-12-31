// Прогноз первого периода. Отчётов о соперниках ещё нет, поэтому опрос говорит о разбросе цен и о среднем НИОКР.
// Насколько после этого прогноз ошибается в заказах: node test/first.test.js [партий на стол] [первое зерно] [рынок]
const { M, B, C, G, ok, clone } = require('./check.js'), N = +process.argv[2] || 48, FROM = +process.argv[3] || 60000, ONLY = process.argv[4], mean = a => a.reduce((x, y) => x + y, 0) / a.length, pc = x => (100 * x).toFixed(1) + '%';
// Игроки: первые четыре ставят цену сами, последние двое поднимают её, пока заказы в прогнозе не сравняются с товаром, как советует обучение
const WAYS = [{ p: 40, q: 450, m: 1000, c: 5000, r: 2000 }, { p: 55, q: 480, m: 3000, c: 9000, r: 5000 }, { p: 70, q: 420, m: 8000, c: 2000, r: 12000 }, { q: 470, m: 0, c: 8000, r: 0 }, { up: true, q: 394, m: 1050, c: 8000, r: 394 }, { up: true, q: 472, m: 3000, c: 11000, r: 7000 }];
// Вся ошибка сразу: и смещение, и разброс
const total = a => Math.sqrt(mean(a.map(x => x * x)));
function miss(games, more) { // заказы на деле против прогноза, минус 1. more(игра): что известно о соперниках кроме средних
  return games.flatMap(x => WAYS.map(({ up, ...w }) => {
    const { S, prev, path, T, D, a } = x, as = { ...a, ...more(x) }, d = { p: Math.round(a.p), ...w }, orders = () => G.guess({ S, prev, path, T, as, d }).orders;
    if (up) for (d.p = 30; d.p < 200 && orders() > d.q;) d.p++;
    return M.step(clone(S), [d, ...D.slice(1)], path[1]).firms[0].orders / orders() - 1;
  }));
}
// Разброс цен и НИОКР на фирму без погрешности опроса, посчитаны заново
const exact = ({ D }) => { const L = D.slice(1), p = mean(L.map(d => d.p)); return { s: Math.sqrt(mean(L.map(d => (d.p / p - 1) ** 2))), r: mean(L.map(d => d.r)) }; };
for (let table = 0; table < 4; table++) {
  const games = Array.from({ length: N }, (_, g) => { const T = [6, 8, 8, 10, 12][g % 5], seed = FROM + g * 37 + table, { S, R } = M.start(8), scen = ONLY || C.LIST[g % 6].id, path = C.build(scen, T, seed, G.E).seen(1), D = B.decide({ S, prev: R, path, T, bots: B.seats(table, seed), seed, minds: null }).D; return { scen, S, prev: R, path, T, D, seed, a: G.total(S, D) }; });
  const now = miss(games, exact), old = miss(games, () => ({})), real = miss(games, ({ S, D, seed }) => G.survey({ S, D, table, seed })), b = mean(now), k = WAYS.length;
  // Погрешность среднего считаем по партиям: ошибки шести игроков в одной партии связаны
  const each = games.map((_, i) => mean(now.slice(i * k, i * k + k))), err = Math.sqrt(mean(each.map(x => (x - b) ** 2)) / (N - 1)), by = {}; games.forEach((g, i) => (by[g.scen] = by[g.scen] || []).push(each[i]));
  ok(Math.abs(b) <= Math.max(.05, 2 * err) && total(now) <= total(old) * 1.05, `стол ${table + 1}: заказы против прогноза ${pc(b)} ± ${pc(err)}, вся ошибка ${pc(total(now))}, с погрешностью опроса ${pc(total(real))}; одни средние ${pc(mean(old))} и ${pc(total(old))} | ${Object.entries(by).map(([k, v]) => k + ' ' + pc(mean(v))).join(', ')}`);
}
