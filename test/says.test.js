// Реплики соперников после периода: только факты из отчётов
const { M, B, C, G, ok, clone, same, finite, rule, SIMPLE, play } = require('./check.js'), R = B.rng(5), upTo = n => Math.floor(R() * n), KEYS = { full: 'p', short: 'p', plant: 'c,size', rnd: 'r', ads: 'm', cheap: 'cu', sold: 'sold,p,profit' };
let lines = 0, roles = 0, facts = 0, keys = 0, order = 0, pure = 0, n = 0; const count = {}, bots = {};
// Правда ли то, что сказано: проверяем по отчёту заново
function fair({ i, id, ...x }, hist, t) {
  const F = hist[t].firms, f = F[i], w = hist[t - 1].firms[i], top = k => F.every((g, j) => j === i || g[k] < f[k]);
  return { full: () => w.inv > 0 && w.inv / w.goods > .15 && x.p === f.p && f.p < w.p, short: () => w.lost > 0 && w.orders > w.goods && x.p === f.p && f.p > w.p, plant: () => x.c === f.c && f.c >= 1e4 && f.c * 8 >= 1.5 * F.reduce((a, g) => a + g.c, 0) - 1e-6 && x.size === f.sizeNext && f.sizeNext > f.size,
    rnd: () => x.r === f.r && f.r >= 3000 && top('r'), ads: () => x.m === f.m && f.m >= 3000 && top('m'), cheap: () => x.cu === f.cu && F.every((g, j) => j === i || !g.q || g.cu > f.cu), sold: () => x.sold === f.sold && x.p === f.p && x.profit === f.profit }[id]();
}
function look(hist, into) {
  for (let t = 1; t < hist.length; t++) { const was = into === bots ? '' : JSON.stringify([hist[t - 1], hist[t]]), L = G.says(hist, t), F = hist[t].firms, pl = i => F.filter((f, j) => f.rif > F[i].rif || f.rif === F[i].rif && j < i).length + 1, me = pl(0); n++;
    lines += L.length !== 2 || L.some(x => !x.i) || L[0].i === L[1].i || !finite(L); const want = me === 1 ? [[2, 'below'], [3, 'below']] : me === 2 ? [[1, 'lead'], [3, 'below']] : [[1, 'lead'], [me - 1, 'above']]; roles += !same(L.map(x => [pl(x.i), x.role]), want);
    for (const x of L) { into[x.id] = (into[x.id] || 0) + 1; facts += !fair(x, hist, t); keys += Object.keys(x).join() !== 'i,role,id,' + KEYS[x.id]; order += ['full', 'short', 'plant', 'rnd', 'ads', 'cheap'].slice(0, ['full', 'short', 'plant', 'rnd', 'ads', 'cheap', 'sold'].indexOf(x.id)).some(id => { const f = F[x.i]; return fair({ i: x.i, id, p: f.p, c: f.c, size: f.sizeNext, r: f.r, m: f.m, cu: f.cu }, hist, t) && (id !== 'cheap' || f.q > 0) && (id !== 'short' || hist[t - 1].firms[x.i].lost > .04 * hist[t - 1].firms[x.i].goods); }); }
    if (was) pure += JSON.stringify([hist[t - 1], hist[t]]) !== was; }
}
for (let g = 0; g < 300; g++) { const T = [6, 8, 10, 12][g % 4], sc = C.build(C.LIST[g % 6].id, T, g, G.E), { S, R: z } = M.start(8), hist = [z]; // случайные решения: крайности встречаются чаще, чем у ботов
  for (let t = 1; t <= T; t++) hist.push(M.step(S, S.firms.map((f, i) => { const s = Math.floor(f.K / 40), d = { p: 20 + upTo(60), q: R() < .08 ? 0 : upTo(s + 1), m: R() < .3 ? 0 : upTo(15e3), c: R() < .2 ? 1e4 + upTo(15e3) : upTo(6e3), r: R() < .3 ? 0 : upTo(15e3) }; return G.can(f, d, sc.at(t)).ok ? d : B.fit(S, i, d, sc.at(t)); }), sc.real[t])); look(hist, count); }
for (let g = 0; g < 24; g++) look(play({ scen: C.LIST[g % 6].id, seed: 600 + g * 7, table: g % 4, who: rule(SIMPLE) }).hist, bots);
const share = c => { const all = Object.values(c).reduce((a, b) => a + b); return Object.entries(c).map(([k, v]) => k + ' ' + Math.round(100 * v / all) + '%').join(', '); };
ok(!lines && !roles, `две строки о двух разных соперниках: лидер и тот, кто выше вас, или следующие за вами (${n} отчётов)`); ok(!facts, 'каждая строка правда по отчётам этого и прошлого периода'); ok(!order, 'берём первое подошедшее'); ok(!keys, 'числа на месте, лишних полей нет'); ok(!pure, 'отчёты не меняются');
ok(Object.keys(count).length === 7, 'на случайных партиях встречаются все семь: ' + share(count)); ok(Object.keys(bots).length >= 5, 'с ботами: ' + share(bots));
