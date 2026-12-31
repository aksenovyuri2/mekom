// Сила столов: сколько партий выигрывают программы-игроки. Восемь периодов, новости включены.
// node test/ladder.js              вся таблица рядом с целью, около 4 минут
// node test/ladder.js plans 2      заново ищет заученные планы под каждый рынок за столом 2 (или 3)
// node test/ladder.js markets      какая из пяти стратегий лучшая на каждом рынке, столы 2 и 3, около 5 минут
// node test/ladder.js back         шанс отыграться: кто после второго периода был 7-8-м, а закончил в тройке
// node test/ladder.js fair|power|same|time   честность стола 4, сила столов для рейтинга, повторяемость, время хода
// Последним числом можно задать первую партию: node test/ladder.js fair 7000
const { Model: M } = require('../src/model.js'), { Brain: B } = require('../src/brain.js'), { Scenario: C } = require('../src/scenario.js'), { Game: G } = require('../src/game.js');
const n = 8, clone = S => ({ ...S, firms: S.firms.map(f => ({ ...f })) });

// Цена с самой большой прибылью в прогнозе. От цены зависят только продажи, поэтому полный отчёт не нужен
function bestPrice(S, o, d, t, P) {
  const f = S.firms[0], g = f.inv + d.q, pc = d.q > 0 ? M.unitCost(d.q, f.K, P) * d.q : 0, uc = g > 0 ? (f.invC + pc) / g : 0;
  let sg = g, spg = 0, sm = d.m, sh = f.Hr + d.r, A = 0, Y = 0;
  for (let j = 1; j < n; j++) { const x = o[j], q = S.firms[j].inv + x.q, y = x.m / x.p; sg += q; spg += x.p * q; sm += x.m; sh += S.firms[j].Hr + x.r; A += 1 / (x.p * x.p * x.p); Y += y * Math.sqrt(y); }
  const mR = M.REF.m * n, mE = sm > 2 * mR ? (sm - 2 * mR) / 4 + 2 * mR : sm, cM = P.kM * Math.sqrt(mE / mR) * M.REF.p, eR = P.kR * sh / (t + 1) / (393.75 * n), h = P.wR * (f.Hr + d.r) / sh;
  let bp = d.p, bv = -1e9;
  for (let p = 6; p <= 200; p += p < 60 ? 1 : 3) {
    const a = 1 / (p * p * p), y = d.m / p, b = y * Math.sqrt(y), tot = P.demand * n * (cM * sg / (spg + p * g) + eR); let s = P.wP * a / (A + a) + (Y + b > 0 ? P.wM * b / (Y + b) : 0) + h; if (p > 40) s *= 40 / p;
    const x = Math.min(Math.round(tot * s), g), v = (p - uc) * x - P.store * Math.min(f.inv, g - x); if (v > bv) { bv = v; bp = p; }
  }
  return bp;
}
// Партия. who: функция вложений или 'strong' (вложения планирует, как гроссмейстер). Цену оба берут из прогноза.
// blind: без опроса рынка. Тогда 'strong' ставит свою цену, остальные считают, что соперники повторят прошлый ход
function play(g, table, who, { T = 8, scen, blind, hist, seed = g * 131 + 1 } = {}) {
  const sc = C.build(scen || C.LIST[g % C.LIST.length].id, T, g * 31 + 5, G.E), z = M.start(n), S = z.S, bots = B.seats(table, g * 3 + 1), me = [{ lv: 3, style: g % 4 }, ...Array(7).fill(null)]; let prev = z.R, minds = null, mine = null;
  for (let t = 1; t <= T; t++) {
    const path = sc.seen(t), P = path[t], x = B.decide({ S, prev, path, T, bots, seed, minds }), D = x.D; minds = x.minds; let d;
    if (who === 'strong') { const y = B.decide({ S, prev, path, T, bots: me, seed: seed + 1, minds: mine }); d = y.D[0]; mine = y.minds; } else d = B.fit(S, 0, who({ t, T, f: S.firms[0], P, fr: (t - 1) / (T - 1) }), P);
    if (!blind || who !== 'strong') d.p = (who.pk || 1) * bestPrice(S, G.field(S, prev, T, blind ? G.total(S, prev.firms) : G.survey({ S, D, table, seed }), null, P), d, t, P);
    d.p = Math.max(1, Math.round(d.p)); D[0] = d; prev = M.step(S, D, sc.real[t]); if (hist) hist.push(prev.firms.map(f => f.rif));
  }
  const r = prev.firms.map(f => f.rif); return { pl: r.filter(v => v > r[0]).length + 1, rif: r[0], best: Math.max(...r.slice(1)), r, bots };
}
// Заученный план: до доли партии sw одни бюджеты, после неё другие, cl - инвестиции в последнем периоде
const sched = v => ({ fr, f, t, T }) => { const sz = f.K / 40, e = fr < v.sw; return { p: 40, q: Math.max(0, Math.round(sz * (e ? .9 : .82) - f.inv)), m: e ? v.m0 : v.m1, c: t === T ? v.cl ?? 3000 : e ? v.c0 : v.c1 ?? 3000, r: e ? v.r0 : 0 }; };
const SIMPLE = sched({ sw: .5, m0: 3000, m1: 8000, c0: 11000, r0: 7000 });
// Самый простой заученный план: каждый период одно и то же, всё в фабрику
const FACTORY = ({ f, t, T }) => ({ p: 40, q: Math.max(0, Math.round(.9 * f.K / 40 - f.inv)), m: 2000, c: t === T ? 0 : 15500, r: 0 });
// Пять разных стратегий: границы загрузки u, поправки к цене pk, маркетинга m, фабрики c и НИОКР r до и после доли партии sw
const KINDS = {
  'дёшево': { u: [.88, 1], pk: [.92, 1], m0: [0, 1500], m1: [0, 4000], c0: [12000, 24000], c1: [2000, 8000], r0: [0, 1500], r1: [0, 800], sw: [.4, .85] },
  'НИОКР': { u: [.75, .92], pk: [.98, 1.06], m0: [0, 2000], m1: [0, 9000], c0: [1000, 10000], c1: [1000, 4000], r0: [9000, 26000], r1: [2000, 9000], sw: [.3, .8] },
  'маркетинг': { u: [.82, .95], pk: [.98, 1.03], m0: [7000, 14000], m1: [14000, 26000], c0: [6000, 15000], c1: [2000, 5000], r0: [0, 2500], r1: [0, 1000], sw: [.3, .7] },
  'середина': { u: [.82, .93], pk: [.98, 1.02], m0: [2000, 5000], m1: [4000, 10000], c0: [7000, 13000], c1: [2000, 5000], r0: [4000, 10000], r1: [0, 3000], sw: [.4, .7] },
  'фабрика+марк.': { u: [.86, .98], pk: [.96, 1.02], m0: [0, 2000], m1: [14000, 27000], c0: [13000, 24000], c1: [1000, 5000], r0: [0, 1500], r1: [0, 800], sw: [.4, .7] }
};
const kind = v => Object.assign(({ fr, f, t, T }) => { const e = fr < v.sw; return { p: 40, q: Math.max(0, Math.round(v.u * f.K / 40 - f.inv)), m: e ? v.m0 : v.m1, c: t === T ? 3000 : e ? v.c0 : v.c1, r: t === T ? 0 : e ? v.r0 : v.r1 }; }, { pk: v.pk });
const seq = (a, k) => Array.from({ length: k }, (_, i) => a + i), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sum = xs => ({ N: xs.length, pl: mean(xs.map(x => x.pl)), win: 100 * mean(xs.map(x => +(x.pl === 1))), s: mean(xs.map(x => (8 - x.pl) / 7)), rif: mean(xs.map(x => x.rif)), best: mean(xs.map(x => x.best)) });

