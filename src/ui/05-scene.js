// ---------------------------------------------------------------------------
// Макет рынка. Экраны про WebGL не знают, снаружи только эти вызовы:
//
//   Stage.show(R, me, tau)  состояние после периода: R это G.hist[v]. me: поправки к вашей фирме { price, next, labNext, mkt, yard, sold, lost },
//                           поверх чужих { all: [{...} x 8] }. tau: за сколько секунд доехать (по умолчанию .16), 0 сразу
//   Stage.signs(k, v)       что на табличках: 'price' цена, 'place' место, 'points' очки. v: восемь чисел, без него берём из R. Смена переворачивает таблички
//   Stage.best(x)           контур лучшего хода у вашей фирмы: { cap: мощность после хода, lab: НИОКР с начала партии, mkt: маркетинг } или null
//   Stage.face(i)           участок фирмы i вперёд, 0 это вы. Остров поворачивается сам
//   Stage.shot(k, el)       камера: 'home', 'desk', 'done' (период закрыт), 'firm' (ближе к вашему участку), 'final'. el: пустой блок, в который вписать макет.
//                           Раскладка целиком в CSS: сдвинули блок, макет переедет за ним. Свой блок: <div class="view"></div>
//   Stage.names([8 строк], [8 мест])   подписи вокруг, места необязательны. Stage.names(null) убрать
//   Stage.mark({ sign, plant, wire, lab, lamps, belt, yard })   выноски «Как читать макет» у вашего участка, Stage.mark(null) убрать
//   Stage.mood({ fog, scen })          туман 0..1, настроение рынка на экране новой партии
//   Stage.run()             лента везёт ящики (зовём при закрытии периода), Stage.skip() досмотреть всё сразу, Stage.drop() забыть отложенное, а стол пусть доезжает
//   Stage.onpick = i => {}  нажали на участок или имя. Stage.onpick(-1) нажали на стол
//   Stage.ok                есть ли макет. Нет WebGL2: класс flat у <html>, на месте макета таблица фирм крупно
//   Stage.state()           что сейчас построено: пролёты, лампы, этажи, ящики, надписи. Для проверок
//
// Единицы: пролёт цеха 100 штук мощности, лампа $1 000 маркетинга, этаж башни $2 000 НИОКР, ящик 25 штук.
//
// Стили (ui.css), общие для всех экранов: .go сплошная кнопка (одна на экран), .alt и .link действие подчёркнутым текстом,
//   table обычная таблица (строку игрока отмечает tr.me), table.kv пары «название и число», dl.facts крупные числа с подписью, .lead вводный абзац, .mut приглушённый,
//   h1 экрана, h2 раздела, h3 подраздела, details/summary раскрывашка, .warn предупреждение, .num числа в столбик, .neg минус, .pick строки выбора.
//   Рамок, карточек, подложек и теней нет. Группы разделяют отступ и линия border-top: 1px solid var(--line).
// ---------------------------------------------------------------------------
const Stage = (() => {
  const PI = Math.PI, R = PI / 180, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const lin = h => [1, 3, 5].map(k => { const v = parseInt(h.slice(k, k + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const rnd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const CRATE = 25, BAY = 100, LAMP = 1000, FLOOR = 2000, calm = matchMedia('(prefers-reduced-motion:reduce)');

  // Утро и вечер. Между ними всё смешивается, поэтому смена темы выглядит как смена времени суток
  const LOOK = [
    { bg: '#d9e0e4', sun: [1.55, 1.42, 1.22], el: 42, rel: -66, soft: 3.2, H: [.6, .66, .72], Z: [.46, .58, .76], bounce: [.19, .19, .18], plaster: '#f3f2ee', roof: '#e9e8e3', glass: '#5c6e7a', ply: '#cfa671', plyD: '#a87f4d', plot: '#b9c4ca', base: '#9dabb4', plaza: '#ccd4d8', belt: '#55626c', crate: '#c89f6c', mine: '#e8432a', mineD: '#cf361f', post: '#5b6770', fog: '#e6ebee', pool: .1 },
    { bg: '#16212c', sun: [1.5, .7, .4], el: 24, rel: -108, soft: 4.4, H: [.2, .3, .5], Z: [.12, .22, .45], bounce: [.04, .055, .09], plaster: '#eae8e3', roof: '#dddcd8', glass: '#2b231d', ply: '#c4935a', plyD: '#8f6536', plot: '#64788e', base: '#435568', plaza: '#8a9bad', belt: '#26313c', crate: '#c2935c', mine: '#ee4a2d', mineD: '#d03a20', post: '#36424e', fog: '#4c6076', pool: .5 }
  ];
  const HEX = ['bg', 'plaster', 'roof', 'glass', 'ply', 'plyD', 'plot', 'base', 'plaza', 'belt', 'crate', 'mine', 'mineD', 'post', 'fog'], RAW = ['sun', 'H', 'Z', 'bounce'], NUM = ['el', 'rel', 'soft', 'pool'];
  for (const L of LOOK) for (const k of HEX) L[k] = lin(L[k]);
  const look = n => { const o = {}; for (const k of [...HEX, ...RAW]) o[k] = mix3(LOOK[0][k], LOOK[1][k], n); for (const k of NUM) o[k] = mix(LOOK[0][k], LOOK[1][k], n); o.sun = o.sun.map((x, i) => x * st.tint[i]); return o; };

  // --- Тела -------------------------------------------------------------------------
  const Y0 = .12, TABLE = -.95, V0 = 6.75, HI = 1.34, SAW = .5, CR = .33, RING = 2.72, HE = 16, SIGN = 7.85, OUT = 13.25, AZ = 35;
  const MAXI = 6400, F = 16, buf = new Float32Array(MAXI * F); let cnt = 0;
  // Брус: центр, полуразмеры, поворот, фаска, цвет, свечение вечером, свечение всегда (меньше нуля: своим цветом), скос крыши, подъём, ячейка надписи
  function box(x, y, z, hx, hy, hz, yaw, b, c, gn = 0, ga = 0, wedge = 0, rise = 0, tex = -1) {
    if (cnt >= MAXI || !(hx > 0 && hy > 0 && hz > 0)) return; const k = cnt++ * F;
    buf[k] = x; buf[k + 1] = y; buf[k + 2] = z; buf[k + 3] = yaw; buf[k + 4] = hx; buf[k + 5] = hy; buf[k + 6] = hz; buf[k + 7] = b; buf[k + 8] = c[0]; buf[k + 9] = c[1]; buf[k + 10] = c[2]; buf[k + 11] = gn; buf[k + 12] = ga; buf[k + 13] = wedge; buf[k + 14] = rise; buf[k + 15] = tex;
  }
  // Места ящиков во дворе: сначала ближе к цеху, потом выше
  const YARD = []; for (let l = 0; l < 9; l++) for (let a = 0; a < 10; a++) for (let b = 0; b < 6; b++) { const v = 8.75 + a * .37, u = 2.55 + b * .37; if (u + .16 < v * .4142 - .3) YARD.push({ u, v, l, w: Math.hypot(u - 2.9, (v - 10.7) * .8) + l * .62 }); } YARD.sort((p, q) => p.w - q.w);
  const DIRS = [[0, 1, 0], [1, 0, PI / 2], [0, -1, PI], [-1, 0, -PI / 2]];
  const KEYS = ['cap', 'next', 'yard', 'price', 'lab', 'labNext', 'mkt', 'sold', 'lost', 'h', 'flip'], ch = (v = 0) => ({ v, to: v, tau: .16 });
  const st = { firms: Array.from({ length: 8 }, () => ({ text: ['', ''], sq: [0, 0], seen: {} })), roll: 0, vel: 0, fade: .3, night: 1, tint: [1, 1, 1], fog: ch(), bay: ch(1), floor: ch(.29), card: ch(), best: null, kind: 'price', win: 0, box: { x: 0, y: 0, w: 1, h: 1 }, sign: 1, rod: .017, spin: 0, till: 0, cam: { az: AZ, el: 32, s: 30, cx: 540, cy: 370, tx: 0, ty: 0, tz: 0, lens: .003, foc: -4 } };
  for (const f of st.firms) for (const k of KEYS) f[k] = ch();
  const halls = new Float32Array(32), rots = new Float32Array(16), half = (S, c) => [mix(1.06 * S, Math.max(.81, .46 * S), c), mix(.52 * S, Math.max(.93, .58 * S), c)]; // полуразмеры таблички: цена широкая, место стоячей карточкой
  function wire(x, y, z, hx, hy, hz, yaw, c, g = .9) { // проволочный контур
    const r = st.rod, s = Math.sin(yaw), k = Math.cos(yaw), put = (a, b, d, p, q, w) => box(x + a * k + d * s, y + b, z - a * s + d * k, p, q, w, yaw, r * .4, c, 0, -g);
    for (const a of [-hx, hx]) for (const d of [-hz, hz]) put(a, 0, d, r, hy + r, r);
    for (const b of [-hy, hy]) { for (const d of [-hz, hz]) put(0, b, d, hx + r, r, r); for (const a of [-hx, hx]) put(a, b, 0, r, r, hz + r); }
  }
  function firm(i, P) {
    const f = st.firms[i], me = i === 0, phi = i * 45 * R, so = Math.sin(phi), co = Math.cos(phi), X = (u, v) => u * co + v * so, Z = (u, v) => -u * so + v * co, wall = me ? P.mine : P.plaster, cr = me ? P.mine : P.crate, face = st.cam.az * R, fs = Math.sin(face), fc = Math.cos(face), n = f.seen = { bays: 0, wire: 0, floors: 0, lamps: 0, yard: 0, sold: 0, text: '' };
    // Цех: пролёты рядами, фонарями к зрителю
    { const k0 = st.bay.v, COLS = Math.max(4, Math.floor(4 / k0 + .02)), BW = 4.08 / COLS, BD = .86 * k0, a = f.cap.v / BAY, b = f.next.v / BAY, best = me && st.best && st.best.cap != null ? st.best.cap / BAY : null, solid = best == null ? Math.min(a, b) : a, all = best == null ? Math.max(a, b) : best, rel = phi - AZ * R, toC = [-Math.sin(rel), Math.cos(rel)], g = DIRS.map((d, k) => ({ k, w: d[0] * toC[0] + d[1] * toC[1] })).sort((p, q) => q.w - p.w)[0].k, ghost = all > a + .004 ? me ? P.mine : P.plaster : P.post; n.bays = solid; n.wire = all - solid;
      for (let k = 0; k < Math.ceil(Math.max(all, solid) - 1e-6); k++) {
        const row = Math.floor(k / COLS), col = k % COLS, s1 = clamp(solid - k, 0, 1), s2 = clamp(all - k, 0, 1), v = V0 + (row + .5) * BD, uL = (col - COLS / 2) * BW;
        if (s1 > .01) {
          const gr = sm(0, .35, s1), H = HI * gr, W = SAW * gr, hw = BW * s1 / 2, hd = BD / 2, u = uL + hw, d = DIRS[g], un = g % 2 === 1, hx = un ? hd : hw, hz = un ? hw : hd;
          box(X(u, v), Y0 + H / 2, Z(u, v), hx - .004, H / 2, hz - .004, phi + d[2], .035, wall, 0, 0, W);
          const pane = (dk, y, hh, hl, off, glow) => { const q = DIRS[dk], w = dk % 2 === 1, dist = (w ? hw : hd) + .006, uu = u + q[0] * dist + (w ? 0 : off), vv = v + q[1] * dist + (w ? off : 0); box(X(uu, vv), Y0 + y, Z(uu, vv), hl, hh, .016, phi + q[2], .008, P.glass, glow); };
          if (gr > .6) {
            pane(g, H - W / 2 - .01, W / 2 - .075, hx - .1 * k0, 0, .5 + .5 * rnd(i * 31 + k, 3));
            const free = dk => dk === 0 ? solid - (k + COLS) < .5 : dk === 2 ? row === 0 : dk === 1 ? (col === COLS - 1 || solid - (k + 1) < .4) : col === 0;
            for (let dk = 0; dk < 4; dk++) if (free(dk)) { const L = dk % 2 === 1 ? hd : hw; if (L > .2) for (const e of [-1, 1]) pane(dk, .5, .19, L / 2 - .1 * k0, e * L / 2, rnd(i * 17 + k * 3 + e, dk) > .28 ? .45 + .55 * rnd(k + e * 5, i + dk) : .08); }
          }
        }
        if (s2 - s1 > .012) { const w = BW * (s2 - s1) / 2, u = uL + BW * s1 + w; wire(X(u, v), Y0 + HI / 2 - .06, Z(u, v), Math.max(.01, w - .03), HI / 2 - .06, BD / 2 - .03, phi, ghost, me ? .9 : .45); }
      }
      if (best != null && best < a - .02) for (let k = Math.floor(best); k < Math.ceil(a - 1e-6); k++) { const row = Math.floor(k / COLS), v = V0 + (row + .5) * BD, u = (k % COLS - COLS / 2 + .5) * BW; wire(X(u, v), Y0 + HI / 2 + .03, Z(u, v), BW / 2 + .02, HI / 2 + .03, BD / 2 + .02, phi, P.post); } // лучший ход меньше вашего
      const hv = Math.max(1, solid / COLS) * BD / 2; halls[i * 4] = X(0, V0 + hv); halls[i * 4 + 1] = Z(0, V0 + hv); halls[i * 4 + 2] = 2.04; halls[i * 4 + 3] = hv; rots[i * 2] = so; rots[i * 2 + 1] = co; }
    // Двор: товар
    { const q = clamp(f.yard.v / CRATE, 0, YARD.length); n.yard = q; for (let k = 0; k < Math.ceil(q - 1e-6); k++) { const y = YARD[k], s = sm(0, 1, clamp(q - k, 0, 1)), h = CR / 2 * s; box(X(y.u, y.v), Y0 + y.l * CR + h, Z(y.u, y.v), h, h, h, phi + (rnd(k, i) - .5) * .1, .022, cr); } }
    // Табличка на столбах. Переворот: лицо уходит ребром, с другой стороны приходит новое
    if (f.h.v > .02) { const S = st.sign, flip = f.flip.v % 1, turn = flip < .5 ? flip * PI : (flip - 1) * PI, cell = i * 2 + (Math.floor(f.flip.v + .5) & 1), yaw = face + turn, [hw, hh] = half(S, st.card.v), v = V0 + 1.1, x = X(0, v), z = Z(0, v), base = Y0 + .9, y = Y0 + .5 + f.h.v + hh, ys = Math.sin(yaw), yc = Math.cos(yaw), t = .032 * Math.max(1, S * .8); n.text = f.text[Math.floor(f.flip.v + .5) & 1];
      for (const e of [-1, 1]) box(x + e * hw * .52 * yc, (y - hh + base) / 2, z - e * hw * .52 * ys, t, Math.max(.01, (y - hh - base) / 2), t, yaw, .008, me ? P.mineD : P.post); box(x, y, z, hw, hh, .055, yaw, .035, me ? P.mine : P.plaster, me ? .16 : .2, 0, 0, 0, n.text ? cell : -1); }
    // Башня: НИОКР с начала партии, контур сверху: что добавит этот период
    { const u = -3.18, v = 9.5, x = X(u, v), z = Z(u, v), fl = f.lab.v / FLOOR, fh = st.floor.v, w = .5; n.floors = fl; box(x, Y0 + .05, z, w + .07, .05, w + .07, phi, .02, wall); for (let k = 0; k < Math.ceil(fl - 1e-6); k++) { const p = clamp(fl - k, 0, 1), y = Y0 + .1 + k * fh, t = Math.min(.042, fh * .15); box(x, y + fh * p * .4, z, w - .05, fh * p * .42, w - .05, phi, .01, P.glass, rnd(i * 7 + k, 9) > .3 ? .16 + .5 * rnd(k, i + 3) : .03); box(x, y + fh * p - t * p, z, w, t * p, w, phi, .012, wall); }
      const goal = me && st.best && st.best.lab != null ? st.best.lab : f.labNext.v, d = (goal - f.lab.v) / FLOOR; if (Math.abs(d) > .03) wire(x, Y0 + .1 + (fl + d / 2) * fh, z, w + (d < 0 ? .06 : -.02), Math.max(.02, Math.abs(d) * fh / 2), w + (d < 0 ? .06 : -.02), phi, d > 0 ? me ? P.mine : P.plaster : P.post, me ? .9 : .45); }
    // Щит: лампа $1 000 маркетинга
    { const u = -3.72, v = 11.55, x = X(u, v), z = Z(u, v), hw = .98, hh = .5, y = Y0 + .42 + hh, q = f.mkt.v / LAMP, best = me && st.best && st.best.mkt != null ? st.best.mkt / LAMP : null; n.lamps = q; for (const e of [-1, 1]) box(x + e * .7 * fc, Y0 + .22, z - e * .7 * fs, .035, .24, .035, face, .008, P.post); box(x, y, z, hw, hh, .06, face, .03, me ? P.mineD : P.belt);
      for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) { const k = r * 10 + c, on = clamp(q - k, 0, 1), want = best != null && best - k > .5 !== on > .5, lx = (c - 4.5) * .182, ly = (2 - r) * .178, s = .062 + .012 * Math.max(on, want ? 1 : 0); box(x + lx * fc + .07 * fs, y + ly, z - lx * fs + .07 * fc, s, s, .03, face, .025, want ? P.mine : mix3(P.belt, P.plaster, .12 + .6 * on), 0, want ? -1.6 : on); } }
    // Лента к площади: чем больше продажи, тем плотнее поток
    { const v1 = V0 + .02, v2 = 3.95, y1 = Y0 + .98, y2 = .36, L = (v1 - v2) / 2, vm = (v1 + v2) / 2, ym = (y1 + y2) / 2, dy = y1 - y2; box(X(0, vm), ym, Z(0, vm), .47, .035, L, phi, .012, P.belt, 0, 0, 0, dy); for (const e of [-1, 1]) box(X(e * .49, vm), ym + .045, Z(e * .49, vm), .028, .075, L, phi, .012, wall, 0, 0, 0, dy); for (const q of [.2, .62]) { const v = mix(v1, v2, q), y = mix(y1, y2, q); for (const e of [-1, 1]) box(X(e * .4, v), y / 2, Z(e * .4, v), .03, y / 2, .03, phi, .006, P.post); }
      const nn = Math.min(20, f.sold.v / 125); if (nn > .05) for (let lane = 0; lane < 2; lane++) { const pitch = 2 / nn, off = ((st.roll + lane * .5 + i * .37) % 1 + 1) % 1; for (let k = 0; k < 24; k++) { const s = (k + off) * pitch; if (s > 1) break; const e = sm(0, .07, s) * sm(1, .93, s), h = CR / 2 * e, v = mix(v1, v2, s), y = mix(y1, y2, s) + .035; box(X((lane - .5) * .42, v), y + h + .01, Z((lane - .5) * .42, v), h, h, h, phi + (rnd(k + lane * 9, i) - .5) * .12, .022, cr, 0, 0, 0, dy * e * CR / (2 * L)); } } }
    // Площадь: проданное, 9 ящиков в слое. Контур сверху: заказы, на которые не хватило товара
    { const q = clamp(f.sold.v / CRATE, 0, 260), p = CR + .012; n.sold = q; for (let k = 0; k < Math.ceil(q - 1e-6); k++) { const l = Math.floor(k / 9), m = k % 9, s = sm(0, 1, clamp(q - k, 0, 1)), h = CR / 2 * s, u = ((m % 3) - 1) * p, v = RING + (Math.floor(m / 3) - 1) * p; box(X(u, v), .17 + l * CR + h, Z(u, v), h, h, h, phi + (rnd(k, i + 40) - .5) * .07, .022, cr); }
      const lost = Math.min(4, f.lost.v / CRATE / 9 * CR); if (lost > .04) { const y = .17 + Math.ceil(q / 9) * CR; wire(X(0, RING), y + lost / 2 + .03, Z(0, RING), CR * 1.5, lost / 2, CR * 1.5, phi, me ? P.mine : P.post); } }
  }
  const build = P => { cnt = 0; for (let i = 0; i < 8; i++) firm(i, P); return cnt; };

  // --- Неподвижная часть: основание, участки, площадь, стол ------------------
  const oct = (a, r) => { const c = a / Math.cos(PI / 8); return round(Array.from({ length: 8 }, (_, k) => { const t = (k + .5) * PI / 4; return [Math.sin(t) * c, Math.cos(t) * c]; }), r); };
  function round(p, r, n = 5) { const o = [], m = p.length; for (let k = 0; k < m; k++) { const A = p[(k + m - 1) % m], B = p[k], C = p[(k + 1) % m], d1 = Math.hypot(A[0] - B[0], A[1] - B[1]), d2 = Math.hypot(C[0] - B[0], C[1] - B[1]), p1 = [B[0] + (A[0] - B[0]) / d1 * r, B[1] + (A[1] - B[1]) / d1 * r], p2 = [B[0] + (C[0] - B[0]) / d2 * r, B[1] + (C[1] - B[1]) / d2 * r]; for (let j = 0; j <= n; j++) { const t = j / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; o.push([a * p1[0] + b * B[0] + c * p2[0], a * p1[1] + b * B[1] + c * p2[1]]); } } return o; }
  function mesh() {
    const V = [], push = (p, n, k) => V.push(...p, ...n, k), tri = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], d = g[0] * (a[3] + b[3] + c[3]) + g[1] * (a[4] + b[4] + c[4]) + g[2] * (a[5] + b[5] + c[5]); for (const q of d >= 0 ? [a, b, c] : [a, c, b]) V.push(...q); };
    function slab(p, y0, y1, b, kt, ks) {
      const m = p.length, cx = p.reduce((s, q) => s + q[0], 0) / m, cz = p.reduce((s, q) => s + q[1], 0) / m, E = p.map((q, k) => { const w = p[(k + 1) % m]; let n = [w[1] - q[1], q[0] - w[0]]; const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l]; if (n[0] * (q[0] - cx) + n[1] * (q[1] - cz) < 0) n = [-n[0], -n[1]]; return n; });
      const Q = p.map((q, k) => { const a = E[(k + m - 1) % m], c = E[k], d = 1 + a[0] * c[0] + a[1] * c[1], n = [(a[0] + c[0]) / d, (a[1] + c[1]) / d], l = Math.hypot(...n); return { q, i: [q[0] - n[0] * b, q[1] - n[1] * b], n: [n[0] / l, 0, n[1] / l] }; });
      for (let k = 0; k < m; k++) { const A = Q[k], B = Q[(k + 1) % m], v = (q, y, n, kd) => [q[0], y, q[1], ...n, kd], U = [0, 1, 0];
        const a0 = v(A.q, y0, A.n, ks), b0 = v(B.q, y0, B.n, ks), a1 = v(A.q, y1 - b, A.n, ks), b1 = v(B.q, y1 - b, B.n, ks); tri(a0, b0, b1); tri(a0, b1, a1);
        const a2 = v(A.q, y1 - b, A.n, kt), b2 = v(B.q, y1 - b, B.n, kt), a3 = v(A.i, y1, U, kt), b3 = v(B.i, y1, U, kt); tri(a2, b2, b3); tri(a2, b3, a3); tri([cx, y1, cz, ...U, kt], a3, b3); }
    }
    slab(oct(13.15, .5), TABLE, 0, .07, 1, 2); slab(oct(4.15, .3), 0, .16, .05, 4, 4);
    for (let i = 0; i < 8; i++) { const f = i * 45 * R, s = Math.sin(f), c = Math.cos(f), g = .12, T = Math.tan(PI / 8), w = v => v * T - g / Math.cos(PI / 8), p = [[-w(4.5), 4.5], [w(4.5), 4.5], [w(12.8), 12.8], [-w(12.8), 12.8]].map(([u, v]) => [u * c + v * s, -u * s + v * c]); slab(round(p, .26), 0, Y0, .045, 3, 3); }
    const model = V.length / 7, U = [0, 1, 0], S = 160; for (const [x, z] of [[-S, -S], [-S, S], [S, S], [-S, -S], [S, S], [S, -S]]) push([x, TABLE, z], U, 5);
    return { data: new Float32Array(V), model, all: V.length / 7 };
  }

  // --- Матрицы ----------------------------------------------------------------
  const M4 = (X, Y, Z, ox, oy, oz) => new Float32Array([X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, ox, oy, oz, 1]), sc = (v, k) => [v[0] * k, v[1] * k, v[2] * k], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => sc(a, 1 / Math.hypot(...a));
  function axes(c) { const a = c.az * R, e = c.el * R; return { R: [Math.cos(a), 0, -Math.sin(a)], U: [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)], F: [-Math.sin(a) * Math.cos(e), -Math.sin(e), -Math.cos(a) * Math.cos(e)] }; }
  let W = 1, H = 1; // размер холста в точках CSS
  function view(c, jx = 0, jy = 0, lx = 0, ly = 0) { const A = axes(c), T = [c.tx, c.ty, c.tz], kx = 2 * c.s / W, ky = 2 * c.s / H, X = sc(add(A.R, sc(A.F, lx)), kx), Y = sc(add(A.U, sc(A.F, ly)), ky), Z = sc(A.F, 1 / 170); /* глубина с запасом: на высоком экране стол уходит далеко к зрителю */ return M4(X, Y, Z, -dot(X, T) + 2 * c.cx / W - 1 + jx - lx * c.foc * kx, -dot(Y, T) + 1 - 2 * c.cy / H + jy - ly * c.foc * ky, -dot(Z, T)); }
  const project = (x, y, z) => { const c = st.cam, A = axes(c), p = [x - c.tx, y - c.ty, z - c.tz]; return [c.cx + dot(p, A.R) * c.s, c.cy - dot(p, A.U) * c.s]; };
  const place = (i, u, y, v) => { const f = i * 45 * R; return project(u * Math.cos(f) + v * Math.sin(f), y, -u * Math.sin(f) + v * Math.cos(f)); };
  const LZ = 24, LE = 17.2; // свет: глубина и охват
  function light(L) { const up = Math.abs(L[1]) > .98 ? [0, 0, 1] : [0, 1, 0], X = norm(cross(up, L)), Y = cross(L, X); return M4(sc(X, 1 / LE), sc(Y, 1 / LE), sc(L, -1 / LZ), 0, 0, 0); }
  const sunDir = (P, az) => { const a = (az + P.rel) * R, e = P.el * R; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };

  // --- Шейдеры ------------------------------------------------------------------
  const VB = `layout(location=0) in vec3 aS;layout(location=1) in vec3 aN;layout(location=2) in vec4 i0;layout(location=3) in vec4 i1;layout(location=4) in vec4 i2;layout(location=5) in vec4 i3;
void main(){vec3 h=i1.xyz;float r=min(i1.w,min(h.x,min(h.y,h.z))*.96);vec3 q=aS*(h-(1.-abs(aN))*r),n=aN;
if(aS.y>0.&&i3.y!=0.){q.y-=i3.y*(.5-.5*q.z/h.z);if(aN.y>.5)n=normalize(vec3(0.,1.,-i3.y/(2.*h.z)));}
if(i3.z!=0.){q.y+=i3.z*q.z/(2.*h.z);if(abs(aN.y)>.5)n=normalize(vec3(0.,aN.y,-aN.y*i3.z/(2.*h.z)));}
float c=cos(i0.w),s=sin(i0.w);vP=vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c)+i0.xyz;vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);vC=i2.rgb;vG=vec2(i2.w,i3.x);vT=vec3(aS.xy*.5+.5,aN.z);vK=0;vI=int(i3.w+.5*sign(i3.w));gl_Position=uVP*vec4(vP,1.);}`;
  const VM = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in float aK;
void main(){vP=aP;vN=aN;vC=vec3(1.);vG=vec2(0.);vT=vec3(0.);vK=int(aK+.5);vI=-1;gl_Position=uVP*vec4(aP,1.);}`;
  const VH = `#version 300 es
precision highp float;uniform mat4 uVP;out vec3 vP,vN,vC,vT;out vec2 vG;flat out int vK,vI;
`;
  const FD = `#version 300 es
precision mediump float;void main(){}`;
  const FHT = `#version 300 es
precision highp float;in vec3 vP;out vec4 o;void main(){o=vec4((vP.y+1.)/11.,0.,0.,1.);}`;
  const FM = lo => `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
in vec3 vP,vN,vC,vT;in vec2 vG;flat in int vK,vI;layout(location=0) out vec4 o;
uniform int uMode;uniform vec3 uL,uSun,uH,uZ,uB,uGN,uGA,uW,uTb,cBase,cPly,cPlyD,cPlot,cPlaza,uInk;uniform float uNight,uPen,uPool,uFog,uEdge;uniform vec3 uFc;uniform mat4 uSM,uKM;
uniform sampler2DShadow tS,tK;uniform highp sampler2D tD,tH,tT;uniform vec4 uHl[8];uniform vec2 uRt[8];
const vec2 PD[16]=vec2[](vec2(-.94,-.1),vec2(.94,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.91,.46),vec2(-.81,-.88),vec2(-.38,.27),vec2(.97,.76),vec2(.44,-.98),vec2(.54,-.47),vec2(-.26,-.42),vec2(.79,.19),vec2(-.24,.99),vec2(-.81,.91),vec2(.2,.78),vec2(.14,-.14));
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h2(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float sunV(vec3 P,vec3 N){vec3 c=(uSM*vec4(P+N*.035,1.)).xyz*.5+.5;c.z-=.0007;if(uMode==1)return texture(tS,c);
float a=ign(gl_FragCoord.xy)*6.2832,s=sin(a),k=cos(a),zb=0.,nb=0.;mat2 m=mat2(k,s,-s,k)*.72;
for(int i=0;i<${lo ? 6 : 10};i++){float d=texture(tD,c.xy+m*PD[i]*uPen*.075).r;if(d<c.z){zb+=d;nb+=1.;}}
if(nb<.5)return 1.;float w=clamp((c.z-zb/nb)*uPen,.0006,.012),v=0.;for(int i=0;i<${lo ? 8 : 16};i++)v+=texture(tS,vec3(c.xy+m*PD[i]*w,c.z));return v/${lo ? '8.' : '16.'};}
float hz(vec3 q,vec2 d,float r,float l){float e=max(0.,textureLod(tH,(q.xz+d*r)/${(2 * HE).toFixed(1)}+.5,l).r*11.-1.-q.y);return e*e/(e*e+r*r);}
float aoF(vec3 P,vec3 N){vec3 q=P+N*.07;float sw=0.,so=0.;for(int k=0;k<${lo ? 6 : 8};k++){float a=(float(k)+.35)*${lo ? '1.0472' : '.785398'};vec2 d=vec2(cos(a),sin(a));float w=max(0.,N.y*.7+dot(N.xz,d));if(w<=0.)continue;
float t=max(max(hz(q,d,.2,.5),hz(q,d,.55,1.6)),max(hz(q,d,1.4,2.8),hz(q,d,3.2,4.)));so+=w*t;sw+=w;}return 1.-so/max(sw,.001);}
vec3 enc(vec3 x){x=1.-exp(-x);return mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));}
void main(){vec3 N=normalize(vN),P=vP,A=vC;float ink=0.;bool tb=vK==5;
if(vK==1)A=cBase;else if(vK==2){float y=(P.y+.95)/.95*7.,f=fract(y),w=h2(floor(vec3(atan(P.x,P.z)*22.,y,1.)));A=mix(cPly,cPlyD,step(1.,mod(floor(y),2.))*.75+.18*w);A*=.82+.18*smoothstep(0.,.16,f)*smoothstep(1.,.84,f);}else if(vK==3)A=cPlot;else if(vK==4)A=cPlaza;else if(tb)A=uTb;
if(vI>=0&&vT.z>.97){vec2 uv=vec2(vT.x,1.-vT.y);ink=texture(tT,(vec2(float(vI%4),float(vI/4))+uv)*vec2(.25,.25)).r;A=mix(A,vI<2?vec3(.93,.92,.89):uInk,ink);vec2 e=min(vT.xy,1.-vT.xy)/max(fwidth(vT.xy),1e-5);float b=1.-smoothstep(uEdge*.6,uEdge*1.5,min(e.x,e.y));A=mix(A,vI<2?cPlyD*.22:uInk*2.4,b*.85);ink=max(ink,b);}
if(!tb)A*=.985+.03*h2(floor(P*38.));float far=tb?smoothstep(14.2,17.4,length(P.xz)):0.;
float nl=max(dot(N,uL),0.),sv=nl>0.?mix(sunV(P,N),1.,far):0.,ao=uMode==1?1.:aoF(P,N);vec3 E=uSun*nl*sv;
float y=N.y;vec3 sky=uH*(.5+.5*y)+(uZ-uH)*(.2122+.3333*y+.1212*y*y);
if(uMode==1){float k=max(dot(N,uW),0.);if(k>0.){vec3 c=(uKM*vec4(P+N*.05,1.)).xyz*.5+.5;c.z-=.0012;ao=texture(tK,c);E+=2.*k*mix(uH,uZ,uW.y)*ao;}}else E+=sky*ao;
if(!tb)E+=uB*(1.-.62*y)*(.35+.65*ao);
vec3 c=A*E;
if(uNight>.001){float sp=0.;for(int i=0;i<8;i++){vec2 d=P.xz-uHl[i].xy,r=uRt[i],l=vec2(d.x*r.y-d.y*r.x,d.x*r.x+d.y*r.y);float s=length(max(abs(l)-uHl[i].zw,0.));sp+=smoothstep(.0,.08,s)*exp(-s*2.1);}
if(!tb)c+=A*uGN*uNight*sp*.62*(.3+.7*max(N.y,0.))*(1.-smoothstep(.1,1.5,P.y));}
if(tb)c*=1.+uPool*exp(-dot(P.xz,P.xz)/330.);
c+=uGN*vG.x*uNight+max(vG.y,0.)*uGA+max(-vG.y,0.)*A*mix(.5,1.5,uNight);if(vI>=0)c=mix(c,A*(vI<2?vec3(1.05):mix(vec3(1.35),vec3(1.62,1.5,1.32),uNight)),vT.z>.5?.8:.0);
if(uFog>.001){float r=length(P.xz),n=sin(P.x*.31+1.7)*sin(P.z*.27+.6)+.5*sin(P.x*.63-P.z*.51);float f=uFog*(1.-smoothstep(.1,3.4,P.y+n*.35))*(.72+.2*n)*(1.-smoothstep(12.,19.,r));c=mix(c,uFc,clamp(f,0.,.92));}
o=vec4(uMode==1?c:enc(c),1.);}`;
  const VQ = `#version 300 es
