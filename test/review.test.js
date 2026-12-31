// Разбор партии: проигрыватель против Model.step, свойства потолка, польза совета, согласие двух поисков, время.
// node test/review.test.js [партий]
const { M, B, C, G, V, ok, clone, same, finite, rule, SIMPLE, play } = require('./check.js'), W = V.W, N = +process.argv[2] || 24;

// 1. Проигрыватель считает ровно то же, что Model.step: ходы из партии и случайные планы, экстренный кредит, тупик, нулевой выпуск, цена 1 и 200
{ const R = B.rng(7), any = (...a) => a[Math.floor(R() * a.length)], upTo = x => Math.floor(R() * x); let fact = 0, wild = 0, over = 0, dead = 0, plans = 0, sly = 0;
  for (let g = 0; g < 300; g++) {
    const T = any(6, 8, 10, 12), sc = C.build(any(...C.LIST).id, T, g, any(G.E, undefined)), S = M.start(8).S, snaps = [], moves = []; let rep;
    for (let t = 1; t <= T; t++) { const P = sc.real[t], D = S.firms.map((f, i) => { const s = Math.floor(f.K / 40), d = { p: g % 2 && R() < .3 ? any(1, 200) : 20 + upTo(60), q: R() < .1 ? 0 : upTo(s + 1), m: upTo(9e3), c: upTo(15e3), r: upTo(9e3) }, x = M.need(f, d, P) > P.limit + (i ? 0 : P.xlimit) ? B.fit(S, i, d, P) : d; if (!i) { const y = M.need(f, x, P); dead += y > P.limit + P.xlimit; over += y > P.limit && y <= P.limit + P.xlimit; } return x; }); snaps.push(clone(S)); moves.push(D); rep = M.step(S, D, P); }
    const E = V.replayer({ snaps, moves, real: sc.real, T });
    for (let k = 1; k <= T; k++) { for (let t = k; t <= T; t++) E.mine(t); E.load(k); fact = Math.max(fact, Math.abs(E.run(k) - rep.firms[0].rif)); }
    for (let v = 0; v < 12; v++) { const k = 1 + upTo(T), lock = v % 3 === 0; plans++; for (let t = k; t <= T; t++) E.X.set([R(), R() < .2 ? 5e4 * R() : 9e3 * R(), 3e4 * R() * R(), 3e4 * R() * R(), .8 + .5 * R(), 0, 0], t * W); if (lock) E.mine(k); E.load(k);
      const rif = E.run(k, lock), Z = clone(snaps[k - 1]); let x; for (let t = k; t <= T; t++) { const D = moves[t - 1].slice(), P = sc.real[t]; D[0] = E.made(t); if (!Object.values(D[0]).every(Number.isInteger) || M.need(Z.firms[0], D[0], P) > P.limit + 1 && (D[0].q || D[0].m || D[0].c || D[0].r) && !(lock && t === k)) sly++; x = M.step(Z, D, P); } wild = Math.max(wild, Math.abs(rif - x.firms[0].rif));
      if (v < 6 && k < T) { E.keep(k); const a = k + 1 + upTo(T - k); E.X[a * W + 1] = 2e4 * R(); const y = E.run(a); E.load(k); wild = Math.max(wild, Math.abs(E.run(k, lock) - y)); } } // правка в середине: пересчёт только хвоста даёт то же, что полный
  }
  ok(fact < 1e-9 && wild < 1e-9, `проигрыватель = Model.step: ${plans} планов, наибольшая разница ${Math.max(fact, wild).toExponential(1)} (экстренный кредит ${over} раз, тупик ${dead})`); ok(!sly, 'планы целые и не выходят за обычный кредит'); }

