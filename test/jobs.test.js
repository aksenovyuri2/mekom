// Фоновый счёт: ответ тот же, что у прямого вызова, и в отдельном потоке, и на странице; обрыв, ошибки, запасной путь
const fs = require('fs'), path = require('path'), threads = require('worker_threads'), { resolveObjectURL } = require('buffer');
const { M, B, C, G, V, ok, clone, same, play } = require('./check.js'), src = f => path.join(__dirname, '../src', f + '.js'), wait = ms => new Promise(r => setTimeout(r, ms));
// Ядро страницы: те же файлы в том же порядке, что в build.py
const core = ['model', 'brain', 'scenario', 'game', 'league', 'call', 'review', 'jobs'].map(f => fs.readFileSync(src(f), 'utf8').split('\n').filter(l => !l.startsWith('if (typeof module')).join('\n')).join('\n').replace(/typeof (\w+) !== 'undefined' \? \1 : require\([^)]*\)\.\1/g, '$1');
// Worker браузера поверх потоков Node
let made = 0, alive = 0, over = false; const threadsAll = [];
class Thread {
  constructor(url) {
    this.wait = []; made++; alive++; threadsAll.push(this);
    resolveObjectURL(url).text().then(code => { if (this.dead) return;
      this.w = new threads.Worker("const { parentPort: port } = require('worker_threads'), postMessage = x => port.postMessage(x); let onmessage; port.on('message', data => onmessage({ data }));" + code, { eval: true });
      this.w.on('message', data => this.dead || this.onmessage({ data })); this.w.on('error', e => this.dead || this.onerror(e)); this.wait.forEach(x => this.w.postMessage(x)); });
  }
  postMessage(x) { if (this.w) this.w.postMessage(x); else this.wait.push(x); }
  terminate() { if (!this.dead) alive--; this.dead = true; if (this.w) this.w.terminate(); }
}
// Свежий Jobs, как на только что открытой странице. W: каким будет Worker
function open(W, text = core) { delete require.cache[require.resolve(src('jobs'))]; if (W) globalThis.Worker = W; else delete globalThis.Worker; globalThis.document = { getElementById: () => ({ textContent: text }) }; made = alive = 0; return require(src('jobs')).Jobs; }

process.on('exit', () => { if (!over) ok(false, 'проверка фонового счёта не дошла до конца'); });
(async () => {
  const g = play({ scen: 'boom', seed: 77, table: 2 }), z = M.start(8), move = { S: z.S, prev: z.R, path: g.sc.seen(1), T: 8, bots: B.seats(3, 77), seed: 77, minds: null }, game = { scen: 'boom', T: 8, seed: 77, e: G.E, moves: g.moves };
  const half = { scen: 'boom', T: 8, seed: 77, e: G.E, bots: g.bots, moves: g.moves.slice(0, 5), sealed: null, minds: g.minds[4], draft: g.moves[4][0] }, walk = x => { const s = G.autoSteps(x); let r; while (!(r = s.next()).done); return r.value; };
  const want = { decide: B.decide(move), auto: walk(half), review: V.run(game) }, input = { decide: move, auto: half, review: game }, kinds = Object.keys(input), was = JSON.stringify(input);
  ok(same(want.decide, B.decide(clone(move))) && same(want.review, V.run(clone(game))), 'прямой вызов повторяется и после JSON');
  for (const [name, W] of [['на странице', null], ['в отдельном потоке', Thread]]) {
    // Доигрывание за столом послабее кончается за несколько миллисекунд, делений у него может не быть. За гроссмейстерами их проверяет auto.test.js
    const J = open(W), x = { decide: [], auto: [], review: [] }, all = on => Promise.all(kinds.map(k => J.run(k, input[k], on && (v => x[k].push(v))).promise));
    const pause = async f => { let gap = 0, last = Date.now(); const iv = setInterval(() => { gap = Math.max(gap, Date.now() - last); last = Date.now(); }, 1), got = await f(); clearInterval(iv); return [gap, got]; };
    // Занятый сервер сам останавливает страницу на полсекунды, поэтому плохой замер один раз повторяем
    let [gap, got] = await pause(() => all(true)); if (gap >= 150) gap = Math.min(gap, (await pause(() => all()))[0]);
    ok(kinds.every((k, i) => same(got[i], want[k])), `${name}: ответы те же, что у прямого вызова: ${kinds.join(', ')}`); ok(kinds.every(k => x[k].length >= (k === 'auto' ? 0 : 6) && x[k].every((y, i) => y >= 0 && y <= 1 && (!i || y >= x[k][i - 1]))), `${name}: доля готового растёт от 0 до 1`); ok(gap < 150, `${name}: страница отвечает, самая долгая пауза ${gap} мс`);
    if (W) ok(made === 3, 'у каждого вида счёта свой поток');
    let ghost = 0; const s = J.run('review', game); s.promise.then(() => ghost++); await wait(60); s.stop(); s.stop(); const c = J.run('review', game); c.promise.then(() => ghost++); await wait(30); const d = await J.run('review', game).promise; await wait(50);
    ok(!ghost && same(d, want.review), `${name}: после stop() и нового запуска прежние молчат, новый считает верно`); c.stop(); ok(same(await J.run('review', game).promise, want.review), `${name}: stop() у законченного или сменённого счёта ничего не ломает`);
    const err = await J.run('review', { ...game, moves: [] }).promise.then(() => null, e => e); ok(err instanceof Error && same(await J.run('review', game).promise, want.review), `${name}: ошибка счёта приходит как отказ, следующий запуск работает`);
    if (W) ok(alive === 3, 'лишних потоков не остаётся');
  }
  { const J = open(class { constructor() { throw new Error('нельзя'); } }); ok(same(await J.run('review', game).promise, want.review), 'Worker запрещён: считаем на странице'); }
  { const J = open(Thread, 'это не код;'); const a = await J.run('decide', move).promise; ok(same(a, want.decide) && made === 1 && same(await J.run('review', game).promise, want.review) && made === 1, 'Worker не запустился: считаем на странице и больше его не зовём'); }
  { const J = open(null), x = clone(move), p = J.run('decide', x).promise; x.S.firms[0].K = 1; x.path = null; ok(same(await p, want.decide), 'страница может менять вход, пока идёт счёт'); }
  ok(JSON.stringify(input) === was, 'вход не меняется'); over = true; threadsAll.forEach(x => x.terminate());
})();
