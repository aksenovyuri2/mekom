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
  save(); final.fresh = true; show('final');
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
  return `<p class="mut">Лучшие цена, выпуск и маркетинг каждого периода, если инвестиции и НИОКР оставить вашими. Товар на складе считается за часть прибыли, поэтому лучший ход иногда приносит меньше денег сразу. Всего упущено ${usd(miss)}.</p><table class="stack"><thead><tr><th>Ваш ход → лучший</th><th>Цена</th><th>Выпуск</th><th>Маркетинг</th><th>Прибыль</th></tr></thead><tbody>${an.map(({ t, x, b }) => `<tr>${td('', 'Период ' + t)}${td('Цена', `<span>$${x.p} → <b>$${b.d.p}</b></span>`)}${td('Выпуск', `<span>${num(x.q)} → <b>${num(b.d.q)}</b></span>`)}${td('Маркетинг', `<span>${usd(x.m)} → <b>${usd(b.d.m)}</b></span>`)}${td('Прибыль', `<span><span class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</span> → <b>${usd(b.x.profit)}</b></span>`)}</tr>`).join('')}</tbody></table>`;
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
let near = false, slimmed = false; // камера у вашего участка, макет на телефоне сжат
const fold = (id, n) => `<details id="${id}"><summary>${n}</summary><div></div></details>`;
function final() {
  dock(); if (!G.done) { autoplay(); return; }
  const R = last(), { o, p } = ranks(R), pl = p[ME], w = o[0], H = G.hist.slice(1), sumM = (i, k) => G.moves.reduce((s, D) => s + D[i][k], 0), cmp = (a, b) => a > b * 1.25 || b > a * 1.25;
  const lost = M.sum(H, h => h.firms[ME].lost * h.firms[ME].p), { nl, ov } = missed(H), times = n => `${n} ${plu(n, 'раз', 'раза', 'раз')}`, W = [];
  if (w !== ME) { const x = [['НИОКР', 'r'], ['маркетинг', 'm'], ['инвестиции', 'c']].filter(([, k]) => cmp(sumM(ME, k), sumM(w, k))).map(([n, k]) => `${n} ${usd(sumM(w, k))} против ваших ${usd(sumM(ME, k))}`); if (x.length) W.push(`Победитель, «${esc(nameOf(w))}», вкладывал иначе: ${x.join(', ')}.`); }
  if (nl) W.push(`${times(nl)} не хватило товара, мимо прошло заказов на ${usd(lost)}. Цена была низкой или выпуск маленьким.`);
  if (ov) W.push(`${times(ov)} на складе оставалось больше 15% товара. Цена была выше, чем готов был платить рынок.`);
  const mx = Math.max(...R.firms.map(f => Math.max(1, f.rif))), bar = f => { const a = Math.max(0, f.parts[0]), b = f.rif - f.parts[0]; return `<b style="width:${(100 * a / mx).toFixed(1)}%"></b><i style="width:${(100 * b / mx).toFixed(1)}%"></i>`; };
  const { h, p: text, b, go, over } = headline(pl, R.firms[ME]), s = PROF.league, mine = G.kind === 'league' && spot(s, G) >= 0, n = G.T + (mine ? 1 : 0), stop = f => Array.from({ length: n + 1 }, (_, k) => `<li>${f(k)}</li>`).join('');
  final.pts = mine ? League.table(s).reduce((a, x) => { a.t[x.i] = x.pts; a.pl[x.i] = x.place; return a; }, { t: [], pl: [] }) : null;
  E('final').innerHTML = `<div class="duo"><div class="fin podium">
    <header class="top"><b class="logo">МЭКОМ</b><span class="mode">${text.includes(G.sc.s.name) ? '' : placeView()}</span><button class="lamp" type="button" data-lamp></button></header>
    <div class="ttl"><h1>${h}</h1><p>${text}</p></div>
    <div class="vw"><div class="view" aria-hidden="true"></div><p id="fcap" hidden>Контур: лучший ход</p><ol class="eight" id="f8"></ol></div>
    <div class="now"><p id="fnow"></p><button class="link" type="button" id="fplay">Смотреть с начала</button></div>
    <div class="rule" style="--n:${n + 1}"><i>Место</i><ol id="rP">${stop(k => k > G.T ? final.pts.pl[ME] : k ? ranks(G.hist[k]).p[ME] : '')}</ol><i>Период</i><ol id="rT">${stop(k => k > G.T ? 'сезон' : k || 'старт')}</ol><div><input type="range" id="fR" min="0" max="${n}" step="1" aria-label="Период партии на макете"></div></div>
  </div>
  <div class="tale">
    <div class="acts"><button class="go" type="button" id="fN">${b}</button><div class="row">${G.e === Game.E ? '<button class="alt" type="button" id="fA">Повторить эту партию</button>' : ''}${['free', 'cup', 'league'].includes(G.kind) && dare(G, pl, G.result.rif) ? '<button class="alt" type="button" id="fC">Вызвать друга на эту же партию</button>' : ''}<button class="alt" type="button" id="fH">На главную</button></div></div>
    <section id="outcome" ${over ? '' : 'hidden'}></section>
    <section id="rev"></section>
  </div></div>
  <div class="tale more">
    ${mine ? `<section><h2>Таблица сезона</h2><div id="ftable">${standings(s)}</div></section>` : ''}
    <section><h2>Итоговая таблица${mine ? ' партии' : ''}</h2><ol class="bars">${o.map((i, k) => `<li class="${i === ME ? 'me' : ''}"><span>${k + 1}</span><b>${esc(nameOf(i))}</b><div class="tr" aria-hidden="true">${bar(R.firms[i])}</div><em>${num(R.firms[i].rif)}</em></li>`).join('')}</ol><p class="key"><span>накопленная прибыль</span><span class="o">остальные пять показателей РИФ</span></p>${W.length ? `<ul class="why">${W.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</section>
    <section>${fold('dP', 'Лучшая цена и выпуск при ваших вложениях')}${fold('dC', 'Графики партии')}${fold('dD', 'Решения всех фирм')}</section>
  </div>`;
  if (over) outcome(); E('fH').onclick = () => { calm(); G = null; show('home'); }; E('fN').onclick = go; if (E('fA')) E('fA').onclick = again; if (E('fC')) { const g = G; E('fC').onclick = e => copy(e.target, invite(g, pl, g.result.rif), 'Вызов скопирован, отправьте его другу'); }
  const fill1 = { dP: D => { D.innerHTML = byPeriod(); }, dC: D => { D.innerHTML = tCharts(); drawAll(D, G.hist); }, dD: every };
  for (const k in fill1) E(k).ontoggle = e => { const D = Q('div', e.target); if (e.target.open && !D.innerHTML) fill1[k](D); };
  E('dD').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { reel(+b.dataset.f, true); Q(`[data-f="${b.dataset.f}"]`, E('dD')).focus(); } };
  E('fR').oninput = e => { const v = +e.target.value; stop(); reel(v, true); }; E('fplay').onclick = () => play(n);
  Q('[data-lamp]', E('final')).onclick = Q('[data-lamp]', E('game')).onclick; lamp(); dock(true);
  const first = final.fresh; final.fresh = false; at = over ? n : G.T; byHand = near = false; eye = 0; review(); finalStage(); if (first) play(at); // камера встаёт по конечным высотам табличек
}
// Макет финала: то, что стоит на линейке. Зовём ещё раз, когда макет поднялся после загрузки страницы
function finalStage(d = 1.2) {
  Stage.mood();
  if (E('fR')) { E('fplay').hidden = !Stage.ok || still.matches; reel(at, byHand); } else { Stage.face(0); Stage.best(null); Stage.note(null); Stage.names(null); Stage.show(last()); Stage.signs('price'); }
  finalShot(d);
}
// Камера подходит к вашему участку, когда ход выбрали ступенью разбора или когда на телефоне прилипла только полоска макета
const finalShot = d => Stage.shot(near || slimmed ? 'firm' : 'final', Q('.view', E('final')), d);
// Решения всех фирм в периоде, который стоит на линейке
function every() {
  const D = Q('div', E('dD')), k = cl(at, 1, G.T), H = G.hist[k], { o } = ranks(H), minus = x => x.profit < 0 ? 'neg' : '';
  const table = (heads, cells) => `<table class="tight"><thead><tr><th>Фирма</th>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${o.map(i => `<tr class="${i === ME ? 'me' : ''}"><td><b>${esc(nameOf(i))}</b></td>${cells(H.firms[i]).join('')}</tr>`).join('')}</tbody></table>`, td = (v, c = '') => `<td class="${c}">${v}</td>`;
  D.innerHTML = `<div class="pers"><span class="mut">Период</span>${G.moves.map((_, i) => `<button type="button" data-f="${i + 1}" aria-pressed="${i + 1 === k}">${i + 1}</button>`).join('')}</div>
  ${table(['Цена', 'Выпуск', 'Маркетинг', 'Инвестиции', 'НИОКР'], x => [td('$' + x.p), td(num(x.q)), td(usd(x.m)), td(usd(x.c)), td(usd(x.r))])}
  ${table(['Заказы', 'Продано', 'Прибыль', 'РИФ'], x => [td(num(x.orders)), td(num(x.sold)), td(usd(x.profit), minus(x)), td(num(x.rif))])}`;
}

// --- Линейка: партия от старта до конца ------------------------------------------------------
// at: что на макете. 0 старт, 1..T периоды, T + 1 очки сезона. Контур лучшего хода виден, только когда период выбрал игрок
let at = 0, byHand = false, eye = 0; // eye: чей путь на линейке, 0 ваш
function reel(v, by, close) { // close: ход выбрали в разборе
  if (!E('fR')) return; if (close) eye = 0; const R = G.hist[Math.min(v, G.T)], { o, p } = ranks(R), x = R.firms[eye], P = v > G.T ? final.pts : null, k = by && !P ? v : 0, b = k && !eye && G.review ? G.review.best[k - 1] : null; at = v; byHand = !!by; const fly = near !== !!(close && b); near = !!(close && b);
  const who1 = eye ? `«${nameOf(eye)}», ` : '', say = P ? eye ? `Сезон: ${who1}${nth(P.pl[eye])} место, ${pts(P.t[eye])}` : stand(PROF.league, after(League.cur(PROF.league))) : v ? `${v === G.T ? 'Конец партии' : 'Период ' + v}: ${who1}${nth(p[eye])} место, РИФ ${num(x.rif)}` : 'Старт: все восемь фирм одинаковые';
  E('fnow').textContent = say; E('fR').value = v; E('fR').setAttribute('aria-valuetext', say); E('fR').style.setProperty('--x', `calc(7px + (100% - 14px) * ${(v / +E('fR').max).toFixed(4)})`);
  for (const l of ['rP', 'rT']) [...E(l).children].forEach((e, i) => { e.className = i === v ? 'on' : i < v ? 'was' : ''; if (l === 'rP' && i) e.textContent = i > G.T ? final.pts.pl[eye] : ranks(G.hist[i]).p[eye]; });
  Stage.names(R.firms.map((_, i) => nameOf(i)), P && P.pl); Stage.show(R, { lost: R.firms[ME].lost || 0 }); Stage.face(eye);
  if (!v || near || slimmed) Stage.signs('none'); else if (P) Stage.signs('points', { t: P.t, h: P.t.map(y => Math.max(1, y)) }); else Stage.signs('place', { t: p, h: R.firms.map(f => Math.max(1, f.rif)) });
  let note = null; if (b) { // чем лучший ход отличается: сколько мощности и НИОКР
    const S = G.snaps[k - 1].firms[ME], cap = M.size(S.K + b.c - G.sc.at(k).dep * S.K), more = Math.round(cap - x.sizeNext), r = Math.round((b.r - G.moves[k - 1][ME].r) / 100) * 100;
    Stage.best({ cap, lab: S.Hr + b.r, mkt: b.m }); note = { wire: Math.abs(more) > 9 ? `${more > 0 ? '+' : '−'}${pcs(Math.abs(more))}` : '', lab: Math.abs(r) > 99 ? (r > 0 ? '+' : '') + usd(r) : '' };
  } else Stage.best(null);
  Stage.note(note); E('fcap').hidden = !b || !Stage.ok;
  if (!Stage.ok) E('f8').innerHTML = o.map((i, j) => `<li class="${i === ME ? 'me' : ''}"><b>${v ? j + 1 : ''}</b><span>${esc(nameOf(i))}</span><em>${P ? pts(P.t[i]) : `РИФ ${num(R.firms[i].rif)}`}</em></li>`).join('');
  if (fly) finalShot(.8); if (k && verdict.choose) verdict.choose(k); if (E('dD').open) every();
}
// Показать партию от старта до отметки n. По часам, а не по кадрам: на слабой видеокарте показ не растянется, лишние отметки пропустит
let shown = 0;
function play(n) {
  stop(); if (!Stage.ok || still.matches) { reel(n); return; } const g = G, d = Math.min(270, 2200 / n), t0 = performance.now() + 400; play.end = n; reel(0);
  const step = () => { if (G !== g || !E('fR')) { shown = 0; return; } const k = cl(Math.floor((performance.now() - t0) / d) + 1, 1, n); if (k !== at) reel(k); shown = k < n ? setTimeout(step, d / 2) : 0; }; shown = setTimeout(step, 400);
}
const stop = () => { clearTimeout(shown); shown = 0; }, hurry = () => { if (shown) { stop(); reel(play.end); } Stage.skip(); }; // любое нажатие досматривает сразу
E('final').addEventListener('pointerdown', () => { if (shown) hurry(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !E('final').hidden) hurry(); });
// На финале нажатие на участок ведёт линейку по пути этой фирмы, на стол или на свой: снова ваш
{ const table = Stage.onpick; Stage.onpick = i => { if (E('final').hidden || !E('fR')) { table(i); return; } if (shown) { hurry(); return; } eye = i > 0 && i !== eye ? i : 0; reel(at, byHand); }; }
// На телефоне макет вместе с линейкой прилипает к верху, пока на экране разбор: для этого он стоит внутри шапки финала
const slim = matchMedia('(max-width:699px)'), berth = E('stage').parentNode;
function dock(on) {
  if (!on) { near = slimmed = false; stop(); } const s = E('stage'), f = Q('.fin', E('final')), to = on && f && slim.matches ? f : berth; if (s.parentNode !== to) to.prepend(s);
  if (on && f) root.style.setProperty('--pin', Q('.vw', f).offsetTop + 'px');
}
for (const [q, e] of [[slim, 'change'], [window, 'resize']]) q.addEventListener(e, () => { if (!E('final').hidden) { dock(true); squash(); } });
// Прилип: макет сжимается, чтобы разбор было где читать. Высоту на странице держит отступ, текст не прыгает
function squash() {
  const f = Q('.duo .fin', E('final')); if (!f) return; const pin = Q('.vw', f).offsetTop, on = slim.matches && Stage.ok && scrollY > pin + (slimmed ? 4 : 24); if (on === slimmed && f.classList.contains('slim') === on) return;
  slimmed = on; const h = f.offsetHeight; f.style.marginBottom = ''; f.classList.toggle('slim', on); if (on) f.style.marginBottom = h - f.offsetHeight + 'px'; reel(at, byHand, near); finalShot(0);
}
addEventListener('scroll', () => { if (!E('final').hidden) squash(); }, { passive: true });
document.fonts?.ready.then(() => { if (!E('final').hidden) dock(true); });

function cupGame(k, o = form()) { const c = CUP[k]; begin({ name: o.name, table: c.table, scen: c.scen[Math.floor(Math.random() * c.scen.length)], T: 8, timer: o.timer, hints: o.hints, cup: k }); }

