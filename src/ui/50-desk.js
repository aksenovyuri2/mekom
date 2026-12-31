// --- Пять решений ---------------------------------------------------------------
const cap = 5e4, money = { to: v => 1000 * Math.pow(v / cap, 1 / 1.75), from: x => Math.round(cap * Math.pow(x / 1000, 1.75) / 100) * 100, ticks: [[0, '0'], [2e3, '2'], [5e3, '5'], [1e4, '10'], [2e4, '20'], [3e4, '30'], [5e4, '50 тыс.']], minor: [1e3, 3e3, 4e3, 7500, 15e3, 25e3, 4e4] };
const sizeNow = () => M.size(G.S.firms[ME].K);
const DEC = [
  { k: 'p', n: 'Цена', to: v => 1000 * Math.log(v / 5) / Math.log(40), from: x => Math.round(5 * Math.pow(40, x / 1000)), ticks: [[5, '5'], [10, '10'], [20, '20'], [30, '30'], [40, '40'], [60, '60'], [100, '100'], [200, '200']], minor: [6, 7, 8, 9, 12, 14, 16, 18, 25, 35, 50, 70, 80, 90, 120, 140, 160, 180], mark: [40], min: 1, max: 200 },
  { k: 'q', n: 'Выпуск', to: v => 1000 * v / sizeNow(), from: x => Math.floor(x / 1000 * sizeNow()), pc: true, ticks: [[0, '0'], [.2, '20'], [.4, '40'], [.6, '60'], [.8, '80'], [1, '100%']], minor: [.1, .3, .5, .7, .85, .9, .95], mark: [.8], min: 0, get max() { return G ? Math.floor(sizeNow()) : 1; } },
  { k: 'm', n: 'Маркетинг', ...money, min: 0, max: cap }, { k: 'c', n: 'Инвестиции', ...money, min: 0, max: cap }, { k: 'r', n: 'НИОКР', ...money, min: 0, max: cap }];
E('decs').innerHTML = DEC.map(d => {
  const pos = v => d.pc ? v * 100 : d.to(v) / 10, half = x => `calc(13px + (100% - 26px) * ${(x / 100).toFixed(4)})`;
  return `<div class="dec"><label for="n-${d.k}">${d.n}<small id="h-${d.k}"></small></label><input type="text" inputmode="numeric" id="n-${d.k}" autocomplete="off"><div class="scale"><div class="rule">${(d.mark || []).map(v => `<i class="k" style="left:${half(pos(v))}"></i>`).join('')}${d.minor.map(v => `<i style="left:${half(pos(v))}"></i>`).join('')}${d.ticks.map(([v]) => `<i class="l" style="left:${half(pos(v))}"></i>`).join('')}</div><input type="range" min="0" max="1000" id="s-${d.k}" aria-label="${d.n}, шкала">${d.ticks.map(([v, l]) => `<span ${d.k === 'p' && v === 30 ? 'class="x" ' : ''}style="left:${half(pos(v))}">${l}</span>`).join('')}</div></div>`;
}).join('');
DEC.forEach(d => {
  const n = E('n-' + d.k), s = E('s-' + d.k);
  s.addEventListener('input', () => { G.draft[d.k] = cl(d.from(+s.value), d.min, d.max); n.value = num(G.draft[d.k]); say(d); touched(); });
  n.addEventListener('focus', () => { n._was = G.draft[d.k]; n.select(); });
  n.addEventListener('input', () => { const v = read(n.value); G.draft[d.k] = v == null ? n._was ?? G.draft[d.k] : cl(v, d.min, d.max); if (v > d.max) n.value = num(d.max); seek(d); touched(); });
  n.addEventListener('blur', () => { if (G) { fill(); touched(); } });
  n.addEventListener('keydown', e => { const b = d.k === 'p' ? 1 : d.k === 'q' ? 10 : 100, st = e.key === 'ArrowUp' ? b : e.key === 'ArrowDown' ? -b : 0; if (st) { e.preventDefault(); G.draft[d.k] = cl(G.draft[d.k] + st, d.min, d.max); fill(); touched(); } if (e.key === 'Enter') n.blur(); });
});
// Ввод: запятая и точка отделяют дробь, а перед ровно тремя цифрами тысячи (12,000), «к» и «тыс» умножают на тысячу.
// Непонятное и пустое не принимаем, остаётся прежнее значение
function read(s) { const m = s.replace(/^([\s$]*[1-9]\d?\d?)[.,](\d{3})\s*$/, '$1$2').replace(/[\s$]/g, '').match(/^(\d+(?:[.,]\d*)?|[.,]\d+)(к|k|т|тыс\.?)?$/i); return m ? Math.round(parseFloat(m[1].replace(',', '.')) * (m[2] ? 1000 : 1)) : null; }
const seek = d => { E('s-' + d.k).value = cl(d.to(Math.max(d.k === 'p' ? 5 : 0, G.draft[d.k])), 0, 1000); say(d); };
const say = d => { const v = G.draft[d.k]; E('s-' + d.k).setAttribute('aria-valuetext', d.k === 'q' ? `${num(v)} ${plu(v, 'штука', 'штуки', 'штук')}, ${pct(v / sizeNow())} мощности` : usd(v)); };
function fill() { DEC.forEach(d => { E('n-' + d.k).value = num(G.draft[d.k]); seek(d); }); }
function touched() { desk(); if (tab === 'guess') pane(true); clearTimeout(saveT); saveT = setTimeout(save, 400); }

