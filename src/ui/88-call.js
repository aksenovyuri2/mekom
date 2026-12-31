// --- Вызов другу: та же партия и итог одной ссылкой ------------------------------------------
// В ссылке только числа, их разбирает Call.read. Текст из чужой ссылки на страницу не попадает.
// Пойманный код лежит в браузере, пока вызов не приняли или не закрыли. Партия вызова: id с буквы c, поэтому сезон и чужие слоты целы
const LOST = { bad: 'Ссылка неполная. Попросите друга скопировать её ещё раз.', old: 'Вызов сделан в другой версии игры, такую партию уже не собрать. Попросите новую ссылку.',
  next: 'Вызов сделан в более новой версии. Обновите страницу и откройте ссылку ещё раз.' };
let oops = ''; // сообщение вместо карточки: ссылка не читается или своя же
const game3 = g => `${TABLES[g.table].n}, «${market(g.scen)}», ${pers1(g.T)}`, bare = (n, e = 'е') => `${n}-${e}`; // в текст для друга идёт обычный дефис
const dare = (g, pl, rif) => { const code = Call.pack({ ...g, id: g.kind !== 'call' ? g.id : g.call.seat ? 'l' + g.seed : g.seed, result: { pl, rif } }, NAMES); return code && SITE + '#' + code; };
const callId = x => 'c' + x.game.seed, waits = () => { const c = mem.get('call'), x = c && Call.read(c.code, NAMES); return x && !x.err ? x : null; }, forget = () => { mem.put('call', null); oops = ''; };
const mine = x => PROF.games.find(y => y.seed === x.game.seed && y.scen === x.game.scen && y.table === x.game.table && y.T === x.game.T);
// Ссылка из адреса. Код сразу убираем: перезагрузка не должна приносить закрытый вызов снова
function catchCall() {
  const h = location.hash; if (!/^#v/.test(h)) return false;
  try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; }
  const x = Call.read(h, NAMES), g = held('game'); forget();
  if (x.err) oops = LOST[x.err]; else if (!(g && !g.done && g.id === callId(x))) mem.put('call', { code: h.slice(1) }); // уже играем её: карточка не нужна
  return true;
}
const accept = x => fresh('game', () => { const f = form(); forget(); begin({ ...x.game, id: callId(x), kind: 'call', call: { ...x.was, seat: !!x.game.names }, name: f.name, timer: f.timer, hints: f.hints }); });
const rematch = (x, y) => fresh('game', () => { const f = form(); forget(); begin({ ...x.game, id: callId(x), kind: 'repeat', was: { pl: y.pl, rif: y.rif }, name: f.name, timer: 0, hints: f.hints }); });
// Что показать на начальном экране: { h, p, go: [подпись, действие], no: подпись } или null
function callView() {
  const x = waits(), y = x && mine(x), shut = { no: 'Закрыть' }; if (!x) return oops ? { h: 'Вызов не открылся', p: oops, ...shut } : null;
  if (!y) return { h: 'Вызов от друга', p: `${game3(x.game)}. Рынок, новости и соперники те же. У друга ${nth(x.was.pl)} место, РИФ ${num(x.was.rif)}.`, go: ['Принять вызов', () => accept(x)], no: 'Не сейчас' };
  if (y.pl === x.was.pl && y.rif === x.was.rif) return { h: 'Это ваш вызов', p: 'Отправьте ссылку другу: он сыграет ту же партию и пришлёт ответ.', ...shut };
  return { h: String(y.id)[0] === 'c' ? 'Этот вызов вы уже сыграли' : 'Ответ на ваш вызов', p: `У друга ${nth(x.was.pl)} место, РИФ ${num(x.was.rif)}. У вас было ${nth(y.pl)}, РИФ ${num(y.rif)}.`, go: ['Сыграть ещё раз', () => rematch(x, y)], ...shut };
}
function callCard() { // true: чёрная кнопка экрана здесь
  const v = callView(), box = E('call'); box.hidden = !v; if (!v) return false;
  E('callh').textContent = v.h; E('callp').textContent = v.p; E('callgo').hidden = !v.go; if (v.go) { E('callgo').textContent = v.go[0]; E('callgo').onclick = v.go[1]; }
  E('callno').textContent = v.no; E('callno').onclick = () => { forget(); home(); }; return !!v.go;
}
// Финал партии вызова
function duel(pl, rif, hints, c) {
  const d = rif - c.rif; return { h: pl === c.pl ? `${nth(pl)} место, как у друга` : `${nth(pl)} место, друг был ${nth(c.pl, 'м')}`,
    p: (pl !== c.pl ? `У вас РИФ ${num(rif)}, у друга ${num(c.rif)}.` : d ? `РИФ у вас ${d > 0 ? 'больше' : 'меньше'} на ${num(Math.abs(d))}.` : 'И РИФ одинаковый.') + (hints === c.hints ? '' : ` Друг играл ${c.hints ? 'с прогнозом' : 'без прогноза'}.`) };
}
const invite = (g, pl, rif) => `Сыграй мою партию в МЭКОМ против ботов: ${game3(g)}.\nУ меня ${bare(pl)} место, РИФ ${rif}. Рынок, новости и соперники те же.\n${dare(g, pl, rif)}`;
const reply = (g, pl, rif) => `Вызов принят: у меня ${bare(pl)} место, РИФ ${rif}. У тебя было ${bare(g.call.pl)}, РИФ ${g.call.rif}.\nПопробуй обогнать:\n${dare(g, pl, rif)}`;
addEventListener('hashchange', () => { if (!catchCall()) return; if (G && !G.done) save(); hush(); calm(); G = null; wait = false; show('home'); });
