// --- Начальный экран -------------------------------------------------------------------
{
  const rad = (name, v, html) => `<label><input type="radio" name="${name}" value="${v}">${html}</label>`;
  E('tables').innerHTML = TABLES.map((t, i) => rad('table', i, `<b>${t.n}</b><i>${Game.CAP[i] ? 'потолок ' + num(Game.CAP[i]) : 'без потолка'}</i><small>${t.d}</small>`)).join('');
  E('scens').innerHTML = Scenario.LIST.map(s => rad('scen', s.id, `<b>${s.name}</b><i></i><small>${s.about}</small>`)).join('');
  E('lens').innerHTML = [6, 8, 10, 12].map(n => rad('T', n, n)).join('');
  E('times').innerHTML = [[0, 'Без часов'], [10, '10 мин'], [5, '5 мин'], [3, '3 мин']].map(([v, l]) => rad('timer', v, l)).join('');
}
let open = false, all = false; // открыты настройки, открыт список всех партий
const rookie = () => !PROF.games.length && !PROF.gone[0], market = id => (Scenario.LIST.find(s => s.id === id) || Scenario.LIST[0]).name, pers1 = n => `${n} ${plu(n, 'период', 'периода', 'периодов')}`;
// Запоминаем только то, что игрок выбрал сам. Остальное подсказываем: после первой партии рынок с новостями, после первой победы стол сильнее
function form() {
  const f = { ...(rookie() ? { table: 0, scen: 'classic', T: 6 } : { table: PROF.games.some(x => x.pl === 1) ? 1 : 0, scen: 'boom', T: 8 }), timer: 0, hints: true, ...mem.get('form') };
  return { ...f, table: TABLES[f.table] ? f.table : 1, T: [6, 8, 10, 12].includes(f.T) ? f.T : 8, name: f.name || 'Моя фирма' };
}
E('form').onchange = e => { const { name, value, type, checked } = e.target; mem.set('form', { ...mem.get('form'), [name]: type === 'checkbox' ? checked : name === 'name' ? value.trim() : name === 'scen' ? value : +value }); home(); homeStage(); };
E('go').onclick = () => { const g = held('game'); if (g && !g.done && !open) resume('game'); else fresh('game', () => begin(form())); };
E('form').onsubmit = e => e.preventDefault(); E('firm').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
E('more').onclick = () => { open = !open; home(); homeStage(); if (open) Q('#tables :checked')?.focus({ preventScroll: true }); };
E('cont').onclick = () => resume('game');
E('cup').onclick = () => { const g = held('game'); if (g && !g.done && g.kind === 'cup') resume('game'); else fresh('game', () => cupGame(PROF.cup)); };
E('lnew').onclick = () => { newSeason(); grid = true; home(); scrollTo(0, 0); }; E('lnote').textContent = `Сезон из пяти партий с одними и теми же соперниками. ${few()} поднимаются за стол сильнее.`;
E('quit').onclick = () => { save(); hush(); G = null; wait = false; show('home'); };
E('arch0').onclick = () => { all = false; home(); scrollTo(0, 0); E('allB')?.focus({ preventScroll: true }); };
// Фраза после текста карточки: ждёт сколько нужно или часы, они идут
const rest = (v, id) => v.on ? ` <span id="${id}">${v.clock ? left(v.clock) : v.wait}</span>` : '';
function home() {
  const call = callCard(), season = seasonCard(call), side = call || season, f = form(), v = quickView(side && !open), score = scoreView();
  E('score').hidden = !score; E('score').textContent = score.replace(' · ', ', ');
  for (const k of ['table', 'scen', 'T', 'timer']) { const r = Q(`[name=${k}][value="${f[k]}"]`, E('form')); if (r) r.checked = true; }
  E('hints').checked = f.hints; if (document.activeElement !== E('firm')) E('firm').value = f.name;
  E('ct').textContent = v.title; E('cp').innerHTML = v.text + ((side || open) && !v.clock ? '' : rest(v, 'cl')); home.tick = v.clock ? () => { E('cl').textContent = left(v.clock); } : null;
  E('go').textContent = v.go; E('go').className = side && !open ? 'alt' : 'go'; E('more').textContent = v.more; E('more').setAttribute('aria-expanded', open);
  // место главного действия занято вызовом или сезоном: быстрая партия уходит в нижний ряд, к остальным режимам
  { const F = E('form'), low = side && !open, a = document.activeElement; if (low !== (F.parentNode === E('strip'))) { if (low) E('strip').prepend(F); else E('season').after(F); if (F.contains(a)) a.focus({ preventScroll: true }); } }
  E('opts').hidden = !open; E('form').className = [side && 'side', open && 'open'].filter(Boolean).join(' '); E('home').className = [open && 'setup', all && 'list', side && 'busy', call && 'called', call && season && 'both', call && !season && !open && 'five'].filter(Boolean).join(' '); E('cont').hidden = !(v.on && open);
  const x = lastView(); E('lastgame').hidden = !x; if (x) { E('lastgame').innerHTML = `${x.text} <button class="link in" type="button">${x.link}</button>`; Q('button', E('lastgame')).onclick = () => resume(x.slot); }
  dayLine(); const c = cupView(); E('cupn').textContent = c.title; E('cupnote').textContent = c.text; E('cup').textContent = c.go;
  E('where').textContent = whereView(); E('cCopy').hidden = !total1() && !PROF.league; ready();
  const L = PROF.games, row = y => { const r = rowView(y); return `<tr><td>${r.name}<br><small>${r.text}</small></td><td>${r.pl}</td><td>${r.rif}</td><td>${r.delta}</td></tr>`; };
  // Три последние строкой снизу, весь список с кодом переноса открывается отдельно
  E('recent').innerHTML = L.length ? L.slice(0, 3).map(y => { const r = rowView(y); return `<div><b>${nth(y.pl)} место</b><i>${r.name}</i><i>«${market(y.scen)}»${y.left ? ', не доиграна' : y.rif == null ? '' : `, РИФ ${r.rif}`}</i></div>`; }).join('') + `<button class="link" id="allB" type="button">Все партии, ${num(total1())}</button>` : `<p class="mut">Здесь появятся ваши партии и рейтинг.</p><button class="link" id="allB" type="button">Перенести партии из другого браузера</button>`;
  E('allB').onclick = () => { all = true; home(); E('archive').scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); }; E('archive').hidden = !all; E('allB').setAttribute('aria-expanded', all);
  E('past').innerHTML = `${medalView().map(([n, a]) => `<p>Медали ${n}: ${a.join(', ')}</p>`).join('')}${L.length ? `<table><thead><tr><th>Партия</th><th>Место</th><th>РИФ</th><th>Рейтинг</th></tr></thead><tbody>${L.map(row).join('')}</tbody></table>` : '<p class="mut">Здесь появятся ваши партии и рейтинг.</p>'}`;
}
// Макет на главном: итог последней партии, у новичка старт. В настройках его меняет выбранный рынок
function homeStage() {
  const pick = open ? form().scen : '', g = SLOTS.map(k => [k, held(k)]).filter(x => x[1]?.hist.length > 1).sort((a, b) => (mem.get(b[0]).at || 0) - (mem.get(a[0]).at || 0))[0]?.[1], R = g ? g.hist[g.S.t] : M.start(N).R;
  const all8 = pick === 'brands' ? R.firms.map((x, i) => ({ mkt: 24e3 + 3500 * (i * 5 % 8) })) : pick === 'tech' ? R.firms.map((x, i) => ({ lab: 24e3 + 6e3 * (i * 3 % 8) })) : pick === 'boom' ? R.firms.map((x, i) => ({ sold: 900 + 110 * (i * 3 % 8) })) : null;
  Stage.names(null); Stage.note(null); Stage.best(null); Stage.show(R, { lost: 0, ...(all8 ? { all: all8 } : {}) }, .35); Stage.signs('price'); Stage.mood({ fog: pick === 'fog' ? .95 : 0, scen: pick }); Stage.face(0); Stage.shot(open ? 'setup' : 'home', Q('#home .view'), 1.2); seasonStage(); if (!open && !grid) Stage.after(1.6, () => { if (!E('home').hidden) Stage.idle(); });
}
const hot = window.claude?.hot; hot?.snapshot(() => ({ game: G && pack() }));
const boot = d => { const s = d && d.game; if (s && !s.done) { G = unpack(s); if (G) { show(G.auto ? 'final' : 'game'); if (!G.auto) think(); return; } } G = null; for (const k of SLOTS) { const g = held(k); if (g && g.auto && !g.done) { G = g; show('final'); return; } } show('home'); }; // доигрывание, начатое до закрытия вкладки, продолжаем сразу
// Страница уже читается и работает, макет поднимается следом
lamp(); requestAnimationFrame(() => setTimeout(() => { Stage.init(); lamp(); if (!E('home').hidden) homeStage(); else if (!E('game').hidden) { board(); stage(0); aim(0); } else if (Q('.view', E('final'))) finalStage(0); }, 0));
catchCall(); hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {}); cloud.wait = cloud.open();
addEventListener('pagehide', () => { if (G && !G.done && saveT) save(); });
