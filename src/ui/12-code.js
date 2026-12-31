// --- Перенос партий: профиль одним текстом из браузера в браузер ---------------------------
// Код это MEKOM2. и base64 от сжатого [сумма, профиль]. Без сжатия метка MEKOM2T. Сумма ловит порчу любого знака
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const pipe = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new S('deflate-raw'))).arrayBuffer());
async function encode() {
  const { tutor, ...p } = PROF, zip = typeof CompressionStream === 'function'; let b = new TextEncoder().encode(JSON.stringify([hash(JSON.stringify(p)), p])), s = '';
  if (zip) b = await pipe(b, CompressionStream); for (const x of b) s += String.fromCharCode(x);
  return `MEKOM2${zip ? '' : 'T'}.` + btoa(s);
}
const CODE = {
  bad: 'Это не код партий. Скопируйте его целиком, от «MEKOM» до конца.', next: 'Код сделан в более новой версии. Обновите страницу и вставьте ещё раз.',
  old: 'Этот браузер старый и не прочитает код. Обновите его или откройте игру в другом.'
};
async function decode(text) { // профиль или ключ ошибки из CODE
  const m = text.replace(/\s+/g, '').slice(0, 3e4).match(/MEKOM(\d+)(T?)\.([A-Za-z0-9+/]+=*)/); if (!m || +m[1] < 2) return 'bad';
  if (+m[1] > 2) return 'next'; if (!m[2] && typeof DecompressionStream !== 'function') return 'old';
  try {
    const raw = Uint8Array.from(atob(m[3]), c => c.charCodeAt(0)), [h, p] = JSON.parse(new TextDecoder().decode(m[2] ? raw : await pipe(raw, DecompressionStream)));
    return hash(JSON.stringify(p)) === h ? p : 'bad';
  } catch { return 'bad'; }
}
let code = ''; // готовим заранее: Safari пускает в буфер только сразу из нажатия, а сжатие идёт не сразу
const ready = async () => { code = ''; if (E('carry').open) code = await encode(); };
E('carry').ontoggle = ready;
E('cCopy').onclick = async () => {
  const say = E('cSaid'), box = E('cText'); box.hidden = true;
  try { if (!code) throw 0; await navigator.clipboard.writeText(code); say.textContent = 'Скопировано. Откройте игру в другом браузере и вставьте код в этом же месте.'; } catch {
    if (!code) code = await encode();
    say.textContent = 'Скопировать не получилось. Выделите код и скопируйте сами.'; box.hidden = false; box.value = code; box.focus(); box.select();
  }
};
// Партии и рейтинг складываем сразу. Сезон в профиле один, и если в коде он ушёл дальше начатого здесь, решает игрок
E('cAdd').onclick = async () => {
  const p = await decode(E('cIn').value), say = E('cGot'); if (typeof p === 'string') { say.textContent = CODE[p]; return; }
  const q = clean(p); if (!q) { say.textContent = CODE.bad; return; }
  const had = new Set(PROF.games.map(x => x.id)), a = PROF.league, b = q.league, g = held('league'), on = g && !g.done && g.kind === 'league' && g.moves.length > 0, k = a ? League.cur(a) : 0, mine = q.cut > PROF.cut;
  const [x, y] = mine ? [PROF, q] : [q, PROF], ids = new Set(y.games.map(z => z.id)), lost = x.games.filter(z => z.d <= y.cut && !ids.has(z.id)).length; // старше чужого списка из 40 партий: join их не берёт
  const theirs = a && b && a.seed !== b.seed && League.join(a, b).seed === b.seed, choose = theirs && k < League.GAMES && (k > 0 || on);
  blend(choose ? { ...p, league: null } : p); mem.set('profile', PROF); PROF = mem.get('profile'); const n = PROF.games.filter(x => !had.has(x.id)).length;
  const sum = (n ? `${plu(n, 'Добавлена', 'Добавлено', 'Добавлено')} ${n} ${plu(n, 'партия', 'партии', 'партий')}. Рейтинг теперь ${num(PROF.rating)}.` : theirs || lost ? 'Новых партий в коде нет.' : 'Новых партий в коде нет, всё уже здесь.') + (lost ? ` Не вошли ${mine ? 'здешние партии старше списка из кода' : 'партии из кода старше здешнего списка'}: ${lost}.` : ''), taken = ' Сезон взят из кода.', kept = ' Сезон остался здешний';
  say.textContent = sum + (choose ? kept + '.' : theirs ? taken : a && b && a.seed !== b.seed ? kept + ', он сыгран дальше.' : ''); E('cIn').value = ''; home();
  const about = (s, on) => { const n = League.cur(s); return `сезон ${s.no}, ${n ? `${plu(n, 'сыграна', 'сыграно', 'сыграно')} ${n} ${plu(n, 'партия', 'партии', 'партий')}${on ? ', ещё одна начата' : ''}` : on ? 'первая партия начата' : 'партий пока нет'}`; };
  if (choose) ask('Какой сезон оставить?', `В коде ${about(b)}. Здесь ${about(a, on)}. Рейтинг и список партий уже сложились.`, 'Взять из кода', () => { setSeason(b); say.textContent = sum + taken; home(); }, 'Оставить здешний', () => {});
};
