// --- Пять решений ---------------------------------------------------------------
const cap = 5e4, money = { to: v => 1000 * Math.pow(v / cap, 1 / 1.75), from: x => Math.round(cap * Math.pow(x / 1000, 1.75) / 100) * 100, ticks: [[0, '0'], [2e3, '2'], [5e3, '5'], [1e4, '10'], [2e4, '20'], [3e4, '30'], [5e4, '50 тыс.']], minor: [1e3, 3e3, 4e3, 7500, 15e3, 25e3, 4e4] };
const sizeNow = () => M.size(G.S.firms[ME].K);
const DEC = [
  { k: 'p', n: 'Цена', to: v => 1000 * Math.log(v / 5) / Math.log(40), from: x => Math.round(5 * Math.pow(40, x / 1000)), ticks: [[5, '5'], [10, '10'], [20, '20'], [30, '30'], [40, '40'], [60, '60'], [100, '100'], [200, '200']], minor: [6, 7, 8, 9, 12, 14, 16, 18, 25, 35, 50, 70, 80, 90, 120, 140, 160, 180], mark: [40], min: 1, max: 200 },
  { k: 'q', n: 'Выпуск', to: v => 1000 * v / sizeNow(), from: x => Math.floor(x / 1000 * sizeNow()), pc: true, ticks: [[0, '0'], [.2, '20'], [.4, '40'], [.6, '60'], [.8, '80'], [1, '100%']], minor: [.1, .3, .5, .7, .85, .9, .95], mark: [.8], min: 0, get max() { return G ? Math.floor(sizeNow()) : 1; } },
  { k: 'm', n: 'Маркетинг', ...money, min: 0, max: cap }, { k: 'c', n: 'Инвестиции', ...money, min: 0, max: cap }, { k: 'r', n: 'НИОКР', ...money, min: 0, max: cap }];
