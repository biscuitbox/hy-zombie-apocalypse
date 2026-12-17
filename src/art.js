// =========================================================================
// HY 좀비 아포칼립스 — 벡터 몬스터 아트 (시트 화풍: 굵은 외곽선 · 셀 음영 · 녹회색 피부 · 형광 눈)
// 모든 그림은 SVG 문자열로 만들어 부팅 시 한 번 캔버스로 굽는다.
// =========================================================================
const ART = (() => {
  const OL = '#211c1a';
  const SKIN = { l: '#a7be9f', m: '#88a285', d: '#5f775f' };
  const BLOOD = '#76291f';
  const f1 = (n) => (+n).toFixed(1);
  const P = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ',' + f1(p[1])).join('');
  const S = (pts) => { // smooth path through points (quadratic midpoints)
    if (pts.length < 3) return P(pts);
    let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += `Q${f1(pts[i][0])},${f1(pts[i][1])} ${f1(mx)},${f1(my)}`;
    }
    const L = pts[pts.length - 1];
    return d + `L${f1(L[0])},${f1(L[1])}`;
  };
  const svg = (w, h, body, defs = '') =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}` +
    `<filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter></defs>${body}</svg>`;

  // 굵은 외곽선 소시지 팔다리 + 한쪽 음영
  function limb(pts, w, fill, shade, ol = OL) {
    const d = S(pts);
    return `<path d="${d}" fill="none" stroke="${ol}" stroke-width="${w + 10}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="${shade}" stroke-width="${f1(w * 0.36)}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${f1(w * 0.24)},${f1(w * 0.05)})" opacity=".9"/>`;
  }
  // 갈고리 손 (손가락 4개 + 손톱)
  function claw(x, y, ang, s, skin = SKIN) {
    let out = '';
    for (let i = 0; i < 4; i++) {
      const a = ang + (i - 1.5) * 0.36;
      const k = i === 0 || i === 3 ? 1.05 : 1.3;
      const ex = x + Math.cos(a) * s * k, ey = y + Math.sin(a) * s * k;
      const mx = x + Math.cos(a + 0.12) * s * 0.75, my = y + Math.sin(a + 0.12) * s * 0.75;
      out += limb([[x, y], [mx, my], [ex, ey]], s * 0.3, skin.l, skin.m);
      out += `<path d="M${f1(ex)},${f1(ey)} l${f1(Math.cos(a) * s * 0.22)},${f1(Math.sin(a) * s * 0.22)}" stroke="#e8e0c4" stroke-width="${f1(s * 0.16)}" stroke-linecap="round"/>`;
    }
    out += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(s * 0.55)}" fill="${skin.l}" stroke="${OL}" stroke-width="5"/>`;
    out += `<path d="M${f1(x + s * 0.1)},${f1(y - s * 0.4)} a${f1(s * 0.5)},${f1(s * 0.5)} 0 0 1 ${f1(s * 0.1)},${f1(s * 0.8)}" fill="none" stroke="${skin.m}" stroke-width="${f1(s * 0.2)}"/>`;
    return out;
  }
  function shoe(x, y, dir, col, sole = '#e7e2d6') {
    const k = dir;
    return `<path d="M${f1(x - 16 * k)},${f1(y - 14)} C${f1(x - 22 * k)},${f1(y + 4)} ${f1(x - 18 * k)},${f1(y + 14)} ${f1(x)},${f1(y + 14)} L${f1(x + 34 * k)},${f1(y + 14)} C${f1(x + 46 * k)},${f1(y + 14)} ${f1(x + 44 * k)},${f1(y - 2)} ${f1(x + 26 * k)},${f1(y - 6)} L${f1(x + 12 * k)},${f1(y - 16)} Z" fill="${col}" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M${f1(x - 17 * k)},${f1(y + 8)} L${f1(x + 42 * k)},${f1(y + 8)}" stroke="${sole}" stroke-width="5"/>`;
  }
  // 찢어진 구멍 (피부 노출)
  function tear(x, y, r, skin = SKIN) {
    const pts = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, rr = r * (i % 2 ? 0.55 : 1);
      pts.push([x + Math.cos(a) * rr * 1.2, y + Math.sin(a) * rr]);
    }
    return `<path d="${P(pts)}Z" fill="${skin.m}" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  function stain(x, y, r, op = 0.75) {
    return `<path d="M${f1(x - r)},${f1(y)} q${f1(r * 0.3)},${f1(-r * 1.1)} ${f1(r)},${f1(-r * 0.6)} q${f1(r * 1.2)},${f1(-r * 0.2)} ${f1(r * 0.8)},${f1(r * 0.8)} q${f1(-r * 0.2)},${f1(r * 1.3)} ${f1(-r * 0.9)},${f1(r * 0.6)} q${f1(-r * 0.2)},${f1(r * 0.9)} ${f1(-r * 0.4)},${f1(r * 0.1)}Z" fill="${BLOOD}" opacity="${op}"/>`;
  }
  // ----- 머리카락 -----
  const HAIR = {
      messy: `<path d="M-50,-14 C-62,-46 -40,-74 -6,-74 C10,-86 26,-74 34,-70 C56,-66 62,-36 52,-12 L44,-30 L36,-14 L28,-40 L14,-24 L4,-46 L-8,-26 L-20,-44 L-30,-22 L-40,-36 Z"/>`,
      spiky: `<path d="M-52,-10 L-62,-40 L-44,-38 L-50,-66 L-26,-56 L-22,-86 L-4,-64 L8,-90 L18,-64 L38,-80 L38,-54 L62,-56 L50,-30 L60,-12 L44,-20 L36,-36 L22,-28 L8,-42 L-6,-28 L-20,-40 L-32,-22 L-44,-30 Z"/>`,
      long: `<path d="M-52,-4 C-64,-60 -30,-82 2,-80 C40,-80 64,-56 54,-2 L48,-26 C40,-40 26,-46 10,-44 L4,-30 L-6,-46 C-24,-46 -40,-34 -46,-18 Z"/>`,
      buzz: `<path d="M-48,-22 C-50,-60 -20,-70 2,-70 C30,-70 52,-58 50,-22 C40,-40 -36,-42 -48,-22 Z"/>`,
      bun: `<path d="M-50,-14 C-58,-60 -24,-74 2,-74 C34,-74 58,-56 50,-14 C40,-38 -36,-40 -50,-14 Z"/><circle cx="6" cy="-82" r="20"/>`,
      none: ''
    };
  // ----- 좀비 머리 -----
  function head(o) {
    const { x, y, s = 1, tilt = 0, hair = 'messy', hairCol = '#3b2f2a', eye = '#efff8c', mouth = 'open', glasses = false, skin = SKIN, extra = '', back = '' } = o;
    const hairPaths = HAIR;
    const h = hairPaths[hair] ?? '';
    const mouths = {
      open: `<path d="M-24,26 Q0,18 24,26 L20,48 Q0,56 -20,48 Z" fill="#3a1717" stroke="${OL}" stroke-width="4"/>` +
        `<path d="M-21,27 L-16,35 L-11,25 L-5,35 L0,24 L6,35 L11,25 L16,35 L21,27 Z" fill="#ece4c6" stroke="${OL}" stroke-width="2"/>` +
        `<path d="M-18,48 L-14,40 L-9,49 L-3,40 L2,50 L8,40 L13,49 L18,42 Z" fill="#ece4c6" stroke="${OL}" stroke-width="2"/>`,
      grin: `<path d="M-26,30 Q0,46 26,30 Q0,40 -26,30 Z" fill="#3a1717" stroke="${OL}" stroke-width="4"/>` +
        `<path d="M-20,32 L-16,38 L-12,33 L-7,39 L-2,34 L3,40 L8,34 L13,38 L18,32" fill="none" stroke="#ece4c6" stroke-width="3"/>`,
      shh: `<ellipse cx="0" cy="34" rx="9" ry="7" fill="#3a1717" stroke="${OL}" stroke-width="4"/>`,
      maw: `<path d="M-34,18 Q0,8 34,18 L28,62 Q0,74 -28,62 Z" fill="#2a0e0e" stroke="${OL}" stroke-width="5"/>` +
        `<path d="M-30,19 L-24,32 L-18,17 L-11,32 L-4,15 L3,32 L10,15 L17,32 L24,17 L30,30 L32,19Z" fill="#efe6c4" stroke="${OL}" stroke-width="2.5"/>` +
        `<path d="M-26,62 L-20,50 L-13,64 L-5,50 L2,66 L9,50 L16,64 L23,52 L27,62Z" fill="#efe6c4" stroke="${OL}" stroke-width="2.5"/>`
    };
    const eyes = `<ellipse cx="-20" cy="-2" rx="17" ry="13" fill="${skin.d}" opacity=".85"/><ellipse cx="20" cy="-2" rx="17" ry="13" fill="${skin.d}" opacity=".85"/>` +
      `<circle cx="-19" cy="-1" r="17" fill="${eye}" opacity=".45" filter="url(#gl)"/><circle cx="19" cy="-1" r="17" fill="${eye}" opacity=".45" filter="url(#gl)"/>` +
      `<circle cx="-19" cy="-1" r="10.5" fill="${eye}" stroke="${OL}" stroke-width="3.5"/><circle cx="19" cy="-1" r="10.5" fill="${eye}" stroke="${OL}" stroke-width="3.5"/>` +
      `<circle cx="-19" cy="-3" r="4" fill="#fffde8"/><circle cx="19" cy="-3" r="4" fill="#fffde8"/>` +
      `<circle cx="-18" cy="1" r="2.4" fill="#1a1512"/><circle cx="20" cy="1" r="2.4" fill="#1a1512"/>`;
    const brows = `<path d="M-36,-20 L-8,-12" stroke="${OL}" stroke-width="6" stroke-linecap="round"/><path d="M36,-20 L8,-12" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>`;
    const gl = glasses ? `<g fill="none" stroke="${OL}" stroke-width="4"><circle cx="-19" cy="-1" r="15"/><circle cx="19" cy="-1" r="15"/><path d="M-4,-2 L4,-2 M-34,-4 L-48,-8 M34,-4 L48,-8"/></g><path d="M-26,-10 L-14,4" stroke="#fff" stroke-width="2" opacity=".7"/>` : '';
    return `<g transform="translate(${f1(x)},${f1(y)}) rotate(${f1(tilt)}) scale(${s})">${back}` +
      `<ellipse cx="-49" cy="4" rx="9" ry="13" fill="${skin.m}" stroke="${OL}" stroke-width="4.5"/><ellipse cx="49" cy="4" rx="9" ry="13" fill="${skin.m}" stroke="${OL}" stroke-width="4.5"/>` +
      `<path d="M-48,-10 C-52,-64 52,-64 48,-10 C47,22 36,48 18,60 L-18,60 C-36,48 -47,22 -48,-10 Z" fill="${skin.l}" stroke="${OL}" stroke-width="5.5"/>` +
      `<path d="M18,-56 C54,-38 52,22 18,60 C34,30 40,-12 18,-56 Z" fill="${skin.m}"/>` +
      `<path d="M-30,-40 q8,6 4,16 M30,28 q6,-2 10,6" stroke="${skin.d}" stroke-width="3" fill="none"/>` +
      `<path d="M-38,14 l10,12 M-34,12 l8,10" stroke="${BLOOD}" stroke-width="3" opacity=".8"/>` +
      eyes + brows + `<path d="M-5,10 L0,4 L5,10 Z" fill="${skin.d}" stroke="${OL}" stroke-width="2.5"/>` + (mouths[mouth] || '') + gl +
      (h ? `<g fill="${hairCol}" stroke="${OL}" stroke-width="5" stroke-linejoin="round">${h}</g>` : '') + extra + `</g>`;
  }

  // ----- 몸통 종류 -----
  function torso(o) {
    const { x, y, type = 'blazer', col = '#2c3550', col2 = '#f1eee4', tie = '#9b2230', num = '', w = 1, skin = SKIN, text = '', len = 170, clean = false } = o;
    const id = 'c' + Math.random().toString(36).slice(2, 8);
    const sw = 66 * w, ww = 52 * w;
    const outline = `M${-sw},10 C${-sw - 6},60 ${-ww - 6},120 ${-ww},${len} L${-ww * 0.6},${len - 12} L${-ww * 0.3},${len + 4} L0,${len - 10} L${ww * 0.3},${len + 6} L${ww * 0.62},${len - 10} L${ww},${len} C${ww + 6},120 ${sw + 6},60 ${sw},10 C${sw * 0.6},-6 ${-sw * 0.6},-6 ${-sw},10 Z`;
    let inner = '';
    if (type === 'blazer') {
      inner += `<path d="M-24,-2 L0,78 L24,-2 Z" fill="${col2}"/><path d="M-9,8 L9,8 L13,92 L0,106 L-13,92 Z" fill="${tie}" stroke="${OL}" stroke-width="3.5"/>` +
        `<path d="M-30,-2 L-6,96 L-40,60 L-26,40 Z M30,-2 L6,96 L40,60 L26,40 Z" fill="${col}" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/>` +
        `<circle cx="-6" cy="122" r="4" fill="#c9b27a" stroke="${OL}" stroke-width="2"/><circle cx="-6" cy="146" r="4" fill="#c9b27a" stroke="${OL}" stroke-width="2"/>`;
    } else if (type === 'jersey') {
      inner += `<path d="M-26,-4 Q0,26 26,-4" fill="none" stroke="${col2}" stroke-width="9"/>` +
        (num ? `<text x="0" y="96" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="64" text-anchor="middle" fill="${col2}" stroke="${OL}" stroke-width="4" paint-order="stroke">${num}</text>` : '');
    } else if (type === 'hoodie') {
      inner += `<path d="M-40,0 Q0,40 40,0 Q20,-14 0,-12 Q-20,-14 -40,0Z" fill="${col2}" stroke="${OL}" stroke-width="4"/><path d="M-10,22 L-14,64 M10,22 L14,64" stroke="${OL}" stroke-width="3"/>` +
        `<path d="M-34,110 L34,110 L30,150 L-30,150Z" fill="none" stroke="${OL}" stroke-width="3.5"/>`;
    } else if (type === 'cook') {
      inner += `<path d="M-30,-2 L0,40 L30,-2" fill="none" stroke="${OL}" stroke-width="3.5"/>` +
        [30, 62, 94, 126].map((yy) => `<circle cx="-16" cy="${yy}" r="5" fill="#d8dde2" stroke="${OL}" stroke-width="2"/><circle cx="16" cy="${yy}" r="5" fill="#d8dde2" stroke="${OL}" stroke-width="2"/>`).join('');
    } else if (type === 'robe') {
      inner += `<path d="M-20,-2 L0,40 L20,-2 Z" fill="${col2}"/><path d="M0,40 L0,${len}" stroke="${OL}" stroke-width="3"/>`;
    }
    const shade = `<rect x="${f1(sw * 0.32)}" y="-20" width="${f1(sw)}" height="${len + 30}" fill="#000" opacity=".22"/>`;
    const tears = clean ? '' : tear(-ww * 0.55, len - 40, 13, skin) + tear(ww * 0.45, 70, 9, skin) + stain(-ww * 0.2, 130, 12) + stain(ww * 0.5, 40, 8, 0.6);
    const tx = text ? `<text x="0" y="${len * 0.5}" font-family="sans-serif" font-weight="900" font-size="26" text-anchor="middle" fill="#fff" stroke="${OL}" stroke-width="3" paint-order="stroke">${text}</text>` : '';
    return `<g transform="translate(${f1(x)},${f1(y)})"><clipPath id="${id}"><path d="${outline}"/></clipPath>` +
      `<path d="${outline}" fill="${col}"/><g clip-path="url(#${id})">${inner}${tears}${tx}${shade}</g>` +
      `<path d="${outline}" fill="none" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/></g>`;
  }
  function skirt(x, y, col, w = 1) {
    const id = 'k' + Math.random().toString(36).slice(2, 8);
    const d = `M${-50 * w},0 L${50 * w},0 L${70 * w},78 L${40 * w},70 L${22 * w},84 L0,72 L${-24 * w},86 L${-44 * w},70 L${-70 * w},80 Z`;
    let pleats = '';
    for (let i = -3; i <= 3; i++) pleats += `<path d="M${i * 14 * w},2 L${i * 20 * w},80" stroke="${OL}" stroke-width="2.5" opacity=".7"/>`;
    const plaid = `<path d="M-80,30 L80,30 M-80,52 L80,52" stroke="#6b2236" stroke-width="5" opacity=".6"/>`;
    return `<g transform="translate(${x},${y})"><clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${col}"/>` +
      `<g clip-path="url(#${id})">${plaid}${pleats}<rect x="16" y="-4" width="80" height="100" fill="#000" opacity=".22"/></g>` +
      `<path d="${d}" fill="none" stroke="${OL}" stroke-width="5.5" stroke-linejoin="round"/></g>`;
  }
  function arm(sh, el, hd, sleeve, sleeveShade, opt = {}) {
    const skin = opt.skin || SKIN;
    const ex = el[0] + (hd[0] - el[0]) * 0.25, ey = el[1] + (hd[1] - el[1]) * 0.25;
    let out = limb([el, hd], opt.fw || 24, skin.l, skin.m);
    out += limb([sh, [(sh[0] + el[0]) / 2 + (opt.bend || 0), (sh[1] + el[1]) / 2], [ex, ey]], opt.uw || 34, sleeve, sleeveShade);
    if (!opt.noClaw) out += claw(hd[0], hd[1], Math.atan2(hd[1] - el[1], hd[0] - el[0]), opt.hs || 22, skin);
    else if (opt.hand) out += `<circle cx="${f1(hd[0])}" cy="${f1(hd[1])}" r="${f1(opt.hand)}" fill="${skin.l}" stroke="${OL}" stroke-width="5"/><path d="M${f1(hd[0] - opt.hand * 0.5)},${f1(hd[1] - opt.hand * 0.2)} q${f1(opt.hand * 0.4)},${f1(-opt.hand * 0.5)} ${f1(opt.hand)},0" fill="none" stroke="${skin.m}" stroke-width="3"/>`;
    return out;
  }
  function leg(hip, knee, ank, col, shadeCol, shoeCol, dir = 1, opt = {}) {
    const skin = opt.skin || SKIN;
    let out = '';
    const ax = ank[0], ay = ank[1];
    if (opt.bare) out += limb([hip, knee, ank], opt.w || 30, skin.l, skin.m);
    else {
      out += limb([[ax, ay - 30], [ax, ay - 4]], 22, opt.sock || skin.l, opt.sock ? '#b9b4a8' : skin.m);
      out += limb([hip, knee, [ax, ay - 26]], opt.w || 36, col, shadeCol);
    }
    out += shoe(ax - 4 * dir, ay + 6, dir, shoeCol, opt.sole);
    return out;
  }

  // =========================================================================
  // 캐릭터별 구성
  // =========================================================================
  const navy = '#29324c', navyS = '#1c2337';
  const CHAR = {};

  // 기본 좀비 남학생: 한 팔 뻗고 한 팔은 축 늘어진 비틀걸음
  CHAR.student_m = () => svg(360, 600,
    arm([236, 210], [282, 280], [300, 340], navy, navyS, { hs: 22 }) +
    leg([152, 360], [138, 460], [134, 560], '#3a3f4b', '#2a2e37', '#2b2a2e', -1) +
    leg([206, 360], [226, 458], [236, 562], '#3a3f4b', '#2a2e37', '#2b2a2e', 1) +
    torso({ x: 180, y: 196, col: navy, tie: '#9b2230' }) +
    arm([122, 212], [76, 236], [44, 196], navy, navyS, { hs: 26 }) +
    head({ x: 186, y: 150, s: 0.86, tilt: 9, hair: 'messy' }));

  // 기본 좀비 여학생: 긴 머리, 두 팔을 앞으로
  CHAR.student_f = () => svg(360, 600,
    `<path d="M126,140 C100,230 112,300 130,330 L234,330 C252,290 262,210 238,120 Z" fill="#2a211f" stroke="${OL}" stroke-width="5"/>` +
    arm([234, 208], [290, 236], [318, 214], navy, navyS, { hs: 22 }) +
    leg([158, 384], [150, 470], [146, 562], null, null, '#3d2a22', -1, { bare: true, w: 26 }) +
    leg([202, 384], [214, 470], [222, 562], null, null, '#3d2a22', 1, { bare: true, w: 26 }) +
    limb([[146, 520], [146, 548]], 22, '#f1eee6', '#bdb7aa') + limb([[222, 520], [222, 548]], 22, '#f1eee6', '#bdb7aa') +
    skirt(180, 352, '#3b3f5e', 1) +
    torso({ x: 180, y: 196, col: navy, tie: '#c2304a', len: 160, w: 0.92 }) +
    arm([126, 210], [86, 250], [62, 228], navy, navyS, { hs: 22 }) +
    head({ x: 182, y: 150, s: 0.86, tilt: -7, hair: 'long', hairCol: '#2a211f', mouth: 'open' }));

  // 배구 스파이크 좀비: 점프하며 한 팔을 머리 위로
  CHAR.volley_spiker = () => svg(380, 620,
    `<circle cx="300" cy="64" r="44" fill="#f6f1e1" stroke="${OL}" stroke-width="6"/><path d="M262,46 Q300,70 336,40 M268,96 Q292,60 296,22 M318,100 Q306,70 330,52" fill="none" stroke="#2b6cc4" stroke-width="7"/><path d="M262,46 Q300,70 336,40 M268,96 Q292,60 296,22 M318,100 Q306,70 330,52" fill="none" stroke="#f2c230" stroke-width="3"/>` +
    arm([126, 236], [86, 296], [96, 352], '#f2c230', '#c99a12', { hs: 22 }) +
    leg([162, 386], [118, 452], [146, 540], '#1f3f82', '#162d5d', '#e9e6de', -1, { sock: '#f4f1e8', w: 34 }) +
    leg([214, 386], [262, 440], [250, 528], '#1f3f82', '#162d5d', '#e9e6de', 1, { sock: '#f4f1e8', w: 34 }) +
    torso({ x: 184, y: 222, type: 'jersey', col: '#f2c230', col2: '#1f3f82', num: '12', len: 170 }) +
    arm([238, 232], [268, 160], [292, 104], '#f2c230', '#c99a12', { hs: 24 }) +
    head({ x: 178, y: 174, s: 0.86, tilt: -12, hair: 'spiky', hairCol: '#4a3426', extra: `<path d="M-50,-26 Q0,-44 50,-26" stroke="#e9e3d2" stroke-width="12" fill="none"/>` }));

  // 구름다리 낙하 좀비: 사지를 벌리고 추락
  CHAR.bridge_jumper = () => svg(420, 560,
    arm([150, 210], [94, 150], [60, 90], navy, navyS, { hs: 24 }) +
    arm([262, 210], [326, 160], [366, 104], navy, navyS, { hs: 24 }) +
    leg([178, 370], [128, 440], [92, 512], '#3a3f4b', '#2a2e37', '#2b2a2e', -1) +
    leg([236, 370], [286, 438], [320, 506], '#3a3f4b', '#2a2e37', '#2b2a2e', 1) +
    `<path d="M200,210 Q170,120 120,92 Q150,130 156,206 Z" fill="#1d6fb8" stroke="${OL}" stroke-width="4"/>` +
    torso({ x: 206, y: 196, col: navy, tie: '#1d6fb8' }) +
    head({ x: 206, y: 144, s: 0.88, tilt: 4, hair: 'spiky', hairCol: '#2e2622', mouth: 'maw' }));

  // 방송부 삼각대 좀비: 헤드셋 + 철제 삼각대 방패 + 카메라
  CHAR.tripod_shield = () => svg(380, 620,
    leg([162, 380], [150, 470], [146, 566], '#2c3240', '#1f2430', '#2b2a2e', -1) +
    leg([216, 380], [228, 470], [234, 566], '#2c3240', '#1f2430', '#2b2a2e', 1) +
    torso({ x: 190, y: 212, col: '#3b4352', col2: '#e9e5da', tie: '#334155' }) +
    `<rect x="72" y="262" width="34" height="22" rx="4" fill="#b91c1c" stroke="${OL}" stroke-width="4"/><text x="89" y="279" font-size="14" font-weight="900" text-anchor="middle" fill="#fff" font-family="sans-serif">ON</text>` +
    `<g stroke="${OL}" stroke-linecap="round"><path d="M190,300 L96,590 M190,300 L284,590 M190,300 L190,600" stroke-width="22"/><path d="M190,300 L96,590 M190,300 L284,590 M190,300 L190,600" stroke="#9aa4b2" stroke-width="12"/><path d="M130,470 L250,470" stroke-width="16"/><path d="M130,470 L250,470" stroke="#cfd6df" stroke-width="7"/></g>` +
    `<rect x="122" y="238" width="136" height="76" rx="12" fill="#2b2f36" stroke="${OL}" stroke-width="6"/><circle cx="190" cy="276" r="28" fill="#111827" stroke="#9aa4b2" stroke-width="6"/><circle cx="190" cy="276" r="14" fill="#38bdf8" opacity=".85"/><circle cx="182" cy="268" r="5" fill="#fff"/><rect x="214" y="224" width="30" height="16" rx="3" fill="#3f4652" stroke="${OL}" stroke-width="4"/>` +
    arm([126, 228], [104, 280], [128, 300], '#3b4352', '#2a303b', { hs: 20 }) +
    arm([254, 228], [276, 280], [252, 300], '#3b4352', '#2a303b', { hs: 20 }) +
    `<rect x="60" y="326" width="64" height="28" rx="6" fill="#b91c1c" stroke="${OL}" stroke-width="4"/><text x="92" y="346" font-size="17" font-weight="900" text-anchor="middle" fill="#fff" font-family="sans-serif">방송부</text>` +
    head({ x: 192, y: 164, s: 0.86, tilt: -4, hair: 'buzz', hairCol: '#2d2420', extra: `<path d="M-56,-4 C-60,-70 60,-70 56,-4" fill="none" stroke="#1f2937" stroke-width="10"/><rect x="-66" y="-14" width="18" height="30" rx="6" fill="#374151" stroke="${OL}" stroke-width="4"/><rect x="48" y="-14" width="18" height="30" rx="6" fill="#374151" stroke="${OL}" stroke-width="4"/><path d="M-58,14 Q-50,40 -20,40" fill="none" stroke="#1f2937" stroke-width="5"/>` }));

  // 정숙 망령: 손가락을 입에 댄 반투명 도서관 망령, 하반신은 연기
  CHAR.hush_wraith = () => svg(380, 600,
    `<path d="M110,330 C90,420 140,470 120,560 C160,520 170,590 200,540 C220,600 250,520 280,566 C262,470 300,420 270,330 Z" fill="#5b4b9a" opacity=".55" stroke="#c4b5fd" stroke-width="4"/>` +
    `<path d="M130,340 C120,420 160,460 150,520 M240,340 C250,420 220,470 236,530" stroke="#ddd6fe" stroke-width="4" fill="none" opacity=".6"/>` +
    torso({ x: 190, y: 196, type: 'robe', col: '#3f3577', col2: '#d7d0f2', len: 160, skin: { l: '#b9c6c9', m: '#97a8ad', d: '#6c7c84' } }) +
    arm([128, 212], [92, 280], [104, 336], '#3f3577', '#2d2558', { hs: 20, skin: { l: '#b9c6c9', m: '#97a8ad', d: '#6c7c84' } }) +
    `<g transform="translate(36,300) rotate(-10)"><rect x="0" y="0" width="74" height="48" rx="4" fill="#efe9d8" stroke="${OL}" stroke-width="4"/><text x="37" y="34" font-size="28" font-weight="900" text-anchor="middle" fill="#7c2d12" font-family="sans-serif">쉿!</text></g>` +
    head({ x: 190, y: 146, s: 0.86, tilt: 3, hair: 'long', hairCol: '#2b2440', mouth: 'shh', eye: '#d8ccff', skin: { l: '#b9c6c9', m: '#97a8ad', d: '#6c7c84' } }) +
    arm([250, 214], [280, 232], [204, 168], '#3f3577', '#2d2558', { noClaw: true, skin: { l: '#b9c6c9', m: '#97a8ad', d: '#6c7c84' } }) +
    limb([[204, 172], [196, 150]], 12, '#b9c6c9', '#97a8ad') + `<circle cx="210" cy="176" r="13" fill="#b9c6c9" stroke="${OL}" stroke-width="5"/>`);

  // 벚꽃 고목 변이 타이탄 (최종 보스)
  const BARK = { l: '#8f9a74', m: '#6f7a58', d: '#4c5540' };
  const blossom = (x, y, r) => {
    let o = '';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - 1.57;
      o += `<ellipse cx="${f1(x + Math.cos(a) * r * 0.6)}" cy="${f1(y + Math.sin(a) * r * 0.6)}" rx="${f1(r * 0.55)}" ry="${f1(r * 0.42)}" transform="rotate(${f1(a * 57.3)} ${f1(x + Math.cos(a) * r * 0.6)} ${f1(y + Math.sin(a) * r * 0.6)})" fill="#f9b7d1" stroke="#9d3b65" stroke-width="2"/>`;
    }
    return o + `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 0.28)}" fill="#fde68a" stroke="#9d3b65" stroke-width="1.5"/>`;
  };
  const cluster = (x, y, n, sp) => { let o = ''; for (let i = 0; i < n; i++) { const a = i * 2.39996, r = sp * Math.sqrt(i / n); o += blossom(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, 13 + (i % 3) * 3); } return o; };
  CHAR.boss_titan = () => svg(640, 720,
    // 등에서 자라난 벚나무 가지
    `<g stroke="${OL}" stroke-linecap="round" fill="none"><path d="M250,230 C200,160 150,120 80,90 M260,210 C240,120 230,80 190,30 M390,230 C440,150 500,120 570,92 M380,210 C400,120 420,70 470,26" stroke-width="30"/>` +
    `<path d="M250,230 C200,160 150,120 80,90 M260,210 C240,120 230,80 190,30 M390,230 C440,150 500,120 570,92 M380,210 C400,120 420,70 470,26" stroke="#5a3a2a" stroke-width="20"/></g>` +
    cluster(84, 88, 16, 64) + cluster(196, 36, 14, 56) + cluster(566, 92, 16, 64) + cluster(466, 30, 14, 56) + cluster(320, 70, 10, 50) +
    // 다리
    leg([262, 520], [236, 610], [228, 690], '#3a2a24', '#2a1d18', '#2b2420', -1, { w: 66 }) +
    leg([378, 520], [404, 610], [414, 690], '#3a2a24', '#2a1d18', '#2b2420', 1, { w: 66 }) +
    // 뒷팔
    arm([430, 270], [520, 380], [548, 488], '#4a2f28', '#331f1a', { uw: 78, fw: 60, hs: 48, skin: BARK }) +
    // 몸통 (껍질 피부 + 찢어진 체육복)
    torso({ x: 320, y: 238, col: '#5b1d1d', col2: '#e9dcc4', w: 2.05, len: 300, type: 'hoodie', skin: BARK }) +
    `<g stroke="${BARK.d}" stroke-width="5" fill="none" opacity=".9"><path d="M250,300 q20,40 0,80 M300,270 q-14,60 10,120 M360,300 q18,50 -4,110 M410,280 q-10,40 8,90"/></g>` +
    cluster(214, 250, 6, 26) + cluster(430, 420, 5, 24) +
    // 앞팔 (거대 주먹)
    arm([212, 270], [128, 380], [104, 486], '#4a2f28', '#331f1a', { uw: 80, fw: 62, hs: 50, skin: BARK }) +
    head({ x: 320, y: 186, s: 1.55, tilt: -3, hair: 'none', mouth: 'maw', eye: '#ff7eb6', skin: BARK,
      extra: `<path d="M-44,-36 l-14,-40 l16,18 l4,-30 l10,34 M44,-36 l14,-40 l-16,18 l-4,-30 l-10,34" fill="#5a3a2a" stroke="${OL}" stroke-width="4"/>` + blossom(-30, -52, 12) + blossom(26, -56, 14) }));

  // 박쥐 (3프레임 날갯짓) — 색 변형으로 스테이지별 박쥐 제작
  function bat(frame, c) {
    const up = [-0.9, 0, 0.75][frame];
    const wing = (dir) => {
      const tipY = 110 - up * 90, midY = 120 - up * 50;
      const xs = (v) => 200 + dir * v;
      const d = `M${xs(28)},118 L${xs(70)},${f1(midY - 20)} L${xs(130)},${f1(tipY - 24)} L${xs(186)},${f1(tipY)} L${xs(160)},${f1(tipY + 34)} L${xs(150)},${f1(tipY + 60)} L${xs(118)},${f1(midY + 34)} L${xs(98)},${f1(midY + 58)} L${xs(70)},${f1(midY + 34)} L${xs(40)},150 Z`;
      return `<path d="${d}" fill="${c.wing}" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
        `<path d="M${xs(40)},126 L${xs(130)},${f1(tipY - 20)} M${xs(70)},${f1(midY - 14)} L${xs(150)},${f1(tipY + 56)} M${xs(60)},${f1(midY)} L${xs(98)},${f1(midY + 54)}" stroke="${c.bone}" stroke-width="4" fill="none" opacity=".8"/>`;
    };
    return svg(400, 240,
      wing(-1) + wing(1) +
      `<ellipse cx="200" cy="132" rx="44" ry="50" fill="${c.body}" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M168,98 L160,52 L186,86 Z M232,98 L240,52 L214,86 Z" fill="${c.body}" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M176,150 Q200,170 224,150" fill="none" stroke="${OL}" stroke-width="4"/>` +
      `<circle cx="182" cy="122" r="16" fill="${c.eye}" opacity=".5" filter="url(#gl)"/><circle cx="218" cy="122" r="16" fill="${c.eye}" opacity=".5" filter="url(#gl)"/>` +
      `<ellipse cx="183" cy="122" rx="9" ry="8" fill="${c.eye}" stroke="${OL}" stroke-width="3"/><ellipse cx="217" cy="122" rx="9" ry="8" fill="${c.eye}" stroke="${OL}" stroke-width="3"/>` +
      `<path d="M186,146 L190,162 L194,147 Z M206,147 L210,162 L214,146 Z" fill="#fff" stroke="${OL}" stroke-width="2"/>` +
      (c.extra || ''));
  }
  const BATS = {
    bat_scout: { wing: '#3f3a7a', body: '#2c285a', bone: '#7c74c9', eye: '#b7f34a' },
    bat_gym: { wing: '#0e6b55', body: '#0b4a3b', bone: '#5eead4', eye: '#67e8f9', extra: `<circle cx="200" cy="60" r="10" fill="#67e8f9" opacity=".6" filter="url(#gl)"/>` },
    bat_canopy: { wing: '#2f6b3a', body: '#21492a', bone: '#9be38f', eye: '#fde047' },
    bat_shadow: { wing: '#1b2233', body: '#0f1422', bone: '#475569', eye: '#38bdf8' },
    bat_sakura: { wing: '#d9579a', body: '#9d2f68', bone: '#fbcfe8', eye: '#fef08a', extra: blossom(150, 76, 12) + blossom(252, 80, 10) },
    bat_blood: { wing: '#8e1b3a', body: '#5f0f25', bone: '#fb7185', eye: '#ffd1dc', extra: `<path d="M190,178 q4,18 0,26 M212,176 q4,14 0,20" stroke="#b91c1c" stroke-width="5" stroke-linecap="round"/>` }
  };
  // 감염 까마귀
  function crow(frame) {
    const up = [-0.8, 0.1, 0.8][frame];
    const wing = (dir) => {
      const xs = (v) => 200 + dir * v, ty = 100 - up * 80;
      let feathers = '';
      for (let i = 0; i < 5; i++) feathers += `L${xs(120 + i * 16)},${f1(ty + i * 14 + (i % 2) * 8)} L${xs(112 + i * 16)},${f1(ty + 20 + i * 14)} `;
      return `<path d="M${xs(30)},120 L${xs(80)},${f1(ty - 10)} L${xs(120)},${f1(ty - 6)} ${feathers} L${xs(90)},${f1(150 - up * 20)} L${xs(40)},150 Z" fill="#1f2430" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
        `<path d="M${xs(60)},128 L${xs(130)},${f1(ty + 30)}" stroke="#4b5563" stroke-width="4"/>`;
    };
    return svg(400, 240, wing(-1) + wing(1) +
      `<path d="M168,180 L200,222 L232,180 Z" fill="#1f2430" stroke="${OL}" stroke-width="5"/>` +
      `<ellipse cx="200" cy="140" rx="40" ry="48" fill="#262b38" stroke="${OL}" stroke-width="6"/>` +
      `<circle cx="200" cy="96" r="30" fill="#262b38" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M186,104 L200,140 L214,104 Z" fill="#d6a033" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>` +
      `<circle cx="187" cy="92" r="12" fill="#ef4444" opacity=".55" filter="url(#gl)"/><circle cx="213" cy="92" r="12" fill="#ef4444" opacity=".55" filter="url(#gl)"/>` +
      `<circle cx="187" cy="92" r="6.5" fill="#ff5a5a" stroke="${OL}" stroke-width="2.5"/><circle cx="213" cy="92" r="6.5" fill="#ff5a5a" stroke="${OL}" stroke-width="2.5"/>` +
      `<path d="M176,150 l8,10 M220,146 l-6,12" stroke="#5b7a4f" stroke-width="5"/>`);
  }
  // 날개 저주 고서적 (페이지 날개 + 표지 눈 + 이빨)
  function tome(frame) {
    const up = [-0.7, 0.1, 0.8][frame];
    const page = (dir) => {
      const xs = (v) => 200 + dir * v, ty = 86 - up * 70;
      return `<path d="M${xs(10)},90 Q${xs(70)},${f1(ty - 30)} ${xs(150)},${f1(ty)} L${xs(160)},${f1(ty + 60)} Q${xs(80)},${f1(ty + 50)} ${xs(10)},170 Z" fill="#f1e6c8" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
        `<path d="M${xs(30)},${f1(110 - up * 10)} Q${xs(80)},${f1(ty + 4)} ${xs(140)},${f1(ty + 16)} M${xs(30)},${f1(130 - up * 6)} Q${xs(80)},${f1(ty + 22)} ${xs(140)},${f1(ty + 34)}" stroke="#9c8a6a" stroke-width="3" fill="none"/>`;
    };
    return svg(400, 240, page(-1) + page(1) +
      `<path d="M150,70 L250,70 L262,200 L138,200 Z" fill="#7a1f1f" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M150,70 L250,70" stroke="#d4a64a" stroke-width="6"/><rect x="158" y="84" width="84" height="104" rx="4" fill="none" stroke="#d4a64a" stroke-width="4"/>` +
      `<ellipse cx="200" cy="126" rx="28" ry="20" fill="#fff6c8" stroke="${OL}" stroke-width="4"/><circle cx="200" cy="126" r="16" fill="#facc15" opacity=".6" filter="url(#gl)"/><circle cx="200" cy="126" r="11" fill="#facc15" stroke="${OL}" stroke-width="3"/><ellipse cx="200" cy="126" rx="3" ry="9" fill="#1a1512"/>` +
      `<path d="M146,196 L156,214 L166,198 L176,216 L186,198 L196,218 L206,198 L216,216 L226,198 L236,214 L246,198 L254,196 Z" fill="#efe6c4" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>`);
  }
  // ---- 투사체 / 기믹 ----
  const PROJ = {
    proj_kinball: () => svg(200, 200, `<circle cx="100" cy="100" r="90" fill="#f472b6" stroke="${OL}" stroke-width="7"/><path d="M100,10 L100,190 M10,100 L190,100 M36,36 L164,164 M164,36 L36,164" stroke="#be185d" stroke-width="4" opacity=".55"/><circle cx="100" cy="100" r="40" fill="none" stroke="#be185d" stroke-width="4" opacity=".55"/><ellipse cx="66" cy="58" rx="26" ry="14" fill="#fff" opacity=".55" transform="rotate(-30 66 58)"/>`),
    proj_bball: () => svg(200, 200, `<circle cx="100" cy="100" r="88" fill="#e8742c" stroke="${OL}" stroke-width="7"/><path d="M100,12 L100,188 M12,100 L188,100 M40,30 Q80,100 40,170 M160,30 Q120,100 160,170" fill="none" stroke="${OL}" stroke-width="5"/><ellipse cx="66" cy="60" rx="22" ry="12" fill="#fff" opacity=".35" transform="rotate(-30 66 60)"/>`),
    proj_soccer: () => svg(200, 200, `<circle cx="100" cy="100" r="88" fill="#f8f6ef" stroke="${OL}" stroke-width="7"/><path d="M100,62 L134,86 L122,126 L78,126 L66,86 Z" fill="#1f1f24"/><path d="M100,62 L100,16 M134,86 L176,72 M122,126 L148,166 M78,126 L52,166 M66,86 L24,72" stroke="${OL}" stroke-width="5"/><path d="M84,16 L116,16 L100,4Z M176,60 L188,96 L170,80Z M12,96 L24,60 L30,80Z" fill="#1f1f24"/>`),
    proj_volley: () => svg(200, 200, `<circle cx="100" cy="100" r="88" fill="#f6f1e1" stroke="${OL}" stroke-width="7"/><path d="M20,70 Q100,120 180,60 M34,150 Q90,90 98,14 M140,180 Q120,110 180,80" fill="none" stroke="#2b6cc4" stroke-width="12"/><path d="M20,70 Q100,120 180,60 M34,150 Q90,90 98,14 M140,180 Q120,110 180,80" fill="none" stroke="#f2c230" stroke-width="5"/>`),
    proj_disc: () => svg(220, 120, `<ellipse cx="110" cy="64" rx="100" ry="44" fill="#f59e0b" stroke="${OL}" stroke-width="7"/><ellipse cx="110" cy="58" rx="70" ry="28" fill="#fde68a" stroke="#b45309" stroke-width="4"/><ellipse cx="110" cy="56" rx="38" ry="14" fill="#38bdf8" stroke="#0369a1" stroke-width="3"/>`),
    proj_book: () => svg(200, 170, `<path d="M20,30 L170,14 L186,140 L36,158 Z" fill="#8f1d1d" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M36,158 L46,166 L194,148 L186,140" fill="#efe6c4" stroke="${OL}" stroke-width="5"/><rect x="62" y="56" width="80" height="40" fill="none" stroke="#d4a64a" stroke-width="5" transform="rotate(-6 102 76)"/><text x="102" y="86" font-size="22" font-weight="900" text-anchor="middle" fill="#fde68a" font-family="sans-serif" transform="rotate(-6 102 76)">백과</text>`),
    proj_rock: () => svg(200, 180, `<path d="M30,110 L46,50 L96,18 L154,34 L184,90 L162,150 L92,168 L40,150 Z" fill="#78716c" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M60,60 L100,80 L150,60 M100,80 L110,150" stroke="#44403c" stroke-width="5" fill="none"/><path d="M50,120 q30,-16 60,0 q20,10 40,-6" stroke="#4d7c0f" stroke-width="10" fill="none" opacity=".75"/>` + blossom(140, 40, 12)),
    gimmick_ext: () => svg(160, 260, `<rect x="40" y="60" width="80" height="180" rx="30" fill="#dc2626" stroke="${OL}" stroke-width="7"/><rect x="52" y="120" width="56" height="60" rx="6" fill="#f8fafc" stroke="${OL}" stroke-width="4"/><text x="80" y="160" font-size="22" font-weight="900" text-anchor="middle" fill="#dc2626" font-family="sans-serif">소화</text><path d="M60,60 L60,34 L104,34 L130,20" stroke="${OL}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M60,60 L60,34 L104,34 L130,20" stroke="#334155" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="66" y="36" width="28" height="22" fill="#111827" stroke="${OL}" stroke-width="4"/><path d="M56,80 L56,220" stroke="#fff" stroke-width="7" opacity=".45" stroke-linecap="round"/>`),
    gimmick_med: () => svg(220, 190, `<rect x="16" y="40" width="188" height="136" rx="22" fill="#f8fafc" stroke="${OL}" stroke-width="7"/><path d="M80,40 L80,20 L140,20 L140,40" fill="none" stroke="${OL}" stroke-width="9"/><path d="M92,70 L128,70 L128,94 L152,94 L152,130 L128,130 L128,154 L92,154 L92,130 L68,130 L68,94 L92,94 Z" fill="#ef4444" stroke="${OL}" stroke-width="5"/><path d="M30,60 L30,160" stroke="#cbd5e1" stroke-width="8" stroke-linecap="round"/>`),
    gimmick_orb: () => svg(220, 220, `<circle cx="110" cy="110" r="96" fill="#22d3ee" opacity=".22" filter="url(#gl)"/><ellipse cx="110" cy="110" rx="96" ry="34" fill="none" stroke="#67e8f9" stroke-width="6" transform="rotate(-20 110 110)"/><ellipse cx="110" cy="110" rx="96" ry="34" fill="none" stroke="#67e8f9" stroke-width="6" transform="rotate(40 110 110)"/><path d="M110,30 L160,110 L110,190 L60,110 Z" fill="#0891b2" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M110,30 L130,110 L110,190 L90,110 Z" fill="#a5f3fc"/><path d="M60,110 L160,110" stroke="#ecfeff" stroke-width="4"/>`),
    heli: () => svg(520, 260, `<path d="M330,120 L500,96 L506,122 L340,150 Z" fill="#e5e7eb" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M480,70 L506,70 L510,130 L488,130 Z" fill="#dc2626" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M60,140 C60,80 130,52 230,52 C320,52 360,90 360,140 C360,190 300,208 220,208 C120,208 60,196 60,140 Z" fill="#f1f5f9" stroke="${OL}" stroke-width="8"/>` +
      `<path d="M74,128 C80,88 120,70 176,68 L176,140 L74,140 Z" fill="#38bdf8" stroke="${OL}" stroke-width="6"/><path d="M90,100 L130,80" stroke="#fff" stroke-width="6" opacity=".7"/>` +
      `<path d="M200,120 L330,120 L330,160 L200,160Z" fill="#dc2626" stroke="${OL}" stroke-width="5"/><text x="265" y="150" font-size="28" font-weight="900" text-anchor="middle" fill="#fff" font-family="sans-serif">HY 구조대</text>` +
      `<path d="M110,208 L100,240 M290,208 L300,240 M70,240 L340,240" stroke="${OL}" stroke-width="10" stroke-linecap="round"/><rect x="200" y="30" width="30" height="24" fill="#475569" stroke="${OL}" stroke-width="5"/>`)
  };

  // =========================================================================
  // 확장 캐릭터: 생존자(사람) · 급식실 · 과학실 · 음악실 · 보스 뿌리
  // =========================================================================
  const HUMAN = { l: '#f5d3b5', m: '#e2b08c', d: '#c08a66' };
  const GLOVE = { l: '#f6cf4a', m: '#d9a91f', d: '#a07812' };
  const BONE = { l: '#efe7d2', m: '#cbbf9f', d: '#9c906f' };
  function humanHead(o) {
    const { x, y, s = 1, tilt = 0, hair = 'messy', hairCol = '#2b211d', skin = HUMAN, extra = '' } = o;
    const h = HAIR[hair] ?? '';
    return `<g transform="translate(${f1(x)},${f1(y)}) rotate(${f1(tilt)}) scale(${s})">` +
      `<ellipse cx="-49" cy="4" rx="9" ry="13" fill="${skin.m}" stroke="${OL}" stroke-width="4.5"/><ellipse cx="49" cy="4" rx="9" ry="13" fill="${skin.m}" stroke="${OL}" stroke-width="4.5"/>` +
      `<path d="M-48,-10 C-52,-64 52,-64 48,-10 C47,22 36,48 18,60 L-18,60 C-36,48 -47,22 -48,-10 Z" fill="${skin.l}" stroke="${OL}" stroke-width="5.5"/>` +
      `<path d="M18,-56 C54,-38 52,22 18,60 C34,30 40,-12 18,-56 Z" fill="${skin.m}" opacity=".7"/>` +
      `<ellipse cx="-19" cy="0" rx="12" ry="14" fill="#fff" stroke="${OL}" stroke-width="3.5"/><ellipse cx="19" cy="0" rx="12" ry="14" fill="#fff" stroke="${OL}" stroke-width="3.5"/>` +
      `<circle cx="-17" cy="-3" r="6.5" fill="#3b2416"/><circle cx="21" cy="-3" r="6.5" fill="#3b2416"/><circle cx="-15" cy="-6" r="2.3" fill="#fff"/><circle cx="23" cy="-6" r="2.3" fill="#fff"/>` +
      `<path d="M-36,-15 L-8,-27" stroke="${OL}" stroke-width="5.5" stroke-linecap="round"/><path d="M36,-15 L8,-27" stroke="${OL}" stroke-width="5.5" stroke-linecap="round"/>` +
      `<ellipse cx="-31" cy="17" rx="9" ry="5" fill="#f08a8a" opacity=".55"/><ellipse cx="31" cy="17" rx="9" ry="5" fill="#f08a8a" opacity=".55"/>` +
      `<path d="M-4,12 Q0,17 4,12" fill="none" stroke="${skin.d}" stroke-width="3"/>` +
      `<ellipse cx="0" cy="35" rx="11" ry="13" fill="#5a1d1d" stroke="${OL}" stroke-width="4"/><ellipse cx="0" cy="41" rx="7" ry="5" fill="#e06b6b"/>` +
      `<path d="M50,-34 q9,15 0,22 q-9,-7 0,-22Z" fill="#9bd7ff" stroke="${OL}" stroke-width="2.5"/>` +
      (h ? `<g fill="${hairCol}" stroke="${OL}" stroke-width="5" stroke-linejoin="round">${h}</g>` : '') + extra + `</g>`;
  }
  const towel = (x, y) => `<path d="M${x},${y} q30,-26 64,-6 q-10,26 4,50 q-36,-14 -60,4 q8,-24 -8,-48Z" fill="#f8fafc" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/><path d="M${x + 14},${y + 6} q22,-10 40,0" stroke="#cbd5e1" stroke-width="4" fill="none"/>`;
  CHAR.survivor_m = () => svg(380, 600,
    arm([128, 212], [84, 160], [70, 98], navy, navyS, { noClaw: true, hand: 15, skin: HUMAN }) +
    leg([154, 360], [126, 452], [118, 556], '#454a57', '#30343d', '#2b2a2e', -1) +
    leg([208, 360], [242, 440], [252, 540], '#454a57', '#30343d', '#2b2a2e', 1) +
    torso({ x: 182, y: 196, col: navy, tie: '#9b2230', clean: true, skin: HUMAN }) +
    arm([238, 212], [290, 150], [302, 86], navy, navyS, { noClaw: true, hand: 15, skin: HUMAN }) + towel(300, 40) +
    humanHead({ x: 184, y: 150, s: 0.86, tilt: -6, hair: 'messy', hairCol: '#2b211d' }));
  CHAR.survivor_f = () => svg(380, 600,
    `<path d="M128,142 C104,220 116,280 136,300 L232,300 C250,270 258,200 236,124 Z" fill="#4a2c22" stroke="${OL}" stroke-width="5"/>` +
    arm([128, 212], [80, 166], [64, 104], navy, navyS, { noClaw: true, hand: 14, skin: HUMAN }) +
    leg([160, 384], [138, 470], [130, 560], null, null, '#3d2a22', -1, { bare: true, w: 26, skin: HUMAN }) +
    leg([204, 384], [232, 466], [244, 552], null, null, '#3d2a22', 1, { bare: true, w: 26, skin: HUMAN }) +
    limb([[130, 518], [130, 546]], 22, '#f1eee6', '#bdb7aa') + limb([[244, 510], [244, 538]], 22, '#f1eee6', '#bdb7aa') +
    skirt(182, 352, '#3b3f5e', 1) +
    torso({ x: 182, y: 196, col: navy, tie: '#c2304a', len: 160, w: 0.92, clean: true, skin: HUMAN }) +
    arm([236, 212], [286, 152], [300, 90], navy, navyS, { noClaw: true, hand: 14, skin: HUMAN }) +
    humanHead({ x: 184, y: 150, s: 0.86, tilt: 6, hair: 'long', hairCol: '#4a2c22' }));

  // 급식 조리원 좀비: 위생모 · 고무장갑 · 국자 · 냄비뚜껑 방패
  CHAR.lunch_lady = () => svg(420, 640,
    arm([282, 228], [326, 168], [334, 112], '#f4f6f7', '#cfd6db', { skin: GLOVE, hs: 22, uw: 38 }) +
    `<g stroke-linecap="round"><path d="M334,128 L356,26" stroke="${OL}" stroke-width="16"/><path d="M334,128 L356,26" stroke="#c9d0d6" stroke-width="8"/></g>` +
    `<path d="M326,22 A32,26 0 0 0 390,22 Z" fill="#aab3bb" stroke="${OL}" stroke-width="6"/><path d="M334,26 q24,14 48,0" stroke="#e5e7eb" stroke-width="4" fill="none"/>` +
    leg([166, 400], [154, 490], [150, 584], '#e7e9ec', '#c4c9cf', '#f8fafc', -1, { w: 42 }) +
    leg([236, 400], [250, 490], [256, 584], '#e7e9ec', '#c4c9cf', '#f8fafc', 1, { w: 42 }) +
    torso({ x: 202, y: 214, type: 'cook', col: '#f4f6f7', col2: '#dfe4e8', w: 1.28, len: 196 }) +
    `<path d="M136,300 L268,300 L282,420 L122,420 Z" fill="#8fd3bf" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/><path d="M170,340 L232,340 L230,384 L172,384Z" fill="none" stroke="${OL}" stroke-width="3.5"/>` +
    stain(160, 360, 14) + `<path d="M240,320 q10,20 0,40 q-8,-10 -6,-22Z" fill="#8cc63a" stroke="${OL}" stroke-width="2"/>` +
    `<rect x="214" y="250" width="56" height="24" rx="4" fill="#fff" stroke="${OL}" stroke-width="3"/><text x="242" y="268" font-size="15" font-weight="900" text-anchor="middle" fill="#0f766e" font-family="sans-serif">조리실</text>` +
    arm([124, 236], [92, 304], [126, 330], '#f4f6f7', '#cfd6db', { skin: GLOVE, hs: 22, uw: 38 }) +
    `<g transform="translate(140,330)"><ellipse cx="0" cy="0" rx="86" ry="80" fill="#b6bec6" stroke="${OL}" stroke-width="7"/><ellipse cx="0" cy="0" rx="70" ry="64" fill="none" stroke="#e2e7eb" stroke-width="5"/><rect x="-22" y="-12" width="44" height="22" rx="10" fill="#374151" stroke="${OL}" stroke-width="5"/><path d="M-50,-40 q20,-16 40,-18" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".7"/><path d="M30,30 l14,10 M40,20 l10,14" stroke="#7b848d" stroke-width="4"/></g>` +
    head({ x: 204, y: 170, s: 0.9, tilt: 5, hair: 'bun', hairCol: '#4b3a33', mouth: 'grin',
      extra: `<path d="M-56,-22 C-60,-86 60,-86 56,-22 Q0,-40 -56,-22Z" fill="#f8fafc" stroke="${OL}" stroke-width="5"/><path d="M-40,-50 L40,-50 M-46,-36 L46,-36 M-20,-74 L-24,-30 M10,-76 L12,-30" stroke="#d1d5db" stroke-width="2.5"/><path d="M-32,48 Q0,64 32,48 L30,64 Q0,78 -30,64Z" fill="#bfe3f2" stroke="${OL}" stroke-width="4"/>` }));

  // 식판 든 좀비 학생
  CHAR.tray_student = () => svg(380, 600,
    arm([236, 210], [282, 280], [300, 340], navy, navyS, { hs: 22 }) +
    leg([152, 360], [140, 460], [136, 560], '#3a3f4b', '#2a2e37', '#2b2a2e', -1) +
    leg([206, 360], [224, 458], [232, 562], '#3a3f4b', '#2a2e37', '#2b2a2e', 1) +
    torso({ x: 180, y: 196, col: navy, tie: '#2563eb' }) +
    arm([122, 212], [92, 262], [80, 236], navy, navyS, { hs: 22 }) +
    `<g transform="translate(70,226) rotate(-16)"><rect x="-70" y="-38" width="140" height="78" rx="12" fill="#c7ced6" stroke="${OL}" stroke-width="6"/><rect x="-60" y="-28" width="44" height="28" rx="6" fill="#f8f5ec" stroke="#9aa3ab" stroke-width="2"/><rect x="-10" y="-28" width="30" height="28" rx="6" fill="#d9472b" stroke="#9aa3ab" stroke-width="2"/><rect x="26" y="-28" width="34" height="28" rx="6" fill="#7cb342" stroke="#9aa3ab" stroke-width="2"/><rect x="-60" y="6" width="120" height="26" rx="6" fill="#e9a23b" stroke="#9aa3ab" stroke-width="2"/></g>` +
    head({ x: 186, y: 150, s: 0.86, tilt: -8, hair: 'buzz', hairCol: '#2d2420', glasses: true, mouth: 'open' }));

  // 과학부 좀비: 실험 가운 · 고글 · 형광 플라스크
  const flask = (x, y, r, liq = '#84cc16') => `<circle cx="${x}" cy="${y}" r="${r * 1.5}" fill="${liq}" opacity=".35" filter="url(#gl)"/>` +
    `<rect x="${x - r * 0.32}" y="${y - r * 1.9}" width="${r * 0.64}" height="${r * 1.1}" fill="#e0f2fe" stroke="${OL}" stroke-width="5"/><rect x="${x - r * 0.42}" y="${y - r * 2.15}" width="${r * 0.84}" height="${r * 0.36}" rx="4" fill="#a16207" stroke="${OL}" stroke-width="4"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#e0f2fe" stroke="${OL}" stroke-width="5"/><path d="M${x - r * 0.96},${y + r * 0.1} A${r},${r} 0 0 0 ${x + r * 0.96},${y + r * 0.1} Z" fill="${liq}"/>` +
    `<circle cx="${x - r * 0.3}" cy="${y + r * 0.4}" r="${r * 0.13}" fill="#fff" opacity=".8"/><circle cx="${x + r * 0.25}" cy="${y + r * 0.2}" r="${r * 0.09}" fill="#fff" opacity=".8"/><path d="M${x - r * 0.6},${y - r * 0.5} q${r * 0.2},${-r * 0.3} ${r * 0.5},${-r * 0.36}" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  CHAR.lab_zombie = () => svg(380, 640,
    arm([250, 224], [292, 170], [300, 124], '#eef2f4', '#c3ccd3', { hs: 22 }) + flask(304, 92, 30) +
    leg([160, 410], [150, 500], [146, 590], '#334155', '#1e293b', '#2b2a2e', -1) +
    leg([214, 410], [226, 500], [234, 590], '#334155', '#1e293b', '#2b2a2e', 1) +
    torso({ x: 190, y: 210, type: 'robe', col: '#eef2f4', col2: '#7a8796', len: 220, w: 1.06 }) +
    `<path d="M150,330 q16,28 4,60 q22,-6 30,10 q-4,-30 -34,-70Z" fill="#8cc63a" stroke="${OL}" stroke-width="2.5" opacity=".9"/><path d="M232,270 q10,14 2,28" stroke="#8cc63a" stroke-width="8" stroke-linecap="round"/>` +
    `<rect x="208" y="246" width="52" height="22" rx="4" fill="#fff" stroke="${OL}" stroke-width="3"/><text x="234" y="263" font-size="14" font-weight="900" text-anchor="middle" fill="#1d4ed8" font-family="sans-serif">과학부</text>` +
    arm([130, 226], [94, 276], [62, 246], '#eef2f4', '#c3ccd3', { hs: 24 }) +
    head({ x: 192, y: 164, s: 0.86, tilt: 7, hair: 'messy', hairCol: '#cfd4da', mouth: 'grin',
      extra: `<path d="M-56,-34 L56,-34" stroke="#334155" stroke-width="9"/><rect x="-46" y="-50" width="40" height="30" rx="13" fill="#7dd3fc" stroke="${OL}" stroke-width="5" opacity=".95"/><rect x="6" y="-50" width="40" height="30" rx="13" fill="#7dd3fc" stroke="${OL}" stroke-width="5" opacity=".95"/><path d="M-36,-44 l12,10 M16,-44 l12,10" stroke="#fff" stroke-width="3"/>` }));

  // 인체 해골 모형 좀비 (과학실)
  CHAR.skeleton_model = () => {
    let ribs = '';
    for (let i = 0; i < 6; i++) {
      const y = 212 + i * 20, w = 62 - i * 5;
      ribs += `<path d="M184,${y} C${184 - w},${y - 8} ${184 - w - 6},${y + 18} ${184 - w * 0.5},${y + 22}" fill="none" stroke="${OL}" stroke-width="13" stroke-linecap="round"/><path d="M184,${y} C${184 - w},${y - 8} ${184 - w - 6},${y + 18} ${184 - w * 0.5},${y + 22}" fill="none" stroke="${BONE.l}" stroke-width="6" stroke-linecap="round"/>`;
      ribs += `<path d="M184,${y} C${184 + w},${y - 8} ${184 + w + 6},${y + 18} ${184 + w * 0.5},${y + 22}" fill="none" stroke="${OL}" stroke-width="13" stroke-linecap="round"/><path d="M184,${y} C${184 + w},${y - 8} ${184 + w + 6},${y + 18} ${184 + w * 0.5},${y + 22}" fill="none" stroke="${BONE.l}" stroke-width="6" stroke-linecap="round"/>`;
    }
    let spine = '';
    for (let y = 196; y < 350; y += 16) spine += `<rect x="176" y="${y}" width="16" height="12" rx="4" fill="${BONE.l}" stroke="${OL}" stroke-width="3.5"/>`;
    return svg(380, 620,
      `<path d="M184,40 L184,8 M184,8 q18,0 18,14" stroke="#64748b" stroke-width="8" fill="none" stroke-linecap="round"/>` +
      limb([[244, 208], [286, 152], [300, 104]], 14, BONE.l, BONE.m) + claw(300, 100, -1.5, 20, BONE) +
      limb([[156, 362], [138, 462], [134, 556]], 17, BONE.l, BONE.m) + limb([[212, 362], [236, 456], [246, 548]], 17, BONE.l, BONE.m) +
      `<path d="M114,566 l44,0 l6,12 l-50,0Z M228,558 l44,0 l6,12 l-50,0Z" fill="${BONE.l}" stroke="${OL}" stroke-width="4"/>` +
      spine + ribs +
      `<path d="M134,346 C150,326 218,326 234,346 C240,372 216,392 202,376 L184,394 L166,376 C152,392 128,372 134,346Z" fill="${BONE.l}" stroke="${OL}" stroke-width="5"/><circle cx="160" cy="358" r="8" fill="${BONE.d}"/><circle cx="208" cy="358" r="8" fill="${BONE.d}"/>` +
      `<path d="M128,200 L240,200" stroke="${OL}" stroke-width="14" stroke-linecap="round"/><path d="M128,200 L240,200" stroke="${BONE.l}" stroke-width="7" stroke-linecap="round"/>` +
      limb([[126, 206], [92, 268], [64, 240]], 14, BONE.l, BONE.m) + claw(62, 236, -2.4, 20, BONE) +
      `<g transform="translate(186,126) rotate(-6)"><path d="M-50,-10 C-56,-80 56,-80 50,-10 C48,14 34,28 26,34 L-26,34 C-34,28 -48,14 -50,-10Z" fill="${BONE.l}" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M14,-66 C48,-50 50,0 26,30 C34,4 36,-30 14,-66Z" fill="${BONE.m}"/>` +
      `<ellipse cx="-20" cy="-6" rx="15" ry="17" fill="#1a1512" stroke="${OL}" stroke-width="3"/><ellipse cx="20" cy="-6" rx="15" ry="17" fill="#1a1512" stroke="${OL}" stroke-width="3"/>` +
      `<circle cx="-20" cy="-5" r="12" fill="#a3e635" opacity=".6" filter="url(#gl)"/><circle cx="20" cy="-5" r="12" fill="#a3e635" opacity=".6" filter="url(#gl)"/><circle cx="-20" cy="-5" r="5" fill="#d9f99d"/><circle cx="20" cy="-5" r="5" fill="#d9f99d"/>` +
      `<path d="M-6,16 L0,6 L6,16Z" fill="#1a1512"/>` +
      `<path d="M-30,30 L30,30 L26,58 Q0,66 -26,58Z" fill="${BONE.l}" stroke="${OL}" stroke-width="5"/><path d="M-22,30 L-22,44 M-11,30 L-11,46 M0,30 L0,46 M11,30 L11,46 M22,30 L22,44" stroke="${OL}" stroke-width="3"/>` +
      `<path d="M-30,-40 l14,14 l-6,10" stroke="${BONE.d}" stroke-width="3" fill="none"/></g>`);
  };

  // 음악 선생님 좀비(지휘자): 연미복 · 지휘봉 · 악보
  CHAR.conductor = () => svg(400, 640,
    `<path d="M150,330 L130,470 L180,440 L192,340 Z M232,330 L262,470 L210,440 L196,340Z" fill="#1f2937" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
    arm([252, 222], [296, 160], [316, 102], '#1f2937', '#111827', { hs: 20 }) +
    `<path d="M318,100 L372,34" stroke="${OL}" stroke-width="11" stroke-linecap="round"/><path d="M318,100 L372,34" stroke="#f8fafc" stroke-width="5" stroke-linecap="round"/><circle cx="374" cy="31" r="10" fill="#fde68a" opacity=".7" filter="url(#gl)"/>` +
    leg([168, 384], [158, 480], [154, 580], '#1f2937', '#111827', '#0b0f17', -1) +
    leg([220, 384], [232, 480], [238, 580], '#1f2937', '#111827', '#0b0f17', 1) +
    torso({ x: 196, y: 206, col: '#1f2937', col2: '#f8fafc', tie: '#f8fafc' }) +
    `<path d="M176,214 L196,226 L176,238Z M216,214 L196,226 L216,238Z" fill="#b91c1c" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><circle cx="196" cy="226" r="6" fill="#7f1d1d" stroke="${OL}" stroke-width="3"/>` +
    arm([138, 224], [104, 280], [116, 312], '#1f2937', '#111827', { hs: 20 }) +
    `<g transform="translate(84,296) rotate(-14)"><path d="M0,0 L56,-8 L62,60 L4,66Z" fill="#fbf7ea" stroke="${OL}" stroke-width="5"/><path d="M8,14 L56,8 M9,26 L57,20 M10,38 L58,32 M11,50 L59,44" stroke="#64748b" stroke-width="2"/><circle cx="22" cy="22" r="5" fill="${OL}"/><circle cx="40" cy="34" r="5" fill="${OL}"/><path d="M27,22 L27,4 M45,34 L45,16" stroke="${OL}" stroke-width="3"/></g>` +
    head({ x: 198, y: 160, s: 0.88, tilt: -10, hair: 'spiky', hairCol: '#e5e7eb', glasses: true, mouth: 'open' }) +
    `<text x="40" y="120" font-size="54" font-weight="900" fill="#f472b6" stroke="${OL}" stroke-width="4" paint-order="stroke" font-family="serif">♪</text><text x="300" y="250" font-size="44" font-weight="900" fill="#a78bfa" stroke="${OL}" stroke-width="4" paint-order="stroke" font-family="serif">♫</text>`);

  // 마칭밴드 드럼 좀비
  CHAR.drummer = () => svg(420, 640,
    leg([170, 400], [160, 492], [156, 584], '#f1f5f9', '#cbd5e1', '#111827', -1, { w: 36 }) +
    leg([248, 400], [262, 492], [268, 584], '#f1f5f9', '#cbd5e1', '#111827', 1, { w: 36 }) +
    torso({ x: 210, y: 210, type: 'jersey', col: '#b91c1c', col2: '#facc15', len: 180, w: 1.05 }) +
    `<path d="M160,240 L260,240 M156,270 L264,270 M160,300 L260,300" stroke="#facc15" stroke-width="6"/>` +
    `<path d="M150,214 L270,380 M270,214 L150,380" stroke="#e5e7eb" stroke-width="12"/><path d="M150,214 L270,380 M270,214 L150,380" stroke="${OL}" stroke-width="2" opacity=".5"/>` +
    `<g transform="translate(210,384)"><ellipse cx="0" cy="0" rx="118" ry="112" fill="#b91c1c" stroke="${OL}" stroke-width="7"/><ellipse cx="0" cy="0" rx="98" ry="94" fill="#fbf7ea" stroke="${OL}" stroke-width="5"/>` +
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i / 8 * Math.PI * 2; return `<circle cx="${f1(Math.cos(a) * 108)}" cy="${f1(Math.sin(a) * 103)}" r="7" fill="#facc15" stroke="${OL}" stroke-width="3"/>`; }).join('') +
    `<text x="0" y="22" font-size="58" font-weight="900" text-anchor="middle" fill="#b91c1c" font-family="Arial Black,sans-serif">HY</text><path d="M-60,-50 q30,-20 60,-24" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/></g>` +
    arm([146, 226], [104, 176], [116, 120], '#b91c1c', '#7f1d1d', { hs: 20 }) + `<path d="M116,120 L160,44" stroke="${OL}" stroke-width="12" stroke-linecap="round"/><path d="M116,120 L160,44" stroke="#e7d3a1" stroke-width="6" stroke-linecap="round"/><circle cx="162" cy="40" r="15" fill="#f8fafc" stroke="${OL}" stroke-width="5"/>` +
    arm([274, 226], [318, 176], [306, 120], '#b91c1c', '#7f1d1d', { hs: 20 }) + `<path d="M306,120 L262,44" stroke="${OL}" stroke-width="12" stroke-linecap="round"/><path d="M306,120 L262,44" stroke="#e7d3a1" stroke-width="6" stroke-linecap="round"/><circle cx="260" cy="40" r="15" fill="#f8fafc" stroke="${OL}" stroke-width="5"/>` +
    head({ x: 210, y: 168, s: 0.86, tilt: 4, hair: 'none', mouth: 'maw',
      extra: `<path d="M-44,-36 L-38,-120 L38,-120 L44,-36 Z" fill="#b91c1c" stroke="${OL}" stroke-width="5"/><path d="M-50,-36 L50,-36 L46,-24 L-46,-24Z" fill="#111827" stroke="${OL}" stroke-width="4"/><path d="M-14,-96 L14,-96 L10,-64 L-10,-64Z" fill="#facc15" stroke="${OL}" stroke-width="3"/><path d="M20,-120 C10,-160 40,-176 34,-200 C60,-170 46,-140 30,-120Z" fill="#f8fafc" stroke="${OL}" stroke-width="4"/>` }));

  // 날개 음표 망령
  function note(frame) {
    const up = [-0.8, 0.1, 0.8][frame];
    const wing = (dir) => { const xs = (v) => 186 + dir * v, ty = 150 - up * 60; return `<path d="M${xs(30)},166 Q${xs(80)},${f1(ty - 40)} ${xs(140)},${f1(ty)} Q${xs(110)},${f1(ty + 16)} ${xs(120)},${f1(ty + 40)} Q${xs(80)},${f1(ty + 30)} ${xs(36)},190Z" fill="#6d28d9" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>`; };
    return svg(400, 260, wing(-1) + wing(1) +
      `<path d="M214,176 L214,30 C250,40 286,70 266,120 C262,92 246,80 226,74 L226,176Z" fill="#1f1a2e" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<ellipse cx="186" cy="182" rx="50" ry="38" transform="rotate(-20 186 182)" fill="#1f1a2e" stroke="${OL}" stroke-width="6"/>` +
      `<circle cx="172" cy="176" r="12" fill="#f472b6" opacity=".6" filter="url(#gl)"/><circle cx="200" cy="170" r="12" fill="#f472b6" opacity=".6" filter="url(#gl)"/><circle cx="172" cy="176" r="7" fill="#fbcfe8" stroke="${OL}" stroke-width="2"/><circle cx="200" cy="170" r="7" fill="#fbcfe8" stroke="${OL}" stroke-width="2"/>` +
      `<path d="M168,198 L176,210 L182,197 L190,208 L196,194" fill="none" stroke="#f8fafc" stroke-width="4" stroke-linejoin="round"/>`);
  }

  // 보스 뿌리 촉수 (2페이즈)
  CHAR.boss_root = () => {
    const pts = [[130, 700], [118, 600], [146, 500], [120, 400], [150, 300], [128, 200], [152, 110], [146, 50]];
    let o = `<ellipse cx="130" cy="690" rx="120" ry="26" fill="#3f2a1e" stroke="${OL}" stroke-width="5"/>`;
    for (let i = 0; i < pts.length - 1; i++) { const w = 86 - i * 10; o += limb([pts[i], pts[i + 1]], w, '#6b4430', '#4a2e20'); }
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i], w = (86 - i * 10) / 2 + 4;
      o += `<path d="M${x - w},${y} l${-26 + i * 2},-14 l${20 - i},${-10}Z M${x + w},${y + 30} l${26 - i * 2},-16 l${-18 + i},-12Z" fill="#8b5a3c" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>`;
      o += `<path d="M${x - w * 0.4},${y + 8} q8,22 0,44" stroke="#3a2418" stroke-width="4" fill="none"/>`;
    }
    o += cluster(148, 52, 9, 40) + `<path d="M40,690 l-18,-20 l30,4Z M210,694 l28,-18 l-6,24Z" fill="#5b4636" stroke="${OL}" stroke-width="4"/>`;
    return svg(260, 720, o);
  };

  PROJ.proj_tray = () => svg(220, 150, `<g transform="rotate(-8 110 75)"><rect x="14" y="20" width="192" height="110" rx="16" fill="#c7ced6" stroke="${OL}" stroke-width="7"/><rect x="28" y="32" width="62" height="40" rx="8" fill="#f8f5ec" stroke="#9aa3ab" stroke-width="3"/><rect x="98" y="32" width="44" height="40" rx="8" fill="#d9472b" stroke="#9aa3ab" stroke-width="3"/><rect x="150" y="32" width="44" height="40" rx="8" fill="#7cb342" stroke="#9aa3ab" stroke-width="3"/><rect x="28" y="80" width="166" height="38" rx="8" fill="#e9a23b" stroke="#9aa3ab" stroke-width="3"/><path d="M30,26 L120,24" stroke="#fff" stroke-width="5" opacity=".6"/></g>`);
  PROJ.proj_flask = () => svg(180, 220, flask(90, 140, 56));
  PROJ.proj_petal = () => svg(180, 110, `<path d="M10,55 C50,0 130,0 172,55 C130,110 50,110 10,55Z" fill="#f472b6" opacity=".45" filter="url(#gl)"/><path d="M14,55 C56,14 126,10 170,55 C126,98 56,96 14,55Z" fill="#f9a8d4" stroke="${OL}" stroke-width="6"/><path d="M24,55 L160,55" stroke="#be185d" stroke-width="4"/><path d="M60,44 q30,-14 70,-4" stroke="#fff" stroke-width="5" fill="none" opacity=".75" stroke-linecap="round"/>`);
  PROJ.proj_baton = () => svg(220, 90, `<g transform="rotate(-14 110 45)"><rect x="14" y="26" width="192" height="38" rx="19" fill="#f2c230" stroke="${OL}" stroke-width="7"/><rect x="54" y="26" width="22" height="38" fill="#d9472b"/><rect x="144" y="26" width="22" height="38" fill="#d9472b"/><path d="M30,36 L190,34" stroke="#fff" stroke-width="5" opacity=".6" stroke-linecap="round"/></g>`);
  PROJ.proj_note = () => svg(170, 210, `<circle cx="70" cy="150" r="56" fill="#a78bfa" opacity=".4" filter="url(#gl)"/><path d="M92,150 L92,20 C128,30 158,58 140,104 C136,80 120,68 104,62 L104,150Z" fill="#1f1a2e" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/><ellipse cx="66" cy="156" rx="40" ry="30" transform="rotate(-20 66 156)" fill="#1f1a2e" stroke="${OL}" stroke-width="6"/><path d="M50,146 q12,-10 26,-8" stroke="#a78bfa" stroke-width="5" fill="none" stroke-linecap="round"/>`);
  BATS.bat_kitchen = { wing: '#c2410c', body: '#7c2d12', bone: '#fdba74', eye: '#fef08a', extra: `<path d="M180,92 C170,60 196,50 200,62 C206,46 232,56 222,92 Z" fill="#f8fafc" stroke="${OL}" stroke-width="4"/>` };
  BATS.bat_lab = { wing: '#3f6212', body: '#1a2e05', bone: '#bef264', eye: '#a3e635', extra: `<path d="M164,116 L236,116" stroke="#334155" stroke-width="6"/><rect x="168" y="108" width="28" height="22" rx="9" fill="#7dd3fc" stroke="${OL}" stroke-width="3" opacity=".9"/><rect x="204" y="108" width="28" height="22" rx="9" fill="#7dd3fc" stroke="${OL}" stroke-width="3" opacity=".9"/>` };

  function build() {
    const out = {};
    for (const k of Object.keys(CHAR)) out[k] = [CHAR[k]()];
    for (const [k, c] of Object.entries(BATS)) out[k] = [0, 1, 2].map((f) => bat(f, c));
    out.crow_gate = [0, 1, 2].map(crow);
    out.flying_tome = [0, 1, 2].map(tome);
    out.flying_note = [0, 1, 2].map(note);
    for (const k of Object.keys(PROJ)) out[k] = [PROJ[k]()];
    return out;
  }
  return { build };
})();
