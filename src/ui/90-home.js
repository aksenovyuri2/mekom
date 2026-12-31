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
// Фраза после текста карточки: ждёт сколько нужно или часы, они идут
const rest = (v, id) => v.on ? ` <span id="${id}">${v.clock ? left(v.clock) : v.wait}</span>` : '';
function home() {
  const call = callCard(), season = seasonCard(call), side = call || season, f = form(), v = quickView(side), score = scoreView();
  E('score').hidden = !score; E('score').textContent = score;
  for (const k of ['table', 'scen', 'T', 'timer']) { const r = Q(`[name=${k}][value="${f[k]}"]`, E('form')); if (r) r.checked = true; }
  E('hints').checked = f.hints; if (document.activeElement !== E('firm')) E('firm').value = f.name;
  E('ct').textContent = v.title; E('cp').innerHTML = v.text + rest(v, 'cl'); home.tick = v.clock ? () => { E('cl').textContent = left(v.clock); } : null;
  E('go').textContent = v.go; E('go').className = side ? 'alt' : 'go'; E('more').textContent = v.more; E('more').setAttribute('aria-expanded', open);
  E('opts').hidden = !open; E('form').className = [side && 'side', open && 'open'].filter(Boolean).join(' '); E('cont').hidden = !(v.on && open);
  const x = lastView(); E('lastgame').hidden = !x; if (x) { E('lastgame').innerHTML = `${x.text} <button class="link in" type="button">${x.link}</button>`; Q('button', E('lastgame')).onclick = () => resume(x.slot); }
  dayLine(); const c = cupView(); E('cupn').textContent = c.title; E('cupnote').textContent = c.text; E('cup').textContent = c.go;
  E('where').textContent = whereView(); E('cCopy').hidden = !total1() && !PROF.league; ready();
  const L = PROF.games, row = y => { const r = rowView(y); return `<tr><td>${r.name}<br><small>${r.text}</small></td><td>${r.pl}</td><td>${r.rif}</td><td>${r.delta}</td></tr>`; };
  E('past').innerHTML = `${medalView().map(([n, a]) => `<p>Медали ${n}: ${a.join(', ')}</p>`).join('')}${L.length ? `<table><thead><tr><th>Партия</th><th>Место</th><th>РИФ</th><th>Рейтинг</th></tr></thead><tbody>${(all ? L : L.slice(0, 5)).map(row).join('')}</tbody></table>${L.length > 5 && !all ? '<button class="link" type="button">Показать все</button>' : ''}` : '<p class="mut">Здесь появятся ваши партии и рейтинг.</p>'}`;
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
