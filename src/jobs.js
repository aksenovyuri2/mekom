// ---------------------------------------------------------------------------
// Фоновый счёт: ходы соперников, доигрывание без игрока, партия с выбранного периода и разбор. Считаем в Worker, а если его нет,
// на странице маленькими порциями.
// ---------------------------------------------------------------------------
const Jobs = (() => {
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const G = typeof Game !== 'undefined' ? Game : require('./game.js').Game;
  const R = typeof Review !== 'undefined' ? Review : require('./review.js').Review;
  const STEPS = { decide: x => B.steps(x), auto: x => G.autoSteps(x), back: x => G.backSteps(x), review: x => R.steps(x) };

  // Крутит внутри Worker: { x } доля готового, { out } ответ, { err } ошибка счёта
  function serve({ kind, data }, post) {
    try {
      const g = STEPS[kind](data); let s, was = 0;
      while (!(s = g.next()).done) if (s.value - was >= .01) post({ x: was = s.value });
      post({ out: s.value });
    } catch (e) { post({ err: String(e && e.message || e) }); }
  }
  // То же на странице: порции по 12 мс, между ними страница отвечает
  function slice({ kind, data }, post, dead) {
    let g;
    const go = () => {
      if (dead()) return;
      try {
        const t0 = Date.now(); let s; g = g || STEPS[kind](data);
        do s = g.next(); while (!s.done && Date.now() - t0 < 12);
        if (s.done) post({ out: s.value }); else { post({ x: s.value }); setTimeout(go, 0); }
      } catch (e) { post({ err: String(e && e.message || e) }); }
    };
    setTimeout(go, 0);
  }

  const pool = {}, live = {}; let page = false, url = null; // page: Worker не запустился, дальше считаем на странице
  function worker(kind) {
    if (page || typeof Worker === 'undefined' || typeof document === 'undefined') return null;
    if (!pool[kind]) try {
      url = url || URL.createObjectURL(new Blob([document.getElementById('core').textContent + '\n;onmessage = e => Jobs.serve(e.data, x => postMessage(x));'], { type: 'text/javascript' }));
      pool[kind] = new Worker(url);
    } catch { page = true; return null; }
    return pool[kind];
  }
  // Новый запуск того же вида останавливает прежний. Вход копируем: пока идёт счёт, страница может его менять
  function run(kind, input, tick) {
    if (live[kind]) live[kind].stop();
    const job = { kind, data: JSON.parse(JSON.stringify(input)) }; let done, fail, dead = false;
    const promise = new Promise((a, b) => { done = a; fail = b; }), end = () => { dead = true; if (live[kind] === me) live[kind] = null; };
    const post = s => { if (dead) return; if ('x' in s) { if (tick) tick(s.x); return; } end(); if ('out' in s) done(s.out); else fail(new Error(s.err)); };
    const me = live[kind] = { promise, stop() { if (dead) return; end(); if (pool[kind]) { pool[kind].terminate(); pool[kind] = null; } } };
    const w = worker(kind);
    if (!w) slice(job, post, () => dead);
    else {
      w.onmessage = e => post(e.data);
      w.onerror = e => { if (e.preventDefault) e.preventDefault(); page = true; w.terminate(); if (pool[kind] === w) pool[kind] = null; if (!dead) slice(job, post, () => dead); };
      w.postMessage(job);
    }
    return me;
  }
  return { run, serve };
})();
if (typeof module !== 'undefined') module.exports = { Jobs };
