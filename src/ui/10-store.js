// --- Память: партия и рейтинг пишутся в браузер сразу и в аккаунт следом ------
const kept = {}; // запас на случай, если браузер не даёт хранить данные
const mem = {
  get(k) { try { return JSON.parse(localStorage.getItem('mekometr.' + k)) ?? kept[k] ?? null; } catch { return kept[k] ?? null; } },
  put(k, v) { kept[k] = v; try { localStorage.setItem('mekometr.' + k, JSON.stringify(v)); } catch { /* остаётся kept */ } },
  set(k, v) { v = { ...v, at: Date.now() }; this.put(k, v); if (k !== 'form') cloud.push(k); }
};
const cloud = {
  ref: null, busy: {}, dirty: {}, timer: {},
  push(k) { this.dirty[k] = true; clearTimeout(this.timer[k]); this.timer[k] = setTimeout(() => this.flush(k), k === 'game' ? 1200 : 0); },
  async flush(k) {
    if (!this.ref || this.busy[k] || !this.dirty[k]) return; this.busy[k] = true; this.dirty[k] = false;
    try { const v = mem.get(k); if (v) await this.ref(k).set({ at: v.at || 0, json: JSON.stringify(v) }); } catch { /* запись в браузере уже есть */ }
    this.busy[k] = false; if (this.dirty[k]) this.push(k);
  },
  async open() {
    try {
      const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const ref = k => db.doc(`data/users/${id}/${k}`), got = await Promise.all(['profile', 'game'].map(k => ref(k).get()));
      const [p, g] = got.map(s => { try { return s.exists ? JSON.parse(s.data().json) : null; } catch { return null; } });
      if (p && Array.isArray(p.games)) { // партии с двух устройств складываем, рейтинг берём из более свежей записи
        const old = PROF, all = [...p.games, ...old.games].filter((x, i, a) => a.findIndex(y => y.d === x.d) === i).sort((a, b) => b.d - a.d).slice(0, 40), n = (p.at || 0) >= (old.at || 0) ? p : old;
        PROF = { ...blank, ...n, games: all }; mem.put('profile', PROF); if (all.length > p.games.length) this.dirty.profile = true;
      } else if (PROF.games.length) this.dirty.profile = true;
      const mine = mem.get('game'); if (g && !G && (g.at || 0) > (mine?.at || 0)) mem.put('game', g); else if (mine && (mine.at || 0) > (g?.at || 0)) this.dirty.game = true;
      this.ref = ref; for (const k in this.dirty) this.flush(k); if (!E('home').hidden) home();
    } catch { /* без аккаунта играем с памятью браузера */ }
  }
};
const blank = { rating: 1000, games: [], cup: 0, medals: [] };
let PROF = { ...blank, ...(mem.get('profile') || {}) };
let G = null, tab = 'sum', view = null, wait = false, shut = 0, late = ''; // shut: когда закрыли период, late: что отправили часы

const pack = () => G && { v: 1, seed: G.seed, name: G.name, names: G.names, table: G.table, scen: G.scen, T: G.T, timer: G.timer, till: G.till, hints: G.hints, cup: G.cup, bots: G.bots, moves: G.moves, sealed: G.sealed, pub: G.pub, own: G.own, survey: G.survey, draft: G.draft, as: G.as, done: G.done, result: G.result };
const save = () => { mem.set('game', pack()); };
function unpack(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.moves)) return null;
  const g = { ...o, sc: Scenario.build(o.scen, o.T, o.seed) }, z = M.start(N);
  if (o.timer && o.till == null) g.till = Date.now() + (o.left ?? o.timer * 60) * 1000; // раньше хранился остаток
  g.S = z.S; g.hist = [z.R]; g.snaps = [];
  o.moves.forEach((D, i) => { g.snaps.push(clone(g.S)); g.hist.push(M.step(g.S, D, g.sc.real[i + 1])); });
  return g;
}

