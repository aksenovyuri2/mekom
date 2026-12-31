const E = id => document.getElementById(id), Q = (s, r = document) => r.querySelector(s), M = Model, N = 8, ME = 0;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('ru-RU'), num = x => nf.format(Math.round(x) || 0).replace('-', '−');
const usd = x => (Math.round(x) < 0 ? '−' : '') + '$' + nf.format(Math.abs(Math.round(x)));
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const share = x => String(Math.round(x * 1000) / 10).replace('.', ',') + '%'; // веса бывают с десятыми
const cents = x => '$' + x.toFixed(2).replace('.', ','), pct = x => Math.round(x * 100) + '%', sgn = x => (Math.round(x) > 0 ? '+' : '') + num(x);
const plu = (n, a, b, c) => { const d = Math.abs(n) % 100, e = d % 10; return d > 10 && d < 20 ? c : e === 1 ? a : e > 1 && e < 5 ? b : c; };
const nth = (n, end = 'е') => `${n}\u2060-\u2060${end}`; // «1-м» не рвётся по дефису. Знака U+2011 в шрифте нет
const pcs = x => num(x) + '\u00a0шт.';
const clone = S => ({ ...S, firms: S.firms.map(f => ({ ...f })) }), cl = (x, a, b) => Math.min(b, Math.max(a, x));

const TABLES = [
  { n: 'Новички', d: 'Идут вслед за прошлым спросом, боятся кредита, не думают о конце партии.' },
  { n: 'Городской турнир', d: 'Двое новичков, четверо игроков с хорошим планом и одной слабостью на всю партию, один сильный. Слабость видна по отчётам: кто-то всю партию тратит на что-то слишком много или слишком мало.' },
  { n: 'Финал чемпионата', d: 'Трое с городского турнира. Остальные четверо играют сильный план под этот рынок почти без ошибок.' },
  { n: 'Гроссмейстеры', d: 'Трое гроссмейстеров и четверо сильных игроков из финала. Гроссмейстер сам прогнозирует рынок и перебирает продолжения партии, планов соседей не знает.' }];
const CUP = [
  { n: 'Отборочный тур', table: 1, scen: ['classic', 'brands'], pass: 4 },
  { n: 'Полуфинал', table: 2, scen: ['boom', 'tight', 'tech'], pass: 3 },
  { n: 'Финал', table: 3, scen: ['brands', 'fog', 'classic'], pass: 1 }];
const NAMES = ['Нониус', 'Верньер', 'Тумблер', 'Клемма', 'Реостат', 'Щуп', 'Калибр', 'Диод', 'Кулон', 'Катод', 'Анод', 'Шунт', 'Рычаг', 'Дроссель'];
const PARTS = ['Накопленная прибыль', 'Маркетинг и НИОКР', 'Мощность', 'Загрузка около 80%', 'Доля рынка', 'Рост продаж'];

