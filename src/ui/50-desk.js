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
const TINT = ['#1a1a1a', '#57534a', '#8a8475', '#c9c2b0'];
function desk(full) {
  if (!G.sc.at(G.S.t + 1)) return;
  if (full) { // денежный тупик: остаётся только цена
    const d = G.draft, lock = Game.can(G.S.firms[ME], d, G.sc.at(G.S.t + 1)).broke; if (lock) d.q = d.m = d.c = d.r = 0;
    DEC.forEach(x => { E('n-' + x.k).disabled = E('s-' + x.k).disabled = lock && x.k !== 'p'; }); fill();
  }
  const v = deskView(), x = v.guess, s = v.spend, w = a => (100 * a / s.full).toFixed(2);
  for (const k of ['p', 'q', 'm', 'r']) E('h-' + k).textContent = v.note[k]; E('h-c').innerHTML = (v.note.c[0] ? `<i>${v.note.c[0]}</i>` : '') + v.note.c[1];
  E('facts').innerHTML = v.facts.map(y => `<div><dt>${y[0]}</dt><dd>${y[1]}</dd></div>`).join('');
  E('spend').innerHTML = `<b>Расходы ${usd(s.sum)}</b><div class="bar" role="img" aria-label="${s.parts.map(y => y[0] + ' ' + usd(y[1])).join(', ')}">${s.parts.map((y, k) => y[1] > 0 ? `<b style="width:${w(y[1])}%;background:${TINT[k]}" title="${y[0]}: ${usd(y[1])}"></b>` : '').join('')}<u style="left:calc(${w(s.usual)}% - 1px)" title="Предел обычного кредита"></u></div>`;
  E('cash').className = !v.cash.bad ? '' : v.cash.long ? 'no two' : 'no'; E('cash').textContent = v.cash.text;
  const g = E('guess'), cell = (n, y, no, tip) => `<div${tip ? ` title="${tip}"` : ''}><dt>${n}</dt><dd class="${no ? 'bad' : ''}">${y}</dd></div>`; g.hidden = !G.hints;
  if (x) {
    g.innerHTML = `<dl class="facts">${cell('Заказы', num(x.orders), x.few)}${cell('Прибыль', usd(x.profit), x.profit < 0)}${v.end ? '' : cell('Бюджет потом', usd(x.budget), false, BUDGET)}</dl><small class="rest"><span>${x.stock} при цене соперников $${x.rivals},</span> <button class="link in" id="tog" type="button">поменять</button></small>${v.end ? '<small>Последний период: в РИФ войдут прибыль, загрузка, доля рынка и рост продаж.</small>' : ''}`;
    Q('#tog').onclick = () => { tab = 'guess'; tabs(); pane(); E('tabs').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  } else if (G.hints) g.innerHTML = '<b>Соперники думают…</b><small>Прогноз появится, когда все семь фирм сдадут решения.</small>';
  lesson(x && x.raw);
  E('brief').innerHTML = v.brief.map(y => `<span>${y.loan ? `<b class="${v.need > v.limit ? 'no' : ''}">${y.loan}</b>${y.of || ''}` : y}</span>`).join(' · '); E('brief').className = !v.ok || v.broke ? 'no' : ''; // одна строка над кнопкой на телефоне: весь прогноз стоит под шкалами
  E('close').disabled = v.close.off; E('close').textContent = v.close.text; E('say').className = v.say.kind; E('say').textContent = v.say.text; E('game').dataset.ready = v.sealed ? 1 : 0;
}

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

