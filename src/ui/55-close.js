// --- Период закрыт: место, прибыль, реплики и кнопка дальше --------------------------------------
// Отчёт уже посчитан и записан, следующий ход соперники думают в фоне. Сцена 1,5 с, любое нажатие досматривает её сразу
let born = 0; // когда открыли итог: второе нажатие по той же точке его не закрывает
function closed(x) { // x: прогноз, с которым закрыли период, или null
  const v = G.hist.length - 1, R = last(), f = R.firms[ME], a = ranks(R).p[ME], b = ranks(G.hist[v - 1]).p[ME], says = Game.says(G.hist, v).slice(0, 2), D = E('done');
  phase = 'done'; born = Date.now(); sheet = false; E('sheet').hidden = true;
  D.innerHTML = `<div class="top1"><h1>${nth(a)} место</h1><p class="mut">${v === 1 ? 'После первого периода' : a < b ? `Поднялись с ${nth(b, 'го')}` : a > b ? `Опустились с ${nth(b, 'го')}` : 'Место прежнее'}, РИФ ${num(f.rif)}</p>${late ? `<p class="warn">${late}</p>` : ''}
  <dl class="facts"><div><dt>Прибыль</dt><dd class="${f.profit < 0 ? 'neg' : ''}">${usd(f.profit)}</dd>${x ? `<dd class="was1">ждали ${usd(x.profit)}</dd>` : ''}</div><div><dt>Продано по $${f.p}</dt><dd>${pcs(f.sold)}</dd>${x ? `<dd class="was1">ждали ${num(Math.min(x.orders, x.goods))}</dd>` : ''}</div></dl></div>
  <div class="mid1"><p>${f.lost > 0 ? `Товара не хватило: ${num(f.lost)} ${plu(f.lost, 'заказ ушёл', 'заказа ушло', 'заказов ушло')} впустую.` : f.inv > 0 ? `На складе осталось ${pcs(f.inv)}` : 'Весь товар продан.'}</p>
  <ul>${says.map(y => `<li><b>«${esc(nameOf(y.i))}»</b>, ${ROLE[y.role]}: ${SAYS[y.id](y)}</li>`).join('')}</ul></div>
  <div class="end"><div class="stick"><button class="go" id="nextB" type="button">К периоду ${v + 1}</button></div><button class="link" id="moreB" type="button">Подробнее</button></div>`;
  E('desk').hidden = true; D.hidden = false; E('game').className = ''; steps(); tabs(); pane(); if (!sideQ.matches) scrollTo(0, 0);
  E('nextB').onclick = e => { if (e.detail > 1 || Date.now() - born < 350) { Stage.skip(); return; } nextTurn(); }; E('nextB').onkeydown = e => { if (e.repeat) e.preventDefault(); }; E('moreB').onclick = () => openSheet('sum');
  E('nextB').focus({ preventScroll: true }); act(R);
}
// Лента увозит проданное, остаток стоит во дворе, контуры становятся стенами, таблички переворачиваются на места
function act(R) {
  const f = R.firms[ME], prev = G.hist[G.hist.length - 2].firms, pl = ranks(R).p, old = R.firms.map(x => ({ cap: x.size, next: x.sizeNext, lab: x.Hr - x.r, labNext: x.Hr })), g = G; Stage.note(null); aim(.7, 1.5); board();
  Stage.show(R, { all: old.map((o, i) => ({ ...o, sold: 0, yard: i ? prev[i].inv : f.goods })) }, .08); Stage.run();
  const on = h => () => { if (G === g && phase === 'done' && view == null) h(); };
  Stage.after(.25, on(() => Stage.show(R, { all: old, lost: f.lost }, .2)));
  Stage.after(.6, on(() => Stage.show(R, { lost: f.lost }, .15)));
  Stage.after(.8, on(() => { Stage.names(R.firms.map((_, i) => nameOf(i))); Stage.signs('place', { t: pl, h: R.firms.map(x => Math.max(1, x.rif)) }); aim(.7); }));
  Stage.after(1.5, () => {});
}
function nextTurn() {
  if (!phase) return; phase = ''; view = null; late = ''; sheet = false; Stage.drop(); E('done').hidden = E('sheet').hidden = true; E('desk').hidden = false; E('game').className = ''; shut = Date.now(); turn(.2);
  if (sideQ.matches) E('s-p').focus({ preventScroll: true }); else scrollTo(0, 0);
}
addEventListener('pointerdown', e => { if (phase === 'done' && Stage.busy && !e.target.closest('#done, #stage')) Stage.skip(); });
