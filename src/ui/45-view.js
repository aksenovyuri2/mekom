// --- Что показать на экране партии: только слова и числа, рисуют другие модули -----------------
// Решение и его последствия при нынешних шкалах
function deskView() {
  const f = G.S.firms[ME], t = G.S.t + 1, P = G.sc.at(t), d = G.draft, sz = M.size(f.K), end = t === G.T, sealed = !!G.sealed;
  const dep = P.dep * f.K, K2 = f.K + d.c - dep, more = Math.floor(M.size(K2)) - Math.floor(sz), cu = d.q > 0 ? M.unitCost(d.q, f.K, P) : 0, { ok, need, hard, broke } = Game.can(f, d, P), cash = f.net + dep, make = cu * d.q, spend = make + d.m + d.c + d.r;
  const x = G.hints && sealed && guess(), short = need - hard, cut = ok && !broke && G.less && ['c', 'r', 'm', 'q'].every(k => d[k] === G.less[k]) && G.less.say, owe = need > 0;
  return { t, end, ok, broke, need, hard, limit: P.limit, sealed, more,
    // подписи у шкал. Пояснение к инвестициям в двух частях: на узком экране первое слово прячут
    note: { p: tuned && tuned === d.p ? 'по прогнозу, вы меняли план' : d.p > 40 ? 'выше порога $40' : '', q: pct(d.q / sz) + ' мощности', m: 'на один период',
      c: end ? ['', 'в РИФ зачтётся только мощность'] : more > 0 ? ['потом ', `+${pcs(more)}, штука дешевле на ${cents(P.cS * M.REF.K * (1 / f.K - 1 / K2))}`] : ['', more < 0 ? `фабрика уменьшится на ${pcs(-more)}` : 'фабрика не изменится'],
      r: `всего ${usd(f.Hr + d.r)}, в среднем у всех ${usd(M.sum(last().firms, y => y.Hr) / N)}` },
    facts: [['Себестоимость', d.q ? cents(cu) : '—'], ['Ещё штука', d.q ? cents(Math.max(0, M.marginalCost(d.q, f.K, P))) : '—'], ['К продаже', num(f.inv + d.q)], ['Мощность потом', num(M.size(K2))]],
    // расходы и до какой отметки хватает обычного кредита
    spend: { sum: spend, full: Math.max(cash + hard, spend, 1), usual: Math.max(0, cash + P.limit), parts: [['Выпуск', make], ['Маркетинг', d.m], ['Инвестиции', d.c], ['НИОКР', d.r]] },
    cash: { bad: broke || need > P.limit, long: broke, text: broke ? 'Долг выше предела. Потратить ничего нельзя, но период можно закрыть: распродайте склад.' : !owe ? `Своих денег хватает, останется ${usd(cash - spend)}` : need <= P.limit ? `Кредит ${usd(need)} из ${usd(P.limit)} под ${pct(P.rate + .01)} годовых` : need <= hard ? `Кредит ${usd(need)}, из них ${usd(need - P.limit)} под 99% годовых` : `Нужно ${usd(need)}, банк даёт до ${usd(hard)}` },
    // прогноз: null, пока соперники думают
    guess: x ? { orders: x.orders, goods: x.goods, few: x.orders < x.goods * .85, profit: x.profit, budget: end ? null : x.budget, rivals: G.as.p, stock: x.orders > x.goods ? `Не хватит ${pcs(x.orders - x.goods)}` : x.inv > 0 ? `Останется ${pcs(x.inv)}` : 'Всё распродастся', raw: x } : null,
    // главное одной строкой, для телефона. Второе число: сколько в долг
    brief: !ok ? [`Не хватает ${usd(short)}`, 'уменьшите расходы'] : broke ? ['Долг выше предела', 'распродайте склад'] : x ? [`Заказы ${num(x.orders)}`, `Прибыль ${usd(x.profit)}`, owe ? { loan: `Кредит ${usd(need)}` } : 'без кредита']
      : G.hints ? ['Соперники думают', owe ? { loan: `Кредит ${usd(need)}` } : 'без кредита'] : [owe ? { loan: `Кредит ${usd(need)}`, of: ` из ${usd(P.limit)}` } : `Останется ${usd(cash - spend)}`, sealed ? 'соперники готовы' : 'соперники думают'],
    say: !ok ? { kind: 'no', text: `Не хватает ${usd(short)}. Уменьшите расходы.` } : { kind: cut ? 'cut' : '', text: broke ? '' : cut || (!sealed ? 'Соперники ещё считают.' : t < 3 || !G.hints ? 'Соперники сдали решения. Ваше они не увидят.' : '') },
    close: { off: !ok || wait, text: wait ? 'Ждём соперников…' : end ? 'Закрыть последний период' : 'Закрыть период ' + t } };
}
// Условия периода: спрос, банк, вкусы и новость
function marketView() {
  const t = G.S.t + 1, P = G.sc.at(t), W = last().P, was = t > 1 ? G.sc.real[t - 1].idx : 1, n = G.sc.s.noise, a = P.idx * (1 - n) / was - 1, b = P.idx * (1 + n) / was - 1, r = x => (Math.round(x * 100) > 0 ? '+' : '') + String(Math.round(x * 100)).replace('-', '−') + '%', ch = (k, f) => t > 1 && W[k] !== P[k] ? ` (было ${f(W[k])})` : '';
  // на телефоне карточка новости ниже шкал, поэтому сверху метка. Она стоит, пока новость действует
  const live = G.sc.news.filter(x => { const e = Scenario.EVENTS.find(y => y.id === x.id) || {}; return x.t <= t && t < x.t + (e.lag || 0) + (e.len || 99); }).reverse().map(x => x.t < t ? x.tag.replace('скоро ', '') : x.tag);
  const turn = G.sc.s.turn && t > 1 && G.sc.at(t - 1).wP !== P.wP; // перелом «Перегрева» известен заранее, поэтому это не новость
  return { t, T: G.T, news: G.sc.news.find(x => x.t === t) || null, flash: [live.length ? `${live.length > 1 ? 'Новости' : 'Новость'}: ${live.join(', ')}` : '', turn ? 'Вкусы сменились' : ''].filter(Boolean).join('. '),
    turn: turn ? `Вкусы сменились, как и было известно с начала. Выбор теперь такой: цена ${share(P.wP)}, маркетинг ${share(P.wM)}, НИОКР ${share(P.wR)}.` : '',
    demand: n === 0 && Math.abs(a) < .005 ? 'Спрос прежний' : `Спрос на рынке: от ${r(a)} до ${r(b)} к ${t === 1 ? 'исходному' : 'прошлому периоду'}`, low: a, high: b,
    bank: `Ставка ${pct(P.rate)}${ch('rate', pct)}, предел кредита ${usd(P.limit)}${ch('limit', usd)}, налог ${pct(P.tax)}`, taste: `Выбор покупателя: цена ${share(P.wP)}, маркетинг ${share(P.wM)}, НИОКР ${share(P.wR)}`, weights: { p: P.wP, m: P.wM, r: P.wR } };
}
// Где играем: партия дня, лига, кубок или стол, рынок и режим
function placeView() {
  const what = G.lg ? `Лига, сезон ${G.lg[0]}, партия ${G.lg[1]}` : slot(G) === 'daily' ? 'Партия дня №' + dayOf(G) : G.cup != null ? CUP[G.cup].n + ' кубка' + (G.cup === 2 ? ', медали за три места' : `, нужно место не ниже ${nth(CUP[G.cup].pass, 'го')}`) : TABLES[G.table].n;
  const rest = '«' + G.sc.s.name + '»' + (G.hints ? '' : ', без прогноза'); // в узкой шапке хвост прячется, поэтому у повтора главное впереди
  return G.kind === 'repeat' ? `${G.from ? 'С периода ' + G.from : 'Повтор'}, без рейтинга, ${what}, ${rest}` : `${what}, ${rest}${G.kind === 'call' ? ', вызов' : ''}`;
}
// Восемь фирм после периода v, по местам
function firmsView(v = G.hist.length - 1) {
  const R = G.hist[v], pr = v ? G.hist[v - 1] : null;
  return ranks(R).o.map((i, k) => { const x = R.firms[i]; return { i, me: i === ME, place: v ? k + 1 : null, name: nameOf(i), p: x.p, sold: x.sold, share: x.share, profit: x.profit, ret: x.ret, rif: Math.round(x.rif), up: pr ? Math.round(x.rif) - Math.round(pr.firms[i].rif) : null }; });
}
// Доли всех восьми фирм при ходе d, если соперники поступят как в предположениях
function sharesView(d = G.draft) {
  const t = G.S.t + 1, path = G.sc.seen(t), all = M.step(clone(G.S), Game.field(G.S, last(), G.T, G.as, { ...d }, path[t]), path[t]).firms; return all.map((f, i) => ({ i, share: f.share, sold: f.sold }));
}
