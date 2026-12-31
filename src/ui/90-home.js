// --- Начальный экран -------------------------------------------------------------------
{
  const rad = (name, v, html) => `<label><input type="radio" name="${name}" value="${v}">${html}</label>`;
  E('tables').innerHTML = TABLES.map((t, i) => rad('table', i, `<b>${t.n}</b><i>${Game.CAP[i] ? 'потолок ' + num(Game.CAP[i]) : 'без потолка'}</i><small>${t.d}</small>`)).join('');
  E('scens').innerHTML = Scenario.LIST.map(s => rad('scen', s.id, `<b>${s.name}</b><i></i><small>${s.about}</small>`)).join('');
  E('lens').innerHTML = [6, 8, 10, 12].map(n => rad('T', n, n)).join('');
  E('times').innerHTML = [[0, 'Без часов'], [10, '10 мин'], [5, '5 мин'], [3, '3 мин']].map(([v, l]) => rad('timer', v, l)).join('');
}
let open = false, all = false; // раскрыты настройки, раскрыт список партий
const rookie = () => !PROF.games.length && !PROF.gone[0], market = id => (Scenario.LIST.find(s => s.id === id) || Scenario.LIST[0]).name, pers1 = n => `${n} ${plu(n, 'период', 'периода', 'периодов')}`;
// Запоминаем только то, что игрок выбрал сам. Остальное подсказываем: после первой партии рынок с новостями, после первой победы стол сильнее
function form() {
  const f = { ...(rookie() ? { table: 0, scen: 'classic', T: 6 } : { table: PROF.games.some(x => x.pl === 1) ? 1 : 0, scen: 'boom', T: 8 }), timer: 0, hints: true, ...mem.get('form') };
  return { ...f, table: TABLES[f.table] ? f.table : 1, T: [6, 8, 10, 12].includes(f.T) ? f.T : 8, name: f.name || 'Моя фирма' };
}
E('form').onchange = e => { const { name, value, type, checked } = e.target; mem.set('form', { ...mem.get('form'), [name]: type === 'checkbox' ? checked : name === 'name' ? value.trim() : name === 'scen' ? value : +value }); home(); };
E('go').onclick = () => { const g = held('game'); if (g && !g.done && !open) resume('game'); else fresh('game', () => begin(form())); };
E('form').onsubmit = e => e.preventDefault(); E('firm').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
E('more').onclick = () => { open = !open; home(); };
E('cont').onclick = () => resume('game');
E('cup').onclick = () => { const g = held('game'); if (g && !g.done && g.kind === 'cup') resume('game'); else fresh('game', () => cupGame(PROF.cup)); };
E('lnew').onclick = () => { newSeason(); grid = true; home(); scrollTo(0, 0); }; E('lnote').textContent = `Сезон из пяти партий с одними и теми же соперниками. ${FEW} поднимаются за стол сильнее.`;
E('quit').onclick = () => { save(); hush(); G = null; wait = false; show('home'); };
const left = g => { const s = Math.ceil((g.till - Date.now()) / 1000); return s > 0 ? `Время хода идёт, осталось ${mmss(s)}.` : 'Время хода вышло, период закроется с вашими последними решениями.'; };
function home() {
  const call = callCard(), season = seasonCard(call), side = call || season, g = held('game'), on = g && !g.done, f = form(), n = PROF.games.length + PROF.gone[0], w = PROF.games.filter(x => x.pl === 1).length + PROF.gone[1], t = g && g.S.t, pl = g && ranks(g.hist[t]).p[ME];
  E('score').hidden = !n; E('score').textContent = `Рейтинг ${num(PROF.rating)} · ${n} ${plu(n, 'партия', 'партии', 'партий')}, ${w} ${plu(w, 'победа', 'победы', 'побед')}`;
  for (const k of ['table', 'scen', 'T', 'timer']) { const r = Q(`[name=${k}][value="${f[k]}"]`, E('form')); if (r) r.checked = true; }
  E('hints').checked = f.hints; if (document.activeElement !== E('firm')) E('firm').value = f.name;
  const what = `${TABLES[f.table].n}, «${market(f.scen)}», ${pers1(f.T)}${f.timer ? `, ${f.timer} мин на ход` : ''}${f.hints ? '' : ', без прогноза'}`, plain = !mem.get('form');
  E('ct').textContent = on ? 'Партия не закончена' : rookie() && !side ? 'Первая партия' : 'Быстрая партия';
  E('cp').innerHTML = on ? `Период ${t + 1} из ${g.T}${t ? `, вы на ${nth(pl, 'м')} месте` : ''}. ${g.kind !== 'repeat' ? '' : g.from ? `С периода ${g.from}, без рейтинга: ` : 'Повтор без рейтинга: '}${g.cup != null ? CUP[g.cup].n + ' кубка' : TABLES[g.table].n}, «${g.sc.s.name}». <span id="cl">${g.timer ? left(g) : `Подождёт сколько нужно${g.kind === 'repeat' ? '' : ', рейтинг не изменится'}.`}</span>`
    : rookie() && !side ? (plain ? 'Стол новичков, рынок «Классика», 6 периодов.' : what + '.') + (teach() ? ' По ходу будут подсказки.' : '') : what;
  home.tick = on && g.timer ? () => { E('cl').textContent = left(g); } : null;
  E('go').textContent = on && !open ? 'Продолжить' : side ? 'Начать' : rookie() && !on ? 'Начать первую партию' : 'Начать партию'; E('go').className = side ? 'alt' : 'go';
  E('more').textContent = open ? 'Свернуть' : on ? 'Начать другую' : rookie() && !side ? 'Выбрать стол и рынок' : 'Изменить'; E('more').setAttribute('aria-expanded', open);
  E('opts').hidden = !open; E('form').className = [side && 'side', open && 'open'].filter(Boolean).join(' '); E('cont').hidden = !(on && open);
  // последняя законченная из обычной партии и партии лиги, или незаконченный повтор партии сезона
  const lg = held('league'), again1 = lg && !lg.done && lg.kind === 'repeat', [ls, lx] = again1 ? ['league', lg] : [['game', g], ['league', lg]].filter(x => x[1]?.done).sort((a, b) => (mem.get(b[0]).at || 0) - (mem.get(a[0]).at || 0))[0] || [], lp = lx && ranks(lx.hist[lx.S.t]).p[ME];
  E('lastgame').hidden = !lx; if (lx) { E('lastgame').innerHTML = `${again1 ? `Повтор партии сезона, период ${lx.S.t + 1} из ${lx.T}.` : `Последняя партия: ${nth(lp)} место${lx.kind === 'repeat' ? ' в повторе' : ''}.`} <button class="link in" type="button">${again1 ? 'Продолжить' : lp === 1 ? 'Открыть разбор' : 'Посмотреть, где она ушла'}</button>`; Q('button', E('lastgame')).onclick = () => resume(ls); }
  dayLine();
  const c = CUP[PROF.cup], play = on && g.kind === 'cup';
  E('cupn').textContent = PROF.cup ? 'Кубок: ' + c.n.toLowerCase() : 'Кубок';
  E('cupnote').textContent = PROF.cup === 2 ? 'Медали за первые три места.' : PROF.cup ? `Нужно место не ниже ${nth(c.pass, 'го')}.` : 'Три партии, столы всё сильнее. Не прошли тур, начинаете с отборочного.';
  E('cup').textContent = play ? 'Доиграть' : PROF.cup ? 'Играть ' + c.n.toLowerCase() : 'Играть кубок';
  const L = PROF.games, md = lig => PROF.medals.filter(x => !!x.id === lig).map(x => ['золото', 'серебро', 'бронза'][x.pl - 1]), m = [['кубка', md(false)], ['лиги', md(true)]].filter(x => x[1].length), row = x => { const day = String(x.id)[0] === 'd', dared = String(x.id)[0] === 'c', name = dared ? 'Вызов от друга' : day ? 'Партия дня №' + x.id.slice(1) : x.lg ? `Лига, сезон ${x.lg[0]}, партия ${x.lg[1]}` : x.cup != null ? 'Кубок, ' + CUP[x.cup].n.toLowerCase() : TABLES[x.table].n; return `<tr><td>${name}<br><small>${day || dared || x.lg || x.cup != null ? TABLES[x.table].n + ', ' : ''}«${market(x.scen)}», ${pers1(x.T)}${x.hints ? '' : ', без прогноза'}${x.left ? ', не доиграна' : ''}</small></td><td>${x.pl}</td><td>${x.rif == null ? '—' : num(x.rif)}</td><td>${sgn(x.delta)}</td></tr>`; };
  E('where').textContent = cloud.ref ? 'Партии лежат в вашем аккаунте Claude.' : holds ? 'Партии лежат только в этом браузере. В другом браузере и на телефоне список свой.' : 'Браузер не хранит данные: закроете страницу, и партии пропадут.';
  E('cCopy').hidden = !n && !PROF.league; ready();
  E('past').innerHTML = `${m.map(([n, a]) => `<p>Медали ${n}: ${a.join(', ')}</p>`).join('')}${L.length ? `<table><thead><tr><th>Партия</th><th>Место</th><th>РИФ</th><th>Рейтинг</th></tr></thead><tbody>${(all ? L : L.slice(0, 5)).map(row).join('')}</tbody></table>${L.length > 5 && !all ? '<button class="link" type="button">Показать все</button>' : ''}` : '<p class="mut">Здесь появятся ваши партии и рейтинг.</p>'}`;
  const b = Q('button', E('past')); if (b) b.onclick = () => { all = true; home(); };
}
// Прибор на обложке
{
  const L = [[-90, 'Цена', 'end'], [-45, 'Выпуск', 'end'], [0, 'Инвестиции', 'middle'], [45, 'Маркетинг', 'start'], [90, 'НИОКР', 'start']], cx = 260, cy = 480;
  E('device').innerHTML = `<rect x="40" y="16" width="440" height="900" rx="58" fill="#e3a500" transform="translate(36 34)"/><rect x="40" y="16" width="440" height="760" rx="58" fill="#2a2927"/><path d="M98 16h324a58 58 0 0 1 58 58v14a58 58 0 0 0-58-58H98a58 58 0 0 0-58 58V74a58 58 0 0 1 58-58z" fill="#4b4945"/><rect x="66" y="44" width="388" height="760" rx="34" fill="#3a3835"/>
  <rect x="88" y="68" width="344" height="196" rx="16" fill="#fff" stroke="#1a1a1a" stroke-width="7"/><svg x="96" y="76" width="328" height="180" viewBox="0 0 400 200">${face(400, 400, 226, 182, 50 * Math.PI / 180)}<text x="200" y="120" text-anchor="middle" font-size="22" fill="#1a1a1a" font-weight="700">РИФ</text><path d="M200 226L${200 + 168 * Math.sin(.42)} ${226 - 168 * Math.cos(.42)}" stroke="#d9230f" stroke-width="4"/><circle cx="200" cy="230" r="34" fill="#1a1a1a"/></svg>
  <text x="260" y="306" text-anchor="middle" font-size="25" font-weight="800" fill="#ffc20e" style="font-family:var(--num);letter-spacing:.02em">мэкометр</text>
  ${L.map(([a, n, an]) => { const r = a * Math.PI / 180, x = cx + 112 * Math.sin(r), y = cy - 112 * Math.cos(r), k = a === 0 ? 0 : a < 0 ? -13 : 13; return `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/><text x="${x + k}" y="${y + (a === 0 ? -14 : 7)}" text-anchor="${an}" font-size="21" font-weight="650" fill="#fff">${n}</text>`; }).join('')}
  <circle cx="${cx + 7}" cy="${cy + 9}" r="90" fill="#262422"/><circle cx="${cx}" cy="${cy}" r="90" fill="#191817"/><path d="M${cx - 88} ${cy - 18}a90 90 0 0 1 176 0a92 100 0 0 0-176 0z" fill="#45423d"/><g transform="rotate(-45 ${cx} ${cy})"><rect x="${cx - 21}" y="${cy - 82}" width="42" height="164" rx="18" fill="#33302c"/><rect x="${cx - 21}" y="${cy - 82}" width="12" height="164" rx="6" fill="#57534c"/><path d="M${cx} ${cy - 76}v40" stroke="#d9230f" stroke-width="7" stroke-linecap="round"/></g>
  <circle cx="180" cy="650" r="30" fill="#1a1a1a"/><circle cx="180" cy="650" r="15" fill="#d9230f"/><path d="M180 650c-10 70-60 60-90 130" fill="none" stroke="#d9230f" stroke-width="15" stroke-linecap="round"/><circle cx="340" cy="650" r="30" fill="#1a1a1a"/><circle cx="340" cy="650" r="15" fill="#5b5852"/><path d="M340 650c10 70 60 60 90 130" fill="none" stroke="#0e0e0d" stroke-width="15" stroke-linecap="round"/>`;
}
const hot = window.claude?.hot; hot?.snapshot(() => ({ game: G && pack() }));
const boot = d => { const s = d && d.game; if (s && !s.done) { G = unpack(s); if (G) { show(G.auto ? 'final' : 'game'); if (!G.auto) think(); return; } } G = null; for (const k of SLOTS) { const g = held(k); if (g && g.auto && !g.done) { G = g; show('final'); return; } } show('home'); }; // доигрывание, начатое до закрытия вкладки, продолжаем сразу
catchCall(); hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {}); cloud.wait = cloud.open();
addEventListener('pagehide', () => { if (G && !G.done && saveT) save(); });