// Прогноз при ходе d: соперники из предположений G.as, рынок по условиям, которые знают все
const guess = d => Game.guess({ S: G.S, prev: last(), path: G.sc.seen(G.S.t + 1), T: G.T, as: G.as, d: d || G.draft });

const BUDGET = 'Сколько сможете потратить в следующем периоде вместе с обычным кредитом.';
function desk(full) {
  const f = G.S.firms[ME], t = G.S.t + 1, P = G.sc.at(t), d = G.draft, sz = M.size(f.K), end = t === G.T;
  if (!P) return;
  if (full) { // денежный тупик: остаётся только цена
    const lock = Game.can(f, d, P).broke; if (lock) d.q = d.m = d.c = d.r = 0;
    DEC.forEach(x => { E('n-' + x.k).disabled = E('s-' + x.k).disabled = lock && x.k !== 'p'; }); fill();
  }
  const dep = P.dep * f.K, K2 = f.K + d.c - dep, more = Math.floor(M.size(K2)) - Math.floor(sz), cu = d.q > 0 ? M.unitCost(d.q, f.K) : 0, { ok, need, hard, broke } = Game.can(f, d, P);
  E('h-p').textContent = tuned && tuned === d.p ? 'по прогнозу, вы меняли план' : d.p > 40 ? 'выше порога $40' : ''; E('h-q').textContent = pct(d.q / sz) + ' мощности'; E('h-m').textContent = 'на один период';
  E('h-c').innerHTML = end ? 'в РИФ зачтётся только мощность' : more > 0 ? `<i>потом </i>+${pcs(more)}, штука дешевле на ${cents(15 * M.REF.K * (1 / f.K - 1 / K2))}` : more < 0 ? `фабрика уменьшится на ${pcs(-more)}` : 'фабрика не изменится';
  E('h-r').textContent = `всего ${usd(f.Hr + d.r)}, в среднем у всех ${usd(M.sum(last().firms, x => x.Hr) / N)}`;
  E('facts').innerHTML = [['Себестоимость', d.q ? cents(cu) : '—'], ['Ещё штука', d.q ? cents(Math.max(0, M.marginalCost(d.q, f.K))) : '—'], ['К продаже', num(f.inv + d.q)], ['Мощность потом', num(M.size(K2))]].map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('');
  const pc = cu * d.q, cash = f.net + dep, all = [['Выпуск', pc, '#1a1a1a'], ['Маркетинг', d.m, '#57534a'], ['Инвестиции', d.c, '#8a8475'], ['НИОКР', d.r, '#c9c2b0']], spend = pc + d.m + d.c + d.r, full100 = Math.max(cash + hard, spend, 1), lim = Math.max(0, cash + P.limit);
  E('spend').innerHTML = `<b>Расходы ${usd(spend)}</b><div class="bar" role="img" aria-label="${all.map(x => x[0] + ' ' + usd(x[1])).join(', ')}">${all.map(x => x[1] > 0 ? `<b style="width:${(100 * x[1] / full100).toFixed(2)}%;background:${x[2]}" title="${x[0]}: ${usd(x[1])}"></b>` : '').join('')}<u style="left:calc(${(100 * lim / full100).toFixed(2)}% - 1px)" title="Предел обычного кредита"></u></div>`;
  E('cash').className = broke ? 'no two' : need > P.limit ? 'no' : ''; E('cash').textContent = broke ? 'Долг выше предела. Потратить ничего нельзя, но период можно закрыть: распродайте склад.' : need <= 0 ? `Своих денег хватает, останется ${usd(cash - spend)}` : need <= P.limit ? `Кредит ${usd(need)} из ${usd(P.limit)} под ${pct(P.rate + .01)} годовых` : need <= hard ? `Кредит ${usd(need)}, из них ${usd(need - P.limit)} под 99% годовых` : `Нужно ${usd(need)}, банк даёт до ${usd(hard)}`;
  const g = E('guess'), x = G.hints && G.sealed && guess(), cell = (n, v, no, tip) => `<div${tip ? ` title="${tip}"` : ''}><dt>${n}</dt><dd class="${no ? 'bad' : ''}">${v}</dd></div>`; g.hidden = !G.hints;
  if (x) {
    g.innerHTML = `<dl class="facts">${cell('Заказы', num(x.orders), x.orders < x.goods * .85)}${cell('Прибыль', usd(x.profit), x.profit < 0)}${end ? '' : cell('Бюджет потом', usd(x.budget), false, BUDGET)}</dl><small class="rest"><span>${x.orders > x.goods ? `Не хватит ${pcs(x.orders - x.goods)}` : x.inv > 0 ? `Останется ${pcs(x.inv)}` : 'Всё распродастся'} при цене соперников $${G.as.p},</span> <button class="link in" id="tog" type="button">поменять</button></small>${end ? '<small>Последний период: в РИФ войдут прибыль, загрузка, доля рынка и рост продаж.</small>' : ''}`;
    Q('#tog').onclick = () => { tab = 'guess'; tabs(); pane(); E('tabs').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  } else if (G.hints) g.innerHTML = '<b>Соперники думают…</b><small>Прогноз появится, когда все семь фирм сдадут решения.</small>';
  lesson(x);
  // одна строка над кнопкой на телефоне: весь прогноз стоит под шкалами
  const loan = need > 0 ? `<b class="${need > P.limit ? 'no' : ''}">Кредит ${usd(need)}</b>` : 'без кредита';
  E('brief').innerHTML = (!ok ? [`Не хватает ${usd(need - hard)}`, 'уменьшите расходы'] : broke ? ['Долг выше предела', 'распродайте склад'] : x ? [`Заказы ${num(x.orders)}`, `Прибыль ${usd(x.profit)}`, loan] : G.hints ? ['Соперники думают', loan] : [need > 0 ? `${loan} из ${usd(P.limit)}` : `Останется ${usd(cash - spend)}`, G.sealed ? 'соперники готовы' : 'соперники думают']).map(s => `<span>${s}</span>`).join(' · '); E('brief').className = !ok || broke ? 'no' : '';
  const b = E('close'); b.disabled = !ok || wait; b.textContent = wait ? 'Ждём соперников…' : end ? 'Закрыть последний период' : 'Закрыть период ' + t;
  const cut = ok && !broke && G.less && ['c', 'r', 'm', 'q'].every(k => d[k] === G.less[k]) && G.less.say;
  E('say').className = !ok ? 'no' : cut ? 'cut' : ''; E('say').textContent = !ok ? `Не хватает ${usd(need - hard)}. Уменьшите расходы.` : broke ? '' : cut ? cut : !G.sealed ? 'Соперники ещё считают.' : t < 3 || !G.hints ? 'Соперники сдали решения. Ваше они не увидят.' : ''; E('game').dataset.ready = G.sealed ? 1 : 0;
}

// Прошлые решения не по карману: урезаем сразу, по тому же правилу, что часы и «Доиграть без меня»
function afford(d) { const P = G.sc.at(G.S.t + 1); return Game.can(G.S.firms[ME], d, P).ok ? d : lessen(d, Brain.fit(G.S, ME, d, P)); }
// d: чего хотели, x: на что хватило. Строка стоит, пока игрок не тронул урезанное. Меньше $10 это округление
const CUTS = { c: 'Инвестиции уменьшены', r: 'НИОКР уменьшены', m: 'Маркетинг уменьшен', q: 'Выпуск уменьшен' };
function lessen(d, x) {
  const L = Object.keys(CUTS).filter(k => d[k] - x[k] >= 10).map((k, i) => `${i ? CUTS[k].replace(/ .*/, '').replace(/^[МВ]/, c => c.toLowerCase()) : CUTS[k]} до ${k === 'q' ? pcs(x.q) : usd(x[k])}`);
  if (L.length) G.less = { ...x, say: L.join(', ').replace(/\.$/, '') + ': столько даёт банк.' }; return x;
}

// Второе нажатие подряд и зажатый Enter период не закрывают
E('close').onclick = e => { if (e.detail > 1 || Date.now() - shut < 1000) return; if (!G.sealed) { wait = true; desk(); } else close(); };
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
  save(); think(); news(); steps(); dial(); desk(true); tabs(); pane();
  if (innerWidth < 941) E('sheet').scrollIntoView({ block: 'start' }); else scrollTo({ top: 0 });
}

// На низком экране прибор уезжает к новостям, чтобы все пять шкал были видны сразу. Подсказка стоит над новостями, на узком экране над шкалами
const low = matchMedia('(min-width:941px) and (max-height:859px)'), slim = matchMedia('(max-width:940px)');
const seat = () => { (low.matches ? E('head') : E('left')).append(E('dial')); if (slim.matches) E('left').append(E('tutor')); else E('sheet').prepend(E('tutor')); };
low.addEventListener('change', seat); slim.addEventListener('change', seat); seat();

