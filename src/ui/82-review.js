// --- Разбор: где партия ушла ------------------------------------------------------------
// V[k - 1]: до какого РИФ ещё можно было дойти перед периодом k. Цена периода это разница соседних
let scan = null, pick = null, tuned = 0; // фоновый счёт, период, который выбрал игрок, цена, которую поставил повтор
const calm = () => { scan?.stop(); scan = null; dock(); };
function review() {
  const g = G, R = E('rev'); pick = null; verdict.choose = null;
  if (g.review) { verdict(); return; }
  R.innerHTML = '<h2>Разбор</h2><p class="lead" role="status">Ищем, где ушла партия. Несколько секунд.</p><div class="wait"><i></i></div>';
  scan = Jobs.run('review', { scen: g.scen, T: g.T, seed: g.seed, e: g.e, moves: g.moves }, x => { const b = Q('.wait i', R); if (b) b.style.width = pct(x); });
  scan.promise.then(r => { if (G !== g) return; g.review = r; save(); verdict();
    const k = g.kind === 'league' ? spot(PROF.league, g) : -1; if (k >= 0 && PROF.league.res[k]?.pl === League.brief(g.hist, g.moves, 0).pl) { setSeason(League.put(PROF.league, k, { rv: League.costs(r) })); outcome(); } // цена частей партии нужна итогу сезона
  }, e => {
    console.error(e); if (G !== g) return;
    R.innerHTML = '<h2>Разбор не получился.</h2><button class="alt" type="button">Посчитать ещё раз</button>'; Q('button', R).onclick = review;
  });
}
// Заголовок и пояснение, первый подошедший случай. Старт (периоды 1 и 2) называем отдельно: его решения действуют до конца партии
function words(V, pl, top) {
  const T = V.length - 1, cost = k => V[k - 1] - V[k], L = V.map((_, k) => k).slice(1).sort((a, b) => cost(b) - cost(a)), [w, w2] = L, n = num, start = V[0] - V[2], nx = L.find(k => k > 2), solo = cost(nx) < start / 5, early = w < 3;
  if (V[0] - V[T] < .05 * Math.abs(V[0])) return ['Почти без потерь', `Лучшая игра дала бы РИФ ${n(V[0])}, у вас ${n(V[T])}.`];
  if (pl === 1) return ['Запас оставался ' + (early ? 'на старте' + (solo ? '' : ` и в периоде ${nx}`) : 'в периоде ' + w), `Лучшие ходы там дали бы ещё ${n(early ? start + (solo ? 0 : cost(nx)) : cost(w))} РИФ.`];
  if (early && solo) return ['Партия ушла на старте', `Решения первых двух периодов действуют до конца партии и стоили ${n(start)} РИФ из ${n(V[0] - V[T])} потерянных. Остальные периоды вместе стоили ${n(V[2] - V[T])}.`];
  if (early) return [`Партия ушла на старте и в периоде ${nx}`, `Решения первых двух периодов действуют до конца партии и стоили ${n(start)} РИФ. Потом дороже всего обошёлся период ${nx}, ещё ${n(cost(nx))}. Победитель набрал ${n(top)}, у вас ${n(V[T])}.`, nx];
  if (cost(w2) >= .8 * cost(w)) { const [a, b] = [w, w2].sort((x, y) => x - y); return ['Партия уходила понемногу', `Дороже других обошлись периоды ${a} и ${b}: минус ${n(cost(a))} и минус ${n(cost(b))} РИФ.`]; }
  return ['Партия ушла в периоде ' + w, `До него вы ещё могли закончить с РИФ ${n(V[w - 1])}, после него уже не выше ${n(V[w])}. Победитель набрал ${n(top)}.`];
}
// Что поменять в периоде k: группа решений, которая сильнее, и одно действие из неё
function advice(k, when = 'В следующий раз') {
  const [a, b] = G.review.gain[k - 1], me = G.moves[k - 1][ME], x = G.review.best[k - 1], far = f => Math.abs(x[f] - me[f]), round = v => { const s = v < 5000 ? 100 : 500; return usd(Math.round(v / s) * s); };
  if (Math.max(a, b, G.review.V[k - 1] - G.review.V[k]) < 1) return ['Здесь вы почти ничего не потеряли.', ''];
  const why = a > b * 1.5 ? 'Главная причина: вложения.' : b > a * 1.5 ? 'Главная причина: цена, выпуск и маркетинг.' : 'Понемногу во всём.', put = (f, to, of) => x[f] < 100 ? `не тратьте деньги на ${of}, у вас ушло ${usd(me[f])}` : `${f === 'm' ? 'потратьте' : 'вложите'} ${to} около ${round(x[f])}${me[f] ? ` вместо ${usd(me[f])}` : ', у вас там ноль'}`;
  const act = a > b ? (far('c') >= far('r') ? put('c', 'в фабрику', 'фабрику') : put('r', 'в НИОКР', 'НИОКР')) : far('p') < 2 && far('q') < .03 * me.q && far('m') > 500 ? put('m', 'на маркетинг', 'маркетинг') : `поставьте около $${x.p} и ${x.q < 10 ? 'ничего не выпускайте, распродайте склад' : `выпустите около ${pcs(Math.round(x.q / 10) * 10)}`}`;
  return [why, `${when} ${act}`.replace(/\.?$/, '.')];
}
// Прогноз выключен, и цена то и дело мимо спроса. Переключатель один на быструю партию, кубок и лигу
function blind() {
  const { nl, ov } = missed(G.hist.slice(1)), g = slot(G) === 'game' ? null : held('game'); if (G.hints || nl + ov < G.T / 2) return '';
  return ` Цена не сошлась со спросом в ${nl + ov} периодах из ${G.T}. Прогноз показывает заказы до хода, включается на главной в «${g && !g.done ? 'Начать другую' : 'Изменить'}»${G.lg ? ' у быстрой партии, для лиги тоже' : G.cup != null ? ' у быстрой партии, для кубка тоже' : ''}.`;
}
function verdict() {
  const { V } = G.review, F = last().firms, { o, p } = ranks(last()), rival = o.find(i => i !== ME), [h, s, two] = words(V, p[ME], F[o[0]].rif), worst = V.map((_, k) => k).slice(1).reduce((a, k) => V[k - 1] - V[k] > V[a - 1] - V[a] ? k : a), R = E('rev');
  R.innerHTML = `<h2>${h}</h2><p class="lead">${s}${p[ME] > 1 ? blind() : ''}</p><div class="ch"><h3>До какого РИФ ещё можно было дойти</h3><svg id="stairs" role="group"></svg></div><p class="mut">Ступень показывает, сколько РИФ стоил период. Нажмите на неё, чтобы сравнить ходы. Пунктир: ${p[ME] === 1 ? 'второе место' : 'победитель'}.</p><div id="move"></div><p class="mut">Посчитано после партии, когда ходы соперников уже известны. Вы их не знали, поэтому сыграть совсем без потерь нельзя.</p>`;
  const svg = E('stairs'), draw = () => stairs(svg, V, pick || worst, worst, nameOf(rival), F[rival].rif, k => reel(k, true, true));
  const move = () => {
    const k = pick || worst, me = G.moves[k - 1][ME], x = G.review.best[k - 1], [why, act] = advice(k, !pick && two ? `В периоде ${k}` : undefined), row = (n, f, key) => { const far = Math.abs(x[key] - me[key]) > (key === 'p' ? 1 : .1 * Math.max(me[key], x[key], 500)); return `<tr class="${far ? '' : 'same'}"><td>${n}</td><td>${f(me[key])}</td><td>${far ? `<b>${f(x[key])}</b>` : f(x[key])}</td></tr>`; };
    E('move').innerHTML = `<h3>Период ${k}: ваш ход и лучший</h3><p><b>${why}</b> ${act}${!pick && two ? ' ' + advice(two, `В периоде ${two}`)[1] : ''}</p><table class="kv"><thead><tr><th>Решение</th><th>Вы</th><th>Лучший ход</th></tr></thead><tbody>${row('Цена', v => '$' + v, 'p')}${row('Выпуск', pcs, 'q')}${row('Маркетинг', usd, 'm')}${row('Инвестиции', usd, 'c')}${row('НИОКР', usd, 'r')}</tbody></table>${G.e === Game.E ? `<button class="alt" type="button">${k > 1 ? 'Переиграть с периода ' + k : 'Повторить эту партию'}</button>` : ''}`;
    const b = Q('button', E('move')); if (b) b.onclick = () => k > 1 ? back(k) : again();
  };
  verdict.choose = k => { if (k === pick) return; const f = svg.contains(document.activeElement); pick = k; draw(); move(); if (f) Q(`[data-k="${k}"]`, svg)?.focus(); };
  svg._d = draw; draw(); move(); ro.observe(svg); if (byHand) reel(at, true); // период выбрали, пока разбор считался
}
// Ступени вниз от потолка на старте до итога. Подписи ставим там, где они ничего не закрывают
function stairs(svg, V, sel, worst, name, ref, choose) {
  const W = svg._w = svg.clientWidth || 320, h = W < 460 ? 210 : 240, n = V.length - 1, b = Math.max(V[0], ref), a = Math.min(V[n], ref, b - Math.abs(b) * .25), L = 40, right = 66, st = (W - L - right) / n, w = Math.min(30, st - 5);
  const X = k => L + st * (k - .5), Y = v => 24 + (h - 74) * (b - v) / (b - a), cost = k => V[k - 1] - V[k], K = V.map((_, k) => k).slice(1), wide = s => s.length * 8; // с запасом на широкие буквы
  const tag = k => Math.round(cost(k)) ? '−' + num(cost(k)) : '0', size = K.map(k => { svg.innerHTML = `<text class="t">${tag(k)}</text>`; return svg.firstChild.getComputedTextLength() || wide(tag(k)); }); // ширину меряем: у цифр она разная
  const end = k => size[k - 1] > st - 7, lab = k => { const t = size[k - 1], x = end(k) ? X(k) + w / 2 - t : X(k) - t / 2; return [x, x + t]; }, low = {}, clash = (k, d) => show.some(j => { const [a, b] = lab(j), [c, e] = lab(k); return a < e + 7 && b > c - 7 && Math.abs(Y(V[j]) + (low[j] || 0) - Y(V[k]) - d) < 17; }), show = [];
  for (const k of [...new Set([worst, sel, ...[...K].sort((x, y) => cost(y) - cost(x))])]) { if (!clash(k, 0)) show.push(k); else if (k === sel) { low[k] = 17; show.push(k); } } // худшая, выбранная и те, что помещаются
  const busy = K.flatMap(k => [[X(k) - w / 2, Y(V[k - 1]), X(k) + w / 2, Y(V[k])], [X(k), Y(V[k]) - 1, k < n ? X(k + 1) : W - right, Y(V[k]) + 1], ...(show.includes(k) ? [[lab(k)[0], Y(V[k]) + 3 + (low[k] || 0), lab(k)[1], Y(V[k]) + 18 + (low[k] || 0)]] : [])]).concat([[0, Y(V[0]) - 20, L, Y(V[0]) + 2], [W - right - 8, Y(V[n]) - 10, W, Y(V[n]) + 10]]);
  const s = `${name} ${num(ref)}`, spot = [[W - 2 - wide(s), Y(ref) - 20], [2, Y(ref) + 4], [W - 2 - wide(s), Y(ref) + 4], [2, Y(ref) - 20], [W * .4, Y(ref) - 20], [W * .3, Y(ref) + 4]].find(([x, y]) => !busy.some(q => q[0] < x + wide(s) && q[2] > x && q[1] < y + 16 && q[3] > y)) || [2, Y(ref) + 4], edge = spot[0] > W / 2;
  svg.style.height = h + 'px'; svg.setAttribute('viewBox', `0 0 ${W} ${h}`); svg.setAttribute('aria-label', `Потолок РИФ на старте ${num(V[0])}, итог ${num(V[n])}. Дороже всего обошёлся период ${worst}: минус ${num(cost(worst))}.`);
  svg.innerHTML = `<path d="M2 ${Y(ref)}H${W - 2}" stroke="var(--mut)" stroke-dasharray="5 4"/><path d="M2 ${Y(V[0])}${K.map(k => `H${X(k)}V${Y(V[k])}`).join('')}H${W - right}" fill="none" stroke="var(--mut)"/>`
    + K.map(k => `<rect x="${X(k) - w / 2}" y="${Y(V[k - 1])}" width="${w}" height="${Math.max(2, Y(V[k]) - Y(V[k - 1]))}" fill="${k === worst ? 'var(--mine)' : k === sel ? 'var(--ink)' : 'var(--dim)'}"/><text x="${X(k)}" y="${h - 14}" text-anchor="middle" ${k === sel ? 'class="t"' : ''} ${st < 24 ? 'style="font-stretch:56%"' : ''}>${st < 20 && k > 9 && k !== sel && (k % 2 || Math.abs(k - sel) === 1) ? '' : k}</text>`).join('') + `<path d="M${X(sel) - Math.min(14, st / 2 - 2)} ${h - 5}h${Math.min(28, st - 4)}" stroke="var(--ink)" stroke-width="2"/>`
    + show.map(k => `<text class="t halo" x="${end(k) ? X(k) + w / 2 : X(k)}" text-anchor="${end(k) ? 'end' : 'middle'}" y="${Y(V[k]) + 17 + (low[k] || 0)}">${tag(k)}</text>`).join('') + `<text class="t" x="2" y="${Y(V[0]) - 7}">${num(V[0])}</text><circle cx="${W - right}" cy="${Y(V[n])}" r="5" fill="var(--mine)"/><text class="t me" x="${W - right + 10}" y="${Y(V[n]) + 5}">Вы ${num(V[n])}</text><text class="halo" ${edge ? `x="${W - 2}" text-anchor="end"` : `x="${spot[0]}"`} y="${spot[1] + 12}">${esc(s)}</text>`
    + K.map(k => `<rect class="hit" data-k="${k}" x="${X(k) - st / 2}" y="0" width="${st}" height="${h}" fill="transparent" role="button" tabindex="0" aria-pressed="${k === sel}" aria-label="Период ${k}: минус ${num(cost(k))} РИФ, после него не выше ${num(V[k])}"><title>Период ${k}: ${tag(k)} РИФ. До него можно было ${num(V[k - 1])}, после него ${num(V[k])}</title></rect>`).join('');
  const go = e => { const r = e.target.closest?.('.hit'); if (!r) return; choose(+r.dataset.k); Q(`[data-k="${r.dataset.k}"]`, svg)?.focus({ preventScroll: true }); };
  svg.onclick = go; svg.onkeydown = e => { const r = e.target.closest?.('.hit'), k = r && +r.dataset.k, to = e.key === 'ArrowRight' ? k + 1 : e.key === 'ArrowLeft' ? k - 1 : 0; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } else if (k && to > 0 && to <= n) { e.preventDefault(); choose(to); Q(`[data-k="${to}"]`, svg)?.focus({ preventScroll: true }); } };
}
