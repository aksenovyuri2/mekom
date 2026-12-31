// Партии первой версии (v:1): те же рынки и те же числа, что в опубликованной игре, и доигрываются до конца.
// Эталон old.json снят с коммита b68e799: node test/old.test.js --make <папка с той версией>
const fs = require('fs'), path = require('path'), file = path.join(__dirname, 'old.json'), hash = x => require('crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const LEN = [6, 8, 10, 12], SEEDS = 30, places = R => R.firms.map(f => R.firms.filter(x => x.rif > f.rif).length + 1);
// Рынок и партия со случайными и крайними ходами: отпечаток всех чисел отчёта
function print({ M, B, C }, id, T, build) {
  const all = [];
  for (let g = 0; g < SEEDS; g++) {
    const seed = g * 104729 + T, sc = build(id, T, seed), S = M.start(8).S, R = B.rng(seed), any = (...a) => a[Math.floor(R() * a.length)], upTo = x => Math.floor(R() * x);
    all.push([sc.plan, sc.real, sc.w, LEN.map(t => t <= T && sc.seen(t))]);
    for (let t = 1; t <= T; t++) { const x = M.step(S, S.firms.map(f => ({ p: any(1, 200, 30, 20 + upTo(60)), q: any(0, Math.floor(f.K / 40), upTo(f.K / 40)), m: any(0, 5e4, upTo(9e3)), c: any(0, 5e4, upTo(9e3)), r: any(0, upTo(9e3)) })), sc.real[t]); all.push(x.firms.map(f => [f.orders, f.profit, f.net, f.rif, f.parts])); }
  }
  return hash(all);
}
function replay({ M }, sc, moves) { const { S, R } = M.start(8), hist = [R]; moves.forEach((D, i) => hist.push(M.step(S, D, sc.real[i + 1]))); return { S, hist }; }

if (process.argv[2] === '--make') {
  const src = process.argv[3] + '/src/', L = { M: require(src + 'model.js').Model, B: require(src + 'brain.js').Brain, C: require(src + 'scenario.js').Scenario }, saves = JSON.parse(fs.readFileSync(process.argv[4]));
  const marks = {}; for (const s of L.C.LIST) for (const T of LEN) marks[s.id + ' ' + T] = print(L, s.id, T, L.C.build);
  for (const s of saves) s.want = replay(L, L.C.build(s.scen, s.T, s.seed), s.moves).hist.map(R => R.firms.map(f => [f.rif, f.profit]));
  fs.writeFileSync(file, JSON.stringify({ marks, saves }) + '\n'); console.log('записано', file);
} else {
  const { M, B, C, V, ok, finite, same } = require('./check.js'), { marks, saves } = JSON.parse(fs.readFileSync(file)), L = { M, B, C };
  for (const e of [undefined, 1]) { const bad = Object.keys(marks).filter(k => { const [id, T] = k.split(' '); return print(L, id, +T, (a, b, c) => C.build(a, b, c, e)) !== marks[k]; }); ok(!bad.length, `рынки и отчёты как в опубликованной версии, e ${e}: ${Object.keys(marks).length * SEEDS} партий${bad.length ? ', расходятся ' + bad.join(', ') : ''}`); }
  for (const s of saves) {
    const sc = C.build(s.scen, s.T, s.seed), { S, hist } = replay(L, sc, s.moves), n = s.moves.length; let minds = null, sealed = s.sealed; const moves = [...s.moves];
    ok(!sc.news.length && same(hist.map(R => R.firms.map(f => [f.rif, f.profit])), s.want), `сохранение ${n} из ${s.T} периодов: РИФ и прибыль те же, РИФ игрока ${Math.round(hist[n].firms[0].rif)}`);
    if (s.result) ok(places(hist[n])[0] === s.result.pl, `итоговое место то же: ${s.result.pl}`);
    for (let t = n + 1; t <= s.T; t++) {
      if (!sealed) { const out = B.decide({ S, prev: hist[t - 1], path: sc.seen(t), T: s.T, bots: s.bots, seed: s.seed, minds }); sealed = out.D; minds = out.minds; }
      const D = [B.fit(S, 0, { p: 45, q: S.firms[0].K / 40 * .85, m: 3000, c: 3000, r: 1000 }, sc.at(t)), ...sealed.slice(1)]; moves.push(D); hist.push(M.step(S, D, sc.real[t])); sealed = null;
    }
    const r = V.run({ scen: s.scen, T: s.T, seed: s.seed, moves }); ok(hist.length === s.T + 1 && finite(hist) && r.V[s.T] === hist[s.T].firms[0].rif, `доигрывается до периода ${s.T} с новыми ботами, разбор есть`);
  }
}
