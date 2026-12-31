// --- Финал --------------------------------------------------------------------------
function finish() {
  const pl = ranks(last()).p[ME], rif = Math.round(last().firms[ME].rif), { delta, capped } = Game.rate({ rating: PROF.rating, table: G.table, hints: G.hints, pl });
  G.done = true; G.minds = null;
  const first = note(G, { pl, rif, delta }, () => { // проход тура, медаль или кубок сначала
    if (G.cup === 2) { if (pl <= 3) PROF.medals = [...PROF.medals, { pl, d: Date.now() }]; PROF.cup = 0; } else if (G.cup != null) PROF.cup = pl <= CUP[G.cup].pass ? G.cup + 1 : 0;
  });
  G.result = { pl, rif, delta: first ? delta : 0, capped, rating: PROF.rating }; save(); show('final');
}
// Лучший ход периода при тех же инвестициях и НИОКР, когда чужие решения уже известны
function bestMove(t) {
  const Sb = G.snaps[t - 1], D = G.moves[t - 1], P = G.sc.real[t], b = D[ME], f = Sb.firms[ME], sz = M.size(f.K); let best = null;
  const ev = (p, q, m, mine) => { p = cl(Math.round(p), 1, 200); q = cl(Math.round(q), 0, Math.floor(sz)); m = cl(Math.round(m / 100) * 100, 0, cap); const d = mine ? { ...b } : { ...b, p, q, m }; if (!mine && M.need(f, d, P) > P.limit + P.xlimit) return; const z = D.slice(); z[ME] = d; const x = M.step(clone(Sb), z, P).firms[ME], v = x.profit - .3 * Math.max(0, x.invC - f.invC); if (!best || v > best.v + .5) best = { v, d, x }; };
  ev(b.p, b.q, b.m, true); for (const u of [.4, .55, .7, .8, .88, .95, 1]) for (const m of [0, 2e3, 5e3, 9e3, 14e3, 2e4, 28e3, 38e3]) ev(Brain.clearing(Sb, ME, { ...b, q: u * sz, m }, D, t, P), u * sz, m);
  for (const w of [1, .4, .15]) for (let k = 0; k < 2; k++) { const c = best.d; for (const dm of [-4e3, -1500, 0, 1500, 4e3]) for (const du of [-.06, -.025, 0, .025, .06]) { const q = c.q + du * w * sz, m = Math.max(0, c.m + dm * w), p0 = Brain.clearing(Sb, ME, { ...b, q, m }, D, t, P); ev(p0, q, m); ev(p0 + 1, q, m); } }
  return best;
}
function final() {
  const R = G.hist[G.T], { o, p } = ranks(R), pl = p[ME], w = o[0], me = R.firms[ME], win = R.firms[w], res = G.result, c = G.cup != null ? CUP[G.cup] : null, sumM = (i, k) => G.moves.reduce((s, D) => s + D[i][k], 0);
  const an = G.moves.map((_, i) => { const b = bestMove(i + 1), x = G.hist[i + 1].firms[ME]; return { t: i + 1, x, b, miss: Math.max(0, b.x.profit - x.profit) }; }), miss = an.reduce((s, a) => s + a.miss, 0), worst = [...an].sort((a, b) => b.miss - a.miss)[0];
  const lost = G.hist.slice(1).reduce((s, H) => { const f = H.firms[ME]; return s + f.lost * f.p; }, 0), nl = G.hist.slice(1).filter(H => H.firms[ME].lost > H.firms[ME].goods * .04).length, ov = G.hist.slice(1).filter(H => H.firms[ME].inv > H.firms[ME].goods * .15).length, cmp = (a, b) => a > b * 1.25 || b > a * 1.25;
  const W = []; if (worst.miss > 300) W.push(`Дороже всего обошёлся период ${worst.t}: вы заработали ${usd(worst.x.profit)}, лучший ход дал бы ${usd(worst.b.x.profit)}.`);
  if (nl) W.push(`${nl} ${plu(nl, 'раз', 'раза', 'раз')} не хватило товара, мимо прошло заказов на ${usd(lost)}. Цена была низкой или выпуск маленьким.`);
  if (ov) W.push(`${ov} ${plu(ov, 'раз', 'раза', 'раз')} на складе оставалось больше 15% товара. Цена была выше, чем готов был платить рынок.`);
  if (w !== ME) { const x = [['НИОКР', 'r'], ['маркетинг', 'm'], ['инвестиции', 'c']].filter(([, k]) => cmp(sumM(ME, k), sumM(w, k))).map(([n, k]) => `${n} ${usd(sumM(w, k))} против ваших ${usd(sumM(ME, k))}`); if (x.length) W.push(`Победитель, «${esc(nameOf(w))}», вкладывал иначе: ${x.join(', ')}.`); }
  else W.push(`Отрыв от второго места: ${Math.round(me.rif - R.firms[o[1]].rif)} ${plu(Math.round(me.rif - R.firms[o[1]].rif), 'пункт', 'пункта', 'пунктов')} РИФ.`);
  const head = pl === 1 ? 'Вы победили' : `${pl}-е место из восьми`, medal = G.cup === 2 && pl <= 3 ? ['Золото кубка', 'Серебро кубка', 'Бронза кубка'][pl - 1] : '';
  const cupT = !c ? '' : G.cup === 2 ? (medal ? medal + '. ' : 'До медали не хватило места в тройке. ') : pl <= c.pass ? `${c.n} пройден, дальше ${CUP[G.cup + 1].n.toLowerCase()}. ` : `${c.n} не пройден: нужно было место не ниже ${c.pass}. `, mx = Math.max(...R.firms.map(f => Math.max(1, f.rif))), bar = f => { const a = Math.max(0, f.parts[0]), b = f.rif - f.parts[0]; return `<b style="width:${(100 * a / mx * .98).toFixed(1)}%"></b><i style="width:${(100 * b / mx * .98).toFixed(1)}%"></i>`; };
  E('final').innerHTML = `<div class="podium house"><h1>${head}</h1><p>${cupT}РИФ ${num(me.rif)}, прибыль за партию ${usd(me.ret - G.hist[0].firms[ME].ret)}. Рейтинг ${num(res.rating)}${res.capped && !res.delta ? '' : ` (${sgn(res.delta)})`}. ${res.capped ? `Выше за этим столом не подняться, пробуйте «${TABLES[G.table + 1].n}». ` : ''}Стол «${TABLES[G.table].n}», рынок «${G.sc.s.name}».</p><div class="row">${c && G.cup < 2 && pl <= c.pass ? `<button class="go" type="button" id="fN">Играть: ${CUP[G.cup + 1].n.toLowerCase()}</button>` : `<button class="go" type="button" id="fR">${c ? 'Кубок заново' : 'Реванш'}</button>`}<button class="alt" type="button" id="fH">К выбору партии</button></div></div>
  <h2>Итоговая таблица</h2><div class="box" style="margin-top:12px"><div class="key"><span>накопленная прибыль</span><span class="o">остальные пять показателей</span></div><div class="bars">${o.map((i, k) => `<div class="${i === ME ? 'me' : ''}"><span>${k + 1}</span><b>${esc(nameOf(i))}</b><div class="tr">${bar(R.firms[i])}</div><em>${Math.round(R.firms[i].rif)}</em></div>`).join('')}</div></div>
  <h2 style="margin-top:34px">Разбор партии</h2><ul class="why">${W.map(x => `<li>${x}</li>`).join('')}</ul>
  <div class="box"><p class="mut" style="margin:6px 0">Слева ваш ход, справа лучший. Он посчитан задним числом, при ваших инвестициях и НИОКР. Товар на складе считается за часть прибыли, поэтому лучший ход иногда приносит меньше денег сразу. Если сложить упущенное по периодам, выйдет ${usd(miss)}.</p><table class="stack"><thead><tr><th>Ваш ход → лучший</th><th>Цена</th><th>Выпуск</th><th>Маркетинг</th><th>Прибыль</th></tr></thead><tbody>${an.map(a => { const x = a.x, b = a.b, td = (l, v, k = '') => `<td data-l="${l}" class="${k}">${v}</td>`; return `<tr>${td('', 'Период ' + a.t)}${td('Цена', `<span>$${x.p} → <b>$${b.d.p}</b></span>`)}${td('Выпуск', `<span>${num(x.q)} → <b>${num(b.d.q)}</b></span>`)}${td('Маркетинг', `<span>${usd(x.m)} → <b>${usd(b.d.m)}</b></span>`)}${td('Прибыль', `<span><span class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</span> → <b>${usd(b.x.profit)}</b></span>`)}</tr>`; }).join('')}</tbody></table></div>
  <h2 style="margin-top:34px">Как шла партия</h2><div style="margin-top:12px">${tCharts()}</div>
  <h2 style="margin-top:34px">Решения всех фирм</h2><div class="pers" id="fv" style="margin-top:12px"></div><div class="box scroll" id="ft"></div>`;
  drawAll(E('final'), G.hist);
  const o1 = { name: G.name, table: G.table, scen: G.scen, T: G.T, timer: G.timer, hints: G.hints }, k1 = G.cup + 1;
  const on = (id, f) => { if (E(id)) E(id).onclick = f; }; on('fH', () => { G = null; show('home'); }); on('fR', () => fresh('game', c ? () => cupGame(0, o1) : () => begin(o1))); on('fN', () => fresh('game', () => cupGame(k1, o1)));
  let fv = G.T; const all = () => { E('fv').innerHTML = '<span class="mut">Период</span>' + G.moves.map((_, i) => `<button type="button" data-f="${i + 1}" aria-pressed="${i + 1 === fv}">${i + 1}</button>`).join(''); const H = G.hist[fv], z = ranks(H).o; E('ft').innerHTML = `<table><thead><tr><th class="name">Фирма</th><th>Цена</th><th>Выпуск</th><th>Маркетинг</th><th>Инвестиции</th><th>НИОКР</th><th>Заказы</th><th>Продано</th><th>Прибыль</th><th>РИФ</th></tr></thead><tbody>${z.map(i => { const x = H.firms[i]; return `<tr class="${i === ME ? 'me' : ''}"><td class="name"><b>${esc(nameOf(i))}</b></td><td>$${x.p}</td><td>${num(x.q)}</td><td>${usd(x.m)}</td><td>${usd(x.c)}</td><td>${usd(x.r)}</td><td>${num(x.orders)}</td><td>${num(x.sold)}</td><td class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</td><td>${Math.round(x.rif)}</td></tr>`; }).join('')}</tbody></table>`; }; all();
  E('fv').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { fv = +b.dataset.f; all(); } };
}
function cupGame(k, o = form()) { const c = CUP[k]; begin({ name: o.name, table: c.table, scen: c.scen[Math.floor(Math.random() * c.scen.length)], T: 8, timer: o.timer, hints: o.hints, cup: k }); }

