// --- Финал --------------------------------------------------------------------------
function finish() {
  const pl = ranks(last()).p[ME], rif = Math.round(last().firms[ME].rif);
  G.done = true; G.minds = null; G.result = { pl, rif };
  if (G.kind !== 'repeat') {
    const { delta, capped } = Game.rate({ rating: PROF.rating, table: G.table, hints: G.hints, pl }), first = note(G, { pl, rif, delta }, () => { // проход тура, медаль или кубок сначала
      if (G.cup === 2) { if (pl <= 3) PROF.medals = [...PROF.medals, { pl, d: Date.now() }]; PROF.cup = 0; } else if (G.cup != null) PROF.cup = pl <= CUP[G.cup].pass ? G.cup + 1 : 0;
      if (G.kind === 'daily') PROF.daily = [{ no: dayOf(G), d: Date.now(), pl, rif, pos: G.hist.slice(1).map(R => ranks(R).p[ME]) }, ...PROF.daily].slice(0, 30);
      const k = G.kind === 'league' ? spot(PROF.league, G) : -1; if (k >= 0) { // сезон сменился: партия идёт только в рейтинг
        const s = PROF.league = League.put(PROF.league, k, League.brief(G.hist, G.moves, Date.now())), me = League.table(s).find(x => !x.i).place;
        if (League.cur(s) === League.GAMES && s.table === TOP && me <= 3) PROF.medals = [...PROF.medals, { pl: me, d: Date.now(), id: 'l' + s.seed }];
      }
    });
    Object.assign(G.result, { delta: first ? delta : 0, capped: first && capped, twice: !first, rating: PROF.rating });
  }
  save(); show('final');
}
// Лучший ход периода при тех же инвестициях и НИОКР, когда чужие решения уже известны
function bestMove(t) {
  const Sb = G.snaps[t - 1], D = G.moves[t - 1], P = G.sc.real[t], b = D[ME], f = Sb.firms[ME], sz = M.size(f.K); let best = null;
  const ev = (p, q, m, mine) => { p = cl(Math.round(p), 1, 200); q = cl(Math.round(q), 0, Math.floor(sz)); m = cl(Math.round(m / 100) * 100, 0, cap); const d = mine ? { ...b } : { ...b, p, q, m }; if (!mine && M.need(f, d, P) > P.limit + P.xlimit) return; const z = D.slice(); z[ME] = d; const x = M.step(clone(Sb), z, P).firms[ME], v = x.profit - .3 * Math.max(0, x.invC - f.invC); if (!best || v > best.v + .5) best = { v, d, x }; };
  ev(b.p, b.q, b.m, true); for (const u of [.4, .55, .7, .8, .88, .95, 1]) for (const m of [0, 2e3, 5e3, 9e3, 14e3, 2e4, 28e3, 38e3]) ev(Brain.clearing(Sb, ME, { ...b, q: u * sz, m }, D, t, P), u * sz, m);
  for (const w of [1, .4, .15]) for (let k = 0; k < 2; k++) { const c = best.d; for (const dm of [-4e3, -1500, 0, 1500, 4e3]) for (const du of [-.06, -.025, 0, .025, .06]) { const q = c.q + du * w * sz, m = Math.max(0, c.m + dm * w), p0 = Brain.clearing(Sb, ME, { ...b, q, m }, D, t, P); ev(p0, q, m); ev(p0 + 1, q, m); } }
  return best;
}
// Цена и выпуск по периодам: считаем, только когда блок открыли
function byPeriod() {
  const an = G.moves.map((_, i) => { const b = bestMove(i + 1), x = G.hist[i + 1].firms[ME]; return { t: i + 1, x, b, miss: Math.max(0, b.x.profit - x.profit) }; }), miss = an.reduce((s, a) => s + a.miss, 0), td = (l, v) => `<td data-l="${l}">${v}</td>`;
  return `<p class="mut" style="margin:6px 0">Лучшие цена, выпуск и маркетинг каждого периода, если инвестиции и НИОКР оставить вашими. Товар на складе считается за часть прибыли, поэтому лучший ход иногда приносит меньше денег сразу. Всего упущено ${usd(miss)}.</p><table class="stack"><thead><tr><th>Ваш ход → лучший</th><th>Цена</th><th>Выпуск</th><th>Маркетинг</th><th>Прибыль</th></tr></thead><tbody>${an.map(({ t, x, b }) => `<tr>${td('', 'Период ' + t)}${td('Цена', `<span>$${x.p} → <b>$${b.d.p}</b></span>`)}${td('Выпуск', `<span>${num(x.q)} → <b>${num(b.d.q)}</b></span>`)}${td('Маркетинг', `<span>${usd(x.m)} → <b>${usd(b.d.m)}</b></span>`)}${td('Прибыль', `<span><span class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</span> → <b>${usd(b.x.profit)}</b></span>`)}</tr>`).join('')}</tbody></table>`;
}
// Заголовок финала, пояснение и чёрная кнопка: повтор, партия дня, кубок, лига, обычная партия
function headline(pl, me) {
  const res = G.result, c = G.cup != null ? CUP[G.cup] : null, pass = c && G.cup < 2 && pl <= c.pass, s = PROF.league, k = G.kind === 'league' ? spot(s, G) : -1, n = s ? League.cur(s) : 0, day = G.kind === 'daily' && PROF.daily.find(x => x.no === dayOf(G)), cap = res.capped && !res.delta;
  const h = pl === 1 ? 'Вы победили' : `${nth(pl)} место${G.kind === 'repeat' ? '' : ' из восьми'}`, rating = `${num(res.rating)}${res.twice ? ', эта партия уже была засчитана' : cap ? '' : ` (${sgn(res.delta)})`}`, plain = { b: 'Новая партия', go: () => fresh('game', () => begin(form())) };
  const turn = !s ? plain : n === League.GAMES ? { b: `Начать сезон ${s.no + 1}`, go: () => { calm(); G = null; newSeason(); show('home'); grid = true; home(); } } : { b: `Играть партию ${n + 1}`, go: playSeason }; // что дальше в лиге
  if (G.kind === 'repeat') return { h, p: `${G.from ? `Вы переиграли партию с периода ${G.from}. ` : ''}В первый раз было ${nth(G.was.pl)} место, РИФ ${num(G.was.rif)}, сейчас ${num(me.rif)}.`, ...(slot(G) === 'league' ? turn : plain) };
  if (G.kind === 'league') {
    const over = n === League.GAMES && k === n - 1, up = over && League.move(League.gap(s).place, s.table) > 0, [eh, ep] = over ? seasonEnd(s) : [], tail = `РИФ ${num(me.rif)}, рейтинг ${rating}.${res.capped && !up ? ' Выше за этим столом не подняться.' : ''}`;
    return over ? { h: eh, p: `${ep} В последней партии ${nth(pl)} место, ${tail}`, ...turn, over } : { h: `${nth(pl)} место, ${pts(League.PTS[pl - 1])}`, p: `${k < 0 ? `Сезон ${G.lg[0]}, партия ${G.lg[1]}.` : stand(s, after(n))} ${tail}`, ...turn };
  }
  if (G.kind === 'call') { const { h, p } = duel(pl, res.rif, G.hints, G.call), can = G.e === Game.E; return { h, p: `${p} Рейтинг ${rating}.`, ...(can ? { b: 'Скопировать ответ', go: e => copy(e.target, reply(G, pl, res.rif)) } : plain) }; }
  const medal = G.cup === 2 && pl <= 3 ? ['Золото кубка', 'Серебро кубка', 'Бронза кубка'][pl - 1] : '', o1 = { name: G.name, timer: G.timer, hints: G.hints };
  const cupT = !c ? '' : G.cup === 2 ? (medal ? medal + '. ' : 'До медали не хватило места в тройке. ') : pass ? `${c.n} пройден, дальше ${CUP[G.cup + 1].n.toLowerCase()}. ` : `${c.n} не пройден: нужно было место не ниже ${nth(c.pass, 'го')}. `;
  return { h, p: `${cupT}РИФ ${num(me.rif)}, прибыль за партию ${usd(me.ret - G.hist[0].firms[ME].ret)}. Рейтинг ${rating}. ${res.capped ? `Выше за этим столом не подняться, пробуйте «${TABLES[G.table + 1].n}». ` : ''}${G.kind === 'daily' ? `Партия дня №${dayOf(G)}, стол` : 'Стол'} «${TABLES[G.table].n}», рынок «${G.sc.s.name}».`,
    ...(day ? { b: 'Скопировать результат', go: e => copy(e.target, brag(day)) } : c ? { b: pass ? 'Играть ' + CUP[G.cup + 1].n.toLowerCase() : 'Кубок заново', go: () => fresh('game', () => cupGame(pass ? G.cup + 1 : 0, o1)) } : plain) };
}
// В скольких периодах не хватило товара (nl) и сколько раз осталось лишнее (ov)
const missed = H => ({ nl: H.filter(h => h.firms[ME].lost > h.firms[ME].goods * .04).length, ov: H.filter(h => h.firms[ME].inv > h.firms[ME].goods * .15).length });
const outcome = () => { const x = E('outcome'); if (x && !x.hidden) x.innerHTML = `<h2>Итог сезона</h2><ul class="why">${seasonSum(PROF.league).map(t => `<li>${t}</li>`).join('')}</ul>`; };
function final() {
  if (!G.done) { autoplay(); return; }
  const R = last(), { o, p } = ranks(R), pl = p[ME], w = o[0], me = R.firms[ME], H = G.hist.slice(1), sumM = (i, k) => G.moves.reduce((s, D) => s + D[i][k], 0), cmp = (a, b) => a > b * 1.25 || b > a * 1.25;
  const lost = M.sum(H, h => h.firms[ME].lost * h.firms[ME].p), { nl, ov } = missed(H), times = n => `${n} ${plu(n, 'раз', 'раза', 'раз')}`, W = [];
  if (w !== ME) { const x = [['НИОКР', 'r'], ['маркетинг', 'm'], ['инвестиции', 'c']].filter(([, k]) => cmp(sumM(ME, k), sumM(w, k))).map(([n, k]) => `${n} ${usd(sumM(w, k))} против ваших ${usd(sumM(ME, k))}`); if (x.length) W.push(`Победитель, «${esc(nameOf(w))}», вкладывал иначе: ${x.join(', ')}.`); }
  if (nl) W.push(`${times(nl)} не хватило товара, мимо прошло заказов на ${usd(lost)}. Цена была низкой или выпуск маленьким.`);
  if (ov) W.push(`${times(ov)} на складе оставалось больше 15% товара. Цена была выше, чем готов был платить рынок.`);
  const mx = Math.max(...R.firms.map(f => Math.max(1, f.rif))), bar = f => { const a = Math.max(0, f.parts[0]), b = f.rif - f.parts[0]; return `<b style="width:${(100 * a / mx * .98).toFixed(1)}%"></b><i style="width:${(100 * b / mx * .98).toFixed(1)}%"></i>`; };
  const fold = (id, n) => `<details id="${id}"><summary>${n}</summary><div></div></details>`, { h, p: text, b, go, over } = headline(pl, me), s = PROF.league, mine = G.kind === 'league' && spot(s, G) >= 0;
  E('final').innerHTML = `<div class="view" aria-hidden="true"></div><div class="podium"><h1>${h}</h1><p>${text}</p><div class="row"><button class="go" type="button" id="fN">${b}</button>${G.e === Game.E ? '<button class="alt" type="button" id="fA">Повторить эту партию</button>' : ''}<button class="alt" type="button" id="fH">На главную</button></div>${['free', 'cup', 'league'].includes(G.kind) && dare(G, pl, G.result.rif) ? '<button class="link" type="button" id="fC">Вызвать друга на эту же партию</button>' : ''}</div>
  <section id="outcome" ${over ? '' : 'hidden'}></section>
  <section id="rev"></section>
  ${mine ? `<h2>Таблица сезона</h2><div class="box" id="ftable" style="margin-top:12px">${standings(s)}</div>` : ''}
  <h2>Итоговая таблица${mine ? ' партии' : ''}</h2><div class="box" style="margin-top:12px"><div class="key"><span>накопленная прибыль</span><span class="o">остальные пять показателей</span></div><div class="bars">${o.map((i, k) => `<div class="${i === ME ? 'me' : ''}"><span>${k + 1}</span><b>${esc(nameOf(i))}</b><div class="tr">${bar(R.firms[i])}</div><em>${num(R.firms[i].rif)}</em></div>`).join('')}</div></div>${W.length ? `<ul class="why">${W.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
  ${fold('dP', 'Лучшая цена и выпуск при ваших вложениях')}${fold('dC', 'Графики партии')}${fold('dD', 'Решения всех фирм')}`;
  if (over) outcome(); E('fH').onclick = () => { calm(); G = null; show('home'); }; E('fN').onclick = go; if (E('fA')) E('fA').onclick = again; if (E('fC')) { const g = G; E('fC').onclick = e => copy(e.target, invite(g, pl, g.result.rif), 'Вызов скопирован, отправьте его другу'); }
  let fv = G.T; const all = () => { const D = Q('div', E('dD')), H = G.hist[fv]; D.innerHTML = `<div class="pers"><span class="mut">Период</span>${G.moves.map((_, i) => `<button type="button" data-f="${i + 1}" aria-pressed="${i + 1 === fv}">${i + 1}</button>`).join('')}</div><div class="box scroll"><table><thead><tr><th class="name">Фирма</th><th>Цена</th><th>Выпуск</th><th>Маркетинг</th><th>Инвестиции</th><th>НИОКР</th><th>Заказы</th><th>Продано</th><th>Прибыль</th><th>РИФ</th></tr></thead><tbody>${ranks(H).o.map(i => { const x = H.firms[i]; return `<tr class="${i === ME ? 'me' : ''}"><td class="name"><b>${esc(nameOf(i))}</b></td><td>$${x.p}</td><td>${num(x.q)}</td><td>${usd(x.m)}</td><td>${usd(x.c)}</td><td>${usd(x.r)}</td><td>${num(x.orders)}</td><td>${num(x.sold)}</td><td class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</td><td>${num(x.rif)}</td></tr>`; }).join('')}</tbody></table></div>`; };
  const fill1 = { dP: D => { D.innerHTML = `<div class="box">${byPeriod()}</div>`; }, dC: D => { D.innerHTML = tCharts(); drawAll(D, G.hist); }, dD: all };
  for (const k in fill1) E(k).ontoggle = e => { const D = Q('div', e.target); if (e.target.open && !D.innerHTML) fill1[k](D); };
  E('dD').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { fv = +b.dataset.f; all(); Q(`[data-f="${fv}"]`, E('dD')).focus(); } };
  finalStage(); review();
}
// Макет финала: последний период, на табличках места
function finalStage(tau) { const R = last(), pl = ranks(R).p; Stage.names(R.firms.map((_, i) => nameOf(i))); Stage.mood({}); Stage.show(R, { lost: 0 }, tau); Stage.signs('place', { t: pl, h: R.firms.map(x => Math.max(1, x.rif)) }); Stage.face(0); Stage.shot('final', Q('.view', E('final')), 1.4); }
function cupGame(k, o = form()) { const c = CUP[k]; begin({ name: o.name, table: c.table, scen: c.scen[Math.floor(Math.random() * c.scen.length)], T: 8, timer: o.timer, hints: o.hints, cup: k }); }

