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
// Ввод: запятая и точка отделяют дробь, «к» и «тыс» умножают на тысячу. Непонятное и пустое не принимаем, остаётся прежнее значение
function read(s) { const m = s.replace(/[\s$]/g, '').match(/^(\d+(?:[.,]\d*)?|[.,]\d+)(к|k|т|тыс\.?)?$/i); return m ? Math.round(parseFloat(m[1].replace(',', '.')) * (m[2] ? 1000 : 1)) : null; }
const seek = d => { E('s-' + d.k).value = cl(d.to(Math.max(d.k === 'p' ? 5 : 0, G.draft[d.k])), 0, 1000); say(d); };
const say = d => { const v = G.draft[d.k]; E('s-' + d.k).setAttribute('aria-valuetext', d.k === 'q' ? `${num(v)} ${plu(v, 'штука', 'штуки', 'штук')}, ${pct(v / sizeNow())} мощности` : usd(v)); };
function fill() { DEC.forEach(d => { E('n-' + d.k).value = num(G.draft[d.k]); seek(d); }); }
let saveT = 0;
function touched() { desk(); if (tab === 'guess') pane(true); clearTimeout(saveT); saveT = setTimeout(save, 400); }

// Прогноз: соперники из предположений, рынок по ожидаемым параметрам
function assume(d, as) {
  const S = clone(G.S), t = S.t + 1, last = G.hist[G.hist.length - 1].firms, F = S.firms;
  let sz = 0, mm = 0; for (let j = 1; j < N; j++) { sz += F[j].K; mm += last[j].m + 400; }
  let a = 0, b = 0; const g = F.map((f, j) => j ? as.g * f.K / sz : 0); for (let j = 1; j < N; j++) { a += last[j].p * g[j]; b += g[j]; }
  const k = b ? as.p / (a / b) : 1;
  const D = F.map((f, j) => j ? { p: Math.max(1, last[j].p * k), q: Math.max(0, g[j] - f.inv), m: as.m * (last[j].m + 400) / mm, c: last[j].c, r: t === G.T ? 0 : t === 1 ? 6000 : last[j].r } : d);
  return M.step(S, D, G.sc.plan[t]);
}
const guessNow = d => { if (!G.as) { const a = total(G.hist[G.hist.length - 1].firms); G.as = { p: Math.round(a.p), g: Math.round(a.g / 50) * 50, m: Math.round(a.m / 500) * 500 }; } return assume(d || G.draft, G.as).firms[ME]; };