// Заученные планы: лучшие из найденных перебором plans для каждого рынка (столы 2 и 3)
const PLANS = {
  classic: [{ sw: 0.54, m0: 3500, m1: 18000, c0: 14000, c1: 2000, r0: 6000, cl: 11000 }, { sw: 0.71, m0: 1500, m1: 18000, c0: 19500, c1: 1500, r0: 4500, cl: 18500 }],
  brands: [{ sw: 0.52, m0: 4500, m1: 23500, c0: 21000, c1: 3000, r0: 4500, cl: 4000 }, { sw: 0.68, m0: 500, m1: 23000, c0: 21000, c1: 3000, r0: 1500, cl: 14500 }],
  boom: [{ sw: 0.71, m0: 1500, m1: 18000, c0: 19500, c1: 1500, r0: 4500, cl: 18500 }, { sw: 0.68, m0: 1000, m1: 2000, c0: 23000, c1: 7500, r0: 8000, cl: 19000 }],
  tight: [{ sw: 0.35, m0: 4000, m1: 5000, c0: 9500, c1: 7000, r0: 1000, cl: 7000 }, { sw: 0.71, m0: 1500, m1: 18000, c0: 19500, c1: 1500, r0: 4500, cl: 18500 }],
  tech: [{ sw: 0.69, m0: 0, m1: 12000, c0: 20500, c1: 8000, r0: 25000, cl: 15500 }, { sw: 0.6, m0: 500, m1: 5500, c0: 20500, c1: 8000, r0: 6500, cl: 15000 }],
  fog: [{ sw: 0.51, m0: 2000, m1: 22000, c0: 21000, c1: 4500, r0: 6000, cl: 14500 }, { sw: 0.6, m0: 5000, m1: 4500, c0: 23500, c1: 6500, r0: 500, cl: 3000 }]
};
const IDS = C.LIST.map(x => x.id), run = (who, table, scen, from, k, o) => sum(seq(from, k).map(g => play(g, table, who, { scen, ...o })));
const cell = s => `${s.win.toFixed(0)}%`.padEnd(9), range = (v, [a, b]) => v >= a && v <= b ? 'ok' : 'ПЛОХО', all = xs => mean(xs.map(x => x.win));
// Поиск заученного плана: случайные планы на немногих партиях, лучшие на большем числе, победитель на новых
function search(table, scen, [k1, n1, k2, n2, n3], from) {
  const R = B.rng(4200 + IDS.indexOf(scen) * 97 + table), U = (a, b) => a + (b - a) * R(), key = s => -s.win / 100 - (8 - s.pl) / 14;
  const known = [{ sw: .84, m0: 2000, m1: 5500, c0: 15500, c1: 4000, r0: 1000, cl: 6000 }, { sw: .71, m0: 1500, m1: 18000, c0: 19500, c1: 1500, r0: 4500, cl: 18500 }, { sw: .8, m0: 0, m1: 6000, c0: 3000, c1: 3000, r0: 30000, cl: 3000 }];
  const L = [...known, ...seq(0, k1 - known.length).map(() => ({ sw: U(.3, .85), m0: U(0, 9000), m1: U(0, 24000), c0: U(3000, 24000), c1: U(0, 8000), r0: R() < .5 ? U(0, 8000) : U(0, 30000), cl: U(0, 24000) }))];
  const top = (L, k, from) => L.map(v => ({ v, s: run(sched(v), table, scen, from, k) })).sort((x, y) => key(x.s) - key(y.s));
  const v = top(top(L, n1, from).slice(0, k2).map(x => x.v), n2, from + 100)[0].v; return { v, s: run(sched(v), table, scen, from + 200, n3) };
}
const GOAL = [ // стол: SIMPLE, заученный план (худший рынок, среднее), strong
  { simple: [75, 90], strong: [85, 100] }, { simple: [3, 12], worst: 40, avg: 30, strong: [55, 70] }, { simple: [0, 5], worst: 20, avg: 10, strong: [35, 50] }, { simple: [0, 1], worst: 5, avg: 5, strong: [10, 17] }];