// Место на шкале с учётом ширины бегунка. Риски под ней: чужие решения прошлого периода. Высокая риска: порог цены $40 и загрузка 80%
const atX = x => `calc(7px + (100% - 14px) * ${cl(x, 0, 1).toFixed(4)})`, onScale = (d, v) => d.pc ? v / sizeNow() : d.to(Math.max(d.k === 'p' ? 5 : 0, v)) / 1000;
E('decs').innerHTML = DEC.map(d => `<div class="dec" data-k="${d.k}"><label for="n-${d.k}">${d.n}</label><small id="h-${d.k}"></small><span class="val">${d.pc ? '' : '<span>$</span>'}<input type="text" inputmode="numeric" id="n-${d.k}" autocomplete="off" aria-describedby="h-${d.k}">${d.pc ? '<u>шт.</u>' : ''}</span><div class="scale">${(d.mark || []).map(v => `<i class="k" style="left:${atX(d.pc ? v : d.to(v) / 1000)}"></i>`).join('')}${d.pc ? '' : '<i class="r"></i>'.repeat(7)}<input type="range" min="0" max="1000" id="s-${d.k}" aria-label="${d.n}, шкала"></div></div>`).join('');
DEC.forEach(d => {
  const n = E('n-' + d.k), s = E('s-' + d.k);
  s.addEventListener('input', () => { G.draft[d.k] = cl(d.from(+s.value), d.min, d.max); n.value = num(G.draft[d.k]); room(d); say(d); touched(); });
  n.addEventListener('focus', () => { n._was = G.draft[d.k]; n.select(); });
  n.addEventListener('input', () => { const v = read(n.value); G.draft[d.k] = v == null ? n._was ?? G.draft[d.k] : cl(v, d.min, d.max); if (v > d.max) n.value = num(d.max); seek(d); touched(); });
  n.addEventListener('blur', () => { if (G) { fill(); touched(); } });
  n.addEventListener('keydown', e => { const b = d.k === 'p' ? 1 : d.k === 'q' ? 10 : 100, st = e.key === 'ArrowUp' ? b : e.key === 'ArrowDown' ? -b : 0; if (st) { e.preventDefault(); G.draft[d.k] = cl(G.draft[d.k] + st, d.min, d.max); fill(); touched(); } if (e.key === 'Enter') n.blur(); });
});
// Ввод: запятая и точка отделяют дробь, а перед ровно тремя цифрами тысячи (12,000), «к» и «тыс» умножают на тысячу.
// Непонятное и пустое не принимаем, остаётся прежнее значение
function read(s) { const m = s.replace(/^([\s$]*[1-9]\d?\d?)[.,](\d{3})\s*$/, '$1$2').replace(/[\s$]/g, '').match(/^(\d+(?:[.,]\d*)?|[.,]\d+)(к|k|т|тыс\.?)?$/i); return m ? Math.round(parseFloat(m[1].replace(',', '.')) * (m[2] ? 1000 : 1)) : null; }
const seek = d => { E('s-' + d.k).value = cl(d.to(Math.max(d.k === 'p' ? 5 : 0, G.draft[d.k])), 0, 1000); room(d); say(d); };
// Заливка шкалы и поле по ширине числа, чтобы доллар стоял вплотную
const room = d => { const n = E('n-' + d.k), t = n.value || '0', k = t.replace(/\D/g, '').length; E('s-' + d.k).style.setProperty('--x', atX(onScale(d, G.draft[d.k]))); n.style.width = `calc(${Math.max(1, k)}ch + ${((t.length - k) * .22 + .1).toFixed(2)}em)`; };
const say = d => { const v = G.draft[d.k]; E('s-' + d.k).setAttribute('aria-valuetext', d.k === 'q' ? `${num(v)} ${plu(v, 'штука', 'штуки', 'штук')}, ${pct(v / sizeNow())} мощности` : usd(v)); };
function fill() { DEC.forEach(d => { E('n-' + d.k).value = num(G.draft[d.k]); seek(d); }); }
function touched() { desk(); stage(.11); if (G.hints) Stage.nudge(); if (sheet && tab === 'guess') pane(true); clearTimeout(saveT); saveT = setTimeout(save, 400); }

// Прогноз при ходе d: соперники из предположений G.as, рынок по условиям, которые знают все
const guess = d => Game.guess({ S: G.S, prev: last(), path: G.sc.seen(G.S.t + 1), T: G.T, as: G.as, d: d || G.draft });

