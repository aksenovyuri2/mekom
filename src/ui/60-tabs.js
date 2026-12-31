// --- Верхняя строка, новости, вкладки ---------------------------------------------
function steps() {
  const t = G.S.t + 1; E('steps').innerHTML = Array.from({ length: G.T }, (_, i) => `<li class="${i + 1 < t ? 'ok' : i + 1 === t ? 'on' : ''}" ${i + 1 === t ? 'aria-current="step"' : ''}>${i + 1}</li>`).join('');
  E('mode').textContent = (G.lg ? `Лига, сезон ${G.lg[0]}, партия ${G.lg[1]}` : slot(G) === 'daily' ? 'Партия дня №' + dayOf(G) : G.cup != null ? CUP[G.cup].n + ' кубка' + (G.cup === 2 ? ', медали за три места' : `, нужно место не ниже ${nth(CUP[G.cup].pass, 'го')}`) : TABLES[G.table].n) + ', «' + G.sc.s.name + '»' + (G.hints ? '' : ', без прогноза') + (G.kind === 'call' ? ', вызов' : G.kind !== 'repeat' ? '' : G.from ? `, с периода ${G.from}, без рейтинга` : ', повтор, без рейтинга'); clock();
}
// Хранится момент конца хода, а не остаток: перезагрузка и скрытая вкладка время не возвращают. Часы нового периода ждут, пока вкладку откроют
function clock() { const c = E('clock'); c.hidden = !G || !G.timer; if (!c.hidden) { const s = G.till ? Math.max(0, Math.ceil((G.till - Date.now()) / 1000)) : G.timer * 60; c.textContent = mmss(s); c.classList.toggle('hot', s < 31); } }
setInterval(() => { if (!E('home').hidden) { home.tick?.(); seasonCard.tick?.(); dayTick(); } if (!G || G.done || !G.timer || E('game').hidden || document.hidden) return; if (!G.till) { G.till = Date.now() + G.timer * 6e4; save(); } clock(); if (Date.now() >= G.till && G.sealed) close(true); }, 1000);
function news() {
  const t = G.S.t + 1, P = G.sc.at(t), W = last().P, N1 = G.sc.news.find(x => x.t === t), was = t > 1 ? G.sc.real[t - 1].idx : 1, n = G.sc.s.noise, a = P.idx * (1 - n) / was - 1, b = P.idx * (1 + n) / was - 1, r = x => (Math.round(x * 100) > 0 ? '+' : '') + String(Math.round(x * 100)).replace('-', '−') + '%';
  const dem = n === 0 && Math.abs(a) < .005 ? 'Спрос прежний' : `Спрос на рынке: от ${r(a)} до ${r(b)} к ${t === 1 ? 'исходному' : 'прошлому периоду'}`, ch = (k, f) => t > 1 && W[k] !== P[k] ? ` (было ${f(W[k])})` : '';
  // на телефоне карточка ниже шкал, поэтому сверху метка. Она стоит, пока новость действует
  const live = G.sc.news.filter(x => { const e = Scenario.EVENTS.find(y => y.id === x.id) || {}; return x.t <= t && t < x.t + (e.lag || 0) + (e.len || 99); }).reverse().map(x => x.t < t ? x.tag.replace('скоро ', '') : x.tag);
  E('flash').hidden = !live.length; E('flash').textContent = live.length ? `${live.length > 1 ? 'Новости' : 'Новость'}: ${live.join(', ')}` : '';
  E('event').hidden = !N1; if (N1) E('event').innerHTML = `<small>Новость периода ${t}</small><h3>${N1.title}</h3><p>${N1.text} Знают все восемь фирм.</p>`;
  E('news').innerHTML = `<b>Период ${t} из ${G.T}.</b> ${dem}. Ставка ${pct(P.rate)}${ch('rate', pct)}, предел кредита ${usd(P.limit)}${ch('limit', usd)}, налог ${pct(P.tax)}. Выбор покупателя: цена ${share(P.wP)}, маркетинг ${share(P.wM)}, НИОКР ${share(P.wR)}.`;
}
const TABS = () => [['sum', 'Итоги'], ['firm', 'Моя фирма'], ...(G.hints ? [['guess', 'Прогноз']] : []), ['spy', 'Разведка'], ['ch', 'Графики'], ['rules', 'Правила']];
function tabs() { E('tabs').innerHTML = TABS().map(([k, n]) => `<button type="button" role="tab" id="t-${k}" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}">${n}</button>`).join(''); const a = Q('[aria-selected=true]', E('tabs')); if (a) E('tabs').scrollLeft = a.offsetLeft - 30; }
E('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.id.slice(2); tabs(); pane(); E('t-' + tab).focus(); } };
E('tabs').onkeydown = e => { const L = TABS().map(x => x[0]), i = L.indexOf(tab), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { tab = L[(i + d + L.length) % L.length]; tabs(); pane(); E('t-' + tab).focus(); } };
const curV = () => view ?? G.hist.length - 1;
const pers = from => { const n = G.hist.length; return n - from < 2 ? '' : `<div class="pers"><span class="mut">Период</span>${G.hist.map((_, i) => i < from ? '' : `<button type="button" data-v="${i}" aria-pressed="${i === curV()}">${i || 'старт'}</button>`).join('')}</div>`; };
E('pane').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { view = +b.dataset.v; if (view === G.hist.length - 1) view = null; pane(); Q(`[data-v="${curV()}"]`, E('pane'))?.focus(); } };

