// --- Соперники считают в фоне и сдают решения раньше игрока -----------------------
let job = null;
function hush() { job?.stop(); job = null; }
function think() {
  if (!G || G.done || G.sealed) return;
  const g = G, t = G.S.t + 1, on = f => r => { if (G === g && G.S.t + 1 === t && !G.done) f(r); };
  job = Jobs.run('decide', { S: G.S, prev: last(), path: G.sc.seen(t), T: G.T, bots: G.bots, seed: G.seed, minds: G.minds });
  // если счёт сорвался, соперники повторяют прошлый ход: партия не должна встать
  job.promise.then(on(sealed), on(e => { console.error(e); sealed({ D: last().firms.map((f, i) => i === ME ? null : Brain.fit(G.S, i, f, G.sc.at(t))), minds: G.minds }); }));
}
function sealed(r) {
  G.sealed = r.D; G.minds = r.minds;
  if (G.hints) { G.survey = Game.survey({ S: G.S, D: r.D, table: G.table, seed: G.seed }); G.as = { ...G.survey }; }
  tuned = 0; if (G.script && G.hints && G.draft.p === G.script[G.S.t].p && strayed()) { tune(); fill(); }
  save(); desk(); if (tab === 'guess') pane();
  if (wait) { wait = false; close(); }
}

