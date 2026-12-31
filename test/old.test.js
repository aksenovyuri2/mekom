// Партии прошлых выпусков: те же рынки и те же числа, что были в опубликованной игре, и доигрываются до конца.
// Эталон old.json. Записи v:1 сняты с коммита b68e799, партии с e: 2 с первого выпуска, bd6e44f:
// node test/old.test.js --make <папка b68e799> <файл с сохранениями v:1>, потом --make2 <папка bd6e44f>. С e: 3 со второго, 6d08143: --make3 <папка>
const fs = require('fs'), path = require('path'), file = path.join(__dirname, 'old.json'), hash = x => require('crypto').createHash('sha256').update(JSON.stringify(x, (k, v) => k === 'cS' || k === 'c0' ? undefined : v)).digest('hex').slice(0, 16);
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

// Партии, брошенные в середине: соперники уже сдали следующий ход, память ботов на месте
function cut({ M, B, C }, e, list) {
  return list.map(([scen, table, seed, n]) => { const T = 8, sc = C.build(scen, T, seed, e), { S, R } = M.start(8), bots = B.seats(table, seed), moves = [], hist = [R]; let minds = null, sealed = null;
    for (let t = 1; t <= n + 1; t++) { const x = B.decide({ S, prev: hist[t - 1], path: sc.seen(t), T, bots, seed, minds }); minds = x.minds; if (t > n) { sealed = x.D; break; } const D = [B.fit(S, 0, { p: 48, q: S.firms[0].K / 40 * .85, m: 3000, c: 8000, r: 4000 }, sc.at(t)), ...x.D.slice(1)]; moves.push(D); hist.push(M.step(S, D, sc.real[t])); }
    return { v: 2, e, seed, table, scen, T, bots, moves, sealed, minds, want: hist.map(R => R.firms.map(f => [f.rif, f.profit])) }; });
}

if (process.argv[2] === '--make') {
  const src = process.argv[3] + '/src/', L = { M: require(src + 'model.js').Model, B: require(src + 'brain.js').Brain, C: require(src + 'scenario.js').Scenario }, saves = JSON.parse(fs.readFileSync(process.argv[4]));
  const marks = {}; for (const s of L.C.LIST) for (const T of LEN) marks[s.id + ' ' + T] = print(L, s.id, T, L.C.build);
  for (const s of saves) s.want = replay(L, L.C.build(s.scen, s.T, s.seed), s.moves).hist.map(R => R.firms.map(f => [f.rif, f.profit]));
  fs.writeFileSync(file, JSON.stringify({ marks, saves }) + '\n'); console.log('записано', file);
} else if (process.argv[2] === '--make2') { // первый выпуск: отпечатки рынков с новостями и три партии, брошенные в середине, с памятью ботов
  const src = process.argv[3] + '/src/', L = { M: require(src + 'model.js').Model, B: require(src + 'brain.js').Brain, C: require(src + 'scenario.js').Scenario }, old = JSON.parse(fs.readFileSync(file)), marks2 = {}, saves2 = [];
  for (const s of L.C.LIST) for (const T of LEN) marks2[s.id + ' ' + T] = print(L, s.id, T, (a, b, c) => L.C.build(a, b, c, 2));
  saves2.push(...cut(L, 2, [['boom', 1, 4101, 4], ['fog', 2, 4202, 5], ['tech', 3, 4303, 3]]));
  fs.writeFileSync(file, JSON.stringify({ ...old, marks2, saves2 }) + '\n'); console.log('записано', file);
} else if (process.argv[2] === '--make3') { // второй выпуск: рынки те же, боты другие, поэтому только партии
  const src = process.argv[3] + '/src/', L = { M: require(src + 'model.js').Model, B: require(src + 'brain.js').Brain, C: require(src + 'scenario.js').Scenario }, old = JSON.parse(fs.readFileSync(file));
  fs.writeFileSync(file, JSON.stringify({ ...old, saves3: cut(L, 3, [['brands', 1, 5101, 4], ['fog', 2, 5202, 5], ['tight', 3, 5303, 3]]) }) + '\n'); console.log('записано', file);
} else {
  const { M, B, C, G, V, ok, finite, same } = require('./check.js'), { marks, saves, marks2, saves2, saves3 } = JSON.parse(fs.readFileSync(file)), L = { M, B, C };
  const check = (name, marks, build) => { const bad = Object.keys(marks).filter(k => { const [id, T] = k.split(' '); return print(L, id, +T, build) !== marks[k]; }); ok(!bad.length, `${name}: ${Object.keys(marks).length * SEEDS} партий${bad.length ? ', расходятся ' + bad.join(', ') : ''}`); };
  for (const e of [undefined, 1]) check(`рынки и отчёты как в самой первой версии, e ${e}`, marks, (a, b, c) => C.build(a, b, c, e));
  check('рынки, новости и отчёты как в первом выпуске, e 2', marks2, (a, b, c) => C.build(a, b, c, 2));
  ok(C.LIST.every(s => LEN.every(T => same(JSON.stringify(C.build(s.id, T, 99, 3)).replaceAll('"e":3', '"e":2'), JSON.stringify(C.build(s.id, T, 99, 2))))), 'у второго выпуска, e 3, рынки и новости те же, что у первого');
  ok(C.LIST.every(s => C.build(s.id, 8, 99, 3).plan.every(P => P.cS === 15 && P.c0 === 3)), 'себестоимость на прежних рынках прежняя: 15 и 3');
  for (const s of [...saves, ...saves2, ...saves3]) {
    const e = s.e, sc = C.build(s.scen, s.T, s.seed, e), { S, hist } = replay(L, sc, s.moves), n = s.moves.length, name = ['v:1', , 'первый выпуск', 'второй выпуск'][e || 0]; let minds = s.minds ?? null, sealed = s.sealed; const moves = [...s.moves];
    ok(!!sc.news.length === !!e && same(hist.map(R => R.firms.map(f => [f.rif, f.profit])), s.want), `${name}, «${sc.s.name}», ${n} из ${s.T} периодов: РИФ и прибыль те же, РИФ игрока ${Math.round(hist[n].firms[0].rif)}`);
    if (s.result) ok(places(hist[n])[0] === s.result.pl, `итоговое место то же: ${s.result.pl}`);
    for (let t = n + 1; t <= s.T; t++) {
      if (!sealed) { const out = B.decide({ S, prev: hist[t - 1], path: sc.seen(t), T: s.T, bots: s.bots, seed: s.seed, minds }); sealed = out.D; minds = out.minds; }
      const D = [B.fit(S, 0, { p: 45, q: S.firms[0].K / 40 * .85, m: 3000, c: 3000, r: 1000 }, sc.at(t)), ...sealed.slice(1)]; moves.push(D); hist.push(M.step(S, D, sc.real[t])); sealed = null;
    }
    const r = V.run({ scen: s.scen, T: s.T, seed: s.seed, e, moves }); ok(hist.length === s.T + 1 && finite(hist) && r.V[s.T] === hist[s.T].firms[0].rif, `доигрывается до периода ${s.T} с нынешними ботами, разбор есть`);
  }
}
