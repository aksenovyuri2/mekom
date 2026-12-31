// --- Память: партия, партия дня и рейтинг пишутся в браузер сразу и в аккаунт следом ------
const kept = {}; // запас на случай, если браузер не даёт хранить данные
const holds = (() => { try { localStorage.setItem('mekometr.test', '1'); localStorage.removeItem('mekometr.test'); return true; } catch { return false; } })();
const mem = {
  get(k) { try { return JSON.parse(localStorage.getItem('mekometr.' + k)) ?? kept[k] ?? null; } catch { return kept[k] ?? null; } },
  put(k, v) { kept[k] = v; try { localStorage.setItem('mekometr.' + k, JSON.stringify(v)); } catch { /* остаётся kept */ } },
  set(k, v) { v = { ...v, at: Date.now() }; this.put(k, v); if (k !== 'form') cloud.push(k); }
};
const SLOTS = ['game', 'daily', 'league'], slot = g => ({ d: 'daily', l: 'league' })[String(g.id)[0]] || 'game'; // партия дня, партия лиги и их повторы лежат отдельно от обычной
const cloud = {
  ref: null, busy: {}, dirty: {}, timer: {}, lag: {}, old: false, wait: null, // wait: аккаунт прочитан или его нет
  push(k, ms = k === 'profile' ? 0 : 1200) { this.dirty[k] = true; clearTimeout(this.timer[k]); this.timer[k] = setTimeout(() => this.flush(k), ms); },
  slower(k) { return this.lag[k] = Math.min(6e4, (this.lag[k] || 2500) * 2); }, // нет связи: повторяем через 5, 10, 20 секунд и дальше раз в минуту
  // Без связи хранилище отвечает из кэша, в том числе «не найдено». sure: писать поверх такого ответа нельзя
  async read(k, sure) {
    const s = await this.ref(k).get(); if (s.metadata?.fromCache) { if (sure) throw new Error('нет связи'); this.old = true; }
    try { return s.exists ? JSON.parse(s.data().json) : null; } catch { return null; }
  },
  async flush(k) {
    if (!this.ref || this.busy[k] || !this.dirty[k]) return; this.busy[k] = true; this.dirty[k] = false; let ms;
    try {
      const c = await this.read(k, true), begun = k === 'league' && c?.kind === 'league' && !c.done && mem.get(k)?.done; if (begun) blend(await this.read('profile', true)); // какой сезон остался, решает профиль
      const v = mem.get(k); // другое устройство могло сыграть своё: рейтинг складываем, партию назад не откатываем
      if (k === 'profile') blend(c);
      if (k !== 'profile' && ahead(c, v)) { mem.put(k, c); sync(k, c); } else if (begun && spot(PROF.league, c) >= 0 && !counted(c)) { mem.put(k, c); if (!E('home').hidden) home(); } // законченной партией начатую не затираем
      else if (v) { const w = mem.get(k); await this.ref(k).set({ at: w.at || 0, json: JSON.stringify(w) }); }
      this.lag[k] = 0;
    } catch { this.dirty[k] = true; ms = this.slower(k); } // запись в браузере уже есть, в аккаунт положим, когда вернётся связь
    this.busy[k] = false; if (this.dirty[k]) this.push(k, ms);
  },
  async open() {
    try {
      const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      this.ref = k => db.doc(`data/users/${id}/${k}`); await this.pull();
    } catch { /* без аккаунта играем с памятью браузера */ }
  },
  async pull() { // забираем то, что новее нашего: на другом устройстве могли доиграть, бросить или начать
    this.old = false; clearTimeout(this.timer.pull); let got = [], p;
    try { [p, ...got] = await Promise.all(['profile', ...SLOTS].map(k => this.read(k))); } catch { this.old = true; }
    if (this.old) this.timer.pull = setTimeout(() => this.pull(), this.slower('pull')); else this.lag.pull = 0;
    if (blend(p)) this.dirty.profile = true;
    SLOTS.forEach((k, i) => { const g = got[i], mine = mem.get(k), a = g?.at || 0, b = mine?.at || 0; if (a > b && !ahead(mine, g) || ahead(g, mine)) { mem.put(k, g); sync(k, g); } else if (mine && (b > a || ahead(mine, g))) this.dirty[k] = true; });
    this.flushAll(); if (!E('home').hidden) home();
  },
  flushAll() { for (const k in this.dirty) this.flush(k); }
};

