// --- Повторить с начала или переиграть с периода: тот же рынок и соперники. В рейтинг не идёт ----
// was это всегда первая, зачётная игра, сколько бы раз партию ни переигрывали
const encore = g => ({ seed: g.seed, id: g.id, kind: 'repeat', lg: g.lg, names: g.names, bots: g.bots, name: g.name, table: g.table, scen: g.scen, T: g.T, timer: 0, hints: g.hints, script: g.moves.map(D => D[ME]), was: g.was || { pl: ranks(last()).p[ME], rif: Math.round(last().firms[ME].rif) } });
function again() { calm(); begin(encore(G)); }
// Периоды до k закрыты как были. Память ботов к его началу в записи не лежит: они ещё раз думают над теми же периодами и приходят к тем же ходам
async function recall(g, k, tick) {
  const z = M.start(N); let prev = z.R, minds = null;
  for (let t = 1; t < k; t++) {
    const r = await Jobs.run('decide', { S: z.S, prev, path: g.sc.seen(t), T: g.T, bots: g.bots, seed: g.seed, minds }, x => tick((t - 1 + x) / (k - 1))).promise;
    minds = r.minds; prev = M.step(z.S, g.moves[t - 1], g.sc.real[t]); tick(t / (k - 1));
  }
  return minds;
}
function back(k) {
  const g = G; calm(); scrollTo(0, 0);
  recall(g, k, waiting(() => `Расставляем фирмы на период ${k}`)).then(minds => { if (G === g && !E('final').hidden) begin({ ...encore(g), from: k, moves: g.moves.slice(0, k - 1), fc: g.fc.slice(0, k - 1), minds }); }, e => { console.error(e); if (G === g) final(); });
}
// Пока игрок ничего не менял, на шкалах прежние числа. После первой правки фабрика другая, и они уже не подходят:
// держим прежнюю загрузку, а цену ставим по прогнозу. Замер на 40 партиях с одним исправленным периодом: с прежними числами итог падал в 29, так растёт во всех
const strayed = () => G.moves.some((D, i) => DEC.some(({ k }) => D[ME][k] !== G.script[i][k]));
function tune() { let b = G.draft.p, v = -Infinity; for (let p = 5; p <= 200; p++) { const x = guess({ ...G.draft, p }).profit; if (x > v) { v = x; b = p; } } G.draft.p = b; tuned = b; }
// Прошлое решение периода. На него может не хватить денег или мощности, тогда режем инвестиции, потом остальное
function replay() {
  const f = G.S.firms[ME], P = G.sc.at(G.S.t + 1), d = { ...G.script[G.S.t] };
  if (strayed()) { let K = M.REF.K; for (let i = 0; i < G.S.t; i++) K += G.script[i].c - P.dep * K; d.q = Math.round(d.q / K * f.K); }
  d.q = Math.min(d.q, Math.floor(M.size(f.K)));
  const { ok, need, hard } = Game.can(f, d, P); if (ok) return d;
  const x = { ...d, c: Math.max(0, Math.floor(d.c - need + hard)) }; return lessen(d, Game.can(f, x, P).ok ? x : Brain.fit(G.S, ME, x, P));
}

