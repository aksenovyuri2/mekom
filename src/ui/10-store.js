// --- Память: партия, партия дня и рейтинг пишутся в браузер сразу и в аккаунт следом ------
const kept = {}; // запас на случай, если браузер не даёт хранить данные
const mem = {
  get(k) { try { return JSON.parse(localStorage.getItem('mekometr.' + k)) ?? kept[k] ?? null; } catch { return kept[k] ?? null; } },
  put(k, v) { kept[k] = v; try { localStorage.setItem('mekometr.' + k, JSON.stringify(v)); } catch { /* остаётся kept */ } },
  set(k, v) { v = { ...v, at: Date.now() }; this.put(k, v); if (k !== 'form') cloud.push(k); }
};
const cloud = {
  ref: null, busy: {}, dirty: {}, timer: {}, wait: null, // wait: аккаунт прочитан или его нет
  push(k) { this.dirty[k] = true; clearTimeout(this.timer[k]); this.timer[k] = setTimeout(() => this.flush(k), k === 'profile' ? 0 : 1200); },
  // Без связи хранилище отвечает из кэша, в том числе «не найдено». sure: писать поверх такого ответа нельзя
  async read(k, sure) { const s = await this.ref(k).get(); if (s.metadata?.fromCache) { if (sure) throw new Error('нет связи'); this.old = true; } try { return s.exists ? JSON.parse(s.data().json) : null; } catch { return null; } },
  async flush(k) {
    if (!this.ref || this.busy[k] || !this.dirty[k]) return; this.busy[k] = true; this.dirty[k] = false;
    try {
      const c = await this.read(k, true), v = mem.get(k); // другое устройство могло сыграть своё: рейтинг складываем, партию назад не откатываем
      if (k === 'profile') blend(c);
      if (k !== 'profile' && ahead(c, v)) { mem.put(k, c); sync(k, c); } else if (v) { const w = mem.get(k); await this.ref(k).set({ at: w.at || 0, json: JSON.stringify(w) }); }
    } catch { // запись в браузере уже есть, в аккаунт попробуем ещё раз
      this.busy[k] = false; this.dirty[k] = true; clearTimeout(this.timer[k]); this.timer[k] = setTimeout(() => this.flush(k), 5000); return;
    }
    this.busy[k] = false; if (this.dirty[k]) this.push(k);
  },
  async open() {
    try {
      const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      this.ref = k => db.doc(`data/users/${id}/${k}`); await this.pull();
    } catch { /* без аккаунта играем с памятью браузера */ }
  },
  async pull() { // забираем то, что новее нашего: на другом устройстве могли доиграть, бросить или начать
    const [p, ...got] = await Promise.all(['profile', 'game', 'daily'].map(k => this.read(k)));
    if (blend(p)) this.dirty.profile = true;
    ['game', 'daily'].forEach((k, i) => { const g = got[i], mine = mem.get(k), a = g?.at || 0, b = mine?.at || 0; if (a > b && !ahead(mine, g) || ahead(g, mine)) { mem.put(k, g); sync(k, g); } else if (mine && (b > a || ahead(mine, g))) this.dirty[k] = true; });
    if (this.old) { this.old = false; setTimeout(() => this.pull().catch(() => {}), 5000); }
    this.flushAll(); if (!E('home').hidden) home();
  },
  flushAll() { for (const k in this.dirty) this.flush(k); }
};

