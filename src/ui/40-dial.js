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