const BUDGET = 'Сколько сможете потратить в следующем периоде вместе с обычным кредитом.';
function desk(full) {
  if (!G.sc.at(G.S.t + 1)) return;
  if (full) { // денежный тупик: остаётся только цена
    const d = G.draft, lock = Game.can(G.S.firms[ME], d, G.sc.at(G.S.t + 1)).broke; if (lock) d.q = d.m = d.c = d.r = 0;
    DEC.forEach(x => { E('n-' + x.k).disabled = E('s-' + x.k).disabled = lock && x.k !== 'p'; }); fill();
  }
  const v = deskView(), x = v.guess, d = G.draft, f = G.S.firms[ME], P = G.sc.at(G.S.t + 1), w = marketView().weights, goods = f.inv + d.q, left = v.spend.usual - v.limit - v.spend.sum, owe = ['Кредит', Math.max(0, v.need), usd, v.need > v.limit];
  if (full) DEC.forEach(y => document.querySelectorAll(`[data-k="${y.k}"] .r`).forEach((e, j) => { e.style.left = atX(onScale(y, last().firms[j + 1][y.k])); e.hidden = G.hist.length < 2; }));
  // Коротко у решения, полностью во всплывающей подсказке. Доли выбора покупателя стоят у цены, маркетинга и НИОКР
  const say4 = { p: tuned && tuned === d.p ? ['по прогнозу, вы меняли план'] : [`${share(w.p)} выбора`, d.p > 40 ? 'выше порога $40' : ''], q: [v.note.q], m: [`${share(w.m)} выбора`, v.note.m], c: v.end ? ['в РИФ только мощность'] : v.more > 0 ? [`+${pcs(v.more)}`, 'штука −' + v.note.c[1].split(' на ')[1]] : v.more < 0 ? [`−${pcs(-v.more)} мощности`] : ['мощность та же'], r: [`${share(w.r)} выбора`, `всего ${usd(f.Hr + d.r)}`] };
  for (const k in say4) { E('h-' + k).innerHTML = parts(say4[k]); E('h-' + k).title = [].concat(v.note[k]).join(''); }
  // Четыре числа: с прогнозом про спрос, без прогноза только про деньги и фабрику
  const g = E('guess'), F = E('facts'); F.hidden = G.hints; g.hidden = !G.hints;
  if (!G.hints) cells(F, [['Расходы', v.spend.sum, usd], v.need > 0 ? owe : ['Останется денег', left, usd, false, '', 'Останется'], ['Себестоимость', d.q ? M.unitCost(d.q, f.K, P) : null, cents], ['Следующая штука', d.q ? Math.max(0, M.marginalCost(d.q, f.K, P)) : null, cents, false, '', 'Ещё штука']]);
  else if (x) { if (!Q('.facts', g)) g.innerHTML = '<dl class="facts"></dl>'; cells(Q('.facts', g), [['Заказы', x.orders, num, x.few], ['Прибыль', x.profit, usd, x.profit < 0], ...(v.end ? [] : [['Бюджет потом', x.budget, usd, false, BUDGET]]), owe]); }
  else g.innerHTML = '<p class="mut">Соперники думают. Прогноз появится, когда все семь фирм сдадут решения.</p>';
  // Одна строка под числами
  const [a, b] = x ? x.stock.split(/ (?=[\d+−])/) : [];
  E('cash').title = v.cash.bad ? v.cash.text : ''; E('cash').className = v.cash.long ? 'no long' : v.cash.bad ? 'no' : ''; E('cash').innerHTML = parts(v.cash.bad ? [v.cash.text.replace('99% годовых', '99%')] : !G.hints ? [`К продаже <b>${pcs(goods)}</b>${f.inv ? `, из них на складе ${num(f.inv)}` : ''}`] : x ? [b ? `${a} <b>${b}</b> из ${num(x.goods)}` : a, `при цене соперников $${x.rivals}, <button class="link in" id="tog" type="button">поменять</button>`] : []); if (E('tog')) E('tog').onclick = () => openSheet('guess');
  lesson(x && x.raw); E('brief').innerHTML = v.brief.map(y => `<span>${y.loan ? y.loan + (y.of || '') : y}</span>`).join(' · ');
  E('close').disabled = v.close.off; E('close').textContent = v.close.text; E('say').className = v.say.kind; E('say').textContent = v.say.kind || !v.sealed ? v.say.text : ''; E('game').dataset.ready = v.sealed ? 1 : 0;
}
// Крупные числа: настоящий текст на месте сразу, а глаз видит, как они перетекают (::before)
const moving = new Map(), still = matchMedia('(prefers-reduced-motion:reduce)'); let mraf = 0;
function flow(dd, v, fmt) {
  const t = v == null ? '—' : fmt(v), o = moving.get(dd); if (!dd.firstChild) dd.append(document.createElement('span')); dd.firstChild.textContent = t; dd.className = t.length > 9 ? 'l' : '';
  if (!o || o.fmt !== fmt || v == null || still.matches) { moving.set(dd, { v: v ?? 0, to: v ?? 0, fmt }); return; }
  o.to = v; if (o.v !== v) { dd.classList.add('flow'); dd.dataset.f = fmt(o.v); if (!mraf) mraf = requestAnimationFrame(glide); }
}
function glide() { mraf = 0; let on = false; for (const [dd, o] of moving) { if (!dd.isConnected) { moving.delete(dd); continue; } if (o.v === o.to) continue; o.v += (o.to - o.v) * .24; if (Math.abs(o.to - o.v) < (o.fmt === cents ? .006 : .6)) { o.v = o.to; dd.classList.remove('flow'); } else { on = true; dd.dataset.f = o.fmt(o.v); } } if (on) mraf = requestAnimationFrame(glide); }
// Числа под решениями: [название, число, вид, плохо, пояснение, название для телефона]
function cells(box, L) { const key = L.map(x => x[0]).join(); if (box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = L.map(x => `<div${x[4] ? ` title="${x[4]}"` : ''}><dt${x[5] ? ` data-s="${x[5]}"` : ''}>${x[0]}</dt><dd></dd></div>`).join(''); } L.forEach((x, i) => { const dd = box.children[i].lastChild; flow(dd, x[1], x[2]); if (x[3]) dd.classList.add('neg'); }); }

