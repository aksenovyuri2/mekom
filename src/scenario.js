// ---------------------------------------------------------------------------
// Сценарии: как меняются спрос, вкусы покупателей и цена денег от периода к периоду.
// Ожидания знают и игрок, и боты, real[t] - то, что случится на деле. С e = 2 посреди партии выходят новости.
// ---------------------------------------------------------------------------
const Scenario = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js').Model;
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const mix = (a, b, x) => a + (b - a) * Math.min(1, Math.max(0, x));
  const LIST = [
    { id: 'classic', name: 'Классика', w: [70, 15, 15], noise: 0,
      about: 'Условия не меняются, новостей нет. Чистый расчёт: хороший план здесь работает раз за разом.',
      f: () => ({ d: 1 }) },
    { id: 'brands', name: 'Сила бренда', w: [40, 30, 30], noise: .04,
      about: 'Маркетинг и НИОКР продают почти так же сильно, как низкая цена. Вложения большие, цены высокие.',
      f: () => ({ d: 1 }) },
    { id: 'boom', name: 'Перегрев', w: [55, 22.5, 22.5], noise: .05,
      about: 'Спрос растёт до второй половины партии, потом падает. Кредит дорожает.',
      f: x => ({ d: x < .6 ? mix(.9, 1.35, x / .6) : mix(1.35, .7, (x - .6) / .4), rate: mix(.08, .2, x) }) },
    { id: 'tight', name: 'Дорогие деньги', w: [70, 15, 15], noise: .05,
      about: 'Ставка 31%, предел кредита $20 000, налог 30%. Такие условия стоят в сохранившемся отчёте МЭКОМ 1998 года. Спрос медленно оживает.',
      f: x => ({ d: mix(.85, 1.2, x), rate: .31, limit: 20000, tax: .3 }) },
    { id: 'tech', name: 'Гонка технологий', w: [45, 12, 43], noise: .05,
      about: 'Покупатель платит за качество: накопленный НИОКР решает почти столько же, сколько цена.',
      f: () => ({ d: 1 }) },
    { id: 'fog', name: 'Туман', noise: .07, hidden: true,
      about: 'Вкусы покупателей, ставка и предел кредита у каждой партии свои. Спрос блуждает, известен прогноз только на ближайший период.' }
  ];
  // Новости. Действуют с периода выхода плюс lag, len периодов подряд, без len до конца партии.
  // d - множитель спроса, limit - прибавка к пределу кредита, w - сдвиг весов цены, маркетинга и НИОКР, в процентах
  const EVENTS = [
    { id: 'chain', title: 'Крупный покупатель ушёл', tag: 'спрос −20%', d: .8,
      text: 'Сеть магазинов больше не закупает мэкометры. Спрос на 20% ниже до конца партии.' },
    { id: 'kit', title: 'Мэкометр нужен каждому электрику', tag: 'спрос +15%', d: 1.15,
      text: 'Прибор внесли в обязательный набор. Спрос на 15% выше до конца партии.' },
    { id: 'state', title: 'Госзаказ', tag: 'спрос +25% на два периода', d: 1.25, len: 2,
      text: 'Ведомства закупают приборы. Спрос на 25% выше в этом и следующем периоде.' },
    { id: 'fair', title: 'Через период выставка', tag: 'в следующем периоде спрос +50%', d: 1.5, lag: 1, len: 1,
      text: 'В следующем периоде спрос будет на 50% выше. Потом вернётся.' },
    { id: 'holiday', title: 'Длинные праздники', tag: 'спрос −25% на один период', d: .75, len: 1,
      text: 'Магазины закрыты. Спрос на 25% ниже только в этом периоде.' },
    { id: 'bank', title: 'Банк даёт в долг больше', tag: 'предел кредита +$15\u00a0000', limit: 15000,
      text: 'Предел кредита выше на $15\u00a0000 до конца партии.' },
    { id: 'thrift', title: 'Покупатели экономят', tag: 'цена важнее', w: [14, -7, -7],
      text: 'Цена решает больше.' },
    { id: 'review', title: 'Журнал сравнил мэкометры', tag: 'НИОКР важнее', w: [-15, 0, 15],
      text: 'Покупатели смотрят на качество.' },
    { id: 'market', title: 'Открылась торговая площадка', tag: 'маркетинг важнее', w: [-15, 15, 0],
      text: 'Там замечают тех, кто тратится на маркетинг.' }
  ];
  // В какие периоды выходят новости при каждой длине партии
  const WHEN = { 6: [[3, 4]], 8: [[3, 4], [5, 7]], 10: [[3, 5], [6, 9]], 12: [[3, 5], [6, 8], [9, 11]] };
  const pc = x => String(x).replace('.', ',') + '%';
  // Бросаем новости. Свой генератор: ожидания и шум спроса от новостей не меняются
  function toss(w, T, seed) {
    const R = B.rng(seed ^ 0x6E657773), win = WHEN[T] || [], turn = Math.floor(R() * win.length), any = i => Math.floor(R() * i);
    const taste = EVENTS.filter(n => n.w && w[0] + n.w[0] >= 25 && w[0] + n.w[0] <= 85 && w[2] + n.w[2] <= 50), rest = EVENTS.filter(n => !n.w);
    return win.map(([a, b], i) => {
      const from = win.length === 1 ? [...rest, ...taste] : i === turn ? taste : rest, n = from[any(from.length)], t = a + any(b - a + 1), on = t + (n.lag || 0);
      if (!n.w) rest.splice(rest.indexOf(n), 1);
      const v = n.w && w.map((x, k) => x + n.w[k]);
      return { ...n, t, on, off: n.len ? on + n.len : Infinity, v, text: n.text + (v ? ` Выбор теперь такой: цена ${pc(v[0])}, маркетинг ${pc(v[1])}, НИОКР ${pc(v[2])}.` : '') };
    });
  }
  const r5 = x => Math.round(x * 200) / 200;
  // e - номер движка из сохранения. Нет его или 1: рынок в точности как в первой версии, без новостей
  function build(id, T, seed, e) {
    const s = LIST.find(x => x.id === id) || LIST[0], R = B.rng(seed ^ 0x2545F491), base = [M.BASE], fact = [M.BASE];
    let w = s.w, fixed = {}, walk = 1;
    if (s.hidden) {
      const wm = 10 + Math.round(R() * 4) * 5, wr = 10 + Math.round(R() * 5) * 5; w = [100 - wm - wr, wm, wr];
      fixed = { rate: Math.round(6 + R() * 22) / 100, limit: 20000 + Math.round(R() * 4) * 5000, tax: Math.round(20 + R() * 12) / 100 };
      walk = .85 + R() * .3;
    }
    for (let t = 1; t <= T; t++) {
      let v;
      if (s.hidden) { if (t > 1) walk = Math.min(1.5, Math.max(.6, walk * (1 + (R() - .5) * .3))); v = { d: walk, ...fixed }; }
      else v = s.f((t - 1) / (T - 1));
      const P = { ...M.BASE, wP: w[0] / 100, wM: w[1] / 100, wR: w[2] / 100, ...(v.rate ? { rate: r5(v.rate) } : {}), ...(v.limit ? { limit: v.limit } : {}), ...(v.tax ? { tax: v.tax } : {}), ...(e === 2 ? { e } : {}) };
      const x = (R() * 2 - 1) * s.noise;
      base.push({ ...P, idx: v.d, demand: M.BASE.demand * v.d });
      fact.push({ ...P, idx: v.d * (1 + x), demand: M.BASE.demand * v.d * (1 + x) });
    }
    const list = e === 2 && Scenario.NEWS && s.id !== 'classic' ? toss(w, T, seed) : [];
    // условия P периода k, если известны новости по период t включительно
    const add = (P, k, t) => list.reduce((x, n) => n.t > t || k < n.on || k >= n.off ? x
      : n.v ? { ...x, wP: n.v[0] / 100, wM: n.v[1] / 100, wR: n.v[2] / 100 } : n.limit ? { ...x, limit: x.limit + n.limit } : { ...x, idx: x.idx * n.d, demand: x.demand * n.d }, P);
    // plan[t] - условия периода t, как их знают все в его начале. Целиком не показывать: дальше текущего периода там будущие новости
    const plan = base.map((P, k) => add(P, k, k)), real = fact.map((P, k) => add(P, k, T));
    // что видно из периода t: только вышедшие новости, а в «Тумане» дальше ближайшего периода не видно ничего
    const seen = t => list.length ? base.map((P, k) => add(s.hidden && k > t ? { ...base[t] } : P, k, t)) : s.hidden ? plan.map((p, k) => k > t ? { ...plan[t], } : p) : plan;
    return { s, plan, real, seen, w, at: t => plan[t], news: list.map(({ t, id, title, text, tag }) => ({ t, id, title, text, tag })) };
  }

  // Партия дня: одна на всех, сутки по Москве (UTC+3), первая 31 декабря 2026 года. В будни «Городской турнир»,
  // в выходные «Финал чемпионата». Рынки по кругу, «Классика» каждое второе воскресенье: за столом послабее её берёт один и тот же план
  const DAY = 864e5, MSK = 108e5, FIRST = Date.UTC(2026, 11, 31) / DAY, mod = (a, n) => (a % n + n) % n;
  function daily(ms) {
    const day = Math.floor((ms + MSK) / DAY), no = day - FIRST + 1, L = Scenario.DAILY, week = mod(day + 4, 7); // 0 - воскресенье, 6 - суббота
    const calm = L.includes('classic') && !week && !mod(Math.floor(no / 7), 2), ring = L.filter(x => x !== 'classic');
    return { no, seed: Math.floor(B.rng(no * 7919 + 2027)() * 0x7fffffff), table: week % 6 ? 1 : 2, scen: calm ? 'classic' : ring[mod(no - 1, ring.length)], T: 6, left: (day + 1) * DAY - MSK - ms };
  }
  // NEWS: false выключает новости. Менять здесь, в ядре: Worker собирает рынок сам и правок со страницы не увидит
  return { LIST, EVENTS, build, daily, NEWS: true, DAILY: ['brands', 'boom', 'tight', 'tech', 'fog', 'classic'] };
})();
if (typeof module !== 'undefined') module.exports = { Scenario };
