// =========================================================================
// HY 좀비 아포칼립스 — 확장 스테이지 배경 (급식실 · 과학실 · 음악실)
// 1점 투시 3D 투영으로 방을 짓고, 웹툰풍 외곽선 + 셀 음영으로 그린다.
// 투영: x = 1000 + F·X/Z, y = HZ + F·(CH − Y)/Z (이미지 2000×1250, 단위 m)
// =========================================================================
const BGART = (() => {
  const OL = '#211c1a';
  const W = 2000, H = 1250, F = 900, HZ = 500, CH = 1.55;
  const f1 = (n) => (+n).toFixed(1);
  const pr = (X, Y, Z) => [1000 + F * X / Z, HZ + F * (CH - Y) / Z];
  const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const sh = (c, k) => '#' + hx(c).map((v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))).map((v) => v.toString(16).padStart(2, '0')).join('');
  const d2 = (pts) => 'M' + pts.map((p) => f1(p[0]) + ',' + f1(p[1])).join('L') + 'Z';
  const attrs = (o) => (o.ns ? '' : ` stroke="${o.sc || OL}" stroke-width="${o.sw ?? 3}" stroke-linejoin="round"`) + (o.op != null ? ` opacity="${o.op}"` : '') + (o.f ? ` filter="${o.f}"` : '');
  const poly = (pts3, fill, o = {}) => `<path d="${d2(pts3.map((q) => pr(q[0], q[1], q[2])))}" fill="${fill}"${attrs(o)}/>`;
  const line = (a, b, col, w, op) => { const p = pr(...a), q = pr(...b); return `<path d="M${f1(p[0])},${f1(p[1])}L${f1(q[0])},${f1(q[1])}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"${op != null ? ` opacity="${op}"` : ''}/>`; };
  // 상자: 카메라에서 보이는 면만 (옆면 → 윗면/아랫면 → 앞면)
  function box(x0, x1, y0, y1, z0, z1, c, o = {}) {
    const front = c.front || c, side = c.side || sh(front, -0.22), top = c.top || sh(front, 0.14);
    let s = '';
    if (x1 < 0) s += poly([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], side, o);
    if (x0 > 0) s += poly([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], side, o);
    if (y1 < CH) s += poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top, o);
    if (y0 > CH) s += poly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], sh(front, -0.35), o);
    s += poly([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], front, o);
    return s;
  }
  // 빌보드: (X,Y,Z) 바닥 중심에 카메라를 향한 2D 그림 (단위 cm)
  const bb = (X, Y, Z, inner) => { const [x, y] = pr(X, Y, Z); return `<g transform="translate(${f1(x)},${f1(y)}) scale(${(F / Z / 100).toFixed(4)})">${inner}</g>`; };
  // 정면 벽(Z 고정)에 글자
  const ftext = (X, Y, Z, txt, sizeM, col, o = {}) => {
    const [x, y] = pr(X, Y, Z), fs = sizeM * F / Z;
    return `<text x="${f1(x)}" y="${f1(y)}" font-size="${f1(fs)}" font-weight="900" text-anchor="${o.anchor || 'middle'}" fill="${col}" font-family="'Noto Sans KR','Malgun Gothic',sans-serif"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${f1(fs * 0.12)}" paint-order="stroke"` : ''}${o.op != null ? ` opacity="${o.op}"` : ''}>${txt}</text>`;
  };
  // 바닥 위 원/타원
  const floorEllipse = (X, Z, rx, rz, y = 0.005, n = 40) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [X + Math.cos(a) * rx, y, Z + Math.sin(a) * rz]; });
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const DEFS = `<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0ff"/><stop offset=".7" stop-color="#d7f0ff"/><stop offset="1" stop-color="#f3f9ff"/></linearGradient>
    <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6dc" stop-opacity=".0"/><stop offset=".42" stop-color="#fff6dc" stop-opacity=".18"/><stop offset=".55" stop-color="#fff6dc" stop-opacity="0"/></linearGradient>
    <radialGradient id="vig" cx=".5" cy=".46" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
    <radialGradient id="holo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#67e8f9" stop-opacity=".55"/><stop offset=".7" stop-color="#22d3ee" stop-opacity=".15"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
    <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="2.3" fill="#7d6646"/></pattern>
  </defs>`;
  const wrap = (body, tint) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}${body}` +
    `<rect width="${W}" height="${H}" fill="${tint}" opacity=".10"/><rect width="${W}" height="${H}" fill="url(#haze)"/><rect width="${W}" height="${H}" fill="url(#vig)"/></svg>`;

  // ---- 공통 방 껍데기 ----
  function shell(o) {
    const { X, Zb, Y } = o, Zn = 0.9;
    let s = poly([[-X, Y, Zn], [X, Y, Zn], [X, Y, Zb], [-X, Y, Zb]], o.ceil, { sw: 4 });
    s += poly([[-X, 0, Zn], [-X, 0, Zb], [-X, Y, Zb], [-X, Y, Zn]], o.wallL, { sw: 4 });
    s += poly([[X, 0, Zn], [X, 0, Zb], [X, Y, Zb], [X, Y, Zn]], o.wallR, { sw: 4 });
    s += poly([[-X, 0, Zb], [X, 0, Zb], [X, Y, Zb], [-X, Y, Zb]], o.back, { sw: 4 });
    s += poly([[-X, 0, Zn], [X, 0, Zn], [X, 0, Zb], [-X, 0, Zb]], o.floor, { sw: 4 });
    // 벽 아랫단(징두리)
    if (o.wain) {
      const wy = o.wainY || 1.1;
      s += poly([[-X, 0, Zn], [-X, 0, Zb], [-X, wy, Zb], [-X, wy, Zn]], o.wain, { ns: true });
      s += poly([[X, 0, Zn], [X, 0, Zb], [X, wy, Zb], [X, wy, Zn]], sh(o.wain, -0.08), { ns: true });
      s += poly([[-X, 0, Zb], [X, 0, Zb], [X, wy, Zb], [-X, wy, Zb]], sh(o.wain, 0.05), { ns: true });
      s += line([-X, wy, Zn], [-X, wy, Zb], OL, 3) + line([X, wy, Zn], [X, wy, Zb], OL, 3) + line([-X, wy, Zb], [X, wy, Zb], OL, 3);
    }
    // 걸레받이 / 모서리 선
    s += line([-X, 0, Zn], [-X, 0, Zb], OL, 5) + line([X, 0, Zn], [X, 0, Zb], OL, 5) + line([-X, 0, Zb], [X, 0, Zb], OL, 5);
    s += line([-X, Y, Zb], [X, Y, Zb], OL, 4) + line([-X, 0, Zb], [-X, Y, Zb], OL, 4) + line([X, 0, Zb], [X, Y, Zb], OL, 4);
    return s;
  }
  function tiles(X, Zb, size, c2, grid, Zmin = 1.7) {
    let s = '';
    for (let i = 0, x = -X; x < X - 1e-6; x += size, i++) for (let j = 0, z = Zmin; z < Zb - 1e-6; z += size, j++) {
      if ((i + j) % 2) s += poly([[x, 0, z], [Math.min(X, x + size), 0, z], [Math.min(X, x + size), 0, Math.min(Zb, z + size)], [x, 0, Math.min(Zb, z + size)]], c2, { ns: true });
    }
    if (grid) {
      for (let x = -X; x <= X + 1e-6; x += size) s += line([x, 0, Zmin], [x, 0, Zb], grid, 1.5, 0.6);
      for (let z = Zmin; z <= Zb + 1e-6; z += size) s += line([-X, 0, z], [X, 0, z], grid, 1.5, 0.6);
    }
    return s;
  }
  function ceilLights(X, Y, zs, xs, w = 1.3, d = 0.45, broken = []) {
    let s = '';
    zs.forEach((z, zi) => xs.forEach((x, xi) => {
      const off = broken.includes(zi * 10 + xi);
      const pts = [[x - w / 2, Y - 0.01, z], [x + w / 2, Y - 0.01, z], [x + w / 2, Y - 0.01, z + d], [x - w / 2, Y - 0.01, z + d]];
      if (!off) s += poly(pts, '#fffbe8', { ns: true, op: 0.55, f: 'url(#blur)' });
      s += poly(pts, off ? '#5b6168' : '#fffdf4', { sw: 2.5 });
      if (off) s += line([x - w * 0.3, Y - 0.01, z], [x + w * 0.1, Y - 0.01, z + d], '#2b2f33', 2);
    }));
    return s;
  }
  function windowL(X, z0, z1, y0, y1, o = {}) {
    let s = poly([[-X, y0, z0], [-X, y0, z1], [-X, y1, z1], [-X, y1, z0]], 'url(#sky)', { sw: 6 });
    // 바깥 나무
    const tz = (z0 + z1) / 2;
    s += poly([[-X, y0, z0], [-X, y0, z1], [-X, y0 + (y1 - y0) * 0.45, z1], [-X, y0 + (y1 - y0) * 0.62, tz + 0.4], [-X, y0 + (y1 - y0) * 0.5, tz - 0.6], [-X, y0 + (y1 - y0) * 0.58, z0]], o.tree || '#7cbf72', { ns: true, op: 0.85 });
    if (o.blinds) for (let y = y1 - 0.12; y > y0 + (y1 - y0) * 0.35; y -= 0.1) s += line([-X, y, z0], [-X, y, z1], '#eef2f4', 3, 0.9);
    s += line([-X, (y0 + y1) / 2, z0], [-X, (y0 + y1) / 2, z1], '#f4f1ea', 7) + line([-X, y0, tz], [-X, y1, tz], '#f4f1ea', 7);
    s += poly([[-X, y0, z0], [-X, y0, z1], [-X, y1, z1], [-X, y1, z0]], 'none', { sw: 6 });
    s += poly([[-X, y0 - 0.06, z0 - 0.05], [-X, y0 - 0.06, z1 + 0.05], [-X + 0.18, y0 - 0.06, z1 + 0.05], [-X + 0.18, y0 - 0.06, z0 - 0.05]], '#f4f1ea', { sw: 2.5 });
    if (o.curtain) {
      const c = o.curtain;
      s += poly([[-X + 0.02, 0.3, z0 - 0.55], [-X + 0.02, 0.3, z0 + 0.2], [-X + 0.02, y1 + 0.25, z0 + 0.2], [-X + 0.02, y1 + 0.25, z0 - 0.55]], c, { sw: 3 });
      s += poly([[-X + 0.02, 0.3, z1 - 0.2], [-X + 0.02, 0.3, z1 + 0.55], [-X + 0.02, y1 + 0.25, z1 + 0.55], [-X + 0.02, y1 + 0.25, z1 - 0.2]], c, { sw: 3 });
      for (const zz of [z0 - 0.35, z0 - 0.1, z1, z1 + 0.3]) s += line([-X + 0.02, 0.32, zz], [-X + 0.02, y1 + 0.22, zz], sh(c, -0.35), 3);
    }
    // 바닥 햇살
    s += poly([[-X + y0 * 0.9, 0, z0 + y0 * 0.35], [-X + y0 * 0.9, 0, z1 + y0 * 0.35], [-X + y1 * 0.9, 0, z1 + y1 * 0.35], [-X + y1 * 0.9, 0, z0 + y1 * 0.35]], '#fff3c4', { ns: true, op: 0.22 });
    return s;
  }
  function holo(X, Z, r, letter) {
    let s = poly(floorEllipse(X, Z, r * 1.5, r * 1.5 * 0.9), 'url(#holo)', { ns: true });
    s += poly(floorEllipse(X, Z, r, r * 0.9), 'none', { ns: true }).replace('fill="none"', 'fill="none" stroke="#67e8f9" stroke-width="5"');
    s += poly(floorEllipse(X, Z, r * 0.6, r * 0.54), 'none', { ns: true }).replace('fill="none"', 'fill="none" stroke="#a5f3fc" stroke-width="3" stroke-dasharray="14 10"');
    s += poly(floorEllipse(X, Z, r * 1.25, r * 1.12), 'none', { ns: true }).replace('fill="none"', 'fill="none" stroke="#22d3ee" stroke-width="2.5" opacity=".7"');
    s += bb(X, 0, Z, `<path d="M-60,0 L-40,-260 L40,-260 L60,0Z" fill="#67e8f9" opacity=".16"/><text x="0" y="-60" font-size="150" font-weight="900" text-anchor="middle" fill="#a5f3fc" opacity=".85" font-family="Arial Black,sans-serif" stroke="#0e7490" stroke-width="8" paint-order="stroke">${letter}</text>`);
    return s;
  }
  function barricade(x0, x1, z, label) {
    const h = 0.8, d = 0.42;
    let s = box(x0, x1, 0, h, z, z + d, { front: '#c9c4ba', top: '#ded9cf', side: '#a9a398' }, { sw: 4 });
    const [a] = [pr(x0, h * 0.42, z)], b = pr(x1, h * 0.12, z);
    const n = 9, step = (x1 - x0) / n;
    for (let i = 0; i < n; i++) if (i % 2 === 0) s += poly([[x0 + i * step, 0.06, z], [x0 + (i + 0.6) * step, 0.06, z], [x0 + (i + 1.1) * step, 0.26, z], [x0 + (i + 0.5) * step, 0.26, z]].map((p) => [Math.min(x1, p[0]), p[1], p[2]]), '#f2c230', { ns: true });
    s += poly([[x0, 0.06, z], [x1, 0.06, z], [x1, 0.26, z], [x0, 0.26, z]], 'none', { sw: 3 });
    s += ftext((x0 + x1) / 2, 0.36, z, label, 0.3, '#3b3b3b');
    void a; void b;
    return s;
  }
  function sandbags(x0, x1, z, rows = 2) {
    let s = '';
    for (let r = 0; r < rows; r++) {
      const n = Math.max(2, Math.round((x1 - x0) / 0.5));
      for (let i = 0; i < n - r; i++) {
        const x = x0 + (i + 0.5 + r * 0.5) * (x1 - x0) / n;
        s += bb(x, r * 0.24, z, `<ellipse cx="0" cy="-14" rx="${f1((x1 - x0) / n * 52)}" ry="15" fill="#c6b48c" stroke="${OL}" stroke-width="5"/><path d="M-20,-14 q20,8 40,0" stroke="#9c8a62" stroke-width="3" fill="none"/>`);
      }
    }
    return s;
  }
  function crate(x0, x1, z0, z1, h) {
    let s = box(x0, x1, 0, h, z0, z1, { front: '#55663f', top: '#6c7f50', side: '#43522f' }, { sw: 4 });
    s += poly([[x0 + 0.05, h * 0.35, z0], [x1 - 0.05, h * 0.35, z0], [x1 - 0.05, h * 0.65, z0], [x0 + 0.05, h * 0.65, z0]], 'none', { sw: 2.5 });
    s += ftext((x0 + x1) / 2, h * 0.42, z0, 'HY-01', 0.11, '#e5e7c8');
    return s;
  }
  function goo(X, Z, r, col = '#8cc63a') {
    let s = '';
    for (let i = 0; i < 5; i++) {
      const dx = (rnd() - 0.5) * r * 1.6, dz = (rnd() - 0.5) * r * 1.2, rr = r * (0.35 + rnd() * 0.45);
      s += poly(floorEllipse(X + dx, Z + dz, rr, rr * 0.8, 0.01, 18), col, { sw: 2, op: 0.88 });
    }
    return s;
  }
  function tape(X0, Y0, X1, Y1, Z) {
    const a = pr(X0, Y0, Z), b = pr(X1, Y1, Z), w = 0.14 * F / Z;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let stripes = '';
    for (let x = 0; x < len; x += w * 1.6) stripes += `<path d="M${f1(x)},${f1(-w / 2)} l${f1(w * 0.8)},0 l${f1(-w * 0.6)},${f1(w)} l${f1(-w * 0.8)},0Z" fill="#1f1f1f"/>`;
    return `<g transform="translate(${f1(a[0])},${f1(a[1])}) rotate(${f1(ang)})"><rect x="0" y="${f1(-w / 2)}" width="${f1(len)}" height="${f1(w)}" fill="#facc15" stroke="${OL}" stroke-width="2"/>${stripes}<text x="${f1(len / 2)}" y="${f1(w * 0.3)}" font-size="${f1(w * 0.7)}" font-weight="900" text-anchor="middle" fill="#b91c1c" font-family="sans-serif">출입금지 · KEEP OUT</text></g>`;
  }
  const sortDraw = (items) => items.sort((a, b) => b.z - a.z || b.ax - a.ax).map((i) => i.s).join('');

  // =========================================================================
  // 급식실 (D SITE)
  // =========================================================================
  function cafeteria() {
    seed = 11;
    const X = 7, Zb = 18, Y = 3.6;
    let s = shell({ X, Zb, Y, ceil: '#e9e5dc', wallL: '#f1e7d0', wallR: '#ecdfc4', back: '#efe4cb', floor: '#dccfb5', wain: '#9cc7b4', wainY: 1.15 });
    s += tiles(X, Zb, 1, '#cdbf9f', '#b9aa8c');
    for (let z = 2; z < Zb; z += 1.5) s += line([-X, Y, z], [X, Y, z], '#cfc9bd', 2);
    s += ceilLights(X, Y, [3, 6, 9, 12, 15], [-3.6, 0, 3.6], 1.3, 0.45, [21, 40]);
    [[2.4, 5], [6, 8.6], [9.6, 12.2], [13.2, 15.8]].forEach(([a, b]) => { s += windowL(X, a, b, 1.35, 2.95); });
    // 뒷벽: 배식구 + 주방
    s += poly([[-5, 1.0, Zb], [5, 1.0, Zb], [5, 2.35, Zb], [-5, 2.35, Zb]], '#3b4147', { sw: 5 });
    for (let i = 0; i < 6; i++) { const x = -4.2 + i * 1.7; s += bb(x, 1.6, Zb - 0.02, `<ellipse cx="0" cy="-40" rx="${70 + (i % 3) * 20}" ry="40" fill="#f8fafc" opacity=".35" filter="url(#soft)"/>`); }
    s += line([-5, 2.0, Zb], [5, 2.0, Zb], '#6b7280', 4) + line([-5, 1.55, Zb], [5, 1.55, Zb], '#6b7280', 3);
    for (let i = 0; i < 9; i++) { const x = -4.4 + i * 1.1; s += bb(x, 2.0, Zb - 0.01, `<path d="M0,0 L0,-50" stroke="#9ca3af" stroke-width="6"/><circle cx="0" cy="-58" r="10" fill="#9ca3af"/><ellipse cx="0" cy="26" rx="16" ry="10" fill="#9ca3af" stroke="#4b5563" stroke-width="3"/>`); }
    s += box(-5.3, 5.3, 0, 1.0, Zb - 1.4, Zb - 0.3, { front: '#b8c1c8', top: '#dde3e8', side: '#9aa4ad' }, { sw: 4 });
    for (let x = -5.3; x < 5.3; x += 1.06) s += line([x, 0.05, Zb - 1.4], [x, 0.95, Zb - 1.4], '#8f99a2', 2.5);
    const foods = ['#f8f5ec', '#d9472b', '#e9a23b', '#7cb342', '#f8f5ec', '#c2410c', '#fde68a', '#7cb342', '#d9472b', '#e9a23b', '#f8f5ec', '#7cb342', '#9a3412'];
    foods.forEach((c, i) => { const x = -4.9 + i * 0.76; s += box(x, x + 0.6, 1.0, 1.07, Zb - 1.3, Zb - 0.75, { front: '#9aa4ad', top: c, side: '#7b858e' }, { sw: 2 }); });
    s += poly([[-5.1, 1.08, Zb - 1.45], [5.1, 1.08, Zb - 1.45], [5.1, 1.55, Zb - 1.15], [-5.1, 1.55, Zb - 1.15]], '#bfe6ff', { sw: 2.5, op: 0.4 });
    // 간판 · 메뉴판 · 시계
    s += box(-1.8, 1.8, 2.5, 3.15, 15.4, 15.5, { front: '#1f6f4a', top: '#2a8a5d', side: '#175538' }, { sw: 5 });
    s += line([-1.4, 3.15, 15.45], [-1.4, Y, 15.45], '#4b5563', 3) + line([1.4, 3.15, 15.45], [1.4, Y, 15.45], '#4b5563', 3);
    s += ftext(0, 2.72, 15.4, '급식실', 0.42, '#fef9c3', { stroke: OL });
    s += ftext(1.35, 2.58, 15.4, 'D SITE', 0.14, '#a7f3d0', { anchor: 'end' });
    s += poly([[-6.7, 1.3, Zb], [-5.4, 1.3, Zb], [-5.4, 2.7, Zb], [-6.7, 2.7, Zb]], '#24342c', { sw: 6 });
    s += ftext(-6.05, 2.42, Zb, '오늘의 급식', 0.17, '#fef3c7');
    ['잡곡밥', '김치찌개', '제육볶음', '시금치무침', '우유'].forEach((t, i) => { s += ftext(-6.05, 2.18 - i * 0.18, Zb, t, 0.12, '#e5e7eb', { op: 0.9 }); });
    s += ftext(-6.05, 1.36, Zb, '※ 남기지 맙시다', 0.09, '#fca5a5');
    const ck = pr(6.0, 2.9, Zb); s += `<circle cx="${f1(ck[0])}" cy="${f1(ck[1])}" r="18" fill="#f8fafc" stroke="${OL}" stroke-width="4"/><path d="M${f1(ck[0])},${f1(ck[1])} l0,-11 M${f1(ck[0])},${f1(ck[1])} l8,4" stroke="${OL}" stroke-width="3"/>`;
    // 오른쪽 벽: 조리실 문 · 포스터
    s += poly([[X, 0, 12.6], [X, 0, 14.2], [X, 2.25, 14.2], [X, 2.25, 12.6]], '#8a5a3b', { sw: 5 });
    s += poly([[X, 1.1, 12.9], [X, 1.1, 13.9], [X, 2.0, 13.9], [X, 2.0, 12.9]], '#bfe6ff', { sw: 3, op: 0.8 });
    s += poly([[X, 2.35, 12.7], [X, 2.35, 14.1], [X, 2.65, 14.1], [X, 2.65, 12.7]], '#1f6f4a', { sw: 3 });
    [[5.0, 6.6, '#fca5a5'], [8.2, 9.6, '#fde68a'], [10.6, 11.6, '#a7f3d0']].forEach(([a, b, c]) => {
      s += poly([[X, 1.45, a], [X, 1.45, b], [X, 2.55, b], [X, 2.55, a]], c, { sw: 4 });
      s += poly([[X, 1.65, a + 0.2], [X, 1.65, b - 0.2], [X, 2.3, b - 0.2], [X, 2.3, a + 0.2]], '#fff', { ns: true, op: 0.55 });
    });
    s += tape(4.6, 2.1, 7, 1.2, 13.4);
    // 식탁 · 의자
    const items = [];
    const rows = [[3.6, 6.6], [8.4, 11.2], [12.8, 15.2]];
    rows.forEach(([z0, z1], ri) => [-4.6, -2.5, 2.5, 4.6].forEach((cx) => {
      const tx0 = cx - 0.55, tx1 = cx + 0.55;
      let t = '';
      t += box(cx - 0.12, cx + 0.12, 0, 0.72, z0 + 0.4, z0 + 0.6, { front: '#6b7280' }, { sw: 2.5 }) + box(cx - 0.12, cx + 0.12, 0, 0.72, z1 - 0.6, z1 - 0.4, { front: '#6b7280' }, { sw: 2.5 });
      t += box(tx0, tx1, 0.72, 0.78, z0, z1, { front: '#d6c3a0', top: '#efe3c8', side: '#b9a47f' }, { sw: 3.5 });
      // 식판 · 우유
      for (let k = 0; k < 4; k++) {
        if (rnd() < 0.3) continue;
        const zz = z0 + 0.25 + k * (z1 - z0 - 0.5) / 4, side = k % 2 ? 0.1 : -0.42;
        t += box(cx + side, cx + side + 0.32, 0.78, 0.8, zz, zz + 0.42, { front: '#9aa4ad', top: '#c7ced6', side: '#8a949d' }, { sw: 1.5 });
        t += poly([[cx + side + 0.04, 0.805, zz + 0.05], [cx + side + 0.15, 0.805, zz + 0.05], [cx + side + 0.15, 0.805, zz + 0.18], [cx + side + 0.04, 0.805, zz + 0.18]], pick(['#d9472b', '#7cb342', '#e9a23b']), { ns: true });
        if (rnd() < 0.5) t += box(cx + side + 0.22, cx + side + 0.3, 0.8, 0.92, zz + 0.25, zz + 0.33, { front: '#e0f2fe', top: '#60a5fa', side: '#bae6fd' }, { sw: 1.5 });
      }
      items.push({ z: z1, ax: Math.abs(cx), s: t });
      [cx - 0.85, cx + 0.85].forEach((bx) => {
        let b = box(bx - 0.06, bx + 0.06, 0, 0.42, z0 + 0.5, z0 + 0.62, { front: '#4b5563' }, { sw: 2 }) + box(bx - 0.06, bx + 0.06, 0, 0.42, z1 - 0.62, z1 - 0.5, { front: '#4b5563' }, { sw: 2 });
        b += box(bx - 0.17, bx + 0.17, 0.42, 0.47, z0 + 0.1, z1 - 0.1, { front: ri === 1 ? '#2f7d5b' : '#3c8f6a', top: '#4fb386', side: '#2a6a4d' }, { sw: 2.5 });
        items.push({ z: z1 - 0.1, ax: Math.abs(bx), s: b });
      });
    }));
    // 쓰러진 의자/식판 · 진액
    s += goo(-0.4, 7.2, 0.6) + goo(0.6, 12.4, 0.5) + goo(-1.6, 3.2, 0.4, '#7a2a20');
    for (const [x, z, r] of [[0.3, 5.2, 20], [-0.8, 9.6, -30], [1.1, 14.0, 60]]) s += bb(x, 0, z, `<g transform="rotate(${r})"><rect x="-38" y="-14" width="76" height="16" rx="5" fill="#c7ced6" stroke="${OL}" stroke-width="5"/></g><ellipse cx="${r / 2}" cy="-2" rx="22" ry="7" fill="#e9a23b" stroke="${OL}" stroke-width="3"/>`);
    items.push({ z: 7.9, ax: 2.5, s: barricade(1.3, 3.5, 7.4, 'D구역') });
    items.push({ z: 7.8, ax: 3, s: sandbags(-3.5, -1.4, 7.6, 2) });
    items.push({ z: 3.8, ax: 6, s: crate(5.4, 6.4, 3.0, 3.8, 0.7) + crate(5.6, 6.3, 3.1, 3.7, 1.25).replace(/<path d="M/, '<path d="M') });
    s += holo(0, 10.0, 1.1, 'D');
    s += sortDraw(items);
    return wrap(s, '#ffb347');
  }

  // =========================================================================
  // 과학실 (E SITE)
  // =========================================================================
  function science() {
    seed = 23;
    const X = 6.5, Zb = 16, Y = 3.4;
    let s = shell({ X, Zb, Y, ceil: '#e6eaec', wallL: '#dbe7ec', wallR: '#d3e0e6', back: '#dfe9ee', floor: '#b8bec4', wain: '#eef3f5', wainY: 1.2 });
    s += tiles(X, Zb, 0.65, '#a7aeb5', '#949ca4');
    for (let z = 1.8; z < Zb; z += 0.5) s += line([-X, 0.6, z], [-X, 0.6, z + 0.001], '#c7d2d8', 1);
    s += ceilLights(X, Y, [3, 6, 9, 12], [-3.2, 0, 3.2], 1.2, 0.4, [11, 32]);
    [[2.6, 5.2], [6.4, 9], [10.2, 12.8]].forEach(([a, b]) => { s += windowL(X, a, b, 1.35, 2.85, { blinds: true, tree: '#86c27a' }); });
    // 뒷벽: 칠판 · 주기율표 · 흄후드
    s += poly([[-3.4, 0.95, Zb], [2.4, 0.95, Zb], [2.4, 2.45, Zb], [-3.4, 2.45, Zb]], '#8a5a3b', { sw: 5 });
    s += poly([[-3.3, 1.02, Zb], [2.3, 1.02, Zb], [2.3, 2.38, Zb], [-3.3, 2.38, Zb]], '#24453a', { sw: 3 });
    s += ftext(-1.9, 2.05, Zb, 'H₂O', 0.26, '#f8fafc', { op: 0.9 });
    s += ftext(0.4, 2.1, Zb, '2H₂ + O₂ → 2H₂O', 0.16, '#f8fafc', { op: 0.85 });
    s += ftext(-0.6, 1.62, Zb, 'E = mc²', 0.22, '#fde68a', { op: 0.9 });
    s += ftext(1.5, 1.35, Zb, '감염원 분석 중…', 0.11, '#fca5a5', { op: 0.9 });
    { const c = pr(-2.6, 1.45, Zb); s += `<g transform="translate(${f1(c[0])},${f1(c[1])})" stroke="#f8fafc" stroke-width="3" fill="none" opacity=".85"><circle r="9"/><circle cx="-22" cy="12" r="6"/><circle cx="22" cy="12" r="6"/><path d="M-7,5 L-17,10 M7,5 L17,10"/></g>`; }
    s += poly([[-0.8, 2.6, Zb], [0.6, 2.6, Zb], [0.6, 3.0, Zb], [-0.8, 3.0, Zb]], '#1d4ed8', { sw: 4 });
    s += ftext(-0.1, 2.72, Zb, '과학실', 0.26, '#f8fafc');
    s += poly([[2.9, 1.15, Zb], [5.7, 1.15, Zb], [5.7, 2.55, Zb], [2.9, 2.55, Zb]], '#f8fafc', { sw: 4 });
    const pcols = ['#fca5a5', '#fdba74', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd', '#f9a8d4'];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 18; c++) {
      if (r === 0 && c > 0 && c < 17) continue;
      if ((r === 1 || r === 2) && c > 1 && c < 12) continue;
      const x = 3.0 + c * 0.145, y = 2.36 - r * 0.15;
      s += poly([[x, y, Zb], [x + 0.13, y, Zb], [x + 0.13, y + 0.13, Zb], [x, y + 0.13, Zb]], pcols[(c + r) % 7], { sw: 1 });
    }
    s += ftext(4.3, 2.46, Zb, '주기율표', 0.08, '#334155');
    // 흄 후드
    s += box(-6.3, -4.5, 0, 2.5, 14.3, 15.95, { front: '#cfd8dd', top: '#e5ecef', side: '#b3bfc6' }, { sw: 4 });
    s += poly([[-6.15, 0.95, 14.3], [-4.65, 0.95, 14.3], [-4.65, 2.05, 14.3], [-6.15, 2.05, 14.3]], '#14532d', { sw: 3 });
    s += poly([[-6.15, 0.95, 14.3], [-4.65, 0.95, 14.3], [-4.65, 2.05, 14.3], [-6.15, 2.05, 14.3]], '#4ade80', { ns: true, op: 0.45, f: 'url(#blur)' });
    s += poly([[-6.15, 1.5, 14.3], [-4.65, 1.5, 14.3], [-4.65, 2.05, 14.3], [-6.15, 2.05, 14.3]], '#bfe6ff', { sw: 2.5, op: 0.45 });
    s += bb(-5.4, 0.95, 14.25, `<path d="M-30,0 L-30,-60 L-18,-60 L-18,-90 L18,-90 L18,-60 L30,-60 L30,0Z" fill="#a3e635" opacity=".8" stroke="${OL}" stroke-width="5"/>`);
    // 오른쪽 벽: 유리 약품장 · 경고 표지
    const items = [];
    [[3.6, 6.2], [6.6, 9.2], [9.6, 12.2]].forEach(([a, b]) => {
      let c = box(5.9, 6.5, 0, 2.3, a, b, { front: '#e5ecef', top: '#f1f5f7', side: '#c9d4da' }, { sw: 4 });
      for (const [y0, y1] of [[1.15, 2.2]]) {
        c += poly([[5.9, y0, a + 0.1], [5.9, y0, b - 0.1], [5.9, y1, b - 0.1], [5.9, y1, a + 0.1]], '#9dd6f0', { sw: 3, op: 0.75 });
        c += line([5.9, (y0 + y1) / 2, a + 0.1], [5.9, (y0 + y1) / 2, b - 0.1], '#6b7280', 3);
        for (let k = 0; k < 6; k++) {
          const zz = a + 0.3 + k * (b - a - 0.6) / 5, yy = k % 2 ? (y0 + y1) / 2 : y0;
          c += poly([[5.9, yy, zz - 0.08], [5.9, yy, zz + 0.08], [5.9, yy + 0.3, zz + 0.06], [5.9, yy + 0.3, zz - 0.06]], pcols[(k * 3 + a | 0) % 7], { sw: 2 });
        }
      }
      c += line([5.9, 0.1, (a + b) / 2], [5.9, 1.05, (a + b) / 2], OL, 3);
      items.push({ z: b, ax: 6, s: c });
    });
    { const p = [[X, 2.45, 12.8], [X, 2.45, 13.8], [X, 3.05, 13.3]]; s += poly(p, '#facc15', { sw: 4 }); s += ftext(0, 0, 1, '', 0, '#000'); }
    s += tape(-6.5, 2.0, -4.6, 1.1, 14.25);
    // 실험대
    const rows = [[3.8, 5.6], [7.4, 9.2], [11.0, 12.8]];
    rows.forEach(([z0, z1]) => [-3.0, 3.0].forEach((cx) => {
      const x0 = cx - 1.2, x1 = cx + 1.2;
      let t = box(x0, x1, 0, 0.85, z0, z1, { front: '#f1f5f7', top: '#f8fafc', side: '#cdd6dc' }, { sw: 3.5 });
      for (let k = 1; k < 4; k++) t += line([x0 + k * 0.6, 0.08, z0], [x0 + k * 0.6, 0.8, z0], '#9aa6ae', 2.5);
      for (let k = 0; k < 4; k++) t += line([x0 + k * 0.6 + 0.45, 0.6, z0], [x0 + k * 0.6 + 0.45, 0.5, z0], OL, 4);
      t += box(x0 - 0.05, x1 + 0.05, 0.85, 0.93, z0 - 0.05, z1 + 0.05, { front: '#1f2630', top: '#2b3440', side: '#151a21' }, { sw: 3 });
      t += poly([[cx - 0.3, 0.935, z0 + 0.6], [cx + 0.3, 0.935, z0 + 0.6], [cx + 0.3, 0.935, z0 + 1.1], [cx - 0.3, 0.935, z0 + 1.1]], '#5b6670', { sw: 2.5 });
      t += bb(cx, 0.93, z0 + 1.15, `<path d="M0,0 L0,-46 Q0,-62 16,-62 Q30,-62 30,-48 L30,-40" fill="none" stroke="${OL}" stroke-width="12"/><path d="M0,0 L0,-46 Q0,-62 16,-62 Q30,-62 30,-48 L30,-40" fill="none" stroke="#cbd5e1" stroke-width="6"/>`);
      // 플라스크 · 비커 · 버너
      const liq = ['#84cc16', '#38bdf8', '#f472b6', '#facc15'];
      for (let k = 0; k < 3; k++) {
        const bx = x0 + 0.3 + k * 0.85 + rnd() * 0.15, bz = z0 + 0.2 + rnd() * 0.25, L = liq[(k + (cx > 0 ? 1 : 0) + (z0 | 0)) % 4];
        t += bb(bx, 0.93, bz, k === 1 ? `<path d="M-6,-60 L6,-60 L6,-36 L22,-6 Q24,0 18,0 L-18,0 Q-24,0 -22,-6 L-6,-36Z" fill="#e0f2fe" stroke="${OL}" stroke-width="5"/><path d="M-14,-14 L14,-14 L20,-4 Q20,0 16,0 L-16,0 Q-20,0 -20,-4Z" fill="${L}"/><circle cx="0" cy="-10" r="22" fill="${L}" opacity=".35" filter="url(#soft)"/>`
          : k === 0 ? `<rect x="-16" y="-36" width="32" height="36" fill="#e0f2fe" stroke="${OL}" stroke-width="5"/><rect x="-14" y="-18" width="28" height="16" fill="${L}"/><circle cx="0" cy="-14" r="20" fill="${L}" opacity=".3" filter="url(#soft)"/>`
            : `<rect x="-6" y="-22" width="12" height="22" fill="#64748b" stroke="${OL}" stroke-width="4"/><path d="M0,-24 q-12,-18 0,-40 q12,20 0,40Z" fill="#60a5fa" stroke="#1d4ed8" stroke-width="3"/>`);
      }
      items.push({ z: z1, ax: Math.abs(cx), s: t });
      // 둥근 의자
      [[cx - 0.7, z0 - 0.5], [cx + 0.7, z0 - 0.5]].forEach(([sx, sz]) => items.push({ z: sz, ax: Math.abs(sx), s: bb(sx, 0, sz, `<path d="M-6,0 L-6,-60 M6,0 L6,-60 M-22,0 L-6,-30 M22,0 L6,-30" stroke="#4b5563" stroke-width="7"/><ellipse cx="0" cy="-64" rx="26" ry="9" fill="#475569" stroke="${OL}" stroke-width="5"/>`) }));
    }));
    // 바닥: 독성 진액 · 깨진 유리 · 빈 해골 받침
    for (const [x, z, r] of [[0.2, 6.5, 0.7], [-0.9, 10.6, 0.5], [1.4, 13.6, 0.45]]) {
      s += poly(floorEllipse(x, z, r * 1.4, r * 1.1, 0.01), '#a3e635', { ns: true, op: 0.4, f: 'url(#blur)' });
      s += goo(x, z, r, '#84cc16');
    }
    for (let i = 0; i < 14; i++) { const x = (rnd() - 0.5) * 3, z = 3 + rnd() * 10; s += bb(x, 0.01, z, `<path d="M0,0 l${f1(rnd() * 20 + 8)},-6 l-6,-${f1(rnd() * 14 + 6)}Z" fill="#e0f2fe" stroke="#64748b" stroke-width="2"/>`); }
    items.push({ z: 3.6, ax: 5, s: bb(4.8, 0, 3.4, `<path d="M-60,0 L60,0 M0,0 L0,-190 M0,-190 q20,0 20,16" stroke="#64748b" stroke-width="10" fill="none" stroke-linecap="round"/><rect x="-30" y="-30" width="60" height="22" rx="4" fill="#fff" stroke="${OL}" stroke-width="3"/><text x="0" y="-13" font-size="14" font-weight="900" text-anchor="middle" fill="#b91c1c" font-family="sans-serif">인체 모형</text><text x="40" y="-120" font-size="40" font-weight="900" fill="#ef4444" font-family="sans-serif">?!</text>`) });
    items.push({ z: 6.75, ax: 2.5, s: barricade(1.3, 3.3, 6.3, 'E구역') });
    items.push({ z: 6.6, ax: 3, s: sandbags(-3.3, -1.4, 6.4, 2) });
    s += holo(0, 9.6, 1.0, 'E');
    s += sortDraw(items);
    return wrap(s, '#86efac');
  }

  // =========================================================================
  // 음악실 (F SITE)
  // =========================================================================
  function music() {
    seed = 37;
    const X = 6.5, Zb = 16, Y = 3.4;
    let s = shell({ X, Zb, Y, ceil: '#ece5d8', wallL: '#d9c19a', wallR: '#d2b88f', back: '#dcc6a2', floor: '#b98552', wain: '#7a4b2a', wainY: 1.0 });
    for (const pts of [[[-X, 1.0, 0.9], [-X, 1.0, Zb], [-X, Y, Zb], [-X, Y, 0.9]], [[X, 1.0, 0.9], [X, 1.0, Zb], [X, Y, Zb], [X, Y, 0.9]], [[-X, 1.0, Zb], [X, 1.0, Zb], [X, Y, Zb], [-X, Y, Zb]]]) s += poly(pts, 'url(#dots)', { ns: true, op: 0.45 });
    for (let x = -X; x <= X; x += 0.32) s += line([x, 0.002, 1.7], [x, 0.002, Zb], '#8a5a34', 1.6, 0.7);
    for (let i = 0; i < 60; i++) { const x = -X + Math.floor(rnd() * 40) * 0.32, z = 1.8 + rnd() * 12; s += line([x, 0.002, z], [x + 0.32, 0.002, z], '#8a5a34', 1.5, 0.6); }
    s += ceilLights(X, Y, [3, 6, 9, 12], [-3, 0, 3], 1.1, 0.4, [20]);
    [[2.6, 5.4], [6.6, 9.4]].forEach(([a, b]) => { s += windowL(X, a, b, 1.3, 2.75, { curtain: '#9f1d35', tree: '#f3a6c4' }); });
    // 뒷벽: 칠판(오선지) · 간판 · 초상 액자 · 스피커
    s += poly([[-3.5, 0.95, Zb], [3.5, 0.95, Zb], [3.5, 2.45, Zb], [-3.5, 2.45, Zb]], '#7a4b2a', { sw: 5 });
    s += poly([[-3.4, 1.02, Zb], [3.4, 1.02, Zb], [3.4, 2.38, Zb], [-3.4, 2.38, Zb]], '#24453a', { sw: 3 });
    for (const base of [2.15, 1.55]) for (let k = 0; k < 5; k++) s += line([-3.2, base - k * 0.06, Zb], [3.2, base - k * 0.06, Zb], '#e5e7eb', 1.6, 0.8);
    for (let i = 0; i < 12; i++) {
      const x = -2.7 + i * 0.5, base = i < 6 ? 2.15 : 1.55, y = base - ((i * 3) % 5) * 0.06 - 0.03;
      const p = pr(i < 6 ? x : x - 3, y, Zb);
      s += `<ellipse cx="${f1(p[0])}" cy="${f1(p[1])}" rx="6" ry="4.5" fill="#f8fafc" transform="rotate(-20 ${f1(p[0])} ${f1(p[1])})"/><path d="M${f1(p[0] + 5)},${f1(p[1])} l0,-20" stroke="#f8fafc" stroke-width="2"/>`;
    }
    s += ftext(2.6, 1.15, Zb, '♪ 감염 교향곡 ♫', 0.11, '#fca5a5');
    s += poly([[-0.8, 2.58, Zb], [0.8, 2.58, Zb], [0.8, 2.98, Zb], [-0.8, 2.98, Zb]], '#7c3aed', { sw: 4 });
    s += ftext(0, 2.7, Zb, '음악실', 0.26, '#f8fafc');
    [-5.6, -4.4, 4.4, 5.6].forEach((x) => {
      s += poly([[x - 0.42, 1.9, Zb], [x + 0.42, 1.9, Zb], [x + 0.42, 2.8, Zb], [x - 0.42, 2.8, Zb]], '#b8892f', { sw: 4 });
      s += poly([[x - 0.34, 1.97, Zb], [x + 0.34, 1.97, Zb], [x + 0.34, 2.73, Zb], [x - 0.34, 2.73, Zb]], '#3f3a33', { sw: 2 });
      const c = pr(x, 2.25, Zb); s += `<path d="M${f1(c[0] - 12)},${f1(c[1] + 14)} q12,-22 24,0Z" fill="#1c1917"/><circle cx="${f1(c[0])}" cy="${f1(c[1] - 2)}" r="7" fill="#1c1917"/><circle cx="${f1(c[0] - 3)}" cy="${f1(c[1] - 3)}" r="1.6" fill="#a3e635"/><circle cx="${f1(c[0] + 3)}" cy="${f1(c[1] - 3)}" r="1.6" fill="#a3e635"/>`;
    });
    s += box(-6.3, -5.5, 2.75, 3.3, 15.2, 15.9, { front: '#1f2937' }, { sw: 3 }) + box(5.5, 6.3, 2.75, 3.3, 15.2, 15.9, { front: '#1f2937' }, { sw: 3 });
    // 합창 단상(3단) + 의자 + 보면대
    const items = [];
    const steps = [[14.2, Zb, 0.66], [12.6, 14.2, 0.44], [11.0, 12.6, 0.22]];
    steps.forEach(([z0, z1, h], si) => {
      let t = box(-X, X, 0, h, z0, z1, { front: '#9a6a3f', top: '#c08a55', side: '#7a5230' }, { sw: 4 });
      t += line([-X, h - 0.03, z0], [X, h - 0.03, z0], '#e9c28d', 3);
      items.push({ z: z1 + 10, ax: 0, s: t });
      const cz = z0 + 0.6;
      for (let x = -5.6; x <= 5.6; x += 1.25) {
        if (Math.abs(x) < 0.8) continue;
        const tipped = rnd() < 0.22;
        items.push({ z: cz + 9.9 - si * 0.01, ax: Math.abs(x), s: bb(x, h, cz, tipped ? `<g transform="rotate(${rnd() < 0.5 ? 80 : -80} 0 -20)"><rect x="-26" y="-74" width="52" height="40" rx="8" fill="#f97316" stroke="${OL}" stroke-width="5"/><rect x="-28" y="-38" width="56" height="12" rx="4" fill="#ea580c" stroke="${OL}" stroke-width="4"/></g>` :
          `<path d="M-22,0 L-20,-38 M22,0 L20,-38" stroke="#374151" stroke-width="6"/><rect x="-28" y="-46" width="56" height="12" rx="4" fill="#ea580c" stroke="${OL}" stroke-width="4"/><rect x="-25" y="-92" width="50" height="46" rx="9" fill="#f97316" stroke="${OL}" stroke-width="5"/>`) });
        if (rnd() < 0.6) items.push({ z: cz - 0.3 + 9.9 - si * 0.01, ax: Math.abs(x), s: bb(x + 0.2, h, cz - 0.35, `<path d="M0,0 L0,-100 M-16,0 L16,0" stroke="#111827" stroke-width="5"/><path d="M-30,-104 L30,-112 L28,-78 L-28,-72Z" fill="#111827" stroke="${OL}" stroke-width="3"/><path d="M-24,-100 L24,-106 L22,-84 L-22,-80Z" fill="#f8fafc"/>`) });
      }
    });
    // 그랜드 피아노 (왼쪽)
    {
      const yT = 1.0, yB = 0.66, pts = [];
      const kx0 = -5.5, kx1 = -3.7, z0 = 6.4;
      pts.push([kx0, z0], [kx1, z0], [kx1, z0 + 0.5]);
      for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; pts.push([kx1 - 0.05 - (1 - Math.cos(a)) * 0.45, z0 + 0.5 + Math.sin(a) * 0.9 + i * 0.09]); }
      pts.push([kx0, z0 + 2.4]);
      let t = '';
      for (const [lx, lz] of [[kx0 + 0.15, z0 + 0.2], [kx1 - 0.15, z0 + 0.25], [kx0 + 0.25, z0 + 2.2]]) t += box(lx - 0.06, lx + 0.06, 0, yB, lz, lz + 0.1, { front: '#15151b' }, { sw: 2 });
      const side = pts.slice(1, pts.length - 1);
      for (let i = 0; i < side.length - 1; i++) { const [ax, az] = side[i], [bx2, bz] = side[i + 1]; if (Math.max(ax, bx2) < 0) t += poly([[ax, yB, az], [bx2, yB, bz], [bx2, yT, bz], [ax, yT, az]], '#22222b', { sw: 2.5 }); }
      t += poly(pts.map(([x, z]) => [x, yT, z]), '#2b2b36', { sw: 4 });
      t += poly([[kx0, yB, z0], [kx1, yB, z0], [kx1, yT, z0], [kx0, yT, z0]], '#15151b', { sw: 4 });
      t += box(kx0 + 0.05, kx1 - 0.05, 0.74, 0.8, z0 - 0.3, z0, { front: '#15151b', top: '#f8fafc' }, { sw: 2.5 });
      for (let k = 0; k < 18; k++) { const kx = kx0 + 0.12 + k * 0.095; t += line([kx, 0.801, z0 - 0.3], [kx, 0.801, z0 - 0.12], '#1f2937', k % 7 === 2 || k % 7 === 6 ? 1 : 3.5); }
      t += poly([[kx0, yT, z0 + 0.3], [kx0, yT, z0 + 2.3], [kx0 + 0.6, 2.1, z0 + 1.4]], '#1c1c24', { sw: 4 });
      t += line([kx0 + 0.6, 2.1, z0 + 1.4], [kx0 + 0.75, yT, z0 + 1.2], '#9ca3af', 3);
      t += line([kx1 - 0.2, yT + 0.002, z0 + 0.15], [kx1 - 0.8, yT + 0.002, z0 + 1.6], '#6b7280', 3, 0.7);
      t += box(-5.1, -4.1, 0, 0.48, 5.3, 5.75, { front: '#15151b', top: '#3b3b48' }, { sw: 3 });
      items.push({ z: 8.8, ax: 4.6, s: t });
    }
    // 드럼 세트 (오른쪽)
    items.push({ z: 8.6, ax: 4, s:
      bb(3.4, 0, 8.3, `<path d="M-90,0 L-70,-150 M-110,0 L-70,-150 M-50,0 L-70,-150" stroke="#9ca3af" stroke-width="7"/><ellipse cx="-70" cy="-154" rx="70" ry="14" fill="#facc15" stroke="${OL}" stroke-width="5"/>`) +
      bb(5.0, 0, 8.6, `<path d="M0,0 L0,-170 M-20,0 L0,-170 M20,0 L0,-170" stroke="#9ca3af" stroke-width="7"/><ellipse cx="0" cy="-174" rx="80" ry="16" fill="#eab308" stroke="${OL}" stroke-width="5"/>`) +
      bb(4.2, 0, 8.0, `<ellipse cx="-60" cy="-96" rx="36" ry="22" fill="#b91c1c" stroke="${OL}" stroke-width="5"/><ellipse cx="-60" cy="-102" rx="36" ry="12" fill="#fbf7ea" stroke="${OL}" stroke-width="4"/><ellipse cx="44" cy="-96" rx="36" ry="22" fill="#b91c1c" stroke="${OL}" stroke-width="5"/><ellipse cx="44" cy="-102" rx="36" ry="12" fill="#fbf7ea" stroke="${OL}" stroke-width="4"/>` +
        `<circle cx="0" cy="-58" r="58" fill="#b91c1c" stroke="${OL}" stroke-width="6"/><circle cx="0" cy="-58" r="46" fill="#fbf7ea" stroke="${OL}" stroke-width="4"/><text x="0" y="-44" font-size="34" font-weight="900" text-anchor="middle" fill="#b91c1c" font-family="Arial Black,sans-serif">HY</text>`) +
      bb(5.7, 0, 6.0, `<path d="M-14,0 L0,-60 L14,0" stroke="#4b5563" stroke-width="6" fill="none"/><path d="M0,-50 C-40,-60 -46,-130 -18,-150 L-10,-240 L10,-240 L18,-150 C46,-130 40,-60 0,-50Z" fill="#c2410c" stroke="${OL}" stroke-width="5"/><circle cx="0" cy="-118" r="14" fill="#1c1917"/><path d="M-4,-240 L-4,-60 M4,-240 L4,-60" stroke="#e5e7eb" stroke-width="2"/>`) });
    // 바닥: 악보 · 진액
    for (let i = 0; i < 12; i++) { const x = (rnd() - 0.5) * 6, z = 3 + rnd() * 7, r = (rnd() - 0.5) * 80; s += bb(x, 0.005, z, `<g transform="scale(1,.35) rotate(${f1(r)})"><rect x="-30" y="-40" width="60" height="80" fill="#fbf7ea" stroke="${OL}" stroke-width="4"/><path d="M-22,-24 L22,-24 M-22,-10 L22,-10 M-22,4 L22,4 M-22,18 L22,18" stroke="#94a3b8" stroke-width="3"/></g>`); }
    s += goo(-0.5, 6.6, 0.55, '#8cc63a') + goo(0.8, 10.4, 0.45, '#7a2a20');
    items.push({ z: 4.8, ax: 2, s: barricade(-3.4, -1.3, 4.4, 'F구역') });
    items.push({ z: 4.7, ax: 2.4, s: sandbags(1.4, 3.2, 4.6, 2) });
    s += holo(0, 9.0, 1.0, 'F');
    s += tape(4.4, 2.3, 6.5, 1.4, 11.2);
    s += sortDraw(items);
    return wrap(s, '#fbbf24');
  }
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  // 게임 데이터에서 쓰는 앵커 헬퍼: [x, y(발), 기본 좀비 키] (이미지 비율)
  const anchor = (X, Z, Yf = 0) => [(1000 + F * X / Z) / W, (HZ + F * (CH - Yf) / Z) / H, F * 1.65 / Z / H];
  const point = (X, Y, Z) => [(1000 + F * X / Z) / W, (HZ + F * (CH - Y) / Z) / H];
  return { build: () => ({ bg_cafeteria: cafeteria(), bg_science: science(), bg_music: music() }), anchor, point };
})();