// Прошлые решения не по карману: урезаем сразу, по тому же правилу, что часы и «Доиграть без меня»
function afford(d) { const P = G.sc.at(G.S.t + 1); return Game.can(G.S.firms[ME], d, P).ok ? d : lessen(d, Brain.fit(G.S, ME, d, P)); }
// d: чего хотели, x: на что хватило. Строка стоит, пока игрок не тронул урезанное. Меньше $10 это округление
const CUTS = { c: 'инвестиции', r: 'НИОКР', m: 'маркетинг', q: 'выпуск' };
function lessen(d, x) {
  const L = Object.keys(CUTS).filter(k => d[k] - x[k] >= 10);
  if (L.length) G.less = { ...x, say: L.join() === 'c' ? `Инвестиции уменьшены до ${usd(x.c)}: столько даёт банк.` : `Банк даёт меньше: ${L.map(k => `${CUTS[k]} ${k === 'q' ? num(x.q) : usd(x[k])}`).join(', ')}.` };
  return x;
}

// Второе нажатие подряд и зажатый Enter период не закрывают
E('close').onclick = e => { if (e.detail > 1 || Date.now() - shut < (phase ? 1000 : 450)) return; if (phase) nextTurn(); if (!G.sealed) { wait = true; desk(); } else close(); };
E('close').onkeydown = e => { if (e.repeat) e.preventDefault(); };
function close(force) {
  const t = G.S.t + 1, P = G.sc.at(t); let d = { ...G.draft }; DEC.forEach(x => { d[x.k] = cl(Math.round(d[x.k]), x.min, x.max); });
  const over = !Game.can(G.S.firms[ME], d, P).ok; if (over) { if (!force) return; d = Brain.fit(G.S, ME, d, P); }
  const D = [d, ...G.sealed.slice(1)], K0 = G.S.firms[ME].K, x = G.hints && guess(d);
  G.fc[t - 1] = x ? { o: x.orders, pr: x.profit, ...G.as } : null; // что обещал прогноз, для сверки в «Итогах»
  G.moves.push(D); G.snaps.push(clone(G.S)); G.hist.push(M.step(G.S, D, G.sc.real[t]));
  G.sealed = null; G.survey = null; G.as = null; G.till = document.hidden ? 0 : Date.now() + G.timer * 6e4; shut = Date.now();
  late = force ? `Время вышло, отправлено: цена ${usd(d.p)}, выпуск ${pcs(d.q)}, маркетинг ${usd(d.m)}, инвестиции ${usd(d.c)}, НИОКР ${usd(d.r)}.${over ? ' На всё денег не хватало, часть расходов урезана.' : ''}` : ''; 
  view = null; tab = 'sum';
  if (G.S.t === G.T) { finish(); return; }
  G.less = null; G.draft = G.script ? replay() : afford(Game.carry(d, K0, G.S.firms[ME].K));
  save(); think(); closed(x);
}