module.exports = { M, B, C, G, n, clone, bestPrice, play, sched, SIMPLE, FACTORY, PLANS, KINDS, kind, seq, mean, sum, run, search };
if (require.main !== module) return;

const mode = process.argv[2] || 'all', t0 = Date.now(), sec = () => `${((Date.now() - t0) / 1000).toFixed(0)} с`, num = process.argv.slice(3).map(Number);
const row = (name, xs, verdict) => console.log(name.padEnd(14), xs.map(cell).join(''), `среднее ${all(xs).toFixed(0)}%, место ${mean(xs.map(x => x.pl)).toFixed(2)} (${xs.reduce((a, x) => a + x.N, 0)} партий)  ${verdict}`);
const head = () => console.log(''.padEnd(14), IDS.map(x => x.padEnd(9)).join(''));
const bad = (xs, g) => { const w = xs.map(x => x.win > g.worst); return `цель до ${g.worst}%, среднее до ${g.avg}%  ${w.some(x => x) ? 'ПЛОХО: ' + IDS.filter((_, i) => w[i]).join(', ') : all(xs) > g.avg ? 'ПЛОХО' : 'ok'}`; };
function table(t, from, k) { // k: партий на рынок у SIMPLE, плана и strong
  const g = GOAL[t], per = (who, k, o) => IDS.map((m, i) => run(typeof who === 'function' ? who : who === 'plan' ? sched(PLANS[m][Math.min(t, 2) - 1]) : who, t, m, from + i * 40, k, o));
  console.log(`\nСтол ${t + 1}`); head(); let xs = per(SIMPLE, k[0]); row('SIMPLE', xs, `цель ${g.simple.join('-')}%  ${range(all(xs), g.simple)}`);
  if (g.avg) { xs = per('plan', k[1]); row('план', xs, bad(xs, g)); xs = per(FACTORY, k[1]); row('всё в фабрику', xs, bad(xs, g)); }
  xs = per('strong', k[2], { blind: t === 3 }); row(t === 3 ? 'strong, слепой' : 'strong', xs, `цель ${g.strong.join('-')}%  ${range(all(xs), g.strong)}`);
}
if (mode === 'all' || mode === 'ladder') { const from = num[0] || 9000; table(0, from, [10, 0, 10]); table(1, from, [20, 20, 20]); table(2, from, [10, 10, 10]); table(3, from, [4, 4, 10]); console.log('\nПогрешность на 60 партиях около 6 пунктов.', sec()); }
if (mode === 'plans') { const t = num[0] - 1, from = num[1] || 3000, xs = IDS.map(m => search(t, m, t === 1 ? [48, 6, 8, 16, 40] : [30, 4, 5, 12, 20], from)); head(); row('план', xs.map(x => x.s), bad(xs.map(x => x.s), GOAL[t])); xs.forEach((x, i) => console.log(IDS[i].padEnd(8), JSON.stringify(Object.fromEntries(Object.entries(x.v).map(([k, v]) => [k, k === 'sw' ? +v.toFixed(2) : Math.round(v / 500) * 500]))))); console.log(sec()); }
if (mode === 'fair') { const from = num[0] || 7000; for (const [nm, o] of [['без опроса', { blind: true }], ['с опросом', {}]]) { const s = sum(seq(from, 120).map(g => play(g, 3, 'strong', o))); console.log(`strong за столом 4 ${nm}: место ${s.pl.toFixed(2)}, побед ${s.win.toFixed(1)}% (${s.N} партий, честная доля 12,5% и место 4,50)`); } console.log(sec()); }
if (mode === 'time') for (const T of [8, 12]) { const z = M.start(n), sc = C.build('boom', T, 98, G.E), c = process.cpuUsage(); B.decide({ S: z.S, prev: z.R, path: sc.seen(1), T, bots: B.seats(3, 1), seed: 5, minds: null }); const u = process.cpuUsage(c), ms = (u.user + u.system) / 1000; console.log(`первый ход стола 4, ${T} периодов: ${ms.toFixed(0)} мс процессорного времени  ${ms < 1500 ? 'ok' : 'ПЛОХО'}`); }
if (mode === 'same') {
  const J = x => JSON.parse(JSON.stringify(x)), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b); let diff = 0, moves = 0;
  for (const g of seq(0, 20)) { const T = [6, 8, 10, 12][g % 4], sc = C.build(IDS[g % 6], T, g * 7 + 1, G.E), z = M.start(n), S = z.S, bots = B.seats(g % 4, g); let prev = z.R, minds = null;
    for (let t = 1; t <= T; t++) { const x = { S, prev, path: sc.seen(t), T, bots, seed: g * 99 + 7, minds }, was = J(x), a = B.decide(x), i = 1 + g % 7; moves++; // повтор, JSON, вход цел, бот не зависит от соседей
      if (!eq(a, B.decide(x)) || !eq(a, B.decide(J(x))) || !eq(x, was) || !eq(a.D[i], B.decide({ ...x, bots: bots.map((b, j) => j === i ? b : null) }).D[i])) diff++;
      minds = J(a.minds); a.D[0] = B.fit(S, 0, SIMPLE({ t, T, f: S.firms[0], fr: (t - 1) / (T - 1) }), x.path[t]); prev = M.step(S, a.D, sc.real[t]); } }
  console.log(`20 партий, ${moves} ходов, расхождений ${diff}  ${diff ? 'ПЛОХО' : 'ok'}`);
}