precision highp float;out vec2 u;void main(){u=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(u*2.-1.,0.,1.);}`;
  const FA = `#version 300 es
precision highp float;in vec2 u;uniform highp sampler2D t;out vec4 o;void main(){o=vec4(min(texture(t,u).rgb,vec3(8.)),1.);}`;
  const FC = `#version 300 es
precision highp float;in vec2 u;uniform highp sampler2D tF,tA,tB;uniform float uK,uN,uGl,uFd,uWk;uniform vec4 uWn;uniform vec2 uWs;uniform vec3 uBg;out vec4 o;
vec3 enc(vec3 x){x=1.-exp(-x);return mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));}
float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 a=texture(tF,u).rgb;if(uK>0.)a=mix(a,enc(texture(tA,u).rgb/uN),uK);a+=(1.-a)*texture(tB,u).rgb*uGl;if(uFd>0.)a=mix(uBg,a,smoothstep(0.,uFd,u.y));if(uWk>0.){vec2 p=vec2(u.x,1.-u.y),q=smoothstep(uWn.xy-uWs,uWn.xy+uWs,p)*(1.-smoothstep(uWn.zw-uWs,uWn.zw+uWs,p));a=mix(uBg,a,mix(1.,q.x*q.y,uWk));}a+=(r(gl_FragCoord.xy)+r(gl_FragCoord.xy+7.7)-1.)/255.;o=vec4(a,1.);}`;

  const FB = `#version 300 es
