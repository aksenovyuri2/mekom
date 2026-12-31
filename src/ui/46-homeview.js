// --- Что показать на начальном экране: только слова и числа, рисуют 85-league.js и 90-home.js -----
const left = g => { const s = Math.ceil((g.till - Date.now()) / 1000); return s > 0 ? `Время хода идёт, осталось ${mmss(s)}.` : 'Время хода вышло, период закроется с вашими последними решениями.'; };
const total1 = () => PROF.games.length + PROF.gone[0];
function scoreView() { const n = total1(), w = PROF.games.filter(x => x.pl === 1).length + PROF.gone[1]; return n ? `Рейтинг ${num(PROF.rating)} · ${n} ${plu(n, 'партия', 'партии', 'партий')}, ${w} ${plu(w, 'победа', 'победы', 'побед')}` : ''; }
// Быстрая партия. side: главная карточка занята вызовом или сезоном. clock: партия, у которой идёт время, вместо фразы wait
function quickView(side) {
  const g = held('game'), on = g && !g.done, f = form(), t = g && g.S.t, first = rookie() && !side, plain = !mem.get('form');
  const what = `${TABLES[f.table].n}, «${market(f.scen)}», ${pers1(f.T)}${f.timer ? `, ${f.timer} мин на ход` : ''}${f.hints ? '' : ', без прогноза'}`;
  return { on, title: on ? 'Партия не закончена' : first ? 'Первая партия' : 'Быстрая партия', clock: on && g.timer ? g : null, wait: on ? `Подождёт сколько нужно${g.kind === 'repeat' ? '' : ', рейтинг не изменится'}.` : '',
    text: on ? `Период ${t + 1} из ${g.T}${t ? `, вы на ${nth(ranks(g.hist[t]).p[ME], 'м')} месте` : ''}. ${g.kind !== 'repeat' ? '' : g.from ? `С периода ${g.from}, без рейтинга: ` : 'Повтор без рейтинга: '}${g.cup != null ? CUP[g.cup].n + ' кубка' : TABLES[g.table].n}, «${g.sc.s.name}».`
      : first ? (plain ? 'Стол новичков, рынок «Классика», 6 периодов.' : what + '.') + (teach() ? ' По ходу будут подсказки.' : '') : what,
    go: on && !open ? 'Продолжить' : side ? 'Начать' : rookie() && !on ? 'Начать первую партию' : 'Начать партию', more: open ? 'Свернуть' : on ? 'Начать другую' : first ? 'Выбрать стол и рынок' : 'Изменить' };
}
// Последняя законченная из обычной партии и партии лиги, или незаконченный повтор партии сезона
function lastView() {
  const g = held('game'), lg = held('league'), mid = lg && !lg.done && lg.kind === 'repeat', [k, x] = mid ? ['league', lg] : [['game', g], ['league', lg]].filter(y => y[1]?.done).sort((a, b) => (mem.get(b[0]).at || 0) - (mem.get(a[0]).at || 0))[0] || []; if (!x) return null;
  const pl = ranks(x.hist[x.S.t]).p[ME]; return mid ? { slot: k, text: `Повтор партии сезона, период ${x.S.t + 1} из ${x.T}.`, link: 'Продолжить' } : { slot: k, text: `Последняя партия: ${nth(pl)} место${x.kind === 'repeat' ? ' в повторе' : ''}.`, link: pl === 1 ? 'Открыть разбор' : 'Посмотреть, где она ушла' };
}
function cupView() {
  const g = held('game'), c = CUP[PROF.cup], n = c.n.toLowerCase();
  return { title: PROF.cup ? 'Кубок: ' + n : 'Кубок', text: PROF.cup === 2 ? 'Медали за первые три места.' : PROF.cup ? `Нужно место не ниже ${nth(c.pass, 'го')}.` : 'Три партии, столы всё сильнее. Не прошли тур, начинаете с отборочного.', go: g && !g.done && g.kind === 'cup' ? 'Доиграть' : PROF.cup ? 'Играть ' + n : 'Играть кубок' };
}
function rowView(x) { // строка списка партий
  const k = String(x.id)[0], own = k === 'd' || k === 'c' || x.lg || x.cup != null;
  return { name: k === 'c' ? 'Вызов от друга' : k === 'd' ? 'Партия дня №' + x.id.slice(1) : x.lg ? `Лига, сезон ${x.lg[0]}, партия ${x.lg[1]}` : x.cup != null ? 'Кубок, ' + CUP[x.cup].n.toLowerCase() : TABLES[x.table].n,
    text: `${own ? TABLES[x.table].n + ', ' : ''}«${market(x.scen)}», ${pers1(x.T)}${x.hints ? '' : ', без прогноза'}${x.left ? ', не доиграна' : ''}`, pl: x.pl, rif: x.rif == null ? '—' : num(x.rif), delta: sgn(x.delta) };
}
const medalView = () => [['кубка', false], ['лиги', true]].map(([n, lig]) => [n, PROF.medals.filter(x => !!x.id === lig).map(x => ['золото', 'серебро', 'бронза'][x.pl - 1])]).filter(x => x[1].length);
const whereView = () => cloud.ref ? 'Партии лежат в вашем аккаунте Claude.' : holds ? 'Партии лежат только в этом браузере. В другом браузере и на телефоне список свой.' : 'Браузер не хранит данные: закроете страницу, и партии пропадут.';
// Сезон лиги: перед партией, посреди неё или после пятой
function seasonView() {
  const s = PROF.league; if (!s) return null;
  const k = League.cur(s), g = held('league'), on = g && !g.done && g.kind === 'league', end = k === League.GAMES, t = on ? g.S.t : 0, pl = on && ranks(g.hist[t]).p[ME], [h, p] = end ? seasonEnd(s) : [];
  return { s, on, end, title: end ? h : `Сезон ${s.no}, партия ${k + 1} из ${League.GAMES}`, text: end ? p : on ? `Период ${t + 1} из ${g.T}${t ? `, вы ${nth(pl, 'й')}, это ${pts(League.PTS[pl - 1])}` : ''}.` : `${TABLES[s.table].n}, рынок «${market(s.mk[k])}». ${stand(s)}`,
    clock: on && g.timer ? g : null, wait: on ? t >= 2 && pl >= 7 ? 'Отсюда в тройку выходят редко. Можно доиграть без себя и сразу увидеть разбор.' : 'Подождёт сколько нужно.' : '', go: end ? `Начать сезон ${s.no + 1}` : on ? 'Продолжить' : `Играть партию ${k + 1}`, auto: !!(on && t) };
}