// Сила столов: подбираем так, чтобы один игрок сходился к близкому рейтингу за любым столом
if (mode === 'power') {
  const from = num[0] || 11000, N = [30, 60, 24, 12], who = { SIMPLE, strong: 'strong', 'план А': sched({ sw: .84, m0: 2000, m1: 5500, c0: 15500, c1: 4000, r0: 1000, cl: 6000 }), 'план Б': sched({ sw: .71, m0: 1500, m1: 18000, c0: 19500, c1: 1500, r0: 4500, cl: 18500 }), 'план В': sched({ sw: .5, m0: 1000, m1: 3000, c0: 4000, r0: 2000 }) };
  const log10 = x => B.ln(x) / B.ln(10), J = Object.keys(who), s = J.map(j => N.map((k, t) => Math.min(.985, Math.max(.015, mean(seq(from, k).map(g => (8 - play(g, t, who[j]).pl) / 7)))))), g = s.map(a => a.map(x => 400 * log10(x / (1 - x))));
  const w = s.map(a => a.map((x, t) => x * (1 - x) * N[t])), wm = (v, w) => v.reduce((a, x, i) => a + x * w[i], 0) / w.reduce((a, x) => a + x, 0); let r = [800, 1000, 1200, 1400], th = [];
  for (let k = 0; k < 200; k++) { th = g.map((a, j) => wm(a.map((x, t) => x + r[t]), w[j])); r = r.map((_, t) => wm(J.map((_, j) => th[j] - g[j][t]), w.map(a => a[t]))); r = r.map(x => x - r[1] + 1000); }
  const P = r.map(x => Math.round(x / 10) * 10); console.log('POWER', JSON.stringify(P)); let far = 0;
  J.forEach((j, i) => { const R = P.map((x, t) => Math.round(x + g[i][t])), d = Math.max(...R.slice(1)) - Math.min(...R.slice(1)); if (i < 2) far = Math.max(far, d); console.log(`${j.padEnd(8)} рейтинг за столами 1-4: ${R.join(', ')}; разброс за столами 2-4: ${d}`); });
  // надбавка за игру без прогноза: насколько слабее SIMPLE без опроса
  const blind = [1, 2].map(t => mean(seq(from, N[t]).map(g => (8 - play(g, t, SIMPLE, { blind: true }).pl) / 7))), b = mean(blind.map((x, k) => g[0][k + 1] - 400 * log10(x / (1 - x)))); console.log(`надбавка без прогноза: ${b.toFixed(0)}`);
  console.log(`цель: SIMPLE и strong не дальше 120  ${far <= 120 ? 'ok' : 'ПЛОХО'}`, sec());
}

