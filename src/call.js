// ---------------------------------------------------------------------------
// Вызов другу: партия и её итог одним кодом для ссылки. В коде только числа, чужого текста нет: рынок, стол и фирмы
// берём по номерам. Код такой: v, номер движка, условия, зерно, РИФ, в партии лиги ещё рассадка (из зерна она
// не выводится), в конце сумма, которая ловит порчу любого знака.
// ---------------------------------------------------------------------------
const Call = (() => {
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const C = typeof Scenario !== 'undefined' ? Scenario : require('./scenario.js').Scenario;
  const G = typeof Game !== 'undefined' ? Game : require('./game.js').Game;
  const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', LONG = [6, 8, 10, 12], RIVALS = 7, LOW = -50000, HIGH = 180000, LIM = 2147483648;
  const put = (x, n) => { let s = ''; for (; n--; x = Math.floor(x / 62)) s = ABC[x % 62] + s; return s; };
  const get = s => { let x = 0; for (const c of s) x = x * 62 + ABC.indexOf(c); return x; };
  // Несколько малых чисел в одном, base - сколько значений у каждого. Обратно: null, если число больше возможного
  const join = (xs, base) => xs.reduceRight((a, x, i) => a * base[i] + x, 0);
  const split = (x, base) => { const out = base.map(b => { const r = x % b; x = Math.floor(x / b); return r; }); return x ? null : out; };
  const sum = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return put((h >>> 0) % 916132832, 5); };
  const terms = () => [C.LIST.length, B.POWER.length, LONG.length, 2, 8], all = (n, x) => Array(n).fill(x), levels = a => a.map(b => b.lv).sort().join();
  const WAS = { 1: '0,0,0,1,1,1,1', 2: '1,1,2,2,2,2,2', 3: '3,3,3,3,3,3,3' }; // состав столов во втором выпуске: начатый тогда сезон лиги доигрывают им

  // Код партии g: запись после финала (e, id, seed, scen, table, T, hints, names, bots, result). pool - все имена фирм, порядок в нём не менять.
  // null: по коду такую партию не собрать (прежняя версия, партия дня)
  function pack(g, pool) {
    const seated = String(g.id)[0] === 'l', { pl, rif } = g.result || {}, who = seated ? g.names.map(x => pool.indexOf(x)) : [];
    const cond = [C.LIST.findIndex(x => x.id === g.scen), g.table, LONG.indexOf(g.T), g.hints ? 1 : 0, pl - 1];
    if (g.e !== G.E || !seated && g.id !== g.seed || !(g.seed >= 0 && g.seed < LIM) || ![...cond, ...who].every(x => Number.isInteger(x) && x >= 0) || !Number.isFinite(rif)) return null;
    const a = 'v' + put(g.e, 1) + put(join(cond, terms()), 2) + put(g.seed, 6) + put(Math.round(Math.min(HIGH, Math.max(LOW, rif))) - LOW, 3)
      + (seated ? put(join(g.bots.slice(1).map(b => b.lv + 4 * b.style), all(RIVALS, 16)), 5) + put(join(who, all(RIVALS, pool.length)), 5) : ''), code = a + sum(a);
    return read(code, pool).err ? null : code;
  }
  // Обратно: { game: { id, seed, scen, table, T, names?, bots? }, was: { pl, rif, hints } }. game годится для begin(), was - итог друга.
  // Или { err }: 'bad' код неполный или испорчен, 'old' партия прежней версии, 'next' партия более новой
  function read(text, pool) {
    const bad = { err: 'bad' }, code = (/^#?(v[0-9A-Za-z]{6,59})(?![0-9A-Za-z])/.exec(typeof text === 'string' ? text : '') || [])[1]; if (!code) return bad;
    const a = code.slice(0, -5); if (sum(a) !== code.slice(-5)) return bad;
    const e = get(a[1]); if (e !== G.E) return { err: e < G.E ? 'old' : 'next' };
    if (a.length !== 13 && a.length !== 23) return bad;
    const x = split(get(a.slice(2, 4)), terms()), seed = get(a.slice(4, 10)), rif = get(a.slice(10, 13)) + LOW; if (!x || seed >= LIM || rif > HIGH) return bad;
    const [i, table, t, hints, pl] = x, game = { id: seed, seed, scen: C.LIST[i].id, table, T: LONG[t] }, was = { pl: pl + 1, rif, hints: !!hints };
    if (a.length === 13) return { game, was };
    // Рассадка лиги. Уровни соперников должны быть те, что сидят за этим столом: слабых за сильный стол не посадить
    const bots = split(get(a.slice(13, 18)), all(RIVALS, 16)), who = split(get(a.slice(18)), all(RIVALS, pool.length)); if (!bots || !who || new Set(who).size < RIVALS || game.T !== 8) return bad;
    const seats = bots.map(b => ({ lv: b % 4, style: Math.floor(b / 4) })); if (![levels(B.seats(table, 1).slice(1)), WAS[table]].includes(levels(seats))) return bad;
    return { game: { ...game, id: 'l' + seed, names: who.map(k => pool[k]), bots: [null, ...seats] }, was };
  }
  return { pack, read };
})();
if (typeof module !== 'undefined') module.exports = { Call };