function pane(live) {
  if (live && tab === 'guess') { guessLive(); return; }
  E('pane').innerHTML = { sum: tSum, firm: tFirm, guess: tGuess, spy: tSpy, ch: tCharts, rules: tRules }[tab]();
  if (tab === 'guess') guessBind(); if (tab === 'rules') E('teach').onclick = () => tutor(!teach()); if (tab === 'ch') drawAll(E('pane'), G.hist);
}

// Цена, при которой товар разошёлся бы ровно: считаем уже по известным решениям всех фирм
const fair = (t, i = ME) => Brain.clearing(G.snaps[t - 1], i, G.moves[t - 1][i], G.moves[t - 1], t, G.sc.real[t]);
function story(v) {
  if (!v) return 'У всех восьми фирм одинаковая фабрика, деньги и цена $30. Решения ниже стоят как в нулевом периоде: поменяйте их под свой план.';
  const f = G.hist[v].firms[ME], a = ranks(G.hist[v]).p[ME], b = ranks(G.hist[v - 1]).p[ME], x = fair(v), fp = Math.max(1, Math.round(x));
  let s = f.lost > 0 ? `Заказали ${pcs(f.orders)}, товара было ${num(f.goods)}: ${num(f.lost)} ${plu(f.lost, 'заказ ушёл', 'заказа ушло', 'заказов ушло')} впустую. ` : f.inv > 0 ? `Продано ${pcs(f.sold)} из ${num(f.goods)}, на складе осталось ${num(f.inv)}. ` : `Весь товар продан: ${pcs(f.sold)} `;
  if (f.goods > 0 && Math.abs(fp - f.p) >= 1 && (f.lost > f.goods * .02 || f.inv > f.goods * .02)) s += fp <= 5 ? 'Распродать всё не вышло бы ни при какой разумной цене. ' : `Ровно всё разошлось бы при цене $${fp}. `;
  return s + (v === 1 ? `Вы на ${nth(a, 'м')} месте.` : a < b ? `Вы поднялись с ${nth(b, 'го')} места на ${nth(a)}.` : a > b ? `Вы опустились с ${nth(b, 'го')} места на ${nth(a)}.` : `Место прежнее, ${nth(a)}.`);
}
// Чем заняты лидер и сосед по таблице. Только числа из отчёта, глаголов при имени нет: «Клемма» женского рода
const SAYS = {
  full: x => `склад был полон, цена теперь $${x.p}.`, short: x => `товара не хватило, цена теперь $${x.p}.`, plant: x => `в фабрику ${usd(x.c)}, выпуск вырастет до ${pcs(x.size)}`,
  rnd: x => `в НИОКР ${usd(x.r)}, больше всех за столом.`, ads: x => `на маркетинг ${usd(x.m)}, больше всех за столом.`, cheap: x => `штука обходится в ${cents(x.cu)}, дешевле всех.`, sold: x => `продано ${pcs(x.sold)} по $${x.p}, прибыль ${usd(x.profit)}.`
}, ROLE = { lead: 'лидер', above: 'выше вас', below: 'ниже вас' };
const said = v => v ? `<ul class="said">${Game.says(G.hist, v).map(x => `<li><b>«${esc(nameOf(x.i))}»</b>, ${ROLE[x.role]}: ${SAYS[x.id](x)}</li>`).join('')}</ul>` : '';
// Прогноз и факт: что обещал чёрный блок при закрытии и одна причина расхождения
function facts(v) {
  const x = G.fc?.[v - 1]; if (!x) return '';
  const S = G.snaps[v - 1], D = G.moves[v - 1], f = G.hist[v].firms[ME], w = Game.why({ S, prev: G.hist[v - 1], path: G.sc.seen(v), T: G.T, as: x, d: D[ME], D, real: G.sc.real[v] }), r = w.now / w.was - 1;
  const why = w.ok ? 'Прогноз сошёлся, разница меньше 5%.' : w.id === 'price' ? `Соперники поставили в среднем ${usd(w.now)}, ждали ${usd(w.was)}.` : w.id === 'goods' ? `Соперники выставили ${pcs(w.now)}, ждали ${num(w.was)}.` : w.id === 'ads' ? `Соперники потратили на маркетинг ${usd(w.now)}, ждали ${usd(w.was)}.` : w.id === 'demand' ? `Спрос вышел на ${pct(Math.abs(r))} ${r < 0 ? 'ниже' : 'выше'} ожиданий.` : 'Средние числа сошлись, но покупатели разошлись по фирмам иначе.';
  const row = (n, a, b, neg) => `<tr><td>${n}</td><td>${a}</td><td><b class="${neg ? 'neg' : ''}">${b}</b></td></tr>`;
  return `<div class="box fact"><table class="kv"><thead><tr><th>Прогноз и факт</th><th>Прогноз</th><th>Вышло</th></tr></thead><tbody>${row('Заказы', num(x.o), num(f.orders))}${row('Прибыль', usd(x.pr), usd(f.profit), f.profit < 0)}${row('Средняя цена соперников', usd(x.p), usd(Game.total(S, D).p))}</tbody></table><p>${why}</p></div>`;
}
function tSum() {
  const v = curV(), R = G.hist[v], pr = v ? G.hist[v - 1] : null, { o } = ranks(R), s = k => M.sum(R.firms, k), ps = k => pr ? M.sum(pr.firms, k) : 0, ch = (k) => pr && ps(k) ? `<small>${sgn(100 * (s(k) / ps(k) - 1))}%</small>` : '', f = R.firms[ME];
  const T = [['Заказы', num(s(x => x.orders)) + ' ' + ch(x => x.orders)], ['Продано', num(s(x => x.sold)) + ' ' + ch(x => x.sold)], ['Произведено', num(s(x => x.q)) + ' ' + ch(x => x.q)], ['Мощность отрасли', num(s(x => x.size)) + ' ' + ch(x => x.size)], ['Склад отрасли', num(s(x => x.inv))], ['Средняя цена', cents(R.avgPrice)], ['Средняя себестоимость', cents(s(x => x.pc) / Math.max(1, s(x => x.q)))], ['Выручка отрасли', usd(s(x => x.revenue)) + ' ' + ch(x => x.revenue)], ['Загрузка', pct(s(x => x.q) / s(x => x.size))]];
  return `${late && v === G.hist.length - 1 ? `<p class="lead"><b>${late}</b></p>` : ''}${pers(0)}<h3>${v ? `Период ${v}: прибыль <span class="${f.profit < 0 ? 'neg' : ''}">${usd(f.profit)}</span>` : 'Старт'}</h3><p class="lead">${story(v)}</p>${said(v)}${G.sc.news.filter(n => n.t === v).map(n => `<p class="was"><b>Новость периода: ${n.title}.</b> ${n.text}</p>`).join('')}${facts(v)}
  <div class="box"><table><thead><tr><th>Фирма</th><th>Цена</th><th class="wide">Продано</th><th class="wide">Доля</th><th>Прибыль</th><th class="wide">Накоплено</th><th>РИФ</th><th class="wide">за период</th></tr></thead><tbody>${o.map((i, k) => { const x = R.firms[i]; return `<tr class="${i === ME ? 'me' : ''}"><td>${v ? k + 1 + '. ' : ''}<b>${esc(nameOf(i))}</b><small class="only">доля ${pct(x.share)}, накоплено ${usd(x.ret)}</small></td><td>$${x.p}</td><td class="wide">${num(x.sold)}</td><td class="wide">${pct(x.share)}</td><td class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</td><td class="wide">${usd(x.ret)}</td><td class="rif">${Math.round(x.rif)}</td><td class="wide mut">${pr ? sgn(Math.round(x.rif) - Math.round(pr.firms[i].rif)) : ''}</td></tr>`; }).join('')}</tbody></table></div>
  <div class="box"><h3>Отрасль</h3><dl class="tiles">${T.map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl></div>`;
}
function tFirm() {
  const v = curV(), f = G.hist[v].firms[ME], rv = f.revenue, r = (n, x, c = '') => `<tr class="${c}"><td>${n}</td><td class="${c && x < -.5 ? 'neg' : ''}">${usd(x)}</td><td class="mut">${rv ? pct(Math.abs(x) / rv) : ''}</td></tr>`, k = (n, x, c = '') => `<tr class="${c}"><td>${n}</td><td>${x}</td></tr>`;
  const cash = Math.max(0, f.net + f.loan), names = PARTS.map((n, i) => k(n, (v || i ? f.parts[i] : 50).toFixed(1).replace('.', ',').replace('-', '−'))).join('');
  return `${pers(0)}<div class="cols"><div class="box"><h3>Прибыль и убытки</h3><table class="kv">${r('Выручка', rv)}${r('Себестоимость проданного', -f.cogs)}${r('Валовая прибыль', rv - f.cogs, 'sum')}${r('Маркетинг', -f.m)}${r('Амортизация', -f.dep)}${r('НИОКР', -f.r)}${r('Хранение', -f.storage)}${r('Проценты', f.intInc - f.intCost)}${r('Прибыль до налога', f.pbt, 'sum')}${r('Налог', -f.tax)}${r('Чистая прибыль', f.profit, 'sum')}</table></div>
  <div class="box"><h3>Продажи и фабрика</h3><table class="kv">${k('Заказы', num(f.orders))}${k('Продано', num(f.sold))}${k('Не хватило товара', num(f.lost))}${k('Осталось на складе', num(f.inv))}${k('Произведено', num(f.q))}${k('Загрузка мощности', pct(f.u))}${k('Себестоимость штуки', f.q ? cents(f.cu) : '—')}${k('Мощность в этом периоде', num(f.size))}${k('Мощность в следующем', num(f.sizeNext))}${k('НИОКР всего', usd(f.Hr))}${k('Маркетинг всего', usd(f.Hm))}</table></div>
  <div class="box"><h3>Баланс</h3><table class="kv">${k('Деньги', usd(cash))}${k('Склад', usd(f.invC))}${k('Фабрика', usd(f.K))}${k('Всего активов', usd(cash + f.invC + f.K), 'sum')}${k('Займы', usd(cash - f.net))}${k('Накопленная прибыль', usd(f.ret))}${k('Начальный капитал', usd(f.K + f.invC + f.net - f.ret))}${k('Всего обязательств', usd(cash - f.net + f.K + f.invC + f.net), 'sum')}</table></div>
  <div class="box"><h3>Из чего сложился РИФ</h3><table class="kv">${names}${k('РИФ', String(Math.round(f.rif)), 'sum')}</table></div></div>`;
}
function tSpy() {
  if (G.hist.length < 2) return '<p class="lead">Разведка заработает после первого периода: здесь будут решения соперников за прошлые периоды.</p>';
  if (view === 0) view = null;
  const v = curV(), R = G.hist[v], { o } = ranks(R);
  return `${pers(1)}<p class="lead">Что фирмы решили в периоде ${v}. Текущие решения соперников скрыты до закрытия периода.</p><div class="box scroll"><table><thead><tr><th class="name">Фирма</th><th>Цена</th><th>Выпуск</th><th>Маркетинг</th><th>Инвестиции</th><th>НИОКР</th><th>НИОКР всего</th><th>Маркетинг всего</th><th>Мощность дальше</th><th>Склад</th><th>Деньги минус займы</th></tr></thead><tbody>${o.map(i => { const x = R.firms[i]; return `<tr class="${i === ME ? 'me' : ''}"><td class="name"><b>${esc(nameOf(i))}</b></td><td>$${x.p}</td><td>${num(x.q)} <small>${pct(x.u)}</small></td><td>${usd(x.m)}</td><td>${usd(x.c)}</td><td>${usd(x.r)}</td><td>${usd(x.Hr)}</td><td>${usd(x.Hm)}</td><td>${num(x.sizeNext)}</td><td>${num(x.inv)}</td><td class="${x.net < 0 ? 'neg' : ''}">${usd(x.net)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
const ASS = [['p', 'Средняя цена соперников', v => '$' + v, .4, 1.8, 1], ['g', 'Их товар на продажу', pcs, .5, 1.6, 10], ['m', 'Их маркетинг, всего', usd, 0, 3, 500]];
function tGuess() {
  if (!G.sealed) return '<p class="lead">Соперники ещё считают. Опрос рынка появится через секунду.</p>';
  const s = G.survey, was = Game.total(G.S, last().firms);
  return `<p class="lead">Опрос рынка: соперники поставят в среднем около $${s.p}, выставят ${pcs(s.g)} и потратят на маркетинг ${usd(s.m)}. Опрос ошибается: цена обычно в пределах ${['5', '6', '7', '8'][G.table]}%, маркетинг заметно сильнее. Сдвиньте шкалы, если не верите.</p>
  <div class="box"><div class="ass">${ASS.map(([k, n, f, a, b, st]) => { const c = Math.max(s[k], was[k], k === 'm' ? 8000 : 1); return `<div><label for="a-${k}">${n}</label><output id="o-${k}" for="a-${k}"></output><input type="range" id="a-${k}" min="${Math.floor(Math.min(s[k], was[k]) * a / st) * st}" max="${Math.ceil(c * b / st) * st}" step="${st}" value="${G.as[k]}"></div>`; }).join('')}</div><div class="row" style="margin-top:10px"><button class="alt" type="button" id="aS">Как в опросе</button><button class="alt" type="button" id="aL">Как в прошлом периоде</button></div></div>
  <div class="box ch"><h3>Прибыль при разной цене</h3><p class="mut" id="cn"></p><svg id="curve" role="img"></svg></div>`;
}
function guessBind() {
  if (!G.sealed) return;
  ASS.forEach(([k]) => { E('a-' + k).oninput = e => { G.as[k] = +e.target.value; desk(); guessLive(); }; });
  const put = o => { G.as = { ...G.as, p: Math.round(o.p), g: Math.round(o.g), m: Math.round(o.m) }; ASS.forEach(([k]) => { E('a-' + k).value = G.as[k]; }); desk(); guessLive(); };
  E('aS').onclick = () => put(G.survey); E('aL').onclick = () => put(Game.total(G.S, last().firms)); guessLive(); ro.observe(E('curve'));
}
function guessLive() {
  const svg = E('curve'); if (!svg || !G.sealed) return;
  ASS.forEach(([k, , f]) => { E('o-' + k).textContent = f(G.as[k]); });
  const W = svg.clientWidth || 600, H = 210, d = G.draft, lo = Math.max(5, Math.round(Math.min(d.p, G.as.p) * .55)), hi = Math.min(200, Math.round(Math.max(d.p, G.as.p) * 1.6)), pts = []; let best = null;
  const st = Math.max(1, Math.round((hi - lo) / 60)); for (let p = lo; p <= hi; p += st) { const x = guess({ ...d, p }); pts.push([p, x.profit]); if (!best || x.profit > best[1]) best = [p, x.profit]; }
  const now = guess(), ys = pts.map(q => q[1]).concat(0, now.profit), a = Math.min(...ys), b = Math.max(...ys, a + 1), X = p => 52 + (W - 74) * (p - lo) / (hi - lo), Y = v => H - 34 - (H - 62) * (v - a) / (b - a), tk = nice(lo, hi, W < 480 ? 4 : 7);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = nice(a, b, 4).map(v => `<path d="M52 ${Y(v)}H${W - 22}" stroke="var(--line)"/><text x="46" y="${Y(v) + 5}" text-anchor="end">${v / 1000 + (v ? 'к' : '')}</text>`).join('') + tk.map(p => `<text x="${X(p)}" y="${H - 12}" text-anchor="middle">$${p}</text>`).join('') + `<path d="M${pts.map(q => X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('L')}" fill="none" stroke="var(--ink)" stroke-width="2"/><path d="M${X(d.p)} 14V${H - 34}" stroke="var(--red)" stroke-width="2"/><circle cx="${X(d.p)}" cy="${Y(now.profit)}" r="5.5" fill="var(--red)" stroke="var(--card)" stroke-width="2"/><text class="t" x="${X(d.p) + (X(d.p) > W - 110 ? -8 : 8)}" y="22" text-anchor="${X(d.p) > W - 110 ? 'end' : 'start'}">ваша цена $${d.p}</text>`;
  E('cn').textContent = `При выпуске ${pcs(d.q)} и маркетинге ${usd(d.m)} больше всего даёт цена $${best[0]}: ${usd(best[1])}. Ваша даёт ${usd(now.profit)}.`; svg.setAttribute('aria-label', E('cn').textContent);
}
const nice = (a, b, n) => { const r = (b - a) / n, m = 10 ** Math.floor(Math.log10(r || 1)), s = [1, 2, 2.5, 5, 10].map(x => x * m).find(x => x >= r) || m, o = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) o.push(Math.round(v * 1000) / 1000); return o; };

