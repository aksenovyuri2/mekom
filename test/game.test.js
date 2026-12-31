// Правила вокруг рынка: денежный тупик, прогноз, опрос, причина ошибки прогноза, рейтинг
const { M, B, C, G, V, ok, clone, same, finite, play } = require('./check.js');

// Денежный тупик: шаги из задания. «Дорогие деньги», весь кредит истрачен, а товар не продан
{ const first = { p: 200, q: 525, m: 0, c: 18000, r: 0 }, seen = [];
  const calm = () => [null, ...Array.from({ length: 7 }, () => ({ p: 30, q: 480, m: 3000, c: 5000, r: 2000 }))];
  const go = o => play({ scen: 'tight', seed: 11, ...o, who: ({ t, f, x, sc }) => {
    const P = sc.at(t), z = { p: 25, q: 0, m: 0, c: 0, r: 0 }, a = G.can(f, z, P); seen.push(a);
    if (a.broke) { const b = [{ q: 1 }, { m: 100 }, { c: 100 }, { r: 100 }].map(y => G.can(f, { ...z, ...y }, P).ok), c = G.can(f, { ...z, p: 200 }, P).ok; if (b.some(Boolean) || !c || !a.ok) seen.bad = true; if (!same(B.fit(x.S, 0, { p: 25, q: 300, m: 5000, c: 5000, r: 5000 }, P), z)) seen.fit = true; }
    return t === 1 ? first : z; } }), g = go({ rivals: calm });
  ok(seen[1].broke && seen[1].ok && seen[1].need > seen[1].hard, `тупик: в периоде 2 нужен кредит $${Math.round(seen[1].need)} при пределе $${seen[1].hard}, период без трат закрывается`);
  ok(!seen.bad, 'в тупике нельзя потратить ни доллара, цена любая'); ok(!seen.fit, 'Brain.fit в тупике возвращает нулевые траты');
  ok(g.hist.length === 9 && finite(g.hist) && finite(g.snaps), `партия с тупиком доходит до конца, РИФ ${Math.round(g.hist[8].firms[0].rif)}`);
  ok([1, 3].every(table => finite(go({ table }).hist)), 'то же с ботами за вторым и четвёртым столом');
  const f = g.snaps[1].firms[0], P = g.sc.real[2], x = g.hist[2].firms[0]; ok(Math.abs(x.intCost - ((P.rate + .01) / 4 * P.limit + .99 / 4 * (M.need(f, g.moves[1][0], P) - P.limit))) < 1e-6, 'недостающее банк даёт под 99%'); }
{ let bad = 0, dead = 0, n = 0; // случайные партии: по карману либо обычный ход, либо тупик с нулями, третьего нет
  const R = B.rng(3), any = a => a[Math.floor(R() * a.length)];
  for (let g = 0; g < 400; g++) { const T = any([6, 8, 10, 12]), sc = C.build(any(C.LIST).id, T, g, G.E), S = M.start(8).S;
    for (let t = 1; t <= T; t++) { const P = sc.at(t), D = S.firms.map(f => { const s = Math.floor(f.K / 40), d = { p: any([1, 200, 200, 40]), q: any([0, s, Math.floor(R() * s)]), m: any([0, 5e4, Math.floor(R() * 2e4)]), c: any([0, 5e4, Math.floor(R() * 2e4)]), r: any([0, Math.floor(R() * 2e4)]) }, z = { p: d.p, q: 0, m: 0, c: 0, r: 0 }, a = G.can(f, d, P), b = G.can(f, z, P); n++; dead += b.broke; bad += !b.ok || a.ok !== (a.broke ? !(d.q || d.m || d.c || d.r) : M.need(f, d, P) <= P.limit + P.xlimit); return a.ok ? d : z; }); M.step(S, D, sc.real[t]); if (!finite(S)) bad++; } }
  ok(!bad && dead > 50, `в ${n} случайных ходах период без трат закрывается всегда, тупиков среди них ${dead}`); }