precision highp float;in vec2 u;uniform highp sampler2D t;uniform vec2 uD;out vec4 o;
void main(){if(uD.x==0.&&uD.y==0.){vec2 e=1.5/vec2(textureSize(t,0));vec3 c=(texture(t,u+e).rgb+texture(t,u-e).rgb+texture(t,u+vec2(e.x,-e.y)).rgb+texture(t,u+vec2(-e.x,e.y)).rgb)*.25;float w=smoothstep(.06,.34,c.r-c.b)*smoothstep(.62,.9,c.r)*smoothstep(.3,.5,c.g);o=vec4(c*w,1.);return;}
vec3 c=texture(t,u).rgb*.2;float s=.2;for(int i=1;i<7;i++){float w=.2*exp(-float(i*i)*.075);c+=(texture(t,u+uD*float(i)).rgb+texture(t,u-uD*float(i)).rgb)*w;s+=2.*w;}o=vec4(c/s,1.);}`;


  // --- Видеокарта -----------------------------------------------------------------
  let gl = null, cv, box0, G = null, raf = 0, last = 0, want = 64, ns = 0, dpr = 1, lo = false, level = 0, slowN = 0, dirty = true, warm = false, P = null, tweens = [], jobs = [], man = false, soft = false, shotK = 'desk', el0 = null, front = 0, names = null, tags = {}, R0 = null;
  const HQ = /[?&]hq\b/.test(location.search);
  function prog(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'шейдер'); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  const pick2 = n => { for (const k of n) gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); };
  function setup() {
    G = {}; G.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    G.pB = [prog(VH + VB, FD), prog(VH + VB, FHT), prog(VH + VB, FM(lo))]; G.pM = [prog(VH + VM, FD), prog(VH + VM, FHT), prog(VH + VM, FM(lo))]; G.pA = prog(VQ, FA); G.pC = prog(VQ, FC); G.pG = prog(VQ, FB);
    // Брус с фаской: 24 вершины, 44 треугольника. Нормали на фаске плавно идут от грани к грани
    const v = [], ix = [], C = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { C.push([x, y, z]); for (let a = 0; a < 3; a++) { const n = [0, 0, 0]; n[a] = [x, y, z][a]; v.push(x, y, z, ...n); } }
    const pos = k => { const s = v.slice(k * 6, k * 6 + 3), n = v.slice(k * 6 + 3, k * 6 + 6); return s.map((q, a) => q * (n[a] ? 1 : .7)); }, T = (a, b, c) => { const A = pos(a), B = pos(b), D = pos(c), g = cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [D[0] - A[0], D[1] - A[1], D[2] - A[2]]); dot(g, add(add(A, B), D)) >= 0 ? ix.push(a, b, c) : ix.push(a, c, b); }, id = (s, a) => C.findIndex(c => c[0] === s[0] && c[1] === s[1] && c[2] === s[2]) * 3 + a, S2 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const q = S2.map(([p, r]) => { const c = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = r; return id(c, a); }); T(q[0], q[1], q[2]); T(q[0], q[2], q[3]); }
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, e = (a + 2) % 3; for (const s of [-1, 1]) for (const r of [-1, 1]) { const m = w => { const c = [0, 0, 0]; c[a] = s; c[b] = r; c[e] = w; return c; }, p0 = id(m(-1), a), p1 = id(m(1), a), q0 = id(m(-1), b), q1 = id(m(1), b); T(p0, p1, q1); T(p0, q1, q0); } }
    for (const c of C) T(id(c, 0), id(c, 1), id(c, 2));
    G.vb = gl.createVertexArray(); gl.bindVertexArray(G.vb); const b0 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b0); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    G.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.ib); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, F * 4, k * 16); gl.vertexAttribDivisor(2 + k, 1); }
    const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); G.ni = ix.length;
    const m = mesh(); G.vm = gl.createVertexArray(); gl.bindVertexArray(G.vm); const b1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b1); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 28, o); }); G.nm = m.model; G.na = m.all; gl.bindVertexArray(null); G.ve = gl.createVertexArray();
    const depth = n => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { t, f, n }; };
    G.sun = depth(lo ? 1536 : 2048); G.sky = depth(lo ? 768 : 1024);
    const samp = (cmp, f) => { const s = gl.createSampler(); gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (cmp) { gl.samplerParameteri(s, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(s, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return s; }; G.sc = samp(true, gl.LINEAR); G.sn = samp(false, gl.NEAREST);
    { const n = 512, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, n, n); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(), d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, n, n); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); G.ht = { t, f, n }; }
    // Надписи на табличках: у каждой фирмы две стороны, ячейки 256×128
    G.txt = document.createElement('canvas'); G.txt.width = 1024; G.txt.height = 512; G.tx = G.txt.getContext('2d'); G.tt = gl.createTexture(); G.cell = Array(16).fill(null); G.fresh = true;
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); G.w = 0; dirty = true;
  }
  function label(k, s, px, w = 500, sq = 0) { const id = s + '/' + sq; if (!gl || G.cell[k] === id) return; G.cell[k] = id; const kx = sq ? 2.4 : 1; const c = G.tx, x = k % 4 * 256, y = (k >> 2) * 128; c.fillStyle = '#000'; c.fillRect(x, y, 256, 128); c.fillStyle = '#fff'; c.font = `${w} condensed ${px}px "Science Gothic", sans-serif`; if ('fontStretch' in c) c.fontStretch = 'condensed'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const m = c.measureText(s), h = m.actualBoundingBoxAscent - m.actualBoundingBoxDescent; c.save(); c.translate(x + 128, y + 64 + h / 2); c.scale(kx, 1); c.fillText(s, 0, 0, 232 / kx); c.restore(); G.fresh = true; }
  // Предел точек по замеру на M4 Pro: кадр движения 3,3-3,9 мс при 2,9 Мп. Уровни снижает сторож в tick
  function size(w = W, h = H) {
    W = Math.max(1, w); H = Math.max(1, h); dpr = Math.min(devicePixelRatio || 1, 2); const cap = lo ? 1.15e6 : 4.5e6;
    dpr *= Math.min(1, Math.sqrt(cap / (W * H * dpr * dpr))) * [1, .78, .6, .48][level];
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr); cv.width = pw; cv.height = ph; dirty = true; ns = 0; if (!gl || !G) return;
    for (const k of ['f0', 'f1', 'f2', 'f3', 'g0', 'g1']) if (G[k]) gl.deleteFramebuffer(G[k]); for (const k of ['t1', 't2', 't3', 'b0', 'b1']) if (G[k]) gl.deleteTexture(G[k]); for (const k of ['r0', 'r1', 'r2']) if (G[k]) gl.deleteRenderbuffer(G[k]);
    const S = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = (f, n) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); n ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, pw, ph) : gl.renderbufferStorage(gl.RENDERBUFFER, f, pw, ph); return r; }, tx = f => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, pw, ph); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }, fb = (c, d, ms) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ms ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); if (d) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); return f; };
    G.r0 = rb(gl.RGBA8, S); G.r1 = rb(gl.DEPTH_COMPONENT24, S); G.f0 = fb(G.r0, G.r1, true); G.t1 = tx(gl.RGBA8); G.f1 = fb(G.t1); G.bw = Math.max(1, pw >> 2); G.bh = Math.max(1, ph >> 2); for (const k of [0, 1]) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, G.bw, G.bh); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); G['b' + k] = t; G['g' + k] = fb(t); }
    if (G.hdr) { G.t2 = tx(gl.RGBA16F); G.r2 = rb(gl.DEPTH_COMPONENT24, 0); G.f2 = fb(G.t2, G.r2); G.t3 = tx(gl.RGBA16F); G.f3 = fb(G.t3); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) G.hdr = false; }
    G.w = pw; G.h = ph; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const draw = (k, vp, set, table) => { for (const [pr, vao, n] of [[G.pM[k], G.vm, 0], [G.pB[k], G.vb, 1]]) { gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u.uVP, false, vp); if (set) set(pr.u); gl.bindVertexArray(vao); if (n) gl.drawElementsInstanced(gl.TRIANGLES, G.ni, gl.UNSIGNED_SHORT, 0, cnt); else gl.drawArrays(gl.TRIANGLES, 0, table ? G.na : G.nm); } };
  function shadow(m, L) { const vp = light(L); gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.n, m.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2); draw(0, vp); gl.disable(gl.POLYGON_OFFSET_FILL); return vp; }
  const bind = (u, t, s = null) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.bindSampler(u, s); };
  const INK = lin('#0d151d'), GN = [2.1, .84, .22], GA = [1.8, 1.28, .74]; let SM = null;
  function shade(u, mode, L, SMv, KMv, w) {
    gl.uniform1i(u.uMode, mode); gl.uniform3fv(u.uL, L); gl.uniform3fv(u.uSun, P.sun); gl.uniform3fv(u.uH, P.H); gl.uniform3fv(u.uZ, P.Z); gl.uniform3fv(u.uB, P.bounce); gl.uniform3fv(u.uGN, GN); gl.uniform3fv(u.uGA, sc(GA, mix(.62, 1, st.night))); gl.uniform3fv(u.uW, w || [0, 1, 0]); gl.uniform1f(u.uNight, st.night); gl.uniform1f(u.uPen, 2 * LZ * Math.tan(P.soft * R) / (2 * LE)); gl.uniform1f(u.uPool, P.pool); gl.uniform1f(u.uEdge, 1.1 * dpr); gl.uniform1f(u.uFog, st.fog.v); gl.uniform3fv(u.uFc, P.fog); gl.uniform3fv(u.uInk, INK);
    const up = add(sc(P.sun, L[1]), add(P.H, sc([P.Z[0] - P.H[0], P.Z[1] - P.H[1], P.Z[2] - P.H[2]], 2 / 3))); gl.uniform3fv(u.uTb, P.bg.map((c, k) => -Math.log(1 - c) / up[k]));
    gl.uniform3fv(u.cBase, P.base); gl.uniform3fv(u.cPly, P.ply); gl.uniform3fv(u.cPlyD, P.plyD); gl.uniform3fv(u.cPlot, P.plot); gl.uniform3fv(u.cPlaza, P.plaza);
    gl.uniformMatrix4fv(u.uSM, false, SMv); gl.uniformMatrix4fv(u.uKM, false, KMv || SMv); gl.uniform4fv(u.uHl, halls); gl.uniform2fv(u.uRt, rots); gl.uniform1i(u.tS, 0); gl.uniform1i(u.tD, 1); gl.uniform1i(u.tK, 2); gl.uniform1i(u.tH, 3); gl.uniform1i(u.tT, 4);
  }
  const tex = () => { bind(0, G.sun.t, G.sc); bind(1, G.sun.t, G.sn); bind(2, G.sky.t, G.sc); bind(3, G.ht.t); bind(4, G.tt); };
  function upload() {
    build(P); gl.bindBuffer(gl.ARRAY_BUFFER, G.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, cnt * F));
    if (G.fresh) { G.fresh = false; bind(4, G.tt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, G.txt); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
  }
  function fast() {
    P = look(st.night); upload(); const L = sunDir(P, st.cam.az); for (let k = 0; k < 5; k++) bind(k, null);
    SM = shadow(G.sun, L);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.ht.f); gl.viewport(0, 0, G.ht.n, G.ht.n); gl.clearColor((TABLE + 1) / 11, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.frontFace(gl.CW); draw(1, M4([1 / HE, 0, 0], [0, 0, 1 / HE], [0, -1 / 14, 0], 0, 0, 0)); gl.frontFace(gl.CCW); bind(3, G.ht.t); gl.generateMipmap(gl.TEXTURE_2D);
    tex(); gl.bindFramebuffer(gl.FRAMEBUFFER, G.f0); gl.viewport(0, 0, G.w, G.h); gl.clear(gl.DEPTH_BUFFER_BIT); draw(2, view(st.cam), u => shade(u, 0, L, SM), true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, G.f0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, G.f1); gl.blitFramebuffer(0, 0, G.w, G.h, 0, 0, G.w, G.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); ns = 0; if (st.night > .02) halo(); put(0);
  }
  function halo() { const s = dpr * st.cam.s / 34 / 4, pass = (f, t, x, y) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (let q = 0; q < 5; q++) bind(q, null); bind(0, t); gl.uniform2f(G.pG.u.uD, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); }; gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, G.bw, G.bh); gl.useProgram(G.pG.p); gl.uniform1i(G.pG.u.t, 0); gl.bindVertexArray(G.ve); pass(G.g0, G.t1, 0, 0); for (const r of [1.1 * s, 2.6 * s]) { pass(G.g1, G.b0, r / G.bw, 0); pass(G.g0, G.b1, 0, r / G.bh); } gl.enable(gl.DEPTH_TEST); }
  function put(k) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, G.w, G.h); gl.disable(gl.DEPTH_TEST); gl.useProgram(G.pC.p); for (let q = 0; q < 5; q++) bind(q, null); bind(0, G.t1); if (k > 0) bind(1, G.t3); bind(2, G.b0); gl.uniform1i(G.pC.u.tB, 2); gl.uniform1f(G.pC.u.uGl, st.night > .02 ? .85 * st.night : 0); gl.uniform1f(G.pC.u.uFd, st.edge || 0); gl.uniform1f(G.pC.u.uWk, st.win); if (st.win > 0) { const b = st.box; gl.uniform4f(G.pC.u.uWn, b.x / W, b.y / H, (b.x + b.w) / W, (b.y + b.h) / H); gl.uniform2f(G.pC.u.uWs, 34 / W, 34 / H); } gl.uniform3fv(G.pC.u.uBg, P.bg.map(x => x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055)); gl.uniform1i(G.pC.u.tF, 0); gl.uniform1i(G.pC.u.tA, 1); gl.uniform1f(G.pC.u.uK, k); gl.uniform1f(G.pC.u.uN, Math.max(1, ns)); gl.bindVertexArray(G.ve); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); }
  function refine() { // один шаг накопления
    const j = ns + 1, h = (a, o = .5) => (o + j * a) % 1, L = sunDir(P, st.cam.az); let r1 = Math.sqrt(h(.7548776662)), a1 = h(.5698402910) * 2 * PI; const t = Math.tan(P.soft * R), X = norm(cross([0, 1, 0], L)), Y = cross(L, X), Lj = norm(add(L, add(sc(X, r1 * Math.cos(a1) * t), sc(Y, r1 * Math.sin(a1) * t)))), y = h(.8191725134), f = h(.6710436067) * 2 * PI, q = Math.sqrt(1 - y * y), w = [q * Math.cos(f), Math.max(.02, y), q * Math.sin(f)];
    for (let k = 0; k < 5; k++) bind(k, null); const a = shadow(G.sun, Lj), b = shadow(G.sky, w); tex();
    const c = st.cam, dr = Math.sqrt(h(.2451223338, .1)) * c.lens, da = h(.4311, .3) * 2 * PI; gl.bindFramebuffer(gl.FRAMEBUFFER, G.f2); gl.viewport(0, 0, G.w, G.h); gl.clear(gl.DEPTH_BUFFER_BIT); draw(2, view(c, (h(.7548776662, .2) - .5) * 2 / G.w, (h(.5698402910, .7) - .5) * 2 / G.h, Math.cos(da) * dr, Math.sin(da) * dr), u => shade(u, 1, Lj, a, b, w), true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.f3); if (!ns) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(G.pA.p); for (let q = 0; q < 5; q++) bind(q, null); bind(0, G.t2); gl.uniform1i(G.pA.u.t, 0); gl.bindVertexArray(G.ve); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); ns++; put(sm(want * .22, want * .92, ns));
  }


  // --- Камера: вписываем остров с подписями в пустой блок на странице --------------------
  const SHOT = { home: { da: -14, el: 22, lens: .009, foc: -7 }, setup: { da: -14, el: 33, lens: .005, foc: -5 }, desk: { da: 0, el: 32, lens: .003, foc: -4, names: 1 }, done: { da: 0, el: 26, lens: .004, foc: -5, names: 1 }, firm: { da: 8, el: 30, lens: .006, foc: -8, zoom: 1.6 }, final: { da: 0, el: 25, lens: .006, foc: -6, names: 1 } };
  const ease = { io: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, soft: t => t * t * t * (t * (6 * t - 15) + 10), turn: t => t * t * (3 - 2 * t) };
  function rect() { const e = el0 && el0.isConnected && el0.offsetWidth ? el0 : null, b = box0.getBoundingClientRect(); if (!e) return { x: 0, y: 0, w: W, h: H }; const r = e.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; }
  function tiny(on) { if (names && names.small !== on) { names.small = on; box0.querySelector('.names').classList.toggle('tiny', on); size8(); } return on; }
  function frame() { // положение камеры для нынешнего кадра
    const S = SHOT[shotK], r = rect(), az = AZ + S.da + front * 45, e = S.el * R, se = Math.sin(e), ce = Math.cos(e), named = S.names && names, small = tiny(r.w < 470), wd = i => named && !small ? names[i].w : named ? 16 : 0, gap = small ? 4 : 11; let s = Math.min(r.w / 28.7, r.h / 17), cx = 0, top = 0, bot = 0, sign = 1, L = 0, Rt = 0, more = 0;
    const pad = named ? small ? 20 : 25 : 2, nh = named ? Math.max(20, names[0].h - 5) : 20; // с номером места имя выше
    for (let n = 0; n < 3; n++) {
      sign = Math.max(1, (shotK === 'home' ? 14 : 18) / (.9 * s)); top = bot = L = Rt = 0;
      for (let k = 0; k < 8; k++) { const a = (22.5 + 45 * k - az) * R, x = 14.1 * Math.sin(a), y = 14.1 * Math.cos(a) * se; top = Math.max(top, -y); bot = Math.max(bot, y + .95 * ce); L = Math.max(L, -x); Rt = Math.max(Rt, x);
        const f = st.firms[k], q = Math.cos((k * 45 - az) * R), hs = f.h.to > .02 ? f.h.to + 2 * half(sign, st.card.to)[1] + .6 : 0; top = Math.max(top, -SIGN * q * se + hs * ce + (named && q < -.2 ? (nh + more) / s : 0), -(9.5 * q + 3.18 * Math.sin((k * 45 - az) * R)) * se + (.5 + Math.max(f.lab.to, f.labNext.to) / FLOOR * st.floor.to) * ce + 6 / s); }
      if (named && !small) { const B = names.map((e, i) => ({ x: Math.sin((i * 45 - az) * R) * SIGN * s, w: e.w, q: Math.cos((i * 45 - az) * R) })).filter(e => e.q < -.25).sort((p, q) => p.x - q.x); more = B.some((e, i) => i && e.x - B[i - 1].x < Math.max(e.w, B[i - 1].w) / 2 + 12) ? nh : 0; }
      const free = r.h - (named ? pad : 4); s = Math.min(free / (top + bot), r.w / (L + Rt));
      if (named) for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const a = -Math.sin((i * 45 - az) * R), b = Math.sin((j * 45 - az) * R); if (a > .5 && b > .5) s = Math.min(s, (r.w - 2 * gap - wd(i) - wd(j)) / (OUT * (a + b))); }
    }
    let l = L * s, rr = Rt * s; if (named) for (let i = 0; i < 8; i++) { const x = Math.sin((i * 45 - az) * R) * OUT * s; if (x < -.5 * OUT * s) l = Math.max(l, -x + gap + wd(i)); if (x > .5 * OUT * s) rr = Math.max(rr, x + gap + wd(i)); }
    cx = r.x + l + (r.w - l - rr) / 2; let cy = r.y + top * s + (r.h - (named ? pad : 4) - (top + bot) * s) / 2;
    if (S.zoom) { const a = (front * 45 - az) * R, up = Math.min(76, r.h * .2); s *= S.zoom; cx = r.x + r.w / 2 - Math.sin(a) * 9 * s * .8; cy = r.y + up + (r.h - up) * .56 - Math.cos(a) * 9 * se * s * .9; st.box = { x: r.x + 6, y: r.y + up, w: r.w - 12, h: r.h - up - 16 }; }
    st.sign = sign; st.rod = Math.max(.017, .5 / s); return { az, el: S.el, s, cx, cy, lens: S.lens, foc: S.foc };
  }
  // Размер карточек зависит от камеры, а камера от высоты карточек: считаем дважды
  function plan(tau) { const c = frame(); if (!vals) return c; scale(tau); return frame(); }
  const turning = () => tweens.some(w => w.turn); let av = null;
  // Заголовок с классом avoid лежит поверх блока макета, имена его обходят
  function shy() { const e = [...document.querySelectorAll('.avoid')].find(x => x.offsetParent), b = e && box0.getBoundingClientRect(), r = e && e.getBoundingClientRect(); av = r && r.width ? { x: r.right - b.left + 10, y0: r.top - b.top, y1: r.bottom - b.top } : null; }
  // spin: полный оборот стола за столько секунд. Пока он идёт, другие вызовы меняют всё, кроме угла
  function shot(k, el, d, spin) {
    if (k) shotK = k; if (el !== undefined) el0 = el; if (!box0) return; shy(); st.spin = 0; const c = plan(calm.matches ? 0 : .2), a = st.cam.az, t = calm.matches ? 0 : d ?? .9; c.az = a + ((c.az - a) % 360 + 540) % 360 - 180;
    if (t && spin) { tween(st.cam, { az: c.az + 360 }, spin, 'turn'); tweens[tweens.length - 1].turn = true; delete c.az; } else if (t && turning()) delete c.az; tween(st.cam, c, t, 'soft'); tween(st, { win: SHOT[shotK].zoom ? 1 : 0 }, t); label8();
  }
  // Размер экрана или блока изменился: ставим сразу, без пролёта
  function fit() { if (!box0) return; const w = box0.clientWidth, h = box0.clientHeight, d = devicePixelRatio; if (!w || !h) return; if (w !== W || h !== H || d !== fit.d) { fit.d = d; size(w, h); } st.edge = h < innerHeight - 8 ? 46 / h : 0; // холст ниже окна: его нижний край растворяется в странице
     shy(); tweens = tweens.filter(t => t.o !== st.cam); const c = plan(0), a = st.cam.az; if (st.spin) c.az = a; Object.assign(st.cam, c); label8(); wake(); }

  // --- Подписи вокруг острова и пометки у вашего завода --------------------------------------
  // Табличка или карточка фирмы i на экране. end: какой она станет, когда всё доедет
  function plate(i, end) { const f = st.firms[i], [hw, hh] = half(st.sign, end ? st.card.to : st.card.v), y = Y0 + .5 + (end ? f.h.to : f.h.v), a = place(i, 0, y + 2 * hh, SIGN), b = place(i, 0, y, SIGN), w = hw * st.cam.s; return { l: a[0] - w, t: a[1], r: a[0] + w, b: b[1] }; }
  // Имя не пересекает ни табличек, ни других имён, ни заголовка. Передние и боковые стоят за краем острова, задние над своей табличкой.
  // Занято: сдвигаем вдоль неё, потом ставим сбоку от неё, потом строкой выше. Выбираем ближайшее свободное, прежнее место держим, чтобы имя не прыгало
  function spots() {
    const c = st.cam, v = rect(), small = names.small, back = [], hit = (p, q, m, mx = m) => p.l < q.r + mx && p.r > q.l - mx && p.t < q.b + m && p.b > q.t - m, busy = st.firms.map((f, i) => i).filter(i => st.firms[i].h.to > .02).map(i => ({ ...plate(i, true), i })); // вплотную к чужой карточке имя читается как её, поэтому от чужих отступ больше
    names.forEach((e, i) => {
      const r = (i * 45 - c.az) * R, k = Math.sin(r), q = Math.cos(r); if (q < -.25) { back.push({ e, i }); return; }
      const a = place(i, 0, TABLE, OUT), x = a[0] + k * (small ? 4 : 11), y = a[1] + (small ? 3 : 6), ax = -50 + 50 * clamp(k * 1.5, -1, 1), ay = q < .3 ? -50 + 50 * Math.max(0, q / .3) : 0, l = x + e.w * ax / 100, t = y + e.h * ay / 100; at(e.el, x, y, ax, ay); busy.push({ l, t: t + 3, r: l + e.w, b: t + e.h - 3 });
    });
    if (av) busy.push({ l: -1e4, t: av.y0, r: av.x - 6, b: av.y1 });
    for (const p of back) { p.own = plate(p.i, true); p.edge = place(p.i, 0, 0, OUT)[1]; p.y = Math.min(p.own.t, p.edge) - 3; } back.sort((p, q) => q.y - p.y);
    for (const { e, i, own, edge, y } of back) {
      const mid = (own.l + own.r) / 2, cw = own.r - own.l, ch = own.b - own.t, C = [], far = (e.w + cw) / 2, box = ([dx, dy]) => ({ l: mid + dx - e.w / 2, r: mid + dx + e.w / 2, t: y + dy - e.h + 3, b: y + dy - 3 });
      for (const [up, cost] of [[0, 0], [3 - e.h, 34], [6 - 2 * e.h, 70]]) for (let k = 0; k <= far - 8; k += 3) for (const g of k ? [1, -1] : [1]) C.push([g * k, up, k + cost]);
      for (const g of [1, -1]) for (const z of [0, .5, 1]) C.push([g * (far + 5), own.t - y + e.h - 3 + z * (ch - e.h + 6), 26 + e.w * .3 + z + (g < 0 ? 6 : 0)]);
      for (const d of C) { const b = box(d); for (const q of busy) if (q.i != null && q.i !== i && b.t < q.b + 60 && b.b > q.b && b.l < q.r && b.r > q.l) { d[2] += 22; break; } } // на чужих столбах имя тоже читается чужим
      const free = d => { const b = box(d); return b.l > Math.min(v.x, 4) && b.r < Math.max(v.x + v.w, W - 4) && b.t > v.y - 8 && !busy.some(q => q.i === i ? hit(b, q, 0) : hit(b, q, 3, q.i == null ? 3 : 18)); }, was = e.at && C.find(d => d[0] === e.at[0] && Math.abs(d[1] - e.at[1]) < 1), best = C.filter(free).sort((p, q) => p[2] - q[2])[0] || C[0], d = was && was[2] < best[2] + 10 && free(was) ? was : best;
      if (e.at && (d[0] !== e.at[0] || Math.abs(d[1] - e.at[1]) > 1)) { e.el.classList.add('hop'); clearTimeout(e.hop); e.hop = setTimeout(() => e.el.classList.remove('hop'), 260); } e.at = d; busy.push(box(d));
      const now = plate(i, false); at(e.el, (now.l + now.r) / 2 + d[0], Math.min(now.t, edge) - 3 + d[1], -50, -100);
    }
  }
  const size8 = () => names.forEach(n => { n.w = n.el.offsetWidth || 90; n.h = n.el.offsetHeight || 24; });
  const at = (e, x, y, ax, ay) => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${ax.toFixed(1)}%,${ay}%)`; };
  function label8() {
    if (marks) mark8();
    const N8 = box0 && box0.querySelector('.names'); if (!N8) return; const on = SHOT[shotK].names && names; N8.classList.toggle('off', !on || turning()); if (on) spots();
    const T = box0.querySelector('.tags'); const tight = rect().w < 640; T.classList.toggle('off', tight || front !== 0 || turning()); if (tight) return; const f = st.firms[0], cols = Math.max(4, Math.floor(4 / st.bay.v + .02)), rows = Math.ceil(Math.max(f.cap.v, f.next.v, st.best?.cap || 0) / BAY / cols - .01);
    const pos = { wire: () => [...place(0, -.6, Y0, V0 + rows * .86 * st.bay.v + .3), -50, 12], yard: () => { const n = Math.min(YARD.length, Math.ceil(f.yard.to / CRATE)); let l = 0; for (let k = 0; k < n; k++) l = Math.max(l, YARD[k].l); return [...place(0, 3.3, Y0 + (l + 1) * CR + .12, 10.7), -38, -108]; }, lab: () => [...place(0, -3.18, .45 + Math.max(f.lab.v, f.labNext.v, st.best?.lab || 0) / FLOOR * st.floor.v, 9.5), -50, -115] };
    const on3 = []; for (const k in pos) { const e = tags[k]; if (!e || e.classList.contains('off')) continue; const [x, y, ax, ay] = pos[k](), w = e.w || (e.w = e.offsetWidth), h = 22; on3.push({ e, x: x + w * ax / 100, y: y + h * ay / 100, w, h }); }
    for (let a = 0; a < on3.length; a++) for (let b = a + 1; b < on3.length; b++) { const p = on3[a], q = on3[b], l = p.x <= q.x ? p : q, r = l === p ? q : p, dx = l.x + l.w + 12 - r.x; if (dx > 0 && Math.abs(p.y - q.y) < 28) { l.x -= dx / 2; r.x += dx / 2; } }
    for (const t of on3) t.e.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px)`;
  }
  function nameList(a, pl) { // подписи: имя и место
    const N8 = box0 && box0.querySelector('.names'); if (!N8) return; if (!a) { names = null; N8.classList.add('off'); return; }
    if (!N8.children.length) N8.innerHTML = '<span></span>'.repeat(8); const key = a.join('|') + '/' + (pl || []).join(); if (names && names.key === key) return;
    const list = [...N8.children].map((el, i) => { el.className = i ? '' : 'me'; el.innerHTML = `<b></b><em></em>`; el.firstChild.textContent = pl ? pl[i] : ''; el.lastChild.textContent = a[i]; el.lastChild.classList.toggle('long', a[i].length > 10); return { el, w: 0, h: 0 }; }); list.key = key; names = list; tiny(rect().w < 470); label8();
  }
  function note(o) { const T = box0 && box0.querySelector('.tags'); if (!T) return; for (const k of ['wire', 'yard', 'lab']) { const v = o && o[k]; if (!tags[k]) { if (!v) continue; tags[k] = document.createElement('span'); T.append(tags[k]); } if (v && tags[k].textContent !== v) { tags[k].textContent = v; tags[k].w = 0; } tags[k].classList.toggle('off', !v); } label8(); }

  // Выноски «Как читать макет»: точка на вещи у вашего участка, линия и подпись. На узком макете только номера
  const ends = { sign: () => [0, Y0 + .5 + st.firms[0].h.v + half(st.sign, st.card.v)[1], SIGN, -70, -84, -30, -16], plant: () => [1.1, Y0 + 1.5, V0 + .9, 96, -6, 42, -26], wire: () => [-.6, Y0 + .3, V0 + Math.ceil(Math.max(st.firms[0].cap.v, st.firms[0].next.v) / BAY / Math.max(4, Math.floor(4 / st.bay.v + .02)) - .01) * .86 * st.bay.v + .1, -28, 62, -12, 30], lab: () => [-3.18, .45 + Math.max(st.firms[0].lab.v, st.firms[0].labNext.v) / FLOOR * st.floor.v, 9.5, -92, -30, -32, -10], lamps: () => [-3.72, Y0 + .9, 11.55, -96, 18, -34, 12], belt: () => [0, 1, 5.3, 108, -58, 34, -44], yard: () => [3.2, Y0 + .7, 11.6, 78, 34, 30, 16] };
  let marks = null;
  function markList(o) { // { sign: 'цена', … } по порядку номеров, null убрать
    marks = o; if (!box0) return; let e = box0.querySelector('.marks'); if (!o) { e?.remove(); return; }
    if (!e) { e = document.createElement('div'); e.className = 'marks'; e.setAttribute('aria-hidden', 'true'); box0.append(e); }
    e.innerHTML = `<svg>${Object.keys(o).map(() => '<path/><circle r="3"/>').join('')}</svg>` + Object.values(o).map((t, i) => `<span><b>${i + 1}</b><em>${t}</em></span>`).join(''); label8();
  }
  function mark8() {
    const e = box0.querySelector('.marks'); if (!e || !marks) return; const small = rect().w < 470; e.classList.toggle('off', front !== 0); e.classList.toggle('tiny', small);
    Object.keys(marks).forEach((k, i) => { const [u, y, v, fx, fy, nx, ny] = ends[k](), a = place(0, u, y, v), el = e.children[i + 1], w = el.offsetWidth, dx = small ? nx : fx, x2 = small ? a[0] + dx : dx < 0 ? Math.max(w + 6, a[0] + dx) : Math.min(W - w - 6, a[0] + dx), y2 = a[1] + (small ? ny : fy), g = e.firstChild.children;
      g[i * 2].setAttribute('d', `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`); g[i * 2 + 1].setAttribute('cx', a[0].toFixed(1)); g[i * 2 + 1].setAttribute('cy', a[1].toFixed(1)); at(el, x2, y2, small ? -50 : dx < 0 ? -100 : 0, -50); });
  }

  // --- Время ------------------------------------------------------------------------------
  function step(dt) { // true, если что-то ещё движется
    let on = false; for (let j = 0; j < jobs.length; j++) { jobs[j].t -= dt; if (jobs[j].t <= 0) { const f = jobs[j].f; jobs.splice(j--, 1); f(); } } if (jobs.length) on = true;
    const go = (q, eps) => { const d = q.to - q.v; if (!d) return; if (Math.abs(d) <= eps) q.v = q.to; else { q.v += d * (1 - Math.exp(-dt / q.tau)); on = true; } };
    for (const f of st.firms) for (const k of KEYS) go(f[k], k === 'flip' || k === 'h' ? .004 : Math.max(.004 * Math.abs(f[k].to), k === 'price' ? .05 : .4)); go(st.fog, .004); go(st.card, .004); go(st.bay, .002); go(st.floor, .001);
    if (st.vel > .02) { st.roll += st.vel * dt; st.vel *= Math.exp(-dt / st.fade); on = true; } else st.vel = 0;
    if (st.spin) { if ((st.till -= dt) > 0) { st.cam.az += st.spin * dt; on = true; } else st.spin = 0; }
    for (let j = 0; j < tweens.length; j++) { const w = tweens[j]; w.t += dt; const p = clamp(w.t / w.d, 0, 1), e = w.e(p); for (const k in w.b) w.o[k] = w.a[k] + (w.b[k] - w.a[k]) * e; if (p >= 1) tweens.splice(j--, 1); on = true; }
    return on;
  }
  function advance(dt) {
    let on = false; while (dt > 1e-5) { const q = Math.min(dt, .02); on = step(q); dt -= q; }
    st.firms.forEach((f, i) => { if (st.kind === 'price') f.text[f.flip.to & 1] = '$' + Math.round(f.price.v); if (gl && G) for (const k of [0, 1]) if (f.text[k]) label(i * 2 + k, f.text[k], f.sq[k] ? f.text[k].length > 1 ? 92 : 112 : f.text[k].length > 3 ? 92 : f.text[k].length > 2 ? 112 : 128, 550, f.sq[k]); }); return on;
  }
  function tick(now) {
    raf = 0; const gap = now - last, dt = last ? Math.min(.1, gap / 1000) : .016, first = !last; last = now; const m = advance(dt) || dirty; dirty = false;
    if (!G.w) { fit(); if (!G.w) { last = 0; return; } }
    if (m) { fast(); label8(); if (!HQ && !first && gap > 30 && gap < 2000 && !document.hidden) { slowN += gap > 120 ? 3 : 1; if (slowN > 11 && level < 3) { slowN = 0; level++; if (level > 1 && !lo) { lo = true; G.pB[2] = prog(VH + VB, FM(true)); G.pM[2] = prog(VH + VM, FM(true)); } size(); } } else if (slowN > 0) slowN -= .25; }
    else if (G.hdr && ns < want && !soft && level < 3) refine(); else { last = 0; cv.dataset.idle = '1'; return; }
    raf = requestAnimationFrame(tick);
  }
  function wake() { if (cv) delete cv.dataset.idle; dirty = true; if (gl && G && !raf && !document.hidden && !man) { last = 0; raf = requestAnimationFrame(tick); } }
  function tween(o, b, d, e = 'io') { tweens = tweens.filter(w => w.o !== o || !Object.keys(b).some(k => k in w.b)); const a = {}; for (const k in b) a[k] = o[k]; if (d > 0) tweens.push({ o, a, b: { ...b }, d, t: 0, e: ease[e] }); else Object.assign(o, b); wake(); }
  const to = (q, v, tau) => { q.to = v; q.tau = tau || .16; if (!tau) q.v = v; };

  // --- Снаружи --------------------------------------------------------------------------------
  let vals = null;
  function scale(tau) { // очень большие заводы, башни и цены: ужимаем масштаб сразу у всех восьми, числа остаются честными
    const F8 = st.firms, bays = Math.max(...F8.map(f => Math.max(f.cap.to, f.next.to)), st.best?.cap || 0) / BAY, fl = Math.max(...F8.map(f => Math.max(f.lab.to, f.labNext.to)), st.best?.lab || 0) / FLOOR; to(st.bay, Math.min(1, Math.sqrt(26 / Math.max(1, bays))), tau); to(st.floor, Math.min(.29, 5.4 / Math.max(1, fl)), tau);
    const v = st.kind === 'price' ? F8.map(f => f.price.to) : vals || F8.map(() => 1), mx = Math.max(1, ...v), k = st.kind === 'price' ? Math.min(.046, 4.6 / mx) : 3.9 / mx, up = v.map(x => st.kind === 'none' ? 0 : .95 + k * Math.max(0, x)); if (vals) apart(up); F8.forEach((f, i) => to(f.h, up[i], tau));
  }
  // Карточки мест и очков бок о бок читаются как одно число («1» и «8» как 18). Ту, что выше на экране, поднимаем, пока они не разойдутся
  function apart(up) {
    const S = SHOT[shotK], az = AZ + S.da + front * 45, ce = Math.cos(S.el * R), se = Math.sin(S.el * R), [hw, hh] = half(st.sign, 1), w = 2 * hw, h = 2 * hh * ce, seen = [];
    up.map((u, i) => ({ i, x: SIGN * Math.sin((i * 45 - az) * R), y: u * ce - SIGN * Math.cos((i * 45 - az) * R) * se, u })).sort((p, q) => p.y - q.y).forEach(p => { const y0 = p.y; for (const q of seen) { const dx = Math.abs(p.x - q.x), need = dx < w + .15 ? h + .2 : dx < w * 1.7 ? h * .7 : 0; if (need && p.y - q.y < need) p.y = q.y + need; } up[p.i] += (p.y - y0) / ce; seen.push(p); });
  }
  function show(R, me = {}, tau = .16) {
    if (calm.matches) tau = 0; R0 = R; const { all, ...mine } = me;
    R.firms.forEach((x, i) => { const cap = x.sizeNext ?? x.size, v = { cap, next: cap, yard: x.inv || 0, price: x.p, lab: x.Hr || 0, mkt: x.m || 0, sold: x.sold || 0, lost: 0, ...(all ? all[i] : {}), ...(i ? {} : mine) }; v.labNext = v.labNext ?? v.lab; for (const k in v) if (st.firms[i][k]) to(st.firms[i][k], v[k], tau); });
    scale(tau); wake();
  }
  function signs(k, v, tau = .13) { // v: числа для места и очков. order: высота по другим числам
    if (calm.matches) tau = 0; const old = st.kind, f8 = st.firms; st.kind = k; vals = k === 'price' || k === 'none' ? null : v.h || v; const list = k === 'price' ? null : v && (v.t || v);
    if (k !== 'none') f8.forEach((f, i) => { const t = list ? String(list[i]) : '$' + Math.round(f.price.to), cur = f.text[f.flip.to & 1]; if (old !== k && old !== 'none' && cur || list && cur && cur !== t) { f.flip.to++; f.flip.tau = tau || .13; if (!tau) f.flip.v = f.flip.to; } f.text[f.flip.to & 1] = t; f.sq[f.flip.to & 1] = list ? 1 : 0; }); to(st.card, list ? 1 : 0, tau && tau * 1.3); scale(tau ? .2 : 0); wake();
  }
  // Без видеокарты кадр длится секунду, такому компьютеру полезнее таблица (soft). Проверкам макет оставляем, в низком разрешении
  function init() {
    box0 = document.getElementById('stage'); cv = box0.querySelector('canvas'); lo = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
    try { gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (gl) { const x = gl.getExtension('WEBGL_debug_renderer_info'), n = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : ''; soft = /swiftshader|llvmpipe|software|basic render/i.test(n) && !HQ; if (soft && !navigator.webdriver) gl = null; else { if (soft) { level = 2; lo = true; } setup(); } } } catch (e) { console.warn('Макет: ' + e.message); gl = null; }
    if (!gl) { document.documentElement.classList.add('flat'); return false; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; G = null; }); cv.addEventListener('webglcontextrestored', () => { setup(); W = 0; fit(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
    new ResizeObserver(fit).observe(box0); addEventListener('resize', fit); document.fonts?.ready.then(() => { G?.cell.fill(null); if (names) size8(); fit(); });
    let a = null; const pt = e => { const b = box0.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', e => { if (e.button) return; a = { x: e.clientX, az: st.cam.az, m: 0 }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (a) { const d = e.clientX - a.x; a.m = Math.max(a.m, Math.abs(d)); if (a.m > 5) { st.spin = 0; tweens = tweens.filter(t => t.o !== st.cam); st.cam.az = a.az - d * .28; wake(); } } else if (e.pointerType === 'mouse' && names && SHOT[shotK].names) { const i = pick(...pt(e)); cv.style.cursor = i >= 0 ? 'pointer' : ''; names.forEach((n, j) => n.el.classList.toggle('hot', i === j)); } });
    const up = e => { if (!a) return; const b = a; a = null; if (b.m <= 5 && e.type === 'pointerup') api.onpick?.(pick(...pt(e))); else shot(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    box0.querySelector('.names').onclick = e => { const n = e.target.closest('span'); if (n) api.onpick?.([...n.parentNode.children].indexOf(n)); };
    fit(); return true;
  }
  function pick(x, y) { const c = st.cam, A = axes(c), o = add(sc(A.R, (x - c.cx) / c.s), sc(A.U, -(y - c.cy) / c.s)), t = (.4 - o[1]) / A.F[1], p = add(o, sc(A.F, t)), r = Math.hypot(p[0], p[2]); if (r < 4.4 || r > 14) return -1; return ((Math.round(Math.atan2(p[0], p[2]) / (45 * R)) % 8) + 8) % 8; }
  const api = {
    init, show, signs, shot, fit, names: nameList, note, mark: markList, get ok() { return !!gl; }, get front() { return front; }, onpick: null,
    face(i, d = 1) { if (i === front) return; front = i; shot(null, undefined, d); }, best(x) { st.best = x; scale(calm.matches ? 0 : .16); label8(); wake(); },
    mood({ fog = 0, scen = '' } = {}) { to(st.fog, fog, calm.matches ? 0 : .5); tween(st.tint, { tight: [.34, .74, 1.7], boom: [1.5, .92, .6] }[scen] || [1, 1, 1], calm.matches ? 0 : .8); },
    night(n) { tween(st, { night: n }, calm.matches || !warm ? 0 : 1.1); warm = true; }, run() { if (!calm.matches) { st.vel = 15; st.fade = .42; wake(); } }, nudge() { if (!calm.matches) { st.vel = Math.max(st.vel, 1.5); st.fade = .3; wake(); } },
    after(t, f) { if (!gl || calm.matches) { f(); return; } jobs.push({ t, f }); wake(); }, drop() { jobs = []; }, skip() { st.vel = 0; if (jobs.length || tweens.length) { advance(6); wake(); } }, get busy() { return jobs.length > 0; },
    idle() { if (!calm.matches) { st.spin = 1.3; st.till = 60; wake(); } }, state: () => { if (gl) build(P || look(st.night)); return st.firms.map((f, i) => ({ ...f.seen, bays: +f.cap.to / BAY, yard: f.yard.to / CRATE, sold: f.sold.to / CRATE, floors: f.lab.to / FLOOR, lamps: f.mkt.to / LAMP, next: f.next.to / BAY, floorsNext: f.labNext.to / FLOOR, lost: f.lost.to, text: f.text[f.flip.to & 1], h: f.h.to, box: (b => [b.l, b.t, b.r - b.l, b.b - b.t].map(x => Math.round(x * 10) / 10))(plate(i, true)) })); },
    // для снимков: ручные часы, fine: сколько шагов уточнения
    manual(ms, fine) { man = true; cancelAnimationFrame(raf); raf = 0; if (!G.w) fit(); if (fine) { for (let k = 0; k < fine; k++) refine(); gl.finish(); return ns; } advance(ms / 1000); fast(); label8(); gl.finish(); return cnt; }, set quality(n) { want = n; }, get cam() { return st.cam; }
  };
  if (HQ || navigator.webdriver) window.STAGE = api; // стенду снимков
  return api;
})();
