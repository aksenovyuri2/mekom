// ---------------------------------------------------------------------------
// Сценарии: как меняются спрос, вкусы покупателей и цена денег от периода к периоду.
// plan[t] - ожидаемые параметры (их знают и игрок, и боты), real[t] - то, что случится на деле.
// ---------------------------------------------------------------------------
const Scenario = (() => {
  const M = typeof Model !== 'undefined' ? Model : require('./model.js').Model;
  const B = typeof Brain !== 'undefined' ? Brain : require('./brain.js').Brain;
  const mix = (a, b, x) => a + (b - a) * Math.min(1, Math.max(0, x));
  const LIST = [
    { id: 'classic', name: 'Классика', w: [70, 15, 15], noise: 0,
      about: 'Условия не меняются до конца партии. Покупатель прежде всего смотрит на цену.',
      f: () => ({ d: 1 }) },
    { id: 'brands', name: 'Сила бренда', w: [40, 30, 30], noise: .04,
      about: 'Реклама и НИОКР продают почти так же сильно, как низкая цена. Вложения большие, цены высокие.',
      f: () => ({ d: 1 }) },
    { id: 'boom', name: 'Перегрев', w: [55, 22.5, 22.5], noise: .05,
      about: 'Спрос растёт до второй половины партии, потом падает. Кредит дорожает.',
      f: x => ({ d: x < .6 ? mix(.9, 1.35, x / .6) : mix(1.35, .7, (x - .6) / .4), rate: mix(.08, .2, x) }) },
    { id: 'tight', name: 'Дорогие деньги', w: [70, 15, 15], noise: .05,
      about: 'Ставка 31%, предел кредита $20 000, налог 30%. Такие условия стоят в сохранившемся отчёте МЭКОМ 1998 года. Спрос медленно оживает.',
      f: x => ({ d: mix(.85, 1.2, x), rate: .31, limit: 20000, tax: .3 }) },
    { id: 'tech', name: 'Гонка технологий', w: [45, 12, 43], noise: .05,
      about: 'Покупатель платит за качество: накопленный НИОКР решает почти столько же, сколько цена.',
      f: () => ({ d: 1 }) },
    { id: 'fog', name: 'Туман', noise: .07, hidden: true,
      about: 'Вкусы покупателей, ставка и предел кредита у каждой партии свои. Спрос блуждает, известен прогноз только на ближайший период.' }
  ];
  const r5 = x => Math.round(x * 200) / 200;
  function build(id, T, seed) {
    const s = LIST.find(x => x.id === id) || LIST[0], R = B.rng(seed ^ 0x2545F491), plan = [M.BASE], real = [M.BASE];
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
      const P = { ...M.BASE, wP: w[0] / 100, wM: w[1] / 100, wR: w[2] / 100, ...(v.rate ? { rate: r5(v.rate) } : {}), ...(v.limit ? { limit: v.limit } : {}), ...(v.tax ? { tax: v.tax } : {}) };
      const e = (R() * 2 - 1) * s.noise;
      plan.push({ ...P, idx: v.d, demand: M.BASE.demand * v.d });
      real.push({ ...P, idx: v.d * (1 + e), demand: M.BASE.demand * v.d * (1 + e) });
    }
    // что видно из периода t: в «Тумане» дальше ближайшего периода не видно ничего
    const seen = t => s.hidden ? plan.map((p, k) => k > t ? { ...plan[t], } : p) : plan;
    return { s, plan, real, seen, w };
  }
  return { LIST, build };
})();
if (typeof module !== 'undefined') module.exports = { Scenario };