// Прогноз
{ const g = play({ scen: 'boom', seed: 21 }), x = t => ({ S: g.snaps[t - 1], prev: g.hist[t - 1], path: g.sc.seen(t), T: 8, as: g.as[t - 1] }), junk = [undefined, null, NaN, '', 'abc', -5, 0, 1e9, Infinity, -Infinity, '45', 12.7, {}]; let nan = 0, n = 0, moved = 0;
  for (const t of [1, 4, 8]) for (const k of ['p', 'q', 'm', 'c', 'r']) for (const v of junk) { const y = { ...x(t), d: { ...g.moves[t - 1][0], [k]: v } }, was = JSON.stringify(y); const z = G.guess(y); n++; nan += !finite(z.firm) || ![z.orders, z.goods, z.inv, z.profit].every(Number.isFinite) || (t < 8) !== Number.isFinite(z.budget) || z.firm.p < 1; moved += JSON.stringify(y) !== was; }
  for (const as of [null, { p: 0, g: 0, m: 0 }, { p: 1, g: 50, m: 0 }, { p: 200, g: 20000, m: 350000 }]) { n++; nan += !finite(G.guess({ ...x(3), as, d: {} }).firm); }
  ok(!nan, `прогноз без NaN при любом черновике: ${n} случаев`); ok(!moved, 'прогноз не меняет вход'); ok(G.guess({ ...x(4), d: { ...g.moves[3][0], p: '' } }).firm.p === 1, 'пустая цена считается как $1');
  let bad = 0; for (let t = 1; t < 8; t++) { const y = { ...x(t), d: g.moves[t - 1][0] }, z = G.guess(y), P = y.path[t + 1], f = { K: z.firm.K, net: z.firm.net }, b = Math.floor(z.budget), d = m => ({ p: 40, q: 0, m, c: 0, r: 0 }); bad += b > 0 ? M.need(f, d(b), P) > P.limit || M.need(f, d(b + 2), P) <= P.limit : M.need(f, d(0), P) < P.limit; }
  ok(!bad && G.guess({ ...x(8), d: g.moves[7][0] }).budget === null, '«Бюджет потом»: ровно столько можно занять и потратить в следующем периоде, в последнем null');
  // соперники, которые и правда делят рынок так, как считает прогноз: товар по мощности, цены и маркетинг как в прошлый раз
  const S = g.snaps[3], D = g.moves[3], sum = k => D.slice(1).reduce((s, d) => s + k(d), 0), KK = S.firms.slice(1).reduce((s, f) => s + f.K, 0);
  const E = D.map((d, j) => j ? { ...d, q: 5000 * S.firms[j].K / KK - S.firms[j].inv, m: 20000 * (d.m + 400) / sum(d => d.m + 400) } : d), z = G.guess({ ...x(4), as: G.total(S, E), prev: { firms: D }, d: D[0] }), fact = M.step(clone(S), E, g.sc.at(4)).firms[0];
  ok(z.orders === fact.orders && Math.abs(z.profit - fact.profit) < 1e-6, 'при точных предположениях прогноз совпадает с Model.step'); }

// Опрос рынка
{ const g = play({ scen: 'brands', seed: 31 }), S = g.snaps[2], D = g.moves[2], a = G.total(S, D), e = [0, 1, 2, 3].map(table => { let s = 0; for (let k = 0; k < 400; k++) s += (G.survey({ S, D, table, seed: k * 31 }).p / a.p - 1) ** 2; return Math.sqrt(s / 400); }), x = { S, D: [null, ...D.slice(1)], table: 1, seed: 31 };
  const z = M.start(8), Z = B.decide({ S: z.S, prev: z.R, path: g.sc.seen(1), T: 8, bots: g.bots, seed: 31, minds: null }).D, one = [0, 1, 2, 3].map(table => G.survey({ S: z.S, D: Z, table, seed: 5 })), two = G.survey({ S: z.S, D: Z.map(d => d && { ...d, r: 0, p: 50 }), table: 1, seed: 5 });
  const L = Z.slice(1), pm = L.reduce((a, d) => a + d.p, 0) / 7, sd = Math.sqrt(L.reduce((a, d) => a + (d.p / pm - 1) ** 2, 0) / 7), lab = L.reduce((a, d) => a + d.r, 0) / 7;
  ok(one.every(x => Math.abs(x.s / sd - 1) < .4 && Math.abs(x.r / lab - 1) < .7) && two.s === 0 && two.r === 0 && !('s' in g.as[2]) && !('r' in g.as[2]), 'в первом периоде опрос знает ещё разброс цен и НИОКР на фирму, дальше их нет');
  const P1 = g.sc.at(1), base = { p: 45, g: 3150, m: 21000, s: .2 }, d0 = { p: 42, q: 440, m: 2000, c: 5000, r: 3000 }, ask = as => G.guess({ S: z.S, prev: z.R, path: g.sc.seen(1), T: 8, as, d: d0 }), f1 = z.S.firms[1], share = .11 * (f1.net + P1.dep * f1.K + P1.limit - M.unitCost(450, f1.K, P1) * 450);
  ok(ask({ ...base, r: .11 }).orders === ask({ ...base, r: share }).orders && ask({ ...base, s: .9, r: 5000 }).orders > 0, 'запись прежнего выпуска, где НИОКР стоит долей свободных денег, понимается так же');
  ok(e.every((v, i) => Math.abs(v - G.BLUR[i]) < .2 * G.BLUR[i] + .005), 'опрос ошибается в цене на ' + e.map(v => (100 * v).toFixed(1) + '%').join(', ') + ' за столами 1-4'); ok(same(G.survey(x), G.survey(clone(x))) && same(G.survey(x), g.as[2]), 'опрос повторяется при том же зерне, ход игрока ему не нужен'); }