// Рейтинг = base + сумма delta по списку партий. Так партия, сыгранная или брошенная на двух устройствах, считается один раз.
// cut: до какого момента старые партии уже убраны из списка в base, gone: сколько их было и сколько побед
const blank = { v: 2, rating: Game.START, base: Game.START, cut: 0, gone: [0, 0], games: [], cup: 0, medals: [], daily: [], tutor: null, league: null }, KEEP = 40;
// Профиль приходит из браузера, из аккаунта и кодом из чужих рук, а потом попадает на страницу. Берём только известные поля
// нужного вида: числа в пределах, рынки и имена из своих списков. Негодную партию или сезон выбрасываем
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, when = x => int(x, 0, 1e14), list = (a, f, n = 1e3) => Array.isArray(a) ? a.slice(0, n).map(f).filter(Boolean) : [];
const known = id => Scenario.LIST.some(s => s.id === id), nums = (a, n, lim) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x) && Math.abs(x) <= lim);
const lgOf = x => Array.isArray(x) && int(x[0], 1, 1e4) && int(x[1], 1, League.GAMES) ? { lg: [x[0], x[1]] } : {};
function played(x) { // строка списка партий
  if (!x || !when(x.d) || !int(x.table, 0, 3) || !known(x.scen) || !int(x.T, 2, 12) || !int(x.pl, 1, N) || !int(x.delta, -99, 99)) return null;
  const id = int(x.id, -(2 ** 31), 2 ** 32) || typeof x.id === 'string' && /^[cdlo]\d{1,16}$/.test(x.id) ? x.id : 'o' + x.d;
  return { id, d: x.d, e: int(x.e, 1, 99) ? x.e : 1, seed: int(x.seed, -(2 ** 31), 2 ** 32) ? x.seed : 0, table: x.table, scen: x.scen, T: x.T, hints: x.hints !== false, cup: int(x.cup, 0, 2) ? x.cup : null, ...lgOf(x.lg), pl: x.pl, rif: Number.isFinite(x.rif) && Math.abs(x.rif) < 1e6 ? Math.round(x.rif) : null, delta: x.delta, ...(x.left ? { left: true } : {}) };
}
function season(s) {
  const L = League, res = r => r === null || r && when(r.d) && /^[1-8]{8}$/.test(r.pl) && new Set(r.pl).size === N && nums(r.rif, N, 1e6) && nums(r.c, N, 1e6) && nums(r.p, N, 1e4) && (r.rv == null || Array.isArray(r.rv) && r.rv.length === 3 && r.rv.every(x => nums(x, 3, 1e6)));
  if (!s || !int(s.no, 1, 1e4) || !int(s.seed, 0, 2 ** 32) || !int(s.table, 0, 3) || !when(s.d) || ![s.names, s.bots, s.mk, s.res].every(Array.isArray)) return null;
  if (s.names.length !== 7 || new Set(s.names).size !== 7 || !s.names.every(x => NAMES.includes(x)) || s.bots.length !== 7 || !s.bots.every(b => Array.isArray(b) && b.length === 2 && int(b[0], 0, 3) && int(b[1], 0, 3)) || s.mk.length !== L.GAMES || new Set(s.mk).size !== L.GAMES || !s.mk.every(known) || s.res.length !== L.GAMES || !s.res.every(res)) return null;
  return { no: s.no, seed: s.seed, table: s.table, ...(int(s.up, 1, 4) ? { up: s.up } : {}), d: s.d, names: [...s.names], bots: s.bots.map(b => [...b]), mk: [...s.mk], res: s.res.map(r => r && { d: r.d, pl: r.pl, rif: [...r.rif], c: [...r.c], p: [...r.p], ...(r.rv ? { rv: r.rv.map(x => [...x]) } : {}) }) };
}
function profile(p) {
  if (!p || !Array.isArray(p.games)) return { ...blank };
  const games = list(p.games, played), rating = Number.isFinite(p.rating) && Math.abs(p.rating) < 1e4 ? Math.round(p.rating) : blank.rating, old = !(p.v >= 2); // old: первая версия, рейтинг в ней остаётся
  return { v: 2, at: when(p.at) ? p.at : 0, rating, games, base: rating - M.sum(games, x => x.delta), cut: old ? games.length < KEEP ? 0 : games[games.length - 1].d - 1 : when(p.cut) ? p.cut : 0,
    gone: Array.isArray(p.gone) && p.gone.length === 2 && p.gone.every(x => int(x, 0, 1e6)) ? [...p.gone] : [0, 0], cup: int(p.cup, 0, 2) ? p.cup : 0,
    medals: list(p.medals, x => x && int(x.pl, 1, 3) && when(x.d) && { pl: x.pl, d: x.d, ...(/^l\d{1,16}$/.test(x.id) ? { id: x.id } : {}) }),
    daily: list(p.daily, x => x && int(x.no, 1, 1e5) && int(x.pl, 1, N) && Number.isFinite(x.rif) && Array.isArray(x.pos) && x.pos.length <= 12 && x.pos.every(y => int(y, 1, N)) && { no: x.no, d: when(x.d) ? x.d : 0, pl: x.pl, rif: Math.round(x.rif), pos: [...x.pos] }),
    tutor: p.tutor === 'on' || p.tutor === 'off' ? p.tutor : old && games.length ? 'off' : null, league: season(p.league) };
}
function trim(p) { while (p.games.length > KEEP) { const x = p.games.pop(); p.base += x.delta; p.cut = x.d; p.gone = [p.gone[0] + 1, p.gone[1] + (x.pl === 1)]; } p.rating = p.base + M.sum(p.games, x => x.delta); return p; }
function join(a, b) { // повторы по id, побеждает ранняя запись
  const old = p => p.games.length ? p.games[p.games.length - 1].d : Infinity, n = (a.at || 0) >= (b.at || 0) ? a : b, m = a.cut !== b.cut ? (a.cut > b.cut ? a : b) : old(a) <= old(b) ? a : b;
  const uniq = (L, id) => L.sort((x, y) => x.d - y.d).filter((x, i, z) => z.findIndex(y => y[id] === x[id]) === i).reverse();
  return trim({ ...n, base: m.base, cut: m.cut, gone: m.gone, games: uniq([...a.games, ...b.games].filter(x => x.d > m.cut), 'id'), medals: [...a.medals, ...b.medals].sort((x, y) => x.d - y.d).filter((x, i, z) => z.findIndex(y => (y.id ?? y.d) === (x.id ?? x.d)) === i), daily: uniq([...a.daily, ...b.daily], 'no'), tutor: a.tutor || b.tutor, league: League.join(a.league, b.league) });
}
const clean = p => { try { return profile(p); } catch { return null; } };
let PROF; { const p = mem.get('profile'); PROF = clean(p); if (!PROF || p?.v > 2) mem.put('profile.' + (PROF ? 'v' + p.v : 'bad'), p); PROF = PROF || { ...blank }; } // запись более новой игры и негодную не теряем
const same = (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i].id && x.d === b[i].d);
function blend(p) { // сводим с записью из аккаунта или другой вкладки. true: у нас есть то, чего там нет
  if (!p || !Array.isArray(p.games)) return PROF.games.length > 0;
  const q = clean(p); if (!q) return true; PROF = join(PROF, q); mem.put('profile', PROF); return !same(PROF.games, q.games) || JSON.stringify(PROF.league) !== JSON.stringify(q.league);
}
const counted = g => g.kind !== 'repeat' && PROF.games.some(x => x.id === g.id);
// Партия g в список и в рейтинг, f правит остальной профиль. Второй раз та же партия не считается
function note(g, x, f) {
  blend(mem.get('profile')); if (counted(g)) return false;
  PROF.games = [{ id: g.id, d: Date.now(), e: g.e, seed: g.seed, table: g.table, scen: g.scen, T: g.T, hints: g.hints, cup: g.cup, ...(g.lg ? { lg: g.lg } : {}), ...x }, ...PROF.games]; f?.(); PROF.tutor = 'off'; trim(PROF);
  mem.set('profile', PROF); PROF = mem.get('profile'); return true;
}

