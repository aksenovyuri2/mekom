// --- Лига: сезон из пяти партий с одними и теми же соперниками -------------------------------
const INTO = ['к «Новичкам»', 'в «Городской турнир»', 'в «Финал чемпионата»', 'к «Гроссмейстерам»'], TOP = 3, FEW = ['', 'Первый', 'Первые двое', 'Первые трое', 'Первые четверо'][League.UP];
const pts = n => `${n} ${plu(n, 'очко', 'очка', 'очков')}`, quoted = a => a.map(x => `«${x}»`).join(', ').replace(/, ([^,]*)$/, ' и $1');
const spot = (s, g) => s && g ? s.mk.findIndex((_, k) => League.game(s, k).id === g.id) : -1; // которая это партия сезона, -1 если чужая
function setSeason(s) { PROF.league = s; mem.set('profile', PROF); PROF = mem.get('profile'); }
function newSeason() { const s = PROF.league, d = Date.now(); if (s && League.cur(s) < League.GAMES) return; setSeason(s ? League.next(s, NAMES, d) : League.start({ seed: Math.floor(Math.random() * 2 ** 31), table: League.first(PROF.rating), pool: NAMES, d })); }
function playSeason() { const s = PROF.league, k = League.cur(s), f = form(), g = held('league'); if (g && !g.done && g.kind === 'league') resume('league'); else if (k < League.GAMES) fresh('league', () => begin({ ...League.game(s, k), kind: 'league', name: f.name, timer: f.timer, hints: f.hints })); }
// «Вы 4-й, до повышения 2 очка.»
function stand(s, after = '') {
  if (!s.res.some(Boolean)) return 'Все начинают с нуля.';
  const { place, up, safe } = League.gap(s), top = s.table === TOP;
  return `${after ? after + ' вы' : 'Вы'} ${nth(place, 'й')}, ${!up ? `в зоне ${top ? 'медалей' : 'повышения'}` : safe ? `до спасения ${pts(safe)}` : `до ${top ? 'медали' : 'повышения'} ${pts(up)}`}.`;
}
const after = n => 'После ' + ['', 'первой партии', 'двух партий', 'трёх партий', 'четырёх партий', 'пяти партий'][n];
// Конец сезона: место, куда садитесь и с кем
function seasonEnd(s) {
  const me = League.table(s).find(x => !x.i), go = League.move(me.place, s.table), nx = League.next(s, NAMES, 0), old = quoted(nx.names.filter(x => s.names.includes(x))), n = nx.names.filter(x => s.names.includes(x)).length, medal = s.table === TOP && me.place <= 3, miss = League.gap(s).up;
  const same = !n ? 'Соперники новые.' : go ? `С вами ${n === 1 ? 'идёт' : 'идут'} ${old}.` : `${old} ${n === 1 ? 'играет' : 'играют'} с вами дальше${n < 7 ? ', остальные новые' : ''}.`;
  return [medal ? ['Вы чемпион лиги', 'Серебро лиги', 'Бронза лиги'][me.place - 1] : `Сезон окончен: ${nth(me.place)} место`,
    medal ? `За столом гроссмейстеров. ${same}` : go > 0 ? `Вы садитесь за стол «${TABLES[nx.table].n}». ${same}` : go < 0 ? `Следующий сезон за столом «${TABLES[nx.table].n}». ${same}` : `Остаётесь за столом «${TABLES[s.table].n}»${miss ? `, до ${s.table === TOP ? 'медали' : 'повышения'} не хватило ${miss} ${plu(miss, 'очка', 'очков', 'очков')}` : ''}. ${same}`];
}
// Таблица сезона: места по партиям, очки, две черты. Повадки соперников только там, где они держатся весь сезон
const about = v => usd(Math.round(v / 100) * 100); // средние за сезон до сотен
function standings(s) {
  const O = League.table(s), H = League.habits(s), k = League.cur(s), top = s.table === TOP, up = O.filter(x => x.zone > 0).length, low = O.findIndex(x => x.zone < 0), far = x => Math.abs(x) < 5 ? 'цена как у рынка' : `цена на ${Math.abs(x)}% ${x < 0 ? 'ниже' : 'выше'} рынка`;
  const row = x => `<tr class="${x.i ? '' : 'me'}"><td>${H.games ? x.place + '. ' : ''}<b>${esc(x.i ? s.names[x.i - 1] : form().name)}</b>${x.i && H.games && s.table < 2 ? `<small>${far(H.price[x.i])}, на старте в фабрику ${about(H.start[x.i])}</small>` : ''}</td><td class="pos">${x.pos.map(p => p || '·').join(' ')}</td><td class="rif">${x.pts}</td></tr>`, cut = t => `<tr class="cut"><td colspan="3">${t}</td></tr>`;
  const slow = H.games && H.start[0] < .7 * H.rest ? `<p>За первые два периода вы вкладываете в фабрику в среднем ${about(H.start[0])}, соперники ${about(H.rest)}.</p>` : '';
  return `<table class="season"><thead><tr><th>Фирма</th><th>Места</th><th>Очки</th></tr></thead><tbody>${O.map((x, i) => (i === low && low > 0 ? cut(`Ниже черты: ${INTO[s.table - 1]}`) : '') + row(x) + (i === up - 1 ? cut(top ? 'Выше черты: медали лиги' : `Выше черты: ${INTO[s.table + 1]}`) : '')).join('')}</tbody></table>${k < League.GAMES ? `<p>Дальше: ${s.mk.slice(k).map(id => `«${market(id)}»`).join(', ')}.</p>` : ''}${slow}${H.games && s.table > 1 ? '<p class="mut">За этим столом соперники меняют план под рынок, постоянных повадок у них нет.</p>' : ''}`;
}
// Итог сезона, до трёх строк
function seasonSum(s) {
  const x = League.sum(s), c = x.cost, who = x.near.i ? s.names[x.near.i - 1] : '';
  return [...(x.best.pl > 4 ? [] : [`Лучшая партия: «${market(s.mk[x.best.k])}», ${nth(x.best.pl)} место.`]), x.near.above ? `Ближе всех «${who}»: выше вас в ${x.near.above} ${plu(x.near.above, 'партии', 'партиях', 'партиях')} из ${League.GAMES}.` : `Ближе всех «${who}», но ни в одной партии не выше вас.`,
    ...(c && c.rif > 0 ? [`${['Дороже всего обходился старт', 'Дороже всего обходилась середина партии', 'Дороже всего обходился конец партии'][c.part]}: минус ${num(c.rif)} РИФ за ${['', 'одну партию', 'две партии', 'три партии', 'четыре партии', 'пять партий'][c.games]}${c.why ? `, главная причина ${c.why === 'inv' ? 'вложения' : 'цена, выпуск и маркетинг'}` : ''}.`] : [])];
}
// Карточка сезона на начальном экране: единственная чёрная кнопка ведёт в сезон
let grid = false; // раскрыта таблица
function seasonCard(call) { // call: чёрная кнопка занята вызовом
  const s = PROF.league, box = E('season'); box.hidden = !s; E('leagueline').hidden = !!s; if (!s) return false;
  const k = League.cur(s), g = held('league'), on = g && !g.done && g.kind === 'league', end = k === League.GAMES, t = on ? g.S.t : 0, pl = on && ranks(g.hist[t]).p[ME];
  const [h, p] = end ? seasonEnd(s) : [`Сезон ${s.no}, партия ${k + 1} из ${League.GAMES}`, on ? `Период ${t + 1} из ${g.T}${t ? `, вы ${nth(pl, 'й')}, это ${pts(League.PTS[pl - 1])}` : ''}. <span id="lcl">${g.timer ? left(g) : t >= 2 && pl >= 7 ? 'Отсюда в тройку выходят редко. Можно доиграть без себя и сразу увидеть разбор.' : 'Подождёт сколько нужно.'}</span>` : `${TABLES[s.table].n}, рынок «${market(s.mk[k])}». ${stand(s)}`];
  E('lt').textContent = h; E('lp').innerHTML = p; seasonCard.tick = on && g.timer ? () => { E('lcl').textContent = left(g); } : null;
  E('lgo').className = call ? 'alt' : 'go'; E('lgo').textContent = end ? `Начать сезон ${s.no + 1}` : on ? 'Продолжить' : `Играть партию ${k + 1}`; E('lgo').onclick = () => { if (end) { newSeason(); grid = true; home(); } else if (on) resume('league'); else playSeason(); };
  E('lauto').hidden = !(on && t); E('lauto').onclick = () => askAlone('league');
  E('ltab').textContent = grid ? 'Свернуть таблицу' : 'Таблица сезона'; E('ltab').setAttribute('aria-expanded', grid); E('ltab').onclick = () => { grid = !grid; home(); };
  E('ltable').hidden = !grid; E('ltable').innerHTML = grid ? standings(s) : ''; return true;
}

