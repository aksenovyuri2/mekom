// Сила столов: сколько партий выигрывают программы-игроки. Восемь периодов, новости включены.
// node test/ladder.js              вся таблица рядом с целью, около 4 минут
// node test/ladder.js plans 2      заново ищет заученные планы под каждый рынок за столом 2 (или 3)
// node test/ladder.js fair|power|same|time   честность стола 4, сила столов для рейтинга, повторяемость, время хода
// Последним числом можно задать первую партию: node test/ladder.js fair 7000
const { Model: M } = require('../src/model.js'), { Brain: B } = require('../src/brain.js'), { Scenario: C } = require('../src/scenario.js'), { Game: G } = require('../src/game.js');
const n = 8, clone = S => ({ ...S, firms: S.firms.map(f => ({ ...f })) });

// Предположение о соперниках по опросу и прошлым отчётам
function assume(S, prev, as, t, T) {
  const F = S.firms, L = prev.firms; let k0 = 0, k1 = 0, a = 0, b = 0; for (let j = 1; j < n; j++) { k0 += F[j].K; k1 += L[j].m + 400; }
  const G = F.map((f, j) => j ? as.g * f.K / k0 : 0); for (let j = 1; j < n; j++) { a += L[j].p * G[j]; b += G[j]; } const k = as.p / (a / b);
  return F.map((f, j) => j ? { p: Math.max(1, L[j].p * k), q: Math.max(0, G[j] - f.inv), m: as.m * (L[j].m + 400) / k1, c: L[j].c, r: t === T ? 0 : t === 1 ? 6000 : L[j].r } : null);
}
// Цена с самой большой прибылью в прогнозе. От цены зависят только продажи, поэтому полный отчёт не нужен
function bestPrice(S, o, d, t, P) {
  const f = S.firms[0], g = f.inv + d.q, pc = d.q > 0 ? M.unitCost(d.q, f.K) * d.q : 0, uc = g > 0 ? (f.invC + pc) / g : 0;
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
function play(g, table, who, { T = 8, scen, blind, seed = g * 131 + 1 } = {}) {
  const sc = C.build(scen || C.LIST[g % C.LIST.length].id, T, g * 31 + 5, 2), z = M.start(n), S = z.S, bots = B.seats(table, g * 3 + 1), me = [{ lv: 3, style: g % 4 }, ...Array(7).fill(null)]; let prev = z.R, minds = null, mine = null;
  for (let t = 1; t <= T; t++) {
    const path = sc.seen(t), P = path[t], x = B.decide({ S, prev, path, T, bots, seed, minds }), D = x.D; minds = x.minds; let d;
    if (who === 'strong') { const y = B.decide({ S, prev, path, T, bots: me, seed: seed + 1, minds: mine }); d = y.D[0]; mine = y.minds; } else d = B.fit(S, 0, who({ t, T, f: S.firms[0], P, fr: (t - 1) / (T - 1) }), P);
    if (!blind || who !== 'strong') d.p = bestPrice(S, assume(S, prev, blind ? G.total(S, prev.firms) : G.survey({ S, D, table, seed }), t, T), d, t, P);
    D[0] = d; prev = M.step(S, D, sc.real[t]);
  }
  const r = prev.firms.map(f => f.rif); return { pl: r.filter(v => v > r[0]).length + 1, rif: r[0], best: Math.max(...r.slice(1)), r, bots };
}
// Заученный план: до доли партии sw одни бюджеты, после неё другие, cl - инвестиции в последнем периоде
const sched = v => ({ fr, f, t, T }) => { const sz = f.K / 40, e = fr < v.sw; return { p: 40, q: Math.max(0, Math.round(sz * (e ? .9 : .82) - f.inv)), m: e ? v.m0 : v.m1, c: t === T ? v.cl ?? 3000 : e ? v.c0 : v.c1 ?? 3000, r: e ? v.r0 : 0 }; };
const SIMPLE = sched({ sw: .5, m0: 3000, m1: 8000, c0: 11000, r0: 7000 });
const seq = (a, k) => Array.from({ length: k }, (_, i) => a + i), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sum = xs => ({ N: xs.length, pl: mean(xs.map(x => x.pl)), win: 100 * mean(xs.map(x => +(x.pl === 1))), s: mean(xs.map(x => (8 - x.pl) / 7)), rif: mean(xs.map(x => x.rif)), best: mean(xs.map(x => x.best)) });

// Заученные планы: лучшие из найденных перебором plans для каждого рынка (столы 2 и 3)
const PLANS = {
  classic: [{ sw: 0.54, m0: 3500, m1: 18000, c0: 14000, c1: 2000, r0: 6000, cl: 11000 }, { sw: 0.71, m0: 1500, m1: 18000, c0: 19500, c1: 1500, r0: 4500, cl: 18500 }],
  brands: [{ sw: 0.8, m0: 9000, m1: 19500, c0: 14000, c1: 6000, r0: 2000, cl: 18500 }, { sw: 0.68, m0: 500, m1: 23000, c0: 21000, c1: 3000, r0: 1500, cl: 14500 }],
  boom: [{ sw: 0.49, m0: 0, m1: 18500, c0: 23500, c1: 1000, r0: 1000, cl: 21500 }, { sw: 0.68, m0: 1000, m1: 2000, c0: 23000, c1: 7500, r0: 8000, cl: 19000 }],
  tight: [{ sw: 0.78, m0: 5000, m1: 3500, c0: 12000, c1: 8000, r0: 0, cl: 2500 }, { sw: 0.84, m0: 2000, m1: 5500, c0: 15500, c1: 4000, r0: 1000, cl: 6000 }],
  tech: [{ sw: 0.69, m0: 0, m1: 12000, c0: 20500, c1: 8000, r0: 25000, cl: 15500 }, { sw: 0.6, m0: 500, m1: 5500, c0: 20500, c1: 8000, r0: 6500, cl: 15000 }],
  fog: [{ sw: 0.57, m0: 5500, m1: 13000, c0: 20500, c1: 7000, r0: 500, cl: 19000 }, { sw: 0.77, m0: 0, m1: 8500, c0: 17000, c1: 1500, r0: 3000, cl: 20500 }]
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
const GOAL = [ // стол: SIMPLE, заученный план (худший рынок, среднее), strong; у «Классики» за столом 2 своя норма
  { simple: [75, 90], strong: [85, 100] }, { simple: [3, 12], worst: 40, classic: 55, avg: 30, strong: [55, 70] }, { simple: [0, 5], worst: 20, avg: 10, strong: [35, 50] }, { simple: [0, 1], worst: 5, avg: 5, strong: [10, 17] }];
module.exports = { M, B, C, n, clone, assume, bestPrice, play, sched, SIMPLE, PLANS, seq, mean, sum, run, search };
if (require.main !== module) return;

const mode = process.argv[2] || 'all', t0 = Date.now(), sec = () => `${((Date.now() - t0) / 1000).toFixed(0)} с`, num = process.argv.slice(3).map(Number);
const row = (name, xs, verdict) => console.log(name.padEnd(14), xs.map(cell).join(''), `среднее ${all(xs).toFixed(0)}%, место ${mean(xs.map(x => x.pl)).toFixed(2)} (${xs.reduce((a, x) => a + x.N, 0)} партий)  ${verdict}`);
const head = () => console.log(''.padEnd(14), IDS.map(x => x.padEnd(9)).join(''));
const bad = (xs, g) => { const w = xs.map((x, i) => x.win > (g.classic && IDS[i] === 'classic' ? g.classic : g.worst)); return `цель до ${g.worst}%${g.classic ? `, «Классика» до ${g.classic}%` : ''}, среднее до ${g.avg}%  ${w.some(x => x) ? 'ПЛОХО: ' + IDS.filter((_, i) => w[i]).join(', ') : all(xs) > g.avg ? 'ПЛОХО' : 'ok'}`; };
function table(t, from, k) { // k: партий на рынок у SIMPLE, плана и strong
  const g = GOAL[t], per = (who, k, o) => IDS.map((m, i) => run(typeof who === 'function' ? who : who === 'plan' ? sched(PLANS[m][Math.min(t, 2) - 1]) : who, t, m, from + i * 40, k, o));
  console.log(`\nСтол ${t + 1}`); head(); let xs = per(SIMPLE, k[0]); row('SIMPLE', xs, `цель ${g.simple.join('-')}%  ${range(all(xs), g.simple)}`);
  if (g.avg) { xs = per('plan', k[1]); row('план', xs, bad(xs, g)); }
  xs = per('strong', k[2], { blind: t === 3 }); row(t === 3 ? 'strong, слепой' : 'strong', xs, `цель ${g.strong.join('-')}%  ${range(all(xs), g.strong)}`);
}
if (mode === 'all' || mode === 'ladder') { const from = num[0] || 9000; table(0, from, [10, 0, 10]); table(1, from, [20, 20, 20]); table(2, from, [10, 10, 10]); table(3, from, [4, 4, 10]); console.log('\nПогрешность на 60 партиях около 6 пунктов.', sec()); }
if (mode === 'plans') { const t = num[0] - 1, from = num[1] || 3000, xs = IDS.map(m => search(t, m, t === 1 ? [48, 6, 8, 16, 40] : [30, 4, 5, 12, 20], from)); head(); row('план', xs.map(x => x.s), bad(xs.map(x => x.s), GOAL[t])); xs.forEach((x, i) => console.log(IDS[i].padEnd(8), JSON.stringify(Object.fromEntries(Object.entries(x.v).map(([k, v]) => [k, k === 'sw' ? +v.toFixed(2) : Math.round(v / 500) * 500]))))); console.log(sec()); }
if (mode === 'fair') { const from = num[0] || 7000, o = { blind: true }; for (const [nm, o] of [['без опроса', { blind: true }], ['с опросом', {}]]) { const s = sum(seq(from, 120).map(g => play(g, 3, 'strong', o))); console.log(`strong за столом 4 ${nm}: место ${s.pl.toFixed(2)}, побед ${s.win.toFixed(1)}% (${s.N} партий, честная доля 12,5% и место 4,50)`); } console.log(sec()); }
if (mode === 'time') for (const T of [8, 12]) { const z = M.start(n), sc = C.build('boom', T, 98, 2), c = process.cpuUsage(); B.decide({ S: z.S, prev: z.R, path: sc.seen(1), T, bots: B.seats(3, 1), seed: 5, minds: null }); const u = process.cpuUsage(c), ms = (u.user + u.system) / 1000; console.log(`первый ход стола 4, ${T} периодов: ${ms.toFixed(0)} мс процессорного времени  ${ms < 1500 ? 'ok' : 'ПЛОХО'}`); }
if (mode === 'same') {
  const J = x => JSON.parse(JSON.stringify(x)), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b); let diff = 0, moves = 0;
  for (const g of seq(0, 20)) { const T = [6, 8, 10, 12][g % 4], sc = C.build(IDS[g % 6], T, g * 7 + 1, 2), z = M.start(n), S = z.S, bots = B.seats(g % 4, g); let prev = z.R, minds = null;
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
