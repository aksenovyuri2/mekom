{
const E = id => document.getElementById(id), Q = (s, r = document) => r.querySelector(s), M = Model, N = 8, ME = 0;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('ru-RU'), num = x => nf.format(Math.round(x) || 0).replace('-', '−');
const usd = x => (Math.round(x) < 0 ? '−' : '') + '$' + nf.format(Math.abs(Math.round(x)));
const cents = x => '$' + x.toFixed(2).replace('.', ','), pct = x => Math.round(x * 100) + '%', sgn = x => (Math.round(x) > 0 ? '+' : '') + num(x);
const plu = (n, a, b, c) => { const d = Math.abs(n) % 100, e = d % 10; return d > 10 && d < 20 ? c : e === 1 ? a : e > 1 && e < 5 ? b : c; };
const clone = S => ({ ...S, firms: S.firms.map(f => ({ ...f })) }), cl = (x, a, b) => Math.min(b, Math.max(a, x));

const TABLES = [
  { n: 'Новички', r: 800, d: 'Идут вслед за прошлым спросом, боятся кредита, не думают о конце партии.' },
  { n: 'Городской турнир', r: 1000, d: 'Трое новичков и четверо игроков, которые считают на период вперёд.' },
  { n: 'Финал чемпионата', r: 1220, d: 'Пятеро планируют партию до конца, но иногда ошибаются в расчётах.' },
  { n: 'Гроссмейстеры', r: 1400, d: 'Каждый ход проигрывают остаток партии тысячи раз и берут лучший план.' }];
const CUP = [
  { n: 'Отборочный тур', table: 1, scen: ['classic', 'brands'], pass: 4 },
  { n: 'Полуфинал', table: 2, scen: ['boom', 'tight', 'tech'], pass: 3 },
  { n: 'Финал кубка', table: 3, scen: ['brands', 'fog', 'classic'], pass: 1 }];
const NAMES = ['Нониус', 'Верньер', 'Тумблер', 'Клемма', 'Реостат', 'Щуп', 'Калибр', 'Диод', 'Кулон', 'Катод', 'Анод', 'Шунт', 'Рычаг', 'Дроссель'];
const PARTS = ['Накопленная прибыль', 'Маркетинг и НИОКР', 'Мощность', 'Загрузка около 80%', 'Доля рынка', 'Рост продаж'];

// --- Память: партия и рейтинг пишутся в браузер сразу и в аккаунт следом ------
const kept = {}; // запас на случай, если браузер не даёт хранить данные
const mem = {
  get(k) { try { return JSON.parse(localStorage.getItem('mekometr.' + k)) ?? kept[k] ?? null; } catch { return kept[k] ?? null; } },
  put(k, v) { kept[k] = v; try { localStorage.setItem('mekometr.' + k, JSON.stringify(v)); } catch { /* остаётся kept */ } },
  set(k, v) { v = { ...v, at: Date.now() }; this.put(k, v); if (k !== 'form') cloud.push(k); }
};
const cloud = {
  ref: null, busy: {}, dirty: {}, timer: {},
  push(k) { this.dirty[k] = true; clearTimeout(this.timer[k]); this.timer[k] = setTimeout(() => this.flush(k), k === 'game' ? 1200 : 0); },
  async flush(k) {
    if (!this.ref || this.busy[k] || !this.dirty[k]) return; this.busy[k] = true; this.dirty[k] = false;
    try { const v = mem.get(k); if (v) await this.ref(k).set({ at: v.at || 0, json: JSON.stringify(v) }); } catch { /* запись в браузере уже есть */ }
    this.busy[k] = false; if (this.dirty[k]) this.push(k);
  },
  async open() {
    try {
      const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const ref = k => db.doc(`data/users/${id}/${k}`), got = await Promise.all(['profile', 'game'].map(k => ref(k).get()));
      const [p, g] = got.map(s => { try { return s.exists ? JSON.parse(s.data().json) : null; } catch { return null; } });
      if (p && Array.isArray(p.games)) { // партии с двух устройств складываем, рейтинг берём из более свежей записи
        const old = PROF, all = [...p.games, ...old.games].filter((x, i, a) => a.findIndex(y => y.d === x.d) === i).sort((a, b) => b.d - a.d).slice(0, 40), n = (p.at || 0) >= (old.at || 0) ? p : old;
        PROF = { ...blank, ...n, games: all }; mem.put('profile', PROF); if (all.length > p.games.length) this.dirty.profile = true;
      } else if (PROF.games.length) this.dirty.profile = true;
      const mine = mem.get('game'); if (g && !G && (g.at || 0) > (mine?.at || 0)) mem.put('game', g); else if (mine && (mine.at || 0) > (g?.at || 0)) this.dirty.game = true;
      this.ref = ref; for (const k in this.dirty) this.flush(k); if (!E('home').hidden) home();
    } catch { /* без аккаунта играем с памятью браузера */ }
  }
};
const blank = { rating: 1000, games: [], cup: 0, medals: [] };
let PROF = { ...blank, ...(mem.get('profile') || {}) };
let G = null, tab = 'sum', view = null, wait = false;

const pack = () => G && { v: 1, seed: G.seed, name: G.name, names: G.names, table: G.table, scen: G.scen, T: G.T, timer: G.timer, left: G.left, hints: G.hints, cup: G.cup, bots: G.bots, moves: G.moves, sealed: G.sealed, pub: G.pub, own: G.own, survey: G.survey, draft: G.draft, as: G.as, done: G.done, result: G.result };
const save = () => { mem.set('game', pack()); };
function unpack(o) {
  if (!o || o.v !== 1 || !Array.isArray(o.moves)) return null;
  const g = { ...o, sc: Scenario.build(o.scen, o.T, o.seed) }, z = M.start(N);
  g.S = z.S; g.hist = [z.R]; g.snaps = [];
  o.moves.forEach((D, i) => { g.snaps.push(clone(g.S)); g.hist.push(M.step(g.S, D, g.sc.real[i + 1])); });
  return g;
}

// --- Соперники думают в отдельном потоке и сдают решения раньше игрока --------
let worker = null, job = 0;
try {
  worker = new Worker(URL.createObjectURL(new Blob([E('core').textContent + ';onmessage=e=>{const c=e.data.ctx;const r=Brain.decide(c);postMessage({id:e.data.id,D:r.D,pub:c.pub,own:c.own})}'], { type: 'text/javascript' })));
  worker.onmessage = e => sealed(e.data); worker.onerror = () => { worker = null; think(); };
} catch { worker = null; }
function think() {
  if (!G || G.done || G.sealed) return;
  const t = G.S.t + 1, fa = a => a && a.map(x => x && Float64Array.from(x));
  const ctx = { S: clone(G.S), prev: G.hist[G.hist.length - 1], path: G.sc.seen(t), T: G.T, bots: G.bots, seed: G.seed, pub: fa(G.pub), own: fa(G.own) }, id = ++job;
  if (worker) worker.postMessage({ id, ctx });
  else setTimeout(() => { if (id === job) { const r = Brain.decide(ctx); sealed({ id, D: r.D, pub: ctx.pub, own: ctx.own }); } }, 60);
}
function sealed(r) {
  if (r.id !== job || !G || G.done) return;
  G.sealed = r.D; G.pub = r.pub.map(x => [...x]); G.own = r.own.map(x => x && [...x]);
  if (G.hints) { // опрос рынка: настоящие решения соперников с погрешностью
    const R = Brain.rng(G.seed + G.S.t * 977 + 13), s = [.035, .045, .055, .065][G.table], a = total(G.sealed);
    G.survey = { p: Math.round(a.p * (1 + s * R.n())), g: Math.round(a.g * (1 + s * .8 * R.n()) / 50) * 50, m: Math.round(a.m * Math.exp(s * 3.5 * R.n()) / 500) * 500 };
    G.as = { ...G.survey };
  }
  save(); desk(); if (tab === 'guess') pane();
  if (wait) { wait = false; close(); }
}
// Сводка по семи соперникам: средняя цена, товар на продажу, реклама
function total(D) { let g = 0, pg = 0, m = 0, sp = 0; for (let j = 1; j < N; j++) { const x = D[j], q = x.q + G.S.firms[j].inv; g += q; pg += x.p * q; m += x.m; sp += x.p; } return { p: g ? pg / g : sp / 7, g, m }; }

// --- Новая партия ------------------------------------------------------------
function begin(o) {
  const seed = (Math.random() * 2 ** 31) | 0, R = Brain.rng(seed + 5), mixUp = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lv = mixUp(Brain.TABLES[o.table]), st = mixUp([0, 0, 1, 1, 2, 3, 3]), P0 = M.REF;
  G = unpack({ v: 1, seed, name: o.name || 'Моя фирма', names: mixUp(NAMES).slice(0, 7), table: o.table, scen: o.scen, T: o.T, timer: o.timer, left: o.timer * 60, hints: o.hints, cup: o.cup ?? null,
    bots: [null, ...lv.map((l, i) => ({ lv: l, style: st[i] }))], moves: [], sealed: null, pub: null, own: null, survey: null, as: null, draft: { p: P0.p, q: P0.q, m: P0.m, c: P0.c, r: P0.r }, done: false });
  tab = 'sum'; view = null; wait = false; save(); show('game'); think();
}
const nameOf = i => i === ME ? G.name : G.names[i - 1];
const ranks = R => { const o = R.firms.map((_, i) => i).sort((a, b) => R.firms[b].rif - R.firms[a].rif || a - b), p = []; o.forEach((i, k) => { p[i] = k + 1; }); return { o, p }; };

function show(id) { for (const k of ['home', 'game', 'final']) E(k).hidden = k !== id; scrollTo(0, 0); if (id === 'home') home(); else if (id === 'game') { news(); steps(); dial(); desk(true); tabs(); pane(); } else final(); }

// --- Стрелочный прибор ---------------------------------------------------------
function face(max, W, cy, r, a0, extra = '') {
  const pt = (a, q) => [W / 2 + q * Math.sin(a), cy - q * Math.cos(a)], st = max <= 300 ? 50 : max <= 600 ? 100 : max <= 1200 ? 200 : 500; let s = '';
  for (let v = 0; v <= max + .1; v += st / 5) { const a = -a0 + 2 * a0 * v / max, big = Math.abs(v / st - Math.round(v / st)) < 1e-6, [x, y] = pt(a, r), [u, w] = pt(a, r - (big ? 16 : 9)); s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${w.toFixed(1)}" stroke="#1a1a1a" stroke-width="${big ? 2.4 : 1.3}"/>`; if (big) { const [c, d] = pt(a, r - 29); s += `<text x="${c.toFixed(1)}" y="${(d + 5).toFixed(1)}" text-anchor="middle" font-size="15" fill="#1a1a1a">${Math.round(v)}</text>`; } }
  const [x0, y0] = pt(-a0, r), [x1, y1] = pt(a0, r);
  return `<path d="M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}" fill="none" stroke="#1a1a1a" stroke-width="2"/>` + s + extra;
}
let dialMax = 0;
function dial() {
  const R = G.hist[G.hist.length - 1], v = R.firms.map(f => f.rif), top = Math.max(...v, 150), max = [200, 300, 400, 600, 800, 1200, 1600, 2500, 5000].find(x => x >= top * 1.04) || 9000, a0 = 50 * Math.PI / 180;
  const ang = x => cl(-50 + 100 * x / max, -53, 53), { o, p } = ranks(R), svg = E('dial');
  let s = ''; [...o].reverse().forEach(i => { if (i === ME) return; const f = R.firms[i], a = ang(f.rif) * Math.PI / 180, x = 200 + 177 * Math.sin(a), y = 204 - 177 * Math.cos(a), l = o[0] === i; s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${l ? 6 : 4.5}" fill="${l ? '#1a1a1a' : '#8d8b84'}" stroke="#fff" stroke-width="1.5"><title>${esc(nameOf(i))}: ${Math.round(f.rif)}</title></circle>`; });
  const old = Q('.needle', svg), from = old && dialMax === max ? old.style.transform : 'rotate(-50deg)';
  const eq = G.hist.length === 1, ld = o[0] === ME ? 'впереди всех' : esc(nameOf(o[0])) + ' ' + Math.round(v[o[0]]), tx = (x, y, z, w, f, an, t) => `<text x="${x}" y="${y}" text-anchor="${an}" font-size="${z}" font-weight="${w}" fill="${f}" ${z > 30 ? 'style="font-family:var(--num)"' : ''}>${t}</text>`;
  svg.innerHTML = face(max, 400, 204, 166, a0, s) + tx(18, 128, 15, 500, '#5d5c58', 'start', 'РИФ') + tx(18, 170, 46, 800, '#1a1a1a', 'start', Math.round(v[ME])) + tx(382, 128, 15, 500, '#5d5c58', 'end', eq ? 'старт' : 'место') + tx(382, 170, eq ? 24 : 46, 800, '#1a1a1a', 'end', eq ? 'все равны' : p[ME]) + (eq ? '' : tx(382, 26, 15, 500, '#5d5c58', 'end', (o[0] === ME ? '' : 'лидер ') + ld)) + `<g class="needle" style="transform:${from}"><path d="M200 204V44" stroke="#d9230f" stroke-width="3"/></g><circle cx="200" cy="204" r="34" fill="#1a1a1a"/>`;
  const g = Q('.needle', svg); dialMax = max;
  svg.setAttribute('aria-label', `РИФ ${Math.round(v[ME])}, ${eq ? 'все фирмы равны' : p[ME] + '-е место из 8'}. Точки на шкале: соперники.`);
  requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = `rotate(${ang(v[ME])}deg)`; }));
}

// --- Пять решений ---------------------------------------------------------------
const cap = 5e4, money = { to: v => 1000 * Math.pow(v / cap, 1 / 1.75), from: x => Math.round(cap * Math.pow(x / 1000, 1.75) / 100) * 100, ticks: [[0, '0'], [2e3, '2'], [5e3, '5'], [1e4, '10'], [2e4, '20'], [3e4, '30'], [5e4, '50 тыс.']], minor: [1e3, 3e3, 4e3, 7500, 15e3, 25e3, 4e4] };
const sizeNow = () => M.size(G.S.firms[ME].K);
const DEC = [
  { k: 'p', n: 'Цена', to: v => 1000 * Math.log(v / 5) / Math.log(40), from: x => Math.round(5 * Math.pow(40, x / 1000)), ticks: [[5, '5'], [10, '10'], [20, '20'], [30, '30'], [40, '40'], [60, '60'], [100, '100'], [200, '200']], minor: [6, 7, 8, 9, 12, 14, 16, 18, 25, 35, 50, 70, 80, 90, 120, 140, 160, 180], mark: [40], min: 1, max: 200 },
  { k: 'q', n: 'Производство', to: v => 1000 * v / sizeNow(), from: x => Math.floor(x / 1000 * sizeNow()), pc: true, ticks: [[0, '0'], [.2, '20'], [.4, '40'], [.6, '60'], [.8, '80'], [1, '100%']], minor: [.1, .3, .5, .7, .85, .9, .95], mark: [.8], min: 0, get max() { return G ? Math.floor(sizeNow()) : 1; } },
  { k: 'm', n: 'Маркетинг', ...money, min: 0, max: cap }, { k: 'c', n: 'Инвестиции', ...money, min: 0, max: cap }, { k: 'r', n: 'НИОКР', ...money, min: 0, max: cap }];
E('decs').innerHTML = DEC.map(d => {
  const pos = v => d.pc ? v * 100 : d.to(v) / 10, half = x => `calc(13px + (100% - 26px) * ${(x / 100).toFixed(4)})`;
  return `<div class="dec"><label for="n-${d.k}">${d.n}<small id="h-${d.k}"></small></label><input type="text" inputmode="numeric" id="n-${d.k}" autocomplete="off"><div class="scale"><div class="rule">${(d.mark || []).map(v => `<i class="k" style="left:${half(pos(v))}"></i>`).join('')}${d.minor.map(v => `<i style="left:${half(pos(v))}"></i>`).join('')}${d.ticks.map(([v]) => `<i class="l" style="left:${half(pos(v))}"></i>`).join('')}</div><input type="range" min="0" max="1000" id="s-${d.k}" aria-label="${d.n}, шкала">${d.ticks.map(([v, l]) => `<span ${d.k === 'p' && v === 30 ? 'class="x" ' : ''}style="left:${half(pos(v))}">${l}</span>`).join('')}</div></div>`;
}).join('');
DEC.forEach(d => {
  const n = E('n-' + d.k), s = E('s-' + d.k);
  s.addEventListener('input', () => { G.draft[d.k] = cl(d.from(+s.value), d.min, d.max); n.value = num(G.draft[d.k]); touched(); });
  n.addEventListener('input', () => { const v = parseInt(n.value.replace(/\D/g, ''), 10); G.draft[d.k] = cl(isNaN(v) ? 0 : v, 0, d.max); if (v > d.max) n.value = num(d.max); s.value = cl(d.to(Math.max(d.k === 'p' ? 5 : 0, G.draft[d.k])), 0, 1000); touched(); });
  n.addEventListener('focus', () => n.select());
  n.addEventListener('blur', () => { G.draft[d.k] = cl(G.draft[d.k], d.min, d.max); fill(); touched(); });
  n.addEventListener('keydown', e => { const b = d.k === 'p' ? 1 : d.k === 'q' ? 10 : 100, st = e.key === 'ArrowUp' ? b : e.key === 'ArrowDown' ? -b : 0; if (st) { e.preventDefault(); G.draft[d.k] = cl(G.draft[d.k] + st, d.min, d.max); fill(); touched(); } if (e.key === 'Enter') n.blur(); });
});
function fill() { DEC.forEach(d => { E('n-' + d.k).value = num(G.draft[d.k]); E('s-' + d.k).value = cl(d.to(Math.max(d.k === 'p' ? 5 : 0, G.draft[d.k])), 0, 1000); }); }
let saveT = 0;
function touched() { desk(); if (tab === 'guess') pane(true); clearTimeout(saveT); saveT = setTimeout(save, 400); }

// Прогноз: соперники из предположений, рынок по ожидаемым параметрам
function assume(d, as) {
  const S = clone(G.S), t = S.t + 1, last = G.hist[G.hist.length - 1].firms, F = S.firms;
  let sz = 0, mm = 0; for (let j = 1; j < N; j++) { sz += F[j].K; mm += last[j].m + 400; }
  let a = 0, b = 0; const g = F.map((f, j) => j ? as.g * f.K / sz : 0); for (let j = 1; j < N; j++) { a += last[j].p * g[j]; b += g[j]; }
  const k = b ? as.p / (a / b) : 1;
  const D = F.map((f, j) => j ? { p: Math.max(1, last[j].p * k), q: Math.max(0, g[j] - f.inv), m: as.m * (last[j].m + 400) / mm, c: last[j].c, r: t === G.T ? 0 : t === 1 ? 6000 : last[j].r } : d);
  return M.step(S, D, G.sc.plan[t]);
}
const guessNow = d => { if (!G.as) { const a = total(G.hist[G.hist.length - 1].firms); G.as = { p: Math.round(a.p), g: Math.round(a.g / 50) * 50, m: Math.round(a.m / 500) * 500 }; } return assume(d || G.draft, G.as).firms[ME]; };

function desk(full) {
  if (full) fill();
  const f = G.S.firms[ME], t = G.S.t + 1, P = G.sc.plan[t], d = G.draft, sz = M.size(f.K), dep = P.dep * f.K;
  if (!P) return;
  const cu = d.q > 0 ? M.unitCost(d.q, f.K) : 0, need = M.need(f, d, P), hard = P.limit + P.xlimit;
  E('h-p').textContent = d.p > 40 ? 'выше порога $40' : ''; E('h-q').textContent = pct(d.q / sz) + ' мощности'; E('h-m').textContent = 'на один период';
  E('h-c').textContent = d.c < dep ? 'фабрика уменьшится' : ''; E('h-r').textContent = 'копится до конца';
  E('facts').innerHTML = [['Себестоимость', d.q ? cents(cu) : '—'], ['Предельная', d.q ? cents(Math.max(0, M.marginalCost(d.q, f.K))) : '—'], ['К продаже', num(f.inv + d.q)], ['Мощность потом', num(M.size(f.K + d.c - dep))]].map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('');
  const pc = cu * d.q, own = Math.max(0, f.net + dep), all = [['Выпуск', pc, '#1a1a1a'], ['Маркетинг', d.m, '#57534a'], ['Инвестиции', d.c, '#8a8475'], ['НИОКР', d.r, '#c9c2b0']], spend = pc + d.m + d.c + d.r, full100 = Math.max(own + (f.net + dep < 0 ? f.net + dep : 0) + hard, spend, 1), lim = Math.max(0, f.net + dep + P.limit);
  E('cash').innerHTML = `<b>Расходы ${usd(spend)}</b><div class="bar" role="img" aria-label="${all.map(x => x[0] + ' ' + usd(x[1])).join(', ')}">${all.map(x => x[1] > 0 ? `<b style="width:${(100 * x[1] / full100).toFixed(2)}%;background:${x[2]}" title="${x[0]}: ${usd(x[1])}"></b>` : '').join('')}<u style="left:calc(${(100 * lim / full100).toFixed(2)}% - 1px)"></u></div><small class="${need > P.limit ? 'no' : ''}">${need <= 0 ? `Хватает своих денег, останется ${usd(f.net + dep - spend)}` : need <= P.limit ? `Кредит ${usd(need)} из ${usd(P.limit)} под ${pct(P.rate)} годовых` : need <= hard ? `Кредит выше предела на ${usd(need - P.limit)}: эта часть под 99% годовых` : `Нужен кредит ${usd(need)}, банк даёт не больше ${usd(hard)}`}</small>`;
  const g = E('guess'); g.hidden = !G.hints;
  if (G.hints) {
    if (!G.sealed) g.innerHTML = '<b>Соперники думают…</b><small>Прогноз появится, когда все семь фирм сдадут решения.</small>';
    else { const x = guessNow(), was = G.hist[G.hist.length - 1].firms[ME].rif; g.innerHTML = `<dl class="facts"><div><dt>Заказы</dt><dd class="${x.orders < x.goods * .85 ? 'bad' : ''}">${num(x.orders)}</dd></div><div><dt>Прибыль</dt><dd class="${x.profit < 0 ? 'bad' : ''}">${usd(x.profit)}</dd></div><div><dt>РИФ</dt><dd>${Math.round(x.rif)}</dd></div></dl><small>${x.orders > x.goods ? `Товара не хватит: заказов на ${num(x.orders - x.goods)} шт. больше.` : x.inv > 0 ? `Останется на складе ${num(x.inv)} шт.` : 'Всё распродастся.'} Это при средней цене соперников $${G.as.p}, <button class="link" id="tog" type="button" style="padding:0;min-height:0">поменять</button></small>`; Q('#tog').onclick = () => { tab = 'guess'; tabs(); pane(); E('tabs').scrollIntoView({ block: 'start', behavior: 'smooth' }); }; }
  }
  const b = E('close'); b.disabled = need > hard || wait; b.textContent = wait ? 'Ждём соперников…' : t === G.T ? 'Закрыть последний период' : 'Закрыть период ' + t;
  E('say').className = need > hard ? 'no' : ''; E('say').textContent = need > hard ? `Не хватает ${usd(need - hard)}: столько банк не даст. Уменьшите расходы.` : !G.sealed ? 'Соперники ещё считают.' : t < 3 || !G.hints ? 'Все семь соперников сдали решения. Ваше они не увидят.' : ''; E('game').dataset.ready = G.sealed ? 1 : 0;
}

E('close').onclick = () => { if (!G.sealed) { wait = true; desk(); } else close(); };
function close(force) {
  const t = G.S.t + 1, P = G.sc.plan[t]; let d = { ...G.draft }; DEC.forEach(x => { d[x.k] = cl(Math.round(d[x.k]), x.min, x.max); });
  if (M.need(G.S.firms[ME], d, P) > P.limit + P.xlimit) { if (!force) return; d = Brain.fit(G.S, ME, d, P); }
  const D = [d, ...G.sealed.slice(1)], sz = sizeNow();
  G.moves.push(D); G.snaps.push(clone(G.S)); G.hist.push(M.step(G.S, D, G.sc.real[t]));
  G.sealed = null; G.survey = null; G.as = null; G.left = G.timer * 60; G.draft = { ...d, q: Math.floor(d.q / sz * sizeNow()) };
  view = null; tab = 'sum';
  if (G.S.t === G.T) { finish(); return; }
  save(); think(); news(); steps(); dial(); desk(true); tabs(); pane();
  if (innerWidth < 941) E('sheet').scrollIntoView({ block: 'start' }); else scrollTo({ top: 0 });
}

// На низком экране прибор уезжает к новостям, чтобы все пять шкал были видны сразу
const low = matchMedia('(min-width:941px) and (max-height:859px)'), seat = () => (low.matches ? E('head') : E('left')).append(E('dial')); low.addEventListener('change', seat); seat();

// --- Верхняя строка, новости, вкладки ---------------------------------------------
function steps() {
  const t = G.S.t + 1; E('steps').innerHTML = Array.from({ length: G.T }, (_, i) => `<li class="${i + 1 < t ? 'ok' : i + 1 === t ? 'on' : ''}" ${i + 1 === t ? 'aria-current="step"' : ''}>${i + 1}</li>`).join('');
  E('mode').textContent = (G.cup != null ? CUP[G.cup].n + (G.cup === 2 ? ', медали за три места' : ', нужно место не ниже ' + CUP[G.cup].pass) : TABLES[G.table].n) + ', «' + G.sc.s.name + '»'; clock();
}
function clock() { const c = E('clock'); c.hidden = !G || !G.timer; if (!c.hidden) { c.textContent = Math.floor(G.left / 60) + ':' + String(Math.max(0, Math.floor(G.left % 60))).padStart(2, '0'); c.classList.toggle('hot', G.left < 31); } }
setInterval(() => { if (!G || G.done || !G.timer || E('game').hidden || document.hidden || E('dlg').open) return; if (G.left > 0) { G.left--; clock(); } if (G.left <= 0 && G.sealed) close(true); }, 1000);
function news() {
  const t = G.S.t + 1, P = G.sc.plan[t], W = G.hist[G.hist.length - 1].P, was = t > 1 ? G.sc.real[t - 1].idx : 1, n = G.sc.s.noise, a = P.idx * (1 - n) / was - 1, b = P.idx * (1 + n) / was - 1, r = x => (Math.round(x * 100) > 0 ? '+' : '') + String(Math.round(x * 100)).replace('-', '−') + '%';
  const dem = n === 0 && Math.abs(a) < .005 ? 'Спрос прежний' : `Спрос на рынке: от ${r(a)} до ${r(b)} к ${t === 1 ? 'исходному' : 'прошлому периоду'}`, ch = (k, f) => t > 1 && W[k] !== P[k] ? ` (было ${f(W[k])})` : '';
  E('news').innerHTML = `<b>Период ${t} из ${G.T}.</b> ${dem}. Ставка ${pct(P.rate)}${ch('rate', pct)}, предел кредита ${usd(P.limit)}${ch('limit', usd)}, налог ${pct(P.tax)}. Выбор покупателя: цена ${Math.round(P.wP * 100)}%, маркетинг ${Math.round(P.wM * 100)}%, НИОКР ${Math.round(P.wR * 100)}%.`;
}
const TABS = () => [['sum', 'Итоги'], ['firm', 'Моя фирма'], ...(G.hints ? [['guess', 'Прогноз'], ['spy', 'Разведка']] : []), ['ch', 'Графики'], ['rules', 'Правила']];
function tabs() { E('tabs').innerHTML = TABS().map(([k, n]) => `<button type="button" role="tab" id="t-${k}" aria-selected="${k === tab}">${n}</button>`).join(''); const a = Q('[aria-selected=true]', E('tabs')); if (a) E('tabs').scrollLeft = a.offsetLeft - 30; }
E('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.id.slice(2); tabs(); pane(); } };
E('tabs').onkeydown = e => { const L = TABS().map(x => x[0]), i = L.indexOf(tab), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { tab = L[(i + d + L.length) % L.length]; tabs(); pane(); E('t-' + tab).focus(); } };
const curV = () => view ?? G.hist.length - 1;
const pers = from => { const n = G.hist.length; return n - from < 2 ? '' : `<div class="pers"><span class="mut">Период</span>${G.hist.map((_, i) => i < from ? '' : `<button type="button" data-v="${i}" aria-pressed="${i === curV()}">${i || 'старт'}</button>`).join('')}</div>`; };
E('pane').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { view = +b.dataset.v; if (view === G.hist.length - 1) view = null; pane(); } };

function pane(live) {
  if (live && tab === 'guess') { guessLive(); return; }
  E('pane').innerHTML = { sum: tSum, firm: tFirm, guess: tGuess, spy: tSpy, ch: tCharts, rules: tRules }[tab]();
  if (tab === 'guess') guessBind(); if (tab === 'ch') drawAll(E('pane'), G.hist);
}

// Цена, при которой товар разошёлся бы ровно: считаем уже по известным решениям всех фирм
const fair = (t, i = ME) => Brain.clearing(G.snaps[t - 1], i, G.moves[t - 1][i], G.moves[t - 1], t, G.sc.real[t]);
function story(v) {
  if (!v) return 'У всех восьми фирм одинаковая фабрика, деньги и цена $30. Решения ниже стоят как в нулевом периоде: поменяйте их под свой план.';
  const f = G.hist[v].firms[ME], a = ranks(G.hist[v]).p[ME], b = ranks(G.hist[v - 1]).p[ME], x = fair(v), fp = Math.max(1, Math.round(x));
  let s = f.lost > 0 ? `Заказали ${num(f.orders)} шт., товара было ${num(f.goods)}: ${num(f.lost)} ${plu(f.lost, 'заказ ушёл', 'заказа ушли', 'заказов ушли')} впустую. ` : f.inv > 0 ? `Продано ${num(f.sold)} шт. из ${num(f.goods)}, на складе осталось ${num(f.inv)}. ` : `Весь товар продан: ${num(f.sold)} шт. `;
  if (f.goods > 0 && Math.abs(fp - f.p) >= 1 && (f.lost > f.goods * .02 || f.inv > f.goods * .02)) s += fp <= 5 ? 'Распродать всё не вышло бы ни при какой разумной цене. ' : `Ровно всё разошлось бы при цене $${fp}. `;
  return s + (v > 1 || a !== b ? a < b ? `Вы поднялись с ${b}-го места на ${a}-е.` : a > b ? `Вы опустились с ${b}-го места на ${a}-е.` : `Место прежнее, ${a}-е.` : '');
}
function tSum() {
  const v = curV(), R = G.hist[v], pr = v ? G.hist[v - 1] : null, { o } = ranks(R), s = k => M.sum(R.firms, k), ps = k => pr ? M.sum(pr.firms, k) : 0, ch = (k) => pr && ps(k) ? `<small>${sgn(100 * (s(k) / ps(k) - 1))}%</small>` : '', f = R.firms[ME];
  const T = [['Заказы', num(s(x => x.orders)) + ' ' + ch(x => x.orders)], ['Продано', num(s(x => x.sold)) + ' ' + ch(x => x.sold)], ['Произведено', num(s(x => x.q)) + ' ' + ch(x => x.q)], ['Мощность отрасли', num(s(x => x.size)) + ' ' + ch(x => x.size)], ['Склад отрасли', num(s(x => x.inv))], ['Средняя цена', cents(R.avgPrice)], ['Средняя себестоимость', cents(s(x => x.pc) / Math.max(1, s(x => x.q)))], ['Выручка отрасли', usd(s(x => x.revenue)) + ' ' + ch(x => x.revenue)], ['Загрузка', pct(s(x => x.q) / s(x => x.size))]];
  return `${pers(0)}<h3>${v ? `Период ${v}: прибыль <span class="${f.profit < 0 ? 'neg' : ''}">${usd(f.profit)}</span>` : 'Старт'}</h3><p class="lead">${story(v)}</p>
  <div class="box"><table><thead><tr><th>Фирма</th><th>Цена</th><th class="wide">Продано</th><th class="wide">Доля</th><th>Прибыль</th><th class="wide">Накоплено</th><th>РИФ</th><th class="wide">за период</th></tr></thead><tbody>${o.map((i, k) => { const x = R.firms[i]; return `<tr class="${i === ME ? 'me' : ''}"><td>${v ? k + 1 + '. ' : ''}<b>${esc(nameOf(i))}</b><small class="only">доля ${pct(x.share)}, накоплено ${usd(x.ret)}</small></td><td>$${x.p}</td><td class="wide">${num(x.sold)}</td><td class="wide">${pct(x.share)}</td><td class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</td><td class="wide">${usd(x.ret)}</td><td class="rif">${Math.round(x.rif)}</td><td class="wide mut">${pr ? sgn(Math.round(x.rif) - Math.round(pr.firms[i].rif)) : ''}</td></tr>`; }).join('')}</tbody></table></div>
  <div class="box"><h3>Отрасль</h3><dl class="tiles">${T.map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl></div>`;
}
function tFirm() {
  const v = curV(), f = G.hist[v].firms[ME], rv = f.revenue, r = (n, x, c = '') => `<tr class="${c}"><td>${n}</td><td class="${c && x < -.5 ? 'neg' : ''}">${usd(x)}</td><td class="mut">${rv ? pct(Math.abs(x) / rv) : ''}</td></tr>`, k = (n, x, c = '') => `<tr class="${c}"><td>${n}</td><td>${x}</td></tr>`;
  const cash = Math.max(0, f.net + f.loan), names = PARTS.map((n, i) => k(n, (v ? f.parts[i] : [50, 10, 10, 10, 10, 10][i]).toFixed(1).replace('.', ',').replace('-', '−'))).join('');
  return `${pers(0)}<div class="cols"><div class="box"><h3>Прибыль и убытки</h3><table class="kv">${r('Выручка', rv)}${r('Себестоимость проданного', -f.cogs)}${r('Валовая прибыль', rv - f.cogs, 'sum')}${r('Маркетинг', -f.m)}${r('Амортизация', -f.dep)}${r('НИОКР', -f.r)}${r('Хранение', -f.storage)}${r('Проценты', f.intInc - f.intCost)}${r('Прибыль до налога', f.pbt, 'sum')}${r('Налог', -f.tax)}${r('Чистая прибыль', f.profit, 'sum')}</table></div>
  <div class="box"><h3>Продажи и фабрика</h3><table class="kv">${k('Заказы', num(f.orders))}${k('Продано', num(f.sold))}${k('Не хватило товара', num(f.lost))}${k('Осталось на складе', num(f.inv))}${k('Произведено', num(f.q))}${k('Загрузка мощности', pct(f.u))}${k('Себестоимость штуки', f.q ? cents(f.cu) : '—')}${k('Мощность в этом периоде', num(f.size))}${k('Мощность в следующем', num(f.sizeNext))}${k('НИОКР всего', usd(f.Hr))}${k('Маркетинг всего', usd(f.Hm))}</table></div>
  <div class="box"><h3>Баланс</h3><table class="kv">${k('Деньги', usd(cash))}${k('Склад', usd(f.invC))}${k('Фабрика', usd(f.K))}${k('Всего активов', usd(cash + f.invC + f.K), 'sum')}${k('Займы', usd(cash - f.net))}${k('Накопленная прибыль', usd(f.ret))}${k('Начальный капитал', usd(f.K + f.invC + f.net - f.ret))}${k('Всего обязательств', usd(cash - f.net + f.K + f.invC + f.net), 'sum')}</table></div>
  <div class="box"><h3>Из чего сложился РИФ</h3><table class="kv">${names}${k('РИФ', String(Math.round(f.rif)), 'sum')}</table></div></div>`;
}
function tSpy() {
  if (G.hist.length < 2) return '<p class="lead">Разведка заработает после первого периода: здесь будут решения соперников за прошлые периоды.</p>';
  if (view === 0) view = null;
  const v = curV(), R = G.hist[v], { o } = ranks(R);
  return `${pers(1)}<p class="lead">Что фирмы решили в периоде ${v}. Текущие решения соперников скрыты до закрытия периода.</p><div class="box scroll"><table><thead><tr><th class="name">Фирма</th><th>Цена</th><th>Выпуск</th><th>Маркетинг</th><th>Инвестиции</th><th>НИОКР</th><th>НИОКР всего</th><th>Мощность дальше</th><th>Склад</th><th>Деньги минус займы</th></tr></thead><tbody>${o.map(i => { const x = R.firms[i]; return `<tr class="${i === ME ? 'me' : ''}"><td class="name"><b>${esc(nameOf(i))}</b></td><td>$${x.p}</td><td>${num(x.q)} <small>${pct(x.u)}</small></td><td>${usd(x.m)}</td><td>${usd(x.c)}</td><td>${usd(x.r)}</td><td>${usd(x.Hr)}</td><td>${num(x.sizeNext)}</td><td>${num(x.inv)}</td><td class="${x.net < 0 ? 'neg' : ''}">${usd(x.net)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
const ASS = [['p', 'Средняя цена соперников', v => '$' + v, .4, 1.8, 1], ['g', 'Их товар на продажу', v => num(v) + ' шт.', .5, 1.6, 10], ['m', 'Их маркетинг, всего', usd, 0, 3, 500]];
function tGuess() {
  if (!G.sealed) return '<p class="lead">Соперники ещё считают. Опрос рынка появится через секунду.</p>';
  const s = G.survey, last = total(G.hist[G.hist.length - 1].firms);
  return `<p class="lead">Опрос рынка: соперники поставят в среднем около $${s.p}, выставят ${num(s.g)} шт. и потратят на маркетинг ${usd(s.m)}. Опрос ошибается: цена обычно в пределах ${['5', '6', '7', '8'][G.table]}%, маркетинг заметно сильнее. Сдвиньте шкалы, если не верите.</p>
  <div class="box"><div class="ass">${ASS.map(([k, n, f, a, b, st]) => { const c = Math.max(s[k], last[k], k === 'm' ? 8000 : 1); return `<div><label for="a-${k}">${n}</label><output id="o-${k}" for="a-${k}"></output><input type="range" id="a-${k}" min="${Math.floor(Math.min(s[k], last[k]) * a / st) * st}" max="${Math.ceil(c * b / st) * st}" step="${st}" value="${G.as[k]}"></div>`; }).join('')}</div><div class="row" style="margin-top:10px"><button class="alt" type="button" id="aS">Как в опросе</button><button class="alt" type="button" id="aL">Как в прошлом периоде</button></div></div>
  <div class="box ch"><h3>Прибыль при разной цене</h3><p class="mut" id="cn"></p><svg id="curve" role="img"></svg></div>`;
}
function guessBind() {
  if (!G.sealed) return;
  ASS.forEach(([k]) => { E('a-' + k).oninput = e => { G.as[k] = +e.target.value; desk(); guessLive(); }; });
  const put = o => { G.as = { p: Math.round(o.p), g: Math.round(o.g), m: Math.round(o.m) }; ASS.forEach(([k]) => { E('a-' + k).value = G.as[k]; }); desk(); guessLive(); };
  E('aS').onclick = () => put(G.survey); E('aL').onclick = () => put(total(G.hist[G.hist.length - 1].firms)); guessLive(); ro.observe(E('curve'));
}
function guessLive() {
  const svg = E('curve'); if (!svg || !G.sealed) return;
  ASS.forEach(([k, , f]) => { E('o-' + k).textContent = f(G.as[k]); });
  const W = svg.clientWidth || 600, H = 210, d = G.draft, lo = Math.max(5, Math.round(Math.min(d.p, G.as.p) * .55)), hi = Math.min(200, Math.round(Math.max(d.p, G.as.p) * 1.6)), pts = []; let best = null;
  const st = Math.max(1, Math.round((hi - lo) / 60)); for (let p = lo; p <= hi; p += st) { const x = assume({ ...d, p }, G.as).firms[ME]; pts.push([p, x.profit]); if (!best || x.profit > best[1]) best = [p, x.profit]; }
  const now = assume(d, G.as).firms[ME], ys = pts.map(q => q[1]).concat(0, now.profit), a = Math.min(...ys), b = Math.max(...ys, a + 1), X = p => 52 + (W - 74) * (p - lo) / (hi - lo), Y = v => H - 34 - (H - 62) * (v - a) / (b - a), tk = nice(lo, hi, W < 480 ? 4 : 7);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = nice(a, b, 4).map(v => `<path d="M52 ${Y(v)}H${W - 22}" stroke="var(--line)"/><text x="46" y="${Y(v) + 5}" text-anchor="end">${v / 1000 + (v ? 'к' : '')}</text>`).join('') + tk.map(p => `<text x="${X(p)}" y="${H - 12}" text-anchor="middle">$${p}</text>`).join('') + `<path d="M${pts.map(q => X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('L')}" fill="none" stroke="var(--ink)" stroke-width="2"/><path d="M${X(d.p)} 14V${H - 34}" stroke="var(--red)" stroke-width="2"/><circle cx="${X(d.p)}" cy="${Y(now.profit)}" r="5.5" fill="var(--red)" stroke="var(--card)" stroke-width="2"/><text class="t" x="${X(d.p) + (X(d.p) > W - 110 ? -8 : 8)}" y="22" text-anchor="${X(d.p) > W - 110 ? 'end' : 'start'}">ваша цена $${d.p}</text>`;
  E('cn').textContent = `При ${num(d.q)} шт. выпуска и маркетинге ${usd(d.m)} больше всего даёт цена $${best[0]}: ${usd(best[1])}. Ваша даёт ${usd(now.profit)}.`; svg.setAttribute('aria-label', E('cn').textContent);
}
const nice = (a, b, n) => { const r = (b - a) / n, m = 10 ** Math.floor(Math.log10(r || 1)), s = [1, 2, 2.5, 5, 10].map(x => x * m).find(x => x >= r) || m, o = []; for (let v = Math.ceil(a / s) * s; v <= b + 1e-9; v += s) o.push(Math.round(v * 1000) / 1000); return o; };

// --- Графики: вы выделены, лидер подписан, остальные фоном --------------------------
const CH = [['РИФ', f => f.rif, x => String(Math.round(x))], ['Цена', f => f.p, x => '$' + x], ['Прибыль за период', f => f.profit, usd], ['Продано, шт.', f => f.sold, num], ['Мощность, шт.', f => f.sizeNext, num, 1], ['НИОКР всего', f => f.Hr, usd, 1]];
function tCharts() { if (G.hist.length < 2) return '<p class="lead">Графики появятся после первого периода.</p>'; return `<p class="mut" style="margin-bottom:12px">Жирная линия ваша, пунктир у ${G.done && ranks(G.hist[G.T]).o[0] !== ME ? 'победителя' : 'сильнейшего соперника'}, серые линии у остальных. Наведите на график, чтобы увидеть числа.</p><div class="cols">${CH.map((c, i) => c[3] && !G.hints && !G.done ? '' : `<div class="box ch" data-c="${i}"><h3>${c[0]}</h3><svg role="img" aria-label="${c[0]} по периодам, значения есть во вкладках Итоги и Разведка"></svg></div>`).join('')}</div>`; }
function drawAll(root, H) { root.querySelectorAll('[data-c]').forEach(b => { const svg = Q('svg', b); svg._d = () => line(b, svg, CH[b.dataset.c], H); svg._d(); ro.observe(svg); }); }
const ro = new ResizeObserver(es => es.forEach(e => { if (e.target.id === 'curve') guessLive(); else if (e.target._d && e.target._w !== e.target.clientWidth) e.target._d(); }));
function line(box, svg, [, get, fmt], H) {
  const W = svg._w = svg.clientWidth || 320, h = 210, lead = ranks(H[H.length - 1]).o.find(i => i !== ME), n = H.length - 1, V = H.map(R => R.firms.map(get)), all = V.flat(), a = Math.min(0, ...all), b = Math.max(...all, 1), X = t => 46 + (W - 122) * t / n, Y = v => h - 28 - (h - 44) * (v - a) / (b - a), P = i => 'M' + V.map((r, t) => X(t).toFixed(1) + ' ' + Y(r[i]).toFixed(1)).join('L');
  const k = v => Math.abs(v) >= 1000 ? String(v / 1000).replace('.', ',').replace('-', '−') + 'к' : String(v).replace('-', '−'); let y1 = Y(V[n][ME]), y2 = Y(V[n][lead]); if (Math.abs(y1 - y2) < 17) { const m = (y1 + y2) / 2, s = y1 <= y2 ? -1 : 1; y1 = m + 8.5 * s; y2 = m - 8.5 * s; }
  svg.setAttribute('viewBox', `0 0 ${W} ${h}`);
  svg.innerHTML = nice(a, b, 4).map(v => `<path d="M46 ${Y(v)}H${W - 76}" stroke="var(--line)"/><text x="40" y="${Y(v) + 5}" text-anchor="end">${k(v)}</text>`).join('') + H.map((_, t) => n > 8 && t % 2 ? '' : `<text x="${X(t)}" y="${h - 7}" text-anchor="middle">${t}</text>`).join('')
    + H[0].firms.map((_, i) => i === ME || i === lead ? '' : `<path d="${P(i)}" fill="none" stroke="var(--mut)" stroke-opacity=".38" stroke-width="1.5"/>`).join('') + `<path d="${P(lead)}" fill="none" stroke="var(--mut)" stroke-width="2" stroke-dasharray="5 4"/><path d="${P(ME)}" fill="none" stroke="var(--ink)" stroke-width="3.5"/><circle cx="${X(n)}" cy="${Y(V[n][ME])}" r="5" fill="var(--y)" stroke="var(--ink)" stroke-width="2"/><text class="t" x="${X(n) + 10}" y="${y1 + 5}">Вы</text><text x="${X(n) + 10}" y="${y2 + 5}">${esc(nameOf(lead))}</text><path class="cr" stroke="var(--ink)" stroke-opacity=".4"/>`;
  svg.onpointermove = e => { const r = svg.getBoundingClientRect(), t = cl(Math.round((e.clientX - r.left - 46) / (W - 122) * n), 0, n); let tip = Q('.tip', box); if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; box.append(tip); } Q('.cr', svg).setAttribute('d', `M${X(t)} 8V${h - 28}`); tip.innerHTML = `Период ${t || '0 (старт)'}<br>` + V[t].map((v, i) => [v, i]).sort((p, q) => q[0] - p[0]).map(([v, i]) => i === ME ? `<b>${esc(nameOf(i))} ${fmt(v)}</b>` : `${esc(nameOf(i))} ${fmt(v)}`).join('<br>'); tip.style.left = cl(X(t) + (X(t) > W / 2 ? -tip.offsetWidth - 2 : 26), 0, W - tip.offsetWidth) + 'px'; };
  svg.onpointerleave = () => { Q('.tip', box)?.remove(); Q('.cr', svg).removeAttribute('d'); };
}

function tRules() {
  const s = G.sc.s, P = G.sc.plan, hid = s.hidden;
  return `<div class="rules"><h3 style="margin-top:0">Как играть</h3><p>Восемь фирм делают один и тот же товар, мэкометр. За период, то есть за квартал, фирма решает пять вещей. Все решения вступают в силу одновременно. После периода ${G.T} побеждает самый высокий рейтинг фирмы, РИФ.</p>
  <h3>Рынок «${s.name}»</h3><p>${s.about}</p>${hid ? '' : `<div class="box scroll"><table><thead><tr><th class="name">Период</th>${P.slice(1).map((_, i) => `<th>${i + 1}</th>`).join('')}</tr></thead><tbody><tr><td class="name">Ожидаемый спрос</td>${P.slice(1).map(p => `<td>${Math.round(p.idx * 100)}</td>`).join('')}</tr><tr><td class="name">Ставка</td>${P.slice(1).map(p => `<td>${pct(p.rate)}</td>`).join('')}</tr></tbody></table></div><p class="mut">Спрос в нулевом периоде принят за 100.${s.noise ? ` На деле отклоняется до ${Math.round(s.noise * 100)}% в обе стороны.` : ''}</p>`}
  <h3>Спрос и заказы</h3><div class="f">Заказы рынка = ${num(M.BASE.demand * N)} × спрос × (5,3 × √(маркетинг всех / 8 400) × 30 / средняя цена + НИОКР всех в среднем за период / 3 150)</div><p>Маркетинг всех фирм сверх $16 800 засчитывается только на четверть. Средняя цена взвешена по товару на продажу.</p>
  <div class="f">Доля фирмы = ${Math.round(P[1].wP * 100)}% по цене + ${Math.round(P[1].wM * 100)}% по маркетингу + ${Math.round(P[1].wR * 100)}% по НИОКР</div><ul><li>По цене: (средняя цена / ваша)³ в сумме таких же величин всех фирм.</li><li>По маркетингу: (маркетинг / цена)<sup>1,5</sup> в такой же сумме.</li><li>По НИОКР: всё, что вы вложили с начала партии, в сумме по фирмам.</li><li>Если цена выше $40, заказы умножаются на 40 / цена.</li><li>Заказы, на которые не хватило товара, пропадают.</li></ul>
  <h3>Фабрика</h3><div class="f">Себестоимость = 69 × (загрузка − 0,8)² + 15 × 21 000 / стоимость фабрики + 3</div><p>При загрузке ниже 80% вместо 69 стоит 138. $40 фабрики дают одну штуку мощности, больше мощности выпустить нельзя. За период фабрика теряет 5% стоимости, инвестиции прибавляют мощность со следующего периода.</p>
  <h3>Деньги</h3><ul><li>Расходы платятся в начале периода, выручка приходит в конце. Недостающее банк даёт сам.</li><li>За период кредит стоит (ставка + 1%) / 4. Сверх предела можно занять ещё $5 000 под 99% годовых.</li><li>На остаток денег в начале периода капает половина ставки.</li><li>Хранение: $1 за штуку с меньшего из остатков, на начало или на конец периода.</li><li>Убыток возвращает часть налога.</li><li>Инвестиции не вычитаются из прибыли сразу, в расходы идёт только амортизация.</li></ul>
  <h3>РИФ</h3><ul><li>50 × средняя прибыль за период / прибыль нулевого периода. Потолка нет, это главное.</li><li>Маркетинг и НИОКР с начала партии: 10, если как у всех, до 20.</li><li>Стоимость фабрики: 10, если как у всех, до 20.</li><li>Загрузка: 10 при 80%, минус 1 за каждые 10 пунктов в сторону.</li><li>Доля в продажах периода: 10, если как у всех, до 20.</li><li>Рост продаж против роста рынка: 10, если вместе с рынком, до 20.</li></ul>
  <h3>Как думают боты</h3><p>Они сдают решения до вас и знают только прошлые периоды. Сильные столы считают остаток партии вперёд и каждый период строят план заново.</p>
  <h3>Откуда модель</h3><p>Это неофициальный тренажёр по модели МЭКОМ и MESE. Формулы взяты из <a href="https://github.com/hczhcz/mese-tutorial">открытого разбора MESE</a> и сверены с приведённым там отчётом, части РИФ и условия кредита сверены с <a href="https://mecompage.narod.ru/reports.htm">описанием отчётов МЭКОМ</a>. Отличия от оригинала: нет выплат при увольнении, рост продаж считается в штуках.</p></div>`;
}

// --- Финал --------------------------------------------------------------------------
function finish() {
  const R = G.hist[G.T], pl = ranks(R).p[ME], rb = Math.min(1600, TABLES[G.table].r + (G.hints ? 0 : 60)); let s = 0;
  for (let j = 1; j < N; j++) s += (R.firms[ME].rif > R.firms[j].rif ? 1 : 0) - 1 / (1 + 10 ** ((rb - PROF.rating) / 400));
  const delta = Math.round(70 * s / 7); G.done = true; G.result = { pl, delta, rating: PROF.rating + delta };
  PROF.rating += delta; PROF.games = [{ d: Date.now(), table: G.table, scen: G.scen, T: G.T, pl, rif: Math.round(R.firms[ME].rif), delta, hints: G.hints, cup: G.cup }, ...PROF.games].slice(0, 40);
  if (G.cup != null) { const c = CUP[G.cup]; if (G.cup === 2) { if (pl <= 3) PROF.medals = [...PROF.medals, { pl, d: Date.now() }]; PROF.cup = 0; } else PROF.cup = pl <= c.pass ? G.cup + 1 : 0; }
  mem.set('profile', PROF); PROF = mem.get('profile'); save(); show('final');
}
// Лучший ход периода при тех же инвестициях и НИОКР, когда чужие решения уже известны
function bestMove(t) {
  const Sb = G.snaps[t - 1], D = G.moves[t - 1], P = G.sc.real[t], b = D[ME], f = Sb.firms[ME], sz = M.size(f.K); let best = null;
  const ev = (p, q, m) => { p = cl(Math.round(p), 1, 200); q = cl(Math.round(q), 0, Math.floor(sz)); m = cl(Math.round(m / 100) * 100, 0, cap); const d = { ...b, p, q, m }; if (M.need(f, d, P) > P.limit + P.xlimit) return; const z = D.slice(); z[ME] = d; const x = M.step(clone(Sb), z, P).firms[ME], v = x.profit - .3 * Math.max(0, x.invC - f.invC); if (!best || v > best.v + .5) best = { v, d, x }; };
  ev(b.p, b.q, b.m); for (const u of [.4, .55, .7, .8, .88, .95, 1]) for (const m of [0, 2e3, 5e3, 9e3, 14e3, 2e4, 28e3, 38e3]) ev(Brain.clearing(Sb, ME, { ...b, q: u * sz, m }, D, t, P), u * sz, m);
  for (const w of [1, .4, .15]) for (let k = 0; k < 2; k++) { const c = best.d; for (const dm of [-4e3, -1500, 0, 1500, 4e3]) for (const du of [-.06, -.025, 0, .025, .06]) { const q = c.q + du * w * sz, m = Math.max(0, c.m + dm * w), p0 = Brain.clearing(Sb, ME, { ...b, q, m }, D, t, P); ev(p0, q, m); ev(p0 + 1, q, m); } }
  return best;
}
function final() {
  const R = G.hist[G.T], { o, p } = ranks(R), pl = p[ME], w = o[0], me = R.firms[ME], win = R.firms[w], res = G.result, c = G.cup != null ? CUP[G.cup] : null, sumM = (i, k) => G.moves.reduce((s, D) => s + D[i][k], 0);
  const an = G.moves.map((_, i) => { const b = bestMove(i + 1), x = G.hist[i + 1].firms[ME]; return { t: i + 1, x, b, miss: Math.max(0, b.x.profit - x.profit) }; }), miss = an.reduce((s, a) => s + a.miss, 0), worst = [...an].sort((a, b) => b.miss - a.miss)[0];
  const lost = G.hist.slice(1).reduce((s, H) => { const f = H.firms[ME]; return s + f.lost * f.p; }, 0), nl = G.hist.slice(1).filter(H => H.firms[ME].lost > H.firms[ME].goods * .04).length, ov = G.hist.slice(1).filter(H => H.firms[ME].inv > H.firms[ME].goods * .15).length, cmp = (a, b) => a > b * 1.25 || b > a * 1.25;
  const W = []; if (worst.miss > 300) W.push(`Дороже всего обошёлся период ${worst.t}: вы заработали ${usd(worst.x.profit)}, лучший ход дал бы ${usd(worst.b.x.profit)}.`);
  if (nl) W.push(`${nl} ${plu(nl, 'раз', 'раза', 'раз')} не хватило товара, мимо прошло заказов на ${usd(lost)}. Цена была низкой или выпуск маленьким.`);
  if (ov) W.push(`${ov} ${plu(ov, 'раз', 'раза', 'раз')} на складе оставалось больше 15% товара. Цена была выше, чем готов был платить рынок.`);
  if (w !== ME) { const x = [['НИОКР', 'r'], ['маркетинг', 'm'], ['инвестиции', 'c']].filter(([, k]) => cmp(sumM(ME, k), sumM(w, k))).map(([n, k]) => `${n} ${usd(sumM(w, k))} против ваших ${usd(sumM(ME, k))}`); if (x.length) W.push(`Победитель, «${esc(nameOf(w))}», вкладывал иначе: ${x.join(', ')}.`); }
  else W.push(`Отрыв от второго места: ${Math.round(me.rif - R.firms[o[1]].rif)} ${plu(Math.round(me.rif - R.firms[o[1]].rif), 'пункт', 'пункта', 'пунктов')} РИФ.`);
  const head = pl === 1 ? 'Вы победили' : `${pl}-е место из восьми`, medal = G.cup === 2 && pl <= 3 ? ['Золото кубка', 'Серебро кубка', 'Бронза кубка'][pl - 1] : '';
  const cupT = !c ? '' : G.cup === 2 ? (medal ? medal + '. ' : 'До медали не хватило места в тройке. ') : pl <= c.pass ? `${c.n} пройден, дальше ${CUP[G.cup + 1].n.toLowerCase()}. ` : `${c.n} не пройден: нужно было место не ниже ${c.pass}. `, mx = Math.max(...R.firms.map(f => Math.max(1, f.rif))), bar = f => { const a = Math.max(0, f.parts[0]), b = f.rif - f.parts[0]; return `<b style="width:${(100 * a / mx * .98).toFixed(1)}%"></b><i style="width:${(100 * b / mx * .98).toFixed(1)}%"></i>`; };
  E('final').innerHTML = `<div class="podium house"><h1>${head}</h1><p>${cupT}РИФ ${Math.round(me.rif)}, прибыль за партию ${usd(me.ret - G.hist[0].firms[ME].ret)}. Рейтинг ${res.rating} (${sgn(res.delta)}). Стол «${TABLES[G.table].n}», рынок «${G.sc.s.name}».</p><div class="row">${c && G.cup < 2 && pl <= c.pass ? `<button class="go" type="button" id="fN">Играть: ${CUP[G.cup + 1].n.toLowerCase()}</button>` : `<button class="go" type="button" id="fR">${c ? 'Кубок заново' : 'Реванш'}</button>`}<button class="alt" type="button" id="fH">К выбору партии</button></div></div>
  <h2>Итоговая таблица</h2><div class="box" style="margin-top:12px"><div class="key"><span>накопленная прибыль</span><span class="o">остальные пять показателей</span></div><div class="bars">${o.map((i, k) => `<div class="${i === ME ? 'me' : ''}"><span>${k + 1}</span><b>${esc(nameOf(i))}</b><div class="tr">${bar(R.firms[i])}</div><em>${Math.round(R.firms[i].rif)}</em></div>`).join('')}</div></div>
  <h2 style="margin-top:34px">Разбор партии</h2><ul class="why">${W.map(x => `<li>${x}</li>`).join('')}</ul>
  <div class="box"><p class="mut" style="margin:6px 0">Слева ваш ход, справа лучший. Он посчитан задним числом, при ваших инвестициях и НИОКР. Если сложить упущенное по периодам, выйдет ${usd(miss)}.</p><table class="stack"><thead><tr><th>Ваш ход → лучший</th><th>Цена</th><th>Производство</th><th>Маркетинг</th><th>Прибыль</th></tr></thead><tbody>${an.map(a => { const x = a.x, b = a.b, td = (l, v, k = '') => `<td data-l="${l}" class="${k}">${v}</td>`; return `<tr>${td('', 'Период ' + a.t)}${td('Цена', `<span>$${x.p} → <b>$${b.d.p}</b></span>`)}${td('Производство', `<span>${num(x.q)} → <b>${num(b.d.q)}</b></span>`)}${td('Маркетинг', `<span>${usd(x.m)} → <b>${usd(b.d.m)}</b></span>`)}${td('Прибыль', `<span><span class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</span> → <b>${usd(b.x.profit)}</b></span>`)}</tr>`; }).join('')}</tbody></table></div>
  <h2 style="margin-top:34px">Как шла партия</h2><div style="margin-top:12px">${tCharts()}</div>
  <h2 style="margin-top:34px">Решения всех фирм</h2><div class="pers" id="fv" style="margin-top:12px"></div><div class="box scroll" id="ft"></div>`;
  drawAll(E('final'), G.hist);
  const opt = () => ({ name: G.name, table: G.table, scen: G.scen, T: G.T, timer: G.timer, hints: G.hints });
  const on = (id, f) => { if (E(id)) E(id).onclick = f; }; on('fH', () => { G = null; show('home'); }); on('fR', () => c ? cupGame(0) : begin(opt())); on('fN', () => cupGame(G.cup + 1));
  let fv = G.T; const all = () => { E('fv').innerHTML = '<span class="mut">Период</span>' + G.moves.map((_, i) => `<button type="button" data-f="${i + 1}" aria-pressed="${i + 1 === fv}">${i + 1}</button>`).join(''); const H = G.hist[fv], z = ranks(H).o; E('ft').innerHTML = `<table><thead><tr><th class="name">Фирма</th><th>Цена</th><th>Выпуск</th><th>Маркетинг</th><th>Инвестиции</th><th>НИОКР</th><th>Заказы</th><th>Продано</th><th>Прибыль</th><th>РИФ</th></tr></thead><tbody>${z.map(i => { const x = H.firms[i]; return `<tr class="${i === ME ? 'me' : ''}"><td class="name"><b>${esc(nameOf(i))}</b></td><td>$${x.p}</td><td>${num(x.q)}</td><td>${usd(x.m)}</td><td>${usd(x.c)}</td><td>${usd(x.r)}</td><td>${num(x.orders)}</td><td>${num(x.sold)}</td><td class="${x.profit < 0 ? 'neg' : ''}">${usd(x.profit)}</td><td>${Math.round(x.rif)}</td></tr>`; }).join('')}</tbody></table>`; }; all();
  E('fv').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { fv = +b.dataset.f; all(); } };
}
function cupGame(k) { const c = CUP[k], f = form(); begin({ name: G ? G.name : f.name, table: c.table, scen: c.scen[Math.floor(Math.random() * c.scen.length)], T: 8, timer: G ? G.timer : f.timer, hints: G ? G.hints : f.hints, cup: k }); }

// --- Начальный экран -------------------------------------------------------------------
{
  const rad = (name, v, on, html) => `<label><input type="radio" name="${name}" value="${v}" ${on ? 'checked' : ''}>${html}</label>`, f = mem.get('form') || {};
  E('tables').innerHTML = TABLES.map((t, i) => rad('table', i, i === (f.table ?? 1), `<b>${t.n}</b><i>рейтинг ${t.r}</i><small>${t.d}</small>`)).join('');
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
function fresh(go) { const s = mem.get('game'); if (s && !s.done && s.moves && s.moves.length) ask('Начать новую партию?', `Незаконченная партия (период ${s.moves.length + 1} из ${s.T}) пропадёт.`, 'Начать новую', () => { G = null; go(); }); else { G = null; go(); } }
function ask(h, p, y, f) { E('dh').textContent = h; E('dp').textContent = p; E('dy').textContent = y; E('dy').onclick = () => { E('dlg').close(); f(); }; E('dn').onclick = () => E('dlg').close(); E('dlg').showModal(); }
E('quit').onclick = () => { save(); G = null; job++; show('home'); };
function home() {
  let g = unpack(mem.get('game')); if (g && !g.S.t) g = null; E('resume').hidden = !g;
  if (g) { const pl = ranks(g.hist[g.hist.length - 1]).p[ME], w = `${TABLES[g.table].n}, «${g.sc.s.name}»`; E('rs1').textContent = g.done ? `Последняя партия: ${pl}-е место` : `Партия не закончена: период ${g.S.t + 1} из ${g.T}`; E('rs2').textContent = g.done ? w : w + (g.S.t ? `, сейчас ${pl}-е место` : ''); E('cont').textContent = g.done ? 'Открыть разбор' : 'Продолжить'; E('cont').className = g.done ? 'alt' : 'go'; }
  E('cup').textContent = PROF.cup ? 'Кубок: ' + CUP[PROF.cup].n.toLowerCase() : 'Играть кубок';
  E('cupnote').textContent = PROF.cup ? `Вы прошли дальше. ${CUP[PROF.cup].n}: ${PROF.cup === 2 ? 'медали за первые три места' : 'нужно место не ниже ' + CUP[PROF.cup].pass}.` : 'Кубок: отборочный тур, полуфинал и финал, столы всё сильнее. В отборе нужно место не ниже 4.';
  const L = PROF.games, md = ['золото', 'серебро', 'бронза'], m = PROF.medals.map(x => md[x.pl - 1]);
  E('past').innerHTML = `<div class="row" style="gap:28px"><div><div class="big">${PROF.rating}</div>ваш рейтинг</div>${L.length ? `<div><div class="big">${L.length}</div>${plu(L.length, 'партия', 'партии', 'партий')}</div><div><div class="big">${L.filter(x => x.pl === 1).length}</div>${plu(L.filter(x => x.pl === 1).length, 'победа', 'победы', 'побед')}</div>` : '<p class="mut">Стартовый, как у новой команды на турнирах. Меняется после каждой партии: важно, скольких соперников вы обошли и насколько они сильны.</p>'}</div>${m.length ? `<p style="margin-top:12px">Медали кубка: ${m.join(', ')}</p>` : ''}${L.length ? `<table style="margin-top:14px"><thead><tr><th>Партия</th><th>Место</th><th>РИФ</th><th>Рейтинг</th></tr></thead><tbody>${L.slice(0, 8).map(x => `<tr><td>${TABLES[x.table].n}<br><small>«${(Scenario.LIST.find(s => s.id === x.scen) || {}).name}», ${x.T} ${plu(x.T, 'период', 'периода', 'периодов')}${x.hints ? '' : ', без подсказок'}</small></td><td>${x.pl}</td><td>${x.rif}</td><td>${sgn(x.delta)}</td></tr>`).join('')}</tbody></table>` : ''}<p class="mut" style="margin-top:22px;font-size:15px">Неофициальный тренажёр по модели МЭКОМ и MESE. Формулы и отличия от оригинала есть в игре, во вкладке «Правила».</p>`;
}
// Прибор на обложке
{
  const L = [[-90, 'Цена', 'end'], [-45, 'Выпуск', 'end'], [0, 'Инвестиции', 'middle'], [45, 'Реклама', 'start'], [90, 'НИОКР', 'start']], cx = 260, cy = 480;
  E('device').innerHTML = `<rect x="40" y="16" width="440" height="900" rx="58" fill="#e3a500" transform="translate(36 34)"/><rect x="40" y="16" width="440" height="760" rx="58" fill="#2a2927"/><path d="M98 16h324a58 58 0 0 1 58 58v14a58 58 0 0 0-58-58H98a58 58 0 0 0-58 58V74a58 58 0 0 1 58-58z" fill="#4b4945"/><rect x="66" y="44" width="388" height="760" rx="34" fill="#3a3835"/>
  <rect x="88" y="68" width="344" height="196" rx="16" fill="#fff" stroke="#1a1a1a" stroke-width="7"/><svg x="96" y="76" width="328" height="180" viewBox="0 0 400 200">${face(400, 400, 226, 182, 50 * Math.PI / 180)}<text x="200" y="120" text-anchor="middle" font-size="22" fill="#1a1a1a" font-weight="700">РИФ</text><path d="M200 226L${200 + 168 * Math.sin(.42)} ${226 - 168 * Math.cos(.42)}" stroke="#d9230f" stroke-width="4"/><circle cx="200" cy="230" r="34" fill="#1a1a1a"/></svg>
  <text x="260" y="306" text-anchor="middle" font-size="25" font-weight="800" fill="#ffc20e" style="font-family:var(--num);letter-spacing:.02em">мэкометр</text>
  ${L.map(([a, n, an]) => { const r = a * Math.PI / 180, x = cx + 112 * Math.sin(r), y = cy - 112 * Math.cos(r), k = a === 0 ? 0 : a < 0 ? -13 : 13; return `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/><text x="${x + k}" y="${y + (a === 0 ? -14 : 7)}" text-anchor="${an}" font-size="21" font-weight="650" fill="#fff">${n}</text>`; }).join('')}
  <circle cx="${cx + 7}" cy="${cy + 9}" r="90" fill="#262422"/><circle cx="${cx}" cy="${cy}" r="90" fill="#191817"/><path d="M${cx - 88} ${cy - 18}a90 90 0 0 1 176 0a92 100 0 0 0-176 0z" fill="#45423d"/><g transform="rotate(-45 ${cx} ${cy})"><rect x="${cx - 21}" y="${cy - 82}" width="42" height="164" rx="18" fill="#33302c"/><rect x="${cx - 21}" y="${cy - 82}" width="12" height="164" rx="6" fill="#57534c"/><path d="M${cx} ${cy - 76}v40" stroke="#d9230f" stroke-width="7" stroke-linecap="round"/></g>
  <circle cx="180" cy="650" r="30" fill="#1a1a1a"/><circle cx="180" cy="650" r="15" fill="#d9230f"/><path d="M180 650c-10 70-60 60-90 130" fill="none" stroke="#d9230f" stroke-width="15" stroke-linecap="round"/><circle cx="340" cy="650" r="30" fill="#1a1a1a"/><circle cx="340" cy="650" r="15" fill="#5b5852"/><path d="M340 650c10 70 60 60 90 130" fill="none" stroke="#0e0e0d" stroke-width="15" stroke-linecap="round"/>`;
}
const hot = window.claude?.hot; hot?.snapshot(() => ({ game: pack() }));
const boot = d => { const s = d && d.game; if (s && !s.done) { G = unpack(s); if (G) { show('game'); think(); return; } } G = null; show('home'); };
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {}); cloud.open();
addEventListener('pagehide', () => { if (G && !G.done) save(); });
}
