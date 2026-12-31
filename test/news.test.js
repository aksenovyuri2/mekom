// Новости посреди партии: правила выпадения, тексты, кто и когда о них знает. Партия дня
const { C, G, ok, clone, same, play } = require('./check.js');
const LEN = [6, 8, 10, 12], TAG = { chain: 'спрос −20%', kit: 'спрос +15%', state: 'спрос +25%', fair: 'скоро спрос +50%', holiday: 'спрос −25%', bank: 'кредит +$15\u00a0000', thrift: 'цена важнее', review: 'НИОКР важнее', market: 'маркетинг важнее' }, WHEN = { 6: [[3, 4]], 8: [[3, 4], [5, 7]], 10: [[3, 5], [6, 9]], 12: [[3, 5], [6, 8], [9, 11]] }, TASTE = ['thrift', 'review', 'market'], N = 600;
// Что новость id, вышедшая в периоде t, делает с условиями периода k. Записано заново по заданию, чтобы сверить с src/scenario.js
const EFFECT = {
  chain: (k, t) => k >= t && { d: .8 }, kit: (k, t) => k >= t && { d: 1.15 }, state: (k, t) => (k === t || k === t + 1) && { d: 1.25 }, fair: (k, t) => k === t + 1 && { d: 1.5 }, holiday: (k, t) => k === t && { d: .75 },
  bank: (k, t) => k >= t && { limit: 15000 }, thrift: (k, t) => k >= t && { w: [14, -7, -7] }, review: (k, t) => k >= t && { w: [-15, 0, 15] }, market: (k, t) => k >= t && { w: [-15, 15, 0] } };
const wants = (P, k, w, news) => { let x = { ...P }; for (const n of news) { const f = EFFECT[n.id](k, n.t); if (!f) continue; if (f.d) { x.idx *= f.d; x.demand *= f.d; } if (f.limit) x.limit += f.limit; if (f.w) [x.wP, x.wM, x.wR] = f.w.map((a, i) => (w[i] + a) / 100); } return x; };
const close = (a, b) => ['idx', 'demand', 'limit', 'wP', 'wM', 'wR', 'rate', 'tax'].every(k => Math.abs((a[k] ?? 1) - (b[k] ?? 1)) < 1e-9);

let quiet = 0, count = 0, when = 0, twin = 0, taste = 0, sums = 0, range = 0, words = 0, early = 0, late = 0, facts = 0, json = 0; const freq = {}, all = {};
for (const s of C.LIST) for (const T of LEN) for (let g = 0; g < N; g++) {
  const seed = g * 7717 + T, sc = C.build(s.id, T, seed, G.E), old = C.build(s.id, T, seed), ids = sc.news.map(n => n.id), base = t => old.seen(t);
  if (s.id === 'classic') { quiet += sc.news.length > 0; continue; }
  count += sc.news.length !== WHEN[T].length; when += sc.news.some((n, i) => n.t < WHEN[T][i][0] || n.t > WHEN[T][i][1]); twin += new Set(ids).size !== ids.length;
  taste += ids.length > 1 && ids.filter(x => TASTE.includes(x)).length !== 1; ids.forEach(x => { freq[s.id + x] = (freq[s.id + x] || 0) + 1; all[x] = (all[x] || 0) + 1; });
  for (let t = 1; t <= T; t++) {
    const known = sc.news.filter(n => n.t <= t), seen = sc.seen(t), P = sc.at(t); early += !same(P, seen[t]);
    late += seen.some((x, k) => k && !close(x, wants(base(t)[k], k, old.w, known))); facts += !close(sc.real[t], wants(old.real[t], t, old.w, sc.news));
    for (const x of [P, sc.real[t]]) { sums += Math.abs(x.wP + x.wM + x.wR - 1) > 1e-12; range += known.some(n => TASTE.includes(n.id)) && (x.wP < .25 - 1e-9 || x.wP > .85 + 1e-9 || x.wR > .5 + 1e-9); }
  }
  for (const n of sc.news) { const P = sc.at(n.t), z = x => String(Math.round(x * 1000) / 10).replace('.', ','); words += !(n.title && n.text) || n.tag !== TAG[n.id] || TASTE.includes(n.id) !== n.text.includes(`цена ${z(P.wP)}%, маркетинг ${z(P.wM)}%, НИОКР ${z(P.wR)}%`) || /undefined|NaN/.test(n.text); }
  json += !same(clone(sc.news), sc.news) || Object.keys(sc.news[0]).join() !== 't,id,title,text,tag' || !same(clone(sc.seen(3)), sc.seen(3));
}
ok(!quiet, `на «Классике» новостей нет: ${N * LEN.length} партий`); ok(!count, 'число новостей: 1, 2, 2, 3 при 6, 8, 10, 12 периодах'); ok(!when, 'каждая выходит в свой отрезок партии');
ok(!twin, 'две одинаковые за партию не выпадают'); ok(!taste, 'если новостей больше одной, вкусы меняет ровно одна'); ok(!sums, 'три веса дают 100'); ok(!range, 'после новости цена весит 25-85%, НИОКР не больше 50%');
ok(!words, 'в тексте о вкусах стоят те же веса, что в условиях, короткие метки по заданию'); ok(!early, 'at(t) и seen(t)[t] совпадают'); ok(!late, 'в seen(t) вошли все вышедшие новости и ни одной будущей'); ok(!facts, 'real[t]: все новости, шум спроса прежний'); ok(!json, 'новости и условия переживают JSON');
ok(Object.keys(all).length === 9 && Math.min(...Object.values(all)) > .04 * Object.values(all).reduce((a, b) => a + b), 'выпадают все девять: ' + Object.entries(all).map(([k, v]) => k + ' ' + (100 * v / Object.values(all).reduce((a, b) => a + b)).toFixed(0) + '%').join(', '));
ok(!freq.techreview && freq.techmarket > 0, 'на «Гонке технологий» журнал не выходит: НИОКР весил бы 58%');
{ C.NEWS = false; const sc = C.build('boom', 8, 5, G.E), off = !sc.news.length && close(sc.at(8), C.build('boom', 8, 5).at(8)); C.NEWS = true; ok(off && C.build('boom', 8, 5, G.E).news.length === 2, 'Scenario.NEWS = false выключает новости'); }