function desk(full) {
  if (full) fill();
  const f = G.S.firms[ME], t = G.S.t + 1, P = G.sc.plan[t], d = G.draft, sz = M.size(f.K), dep = P.dep * f.K;
  if (!P) return;
  const cu = d.q > 0 ? M.unitCost(d.q, f.K) : 0, need = M.need(f, d, P), hard = P.limit + P.xlimit;
  E('h-p').textContent = d.p > 40 ? 'выше порога $40' : ''; E('h-q').textContent = pct(d.q / sz) + ' мощности'; E('h-m').textContent = 'на один период';
  E('h-c').textContent = d.c < dep ? 'фабрика уменьшится' : ''; E('h-r').textContent = 'копится до конца';
  E('facts').innerHTML = [['Себестоимость', d.q ? cents(cu) : '—'], ['Следующая штука', d.q ? cents(Math.max(0, M.marginalCost(d.q, f.K))) : '—'], ['К продаже', num(f.inv + d.q)], ['Мощность потом', num(M.size(f.K + d.c - dep))]].map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('');
  const pc = cu * d.q, own = Math.max(0, f.net + dep), all = [['Выпуск', pc, '#1a1a1a'], ['Маркетинг', d.m, '#57534a'], ['Инвестиции', d.c, '#8a8475'], ['НИОКР', d.r, '#c9c2b0']], spend = pc + d.m + d.c + d.r, full100 = Math.max(own + (f.net + dep < 0 ? f.net + dep : 0) + hard, spend, 1), lim = Math.max(0, f.net + dep + P.limit);
  E('cash').innerHTML = `<b>Расходы ${usd(spend)}</b><div class="bar" role="img" aria-label="${all.map(x => x[0] + ' ' + usd(x[1])).join(', ')}">${all.map(x => x[1] > 0 ? `<b style="width:${(100 * x[1] / full100).toFixed(2)}%;background:${x[2]}" title="${x[0]}: ${usd(x[1])}"></b>` : '').join('')}<u style="left:calc(${(100 * lim / full100).toFixed(2)}% - 1px)"></u></div><small class="${need > P.limit ? 'no' : ''}">${need <= 0 ? `Хватает своих денег, останется ${usd(f.net + dep - spend)}` : need <= P.limit ? `Кредит ${usd(need)} из ${usd(P.limit)} под ${pct(P.rate + .01)} годовых` : need <= hard ? `Кредит выше предела на ${usd(need - P.limit)}: эта часть под 99% годовых` : `Нужен кредит ${usd(need)}, банк даёт не больше ${usd(hard)}`}</small>`;
  const g = E('guess'); g.hidden = !G.hints;
  if (G.hints) {
    if (!G.sealed) g.innerHTML = '<b>Соперники думают…</b><small>Прогноз появится, когда все семь фирм сдадут решения.</small>';
    else { const x = guessNow(), was = G.hist[G.hist.length - 1].firms[ME].rif; g.innerHTML = `<dl class="facts"><div><dt>Заказы</dt><dd class="${x.orders < x.goods * .85 ? 'bad' : ''}">${num(x.orders)}</dd></div><div><dt>Прибыль</dt><dd class="${x.profit < 0 ? 'bad' : ''}">${usd(x.profit)}</dd></div><div><dt>РИФ</dt><dd>${Math.round(x.rif)}</dd></div></dl><small>${x.orders > x.goods ? `Товара не хватит: заказов на ${pcs(x.orders - x.goods)} больше.` : x.inv > 0 ? `Останется на складе ${pcs(x.inv)}` : 'Всё распродастся.'} Это при средней цене соперников $${G.as.p}, <button class="link in" id="tog" type="button">поменять</button></small>`; Q('#tog').onclick = () => { tab = 'guess'; tabs(); pane(); E('tabs').scrollIntoView({ block: 'start', behavior: 'smooth' }); }; }
  }
  const b = E('close'); b.disabled = need > hard || wait; b.textContent = wait ? 'Ждём соперников…' : t === G.T ? 'Закрыть последний период' : 'Закрыть период ' + t;
  E('say').className = need > hard ? 'no' : ''; E('say').textContent = need > hard ? `Не хватает ${usd(need - hard)}: столько банк не даст. Уменьшите расходы.` : !G.sealed ? 'Соперники ещё считают.' : t < 3 || !G.hints ? 'Все семь соперников сдали решения. Ваше они не увидят.' : ''; E('game').dataset.ready = G.sealed ? 1 : 0;
}

// Второе нажатие подряд и зажатый Enter период не закрывают
E('close').onclick = e => { if (e.detail > 1 || Date.now() - shut < 1000) return; if (!G.sealed) { wait = true; desk(); } else close(); };
E('close').onkeydown = e => { if (e.repeat) e.preventDefault(); };
function close(force) {
  const t = G.S.t + 1, P = G.sc.plan[t]; let d = { ...G.draft }; DEC.forEach(x => { d[x.k] = cl(Math.round(d[x.k]), x.min, x.max); });
  const over = M.need(G.S.firms[ME], d, P) > P.limit + P.xlimit; if (over) { if (!force) return; d = Brain.fit(G.S, ME, d, P); }
  const D = [d, ...G.sealed.slice(1)], sz = sizeNow();
  G.moves.push(D); G.snaps.push(clone(G.S)); G.hist.push(M.step(G.S, D, G.sc.real[t]));
  G.sealed = null; G.survey = null; G.as = null; G.till = document.hidden ? 0 : Date.now() + G.timer * 6e4; shut = Date.now();
  late = force ? `Время вышло, отправлено: цена ${usd(d.p)}, выпуск ${pcs(d.q)}, маркетинг ${usd(d.m)}, инвестиции ${usd(d.c)}, НИОКР ${usd(d.r)}.${over ? ' На всё денег не хватало, часть расходов урезана.' : ''}` : ''; G.draft = { ...d, q: Math.floor(d.q / sz * sizeNow()) };
  view = null; tab = 'sum';
  if (G.S.t === G.T) { finish(); return; }
  save(); think(); news(); steps(); dial(); desk(true); tabs(); pane();
  if (innerWidth < 941) E('sheet').scrollIntoView({ block: 'start' }); else scrollTo({ top: 0 });
}

// На низком экране прибор уезжает к новостям, чтобы все пять шкал были видны сразу
const low = matchMedia('(min-width:941px) and (max-height:859px)'), seat = () => (low.matches ? E('head') : E('left')).append(E('dial')); low.addEventListener('change', seat); seat();