// Причина ошибки прогноза: проверяем по 40 партиям, что названное число и правда двигает прогноз к факту
{ let n = 0, wrong = 0, okay = 0, none = 0, twins = 0; const c = {};
  for (let k = 0; k < 40; k++) { const g = play({ scen: C.LIST[k % 6].id, seed: 700 + k * 13, table: k % 2 });
    for (let t = 1; t <= 8; t++) { const x = { S: g.snaps[t - 1], prev: g.hist[t - 1], path: g.sc.seen(t), T: 8, as: g.as[t - 1], d: g.moves[t - 1][0] }, real = g.sc.real[t], w = G.why({ ...x, D: g.moves[t - 1], real }), f = G.guess(x), y = g.hist[t].firms[0], key = { price: 'p', goods: 'g', ads: 'm' }[w.id]; n++;
      const near = (a, b) => a === b || Math.abs(a - b) < .05 * Math.abs(b); if (w.ok !== (near(y.orders, f.orders) && near(y.profit, f.profit))) wrong++; if (w.ok) { okay++; continue; } if (!w.id) { none++; continue; } c[w.id] = (c[w.id] || 0) + 1;
      const z = key ? G.guess({ ...x, as: { ...x.as, [key]: w.now } }) : G.guess({ ...x, path: x.path.map((P, i) => i === t ? { ...P, idx: real.idx, demand: real.demand } : P) }); if ((z.orders - f.orders) / (y.orders - f.orders) < .2) wrong++; twins += w.id === 'price' && Math.round(w.was) === Math.round(w.now); } }
  ok(!wrong && !twins, `причина объясняет не меньше пятой части расхождения: ${n} периодов, сошлось ${okay}, ${Object.entries(c).map(([k, v]) => k + ' ' + v).join(', ')}, без причины ${none}`); }

// Рейтинг
{ const r = (rating, table, pl, hints = true) => G.rate({ rating, table, hints, pl }); let bad = 0;
  for (let table = 0; table < 4; table++) for (let rating = 200; rating <= 2400; rating += 25) for (const hints of [true, false]) { let last = Infinity; for (let pl = 1; pl <= 8; pl++) { const x = r(rating, table, pl, hints), cap = G.CAP[table]; bad += !Number.isInteger(x.delta) || Object.is(x.delta, -0) || x.delta > last || cap != null && x.delta > 0 && rating + x.delta > cap || (pl === 8 && x.delta > 0); last = x.delta; } }
  ok(!bad, 'рейтинг: целые числа, место хуже не выгоднее, выше потолка стола не поднимает, 8-е место не прибавляет');
  ok(same(r(990, 0, 1), { delta: 10, capped: true }) && same(r(1300, 1, 1), { delta: 0, capped: true }) && r(1300, 1, 8).delta < 0 && !r(1300, 3, 1).capped, 'у потолка победа не прибавляет, поражение отнимает, за гроссмейстерами потолка нет');
  ok(r(1000, 1, 1, false).delta >= r(1000, 1, 1).delta && r(1000, 1, 8, false).delta >= r(1000, 1, 8).delta, 'без прогноза за то же место дают не меньше'); ok(G.START === 800 && G.E >= 2, `старт 800; брошенная партия при рейтинге 1 025 за вторым столом: ${r(1025, 1, 8).delta}`); }

// Замороженный вход: функции ничего в нём не меняют и не зависят от того, пришёл он прямо из партии или из JSON
{ const freeze = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; }, g = play({ scen: 'fog', seed: 51, table: 2 }), t = 5, x = { S: g.snaps[t - 1], prev: g.hist[t - 1], path: g.sc.seen(t), T: 8 }, D = g.moves[t - 1], d = D[0], P = g.sc.at(t), as = g.as[t - 1];
  const calls = { 'Game.survey': [G.survey, [{ S: x.S, D, table: 2, seed: 51 }]], 'Game.guess': [G.guess, [{ ...x, as, d }]], 'Game.can': [G.can, [x.S.firms[0], d, P]], 'Game.why': [G.why, [{ ...x, as, d, D, real: g.sc.real[t] }]], 'Game.rate': [G.rate, [{ rating: 900, table: 1, hints: true, pl: 2 }]], 'Brain.decide': [B.decide, [{ ...x, bots: g.bots, seed: 51, minds: null }]], 'Review.run': [V.run, [{ scen: 'fog', T: 8, seed: 51, e: G.E, moves: g.moves }]] };
  const bad = Object.entries(calls).filter(([, [f, args]]) => { const was = JSON.stringify(args), a = f(...args), kept = JSON.stringify(args) === was; return !kept || !same(a, f(...freeze(clone(args)))) || !same(clone(a), a); }).map(x => x[0]); ok(!bad.length, bad.length ? 'меняют вход или ответ: ' + bad.join(', ') : 'вход не меняется, ответ переживает JSON: ' + Object.keys(calls).join(', ')); }

// Рост продаж: два периода подряд без продаж
{ const run = e => { const sc = C.build('brands', 8, 5, e), S = M.start(8).S; let R; for (let t = 1; t <= 2; t++) R = M.step(S, S.firms.map((f, i) => ({ p: 30, q: i ? 400 : 0, m: 1000, c: 1000, r: 400 })), sc.real[t]); return R.firms[0].parts[5]; };
  ok(run(G.E) === 0 && run(2) === 0 && run() > 9, `рост без продаж: ${run(G.E)} очков, в партиях первой версии по-прежнему ${run().toFixed(1)}`); }
