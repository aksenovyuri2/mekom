// --- Шапка партии, разделы, таблица фирм и макет за столом ---------------------------------
// sheet: раздел открыт в правой колонке вместо решений. phase: 'done' пока на экране итог закрытого периода. who: чья разведка открыта
let sheet = false, phase = '', who = 0;
const root = document.documentElement, wideQ = matchMedia('(min-width:1340px)'), pairQ = matchMedia('(min-width:700px)'), sideQ = matchMedia('(min-width:1000px)'), phoneQ = matchMedia('(max-width:699px)');
if (window.claude) root.classList.add('chat'); // в claude.ai поверх правого нижнего угла висит кнопка чата
const parts = a => a.filter(Boolean).map(x => `<span>${x}</span>`).join(''); // кусок, который не влезает в строку, прячется целиком, а не обрывается
const DATED = ['sum', 'firm', 'spy']; // разделы за период: отметки листают открытый, переход между ними период не сбрасывает
function steps() {
  const t = G.S.t + 1, now = phase === 'done' ? t - 1 : t; // «Период 5» и яркая чёрточка всегда об одном
  E('wt').innerHTML = `Период ${now} <small>из ${G.T}</small>`;
  E('steps').innerHTML = Array.from({ length: G.T }, (_, i) => { const k = i + 1, past = k < t; return `<li class="${k < now ? 'ok' : k === now ? 'on' : ''}" ${k === now ? 'aria-current="step"' : ''}><button type="button" data-v="${k}" ${k > t ? 'disabled' : ''} ${past ? `aria-pressed="${sheet && DATED.includes(tab) && curV() === k}"` : ''} aria-label="Период ${k}${past ? ', итоги' : k === t ? ', решения' : ''}" title="Период ${k}">${k}</button></li>`; }).join('');
  E('steps').style.setProperty('--n', G.T); E('mode').innerHTML = parts(placeView().split(', ').map((x, i) => (i ? ', ' : '') + x)); // запятая уходит вместе со своей частью
  E('mode').title = placeView(); clock(); fitTop();
}
// Где играем: место, которое осталось в шапке от вкладок или от периода с часами. Сначала шрифт уже, чтобы влезло всё, потом хвост прячется кусками.
// Первая часть видна всегда, в крайнем случае с многоточием
function fitTop() {
  const m = E('mode'), a = m.firstChild; if (E('game').hidden || phoneQ.matches || !a) return; m.style.marginLeft = Math.ceil((wideQ.matches ? E('tabs') : E('when')).getBoundingClientRect().right - m.parentNode.getBoundingClientRect().left + 22) + 'px';
  const set = k => { m.style.fontStretch = k ? k + '%' : ''; }, low = e => e.offsetTop > a.offsetTop + 4, whole = () => a.scrollWidth <= a.clientWidth + 1, K = [0, 71, 67, 63, 59], all = [...m.children];
  let k = K.find(x => { set(x); return whole() && !all.some(low); }); if (k == null) k = K.find(x => { set(x); return whole(); }); set(k ?? 59); for (const e of all) e.style.visibility = low(e) ? 'hidden' : '';
}
addEventListener('resize', fitTop); document.fonts?.ready.then(() => { if (G) fitTop(); });
E('steps').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v; if (v > G.S.t) { if (phase) nextTurn(); shutSheet(); } else { view = v === G.hist.length - 1 ? null : v; openSheet(sheet && DATED.includes(tab) ? tab : 'sum', true); Q(`[data-v="${v}"]`, E('steps'))?.focus(); } };
// Хранится момент конца хода, а не остаток: перезагрузка и скрытая вкладка время не возвращают. Часы нового периода ждут, пока вкладку откроют
function clock() { const c = E('clock'); c.hidden = !G || !G.timer; if (!c.hidden) { const s = G.till ? Math.max(0, Math.ceil((G.till - Date.now()) / 1000)) : G.timer * 60; c.textContent = mmss(s); c.classList.toggle('hot', s < 61); } }
setInterval(() => { if (!E('home').hidden) { home.tick?.(); seasonCard.tick?.(); dayTick(); } if (!G || G.done || !G.timer || E('game').hidden || document.hidden) return; if (!G.till) { G.till = Date.now() + G.timer * 6e4; save(); } clock(); if (Date.now() >= G.till && G.sealed) close(true); }, 1000);
// Условия периода в две строки: новость или спрос с банком. Вкусы покупателя стоят у самих решений
function news() {
  const v = marketView(), n = v.news, end = v.t === v.T; E('flash').hidden = !v.flash; E('flash').textContent = v.flash; E('left').title = `${v.demand}. ${v.bank}. ${v.taste}.`;
  E('event').hidden = !n && !v.turn; E('event').innerHTML = [n && `<b>${n.title}.</b> ${n.text}`, v.turn && `<b>Середина партии.</b> ${v.turn}`].filter(Boolean).join(' ');
  E('news').innerHTML = end ? 'Последний период: в РИФ войдут прибыль, загрузка, доля рынка и рост продаж.' : `${v.demand.replace('Спрос на рынке:', 'Спрос')}. ${v.bank.replace(', предел кредита ', ', кредит до ').replace(/, налог .*$/, '')}.<span class="tall"> Налог${v.bank.split('налог')[1]}. ${v.taste}.</span>`;
}
const TABS = () => [['sum', 'Итоги'], ['firm', 'Моя фирма'], ...(G.hints ? [['guess', 'Прогноз']] : []), ['spy', 'Разведка'], ['ch', 'Графики'], ['rules', 'Правила']];
function tabs() { E('tabs').innerHTML = TABS().map(([k, n], i) => `<button type="button" role="tab" id="t-${k}" aria-controls="pane" aria-selected="${sheet && k === tab}" tabindex="${(sheet ? k === tab : !i) ? 0 : -1}">${n}</button>`).join(''); const a = Q('[aria-selected=true]', E('tabs')); if (a) E('tabs').scrollLeft = a.offsetLeft - 30; fitTop(); }
E('tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.id.slice(2); if (sheet && k === tab && view == null) shutSheet(); else openSheet(k, sheet && k !== tab && DATED.includes(k)); E('t-' + k).focus({ preventScroll: true }); };
E('tabs').onkeydown = e => { const L = TABS().map(x => x[0]), i = Math.max(0, L.indexOf(document.activeElement.id?.slice(2))), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { openSheet(L[(i + d + L.length) % L.length]); E('t-' + tab).focus(); } };
const curV = () => view ?? G.hist.length - 1;

// Раздел k в правой колонке. keep: оставить выбранный период
// Фокус: откуда открыли раздел, туда и вернётся. Кнопки перерисовываются, поэтому ищем их заново. С итога периода всегда на «К периоду»
let from = null, put = ''; // put: вкладка, на которую фокус поставили мы, потому что место нажатия скрылось
const trace = e => !e || e === document.body || E('sheet').contains(e) ? null : e.id ? () => E(e.id) : e.dataset.v ? () => Q(`[data-v="${e.dataset.v}"]`, E('steps')) : () => e, seen1 = e => e && e.offsetParent ? e : null;
function openSheet(k, keep) { const a = trace(document.activeElement); if (!sheet) { from = a; put = ''; } tab = k; if (!keep) view = null; if (k !== 'spy') who = 0; else if (!who) who = ranks(last()).o.find(i => i !== ME); sheet = true; E('sheet').hidden = false; E('desk').hidden = E('done').hidden = true; E('game').classList.add('open'); tabs(); leaf(); E('sheet').scrollTop = 0; aim(); if (!sideQ.matches) scrollTo(0, 0); if (a && !seen1(document.activeElement)) { const b = seen1(a()); if (!b) put = 't-' + k; (b || E('t-' + k)).focus({ preventScroll: true }); } }
// Раздел тот же, а период или фирма другие
function leaf() { steps(); pane(); board(); stage(); }
function shutSheet() { if (!sheet) return; const k = tab, a = document.activeElement, to = a === document.body ? null : a.id && a.id === put ? from : trace(a) || from; sheet = false; view = null; who = 0; E('sheet').hidden = true; E('done').hidden = !phase; E('desk').hidden = !!phase; E('game').classList.remove('open'); steps(); tabs(); board(); stage(); aim(); if (!sideQ.matches) scrollTo(0, 0); if (phase || to) (phase ? E('nextB') : seen1(to()) || E('t-' + k))?.focus({ preventScroll: true }); }
E('back').onclick = shutSheet;
addEventListener('keydown', e => { if (e.key === 'Escape' && !E('game').hidden && !E('dlg').open) { if (sheet) shutSheet(); else Stage.skip(); } });
Stage.onpick = i => { if (E('game').hidden || !G) return; if (Stage.busy) { Stage.skip(); return; } if (i < 0) shutSheet(); else if (i && G.hist.length > 1) { who = i; openSheet('spy', true); } else openSheet('firm', true); };

// --- Макет за столом ----------------------------------------------------------------------------
// Без прогноза здесь нет ни одного числа, которое зависит от спроса: во дворе товар к продаже (склад и выпуск), на ленте и на площади прошлые продажи
function stage(tau) {
  if (!G || E('game').hidden) return; const R = G.hist[curV()], pl = ranks(R).p, f = G.S.firms[ME], old = view != null || phase === 'done' || sheet && DATED.includes(tab), d = G.draft; Stage.names(R.firms.map((_, i) => nameOf(i)), R.t && !(phase === 'done' && view == null) ? pl : null);
  if (old) { const x = R.firms[ME]; Stage.show(R, { lost: x.lost || 0 }, tau); Stage.note(x.inv > 0 ? { yard: `на складе ${num(x.inv)}` } : null); Stage.signs(phase === 'done' && view == null ? 'place' : 'price', phase === 'done' && view == null ? { t: pl, h: R.firms.map(x => Math.max(1, x.rif)) } : null); return; }
  const P = G.sc.at(G.S.t + 1); if (!P) return; const K2 = f.K + d.c - P.dep * f.K, me = { price: d.p, cap: M.size(f.K), next: M.size(K2), lab: f.Hr, labNext: f.Hr + d.r, mkt: d.m, yard: f.inv + d.q, sold: last().firms[ME].sold, lost: 0 };
  const more = Math.floor(M.size(K2)) - Math.floor(M.size(f.K)), note = { wire: more ? `${more > 0 ? '+' : '−'}${pcs(Math.abs(more))}` : '', lab: d.r ? '+' + usd(d.r) : '', yard: f.inv + d.q ? `к продаже ${num(f.inv + d.q)}` : '' };
  if (G.hints && G.sealed) { const x = guess().firm; me.sold = x.sold; me.yard = x.inv; me.lost = x.lost; me.all = sharesView().map(y => ({ sold: y.sold })); note.yard = x.lost > 0 ? `не хватит ${num(x.lost)}` : x.inv > 0 ? `останется ${num(x.inv)}` : ''; }
  Stage.show(last(), me, tau); Stage.signs('price'); Stage.note(note);
}
// Куда смотрит камера: на выбранную фирму, на ваш участок или на весь стол
function aim(d, spin) { if (E('game').hidden) return; const v = Q('.view', E('game')); Stage.shot(sheet && tab === 'firm' && sideQ.matches ? 'firm' : phase === 'done' ? 'done' : 'desk', v, d, spin); Stage.face(sheet && tab === 'spy' ? who : 0); }

// --- Таблица восьми фирм: на широком экране в строку, на среднем в два столбца по четыре, на телефоне списком -----
const rowsOf = Array.from({ length: N }, (_, i) => { const e = document.createElement('li'); e.innerHTML = '<span><b></b><em></em></span><span></span><span></span><span></span>'; e.tabIndex = 0; e.setAttribute('role', 'button'); e.className = i ? '' : 'me'; e.onclick = () => Stage.onpick(i); e.onkeydown = k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); Stage.onpick(i); } }; E('cols').append(e); return e; });
function board() {
  if (!G || E('game').hidden) return; const R = G.hist[curV()], { p } = ranks(R), way = !Stage.ok && sideQ.matches ? 'list' : wideQ.matches ? 'across' : pairQ.matches ? 'pair' : 'list'; E('board').className = way; { const H = Q('.heads', E('board')), n = way === 'pair' ? 2 : 1, t = way === 'across' ? 'Место' : 'Фирма'; if (H.dataset.k !== way) { H.dataset.k = way; H.innerHTML = `<i>${t}</i><i>РИФ</i><i>Цена</i><i>Доля</i>`.repeat(n); } } rowsOf.forEach((e, i) => { const f = R.firms[i], s = e.children, n = nameOf(i); s[0].children[0].textContent = R.t ? p[i] : ''; s[0].children[1].textContent = n; s[0].children[1].className = n.length > 12 ? 'long most' : n.length > 10 ? 'long' : ''; s[1].textContent = num(f.rif); s[2].textContent = '$' + f.p; s[3].textContent = share(f.share); { const k = p[i] - 1; e.style.transform = way === 'across' ? `translateX(${k * 100}%)` : way === 'pair' ? `translate(${k > 3 ? 100 : 0}%,${k % 4 * 100}%)` : `translateY(${k * 100}%)`; } e.classList.toggle('sel', sheet && tab === 'spy' && who === i); e.setAttribute('aria-label', `${R.t ? p[i] + '-е место, ' : ''}${n}, РИФ ${num(f.rif)}, цена $${f.p}, доля ${share(f.share)}. Открыть разведку`); });
}
for (const q of [wideQ, pairQ, sideQ]) q.addEventListener('change', () => { board(); aim(0); });

// --- Вечер и утро: как в системе, пока игрок не выбрал сам ------------------------------------------------
const darkQ = matchMedia('(prefers-color-scheme:dark)'), dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : darkQ.matches;
function lamp() { const d = dark(); document.querySelectorAll('[data-lamp]').forEach(b => { b.textContent = d ? 'Утро' : 'Вечер'; b.setAttribute('aria-label', d ? 'Включить утро, светлую тему' : 'Включить вечер, тёмную тему'); }); const m = Q('meta[name=theme-color]'); if (m) m.content = d ? '#16212c' : '#d9e0e4'; Stage.night(d ? 1 : 0); }
{ let t = null; try { t = localStorage.getItem('mekometr.lamp'); } catch { /* без хранилища как в системе */ } if (t === 'dark' || t === 'light') root.dataset.theme = t; }
document.querySelectorAll('[data-lamp]').forEach(b => { b.onclick = () => { root.dataset.theme = dark() ? 'light' : 'dark'; try { localStorage.setItem('mekometr.lamp', root.dataset.theme); } catch { /* до перезагрузки хватит */ } }; });
darkQ.addEventListener('change', lamp); new MutationObserver(lamp).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