let G = null, tab = 'sum', view = null, wait = false, shut = 0, late = '', saveT = 0; // shut: когда закрыли период, late: что отправили часы, saveT: черновик ещё не записан
const KEYS = ['e', 'id', 'born', 'kind', 'lg', 'auto', 'seed', 'table', 'scen', 'T', 'timer', 'till', 'hints', 'cup', 'name', 'names', 'bots', 'moves', 'sealed', 'minds', 'survey', 'as', 'draft', 'fc', 'script', 'was', 'from', 'call', 'done', 'result', 'review'];
const pack = () => { const o = { v: 2 }; for (const k of KEYS) o[k] = G[k] ?? null; return o; };
const save = () => { clearTimeout(saveT); saveT = 0; mem.set(slot(G), pack()); };
// Та же попытка той же партии (born: когда её начали), но сыгранная дальше
const ahead = (a, b) => a && b && a.id === b.id && (a.born ?? 0) === (b.born ?? 0) && Array.isArray(a.moves) && Array.isArray(b.moves) && (a.moves.length > b.moves.length || !!a.done && !b.done);
function unpack(o) {
  if (o && o.v === 1) o = { ...o, v: 2, e: 1, id: o.seed, kind: o.cup != null ? 'cup' : 'free', minds: null, fc: [], till: o.timer ? Date.now() + (o.left ?? o.timer * 60) * 1000 : 0 };
  if (!o || o.v !== 2 || ![o.moves, o.names, o.bots].every(Array.isArray) || !TABLES[o.table] || !(o.T >= 2 && o.T <= 12) || o.cup != null && !CUP[o.cup] || !(o.draft && 'p' in o.draft) || o.done && !o.result) return null;
  try {
    const g = { ...o, sc: Scenario.build(o.scen, o.T, o.seed, o.e) }, z = M.start(N);
    g.S = z.S; g.hist = [z.R]; g.snaps = [];
    o.moves.forEach((D, i) => { g.snaps.push(clone(g.S)); g.hist.push(M.step(g.S, D, g.sc.real[i + 1])); });
    return g;
  } catch { return null; } // испорченную запись не открываем
}
const last = () => G.hist[G.hist.length - 1];

// Слот k записали в другой вкладке или на другом устройстве. Черновик того же хода не трогаем, иначе показываем то, что записано
function sync(k, o) {
  if (!G || slot(G) !== k || o && o.id === G.id && o.kind === G.kind && o.moves?.length === G.moves.length && !o.done === !G.done) return;
  hush(); wait = false; G = o && o.id === G.id ? unpack(o) : null;
  if (!G) show('home'); else if (G.done || G.auto) show('final'); else { show('game'); think(); }
}
addEventListener('storage', e => {
  const k = (e.key || '').replace('mekometr.', '');
  if (k === 'profile') blend(mem.get(k)); else if (SLOTS.includes(k)) sync(k, mem.get(k)); else return;
  if (!E('home').hidden) home();
});
addEventListener('visibilitychange', () => { if (!cloud.ref) return; if (document.hidden) cloud.flushAll(); else cloud.pull().catch(() => {}); });

