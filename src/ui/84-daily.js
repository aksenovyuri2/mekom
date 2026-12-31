// --- Партия дня: одна на всех, сутки по Москве, одна попытка ---------------------------------
const SITE = 'https://aksenovyuri2.github.io/mekom/'; // в тексте для друзей всегда этот адрес, даже из артефакта
const today = () => Scenario.daily(Date.now()), dayOf = g => +String(g.id).slice(1);
const brag = x => `МЭКОМ против ботов, партия дня №${x.no}\n${x.pl}-е место из ${N}, РИФ ${x.rif}\nПо периодам: ${x.pos.join(' ')}\n${SITE}`;
// Писать в буфер браузер даёт только из нажатия. Не дал: показываем текст, чтобы скопировать руками
async function copy(b, text, stay) { // stay: подпись, с которой кнопка остаётся
  const was = b.dataset.was = b.dataset.was || b.textContent, box = b.closest('.line, .acts');
  try { await navigator.clipboard.writeText(text); b.textContent = stay || 'Скопировано'; if (!stay) setTimeout(() => { b.textContent = was; }, 3000); } catch {
    if (!Q('.byhand', box)) box.insertAdjacentHTML('beforeend', '<div class="byhand"><p>Скопировать не получилось. Выделите текст и скопируйте сами.</p><textarea readonly rows="4" aria-label="Текст для друга"></textarea></div>');
    const t = Q('textarea', box); t.value = text; t.focus(); t.select();
  }
}
const until = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60); return [h ? h + ' ч' : '', m % 60 ? m % 60 + ' мин' : ''].filter(Boolean).join(' '); };
function playDay() { const d = today(); fresh('daily', () => begin({ e: d.e, seed: d.seed, id: 'd' + d.no, kind: 'daily', table: d.table, scen: d.scen, T: d.T, timer: 0, hints: true, name: form().name })); }
// Строка на начальном экране: не начата, идёт, сыграна. Вчерашнюю незаконченную можно доиграть, результат уйдёт в её номер
function dayLine() {
  const d = today(), box = E('day'), g = held('daily'), t = g ? g.moves.length : 0, live = g && !g.done, on = live && g.kind === 'daily' && (t || dayOf(g) === d.no), old = on && dayOf(g) !== d.no, x = PROF.daily.find(y => y.no === d.no), mine = g && dayOf(g) === d.no;
  dayLine.no = d.no; box.hidden = d.no < 1; if (box.hidden) return;
  const link = (id, s) => ` <button class="link in" type="button" id="${id}">${s}</button>`, plan = `${TABLES[d.table].n}, «${market(d.scen)}», ${pers1(d.T)}.`;
  const [h, p, b] = on && t ? [`Партия дня №${dayOf(g)}, период ${t + 1} из ${g.T}`, old ? `Результат уйдёт в её номер. Сегодня уже №${d.no}.${link('dayNew', 'Начать сегодняшнюю')}` : `${TABLES[g.table].n}, «${g.sc.s.name}», вы на ${nth(ranks(g.hist[t]).p[ME], 'м')} месте.`, 'Доиграть']
    : x ? [`Партия дня №${x.no}: ${nth(x.pl)} место, РИФ ${num(x.rif)}`, `Следующая в полночь по Москве, через <span id="dayleft">${until(d.left)}</span>.${mine && g.done ? link('dayOpen', 'Открыть разбор') : mine && live ? link('dayOpen', `Продолжить повтор, период ${t + 1} из ${g.T}`) : ''}`, 'Скопировать результат']
    : [`Партия дня №${d.no}`, `${plan} Рынок и соперники сегодня у всех одни.`, 'Сыграть'];
  box.innerHTML = `<div><b>${h}</b><p>${p}</p></div><button class="alt" type="button" id="dayGo">${b}</button>`;
  E('dayGo').onclick = e => on ? resume('daily') : x ? copy(e.target, brag(x)) : playDay();
  if (E('dayNew')) E('dayNew').onclick = playDay; if (E('dayOpen')) E('dayOpen').onclick = () => resume('daily');
}
// Раз в секунду на начальном экране: в полночь номер сменится сам
function dayTick() { const d = today(); if (d.no !== dayLine.no) home(); else if (E('dayleft')) E('dayleft').textContent = until(d.left); }

