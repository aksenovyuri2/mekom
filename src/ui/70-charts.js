
// --- Графики: вы красным, лидер пунктиром и подписан, остальные фоном --------------------------
const CH = [['РИФ', f => f.rif, x => num(x)], ['Цена', f => f.p, x => '$' + x], ['Прибыль за период', f => f.profit, usd], ['Продано, шт.', f => f.sold, num], ['Мощность, шт.', f => f.sizeNext, num], ['НИОКР всего', f => f.Hr, usd]];
const chief = H => ranks(H[H.length - 1]).o.find(i => i !== ME);
function tCharts() {
  const h = G.done ? '' : '<h2>Партия по периодам</h2>'; if (G.hist.length < 2) return h + '<p class="lead">Графики появятся после первого периода.</p>';
  return `${h}<p class="legend"><span class="me">вы</span><span class="dash">«${esc(nameOf(chief(G.hist)))}», ${G.done && ranks(G.hist[G.T]).o[0] !== ME ? 'победитель' : 'сильнейший соперник'}</span><span class="grey">остальные</span></p><div class="charts">${CH.map((c, i) => `<div class="ch" data-c="${i}"><h3>${c[0]}</h3><p class="rd"></p><svg role="img" aria-label="${c[0]} по периодам, значения есть в «Итогах» и «Разведке»"></svg></div>`).join('')}</div><p class="mut">Числа рядом с названием: ваши и лидера. Нажмите на график, чтобы увидеть другой период.</p>`;
}
function drawAll(root, H) { root.querySelectorAll('[data-c]').forEach(b => { const svg = Q('svg', b); svg._d = () => line(b, svg, CH[b.dataset.c], H); svg._d(); ro.observe(svg); }); }
const ro = new ResizeObserver(es => es.forEach(e => { if (!G || !e.target.clientWidth) return; if (e.target.id === 'curve') guessLive(); else if (e.target._d && e.target.isConnected && e.target._w !== e.target.clientWidth) e.target._d(); }));
function line(box, svg, [, get, fmt], H) {
  const W = svg._w = svg.clientWidth || 320, h = 132, lead = chief(H), n = H.length - 1, V = H.map(R => R.firms.map(get)), all = V.flat(), a = Math.min(0, ...all), b = Math.max(...all, 1), marks = nice(a, b, 3), k = v => (Math.abs(v) >= 1e6 ? String(v / 1e6) + 'м' : Math.abs(v) >= 1000 ? String(v / 1000) + 'к' : String(v)).replace('.', ',').replace('-', '−');
  const L = Math.max(34, ...marks.map(v => 10 + 8 * k(v).length)), X = t => L + (W - L - 8) * t / n, Y = v => h - 24 - (h - 34) * (v - a) / (b - a), P = i => 'M' + V.map((r, t) => X(t).toFixed(1) + ' ' + Y(r[i]).toFixed(1)).join('L');
  const read = t => { Q('.rd', box).innerHTML = `${t < n ? `<span>период ${t}</span>` : ''}<b class="me">${fmt(V[t][ME])}</b><em>${fmt(V[t][lead])}</em>`; };
  svg.style.height = h + 'px'; svg.setAttribute('viewBox', `0 0 ${W} ${h}`);
  svg.innerHTML = marks.map(v => `<path d="M${L} ${Y(v)}H${W - 8}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 5}" text-anchor="end">${k(v)}</text>`).join('') + H.map((_, t) => n > 8 && t % 2 ? '' : `<text x="${X(t)}" y="${h - 3}" text-anchor="middle">${t}</text>`).join('')
    + H[0].firms.map((_, i) => i === ME || i === lead ? '' : `<path d="${P(i)}" fill="none" stroke="var(--dim)" stroke-opacity=".6"/>`).join('') + `<path d="${P(lead)}" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/><path d="${P(ME)}" fill="none" stroke="var(--mine)" stroke-width="3" stroke-linejoin="round"/><circle cx="${X(n)}" cy="${Y(V[n][ME])}" r="4.5" fill="var(--mine)"/><path class="cr" stroke="var(--ink)" stroke-opacity=".5"/>`;
  read(n);
  svg.onpointermove = svg.onpointerdown = e => { const t = cl(Math.round((e.clientX - svg.getBoundingClientRect().left - L) / (W - L - 8) * n), 0, n); read(t); Q('.cr', svg).setAttribute('d', `M${X(t)} 6V${h - 24}`); };
  svg.onpointerleave = () => { read(n); Q('.cr', svg).removeAttribute('d'); };
}
