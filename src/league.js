// ---------------------------------------------------------------------------
// Лига: сезон из пяти партий с одними соперниками. Чистые функции: всё выводится из зерна и мест прошлого сезона.
// Сезон s = { no, seed, table, up, d, names[7], bots[7] = [уровень, стиль], mk[5] рынки, res[5] итоги или null }
// up: сколько мест ведут за стол сильнее. Правило живёт в сезоне: начатый до третьего выпуска поля не имеет и доигрывается по прежнему, с четырьмя
// Итог партии r = { d, pl: '35128476' места по фирмам, rif[8], c[8] в фабрику за периоды 1-2, p[8] цена к рынку в %, rv? цена трёх частей партии }
// Фирма 0 везде игрок, соперники 1-7, в names и bots они с нуля.
// ---------------------------------------------------------------------------
const League = (() => {
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const C = typeof Scenario !== 'undefined' ? Scenario : require('./scenario.js').Scenario;
  const G = typeof Game !== 'undefined' ? Game : require('./game.js').Game;
  const N = 8, GAMES = 5, T = 8, PTS = [10, 7, 5, 4, 3, 2, 1, 0], UP = 3, WAS = 4, DOWN = 2, TOP = 3, MEDALS = 3; // TOP: стол гроссмейстеров, наверх там некуда, вместо этого медали
  const mix = (a, R) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const first = rating => rating < 950 ? 0 : rating < 1200 ? 1 : 2;
  const high = s => s.table === TOP ? MEDALS : s.up || WAS; // сколько мест в верхней зоне сезона
  const zone = (pl, s) => pl <= high(s) ? 1 : pl > N - DOWN && s.table > 0 ? -1 : 0; // у гроссмейстеров 1 значит медаль
  const move = (pl, s) => { const z = zone(pl, s); return z > 0 && s.table === TOP ? 0 : z; }; // куда садится

  // keep: { место за столом: [имя, [уровень, стиль]] }. Остальные места новые: имена не из прошлого сезона, пока хватает
  function build(no, seed, table, d, pool, keep, bots, old = []) {
    const R = B.rng(seed), used = Object.values(keep).map(x => x[0]), free = pool.filter(x => !used.includes(x)), fresh = [...mix(free.filter(x => !old.includes(x)), R), ...mix(free.filter(x => old.includes(x)), R)];
    return { no, seed, table, up: UP, d, names: bots.map((_, i) => keep[i] ? keep[i][0] : fresh.shift()), bots: bots.map((b, i) => keep[i] ? keep[i][1] : b), mk: mix(C.LIST.map(x => x.id), R).slice(0, GAMES), res: Array(GAMES).fill(null) };
  }
  const seats = (table, seed) => B.seats(table, seed).slice(1).map(b => [b.lv, b.style]);
  // Состав стола меняется вместе с выпуском. Раздаём нынешние уровни в прежнем порядке: слабый остаётся слабым, стиль у каждого свой
  const level = (bots, table) => { const lv = [...B.TABLES[table]].sort((a, b) => a - b), out = []; bots.map((_, i) => i).sort((a, b) => bots[a][0] - bots[b][0] || a - b).forEach((i, k) => { out[i] = [lv[k], bots[i][1]]; }); return out; };
  const start = ({ seed, table, pool, d }) => build(1, seed, table, d, pool, {}, seats(table, seed));
  // Зерно следующего сезона зависит от итоговых мест: разные итоги на двух устройствах дают разные сезоны
  function next(s, pool, d) {
    const O = table(s), me = O.find(x => !x.i), go = move(me.place, s), at = s.table + go; let h = s.seed | 0; for (const x of O) h = Math.imul(h ^ (x.i + 1), 0x9E3779B1) ^ (h >>> 15);
    const seed = Math.floor(B.rng(h)() * 0x7fffffff), same = O.filter(x => x.i && move(x.place, s) === go).map(x => x.i - 1), keep = {}; let bots;
    if (!go) { // остались: свои места держат те, кто тоже никуда не ушёл. Освободившиеся перемешиваем между новыми
      const gone = s.bots.map((_, i) => i).filter(i => !same.includes(i)), sh = mix(gone, B.rng(seed + 1)), was = level(s.bots, at); bots = was.slice(); gone.forEach((g, i) => { bots[g] = was[sh[i]]; }); same.forEach(i => { keep[i] = [s.names[i], was[i]]; });
    } else { bots = seats(at, seed); const weak = bots.map((_, i) => i).sort((a, b) => bots[a][0] - bots[b][0] || a - b); same.forEach((i, k) => { keep[weak[k]] = [s.names[i], [bots[weak[k]][0], s.bots[i][1]]]; }); } // перешли вместе: самые слабые места, стиль прежний
    return build(s.no + 1, seed, at, d, pool, keep, bots, s.names);
  }
  // Партия k (0-4) для begin(). id свой у каждого сезона, поэтому партии двух устройств не путаются
  function game(s, k) { const seed = Math.floor(B.rng(s.seed + (k + 1) * 7919)() * 0x7fffffff); return { id: 'l' + seed, seed, scen: s.mk[k], table: s.table, T, names: s.names, bots: [null, ...s.bots.map(([lv, style]) => ({ lv, style }))], lg: [s.no, k + 1] }; }
  const cur = s => { const k = s.res.indexOf(null); return k < 0 ? GAMES : k; }; // какая партия на очереди, 5 если сезон сыгран

  // Итог сыгранной партии. Места считаем по точному РИФ: по округлённому они иногда другие
  function brief(hist, moves, d) {
    const F = hist[hist.length - 1].firms, n = moves.length, avg = i => { let x = 0; for (let t = 1; t < n; t++) x += moves[t][i].p / hist[t + 1].avgPrice; return Math.round(100 * x / (n - 1) - 100); };
    return { d, pl: G.places(F).join(''), rif: F.map(f => Math.round(f.rif)), c: F.map((_, i) => Math.round((moves[0][i].c + moves[1][i].c) / 100) * 100), p: F.map((_, i) => avg(i)) };
  }
  // Готовый разбор: старт (1-2), середина (3-5), конец (6-8), у каждой части [цена, вложения, цена и выпуск]
  const costs = r => [[0, 2], [2, 5], [5, 8]].map(([a, b]) => [r.V[a] - r.V[b], ...[0, 1].map(j => r.gain.slice(a, b).reduce((x, g) => x + g[j], 0))].map(Math.round));
  // Записанный итог не меняем, разбор дописываем. Разбор без итога не записываем: у партии не было бы мест
  const put = (s, k, r) => ({ ...s, res: s.res.map((x, i) => i !== k ? x : x ? (x.rv || !r.rv ? x : { ...x, rv: r.rv }) : r.pl ? r : x) });

  // Таблица по местам: очки, потом победы, потом сумма РИФ
  function table(s) {
    const A = Array.from({ length: N }, (_, i) => { const pos = s.res.map(r => r ? +r.pl[i] : 0); return { i, pos, pts: pos.reduce((a, p) => a + (p ? PTS[p - 1] : 0), 0), wins: pos.filter(p => p === 1).length, rif: s.res.reduce((a, r) => a + (r ? r.rif[i] : 0), 0) }; });
    return A.sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.rif - a.rif || a.i - b.i).map((x, k) => ({ ...x, place: k + 1, zone: zone(k + 1, s) }));
  }
  // Сколько очков до повышения (у гроссмейстеров до медали) и до спасения, 0 если уже там. Равенство по очкам решают победы, поэтому не меньше 1
  function gap(s) { const O = table(s), me = O.find(x => !x.i), to = p => me.place <= p ? 0 : Math.max(1, O[p - 1].pts - me.pts); return { place: me.place, up: to(high(s)), safe: s.table ? to(N - DOWN) : 0 }; }
  // Повадки: средние за сезон. start[0] - игрок
  function habits(s) { const L = s.res.filter(Boolean), av = (k, i) => L.length ? L.reduce((a, r) => a + r[k][i], 0) / L.length : 0, all = k => Array.from({ length: N }, (_, i) => Math.round(av(k, i))); const start = all('c'); return { games: L.length, price: all('p'), start, rest: Math.round(start.slice(1).reduce((a, b) => a + b) / 7) }; }
  // Итог сезона: лучшая партия, ближайший по очкам соперник, самая дорогая часть партии (если готово не меньше трёх разборов)
  function sum(s) {
    const O = table(s), at = O.findIndex(x => !x.i), me = O[at], L = s.res.map((r, k) => ({ r, k })).filter(x => x.r), best = L.slice().sort((a, b) => a.r.pl[0] - b.r.pl[0] || b.r.rif[0] - a.r.rif[0])[0], near = [O[at - 1], O[at + 1]].filter(Boolean).sort((a, b) => Math.abs(a.pts - me.pts) - Math.abs(b.pts - me.pts) || a.place - b.place)[0], V = L.filter(x => x.r.rv).map(x => x.r.rv);
    const part = [0, 1, 2].map(p => [0, 1, 2].map(j => V.reduce((a, v) => a + v[p][j], 0))), top = part.indexOf(part.slice().sort((a, b) => b[0] - a[0])[0]);
    return { best: { k: best.k, pl: +best.r.pl[0] }, near: { i: near.i, above: L.filter(x => x.r.pl[near.i] < x.r.pl[0]).length }, cost: V.length < 3 ? null : { part: top, rif: part[top][0], games: V.length, why: part[top][1] > 1.5 * part[top][2] ? 'inv' : part[top][2] > 1.5 * part[top][1] ? 'ops' : null } };
  }
  // Два устройства: больший номер, потом больше сыграно, потом раньше начат. Один сезон: по каждой партии ранний итог
  function join(a, b) {
    if (!a || !b) return a || b || null;
    if (a.seed !== b.seed) { const n = x => x.res.filter(Boolean).length; return [a, b].sort((x, y) => y.no - x.no || n(y) - n(x) || x.d - y.d || x.seed - y.seed)[0]; }
    return { ...a, ...(a.up || b.up ? { up: a.up || b.up } : {}), d: Math.min(a.d, b.d), res: a.res.map((x, k) => { const y = b.res[k]; if (!x || !y) return x || y; const [e, l] = x.d < y.d || x.d === y.d && x.pl <= y.pl ? [x, y] : [y, x]; return e.rv || !l.rv || e.pl !== l.pl ? e : { ...e, rv: l.rv }; }) };
  }
  return { GAMES, T, PTS, UP, DOWN, MEDALS, first, start, next, game, cur, brief, costs, put, table, gap, habits, sum, join, high, zone, move };
})();
if (typeof module !== 'undefined') module.exports = { League };
