// --- Доиграть без меня: фирма закрывает оставшиеся периоды с нетронутыми шкалами -----------
// Просьба записана в партии (auto). Закрыли вкладку: при открытии счёт пойдёт заново, ответ тот же
let solo = null;
function alone(k) { G = held(k); if (!G || G.done) { resume(k); return; } hush(); G.auto = true; wait = false; save(); show('final'); }
function askAlone(k, title, text) {
  const g = held(k); if (!g || g.done) { resume(k); return; } const n = g.T - g.S.t;
  ask(title || 'Доиграть без вас?', text || `Фирма пройдёт ${n === 1 ? 'последний период' : `оставшиеся ${pers1(n)}`} по вашим последним решениям. ${g.kind === 'league' ? 'Место и очки пойдут' : 'Место пойдёт'} в зачёт, потом откроется разбор.`, 'Играть дальше', () => resume(k), 'Доиграть без меня', () => alone(k));
}
// Экран ожидания: заголовок и полоса. Отдаёт функцию, которой говорят, сколько готово
function waiting(text) {
  dock(); E('final').innerHTML = `<div class="fin podium solo"><header class="top"><b class="logo">МЭКОМ</b><span class="mode">${placeView()}</span></header><div class="ttl"><h1 role="status">${text(0)}</h1><div class="wait"><i></i></div></div><div class="vw"><div class="view" aria-hidden="true"></div></div></div>`;
  dock(true); Stage.best(null); Stage.names(null); Stage.show(last()); Stage.signs('price'); Stage.shot('final', Q('.view', E('final')));
  return x => { const h = Q('h1', E('final')), b = Q('.wait i', E('final')); if (h && b) { h.textContent = text(x); b.style.width = pct(x); } };
}
function autoplay() {
  const g = G, n = g.moves.length;
  solo = Jobs.run('auto', pack(), waiting(x => `Фирма доигрывает сама: период ${Math.min(g.T, n + 1 + Math.floor(x * (g.T - n)))} из ${g.T}`));
  solo.promise.then(r => {
    if (G !== g) return;
    r.D.forEach(D => { g.moves.push(D); g.snaps.push(clone(g.S)); g.hist.push(M.step(g.S, D, g.sc.real[g.S.t + 1])); });
    g.sealed = g.survey = g.as = null; finish();
  }, e => { console.error(e); if (G === g) { g.auto = false; save(); show('game'); think(); } }); // не вышло: играет сам
}

