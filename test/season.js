// Лига на настоящих партиях: как часто программы-игроки поднимаются и вылетают.
// node test/season.js                                     вся приёмка, около минуты
// node test/season.js 120 1 simple,strong [первое зерно]  одна клетка: сезонов, стол от нуля, игроки
const { B, G, ok, rule, SIMPLE, play } = require('./check.js'), { League: L } = require('../src/league.js');
const POOL = ['Нониус', 'Верньер', 'Тумблер', 'Клемма', 'Реостат', 'Щуп', 'Калибр', 'Диод', 'Кулон', 'Катод', 'Анод', 'Шунт', 'Рычаг', 'Дроссель'];
// Норма: какая доля сезонов кончается повышением (1) или вылетом (-1), в процентах. С тремя местами наверх ровная игра поднимается в четырёх сезонах из пяти, так и задумано
const NORM = { '1 simple': [1, 60, 90], '1 strong': [1, 85, 100], '2 simple': [-1, 30, 75] };
// Сильный игрок: вложения планирует, как гроссмейстер, цену берёт из прогноза
const strong = seed => { let mind = null; return z => { const out = B.decide({ S: z.x.S, prev: z.x.prev, path: z.x.path, T: z.T, bots: [{ lv: 3, style: seed & 3 }, ...Array(7).fill(null)], seed: seed + 1, minds: mind }), d = out.D[0]; mind = out.minds; let best = -Infinity, p = d.p; for (let y = 6; y <= 200; y += y < 60 ? 1 : 3) { const v = G.guess({ ...z.x, d: { ...d, p: y } }).profit; if (v > best) { best = v; p = y; } } return { ...d, p }; }; };
function run(N, table, who, from) {
  const place = [], last = L.GAMES - 1; let sum = 0, open = 0;
  for (let i = 0; i < N; i++) {
    let s = L.start({ seed: from * 1000 + i * 97, table, pool: POOL, d: i }), four = null;
    for (let k = 0; k <= last; k++) { if (k === last) four = s; const g = L.game(s, k), x = play({ scen: g.scen, T: g.T, seed: g.seed, table, bots: g.bots, who: who === 'strong' ? strong(g.seed) : rule(SIMPLE) }), r = L.brief(x.hist, x.moves, k); sum += +r.pl[0]; s = L.put(s, k, r); }
    place.push(L.table(s).find(x => !x.i).place);
    // Решён ли переход до последней партии: перебираем своё место в ней, соперников расставляем в обе стороны
    const zones = new Set(), O = L.table(four).filter(x => x.i).map(x => x.i);
    for (let mine = 1; mine <= 8; mine++) for (const order of [O, [...O].reverse()]) { const pl = [mine]; let p = 0; for (const i of order) { p++; if (p === mine) p++; pl[i] = p; } zones.add(L.table(L.put(four, last, { ...s.res[last], pl: pl.join('') })).find(x => !x.i).zone); }
    open += zones.size > 1;
  }
  const pc = f => Math.round(100 * place.filter(f).length / N), up = pc(p => L.zone(p, { table, up: L.UP }) === 1), down = pc(p => L.zone(p, { table, up: L.UP }) === -1), norm = NORM[`${table} ${who}`], v = norm && (norm[0] > 0 ? up : down);
  const text = `стол ${table + 1}, ${who}, ${N} сезонов: вверх ${up}%, вниз ${down}%${norm ? ` (норма: ${norm[0] > 0 ? 'вверх' : 'вниз'} ${norm[1]}-${norm[2]}%)` : ''}; места 1-8: ${[1, 2, 3, 4, 5, 6, 7, 8].map(k => place.filter(p => p === k).length).join(' ')}; в партии в среднем ${(sum / N / L.GAMES).toFixed(1)}; перед последней партией не решено ${Math.round(100 * open / N)}%`;
  if (norm) ok(v >= norm[1] && v <= norm[2], text); else console.log('       ' + text);
}
const [N, table, who, from] = process.argv.slice(2);
if (N) for (const w of (who || 'simple').split(',')) run(+N, +(table ?? 1), w, +from || 1); else { run(120, 1, 'simple', 1); run(24, 1, 'strong', 1); run(60, 2, 'simple', 1); }