// Рейтинг = base + сумма delta по списку партий. Так партия, сыгранная или брошенная на двух устройствах, считается один раз.
// cut: до какого момента старые партии уже убраны из списка в base, gone: сколько их было и сколько побед
const blank = { v: 2, rating: Game.START, base: Game.START, cut: 0, gone: [0, 0], games: [], cup: 0, medals: [], daily: [], tutor: null }, KEEP = 40;
function profile(p) { // испорченные и чужие поля заменяем пустыми, чтобы запись не ломала страницу
  if (!p || !Array.isArray(p.games)) return { ...blank };
  const fin = Number.isFinite, list = (a, f) => Array.isArray(a) ? a.filter(x => x && f(x)) : [];
  const games = list(p.games, x => fin(x.d) && fin(x.delta) && fin(x.pl) && fin(x.T) && TABLES[x.table] && Scenario.LIST.some(s => s.id === x.scen)).map(x => ({ ...x, id: /^[a-z]?-?\d+$/.test(x.id) ? x.id : 'o' + x.d, rif: fin(x.rif) ? x.rif : null, cup: CUP[x.cup] ? x.cup : null })), rating = fin(p.rating) ? p.rating : blank.rating, base = rating - M.sum(games, x => x.delta);
  const q = { ...blank, ...p, rating, games, base: fin(p.base) ? p.base : base, cut: fin(p.cut) ? p.cut : 0, gone: Array.isArray(p.gone) && p.gone.length === 2 && p.gone.every(fin) ? p.gone : blank.gone, cup: CUP[p.cup] ? p.cup : 0, medals: list(p.medals, x => [1, 2, 3].includes(x.pl)), daily: list(p.daily, x => fin(x.no) && fin(x.pl) && Array.isArray(x.pos)), tutor: p.tutor === 'on' || p.tutor === 'off' ? p.tutor : null };
  return p.v >= 2 ? q : { ...q, v: 2, base, cut: games.length < KEEP ? 0 : games[games.length - 1].d - 1, tutor: games.length ? 'off' : null }; // первая версия: рейтинг остаётся, номера партий по дате
}
function trim(p) { while (p.games.length > KEEP) { const x = p.games.pop(); p.base += x.delta; p.cut = x.d; p.gone = [p.gone[0] + 1, p.gone[1] + (x.pl === 1)]; } p.rating = p.base + M.sum(p.games, x => x.delta); return p; }
function join(a, b) { // повторы по id, побеждает ранняя запись
  const old = p => p.games.length ? p.games[p.games.length - 1].d : Infinity, n = (a.at || 0) >= (b.at || 0) ? a : b, m = a.cut !== b.cut ? (a.cut > b.cut ? a : b) : old(a) <= old(b) ? a : b;
  const uniq = (L, id) => L.sort((x, y) => x.d - y.d).filter((x, i, z) => z.findIndex(y => y[id] === x[id]) === i).reverse();
  return trim({ ...n, base: m.base, cut: m.cut, gone: m.gone, games: uniq([...a.games, ...b.games].filter(x => x.d > m.cut), 'id'), medals: uniq([...a.medals, ...b.medals], 'd').reverse(), daily: uniq([...a.daily, ...b.daily], 'no'), tutor: a.tutor || b.tutor });
}
let PROF = profile(mem.get('profile'));
const same = (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i].id && x.d === b[i].d);
function blend(p) { // сводим с записью из аккаунта или другой вкладки. true: у нас есть то, чего там нет
  if (!p || !Array.isArray(p.games)) return PROF.games.length > 0;
  const q = profile(p); PROF = join(PROF, q); mem.put('profile', PROF); return !same(PROF.games, q.games);
}
const counted = g => g.kind !== 'repeat' && PROF.games.some(x => x.id === g.id);
// Партия g в список и в рейтинг, f правит остальной профиль. Второй раз та же партия не считается
function note(g, x, f) {
  blend(mem.get('profile')); if (counted(g)) return false;
  PROF.games = [{ id: g.id, d: Date.now(), e: g.e, seed: g.seed, table: g.table, scen: g.scen, T: g.T, hints: g.hints, cup: g.cup, ...x }, ...PROF.games]; f?.(); PROF.tutor = 'off'; trim(PROF);
  mem.set('profile', PROF); PROF = mem.get('profile'); return true;
}

let G = null, tab = 'sum', view = null, wait = false, shut = 0, late = '', saveT = 0; // shut: когда закрыли период, late: что отправили часы, saveT: черновик ещё не записан
const KEYS = ['e', 'id', 'born', 'kind', 'seed', 'table', 'scen', 'T', 'timer', 'till', 'hints', 'cup', 'name', 'names', 'bots', 'moves', 'sealed', 'minds', 'survey', 'as', 'draft', 'fc', 'script', 'was', 'done', 'result', 'review'];
const pack = () => { const o = { v: 2 }; for (const k of KEYS) o[k] = G[k] ?? null; return o; };
const slot = g => String(g.id)[0] === 'd' ? 'daily' : 'game'; // партия дня и её повтор лежат отдельно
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
  if (G) { show(G.done ? 'final' : 'game'); think(); } else show('home');
}
addEventListener('storage', e => {
  const k = (e.key || '').replace('mekometr.', '');
  if (k === 'profile') blend(mem.get(k)); else if (k === 'game' || k === 'daily') sync(k, mem.get(k)); else return;
  if (!E('home').hidden) home();
});
addEventListener('visibilitychange', () => { if (!cloud.ref) return; if (document.hidden) cloud.flushAll(); else cloud.pull().catch(() => {}); });

