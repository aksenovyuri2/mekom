// Лига на настоящих партиях: как часто программы-игроки поднимаются и вылетают.
// node test/season.js [сезонов] [стол от нуля] [simple,strong] [первое зерно]
const { M, B, C, G, rule, SIMPLE, play } = require('./check.js'), { League: L } = require('../src/league.js'), t0 = Date.now();
const [N, table, who, from] = [+process.argv[2] || 60, +(process.argv[3] ?? 1), (process.argv[4] || 'simple').split(','), +process.argv[5] || 1];
const POOL = ['Нониус', 'Верньер', 'Тумблер', 'Клемма', 'Реостат', 'Щуп', 'Калибр', 'Диод', 'Кулон', 'Катод', 'Анод', 'Шунт', 'Рычаг', 'Дроссель'];
// Сильный игрок: вложения планирует, как гроссмейстер, цену берёт из прогноза
const strong = seed => { let mind = null; return z => { const out = B.decide({ S: z.x.S, prev: z.x.prev, path: z.x.path, T: z.T, bots: [{ lv: 3, style: seed & 3 }, ...Array(7).fill(null)], seed: seed + 1, minds: mind }), d = out.D[0]; mind = out.minds; let best = -Infinity, p = d.p; for (let y = 6; y <= 200; y += y < 60 ? 1 : 3) { const v = G.guess({ ...z.x, d: { ...d, p: y } }).profit; if (v > best) { best = v; p = y; } } return { ...d, p }; }; };
for (const w of who) {
  const place = [], open = []; let up = 0, down = 0, sum = 0;
  for (let i = 0; i < N; i++) { let s = L.start({ seed: from * 1000 + i * 97, table, pool: POOL, d: i }), four = null;
    for (let k = 0; k < L.GAMES; k++) { const g = L.game(s, k), x = play({ scen: g.scen, T: g.T, seed: g.seed, table, bots: g.bots, who: w === 'strong' ? strong(g.seed) : rule(SIMPLE) }), r = L.brief(x.hist, x.moves, k); sum += +r.pl[0]; s = L.put(s, k, r); if (k === L.GAMES - 2) four = s; }
    const me = L.table(s).find(x => !x.i); place.push(me.place); up += me.zone === 1; down += me.zone === -1;
    // решён ли переход до последней партии: перебираем своё место в ней, соперников расставляем в обе стороны
    const zones = new Set(), O = L.table(four).filter(x => x.i).map(x => x.i); for (let mine = 1; mine <= 8; mine++) for (const order of [O, [...O].reverse()]) { const pl = Array(8); pl[0] = mine; let p = 0; for (const i of order) { p++; if (p === mine) p++; pl[i] = p; } zones.add(L.table(L.put(four, L.GAMES - 1, { ...s.res[L.GAMES - 1], pl: pl.join('') })).find(x => !x.i).zone); } open.push(zones.size > 1); }
  const pc = x => Math.round(100 * x / N) + '%', upTo = k => pc(place.filter(x => x <= k).length); console.log(`стол ${table + 1}, ${w}, ${N} сезонов: вверх ${pc(up)}, вниз ${pc(down)}, место в сезоне ${(place.reduce((a, b) => a + b) / N).toFixed(1)}, в партии ${(sum / N / L.GAMES).toFixed(1)}; перед последней партией не решено ${pc(open.filter(Boolean).length)}; ${((Date.now() - t0) / 1000).toFixed(0)} с\n   если бы вверх шли двое, трое, четверо: ${upTo(2)}, ${upTo(3)}, ${upTo(4)}; места 1-8: ${[1, 2, 3, 4, 5, 6, 7, 8].map(k => place.filter(x => x === k).length).join(' ')}`);
}