// Боты: до новости ходят так же, как без неё, с её выходом иначе
{ let before = 0, after = 0, n = 0; for (const [i, scen] of ['brands', 'tight', 'tech', 'fog'].entries()) {
  const seed = 40 + i, a = play({ scen, seed, table: 2 }), t1 = a.sc.news[0].t, put = t => a.moves[t - 1][0], b = play({ scen, seed, table: 2, e: 1, who: ({ t }) => put(t) }); n++;
  before += same(a.moves.slice(0, t1 - 1), b.moves.slice(0, t1 - 1)); after += !same(a.moves[t1 - 1], b.moves[t1 - 1]); }
  ok(before === n && after === n, `боты узнают новость в её период, не раньше: ${before} и ${after} из ${n} партий`); }

// Партия дня
{ const H = 36e5, at = (y, m, d, h = 0) => Date.UTC(y, m - 1, d, h) - 3 * H, first = C.daily(at(2026, 12, 31)); let bad = 0, seq = 0, week = 0, calm = 0, twice = 0, last = ''; const seeds = new Set(), scens = {};
  for (let i = 0; i < 400; i++) { const t0 = at(2026, 12, 31) + i * 24 * H, a = C.daily(t0), b = C.daily(t0 + 24 * H - 1), wd = new Date(t0 + 3 * H).getUTCDay(); bad += !same({ ...a, left: 0 }, { ...b, left: 0 }) || a.left !== 24 * H || b.left !== 1; seq += a.no !== i + 1; week += a.table !== (wd === 0 || wd === 6 ? 2 : 1); calm += a.scen === 'classic' && a.table !== 2; twice += a.scen === last; last = a.scen; seeds.add(a.seed); scens[a.scen] = (scens[a.scen] || 0) + 1; }
  ok(first.no === 1 && first.T === 6 && C.daily(at(2026, 12, 31) - 1).no === 0, 'партия дня №1 начинается 31 декабря 2026 года в полночь по Москве'); ok(!bad && !seq, 'весь день одна партия, номер растёт на 1, до смены остаётся верное время'); ok(!week && !calm && scens.classic > 0, 'в будни «Городской турнир», в выходные «Финал чемпионата», «Классика» только в выходные');
  ok(seeds.size === 400 && !twice && [...seeds].every(x => Number.isInteger(x) && x >= 0), 'зёрна за 400 дней не повторяются, рынок два дня подряд не повторяется: ' + Object.entries(scens).map(([k, v]) => k + ' ' + v).join(', ')); ok(C.daily(at(2026, 1, 1)).scen && C.daily(at(2026, 1, 1)).seed >= 0, 'часы до первого дня не ломают игру'); }