// 2. Партии программ-игроков: четыре манеры, столы 1-3, все рынки
const PL = [SIMPLE, { sw: .84, m0: 2000, m1: 5500, c0: 15500, r0: 1000 }, { sw: .5, m0: 1000, m1: 3000, c0: 3000, r0: 1500 }, { sw: .71, m0: 1500, m1: 18000, c0: 19500, r0: 4500 }], price = (r, k) => r.V[k - 1] - r.V[k];
// Заголовок по правилам задания: чтобы одно и то же не повторялось из партии в партию
function head(r, g) {
  const T = g.T, f = g.hist[T].firms.map(x => x.rif), k = r.worst; if (r.V[0] - r.V[T] < .05 * r.V[0]) return 'почти без потерь';
  if (f.every(x => x <= f[0])) return k < 3 ? `победа, старт и ${r.next}` : `победа, ${k}`; if (k < 3) return price(r, r.next) < r.start / 5 ? 'старт' : `старт и ${r.next}`;
  return Array.from({ length: T }, (_, i) => i + 1).some(j => j !== k && price(r, j) >= .8 * price(r, k)) ? 'понемногу' : `период ${k}`;
}
{ let up = 0, sum = 0, cost = 0, agree = 0, why = 0, legal = 0, gain = 0, again = 0, cpu = 0, more = 0, count = 0, worse = 0; const heads = {}, cause = r => { const [a, b] = r.gain[r.worst - 1]; return a > 1.5 * b ? 0 : b > 1.5 * a ? 1 : 2; }, time = f => { const a = process.cpuUsage(), x = f(), b = process.cpuUsage(a); return [x, (b.user + b.system) / 1e6]; };
  for (let i = 0; i < N; i++) {
    const o = { scen: C.LIST[i % 6].id, seed: 500 + i * 37, table: i % 3 }, v = PL[i % 4], g = play({ ...o, who: rule(v) }), T = g.T, x = { scen: g.scen, T, seed: g.seed, e: G.E, moves: g.moves }, was = JSON.stringify(x), [r, sec] = time(() => V.run(x)), z = V.run(x, [901, 4447]), fact = g.hist[T].firms[0].rif, k = r.worst; cpu += sec;
    up += r.V.some((y, j) => j && y > r.V[j - 1]) || r.V[T] !== fact || r.V.length !== T + 1; cost += Math.abs(r.V.slice(0, T).reduce((s, _, j) => s + price(r, j + 1), 0) - (r.V[0] - fact)) > 1e-6 || r.start !== r.V[0] - r.V[2] || r.next < 3 || r.gain.some((_, j) => price(r, j + 1) > price(r, k) || j > 1 && price(r, j + 1) > price(r, r.next));
    legal += r.best.some((d, j) => { const P = g.sc.real[j + 1], f = g.snaps[j].firms[0], n = M.need(f, d, P), me = g.moves[j][0]; return !Object.values(d).every(Number.isInteger) || d.p < 1 || d.p > 200 || d.q < 0 || d.q > Math.floor(f.K / 40) || d.m < 0 || d.c < 0 || d.r < 0 || n > P.limit + 1 && !same(d, me) && (d.q || d.m || d.c || d.r); });
    gain += r.gain.length !== T || r.gain.some((p, j) => p.length !== 2 || p.some(y => y < 0 || y > price(r, j + 1) + 1e-6)); if (i < 4) again += !same(V.run(clone(x)), r) || JSON.stringify(x) !== was || !finite(r) || !same(clone(r), r);
    agree += k === z.worst || Math.abs(price(r, k) - price(z, z.worst)) < 15; why += cause(r) === cause(z); const h = head(r, g); heads[h] = (heads[h] || 0) + 1;
    if (i < 8) { const y = V.run(x, [1, 2, 3, 4, 5, 6]); y.V.slice(0, T).forEach((a, j) => { more += a - r.V[j]; count++; }); worse += Math.abs(price(y, y.worst) - price(r, k)) >= 15 && y.worst !== k; }
    // совет: в самом дорогом периоде сделать лучший ход, остальное играть по-старому, соперники думают заново
    sum += play({ ...o, who: q => q.t === k ? r.best[k - 1] : rule(v)(q) }).hist[T].firms[0].rif > fact;
  }
  ok(!up, 'ступени не растут, последняя равна итогу игрока'); ok(!cost, 'сумма ступеней равна потолку минус итог, worst, start и next на своих местах'); ok(!legal, 'лучший ход целый, по карману и по мощности'); ok(!gain, 'вклад каждой причины от 0 до цены периода'); ok(!again, 'разбор повторяется, вход не меняет, переживает JSON');
  ok(agree >= .9 * N, `два поиска с разным зерном согласны: ${agree} из ${N}`); ok(why >= .85 * N - 2 * Math.sqrt(N * .1275), `причина совпала: ${why} из ${N}`); // норма 85%, но на 24 партиях доля сама гуляет на 7 пунктов. На 144 партиях вышло 88%
  ok(more / count < 5 && !worse, `поиск втрое длиннее прибавляет в среднем ${(more / count).toFixed(1)} РИФ и называет тот же период`);
  ok(sum >= .9 * N, `совет помог при заново думающих соперниках: ${sum} из ${N}`); const most = Math.max(...Object.values(heads)); ok(most <= Math.ceil(N / 3), `одинаковых заголовков не больше трети: ${most} из ${N}, разных ${Object.keys(heads).length}`); ok(cpu / N < 1.5, `8 периодов: ${(cpu / N).toFixed(2)} с процессора`);
  for (const T of [6, 10, 12]) { const g = play({ scen: 'fog', seed: 60 + T, T, table: 1 }), [r, sec] = time(() => V.run({ scen: 'fog', T, seed: g.seed, e: G.E, moves: g.moves })); ok(r.V.length === T + 1 && finite(r) && r.V.every((y, j) => !j || y <= r.V[j - 1]) && sec < 5, `${T} периодов: ${sec.toFixed(2)} с процессора`); } }

// 3. Потолок достижим: ходим по советам разбора из периода в период и каждый раз разбираем заново
{ const got = []; for (let i = 0; i < 8; i++) { const g = play({ scen: C.LIST[i % 6].id, seed: 900 + i, table: 1, who: rule(PL[i % 4]) }), moves = clone(g.moves), x = { scen: g.scen, T: 8, seed: g.seed, e: G.E, moves }; let r = V.run(x); const promise = r.V[0];
  for (let k = 1; k <= 8; k++) { moves[k - 1][0] = r.best[k - 1]; r = V.run(x); } got.push(r.V[8] / promise); }
  ok(Math.min(...got) > .93, `если играть по советам все 8 периодов, выходит не меньше ${(100 * Math.min(...got)).toFixed(0)}% обещанного потолка (${got.length} партий)`); }

// 4. Тупик: партия, где игрок в первом же периоде истратил весь кредит
{ const g = play({ scen: 'tight', seed: 11, who: ({ t }) => t === 1 ? { p: 200, q: 525, m: 0, c: 18000, r: 0 } : { p: 25, q: 0, m: 0, c: 0, r: 0 }, rivals: () => [null, ...Array.from({ length: 7 }, () => ({ p: 30, q: 480, m: 3000, c: 5000, r: 2000 }))] }), r = V.run({ scen: 'tight', T: 8, seed: 11, e: G.E, moves: g.moves }), b = r.best[1];
  ok(finite(r) && r.V.every((y, j) => !j || y <= r.V[j - 1]) && !b.q && !b.m && !b.c && !b.r && b.p > 1, `после тупика разбор цел: в периоде 2 лучшее распродать склад по $${b.p}, потолок ${r.V.map(Math.round).join(' ')}`); }