// Рынки: каждую из пяти стратегий подбираем под рынок и сравниваем на новых партиях. Лучшая та, у которой выше среднее место
if (mode === 'markets') {
  const [k = 60, from = 40000] = num, names = Object.keys(KINDS), won = {}; let ok = true;
  const go = (v, t, m, a, k) => seq(a, k).map(g => play(g, t, kind(v), { scen: m })), top = (L, m, a, k, c) => L.map(v => ({ v, s: sum(go(v, 1, m, a, k)).rif })).sort((x, y) => y.s - x.s).slice(0, c).map(x => x.v);
  for (const m of IDS) {
    const V = names.map((q, i) => { const R = B.rng(77 + i * 13); return top(top(seq(0, 12).map(() => Object.fromEntries(Object.entries(KINDS[q]).map(([a, [lo, hi]]) => [a, lo + (hi - lo) * R()]))), m, from, 6, 3), m, from + 50, 12, 1)[0]; });
    const res = [1, 2].map(t => V.map(v => go(v, t, m, from + 1000, k))), pl = res.map(r => r.map(x => sum(x).pl)), both = names.map((_, i) => (pl[0][i] + pl[1][i]) / 2), ord = both.map((_, i) => i).sort((a, b) => both[a] - both[b]); won[names[ord[0]]] = (won[names[ord[0]]] || 0) + 1;
    console.log(`${m.padEnd(8)} лучший: ${names[ord[0]]}, следующий ${names[ord[1]]} хуже на ${(both[ord[1]] - both[ord[0]]).toFixed(1)}`); res.forEach((r, t) => console.log(`   стол ${t + 2}: ` + names.map((q, i) => `${q} ${pl[t][i].toFixed(1)}/${sum(r[i]).win.toFixed(0)}%`.padEnd(24)).join('')));
    if (m === 'fog') res.forEach((r, t) => { const c = names.map(() => 0); for (let g = 0; g < k; g++) { let b = 0; r.forEach((x, i) => { if (x[g].pl < r[b][g].pl || x[g].pl === r[b][g].pl && x[g].rif > r[b][g].rif) b = i; }); c[b]++; } const w = 100 * Math.max(...c) / k; ok = ok && w <= 45; console.log(`   в «Тумане» за столом ${t + 2} лучший по партиям: ${names.map((q, i) => `${q} ${Math.round(100 * c[i] / k)}%`).join(', ')}, цель до 45%  ${w <= 45 ? 'ok' : 'ПЛОХО'}`); });
  }
  ok = ok && Object.keys(won).length >= 4 && Math.max(...Object.values(won)) <= 2; console.log(`разных лучших стратегий ${Object.keys(won).length} (цель от 4), одна лучшая не больше чем на ${Math.max(...Object.values(won))} рынках (цель до 2)  ${ok ? 'ok' : 'ПЛОХО'}`, sec());
}
// Шанс отыграться по всем восьми фирмам. Игрок SIMPLE
if (mode === 'back') {
  const [k = 120, from = 60000] = num;
  for (const t of [1, 2]) { let low = 0, up = 0, lead = 0, win = 0, me = 0; for (const g of seq(from, k)) { const hist = []; play(g, t, SIMPLE, { hist }); const place = r => r.map(x => 1 + r.filter(y => y > x).length), a = place(hist[1]), b = place(hist[3]), c = place(hist[7]); me += c[0] / k; for (let i = 0; i < n; i++) { if (a[i] >= 7) { low++; up += c[i] <= 3; } if (b[i] === 1) { lead++; win += c[i] === 1; } } }
    const x = 100 * up / low, y = 100 * win / lead; console.log(`стол ${t + 1}: с 7-8-го места после второго периода в тройку ${x.toFixed(0)}% (цель от 20%), лидер середины победил в ${y.toFixed(0)}% (цель до 60%), место SIMPLE ${me.toFixed(2)}, партий ${k}  ${x >= 20 && y <= 60 ? 'ok' : 'ПЛОХО'}`); }
  console.log(sec());
}
