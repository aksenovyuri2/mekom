// --- Соперники думают в отдельном потоке и сдают решения раньше игрока --------
let worker = null, job = 0;
try {
  worker = new Worker(URL.createObjectURL(new Blob([E('core').textContent + ';onmessage=e=>{const c=e.data.ctx;const r=Brain.decide(c);postMessage({id:e.data.id,D:r.D,pub:c.pub,own:c.own})}'], { type: 'text/javascript' })));
  worker.onmessage = e => sealed(e.data); worker.onerror = () => { worker = null; think(); };
} catch { worker = null; }
function think() {
  if (!G || G.done || G.sealed) return;
  const t = G.S.t + 1, fa = a => a && a.map(x => x && Float64Array.from(x));
  const ctx = { S: clone(G.S), prev: G.hist[G.hist.length - 1], path: G.sc.seen(t), T: G.T, bots: G.bots, seed: G.seed, pub: fa(G.pub), own: fa(G.own) }, id = ++job;
  if (worker) worker.postMessage({ id, ctx });
  else setTimeout(() => { if (id === job) { const r = Brain.decide(ctx); sealed({ id, D: r.D, pub: ctx.pub, own: ctx.own }); } }, 60);
}
function sealed(r) {
  if (r.id !== job || !G || G.done) return;
  G.sealed = r.D; G.pub = r.pub.map(x => [...x]); G.own = r.own.map(x => x && [...x]);
  if (G.hints) { // опрос рынка: настоящие решения соперников с погрешностью
    const R = Brain.rng(G.seed + G.S.t * 977 + 13), s = [.035, .045, .055, .065][G.table], a = total(G.sealed);
    G.survey = { p: Math.round(a.p * (1 + s * R.n())), g: Math.round(a.g * (1 + s * .8 * R.n()) / 50) * 50, m: Math.round(a.m * Math.exp(s * 3.5 * R.n()) / 500) * 500 };
    G.as = { ...G.survey };
  }
  save(); desk(); if (tab === 'guess') pane();
  if (wait) { wait = false; close(); }
}
// Сводка по семи соперникам: средняя цена, товар на продажу, реклама
function total(D) { let g = 0, pg = 0, m = 0, sp = 0; for (let j = 1; j < N; j++) { const x = D[j], q = x.q + G.S.firms[j].inv; g += q; pg += x.p * q; m += x.m; sp += x.p; } return { p: g ? pg / g : sp / 7, g, m }; }

