// --- Начальный экран -------------------------------------------------------------------
{
  const rad = (name, v, on, html) => `<label><input type="radio" name="${name}" value="${v}" ${on ? 'checked' : ''}>${html}</label>`, f = mem.get('form') || {};
  E('tables').innerHTML = TABLES.map((t, i) => rad('table', i, i === (f.table ?? 1), `<b>${t.n}</b><i>${Game.CAP[i] ? 'потолок ' + num(Game.CAP[i]) : 'без потолка'}</i><small>${t.d}</small>`)).join('');
  E('scens').innerHTML = Scenario.LIST.map((s, i) => rad('scen', s.id, s.id === (f.scen || 'classic'), `<b>${s.name}</b><i></i><small>${s.about}</small>`)).join('');
  E('lens').innerHTML = [6, 8, 10, 12].map(n => rad('T', n, n === (f.T || 8), n)).join('');
  E('times').innerHTML = [[0, 'Без часов'], [10, '10 мин'], [5, '5 мин'], [3, '3 мин']].map(([v, l]) => rad('timer', v, v === (f.timer || 0), l)).join('');
  if (f.name) E('firm').value = f.name; if (f.hints === false) E('hints').checked = false;
}
const form = () => { const d = new FormData(E('form')); return { table: +d.get('table'), scen: d.get('scen'), T: +d.get('T'), timer: +d.get('timer'), hints: E('hints').checked, name: E('firm').value.trim() || 'Моя фирма' }; };
E('form').onsubmit = e => { e.preventDefault(); const f = form(); fresh(() => { begin(f); }); };
E('form').onchange = () => mem.set('form', form());
E('cup').onclick = () => fresh(() => cupGame(PROF.cup));
E('cont').onclick = () => { G = unpack(mem.get('game')); if (G) { show(G.done ? 'final' : 'game'); think(); } };
function fresh(go) { const s = unpack(mem.get('game')); if (s && !s.done && s.moves.length) ask('Начать новую партию?', `Незаконченная партия (период ${s.moves.length + 1} из ${s.T}) пропадёт.`, 'Начать новую', () => { G = null; go(); }); else { G = null; go(); } }
function ask(h, p, y, f) { E('dh').textContent = h; E('dp').textContent = p; E('dy').textContent = y; E('dy').onclick = () => { E('dlg').close(); f(); }; E('dn').onclick = () => E('dlg').close(); E('dlg').showModal(); }
E('quit').onclick = () => { save(); hush(); G = null; wait = false; show('home'); };
function home() {
  const g = unpack(mem.get('game')); E('resume').hidden = !g;
  if (g) { const pl = ranks(g.hist[g.hist.length - 1]).p[ME], w = `${TABLES[g.table].n}, «${g.sc.s.name}»`; E('rs1').textContent = g.done ? `Последняя партия: ${pl}-е место` : `Партия не закончена: период ${g.S.t + 1} из ${g.T}`; E('rs2').textContent = g.done ? w : w + (g.S.t ? `, сейчас ${pl}-е место` : ''); E('cont').textContent = g.done ? 'Открыть разбор' : 'Продолжить'; E('cont').className = g.done ? 'alt' : 'go'; }
  E('cup').textContent = PROF.cup ? 'Кубок: ' + CUP[PROF.cup].n.toLowerCase() : 'Играть кубок';
  E('cupnote').textContent = PROF.cup ? `Вы прошли дальше. ${CUP[PROF.cup].n}: ${PROF.cup === 2 ? 'медали за первые три места' : 'нужно место не ниже ' + CUP[PROF.cup].pass}.` : 'Кубок: отборочный тур, полуфинал и финал, столы всё сильнее. В отборе нужно место не ниже 4.';
  const L = PROF.games, md = ['золото', 'серебро', 'бронза'], m = PROF.medals.map(x => md[x.pl - 1]);
  E('past').innerHTML = `<div class="row" style="gap:28px"><div><div class="big">${PROF.rating}</div>ваш рейтинг</div>${L.length ? `<div><div class="big">${L.length}</div>${plu(L.length, 'партия', 'партии', 'партий')}</div><div><div class="big">${L.filter(x => x.pl === 1).length}</div>${plu(L.filter(x => x.pl === 1).length, 'победа', 'победы', 'побед')}</div>` : '<p class="mut">Стартовый, как у новой команды на турнирах. Меняется после каждой партии: важно, скольких соперников вы обошли и насколько они сильны.</p>'}</div>${m.length ? `<p style="margin-top:12px">Медали кубка: ${m.join(', ')}</p>` : ''}${L.length ? `<table style="margin-top:14px"><thead><tr><th>Партия</th><th>Место</th><th>РИФ</th><th>Рейтинг</th></tr></thead><tbody>${L.slice(0, 8).map(x => `<tr><td>${TABLES[x.table].n}<br><small>«${(Scenario.LIST.find(s => s.id === x.scen) || {}).name}», ${x.T} ${plu(x.T, 'период', 'периода', 'периодов')}${x.hints ? '' : ', без подсказок'}</small></td><td>${x.pl}</td><td>${x.rif}</td><td>${sgn(x.delta)}</td></tr>`).join('')}</tbody></table>` : ''}<p class="mut" style="margin-top:22px;font-size:15px">Неофициальный тренажёр по модели МЭКОМ и MESE. Формулы и отличия от оригинала есть в игре, во вкладке «Правила».</p>`;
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
const boot = d => { const s = d && d.game; if (s && !s.done) { G = unpack(s); if (G) { show('game'); think(); return; } } G = null; show('home'); };
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {}); cloud.wait = cloud.open();
addEventListener('pagehide', () => { if (G && !G.done) save(); });
