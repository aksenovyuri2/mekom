// Как играется с подсказками: простой игрок (вложения по правилу, цена по прогнозу) и сильный (вложения планирует как бот)
const { Model: M } = require('../src/model.js'); const { Brain: B } = require('../src/brain.js'); const { Scenario: C } = require('../src/scenario.js');
const n = 8, T = 8, games = +process.argv[2] || 24, SD = [.035, .045, .055, .065], clone = S => ({ ...S, firms: S.firms.map(f => ({ ...f })) });
for (const kind of ['простой', 'сильный']) for (let table = 0; table < 4; table++) {
  let place = 0, win = 0, top = 0, my = 0, best = 0;
  for (let g = 0; g < games; g++) {
    const { S, R: R0 } = M.start(n), rnd = B.rng(g * 3 + 1), mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const sc = C.build(C.LIST[g % 6].id, T, g * 31 + 5), lv = mix(B.TABLES[table]), st = mix([0, 0, 1, 1, 2, 3, 3]);
    const cB = { S, T, seed: g * 131 + 1, bots: [null, ...lv.map((l, i) => ({ lv: l, style: st[i] }))] }, cA = { S, T, seed: g * 131 + 2, bots: [{ lv: 3, style: g % 4 }, ...Array(7).fill(null)] };
    let prev = R0;
    for (let t = 1; t <= T; t++) {
      cB.prev = cA.prev = prev; cB.path = cA.path = sc.seen(t); const D = B.decide(cB).D, F = S.firms, P = sc.plan[t], f = F[0], sz = f.K / 40, s = SD[table];
      let gg = 0, pg = 0, mm = 0; for (let j = 1; j < n; j++) { const q = D[j].q + F[j].inv; gg += q; pg += D[j].p * q; mm += D[j].m; }
      const as = { p: pg / gg * (1 + s * rnd.n()), g: gg * (1 + s * .8 * rnd.n()), m: mm * Math.exp(s * 3.5 * rnd.n()) };
      const guess = d => { const X = clone(S), L = prev.firms; let k0 = 0, k1 = 0; for (let j = 1; j < n; j++) { k0 += F[j].K; k1 += L[j].m + 400; } const G = F.map((x, j) => j ? as.g * x.K / k0 : 0); let a = 0, b = 0; for (let j = 1; j < n; j++) { a += L[j].p * G[j]; b += G[j]; } const k = as.p / (a / b); return M.step(X, F.map((x, j) => j ? { p: Math.max(1, L[j].p * k), q: Math.max(0, G[j] - x.inv), m: as.m * (L[j].m + 400) / k1, c: L[j].c, r: t === T ? 0 : t === 1 ? 6000 : L[j].r } : d), P).firms[0]; };
      let d;
      if (kind === 'сильный') { d = B.decide(cA).D[0]; }
      else { const fr = (t - 1) / (T - 1); d = { p: 40, q: Math.max(0, Math.round(sz * (fr < .6 ? .9 : .82) - f.inv)), m: fr < .5 ? 3000 : 8000, c: fr < .5 ? 11000 : 3000, r: fr < .5 ? 7000 : 0 }; d = B.fit(S, 0, d, P); }
      let bp = d.p, bv = -1e9; for (let p = 6; p <= 140; p++) { const v = guess({ ...d, p }).profit; if (v > bv) { bv = v; bp = p; } } d = { ...d, p: bp };
      D[0] = d; prev = M.step(S, D, sc.real[t]);
    }
    const r = prev.firms.map(x => x.rif), pl = r.filter(v => v > r[0]).length + 1; place += pl; if (pl === 1) win++; if (pl <= 3) top++; my += r[0]; best += Math.max(...r.slice(1));
  }
  console.log(`${kind} за столом ${table + 1}: место ${(place / games).toFixed(1)}, побед ${(100 * win / games).toFixed(0)}%, тройка ${(100 * top / games).toFixed(0)}%, РИФ ${(my / games).toFixed(0)} против ${(best / games).toFixed(0)} у лучшего бота`);
}
