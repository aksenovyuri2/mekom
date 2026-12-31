// --- Разделы в правой колонке. Шапка, вкладки, отметки периодов и таблица фирм в 45-top.js -------
// Период листают отметками рядом с «Период 5 из 8», фирму в «Разведке» нажатием на её участок
function pane(live) {
  if (live && tab === 'guess') { guessLive(); return; }
  E('pane').innerHTML = { sum: tSum, firm: tFirm, guess: tGuess, spy: tSpy, ch: tCharts, rules: tRules }[tab]();
  if (tab === 'guess') guessBind(); if (tab === 'sum' && sideQ.matches) requestAnimationFrame(() => { const r = Q('.box .me', E('pane')), b = E('sheet'); if (r) b.scrollTop += Math.max(0, r.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom + 56); }); if (tab === 'rules') { E('teach').onclick = () => tutor(!teach()); Stage.mark(Object.fromEntries(LOOKS.map(x => [x[0], x[3]]))); } if (tab === 'ch') drawAll(E('pane'), G.hist);
}
E('sheet').addEventListener('scroll', () => E('sheet').classList.toggle('up', E('sheet').scrollTop > 6), { passive: true }); // сверху тоже затухает: видно, что текст выше есть
E('pane').onclick = e => { const b = e.target.closest('[data-who]'); if (b) { who = +b.dataset.who; leaf(); aim(); Q(`[data-side="${b.dataset.side}"]`, E('pane'))?.focus({ preventScroll: true }); } };

