// Модель против опубликованного отчёта MESE и баланс на случайных партиях
const { M, B, C, G, ok, finite } = require('./check.js');
const near = (a, b, e, name) => ok(Math.abs(a - b) <= e, `${name}: ${(+a).toFixed(2)} против ${b} в отчёте`);
// Эталон: опубликованный отчёт MESE на 6 фирм (тот же рынок, 168 000 $ мощностей делится на 6)
const n = 6, P = { ...M.BASE, demand: 62.5 * 8 / 6 };
const S = { t: 0, n, ret0: 1855, soldAll: 3150, firms: Array.from({ length: n }, () => ({ K: 28000, inv: 0, invC: 0, net: 4305, Hm: 1400, Hr: 525, ret: 1855, sold: 525 })) };
// для 6 фирм эталон маркетинга и НИОКР на фирму другой: 8400/6 и 3150/6
const k = 8 / 6, ref = { m: M.REF.m, K: M.REF.K };
M.REF.m = 1050 * k; M.REF.K = 28000;
const f = M.step(S, Array.from({ length: n }, () => ({ p: 30, q: 525, m: 1400, c: 1400, r: 525 })), { ...P, kR: 1 / k }).firms[0];
M.REF.m = ref.m; M.REF.K = ref.K;
near(f.u * 100, 75, .01, 'загрузка, %'); near(f.cu, 18.35, .01, 'себестоимость'); near(f.revenue, 15750, 1, 'выручка'); near(f.cogs, 9634, 4, 'себестоимость проданного'); near(f.dep, 1400, .1, 'амортизация');
near(f.loan, 7254, 4, 'заём'); near(f.intCost, 199, 1, 'проценты'); near(f.pbt, 2592, 4, 'прибыль до налога'); near(f.tax, 648, 1, 'налог'); near(f.profit, 1944, 3, 'чистая прибыль'); near(f.ret, 3799, 3, 'накопленная прибыль');
near(f.net, 13503 - 7254, 3, 'деньги минус займы'); near(f.orders, 525, 0, 'заказы'); near(Math.round(f.rif), 101, 0, 'РИФ');

const z = M.start(8); ok(z.R.firms.every(x => x.rif === 100 && x.profit === z.R.firms[0].profit), 'на старте все восемь фирм равны, РИФ 100');
// Активы равны обязательствам: фабрика + склад + деньги - накопленная прибыль не меняются никогда
{ const R = B.rng(1), upTo = x => Math.floor(R() * x), any = (...a) => a[upTo(a.length)], of = f => f.K + f.invC + f.net - f.ret, base = of(z.S.firms[0]); let bad = 0, odd = 0, count = 0;
  for (let g = 0; g < 1500; g++) { const T = any(6, 8, 10, 12), sc = C.build(any(...C.LIST).id, T, g, any(G.E, undefined)), S = M.start(8).S, wild = g % 2;
    for (let t = 1; t <= T; t++) { const R = M.step(S, S.firms.map(f => { const s = Math.floor(f.K / 40); return wild ? { p: any(1, 200, 1 + upTo(200)), q: any(0, s, upTo(s + 1)), m: any(0, 5e4, upTo(9e3)), c: any(0, 5e4, upTo(9e3)), r: any(0, 5e4, upTo(9e3)) } : { p: 15 + upTo(70), q: upTo(s + 1), m: upTo(9e3), c: upTo(9e3), r: upTo(9e3) }; }), sc.real[t]);
      R.firms.forEach((x, i) => { const f = S.firms[i]; count++; bad += Math.abs(of(f) - base) > 1e-6 * Math.max(1, Math.abs(f.net)); odd += !finite(x) || x.sold < 0 || x.inv < 0 || x.sold > x.goods || x.parts.some((v, j) => j && (v < -1e-9 || v > 20 + 1e-9)); }); } }
  ok(!bad, `баланс сходится: ${count} отчётов на случайных партиях`); ok(!odd, 'в них нет NaN, склад не отрицательный, части РИФ в пределах 0..20'); }

// Живой сервер «МЭКОМ Онлайн»: себестоимость при загрузке 80% из открытых отчётов, без доплаты за сырьё
{ const L = { cS: 6, c0: 12 }, seen = [[21000, 18], [41000, 15.09], [59500, 14.13], [66000, 13.91]], cu = K => M.unitCost(.8 * M.size(K), K, L);
  ok(seen.every(([K, x]) => Math.abs(cu(K) - x) < .025), 'себестоимость 12 + 6 на стартовую фабрику как на живом сервере: ' + seen.map(([K]) => '$' + cu(K).toFixed(2)).join(', '));
  ok([100, 420, 525].every(q => M.unitCost(q, 21000) === M.unitCost(q, 21000, { cS: 15, c0: 3 }) && M.unitCost(q, 21000, L) > 0), 'если условий периода не дали, себестоимость обычная: 3 + 15'); }
