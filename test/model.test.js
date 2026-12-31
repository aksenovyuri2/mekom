const { Model: M } = require('../src/model.js');
const near = (a, b, e, name) => { const ok = Math.abs(a - b) <= e; console.log((ok ? 'ok  ' : 'FAIL') + ' ' + name + ': ' + (+a).toFixed(2) + ' vs ' + b); if (!ok) process.exitCode = 1; };
// Эталон: опубликованный отчёт MESE на 6 фирм (тот же рынок, 168 000 $ мощностей делится на 6)
const n = 6, P = { ...M.BASE, demand: 62.5 * 8 / 6 };
const S = { t: 0, n, ret0: 1855, soldAll: 3150, firms: Array.from({ length: n }, () => ({ K: 28000, inv: 0, invC: 0, net: 4305, Hm: 1400, Hr: 525, ret: 1855, sold: 525 })) };
// для 6 фирм эталон маркетинга и НИОКР на фирму другой: 8400/6 и 3150/6
const k = 8 / 6, ref = { m: M.REF.m, K: M.REF.K };
M.REF.m = 1050 * k; M.REF.K = 28000;
const R = M.step(S, Array.from({ length: n }, () => ({ p: 30, q: 525, m: 1400, c: 1400, r: 525 })), { ...P, kR: 1 / k });
const f = R.firms[0];
near(f.u * 100, 75, 0.01, 'загрузка');
near(f.cu, 18.35, 0.01, 'себестоимость');
near(f.revenue, 15750, 1, 'выручка');
near(f.cogs, 9634, 4, 'СППТ');
near(f.dep, 1400, 0.1, 'амортизация');
near(f.loan, 7254, 4, 'займ');
near(f.intCost, 199, 1, 'проценты');
near(f.pbt, 2592, 4, 'прибыль до налога');
near(f.tax, 648, 1, 'налог');
near(f.profit, 1944, 3, 'чистая прибыль');
near(f.ret, 3799, 3, 'накопленная прибыль');
near(f.net, 13503 - 7254, 3, 'деньги минус займы');
near(f.orders, 525, 0, 'заказы');
near(Math.round(f.rif), 101, 0, 'РИФ');
M.REF.m = ref.m; M.REF.K = ref.K;
const z = M.start(8);
console.log('старт на 8 фирм:', JSON.stringify(z.R.firms[0], (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
// балансовое тождество: активы = капитал + накопленная прибыль + начальный капитал
const s0 = M.start(8).S; const eq0 = s0.firms[0].K + s0.firms[0].invC + s0.firms[0].net - s0.firms[0].ret;
let bad = 0;
for (let g = 0; g < 200; g++) {
  const st = M.start(8).S;
  for (let t = 1; t <= 8; t++) {
    const D = st.firms.map(f => ({ p: 15 + Math.floor(Math.random() * 70), q: Math.floor(Math.random() * f.K / 40), m: Math.floor(Math.random() * 9000), c: Math.floor(Math.random() * 9000), r: Math.floor(Math.random() * 9000) }));
    M.step(st, D, { ...M.BASE, limit: 1e9 });
    st.firms.forEach(f => { if (Math.abs(f.K + f.invC + f.net - f.ret - eq0) > 1e-6) bad++; });
  }
}
near(bad, 0, 0, 'баланс сходится на 200 случайных партиях, нарушений');