// Цена, при которой товар разошёлся бы ровно: считаем уже по известным решениям всех фирм
const fair = (t, i = ME) => Brain.clearing(G.snaps[t - 1], i, G.moves[t - 1][i], G.moves[t - 1], t, G.sc.real[t]);
function story(v) {
  if (!v) return 'У всех восьми фирм одинаковая фабрика, деньги и цена $30. Решения стоят как в нулевом периоде: поменяйте их под свой план.';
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
  return `<div class="fact"><table class="kv"><thead><tr><th>Прогноз и факт</th><th>Прогноз</th><th>Вышло</th></tr></thead><tbody>${row('Заказы', num(x.o), num(f.orders))}${row('Прибыль', usd(x.pr), usd(f.profit), f.profit < 0)}${row('Средняя цена соперников', usd(x.p), usd(Game.total(S, D).p))}</tbody></table><p>${why}</p></div>`;
}
const kv = (n, x, c = '') => `<tr class="${c}"><td>${n}</td><td>${x}</td></tr>`;
function tSum() {
  const v = curV(), R = G.hist[v], pr = v ? G.hist[v - 1] : null, s = k => M.sum(R.firms, k), ps = k => pr ? M.sum(pr.firms, k) : 0, ch = (k) => pr && ps(k) ? ` <small>${sgn(100 * (s(k) / ps(k) - 1))}%</small>` : '', f = R.firms[ME];
  const T = [['Заказы', num(s(x => x.orders)) + ch(x => x.orders)], ['Продано', num(s(x => x.sold)) + ch(x => x.sold)], ['Произведено', num(s(x => x.q)) + ch(x => x.q)], ['Мощность отрасли', num(s(x => x.size)) + ch(x => x.size)], ['Склад отрасли', num(s(x => x.inv))], ['Средняя цена', cents(R.avgPrice)], ['Средняя себестоимость', cents(s(x => x.pc) / Math.max(1, s(x => x.q)))], ['Выручка отрасли', usd(s(x => x.revenue)) + ch(x => x.revenue)], ['Загрузка', pct(s(x => x.q) / s(x => x.size))]];
  return `<h2>${v ? `Период ${v}: прибыль <span class="${f.profit < 0 ? 'neg' : ''}">${usd(f.profit)}</span>` : 'Старт'}</h2>${late && v === G.hist.length - 1 ? `<p class="late">${late}</p>` : ''}<p class="lead">${story(v)}</p>${said(v)}${G.sc.news.filter(n => n.t === v).map(n => `<p class="was"><b>Новость периода: ${n.title}.</b> ${n.text}</p>`).join('')}${facts(v)}
  <div class="box"><table><thead><tr><th>Фирма</th><th class="own">Цена</th><th class="far">Продано</th><th>Прибыль</th><th class="sum1">Накоплено</th><th class="own">РИФ</th></tr></thead><tbody>${firmsView(v).map(x => `<tr class="${x.me ? 'me' : ''}"><td>${x.place ? x.place + '. ' : ''}<b>${esc(x.name)}</b><small class="own">доля ${pct(x.share)}, накоплено ${usd(x.ret)}</small></td><td class="own">$${x.p}</td><td class="far">${num(x.sold)}</td><td class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</td><td class="sum1">${usd(x.ret)}</td><td class="rif own">${x.rif}</td></tr>`).join('')}</tbody></table></div>
  <div class="box"><h3>Отрасль</h3><table class="kv">${T.map(x => kv(...x)).join('')}</table></div>`;
}
function tFirm() {
  const v = curV(), f = G.hist[v].firms[ME], rv = f.revenue, r = (n, x, c = '') => `<tr class="${c}"><td>${n}</td><td class="${c && x < -.5 ? 'neg' : ''}">${usd(x)}</td><td class="mut">${rv ? pct(Math.abs(x) / rv) : ''}</td></tr>`;
  const cash = Math.max(0, f.net + f.loan), names = PARTS.map((n, i) => kv(n, (v || i ? f.parts[i] : 50).toFixed(1).replace('.', ',').replace('-', '−'))).join('');
  return `<h2>${v ? `Отчёт за период ${v}` : 'Отчёт на старте'}</h2><div class="box"><h3>Прибыль и убытки</h3><table class="kv">${r('Выручка', rv)}${r('Себестоимость проданного', -f.cogs)}${r('Валовая прибыль', rv - f.cogs, 'sum')}${r('Маркетинг', -f.m)}${r('Амортизация', -f.dep)}${r('НИОКР', -f.r)}${r('Хранение', -f.storage)}${r('Проценты', f.intInc - f.intCost)}${r('Прибыль до налога', f.pbt, 'sum')}${r('Налог', -f.tax)}${r('Чистая прибыль', f.profit, 'sum')}</table></div>
  <div class="two"><div class="box"><h3>Продажи и фабрика</h3><table class="kv">${kv('Заказы', num(f.orders))}${kv('Продано', num(f.sold))}${kv('Не хватило товара', num(f.lost))}${kv('Осталось на складе', num(f.inv))}${kv('Произведено', num(f.q))}${kv('Загрузка мощности', pct(f.u))}${kv('Себестоимость штуки', f.q ? cents(f.cu) : '—')}${kv('Мощность в этом периоде', num(f.size))}${kv('Мощность в следующем', num(f.sizeNext))}${kv('НИОКР всего', usd(f.Hr))}${kv('Маркетинг всего', usd(f.Hm))}</table></div>
  <div><div class="box"><h3>Баланс</h3><table class="kv">${kv('Деньги', usd(cash))}${kv('Склад', usd(f.invC))}${kv('Фабрика', usd(f.K))}${kv('Всего активов', usd(cash + f.invC + f.K), 'sum')}${kv('Займы', usd(cash - f.net))}${kv('Накопленная прибыль', usd(f.ret))}${kv('Начальный капитал', usd(f.K + f.invC + f.net - f.ret))}${kv('Всего обязательств', usd(cash - f.net + f.K + f.invC + f.net), 'sum')}</table></div>
  <div class="box"><h3>Из чего сложился РИФ</h3><table class="kv">${names}${kv('РИФ', String(Math.round(f.rif)), 'sum')}</table></div></div></div>`;
}
// Одна фирма рядом с вами. Кнопки по бокам имени ведут к соседям по таблице
function tSpy() {
  if (G.hist.length < 2) return '<h2>Разведка</h2><p class="lead">Разведка заработает после первого периода: здесь будут решения соперников за прошлые периоды.</p>';
  if (view === 0) view = null;
  const v = curV(), R = G.hist[v], { o, p } = ranks(R), rest = o.filter(i => i !== ME), j = Math.max(0, rest.indexOf(who)), i = rest[j], x = R.firms[i], y = R.firms[ME], to = (d, t, l) => `<button type="button" data-side="${d}" data-who="${rest[(j + d + 7) % 7]}" aria-label="${l}: «${esc(nameOf(rest[(j + d + 7) % 7]))}»">${t}</button>`;
  const row = (n, f, neg) => `<tr><td>${n}</td><td class="${neg && neg(x) ? 'neg' : ''}">${f(x, i)}</td><td class="${neg && neg(y) ? 'neg' : ''}">${f(y, ME)}</td></tr>`, part = t => `<tr class="part"><td colspan="3">${t}</td></tr>`;
  return `<div class="spy"><h2>${esc(nameOf(i))}</h2>${to(-1, '←', 'Выше в таблице')}${to(1, '→', 'Ниже в таблице')}</div><p class="lead">Что фирма решила в периоде ${v}. Текущие решения соперников скрыты до закрытия периода.</p>
  <table class="kv duel"><thead><tr><th></th><th>${esc(nameOf(i))}</th><th>Вы</th></tr></thead><tbody>${part('Решения')}${row('Цена', x => '$' + x.p)}${row('Выпуск', x => `${num(x.q)} <small>${pct(x.u)}</small>`)}${row('Маркетинг', x => usd(x.m))}${row('Инвестиции', x => usd(x.c))}${row('НИОКР', x => usd(x.r))}
  ${part('Что вышло')}${row('Место', (_, k) => p[k])}${row('РИФ', x => num(x.rif))}${row('Прибыль за период', x => usd(x.profit), x => x.profit < 0)}${row('Продано', x => num(x.sold))}${row('Доля', x => share(x.share))}
  ${part('Что накоплено')}${row('Мощность дальше', x => num(x.sizeNext))}${row('Склад', x => num(x.inv))}${row('НИОКР всего', x => usd(x.Hr))}${row('Маркетинг всего', x => usd(x.Hm))}${row('Деньги минус займы', x => usd(x.net), x => x.net < 0)}</tbody></table>`;
}
const ASS = [['p', 'Средняя цена соперников', v => '$' + v, .4, 1.8, 1], ['g', 'Их товар на продажу', pcs, .5, 1.6, 10], ['m', 'Их маркетинг, всего', usd, 0, 3, 500]];
function tGuess() {
  const h = `<h2>Прогноз на период ${G.S.t + 1}</h2>`; if (!G.sealed) return h + '<p class="lead">Соперники ещё считают. Опрос рынка появится через секунду.</p>';
  const s = G.survey, was = Game.total(G.S, last().firms);
  return `${h}<p class="lead">Опрос рынка: соперники поставят в среднем около $${s.p}, выставят ${pcs(s.g)} и потратят на маркетинг ${usd(s.m)}. Опрос ошибается: цена обычно в пределах ${['5', '6', '7', '8'][G.table]}%, маркетинг заметно сильнее. Сдвиньте шкалы, если не верите.</p>
  <div class="ass">${ASS.map(([k, n, f, a, b, st]) => { const c = Math.max(s[k], was[k], k === 'm' ? 8000 : 1); return `<div><label for="a-${k}">${n}</label><output id="o-${k}" for="a-${k}"></output><div class="scale"><input type="range" id="a-${k}" min="${Math.floor(Math.min(s[k], was[k]) * a / st) * st}" max="${Math.ceil(c * b / st) * st}" step="${st}" value="${G.as[k]}"></div></div>`; }).join('')}</div><div class="row"><button class="alt" type="button" id="aS">Как в опросе</button><button class="alt" type="button" id="aL">Как в прошлом периоде</button></div>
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
  ASS.forEach(([k, , f]) => { const e = E('a-' + k); E('o-' + k).textContent = f(G.as[k]); e.style.setProperty('--x', atX((G.as[k] - e.min) / (e.max - e.min))); });
  const W = svg.clientWidth || 600, H = 210, d = G.draft, lo = Math.max(5, Math.round(Math.min(d.p, G.as.p) * .55)), hi = Math.min(200, Math.round(Math.max(d.p, G.as.p) * 1.6)), pts = []; let best = null;
  const st = Math.max(1, Math.round((hi - lo) / 60)); for (let p = lo; p <= hi; p += st) { const x = guess({ ...d, p }); pts.push([p, x.profit]); if (!best || x.profit > best[1]) best = [p, x.profit]; }
  const now = guess(), ys = pts.map(q => q[1]).concat(0, now.profit), a = Math.min(...ys), b = Math.max(...ys, a + 1), X = p => 52 + (W - 74) * (p - lo) / (hi - lo), Y = v => H - 34 - (H - 62) * (v - a) / (b - a), tk = nice(lo, hi, W < 480 ? 4 : 7);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = nice(a, b, 4).map(v => `<path d="M52 ${Y(v)}H${W - 22}" stroke="var(--line)"/><text x="46" y="${Y(v) + 5}" text-anchor="end">${v / 1000 + (v ? 'к' : '')}</text>`).join('') + tk.map(p => `<text x="${X(p)}" y="${H - 12}" text-anchor="middle">$${p}</text>`).join('') + `<path d="M${pts.map(q => X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('L')}" fill="none" stroke="var(--ink)" stroke-width="2"/><path d="M${X(d.p)} 14V${H - 34}" stroke="var(--mine)"/><circle cx="${X(d.p)}" cy="${Y(now.profit)}" r="5" fill="var(--mine)"/><text class="t me halo" x="${X(d.p) + (X(d.p) > W - 110 ? -8 : 8)}" y="22" text-anchor="${X(d.p) > W - 110 ? 'end' : 'start'}">ваша цена $${d.p}</text>`;
  E('cn').textContent = `При выпуске ${pcs(d.q)} и маркетинге ${usd(d.m)} больше всего даёт цена $${best[0]}: ${usd(best[1])}. Ваша даёт ${usd(now.profit)}.`; svg.setAttribute('aria-label', E('cn').textContent);
}
const nice = (a, b, n) => { const r = (b - a) / n, m = 10 ** Math.floor(Math.log10(r || 1)), s = [1, 2, 2.5, 5, 10].map(x => x * m).find(x => x >= r) || m, o = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) o.push(Math.round(v * 1000) / 1000); return o; };

