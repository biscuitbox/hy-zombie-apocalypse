(() => {
  'use strict';
  // =========================================================================
  // 0. 유틸 · 데이터
  // =========================================================================
  const $ = (id) => document.getElementById(id);
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const TAU = Math.PI * 2;
  const now = () => performance.now();
  const { SHEET, M, PROJ, STAGES, ROUTE, legOf, HORDE, THEMES, PCOL } = HY;
  const opt = { horde: 0, theme: THEMES.neon, dim: 0.12, bgm: true, pop: true, goo: true, particles: true, coop: false };
  const NP = () => (opt.coop ? 2 : 1);
  const E_HIT = 6, E_PROJ = 3, E_MAX = 100; // 기력: 몬스터 타격 / 투사체 / 최대치

  // =========================================================================
  // 1. 에셋 로딩 (내장 webp + SVG 캐릭터/배경 → 캔버스)
  // =========================================================================
  const IMG = {};
  const BG = {};
  const tintCache = new Map();
  const blobUrls = {};
  const loadImage = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  function toCanvas(im, scale = 1, w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((w || im.width) * scale)); c.height = Math.max(1, Math.round((h || im.height) * scale));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c;
  }
  function tinted(img, color) {
    let m = tintCache.get(img);
    if (!m) { m = {}; tintCache.set(img, m); }
    if (!m[color]) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, img.width >> 1); c.height = Math.max(1, img.height >> 1);
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, c.width, c.height);
      x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
      m[color] = c;
    }
    return m[color];
  }
  async function loadAssets(onProg) {
    const art = ART.build(), bgs = BGART.build();
    const jobs = [];
    for (const [k, uri] of Object.entries(window.HY_ASSETS || {})) jobs.push(['asset', k, uri]);
    for (const [k, arr] of Object.entries(art)) arr.forEach((s, i) => jobs.push(['svg', k, s, i]));
    for (const [k, s] of Object.entries(bgs)) jobs.push(['bgsvg', k, s]);
    let done = 0;
    await Promise.all(jobs.map(async (j) => {
      try {
        if (j[0] === 'asset') {
          const im = await loadImage(j[2]);
          if (j[1].startsWith('bg_')) BG[j[1]] = im;
          else { const key = j[1].slice(3); IMG[key] = { frames: [toCanvas(im)], meta: SHEET[key] || { ax: 0.5, cx: 0.5, bw: 0.6 } }; }
          try { const r = await fetch(j[2]); blobUrls[j[1]] = URL.createObjectURL(await r.blob()); } catch { blobUrls[j[1]] = j[2]; }
        } else if (j[0] === 'bgsvg') {
          const im = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(j[2]));
          const c = toCanvas(im, 1, 2000, 1250); BG[j[1]] = c;
          await new Promise((res) => { try { c.toBlob((b) => { blobUrls[j[1]] = b ? URL.createObjectURL(b) : ''; res(); }, 'image/webp', 0.8); } catch { res(); } });
        } else {
          const im = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(j[2]));
          const small = /^(bat|proj|gimmick)/.test(j[1]) || ['crow_gate', 'flying_tome', 'flying_note'].includes(j[1]);
          const sc = im.width > 300 && !small ? 1.45 : 1.0;
          if (!IMG[j[1]]) IMG[j[1]] = { frames: [], meta: { ax: 0.5, cx: 0.5, bw: j[1] === 'boss_titan' ? 0.62 : 0.5 }, vector: true };
          IMG[j[1]].frames[j[3]] = toCanvas(im, sc);
        }
      } catch (err) { console.warn('asset fail', j[1], err); }
      done++; onProg(done / jobs.length);
    }));
  }

  // =========================================================================
  // 2. 사운드 (WebAudio 합성)
  // =========================================================================
  class Sound {
    constructor() { this.ctx = null; this.last = {}; this.bgmOn = false; this.step = 0; this.nextT = 0; this.intensity = 0; }
    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
        this.music = this.ctx.createGain(); this.music.gain.value = 0.5; this.music.connect(this.master);
        const len = this.ctx.sampleRate; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        setInterval(() => this.tickBgm(), 40);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }
    ok(name, ms) { this.init(); if (!this.ctx) return false; if (!name) return true; const t = now(); if (t - (this.last[name] || 0) < ms) return false; this.last[name] = t; return true; }
    noise(dur, type, f0, f1, gain, q = 1, dest = this.master, t0 = 0) {
      const c = this.ctx, t = c.currentTime + t0;
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = rand(0.8, 1.2);
      const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    }
    tone(type, f0, f1, dur, gain, dest = this.master, t0 = 0) {
      const c = this.ctx, t = c.currentTime + t0;
      const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
    }
    whoosh(spd = 1, fever = false) { if (!this.ok('wh', 90)) return; const b = 600 + Math.min(1400, spd * 500) + (fever ? 400 : 0); this.noise(0.16, 'bandpass', b * 0.6, b * 1.8, fever ? 0.32 : 0.24, 2.4); }
    slice(combo = 1, crit = false) {
      if (!this.ok('sl', 25)) return;
      this.noise(0.09, 'highpass', 5200, 2400, 0.32, 0.8);
      this.tone('sawtooth', 900 + Math.min(900, combo * 40), 180, 0.12, 0.2);
      this.noise(0.14, 'lowpass', 900, 200, 0.42, 1);
      if (crit) this.tone('square', 1760, 880, 0.12, 0.12);
    }
    kill(big = false) {
      if (!this.ok('kl', 30)) return;
      this.tone('sine', big ? 120 : 160, 38, big ? 0.5 : 0.24, big ? 0.9 : 0.7);
      this.noise(0.22, 'lowpass', 1400, 120, 0.5, 2);
      this.noise(0.3, 'bandpass', 500, 250, 0.25, 4, this.master, 0.03);
    }
    clank() { if (!this.ok('ck', 60)) return; this.tone('square', 520, 300, 0.1, 0.18); this.tone('triangle', 2200, 1800, 0.18, 0.12); this.noise(0.06, 'highpass', 4000, 3000, 0.2); }
    dull() { if (!this.ok('du', 160)) return; this.tone('triangle', 240, 160, 0.1, 0.25); this.noise(0.08, 'lowpass', 600, 200, 0.3); }
    reload() { if (!this.ok('rl', 110)) return; this.tone('square', 520 + Math.random() * 60, 760, 0.05, 0.05); }
    full() { if (!this.ok('fu', 300)) return; this.tone('triangle', 1568, 1568, 0.12, 0.15); this.tone('triangle', 2093, 2093, 0.2, 0.15, this.master, 0.08); }
    parry(perfect) {
      if (!this.ok()) return;
      (perfect ? [1318, 1760, 2637, 3520] : [880, 1320]).forEach((f, i) => this.tone(i % 2 ? 'sine' : 'triangle', f, f * 0.98, perfect ? 0.5 : 0.18, 0.22 / (i * 0.4 + 1)));
      if (perfect) this.tone('sine', 90, 40, 0.4, 0.6);
    }
    block() { if (!this.ok('bl', 80)) return; this.tone('triangle', 700, 500, 0.08, 0.12); }
    hurt() { if (!this.ok('hu', 120)) return; this.tone('sawtooth', 190, 45, 0.35, 0.5); this.noise(0.3, 'lowpass', 1200, 100, 0.6, 1); }
    buzz() { if (!this.ok('bz', 300)) return; this.tone('square', 150, 140, 0.25, 0.18); this.tone('square', 110, 100, 0.25, 0.14, this.master, 0.12); }
    rescue() { if (!this.ok('rs', 300)) return; [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone('triangle', f, f, 0.18, 0.18, this.master, i * 0.07)); }
    groan(pitch = 1) {
      if (!this.ok('gr', 380)) return;
      const c = this.ctx, t = c.currentTime, dur = rand(0.5, 0.8);
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95 * pitch, t); o.frequency.linearRampToValueAtTime(70 * pitch, t + dur);
      const lfo = c.createOscillator(); lfo.frequency.value = 7; const lg = c.createGain(); lg.gain.value = 9; lfo.connect(lg); lg.connect(o.frequency);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520 * pitch; f.Q.value = 3;
      const g = c.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(f); f.connect(g); g.connect(this.master); o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
    }
    roar() {
      if (!this.ok('ro', 800)) return;
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 1.4);
      const lfo = c.createOscillator(); lfo.frequency.value = 18; const lg = c.createGain(); lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      const g = c.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.6, t + 0.12); g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
      o.connect(f); f.connect(g); g.connect(this.master); o.start(t); lfo.start(t); o.stop(t + 1.5); lfo.stop(t + 1.5);
      this.noise(1.2, 'lowpass', 900, 60, 0.5);
    }
    drum() { if (!this.ok('dr', 120)) return; this.tone('sine', 100, 38, 0.45, 0.9); this.noise(0.2, 'lowpass', 500, 80, 0.5); this.tone('sine', 95, 36, 0.45, 0.8, this.master, 0.22); }
    screech() { if (!this.ok('sc', 250)) return; this.tone('square', 2400, 1300, 0.18, 0.08); this.tone('sawtooth', 3100, 1900, 0.14, 0.05); }
    thud() { if (!this.ok('th', 120)) return; this.tone('sine', 70, 30, 0.22, 0.55); this.noise(0.12, 'lowpass', 300, 60, 0.3); }
    shutter() { if (!this.ok('sh', 100)) return; this.noise(0.05, 'highpass', 3000, 2000, 0.4); this.noise(0.08, 'bandpass', 1800, 900, 0.3, 3, this.master, 0.06); }
    hiss() { if (!this.ok('hs', 200)) return; this.noise(0.6, 'highpass', 3000, 1200, 0.3); }
    boom() { if (!this.ok('bo', 100)) return; this.tone('sine', 60, 25, 0.8, 0.9); this.noise(0.7, 'lowpass', 600, 40, 0.6); }
    warn() { if (!this.ok('wn', 200)) return; this.tone('square', 880, 880, 0.08, 0.08); this.tone('square', 660, 660, 0.08, 0.08, this.master, 0.1); }
    tick() { if (!this.ok()) return; this.tone('square', 1200, 1200, 0.04, 0.07); }
    heart() { if (!this.ok('hb', 700)) return; this.tone('sine', 62, 40, 0.12, 0.6); this.tone('sine', 58, 38, 0.12, 0.45, this.master, 0.18); }
    fanfare(win) { if (!this.ok()) return; (win ? [523, 659, 784, 1046] : [392, 349, 311, 261]).forEach((f, i) => this.tone('triangle', f, f, 0.32, 0.24, this.master, i * 0.11)); }
    tickBgm() {
      if (!this.ctx || !opt.bgm || !this.bgmOn) return;
      const c = this.ctx, spb = 60 / (116 * (game.tempo > 0 ? 1.35 : 1)) / 4;
      if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05;
      while (this.nextT < c.currentTime + 0.15) {
        const s = this.step % 16, t0 = this.nextT - c.currentTime;
        const bass = [55, 0, 0, 55, 0, 0, 65.4, 0, 55, 0, 0, 73.4, 0, 0, 82.4, 0][s];
        if (bass) this.tone('triangle', bass, bass * 0.98, spb * 2.2, 0.32, this.music, t0);
        if (s % 2 === 0) this.noise(0.03, 'highpass', 8000, 6000, s % 4 === 0 ? 0.06 : 0.035, 1, this.music, t0);
        if (this.intensity > 0.5 && (s === 0 || s === 8)) this.tone('sine', 120, 40, 0.18, 0.5, this.music, t0);
        if (this.intensity > 0.8 && (s === 4 || s === 12)) this.noise(0.12, 'bandpass', 1800, 900, 0.16, 1.5, this.music, t0);
        if (s === 0 && this.step % 64 === 0) this.tone('sawtooth', 220, 218, spb * 16, 0.035, this.music, t0);
        this.nextT += spb; this.step++;
      }
    }
  }
  const sfx = new Sound();

  // =========================================================================
  // 3. 플레이어 · 입력 · 모션 (MediaPipe 2인 포즈 / 광류 / 멀티터치)
  // =========================================================================
  function mkPlayer(i) {
    return { i, score: 0, kills: 0, combo: 0, maxCombo: 0, parries: 0, rescued: 0, feverCharge: 0, fever: 0, energy: E_MAX, lastHit: 0,
      dullT: 0, wasLow: false, swipeT: 0, swipeKills: 0, blind: 0, blindCol: '#fffdf0', hurt: 0, lastParry: 0, guardAnim: 0,
      g: { key: false, btn: false, rmb: false, pose: 0, start: 0 } };
  }
  const P = [mkPlayer(0), mkPlayer(1)];
  const guarding = (pi, t = now()) => { const g = P[pi].g; return g.key || g.btn || g.rmb || t < g.pose; };
  const anyGuard = () => guarding(0) || (opt.coop && guarding(1));
  function guardOn(pi, f) { const g = P[pi].g; if (!guarding(pi)) g.start = now(); g[f] = true; }
  function poseGuard(pi, t) { const g = P[pi].g; if (!guarding(pi, t)) g.start = t; g.pose = t + 220; }
  const teamScore = () => P[0].score + (opt.coop ? P[1].score : 0);
  const halfOf = (x) => (opt.coop ? (x < W / 2 ? 0 : 1) : 0);
  const halfCX = (pi) => (opt.coop ? (pi ? W * 0.75 : W * 0.25) : W * 0.5);
  const bladeCol = (b) => (P[b.pi].fever > 0 ? '#facc15' : opt.coop ? PCOL[b.pi].main : (b.isLeft ? opt.theme.l : opt.theme.r));

  function segCircle(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    const t = l2 < 0.001 ? 0 : clamp(((cx - x1) * dx + (cy - y1) * dy) / l2, 0, 1);
    const px = x1 + t * dx, py = y1 + t * dy;
    return { hit: Math.hypot(cx - px, cy - py) <= r, px, py };
  }
  function segEllipse(x1, y1, x2, y2, cx, cy, rx, ry) {
    const r = segCircle((x1 - cx) / rx, (y1 - cy) / ry, (x2 - cx) / rx, (y2 - cy) / ry, 0, 0, 1);
    return { hit: r.hit, px: cx + r.px * rx, py: cy + r.py * ry };
  }
  function segsCross(ax, ay, bx, by, cx, cy, dx, dy) {
    const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) => (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) && ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
  }
  // X-가드 판정 (가슴 앞에서 둘 중 하나면 막기)
  //  ① 크로스: 두 팔뚝이 가슴 앞 영역에서 X자로 교차
  //  ② 삼각형: 두 손을 가슴 앞에 모으고 팔꿈치는 양옆으로 벌림 (어깨-팔꿈치-손이 △)
  //  공통: 두 팔꿈치는 각자 제자리 쪽, 손은 몸 앞(얼굴~배꼽 위) 범위.
  //  머리 위·허리 아래·몸 바깥에서 엇갈리거나, 한 팔이 반대편으로 휘두르며 스치는 경우는 제외.
  function chestBox(j) {
    const ls = j.lShoulder, rs = j.rShoulder;
    const span = Math.max(0.08, Math.hypot(rs.x - ls.x, rs.y - ls.y));
    const cx = (ls.x + rs.x) / 2, sy = (ls.y + rs.y) / 2;
    return { span, cx, sy, sign: Math.sign(rs.x - ls.x) || 1, x0: cx - span * 0.8, x1: cx + span * 0.8, y0: sy - span * 0.55, y1: sy + span * 1.45 };
  }
  function guardShape(j) {
    const { lElbow: le, rElbow: re, lHand: lh, rHand: rh } = j;
    if (Math.min(le.vis, re.vis, lh.vis, rh.vis) < 0.2) return null;
    const B = chestBox(j), { span, cx, sign } = B;
    const side = (p) => (p.x - cx) * sign; // 음수 = 왼어깨 쪽, 양수 = 오른어깨 쪽
    const inBox = (x, y) => x >= B.x0 && x <= B.x1 && y >= B.y0 && y <= B.y1;
    // 팔꿈치는 각자 제자리 쪽, 어깨보다 너무 높지 않게 (머리 위 교차 제외)
    if (side(le) > span * 0.3 || side(re) < -span * 0.3) return null;
    if (le.y < B.y0 + span * 0.15 || re.y < B.y0 + span * 0.15) return null;
    // 두 손 모두 가슴 앞 영역 안
    if (!inBox(lh.x, lh.y) || !inBox(rh.x, rh.y)) return null;
    const handGap = Math.hypot(lh.x - rh.x, lh.y - rh.y);
    if (handGap > span * 1.3) return null;
    // ① 크로스: 팔뚝(팔꿈치→손 끝, 조금 연장)이 교차하고 교차점이 가슴 앞
    const ext = 0.4;
    const ltx = lh.x + (lh.x - le.x) * ext, lty = lh.y + (lh.y - le.y) * ext;
    const rtx = rh.x + (rh.x - re.x) * ext, rty = rh.y + (rh.y - re.y) * ext;
    if (segsCross(le.x, le.y, ltx, lty, re.x, re.y, rtx, rty)) {
      const d1x = ltx - le.x, d1y = lty - le.y, d2x = rtx - re.x, d2y = rty - re.y;
      const den = d1x * d2y - d1y * d2x;
      if (Math.abs(den) > 1e-6) {
        const u = ((re.x - le.x) * d2y - (re.y - le.y) * d2x) / den;
        if (inBox(le.x + d1x * u, le.y + d1y * u)) return 'cross';
      }
    }
    // ② 삼각형: 두 손이 가운데에 모이고, 팔꿈치 간격이 손 간격보다 확실히 넓음
    const mx = (lh.x + rh.x) / 2;
    const elbowW = Math.abs(re.x - le.x);
    if (handGap < span * 0.6 && Math.abs(mx - cx) < span * 0.5 && elbowW > span * 0.85 && elbowW > handGap + span * 0.45) return 'tri';
    return null;
  }
  const checkXCross = (j) => !!guardShape(j);
  // 베다가 순간적으로 스치는 모양은 무시: 2프레임 이상 연속 유지돼야 가드.
  // 가드 중에는 인식이 한 프레임 끊겨도 바로 풀리지 않게 1프레임 유예.
  function stableXCross(j, pi, t) {
    const st = motion.xc[pi] || (motion.xc[pi] = { n: 0, t0: 0, miss: 0 });
    if (!checkXCross(j)) { if (++st.miss >= 2) st.n = 0; return false; }
    st.miss = 0;
    if (st.n++ === 0) st.t0 = t;
    return guarding(pi, t) || (st.n >= 2 && t - st.t0 >= 25);
  }
  let toastTid = null;
  function toast(msg, ms = 3000) {
    const el = $('toastBox'); el.textContent = msg; el.style.opacity = '1';
    clearTimeout(toastTid); toastTid = setTimeout(() => { el.style.opacity = '0'; }, ms);
  }
  const mkBlade = (pi, isLeft) => ({ pi, isLeft, active: false, x: 0, y: 0, px: 0, py: 0, spd: 0, trail: [], lastCost: 0 });
  const motion = {
    camOn: false, engine: 'TOUCH', landmarker: null, lastVid: -1, reach: 1.5, minSlash: 11, poses: [], xc: [], lock: [], others: [], lockCoop: null, zoneHintT: -1e9,
    blades: { l0: mkBlade(0, true), r0: mkBlade(0, false), l1: mkBlade(1, true), r1: mkBlade(1, false), t0a: mkBlade(0, false), t0b: mkBlade(0, true), t1a: mkBlade(1, false), t1b: mkBlade(1, true) },
    opt: document.createElement('canvas'), prevGray: null, fps: 60, frames: 0, lastFps: now()
  };
  motion.opt.width = 160; motion.opt.height = 120;
  const optCtx = motion.opt.getContext('2d', { willReadFrequently: true });
  // 플레이어 자리 (거울 화면 기준, 어깨 중심의 가로 위치 0~1)
  //  1인: 가운데 칸 하나 · 2인: 가운데를 사이에 두고 왼쪽 칸(1P)·오른쪽 칸(2P)
  const playZones = () => (opt.coop ? [{ x0: 0.06, x1: 0.47 }, { x0: 0.53, x1: 0.94 }] : [{ x0: 0.3, x1: 0.7 }]);
  // 자리마다 한 명만 고름. 이미 잡은 학생을 우선하고, 처음 잡을 때는 카메라에 가깝고(어깨가 넓고) 칸 가운데에 선 사람
  function pickPlayers(all, t) {
    const zones = playZones(), out = [], used = new Set();
    if (motion.lockCoop !== opt.coop) { motion.lockCoop = opt.coop; motion.lock = []; motion.xc = []; }
    for (const j of all) {
      j.cx = (j.lShoulder.x + j.rShoulder.x) / 2;
      j.span = Math.hypot(j.rShoulder.x - j.lShoulder.x, j.rShoulder.y - j.lShoulder.y);
    }
    const seen = all.filter((j) => Math.min(j.lShoulder.vis, j.rShoulder.vis) > 0.4);
    zones.forEach((z, pi) => {
      const free = seen.filter((j) => !used.has(j)), L = motion.lock[pi], held = L && t - L.t < 800;
      let pick = null;
      if (held) { // 잡고 있던 학생은 칸을 살짝 벗어나도 유지
        pick = free.filter((j) => Math.abs(j.cx - L.cx) < 0.12 && j.cx > z.x0 - 0.05 && j.cx < z.x1 + 0.05)
          .sort((a, b) => Math.abs(a.cx - L.cx) - Math.abs(b.cx - L.cx))[0] || null;
      }
      if (!pick && !held) {
        const mid = (z.x0 + z.x1) / 2, half = (z.x1 - z.x0) / 2;
        const score = (j) => j.span * (1 - 0.6 * Math.abs(j.cx - mid) / half);
        pick = free.filter((j) => j.cx >= z.x0 && j.cx <= z.x1).sort((a, b) => score(b) - score(a))[0] || null;
        // 사람이 바뀌면 이전 손 위치에서 이어지는 가짜 베기가 나오지 않게 초기화
        if (pick) { motion.blades['l' + pi].active = false; motion.blades['r' + pi].active = false; motion.xc[pi] = null; }
      }
      if (pick) { used.add(pick); pick.pi = pi; motion.lock[pi] = { cx: pick.cx, t }; out.push(pick); }
    });
    motion.others = seen.filter((j) => !used.has(j));
    // 자리가 비었는데 칸 밖에 사람이 보이면 안내
    const missing = zones.findIndex((z, pi) => !motion.lock[pi] || t - motion.lock[pi].t > 2500);
    if (missing >= 0 && motion.others.length && t - motion.zoneHintT > 7000) {
      motion.zoneHintT = t;
      toast(opt.coop ? `🚶 ${PCOL[missing].name}: 화면 ${missing ? '오른쪽' : '왼쪽'} 칸 안에 서 주세요!` : '🚶 플레이할 학생은 가운데 칸 안에 서 주세요!');
    }
    return out;
  }
  function mapHand(nx, ny) {
    const sx = 0.5 + (nx - 0.5) * motion.reach, sy = 0.5 + (ny - 0.5) * Math.min(1.45, motion.reach * 0.95);
    return { x: clamp(sx * W, 0, W), y: clamp(sy * H, 0, H) };
  }
  async function connectWebcam() {
    sfx.init();
    const btns = [$('btnCam'), $('btnCam2')];
    btns.forEach((b) => { b.textContent = '⏳ 카메라 연결 중…'; b.disabled = true; });
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-media');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      const v = $('webcamVideo'); v.srcObject = stream; await v.play();
      motion.camOn = true; $('camPlaceholder').classList.add('hidden'); $('pipBox').classList.remove('hidden');
      try {
        const pkg = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
        const vision = await pkg.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
        motion.landmarker = await pkg.PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', delegate: 'GPU' },
          runningMode: 'VIDEO', numPoses: 4 // 구경하는 사람까지 찾은 뒤, 정해진 자리의 학생만 골라 씀
        });
        motion.engine = 'POSE';
        toast(opt.coop ? 'AI 2인 추적 연결! 가운데를 사이에 두고 왼쪽 칸 1P, 오른쪽 칸 2P로 서 주세요. 칸 밖의 사람은 인식하지 않아요.' : 'AI 상체 추적 연결! 가운데 칸에 선 학생만 인식해요. 양손을 휘둘러 베고, 두 팔 X자로 막으세요!');
      } catch {
        motion.engine = 'FLOW'; toast('오프라인 모션 추적(프레임 차분)으로 연결되었습니다.');
      }
      btns.forEach((b) => { b.textContent = '✅ 웹캠 모션 활성'; });
    } catch {
      btns.forEach((b) => { b.disabled = false; b.textContent = '📷 웹캠 바디모션'; });
      toast('카메라를 쓸 수 없어요. 이 미리보기 창에서는 카메라가 막혀 있으니, HTML 파일을 크롬에서 직접 열어 주세요. 지금은 터치·마우스로 플레이할 수 있어요!', 6000);
    }
  }
  function pushBlade(b, tx, ty, t) {
    if (!b.active) { b.active = true; b.x = b.px = tx; b.y = b.py = ty; b.spd = 0; }
    else { b.px = b.x; b.py = b.y; b.x += (tx - b.x) * 0.7; b.y += (ty - b.y) * 0.7; b.spd = Math.hypot(b.x - b.px, b.y - b.py); }
    b.trail.push({ x: b.x, y: b.y, t }); if (b.trail.length > 18) b.trail.shift();
    const th = motion.minSlash * (Math.min(W, H) / 900);
    if (!guarding(b.pi, t) && b.spd >= th) {
      const p = P[b.pi], fever = p.fever > 0;
      sfx.whoosh(b.spd / (th * 2), fever);
      if (!fever && t - b.lastCost > 130 && ['FIGHT', 'WARMUP'].includes(game.state)) { b.lastCost = t; p.energy = Math.max(0, p.energy - 0.8); }
      cutLine(b.px, b.py, b.x, b.y, b.isLeft, b.pi, t);
    }
  }
  function readPose(lm) {
    const pk = (i, fb) => { const p = lm[i] && (lm[i].visibility ?? 1) > 0.24 ? lm[i] : lm[fb]; return { x: 1 - p.x, y: p.y, vis: p.visibility ?? 1 }; };
    return { lShoulder: pk(11, 11), rShoulder: pk(12, 12), lElbow: pk(13, 11), rElbow: pk(14, 12), lHand: pk(19, 15), rHand: pk(20, 16) };
  }
  function updateMotion(t) {
    motion.frames++;
    if (t - motion.lastFps >= 500) { motion.fps = Math.round(motion.frames * 1000 / (t - motion.lastFps)); motion.frames = 0; motion.lastFps = t; $('pipFpsTag').textContent = motion.fps + 'fps'; }
    for (const b of Object.values(motion.blades)) while (b.trail.length && t - b.trail[0].t > 190) b.trail.shift();
    if (!motion.camOn) return;
    const vid = $('webcamVideo'); if (vid.readyState < 2) return;
    if (motion.engine === 'POSE' && motion.landmarker) {
      if (vid.currentTime !== motion.lastVid) {
        motion.lastVid = vid.currentTime;
        const res = motion.landmarker.detectForVideo(vid, t);
        let poses = (res.landmarks || []).map(readPose);
        poses = pickPlayers(poses, t);
        poses.forEach((j) => {
          const pi = j.pi;
          if (stableXCross(j, pi, t)) poseGuard(pi, t);
          if (j.lHand.vis > 0.2) { const p = mapHand(j.lHand.x, j.lHand.y); pushBlade(motion.blades['l' + pi], p.x, p.y, t); }
          if (j.rHand.vis > 0.2) { const p = mapHand(j.rHand.x, j.rHand.y); pushBlade(motion.blades['r' + pi], p.x, p.y, t); }
        });
        motion.poses = poses;
      }
    } else if (motion.engine === 'FLOW') {
      const ow = 160, oh = 120;
      optCtx.save(); optCtx.translate(ow, 0); optCtx.scale(-1, 1); optCtx.drawImage(vid, 0, 0, ow, oh); optCtx.restore();
      const d = optCtx.getImageData(0, 0, ow, oh).data, gray = new Uint8Array(ow * oh);
      let lx = 0, ly = 0, lc = 0, rx = 0, ry = 0, rc = 0, cc = 0;
      for (let y = 0; y < oh; y += 2) for (let x = 0; x < ow; x += 2) {
        const i = y * ow + x, g = (d[i * 4] + d[i * 4 + 1] * 2 + d[i * 4 + 2]) >> 2; gray[i] = g;
        if (!opt.coop && (x < ow * 0.2 || x > ow * 0.8)) continue; // 1인: 양옆 구경하는 사람의 움직임 무시
        if (motion.prevGray && Math.abs(g - motion.prevGray[i]) > 26) {
          if (x < ow / 2) { lx += x; ly += y; lc++; } else { rx += x; ry += y; rc++; }
          if (x > ow * 0.35 && x < ow * 0.65 && y > oh * 0.32 && y < oh * 0.78) cc++;
        }
      }
      motion.prevGray = gray;
      if (lc > 14) { const p = mapHand(lx / lc / ow, ly / lc / oh); pushBlade(motion.blades.l0, p.x, p.y, t); }
      if (rc > 14) { const p = mapHand(rx / rc / ow, ry / rc / oh); pushBlade(opt.coop ? motion.blades.r1 : motion.blades.r0, p.x, p.y, t); }
      if (!opt.coop && cc > 90 && lc < 34 && rc < 34) poseGuard(0, t);
    }
    drawMirror(vid, t);
  }
  function drawMirror(vid, t) {
    const setOpen = !$('settingsModal').classList.contains('hidden');
    const cvs = setOpen ? $('homeCamCanvas') : $('pipCanvas');
    const c = cvs.getContext('2d'), w = cvs.width, h = cvs.height;
    c.save(); c.translate(w, 0); c.scale(-1, 1); c.drawImage(vid, 0, 0, w, h); c.restore();
    c.fillStyle = 'rgba(5,8,16,.25)'; c.fillRect(0, 0, w, h);
    if (motion.engine === 'POSE') {
      const zs = playZones(); let px = 0;
      c.fillStyle = 'rgba(5,8,16,.55)';
      for (const z of zs) { c.fillRect(px * w, 0, (z.x0 - px) * w, h); px = z.x1; }
      c.fillRect(px * w, 0, (1 - px) * w, h);
      zs.forEach((z, pi) => {
        const on = motion.poses.some((j) => j.pi === pi), col = opt.coop ? PCOL[pi].main : '#a3e635';
        c.strokeStyle = col; c.globalAlpha = on ? 0.9 : 0.6; c.lineWidth = 2; c.strokeRect(z.x0 * w, 2, (z.x1 - z.x0) * w, h - 4); c.globalAlpha = 1;
        if (!on) { c.fillStyle = col; c.font = '900 13px sans-serif'; c.textAlign = 'center'; c.fillText(opt.coop ? `${PCOL[pi].name} 자리` : '여기에 서요', (z.x0 + z.x1) / 2 * w, h / 2); c.textAlign = 'left'; }
      });
      c.strokeStyle = 'rgba(148,163,184,.55)'; c.lineWidth = 1.5; // 인식에서 뺀 사람: 회색 어깨선만
      for (const j of motion.others) { c.beginPath(); c.moveTo(j.lShoulder.x * w, j.lShoulder.y * h); c.lineTo(j.rShoulder.x * w, j.rShoulder.y * h); c.stroke(); }
    }
    for (const j of motion.poses) {
      const g = guarding(j.pi, t), col = opt.coop ? PCOL[j.pi].main : null;
      const ln = (a, b, cl, lw) => { c.strokeStyle = cl; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x * w, a.y * h); c.lineTo(b.x * w, b.y * h); c.stroke(); };
      const B = chestBox(j); c.save(); c.setLineDash([5, 4]); c.strokeStyle = g ? 'rgba(250,204,21,.9)' : 'rgba(250,204,21,.35)'; c.lineWidth = 2;
      c.strokeRect(B.x0 * w, B.y0 * h, (B.x1 - B.x0) * w, (B.y1 - B.y0) * h); c.restore();
      ln(j.lShoulder, j.rShoulder, '#94a3b8', 2.5); ln(j.lShoulder, j.lElbow, col || '#38bdf8', 3.5); ln(j.lElbow, j.lHand, g ? '#facc15' : col || opt.theme.l, 5);
      ln(j.rShoulder, j.rElbow, col || '#fb7185', 3.5); ln(j.rElbow, j.rHand, g ? '#facc15' : col || opt.theme.r, 5);
      if (opt.coop) { c.fillStyle = col; c.font = '900 14px sans-serif'; c.fillText(PCOL[j.pi].name, j.cx * w - 8, Math.min(j.lShoulder.y, j.rShoulder.y) * h - 30); }
    }
    $('pipStateTag').textContent = anyGuard() ? '🙅 X-가드!' : (P[0].fever > 0 ? '🔥 폭주!' : '⚔️ 쌍검');
  }

  // =========================================================================
  // 4. 게임 상태 · 카메라
  // =========================================================================
  const canvas = $('gameCanvas');
  const ctx = canvas.getContext('2d');
  let W = innerWidth, H = innerHeight, DPR = 1;
  const NEAR = () => H * 0.86;
  const game = {
    state: 'LOADING', // LOADING HOME WARMUP BRIEF MOVE FIGHT WAVECLEAR STAGECLEAR CHOICE VICTORY GAMEOVER
    paused: false, stage: 0, leg: 0, route: [], wave: 0, hp: 6, maxHp: 6, waveKills: 0, waveQuota: 0,
    startAt: 0, elapsed: 0, timeLeft: 70, stateT: 0, spawnCd: 0, gimmickCd: 6, survCd: 12, invuln: 0, tempo: 0,
    shake: 0, zoomPunch: 0, hitStop: 0, slowmo: 0, impact: 0, freeze: 0, parryFlash: 0, danger: 0,
    elite: null, eliteSpawned: false, boss: null, bossSpawned: false, heli: 60, heliY: -1, stageStats: null, choice: null,
    warmT: 15, warmCuts: 0, warmParries: 0, lastTimeTick: 0, killsTotal: 0, rescuedTotal: 0,
    ents: [], halves: [], parts: [], flashes: [], popups: [], rings: [], splats: [], goo: [], scratches: [], orbs: [], petals: [], timers: []
  };
  const cam = { x: 0.5, y: 0.5, z: 1, fx: 0.5, fy: 0.5, fz: 1, tx: 0.5, ty: 0.5, tz: 1, t: 1, dur: 1.2, bob: 0 };
  let R = { sx: 0, sy: 0, sw: 1, sh: 1, sc: 1, iw: 1, ih: 1 };
  const curSt = () => STAGES[game.state === 'WARMUP' ? 0 : game.stage];
  const curBg = () => BG[curSt().bg];
  function computeCam() {
    const img = curBg(); if (!img) return;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const sc = Math.max(W / iw, H / ih) * cam.z;
    const sw = W / sc, sh = H / sc;
    const sx = clamp(cam.x * iw - sw / 2, 0, iw - sw), sy = clamp(cam.y * ih - sh / 2, 0, ih - sh);
    R = { sx, sy, sw, sh, sc, iw, ih };
  }
  const projP = (nx, ny) => ({ x: (nx * R.iw - R.sx) * R.sc, y: (ny * R.ih - R.sy) * R.sc + cam.bob });
  function setCam(c, instant) {
    cam.fx = cam.x; cam.fy = cam.y; cam.fz = cam.z; cam.tx = c.x; cam.ty = c.y; cam.tz = c.z; cam.t = instant ? 1 : 0;
    if (instant) { cam.x = c.x; cam.y = c.y; cam.z = c.z; }
  }
  function updateCam(dt) {
    if (cam.t < 1) {
      cam.t = Math.min(1, cam.t + dt / cam.dur);
      const e = cam.t < 0.5 ? 2 * cam.t * cam.t : 1 - (-2 * cam.t + 2) ** 2 / 2;
      cam.x = lerp(cam.fx, cam.tx, e); cam.y = lerp(cam.fy, cam.ty, e); cam.z = lerp(cam.fz, cam.tz, e);
      cam.bob = Math.sin(cam.t * Math.PI * 6) * H * 0.012 * Math.sin(cam.t * Math.PI);
      if (Math.floor(cam.t * 6) !== Math.floor((cam.t - dt / cam.dur) * 6)) sfx.thud();
    } else cam.bob *= 0.85;
  }
  let vignette = null;
  function buildVignette() {
    vignette = document.createElement('canvas'); vignette.width = 512; vignette.height = 512;
    const v = vignette.getContext('2d'), g = v.createRadialGradient(256, 256, 120, 256, 256, 360);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); v.fillStyle = g; v.fillRect(0, 0, 512, 512);
  }
  function resize() {
    W = innerWidth; H = innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2, 2600 / Math.max(1, W));
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    buildVignette();
  }
  addEventListener('resize', resize);

  // =========================================================================
  // 5. 스폰 · 원근 기하
  // =========================================================================
  let uid = 1;
  const kOf = (hFar) => clamp(NEAR() / Math.max(8, hFar * R.ih * R.sc), 1.8, 9);
  const SLOTS = [-0.78, -0.4, 0, 0.4, 0.78];
  function freeSlot() {
    const cnt = SLOTS.map((s) => game.ents.filter((e) => e.kind === 'mon' && e.cfg.move !== 'fly' && Math.abs(e.slot - s) < 0.2).length);
    const min = Math.min(...cnt);
    return pick(SLOTS.filter((s, i) => cnt[i] === min)) + rand(-0.07, 0.07);
  }
  const stageSpeed = () => (1 + game.leg * 0.055) * (game.tempo > 0 ? 1.45 : 1);
  function spawnMon(type, o = {}) {
    const cfg = M[type]; if (!cfg) return null;
    const st = curSt();
    const e = {
      id: uid++, kind: 'mon', type, cfg, art: IMG[type], hp: cfg.hp, maxHp: cfg.hp, t: 0, phase: rand(0, TAU), alpha: 0,
      stun: 0, flash: 0, kv: 0, atk: null, atkCd: rand(0.4, 1.1), shield: !!cfg.shield, shieldHits: 0, shieldRegen: 0,
      flip: !cfg.noFlip && Math.random() < 0.5, hit: {}, slot: o.slot ?? freeSlot(), lat: 0, air: 0, vy: 0, rise: 0,
      throwCd: rand(1.2, 2.6), skillCd: rand(2.5, 4.5), cast: null, lunge: 0, hold: 0, mode: 'go', counted: o.counted !== false,
      warm: !!o.warm, elite: o.elite || null, size: cfg.size, dStop: 1.3, windup: Math.max(0.75, 1.08 - game.leg * 0.04), ally: !!cfg.ally
    };
    if (e.elite) {
      e.hp = e.maxHp = Math.round(e.elite.hp * (1 + opt.horde * 0.15) * (opt.coop ? 1.4 : 1)); e.size = cfg.size * 1.32; e.dStop = 1.75; e.windup = 1.0;
      e.counted = false; e.flip = false;
    }
    if (o.warm) { e.hp = e.maxHp = 1; e.windup = 1.4; }
    const mv = cfg.move;
    if (mv === 'fly') {
      const a = pick(st.sky);
      e.anchor = { x: a[0] + rand(-0.04, 0.04), y: a[1] + rand(-0.03, 0.03), h: 0.06 };
      e.slot = rand(-0.75, 0.75); e.dStop = 1.75;
    } else if (mv === 'boss') {
      const a = st.bossSpawn; e.anchor = { x: a[0], y: a[1], h: a[2] }; e.slot = 0; e.dStop = 2.35; e.windup = 1.25;
      e.hp = e.maxHp = Math.round(cfg.hp * (opt.coop ? 1.5 : 1) * (1 + opt.horde * 0.1)); e.bp = 1; e.binv = 0;
    } else if (mv === 'drop' && st.drops) {
      const a = pick(st.drops); e.anchor = { x: a[0] + rand(-0.03, 0.03), y: a[2], h: a[3] }; e.dropFrom = a[1];
    } else {
      const a = o.anchor || pick(st.spawns); e.anchor = { x: a[0] + rand(-0.02, 0.02), y: a[1], h: a[2] }; e.anchorArr = a;
    }
    e.k = kOf(e.anchor.h);
    e.d = e.k * 1.02;
    if (e.elite) e.d = Math.min(e.d, 4.2);
    if (mv === 'survivor') e.dStop = 1.2;
    if (mv === 'ambush') { e.d = rand(1.7, 2.0); e.rise = 1; e.alpha = 1; e.windup = 0.7; }
    if (mv === 'drop' && e.dropFrom != null) {
      e.d = e.k * 0.92; const g = geom(e);
      e.air = ((e.anchor.y - e.dropFrom) * R.ih * R.sc) / Math.max(1, g.Hpx); e.alpha = 1; e.mode = 'fall';
    }
    if (mv === 'ghost') e.alpha = 0;
    game.ents.push(e);
    return e;
  }
  // 화면상 위치/크기 (원근: 화면 좌표는 1/d 에 선형)
  function geom(e) {
    const A = projP(e.anchor.x, e.anchor.y);
    const k = e.k, lungeK = e.lunge > 0 ? Math.sin((1 - e.lunge / 0.32) * Math.PI) : 0;
    const d = Math.max(0.9, e.d - lungeK * (e.d - 1.02));
    const s = 1 / d, t = clamp((s - 1 / k) / (1 - 1 / k), 0, 1.2);
    let Nx, Ny;
    if (e.cfg.move === 'fly') { Nx = W * (0.5 + e.slot * 0.34); Ny = H * 0.46; }
    else { Nx = W * (0.5 + e.slot * 0.5); Ny = H * 1.07; }
    const Hpx = NEAR() * s * e.size;
    const x = A.x + (Nx - A.x) * t + e.lat * W * 0.16 * Math.min(1, t * 1.5);
    const y = A.y + (Ny - A.y) * t;
    return { x, y, s, t, Hpx, d };
  }
  function aimX(pi) { return opt.coop ? (pi ? W * rand(0.58, 0.86) : W * rand(0.14, 0.42)) : W * rand(0.3, 0.7); }
  function spawnProj(type, src, tx, ty, pi, spdMul = 1) {
    const Pj = PROJ[type]; if (!Pj) return;
    const g = geom(src);
    if (pi == null) pi = halfOf(g.x);
    const fx = g.x + (src.flip ? -1 : 1) * g.Hpx * 0.12, fy = g.y - g.Hpx * 0.62 - src.air * g.Hpx;
    game.ents.push({
      id: uid++, kind: 'proj', type, P: Pj, art: IMG[type], d: g.d, d0: g.d, x0: fx, y0: fy, pi,
      tx: tx ?? aimX(pi), ty: ty ?? H * rand(0.42, 0.62), rot: Pj.petal ? rand(0, TAU) : 0, vr: Pj.petal ? rand(-4, 4) : rand(-9, 9), hit: {}, src: src.id, x: fx, y: fy, r: 10, t: 0, spdMul
    });
  }
  function spawnGimmick() {
    const r = Math.random(), medP = curSt().medBoost ? 0.32 : 0.14;
    const type = r < medP && game.hp < game.maxHp ? 'gimmick_med' : r < 0.57 ? 'gimmick_ext' : 'gimmick_orb';
    const left = Math.random() < 0.5, sx = left ? -40 : W + 40, sy = H * rand(0.62, 0.82);
    const dur = rand(1.8, 2.3), grav = H * 0.9;
    game.ents.push({ id: uid++, kind: 'gim', type, art: IMG[type], x: sx, y: sy, vx: ((left ? W * 0.95 : W * 0.05) - sx) / dur, vy: -grav * dur * 0.5, grav, rot: 0, vr: rand(-3, 3), hit: {}, r: H * 0.075 });
  }
  function spawnSurvivor() {
    const st = curSt();
    const a = pick(st.spawns);
    const s = spawnMon(pick(['survivor_m', 'survivor_f']), { counted: false, anchor: a });
    if (!s) return;
    s.alpha = 1;
    const wv = st.waves[Math.min(game.wave, st.waves.length - 1)];
    const pool = wv.pool.map((p) => p[0]).filter((k) => !['fly', 'ambush', 'drop', 'boss', 'ghost', 'leap', 'charge'].includes(M[k].move));
    const n = Math.random() < 0.45 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const c = spawnMon(pick(pool.length ? pool : ['student_m']), { counted: false, anchor: a, slot: s.slot + rand(-0.15, 0.15) });
      if (c) { c.chase = s.id; c.d = Math.min(c.k * 1.1, s.d + rand(0.6, 1.0) + i * 0.3); }
    }
    popup(W * 0.5, H * 0.24, '🙋 "살려줘!" 생존자 발견! 좀비만 베어 지켜 주세요', '#86efac', 30);
    sfx.warn();
  }

  // =========================================================================
  // 6. 흐름 제어 (워밍업 · 브리핑 · 이동 · 전투 · 클리어 · 갈림길)
  // =========================================================================
  function applyModeUI() {
    const c = opt.coop;
    $('btnTouchGuard').classList.toggle('hidden', c);
    $('btnGuardP1').classList.toggle('hidden', !c); $('btnGuardP2').classList.toggle('hidden', !c);
    $('guardDock').classList.toggle('justify-between', c); $('guardDock').classList.toggle('justify-center', !c);
    document.querySelectorAll('.mode').forEach((b) => {
      const on = (+b.dataset.mode === 2) === c;
      b.className = `mode btn px-5 font-black text-sm sm:text-base ${on ? (c ? 'bg-rose-400 text-slate-950' : 'bg-cyan-400 text-slate-950') : 'bg-slate-900 text-slate-300 hover:bg-slate-800'}`;
    });
    $('btnStart').textContent = c ? '🔥 2인 출격! (정문부터)' : '🔥 출격! (정문부터)';
  }
  function showHome(paused) {
    $('homeModal').classList.remove('hidden');
    $('btnResume').classList.toggle('hidden', !paused);
    $('btnHome').classList.add('hidden');
    game.paused = !!paused;
    sfx.bgmOn = false;
    if (!paused && game.state !== 'LOADING') { game.state = 'HOME'; game.ents = []; }
  }
  function hideOverlays() {
    ['homeModal', 'lbModal', 'settingsModal'].forEach((id) => $(id).classList.add('hidden'));
    $('btnHome').classList.remove('hidden');
    game.paused = false; sfx.bgmOn = true;
  }
  function resetRun() {
    P[0] = mkPlayer(0); P[1] = mkPlayer(1);
    game.maxHp = opt.coop ? 8 : 6; game.hp = game.maxHp;
    Object.assign(game, { startAt: now(), elapsed: 0, route: [], killsTotal: 0, rescuedTotal: 0, throwHint: false });
  }
  function clearField() {
    game.ents = []; game.halves = []; game.splats = []; game.goo = []; game.orbs = []; game.scratches = []; game.rings = []; game.timers = [];
    game.elite = null; game.boss = null; game.freeze = 0; game.tempo = 0;
    P.forEach((p) => { p.blind = 0; p.hurt = 0; });
  }
  function startWarmup() {
    sfx.init(); hideOverlays(); resetRun(); clearField();
    game.state = 'WARMUP'; game.stage = 0; game.leg = 0; game.warmT = 15; game.warmCuts = 0; game.warmParries = 0;
    computeCam(); setCam(STAGES[0].cams[0], true); computeCam();
    toast('🥋 15초 연습! 쓸어 베고, 붉은 조준선이 좁혀지면 X-가드! 기력(⚡)이 떨어지면 가드로 충전해요.', 5000);
  }
  function startCampaign(idx = 0) {
    sfx.init(); hideOverlays();
    if (idx === 0 || ['HOME', 'VICTORY', 'GAMEOVER', 'WARMUP', 'LOADING'].includes(game.state)) resetRun();
    enterBrief(idx);
  }
  function enterBrief(idx) {
    clearField(); game.stage = idx; game.leg = Math.max(0, legOf(idx)); game.route.length = game.leg; game.route[game.leg] = idx;
    game.wave = 0; game.state = 'BRIEF'; game.stateT = 3.4;
    const st = STAGES[idx];
    game.timeLeft = st.time; game.heli = 60; game.heliY = -1; game.bossSpawned = false; game.eliteSpawned = false;
    game.stageStats = { start: now(), hurt: 0 };
    setCam(st.cams[0], true); computeCam();
  }
  function enterMove() {
    const st = curSt();
    game.state = 'MOVE'; game.stateT = game.wave === 0 ? 0.9 : 1.35;
    game.splats = [];
    setCam(st.cams[Math.min(game.wave, st.cams.length - 1)], game.wave === 0);
    cam.dur = 1.2;
  }
  function enterFight() {
    const st = curSt(), wv = st.waves[game.wave];
    game.state = 'FIGHT'; game.stateT = 0;
    game.waveKills = 0;
    game.waveQuota = st.boss ? 999 : Math.round(wv.q * HORDE[opt.horde].mult * (opt.coop ? 1.35 : 1));
    game.spawnCd = 0.4; game.gimmickCd = rand(5, 8); game.survCd = rand(7, 15);
    banner('ACTION!', '#fde047');
    sfx.warn();
  }
  function waveCleared() {
    const st = curSt();
    game.ents.filter((e) => e.ally).forEach((s) => rescue(s, true));
    game.ents = game.ents.filter((e) => e.kind !== 'mon' && e.kind !== 'root');
    if (game.wave + 1 < st.waves.length) {
      game.wave++; game.timeLeft += 8;
      popup(W * 0.5, H * 0.34, '웨이브 돌파!  TIME +8', '#86efac', 40);
      sfx.fanfare(true); game.state = 'WAVECLEAR'; game.stateT = 1.3;
    } else stageCleared();
  }
  function stageCleared() {
    const st = curSt();
    const tb = st.boss ? 0 : Math.max(0, Math.round(game.timeLeft)) * 60;
    const nd = game.stageStats.hurt === 0 ? 1500 : 0;
    for (let i = 0; i < NP(); i++) P[i].score += tb + nd;
    game.stageStats.timeBonus = tb; game.stageStats.noDmg = nd;
    game.ents = []; sfx.intensity = 0;
    if (st.boss) { finish(true); return; }
    game.state = 'STAGECLEAR'; game.stateT = 3.0; sfx.fanfare(true);
  }
  function afterStageClear() {
    const next = game.leg + 1;
    if (next >= ROUTE.length) { finish(true); return; }
    const opts = ROUTE[next];
    if (opts.length === 1) enterBrief(opts[0]);
    else { game.state = 'CHOICE'; game.choice = { opts, t: 12, picked: -1, pickT: 0 }; sfx.warn(); }
  }
  const cardRect = (k) => ({ x: k ? W * 0.53 : W * 0.07, y: H * 0.2, w: W * 0.4, h: H * 0.64 });
  function pickChoice(k, x1, y1, x2, y2) {
    const c = game.choice; if (!c || c.picked >= 0) return;
    c.picked = k; c.pickT = 1.0; c.cut = x1 != null ? [x1, y1, x2, y2] : null;
    sfx.slice(6, true); sfx.kill(true); game.shake = 14;
    const r = cardRect(k); burst(r.x + r.w / 2, r.y + r.h / 2, '#fde047', 30, 1.4);
  }
  function choiceCut(x1, y1, x2, y2) {
    if (!game.choice || game.choice.picked >= 0 || Math.hypot(x2 - x1, y2 - y1) < 6) return;
    for (let k = 0; k < 2; k++) {
      const r = cardRect(k);
      for (let i = 0; i <= 6; i++) {
        const x = lerp(x1, x2, i / 6), y = lerp(y1, y2, i / 6);
        if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) { pickChoice(k, x1, y1, x2, y2); slashFlash(x, y, Math.atan2(y2 - y1, x2 - x1), r.w * 1.2, '#fde047'); return; }
      }
    }
  }
  function finish(win) {
    if (win) { game.heliY = 0; }
    game.state = win ? 'VICTORY' : 'GAMEOVER'; game.stateT = 0; sfx.fanfare(win); sfx.bgmOn = false;
    setTimeout(() => openLB(true, win), win ? 2600 : 1600);
  }
  function pickPool(pool) {
    const tot = pool.reduce((a, p) => a + p[1], 0); let r = Math.random() * tot;
    for (const [k, w] of pool) { r -= w; if (r <= 0) return k; }
    return pool[0][0];
  }

  // =========================================================================
  // 7. 전투: 베기 · 피격 · 처치 · 패링 · 기력
  // =========================================================================
  function monHitShape(e, g) {
    const meta = e.art?.meta || { ax: 0.5, cx: 0.5, bw: 0.5 };
    const fr = e.art?.frames?.[0];
    const ar = fr ? fr.width / fr.height : 0.6;
    const dw = g.Hpx * ar;
    if (e.cfg.move === 'fly') return { cx: g.x, cy: g.y - g.Hpx * 0.5, rx: dw * 0.42, ry: g.Hpx * 0.5, top: g.y - g.Hpx };
    const off = (meta.cx - meta.ax) * dw * (e.flip ? -1 : 1);
    const yOff = (e.air + e.rise * 0.6) * g.Hpx;
    return { cx: g.x + off, cy: g.y - g.Hpx * 0.52 - yOff, rx: Math.max(dw * meta.bw * 0.5, g.Hpx * 0.17), ry: g.Hpx * 0.48, top: g.y - g.Hpx - yOff };
  }
  function heartOf(e, g) { // 보스 3페이즈 약점: 심장 옹이
    const fr = e.art.frames[0], r = spriteRect(e, g, fr);
    return { x: r.x + r.w * 0.5, y: r.y + r.h * 0.47, r: r.h * 0.075 * (e.stun > 0 ? 1.6 : 1) };
  }
  function rootShape(o) {
    const fr = IMG.boss_root?.frames?.[0]; const h = H * 0.62, w = fr ? h * fr.width / fr.height : h * 0.36;
    const vis = h * o.k;
    return { cx: o.x, cy: H + 10 - vis / 2, rx: w * 0.32, ry: Math.max(10, vis / 2), w, h, top: H + 10 - vis };
  }
  function spend(p, amt) { if (p.fever > 0) return; p.energy = Math.max(0, p.energy - amt); p.lastHit = now(); }
  function cutLine(x1, y1, x2, y2, isLeft, pi = 0, t = now()) {
    if (game.paused) return;
    if (game.state === 'CHOICE') { choiceCut(x1, y1, x2, y2); return; }
    if (!['FIGHT', 'WARMUP', 'MOVE'].includes(game.state)) return;
    const p = P[pi], key = (isLeft ? 'L' : 'R') + pi;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const fever = p.fever > 0, dull = !fever && p.energy < E_PROJ;
    const pad = fever ? 30 : 12;
    const col = fever ? '#fde047' : opt.coop ? PCOL[pi].main : (isLeft ? opt.theme.l : opt.theme.r);
    let hitAny = false, dullHit = false;
    const order = [...game.ents].sort((a, b) => (a.d || 0) - (b.d || 0));
    for (const e of order) {
      if (!game.ents.includes(e)) continue;
      if (e.hit[key] && t - e.hit[key] < 150) continue;
      if (e.kind === 'gim') {
        const r = segCircle(x1, y1, x2, y2, e.x, e.y, e.r + pad); if (!r.hit) continue;
        e.hit[key] = t; triggerGimmick(e, pi); continue;
      }
      if (e.kind === 'proj') {
        if (e.reflect) continue;
        const r = segCircle(x1, y1, x2, y2, e.x, e.y, e.r * 1.15 + pad); if (!r.hit) continue;
        e.hit[key] = t;
        if (dull) { dullHit = true; continue; }
        removeEnt(e); spend(p, E_PROJ);
        burst(e.x, e.y, e.P.petal ? '#f9a8d4' : '#fde047', 14, 1); burst(e.x, e.y, '#f8fafc', 8, 0.7);
        slashFlash(r.px, r.py, ang, e.r * 4, col);
        addScore(pi, e.P.petal ? 60 : 120, r.px, r.py - 20, e.P.petal ? '꽃잎 베기!' : '격추!', '#fda4af');
        sfx.slice(p.combo); comboUp(pi); hitStop(25); hitAny = true; continue;
      }
      if (e.kind === 'root') {
        if (e.state === 'retract') continue;
        const s = rootShape(e); const r = segEllipse(x1, y1, x2, y2, s.cx, s.cy, s.rx + pad, s.ry + pad); if (!r.hit) continue;
        e.hit[key] = t;
        if (dull) { dullHit = true; continue; }
        spend(p, E_HIT); e.hp--; e.flash = 0.1; hitAny = true;
        slashFlash(r.px, r.py, ang, s.rx * 3, col); burst(r.px, r.py, '#8b5a3c', 14, 1); sfx.slice(p.combo); comboUp(pi); hitStop(35);
        if (e.hp <= 0) { removeEnt(e); burst(s.cx, s.cy, '#f9a8d4', 24, 1.3); addScore(pi, 180, s.cx, s.top - 10, '뿌리 절단!', '#f9a8d4'); sfx.kill(false); game.shake = Math.max(game.shake, 10); }
        continue;
      }
      if (e.kind !== 'mon' || e.alpha < 0.5 || e.mode === 'dead') continue;
      const g = geom(e), hs = monHitShape(e, g);
      const r = segEllipse(x1, y1, x2, y2, hs.cx, hs.cy, hs.rx + pad, hs.ry + pad);
      if (!r.hit) continue;
      e.hit[key] = t;
      if (e.ally) { // 생존자는 베면 안 된다!
        if (t - (e.penT || 0) > 700) {
          e.penT = t; e.stun = 0.35; e.flash = 0.1;
          const pen = Math.min(p.score, 400); p.score -= pen; p.combo = 0;
          if (!curSt().boss) game.timeLeft = Math.max(1, game.timeLeft - 3);
          sfx.buzz(); popup(hs.cx, hs.top - 20, `⛔ 생존자예요! 베지 마세요 -${pen}${curSt().boss ? '' : ' · TIME -3'}`, '#fca5a5', 26);
        }
        continue;
      }
      if (dull) { dullHit = true; continue; }
      hitAny = true;
      spend(p, E_HIT);
      const head = e.cfg.move !== 'fly' && r.py < hs.cy - hs.ry * 0.55;
      const isBoss = e.cfg.move === 'boss';
      if (isBoss && e.binv > 0) { sfx.clank(); if (t - (e.armorT || 0) > 700) { e.armorT = t; popup(r.px, r.py - 10, '포효 중… 무적!', '#f9a8d4', 22); } continue; }
      if (isBoss && e.bp === 3) {
        const hp = heartOf(e, g), hr = segCircle(x1, y1, x2, y2, hp.x, hp.y, hp.r + pad);
        if (!hr.hit) {
          sfx.clank(); burst(r.px, r.py, '#a8a29e', 8, 0.8); e.kv += 0.03;
          if (t - (e.armorT || 0) > 900) { e.armorT = t; popup(r.px, r.py - 16, '껍질이 단단하다! 💗 심장 옹이를 노려라', '#fbcfe8', 24); }
          continue;
        }
      }
      if (e.shield && e.stun <= 0 && !fever && !head && !isBoss) {
        e.shieldHits++; e.kv += 0.35; sfx.clank(); burst(r.px, r.py, '#bfdbfe', 10, 0.8);
        if (e.shieldHits >= (e.elite ? 4 : 3)) { e.shield = false; e.shieldRegen = e.elite ? 7 : 0; popup(hs.cx, hs.top, `${e.cfg.shield} 파괴!`, '#93c5fd', 30); sfx.kill(false); }
        else popup(r.px, r.py - 10, `${e.cfg.shield}에 막힘! 머리를 노려라`, '#93c5fd', 20);
        continue;
      }
      let dmg = (fever ? 2 : 1) + (e.stun > 0 ? 1 : 0) + (head ? 1 : 0);
      if (isBoss && e.bp === 3) { dmg *= 2; popup(r.px, r.py - 34, '💗 약점 적중!', '#f472b6', 30); }
      applyDamage(e, dmg);
      e.flash = 0.1;
      e.kv += isBoss ? 0.12 : e.elite ? 0.3 : 0.9;
      slashFlash(r.px, r.py, ang, hs.ry * 2.6, col);
      ichor(r.px, r.py, ang, e.cfg.move === 'fly' ? 10 : 16);
      game.shake = Math.max(game.shake, 7); hitStop(head ? 55 : 38);
      sfx.slice(p.combo, head);
      comboUp(pi);
      if (e.atk && !isBoss) { e.atk = null; e.atkCd = 1.0; addScore(pi, 150, hs.cx, hs.top - 30, '카운터!', '#fbbf24'); }
      if (e.cast && !isBoss) { e.cast = null; e.skillCd = 4; popup(hs.cx, hs.top - 10, '기술 저지!', '#a5f3fc', 24); }
      if (e.thr) { e.thr = null; e.throwCd = 1.8; addScore(pi, 150, hs.cx, hs.top - 30, '투척 저지!', '#fdba74'); }
      if (head && !isBoss) popup(r.px, r.py - 30, '크리티컬!', '#fb7185', 26);
      if (game.state === 'WARMUP') game.warmCuts++;
      if (e.hp <= 0) killMon(e, g, ang, r.px, r.py, pi);
      else if (opt.pop && !head) popup(r.px, r.py - 16, pick(['스릉!', '서걱!', '촤악!', '쾌검!']), col, 22);
    }
    if (dullHit && !hitAny && t - p.dullT > 650) {
      p.dullT = t; sfx.dull(); burst((x1 + x2) / 2, (y1 + y2) / 2, '#94a3b8', 10, 0.7);
      popup((x1 + x2) / 2, (y1 + y2) / 2 - 30, '⚡ 기력 부족! X-가드로 충전!', '#fde047', 26);
    }
    if (hitAny) {
      p.swipeT = 0.2; p.swipeKills++;
      if (p.swipeKills >= 3) {
        const b = p.swipeKills * 120; p.score += b;
        popup(halfCX(pi), H * 0.3, `⚡ ${p.swipeKills}연속 베기! +${b}`, '#fde047', 34);
        if (p.swipeKills === 3) slowmo(0.28);
      }
    }
  }
  function applyDamage(e, dmg) {
    if (e.cfg.move === 'boss') {
      if (e.binv > 0) return 0;
      e.hp -= dmg;
      const th2 = Math.floor(e.maxHp * 2 / 3), th3 = Math.floor(e.maxHp / 3);
      if (e.bp === 1 && e.hp <= th2) { e.hp = th2; enterPhase(e, 2); }
      else if (e.bp === 2 && e.hp <= th3) { e.hp = th3; enterPhase(e, 3); }
      return dmg;
    }
    e.hp -= dmg; return dmg;
  }
  function enterPhase(e, n) {
    e.bp = n; e.binv = 2.2; e.atk = null; e.cast = null; e.stun = 0; e.kv = 0;
    game.shake = 34; slowmo(0.7); sfx.roar(); game.impact = 0.12;
    game.ents = game.ents.filter((x) => x.kind !== 'proj');
    const g = geom(e);
    for (let i = 0; i < 4; i++) burst(g.x + rand(-1, 1) * g.Hpx * 0.4, g.y - g.Hpx * rand(0.4, 1), '#f9a8d4', 24, 1.6);
    banner(`PHASE ${n === 2 ? 'Ⅱ' : 'Ⅲ'}`, n === 2 ? '#f472b6' : '#f43f5e');
    popup(W * 0.5, H * 0.3, n === 2 ? '🌸 2페이즈: 꽃잎 폭풍 & 뿌리 촉수! 뿌리는 두 번 베어 끊어라' : '💗 3페이즈: 껍질이 굳었다! 가슴의 심장 옹이만 노려라', '#fbcfe8', 32);
    e.petalCd = 2.5; e.rootCd = 3.5;
    spawnMon('bat_blood', { counted: false }); spawnMon(n === 3 ? 'stairs_lurker' : 'bat_blood', { counted: false });
  }
  function comboUp(pi) {
    const p = P[pi];
    p.combo++; if (p.combo > p.maxCombo) p.maxCombo = p.combo;
    if (p.fever <= 0) {
      p.feverCharge++;
      if (p.feverCharge >= 14) {
        p.feverCharge = 0; p.fever = 8; p.energy = E_MAX; sfx.parry(true); game.shake = 16;
        popup(halfCX(pi), H * 0.26, `🔥 ${opt.coop ? PCOL[pi].name + ' ' : ''}쌍검 폭주! 2배 · 방패 관통 · 기력 무한!`, '#fde047', 34);
      }
    }
  }
  function addScore(pi, pts, x, y, word, col) {
    const p = P[pi], v = pts + Math.min(400, p.combo * 12);
    p.score += v;
    if (opt.pop) popup(x, y, `${word} +${v}`, col, 22);
  }
  function killMon(e, g, ang, px, py, pi = 0) {
    e.mode = 'dead';
    removeEnt(e);
    const p = P[pi];
    if (!e.warm) { if (e.counted) game.waveKills++; p.kills++; game.killsTotal++; }
    const big = !!(e.elite || e.cfg.move === 'boss');
    addScore(pi, e.cfg.score * (e.elite ? 6 : 1), px, py - 40, big ? '격파!!' : pick(['일도양단!', '베었다!', '참!']), big ? '#fde047' : '#f8fafc');
    const fr = e.art.frames[frameOf(e)];
    if (fr) {
      const geo = spriteRect(e, g, fr);
      const nx = -Math.sin(ang), ny = Math.cos(ang), pow = big ? 260 : 340;
      [-1, 1].forEach((side) => {
        game.halves.push({
          img: fr, rect: { x: geo.x - px, y: geo.y - py, w: geo.w, h: geo.h }, flip: geo.flip,
          x: px, y: py, vx: nx * side * pow * rand(0.7, 1.1) + Math.cos(ang) * 80, vy: ny * side * pow * 0.6 - rand(220, 360),
          rot: 0, vr: side * rand(2, 4.5), ang, side, life: big ? 1.6 : 1.1, max: big ? 1.6 : 1.1, ground: g.y + rand(-10, 30), bone: e.type === 'skeleton_model'
        });
      });
      if (game.halves.length > 24) game.halves.splice(0, game.halves.length - 24);
    }
    const bone = e.type === 'skeleton_model';
    if (bone) burst(px, py, '#efe7d2', 26, 1.2); else ichor(px, py, ang, big ? 60 : 34, true);
    if (e.cfg.move !== 'fly' && !bone) game.splats.push({ x: g.x, y: g.y, rx: g.Hpx * 0.3, ry: g.Hpx * 0.07, life: 5 });
    if (opt.goo && g.s > 0.55 && !bone) addGoo(px, py, g.s);
    game.shake = Math.max(game.shake, big ? 30 : 12); game.zoomPunch = big ? 0.06 : 0.025;
    hitStop(big ? 140 : 65); sfx.kill(big);
    // 인체 해골 모형: 한 번 다시 조립된다
    if (e.cfg.reassemble && !e.reassembled && !e.warm) {
      const snap = { anchorArr: e.anchorArr, d: e.d, slot: e.slot, counted: e.counted };
      if (e.counted) game.waveKills--;
      popup(g.x, g.y - g.Hpx * 0.6, '덜그럭… 다시 조립 중!', '#efe7d2', 24);
      game.timers.push({ t: 1.7, fn: () => {
        if (game.state !== 'FIGHT') { if (snap.counted) game.waveKills++; return; }
        const z = spawnMon('skeleton_model', { anchor: snap.anchorArr, slot: snap.slot, counted: snap.counted });
        if (z) { z.d = Math.max(z.dStop, snap.d + 0.3); z.reassembled = true; z.hp = 1; z.alpha = 1; z.stun = 0.4; const gg = geom(z); popup(gg.x, gg.y - gg.Hpx, '🦴 부활!', '#efe7d2', 26); sfx.clank(); }
      } });
    }
    if (big) {
      game.impact = 0.16; slowmo(0.9);
      if (e.elite) {
        popup(W * 0.5, H * 0.3, `★ ${e.elite.title} 격파! ★`, '#fde047', 44);
        game.elite = null;
        game.ents.filter((x) => x.kind === 'mon' && !x.ally).forEach((m, i) => setTimeout(() => { if (game.ents.includes(m)) { const gg = geom(m); killMon(m, gg, rand(0, 3), gg.x, gg.y - gg.Hpx * 0.5, pi); } }, 120 + i * 90));
        game.ents = game.ents.filter((x) => x.kind !== 'proj');
      }
      if (e.cfg.move === 'boss') {
        game.boss = null; popup(W * 0.5, H * 0.3, '🌸 타이탄 격파!! 헬기를 기다려라! 🌸', '#fde047', 44);
        game.ents = game.ents.filter((x) => x.kind !== 'root' && x.kind !== 'proj');
      }
    }
  }
  function rescue(s, auto) {
    removeEnt(s);
    const g = geom(s), pi = halfOf(g.x), p = P[pi];
    p.score += 800; p.rescued++; game.rescuedTotal++;
    if (!curSt().boss) game.timeLeft += 5;
    let healed = false;
    if (game.hp < game.maxHp && Math.random() < 0.35) { game.hp++; healed = true; }
    sfx.rescue(); burst(g.x, g.y - g.Hpx * 0.6, '#86efac', 26, 1.2); burst(g.x, g.y - g.Hpx * 0.6, '#ffffff', 14, 0.9);
    popup(auto ? W * 0.5 : g.x, auto ? H * 0.42 : g.y - g.Hpx * 0.9, `🙌 생존자 구출! +800${curSt().boss ? '' : ' · TIME +5'}${healed ? ' · 💖+1' : ''}`, '#86efac', 30);
  }
  function infect(s) {
    removeEnt(s);
    const z = spawnMon(s.type === 'survivor_f' ? 'student_f' : 'student_m', { counted: false, anchor: s.anchorArr, slot: s.slot });
    if (z) { z.d = s.d; z.alpha = 1; z.stun = 0.6; z.flip = s.flip; }
    const g = geom(s);
    sfx.groan(1.3); burst(g.x, g.y - g.Hpx * 0.6, '#84cc16', 20, 1);
    popup(g.x, g.y - g.Hpx, '😱 생존자가 감염됐다…', '#a3e635', 28);
  }
  function removeEnt(e) { const i = game.ents.indexOf(e); if (i >= 0) game.ents.splice(i, 1); }
  function hitStop(ms) { game.hitStop = Math.max(game.hitStop, ms / 1000); }
  function slowmo(s) { game.slowmo = Math.max(game.slowmo, s); }

  function triggerGimmick(e, pi) {
    removeEnt(e);
    const p = P[pi];
    if (e.type === 'gimmick_ext') {
      sfx.parry(false); sfx.boom(); game.shake = 18; game.freeze = 3.2; burst(e.x, e.y, '#7dd3fc', 40, 1.4);
      let n = 0;
      game.ents.filter((m) => m.kind === 'mon' && !m.ally).forEach((m) => {
        m.stun = 3.4; m.atk = null; m.cast = null; m.thr = null; if (m.elite || m.cfg.move === 'boss') return; m.shield = false;
        m.hp -= 2; if (m.hp <= 0 && n < 8) { const g = geom(m); killMon(m, g, 0.4, g.x, g.y - g.Hpx * 0.5, pi); n++; }
      });
      game.ents = game.ents.filter((x) => x.kind !== 'proj' && x.kind !== 'root');
      p.score += 600; popup(e.x, e.y - 30, `🧯 냉각 폭발! ${n}체 동결 격파 +600`, '#38bdf8', 32);
    } else if (e.type === 'gimmick_orb') {
      sfx.parry(true); p.score += 500;
      const targets = game.ents.filter((m) => m.kind === 'mon' && !m.ally).sort((a, b) => a.d - b.d).slice(0, 8);
      if (targets.length) game.orbs.push({ x: e.x, y: e.y, targets, i: 0, trail: [], pi });
      popup(e.x, e.y - 30, '⚡ 연쇄 번개! +500', '#22d3ee', 32);
    } else if (e.type === 'gimmick_med') {
      game.hp = Math.min(game.maxHp, game.hp + 1); sfx.fanfare(true); burst(e.x, e.y, '#f87171', 20, 1);
      p.energy = E_MAX;
      popup(e.x, e.y - 30, '💖 구급상자! 체력 +1 · 기력 완충', '#fda4af', 32);
    }
  }
  // 적 공격: melee · proj → 대상 플레이어 / wave · flash · gas → 전원
  function enemyStrike(src, kind, pi = 0) {
    if (kind === 'wave' || kind === 'flash' || kind === 'gas') { for (let i = 0; i < NP(); i++) strikePlayer(i, src, kind); return; }
    strikePlayer(opt.coop ? pi : 0, src, kind);
  }
  function strikePlayer(pi, src, kind) {
    const t = now(), p = P[pi];
    if (game.state === 'WARMUP') {
      if (kind === 'flash' || kind === 'gas') return;
      if (guarding(pi, t)) { game.warmParries++; parryFx(pi, src, (t - p.g.start) <= 400, kind); }
      else { sfx.hurt(); p.hurt = 0.6; popup(halfCX(pi), H * 0.5, '연습: 맞았어요! X-가드로 막아보세요', '#fb7185', 26); }
      return;
    }
    if (game.state !== 'FIGHT' && game.state !== 'MOVE') return;
    if (guarding(pi, t)) { parryFx(pi, src, (t - p.g.start) <= 400, kind); return; }
    if (kind === 'flash' || kind === 'gas') {
      p.blind = kind === 'gas' ? 1.8 : 1.5; p.blindCol = kind === 'gas' ? '#bef264' : '#fffdf0';
      if (kind === 'gas') sfx.hiss(); else sfx.shutter();
      popup(halfCX(pi), H * 0.42, kind === 'gas' ? '☣️ 독가스! (X-가드로 막을 수 있어요)' : '📸 눈부셔! (X-가드로 막을 수 있어요)', kind === 'gas' ? '#d9f99d' : '#fef9c3', 28);
      return;
    }
    if (src && src.kind === 'proj' && src.P.toxic) { p.blind = 1.0; p.blindCol = '#bef264'; if (opt.goo) addGoo(src.x, src.y, 1.2); }
    if (game.invuln > 0) return;
    game.hp--; game.invuln = 0.8; p.combo = 0; p.feverCharge = 0; if (game.stageStats) game.stageStats.hurt++;
    p.hurt = 1; game.shake = 26; sfx.hurt(); hitStop(90);
    if (kind === 'melee') game.scratches.push({ life: 0.7, ang: rand(-0.5, 0.5), x: halfCX(pi) + rand(-0.12, 0.12) * W });
    else if (kind === 'proj') game.scratches.push({ life: 0.7, crack: true, x: src?.x ?? W / 2, y: src?.y ?? H / 2 });
    popup(halfCX(pi), H * 0.5, kind === 'wave' ? '💥 충격파 피격!' : `💥 ${opt.coop ? PCOL[pi].name + ' ' : ''}피격!`, '#ef4444', 36);
    if (game.hp <= 0) finish(false);
  }
  function parryFx(pi, src, perfect, kind) {
    const p = P[pi], t = now();
    if (t - p.lastParry < 380) { sfx.block(); return; } // 꽃잎 같은 다단 공격은 한 번만 보상
    p.lastParry = t; p.parries++; sfx.parry(perfect);
    if (perfect) {
      game.parryFlash = 1; game.shake = 20; hitStop(70); slowmo(0.35);
      p.combo += 3; if (p.combo > p.maxCombo) p.maxCombo = p.combo; p.energy = E_MAX;
      p.score += 650; popup(halfCX(pi), H * 0.38, '⚡ 챙!! 퍼펙트 패링! 그로기 · 기력 완충 +650', '#fde047', 32);
      burst(halfCX(pi), H * 0.55, '#facc15', 30, 1.6);
      game.ents.forEach((m) => {
        if (m.kind !== 'mon' || m.ally) return;
        const boss = m.cfg.move === 'boss';
        if (boss && m.binv > 0) return;
        m.stun = boss ? 1.4 : 2.4; m.atk = null; m.cast = null; m.thr = null; m.kv += boss ? 0.2 : 1.1;
        if (m.shield) { m.shield = false; m.shieldRegen = m.elite ? 7 : 0; }
      });
      if (kind === 'proj' && src && src.kind === 'proj' && !src.P.petal) {
        const owner = game.ents.find((m) => m.id === src.src);
        if (owner) { src.reflect = owner.id; src.rpi = pi; src.t = 0; src.rx0 = src.x; src.ry0 = src.y; src.rs0 = src.r; game.ents.push(src); popup(src.x, src.y - 30, '반사!!', '#fde047', 32); }
      }
    } else {
      game.parryFlash = 0.5; game.shake = 9; p.score += 220; p.energy = Math.min(E_MAX, p.energy + 25);
      if (src && src.kind === 'mon') { src.thr = null; src.stun = src.cfg.move === 'boss' ? 0.6 : 1.3; src.kv += 0.6; if (src.shield && !src.elite) src.shield = false; }
      popup(halfCX(pi), H * 0.44, '🙅 X-가드 방어! +220', '#34d399', 28);
    }
  }

  // =========================================================================
  // 8. 이펙트
  // =========================================================================
  function burst(x, y, col, n, pow = 1) {
    for (let i = 0; i < n && game.parts.length < 340; i++) {
      const a = rand(0, TAU), sp = rand(80, 380) * pow;
      game.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, r: rand(2.5, 6) * pow, col, life: rand(0.3, 0.5), max: 0.5, g: 500 });
    }
  }
  const ICHOR = ['#9bd13a', '#6f9e25', '#c7f05a', '#5a2018', '#7a2a20'];
  function ichor(x, y, ang, n, big) {
    for (let i = 0; i < n && game.parts.length < 340; i++) {
      const a = big ? rand(0, TAU) : ang + (Math.random() < 0.5 ? 1.57 : -1.57) + rand(-0.7, 0.7);
      const sp = rand(120, big ? 620 : 420);
      game.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(40, 160), r: rand(3, big ? 11 : 8), col: ICHOR[i % 5 === 4 ? 3 + (i % 2) : i % 3], life: rand(0.5, 0.9), max: 0.9, g: 900, drop: true });
    }
  }
  function slashFlash(x, y, ang, len, col) { game.flashes.push({ x, y, ang, len: Math.max(120, len), col, life: 0.2, max: 0.2 }); }
  function addGoo(x, y, s) {
    if (game.goo.length > 5) game.goo.shift();
    const blobs = Array.from({ length: 7 + Math.floor(rand(0, 5)) }, () => ({ dx: rand(-1, 1) * 70 * s, dy: rand(-1, 1) * 50 * s, r: rand(14, 42) * s }));
    const drips = Array.from({ length: 3 + Math.floor(rand(0, 3)) }, () => ({ dx: rand(-60, 60) * s, len: 0, spd: rand(30, 80), w: rand(6, 12) * s }));
    game.goo.push({ x: clamp(x + rand(-80, 80), 60, W - 60), y: clamp(y + rand(-60, 60), 60, H - 60), blobs, drips, life: 2.6, max: 2.6, col: Math.random() < 0.8 ? '#8cc63a' : '#6b1f19' });
  }
  function popup(x, y, text, col = '#facc15', size = 26) {
    if (game.popups.length > 12) game.popups.shift();
    game.popups.push({ x: clamp(x, 160, W - 160), y: clamp(y, 90, H - 90), text, col, size: Math.round(size * clamp(H / 900, 0.7, 1.4)), tilt: rand(-0.08, 0.08), life: 0.95, max: 0.95 });
  }
  let bannerObj = null;
  function banner(text, col) { bannerObj = { text, col, life: 1.1, max: 1.1 }; }

  // =========================================================================
  // 9. 월드 업데이트
  // =========================================================================
  function frameOf(e) {
    const n = e.art?.frames?.length || 1; if (n === 1) return 0;
    const seq = [0, 1, 2, 1]; return seq[Math.floor((e.t * (e.atk ? 18 : 11)) % 4)] % n;
  }
  const attackersNow = () => game.ents.filter((e) => e.kind === 'mon' && e.atk).length;
  const maxAttackers = () => (game.state === 'WARMUP' ? 1 : (game.leg < 2 ? 2 : 3) + (opt.coop ? 1 : 0));
  const farF = (e) => 1 + 0.5 * Math.max(0, e.d - 1.5);

  // 날아오는 중인 투사체 + 던지려고 자세 잡는 좀비 수 (한꺼번에 너무 몰리지 않게)
  const incoming = () => game.ents.filter((x) => (x.kind === 'proj' && !x.reflect && !x.P.petal) || (x.kind === 'mon' && x.thr)).length;
  const maxIncoming = () => (game.state === 'WARMUP' ? 1 : (game.leg < 2 ? 2 : 3) + (opt.coop ? 2 : 0));
  function startThrow(e) {
    e.thr = { t: 0, dur: e.elite ? 0.5 : e.warm ? 0.9 : 0.62, pi: halfOf(geom(e).x) };
    sfx.warn();
    if (!game.throwHint && game.state !== 'WARMUP') {
      game.throwHint = true;
      popup(W * 0.5, H * 0.22, '⚽ 공·원반을 든 좀비는 던지거나 차요! 날아오면 X-가드!', '#fdba74', 28);
    }
  }
  function updateMon(e, dt) {
    const c = e.cfg, mv = c.move;
    e.t += dt;
    if (e.flash > 0) e.flash -= dt;
    if (e.binv > 0) e.binv -= dt;
    if (e.lunge > 0) e.lunge = Math.max(0, e.lunge - dt);
    if (e.kv) { e.d = Math.min(e.k * 0.95, e.d + e.kv * dt); e.kv *= Math.exp(-7 * dt); if (Math.abs(e.kv) < 0.01) e.kv = 0; }
    if (e.shieldRegen > 0) { e.shieldRegen -= dt; if (e.shieldRegen <= 0) { e.shield = true; e.shieldHits = 0; } }
    if (mv !== 'ghost' && e.alpha < 1) e.alpha = Math.min(1, e.alpha + dt * 2.4);
    if (e.stun > 0) { e.stun -= dt; e.phase += dt * 2; return; }
    if (mv === 'boss' && e.binv > 0) { e.lat = Math.sin(e.t * 30) * 0.01; return; }
    const spd = c.spd * stageSpeed() * (game.state === 'WARMUP' ? 0.7 : 1) * (e.elite ? 0.8 : 1) * (e.chase ? 1.5 : 1);

    // 생존자: 공포에 질려 화면 앞(플레이어 쪽)으로 도망
    if (mv === 'survivor') {
      e.phase += dt * 3.0 * Math.PI;
      e.d = Math.max(e.dStop, e.d - spd * farF(e) * dt * (0.6 + 0.6 * Math.abs(Math.sin(e.phase))));
      e.lat = Math.sin(e.t * 2.4) * 0.18;
      if (e.d <= e.dStop + 0.001) rescue(e, false);
      return;
    }
    if (e.chase) {
      const s = game.ents.find((x) => x.id === e.chase);
      if (!s) e.chase = null;
      else if (e.d - s.d < 0.1) { infect(s); e.chase = null; }
    }
    if (mv === 'fly') {
      e.lat = Math.sin(e.t * 1.6 + e.phase) * 0.55;
      if (!e.atk && e.d > e.dStop) e.d = Math.max(e.dStop, e.d - spd * 1.25 * farF(e) * dt);
    } else if (e.mode === 'fall') {
      e.vy += 7.5 * dt; e.air -= e.vy * dt;
      if (e.air <= 0) { e.air = 0; e.mode = 'go'; const g = geom(e); burst(g.x, g.y, '#cbd5e1', 14, 0.8); game.shake = Math.max(game.shake, 6); sfx.thud(); sfx.groan(1.1); }
      return;
    } else if (mv === 'ambush' && e.rise > 0) {
      e.rise = Math.max(0, e.rise - dt * 2.4); if (e.rise === 0) sfx.groan(1.25); return;
    } else if (mv === 'ghost') {
      const cyc = (e.t + e.phase) % 3.4;
      const a = cyc < 1.7 ? 1 : cyc < 2.1 ? 1 - (cyc - 1.7) / 0.4 : cyc < 3.0 ? 0 : (cyc - 3.0) / 0.4;
      if (e.alpha > 0.1 && a <= 0.1) e.slot = clamp(e.slot + pick([-0.45, 0.45]), -0.8, 0.8);
      e.alpha = e.atk ? 1 : a;
      if (e.d > e.dStop) e.d = Math.max(e.dStop, e.d - spd * farF(e) * dt * (a < 0.5 ? 1.6 : 0.8));
    } else if (mv === 'leap' && !e.leapt && e.d < 2.7 && e.d > e.dStop + 0.2) {
      if (e.mode !== 'leap') { e.mode = 'leap'; e.hold = 0.35; e.vy = 0; }
      if (e.hold > 0) { e.hold -= dt; if (e.hold <= 0) { e.vy = -3.4; sfx.groan(1.3); } return; }
      e.vy += 7 * dt; e.air -= e.vy * dt;
      if (e.vy > 0 && !e.spiked) { e.spiked = true; spawnProj('proj_volley', e); const g = geom(e); popup(g.x, g.y - g.Hpx * 1.6, '스파이크!', '#fde047', 26); }
      if (e.air <= 0 && e.vy > 0) { e.air = 0; e.leapt = true; e.mode = 'go'; sfx.thud(); }
      return;
    } else if (mv === 'charge') {
      if (e.mode === 'go' && e.d < 3.0 && e.d > e.dStop + 0.3) { e.mode = 'cwind'; e.hold = e.elite ? 0.9 : 0.75; sfx.warn(); const g = geom(e); popup(g.x, g.y - g.Hpx * 1.1, '돌진!', '#f87171', 28); }
      if (e.mode === 'cwind') { e.hold -= dt; e.lat = Math.sin(e.t * 40) * 0.01; if (e.hold <= 0) e.mode = 'rush'; return; }
      if (e.mode === 'rush') { e.d = Math.max(e.dStop, e.d - 3.2 * dt); if (e.d <= e.dStop) { e.mode = 'go2'; e.atkCd = 0; e.windup = 0.45; } return; }
    }
    // 걷기 (디뎠다 멈칫하는 서지 리듬)
    if (mv !== 'fly' && mv !== 'ghost' && !e.atk && !e.cast && !e.thr && e.hold <= 0) {
      const hz = mv === 'run' ? 2.7 : mv === 'brute' ? 0.95 : mv === 'boss' ? 0.7 : mv === 'ambush' ? 3.2 : 1.55;
      const prev = Math.sin(e.phase);
      e.phase += dt * hz * Math.PI * (game.tempo > 0 ? 1.4 : 1);
      const surge = 0.4 + 1.25 * Math.max(0, Math.sin(e.phase)) ** 2;
      if (e.d > e.dStop) e.d = Math.max(e.dStop, e.d - spd * surge * farF(e) * dt);
      if ((mv === 'brute' || mv === 'boss') && prev > 0 && Math.sin(e.phase) <= 0 && geom(e).s > 0.4) { sfx.thud(); game.shake = Math.max(game.shake, mv === 'boss' ? 9 : 4); }
      e.lat = mv === 'run' ? Math.sin(e.t * 3.1 + e.phase) * 0.22 : Math.sin(e.t * 0.9 + e.phase) * 0.05;
    } else if (e.hold > 0) e.hold -= dt;

    // 투척·킥: 예고 자세 → 발사. 멀리서도, 코앞에 붙어서도 던진다 (가드 유도)
    if (e.thr) {
      e.thr.t += dt;
      if (e.thr.t >= e.thr.dur) {
        const pi = e.thr.pi; e.thr = null; e.hold = 0.3; e.lunge = 0.2;
        spawnProj(c.proj, e, null, null, pi, e.d < 2.2 ? 0.6 : 1); sfx.whoosh(1.2);
      }
    } else if (c.proj && mv !== 'leap' && !e.atk && !e.cast && (mv === 'boss' || e.d < e.k * 0.85)) {
      e.throwCd -= dt;
      if (e.throwCd <= 0) {
        if (mv === 'boss') { e.throwCd = [3.2, 3.8, 2.6][e.bp - 1]; e.hold = 0.35; spawnProj(c.proj, e); }
        else if (incoming() >= maxIncoming()) e.throwCd = 0.5;
        else { e.throwCd = rand(1.7, 2.8) * (e.elite ? 0.7 : 1); startThrow(e); }
      }
    }
    // 스킬 (음파 · 드럼 · 플래시 · 독가스 · 템포 · 소환)
    const skills = e.elite ? e.elite.skills : (c.skill ? [c.skill] : []);
    if (skills.length && !e.atk && !e.thr && e.d < (e.elite ? 3.2 : 3.0)) {
      if (e.cast) {
        e.cast.t += dt;
        if (e.cast.t >= e.cast.dur) { fireSkill(e, e.cast.kind); e.cast = null; e.skillCd = e.elite ? rand(4, 6) : rand(6.5, 9); }
      } else {
        e.skillCd -= dt;
        if (e.skillCd <= 0) {
          const s = pick(skills);
          if (s.startsWith('summon')) { fireSkill(e, s); e.skillCd = rand(5, 7); }
          else if (s === 'throw' || s === 'charge') e.skillCd = 2;
          else if (s === 'tempo' && game.tempo > 0) e.skillCd = 2;
          else { e.cast = { kind: s, t: 0, dur: s === 'shout' || s === 'drum' ? 1.0 : 1.15 }; sfx.warn(); }
        }
      }
    }
    if (mv === 'boss') bossThink(e, dt);

    // 근접 공격: 예고(붉은 조준선) → 타격
    if (e.d <= e.dStop + 0.001 && !e.atk && !e.cast && !e.thr) {
      e.atkCd -= dt;
      if (e.atkCd <= 0 && c.proj && mv !== 'boss' && Math.random() < 0.5 && incoming() < maxIncoming()) {
        startThrow(e); e.atkCd = rand(1.5, 2.3); // 코앞에서 할퀴는 대신 공을 던지거나 찬다
      } else if (e.atkCd <= 0 && attackersNow() < maxAttackers()) {
        e.atk = { t: 0, dur: e.windup * (mv === 'fly' ? 0.9 : 1), pi: halfOf(geom(e).x) };
        if (mv === 'fly') sfx.screech(); else sfx.groan(mv === 'brute' || mv === 'boss' ? 0.75 : rand(0.9, 1.2));
      }
    }
    if (e.atk) {
      e.atk.t += dt;
      if (e.atk.t >= e.atk.dur) {
        const pi = e.atk.pi; e.atk = null; e.lunge = 0.32;
        enemyStrike(e, 'melee', pi);
        e.atkCd = rand(1.5, 2.3) * (e.elite ? 0.8 : 1);
        if (mv === 'charge') { e.windup = 1.0; e.mode = 'go'; e.kv += 1.2; }
        if (mv === 'fly') { e.kv += 2.5; e.atkCd = rand(2.0, 3.0); }
      }
    }
  }
  function fireSkill(e, kind) {
    const g = geom(e);
    if (kind === 'shout' || kind === 'drum') {
      const drum = kind === 'drum';
      game.rings.push({ x: g.x, y: g.y - g.Hpx * (drum ? 0.45 : 0.8), t: 0, dur: 0.75, col: drum ? '#fb923c' : '#fde047', label: drum ? '드럼' : '음파' });
      if (drum) sfx.drum(); else sfx.boom();
      popup(g.x, g.y - g.Hpx * 1.05, drum ? '둥! 둥! 드럼 충격파' : '삐이익!! 음파 공격', drum ? '#fdba74' : '#fde047', 26);
    } else if (kind === 'flash' || kind === 'gas') {
      if (kind === 'gas') { sfx.hiss(); burst(g.x, g.y - g.Hpx * 0.7, '#bef264', 26, 1.4); } else { sfx.shutter(); burst(g.x, g.y - g.Hpx * 0.7, '#fffbe6', 18, 1.2); }
      enemyStrike(e, kind);
    } else if (kind === 'tempo') {
      game.tempo = 4.5; sfx.warn();
      popup(W * 0.5, H * 0.26, '🎵 알레그로! 좀비들이 빨라진다! (지휘 중에 베면 끊겨요)', '#c4b5fd', 30);
    } else if (kind.startsWith('summon')) {
      kind.split(':')[1].split(',').forEach((t) => spawnMon(t, { counted: false }));
      popup(g.x, g.y - g.Hpx * 1.1, '부하 소환!', '#c4b5fd', 26);
    }
  }
  function bossThink(e, dt) {
    const ph = e.bp;
    e.slamCd = (e.slamCd ?? 7) - dt; e.batCd = (e.batCd ?? 5) - dt;
    if (e.batCd <= 0) {
      e.batCd = [7.5, 7, 5.5][ph - 1];
      spawnMon('bat_blood', { counted: false });
      if (ph >= 2) spawnMon('bat_blood', { counted: false });
      if (ph === 3) spawnMon('stairs_lurker', { counted: false });
    }
    if (e.slamCd <= 0 && !e.atk && !e.cast) {
      e.slamCd = [9, 10, 7][ph - 1]; e.cast = { kind: 'slam', t: 0, dur: 1.3 }; sfx.warn();
      popup(W * 0.5, H * 0.22, '⚠️ 뿌리 강타! X-가드 준비!', '#f87171', 34);
    }
    if (e.cast?.kind === 'slam') {
      e.cast.t += dt;
      if (e.cast.t >= e.cast.dur) {
        const g = geom(e);
        game.rings.push({ x: g.x, y: g.y, t: 0, dur: 0.6, col: '#f87171', label: '뿌리' });
        game.shake = 30; sfx.boom(); e.cast = null;
      }
    }
    if (ph >= 2) {
      e.petalCd -= dt; e.rootCd -= dt;
      if (e.petalCd <= 0 && !e.cast) {
        e.petalCd = ph === 2 ? 6 : 4.5;
        const n = ph === 2 ? 7 : 9;
        for (let i = 0; i < n; i++) {
          const tx = W * (0.1 + 0.8 * i / (n - 1)) + rand(-20, 20);
          spawnProj('proj_petal', e, tx, H * rand(0.38, 0.66), halfOf(tx));
        }
        popup(W * 0.5, H * 0.2, '🌸 꽃잎 폭풍! 베거나 가드!', '#f9a8d4', 30); sfx.hiss();
      }
      if (e.rootCd <= 0) {
        e.rootCd = ph === 2 ? 7 : 5.5;
        const n = ph === 2 ? 2 : 3;
        const xs = [];
        for (let i = 0; i < n; i++) {
          let x; let tries = 0;
          do { x = W * rand(0.12, 0.88); tries++; } while (xs.some((v) => Math.abs(v - x) < W * 0.18) && tries < 10);
          xs.push(x);
          game.ents.push({ id: uid++, kind: 'root', x, pi: halfOf(x), t: 0, grow: ph === 2 ? 1.7 : 1.4, k: 0, hp: 2, flash: 0, state: 'grow', hit: {}, d: 0.95 });
        }
        sfx.thud(); game.shake = Math.max(game.shake, 10);
        popup(W * 0.5, H * 0.66, '🌱 땅속에서 뿌리가 솟는다! 두 번 베어 끊어라!', '#d6b38a', 28);
      }
    }
  }
  function updateRoot(o, dt) {
    o.t += dt; if (o.flash > 0) o.flash -= dt;
    if (o.state === 'grow') {
      const p = clamp(o.t / o.grow, 0, 1);
      o.k = p < 0.75 ? p * 0.35 : 0.26 + (p - 0.75) / 0.25 * 0.74;
      if (o.t >= o.grow) { o.state = 'strike'; o.k = 1; o.t = 0; game.shake = Math.max(game.shake, 14); sfx.thud(); enemyStrike(o, 'melee', o.pi); }
    } else if (o.state === 'strike') {
      if (o.t > 0.35) { o.state = 'retract'; o.t = 0; }
    } else { o.k = Math.max(0, 1 - o.t / 0.5); if (o.k <= 0) removeEnt(o); }
  }

  function updateWorld(rdt) {
    if (game.hitStop > 0) { game.hitStop -= rdt; updateFx(rdt * 0.15); return; }
    let dt = rdt;
    if (game.slowmo > 0) { game.slowmo -= rdt; dt = rdt * 0.32; }
    if (game.freeze > 0) game.freeze -= rdt;
    if (game.tempo > 0) game.tempo -= dt;
    updateFx(rdt);
    updateCam(rdt);
    computeCam();
    if (game.invuln > 0) game.invuln -= rdt;
    const t = now();
    for (let i = 0; i < NP(); i++) {
      const p = P[i];
      if (p.fever > 0) { p.fever = Math.max(0, p.fever - rdt); p.energy = E_MAX; }
      if (p.blind > 0) p.blind -= rdt;
      if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - rdt * 2.2);
      if (p.swipeT > 0) { p.swipeT -= rdt; if (p.swipeT <= 0) p.swipeKills = 0; }
      // 기력: X-가드 중 빠르게 충전(재장전) / 쉬면 천천히 회복
      if (['FIGHT', 'WARMUP', 'MOVE', 'WAVECLEAR'].includes(game.state)) {
        const before = p.energy;
        if (guarding(i, t)) { p.energy = Math.min(E_MAX, p.energy + 85 * rdt); if (p.energy < E_MAX) sfx.reload(); }
        else if (t - p.lastHit > 600) p.energy = Math.min(E_MAX, p.energy + 11 * rdt);
        if (before < E_MAX && p.energy >= E_MAX && p.wasLow) { p.wasLow = false; sfx.full(); popup(halfCX(i), H * 0.72, '⚡ 기력 충전 완료!', '#fde047', 26); }
        if (p.energy < 25) p.wasLow = true;
      }
    }
    for (let i = game.timers.length - 1; i >= 0; i--) { const tm = game.timers[i]; tm.t -= dt; if (tm.t <= 0) { game.timers.splice(i, 1); tm.fn(); } }

    switch (game.state) {
      case 'BRIEF': game.stateT -= rdt; if (game.stateT <= 0) enterMove(); return;
      case 'MOVE': game.stateT -= rdt; if (game.stateT <= 0) enterFight(); break;
      case 'WAVECLEAR': game.stateT -= rdt; if (game.stateT <= 0) enterMove(); break;
      case 'STAGECLEAR': game.stateT -= rdt; if (game.stateT <= 0) afterStageClear(); return;
      case 'CHOICE': {
        const c = game.choice;
        if (c.picked < 0) { c.t -= rdt; if (c.t <= 0) pickChoice(Math.random() < 0.5 ? 0 : 1); }
        else { c.pickT -= rdt; if (c.pickT <= 0) enterBrief(c.opts[c.picked]); }
        return;
      }
      case 'VICTORY': game.stateT += rdt; game.heliY = Math.min(1, game.heliY + rdt * 0.5); return;
      case 'GAMEOVER': game.stateT += rdt; return;
      case 'WARMUP':
        game.warmT -= rdt;
        if (game.ents.filter((e) => e.kind === 'mon').length < 3) spawnMon(pick(['student_m', 'student_f', 'bat_scout', 'soccer_player']), { warm: true });
        if (game.warmT <= 0) { startCampaign(0); return; }
        break;
    }
    if (game.state === 'FIGHT') fightDirector(rdt);
    if (game.state !== 'FIGHT' && game.state !== 'WARMUP' && game.state !== 'MOVE' && game.state !== 'WAVECLEAR') return;

    let atkProg = 0;
    for (let i = game.ents.length - 1; i >= 0; i--) {
      const e = game.ents[i]; if (!e) continue;
      if (e.kind === 'mon') { updateMon(e, dt * (game.freeze > 0 ? 0.25 : 1)); if (e.atk) atkProg = Math.max(atkProg, e.atk.t / e.atk.dur); }
      else if (e.kind === 'proj') updateProj(e, dt * (game.freeze > 0 ? 0.3 : 1));
      else if (e.kind === 'root') { updateRoot(e, dt * (game.freeze > 0 ? 0.3 : 1)); if (e.state === 'grow') atkProg = Math.max(atkProg, e.t / e.grow); }
      else if (e.kind === 'gim') {
        e.x += e.vx * dt; e.y += e.vy * dt; e.vy += e.grav * dt; e.rot += e.vr * dt;
        if (e.y > H + 150 || e.x < -200 || e.x > W + 200) removeEnt(e);
      }
    }
    game.danger = atkProg;
    if (atkProg > 0.55) sfx.heart();
    if (game.hp <= 2 && game.state === 'FIGHT') sfx.heart();
    sfx.intensity = clamp(atkProg + (game.elite || game.boss ? 0.6 : 0) + game.ents.length * 0.04, 0, 1);

    for (let i = game.rings.length - 1; i >= 0; i--) {
      const r = game.rings[i]; r.t += dt;
      if (r.t >= r.dur) { game.rings.splice(i, 1); enemyStrike(null, 'wave'); }
    }
    for (let i = game.orbs.length - 1; i >= 0; i--) {
      const o = game.orbs[i], tg = o.targets[o.i];
      if (!tg || !game.ents.includes(tg)) { o.i++; if (o.i >= o.targets.length) game.orbs.splice(i, 1); continue; }
      const g = geom(tg), hs = monHitShape(tg, g), dx = hs.cx - o.x, dy = hs.cy - o.y, dist = Math.hypot(dx, dy);
      o.trail.push({ x: o.x, y: o.y }); if (o.trail.length > 10) o.trail.shift();
      if (dist < 40) {
        const boss = tg.cfg.move === 'boss';
        applyDamage(tg, boss ? (tg.bp === 3 ? 1 : 2) : 3); if (!boss) tg.shield = false; tg.flash = 0.12; burst(o.x, o.y, '#67e8f9', 14, 1); sfx.slice(6);
        if (tg.hp <= 0) killMon(tg, g, rand(0, 3), hs.cx, hs.cy, o.pi);
        o.i++; if (o.i >= o.targets.length) game.orbs.splice(i, 1);
      } else { o.x += dx / dist * 1900 * rdt; o.y += dy / dist * 1900 * rdt; }
    }
  }
  function updateProj(e, dt) {
    e.t += dt; e.rot += e.vr * dt;
    if (e.reflect) {
      const owner = game.ents.find((m) => m.id === e.reflect);
      if (!owner) { removeEnt(e); return; }
      const g = geom(owner), hs = monHitShape(owner, g);
      const k = Math.min(1, e.t / 0.45);
      e.x = lerp(e.rx0, hs.cx, k); e.y = lerp(e.ry0, hs.cy, k) - Math.sin(k * Math.PI) * H * 0.1; e.r = lerp(e.rs0, e.rs0 * 0.3, k);
      if (k >= 1) {
        removeEnt(e); applyDamage(owner, owner.cfg.move === 'boss' ? 4 : 3); owner.flash = 0.15; owner.stun = 1.5; burst(e.x, e.y, '#fde047', 20, 1.2); sfx.kill(false);
        popup(hs.cx, hs.top - 20, '되돌려줬다! +400', '#fde047', 28); P[e.rpi || 0].score += 400;
        if (owner.hp <= 0) killMon(owner, g, 0.3, hs.cx, hs.cy, e.rpi || 0);
      }
      return;
    }
    const Pj = e.P;
    e.d -= Pj.spd * (e.spdMul || 1) * dt;
    const s = 1 / Math.max(0.5, e.d), s0 = 1 / e.d0, s1 = 1 / 0.55;
    const k = clamp((s - s0) / (s1 - s0), 0, 1);
    e.x = lerp(e.x0, e.tx, k) + (Pj.curve ? Math.sin(k * Math.PI) * W * 0.12 * (e.tx > W / 2 ? -1 : 1) : 0);
    e.y = lerp(e.y0, e.ty, k) - Math.sin(k * Math.PI) * (Pj.arc || 0) * H * 3 + (Pj.bounce ? -Math.abs(Math.sin(k * Math.PI * 3)) * H * 0.06 : 0);
    e.r = Pj.r * H * s * 0.9;
    if (e.d <= 0.55) { removeEnt(e); burst(e.x, e.y, Pj.toxic ? '#bef264' : '#f8fafc', 10, 1); enemyStrike(e, 'proj', e.pi); }
  }
  function fightDirector(rdt) {
    const st = curSt(), wv = st.waves[game.wave];
    game.stateT += rdt;
    if (!st.boss) {
      game.timeLeft -= rdt;
      if (game.timeLeft < 10 && Math.floor(game.timeLeft) !== game.lastTimeTick) { game.lastTimeTick = Math.floor(game.timeLeft); sfx.tick(); }
      if (game.timeLeft <= 0) {
        game.timeLeft = 20; game.hp--; P.forEach((p) => { p.hurt = 1; }); game.shake = 20; sfx.hurt();
        popup(W * 0.5, H * 0.42, '⏱️ TIME OVER! 체력 -1 · TIME +20', '#ef4444', 38);
        if (game.hp <= 0) { finish(false); return; }
      }
    } else {
      game.heli = Math.max(0, game.heli - rdt);
      if (!game.bossSpawned && game.stateT > 3) {
        game.bossSpawned = true; game.boss = spawnMon('boss_titan', { counted: false });
        banner('BOSS', '#fb7185'); game.shake = 24; sfx.boom(); sfx.roar();
        popup(W * 0.5, H * 0.28, '🌸 벚꽃 고목 타이탄 강림!!', '#fb7185', 42);
      }
      if (game.heli <= 0 && game.bossSpawned && !game.boss) { stageCleared(); return; }
    }
    const last = !st.boss && game.wave === st.waves.length - 1;
    if (last && !game.eliteSpawned && game.stateT > 2.5) {
      game.eliteSpawned = true;
      const el = st.elite;
      game.elite = spawnMon(el.type, { elite: el, slot: 0, anchor: st.spawns[0] });
      banner('ELITE', '#f472b6'); sfx.boom(); game.shake = 16;
      popup(W * 0.5, H * 0.28, `★ 엘리트 등장: ${el.title} ★`, '#f472b6', 40);
    }
    const alive = game.ents.filter((e) => e.kind === 'mon' && e.counted).length;
    const hm = HORDE[opt.horde].mult * (opt.coop ? 1.3 : 1);
    const maxAlive = st.boss ? (opt.coop ? 5 : 3) + opt.horde : Math.round((3 + game.leg * 0.5) * Math.sqrt(hm));
    const need = st.boss ? game.heli > 0 || game.boss : game.waveKills + alive < game.waveQuota;
    if (need && alive < maxAlive) {
      game.spawnCd -= rdt;
      if (game.spawnCd <= 0) {
        game.spawnCd = Math.max(0.35, (1.25 - game.leg * 0.08) / Math.sqrt(hm)) * rand(0.7, 1.3);
        const n = Math.random() < 0.3 ? 2 : 1;
        for (let i = 0; i < n; i++) if (st.boss || game.waveKills + alive + i < game.waveQuota) spawnMon(pickPool(wv.pool));
      }
    }
    game.gimmickCd -= rdt;
    if (game.gimmickCd <= 0) { game.gimmickCd = rand(7, 11); spawnGimmick(); }
    game.survCd -= rdt;
    if (game.survCd <= 0) {
      game.survCd = rand(20, 30);
      if (!game.ents.some((e) => e.ally) && (!st.boss || game.heli > 10)) spawnSurvivor();
    }
    if (!st.boss && game.waveKills >= game.waveQuota && !(last && game.elite) && (!last || game.eliteSpawned)) {
      if (!game.ents.some((e) => e.kind === 'mon' && e.counted)) waveCleared();
    }
  }
  function updateFx(dt) {
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 60);
    if (game.zoomPunch > 0) game.zoomPunch = Math.max(0, game.zoomPunch - dt * 0.25);
    if (game.impact > 0) game.impact -= dt;
    if (game.parryFlash > 0) game.parryFlash = Math.max(0, game.parryFlash - dt * 2.8);
    if (bannerObj) { bannerObj.life -= dt; if (bannerObj.life <= 0) bannerObj = null; }
    for (const p of game.petals) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.x < -20) p.x = W + 20; if (p.y > H + 20) { p.y = -20; p.x = rand(0, W * 1.2); }
    }
    for (let i = game.parts.length - 1; i >= 0; i--) { const p = game.parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 0.99; p.life -= dt; if (p.life <= 0) game.parts.splice(i, 1); }
    for (let i = game.flashes.length - 1; i >= 0; i--) { game.flashes[i].life -= dt; if (game.flashes[i].life <= 0) game.flashes.splice(i, 1); }
    for (let i = game.halves.length - 1; i >= 0; i--) {
      const h = game.halves[i]; h.x += h.vx * dt; h.y += h.vy * dt; h.vy += 1300 * dt; h.rot += h.vr * dt; h.life -= dt;
      if (h.y > h.ground && h.vy > 0) { h.y = h.ground; h.vy *= -0.25; h.vx *= 0.6; h.vr *= 0.5; }
      if (h.life <= 0) game.halves.splice(i, 1);
    }
    for (let i = game.popups.length - 1; i >= 0; i--) { const p = game.popups[i]; p.y -= 46 * dt; p.life -= dt; if (p.life <= 0) game.popups.splice(i, 1); }
    for (let i = game.splats.length - 1; i >= 0; i--) { game.splats[i].life -= dt; if (game.splats[i].life <= 0) game.splats.splice(i, 1); }
    for (let i = game.goo.length - 1; i >= 0; i--) { const g = game.goo[i]; g.life -= dt; g.drips.forEach((d) => { d.len += d.spd * dt; }); if (g.life <= 0) game.goo.splice(i, 1); }
    for (let i = game.scratches.length - 1; i >= 0; i--) { game.scratches[i].life -= dt; if (game.scratches[i].life <= 0) game.scratches.splice(i, 1); }
  }

  // =========================================================================
  // 10. 렌더링
  // =========================================================================
  function spriteRect(e, g, fr) {
    const meta = e.art.meta;
    const h = g.Hpx, w = h * fr.width / fr.height;
    const ax = e.flip ? 1 - meta.ax : meta.ax;
    const yOff = (e.air + e.rise * 0.6) * h;
    return { x: g.x - w * ax, y: g.y - h - yOff, w, h, flip: e.flip };
  }
  function drawBg() {
    const img = curBg();
    if (!img) { ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, W, H); return; }
    ctx.drawImage(img, R.sx, R.sy, R.sw, R.sh, 0, cam.bob, W, H);
    if (cam.bob > 0) ctx.drawImage(img, R.sx, R.sy, R.sw, 2, 0, 0, W, cam.bob + 1);
  }
  function tag(txt, x, y, col, sz = 14) {
    ctx.save(); ctx.font = `900 ${sz}px 'Noto Sans KR', sans-serif`; ctx.textAlign = 'center';
    ctx.lineJoin = 'round'; ctx.lineWidth = sz > 22 ? 8 : 5; ctx.strokeStyle = '#05070c'; ctx.strokeText(txt, x, y); ctx.fillStyle = col; ctx.fillText(txt, x, y); ctx.restore();
  }
  function drawMon(e) {
    const fr = e.art?.frames?.[frameOf(e)]; if (!fr) return;
    const g = geom(e), r = spriteRect(e, g, fr), c = e.cfg, mv = c.move;
    if (mv !== 'fly') {
      ctx.globalAlpha = 0.38 * e.alpha * (1 - e.rise);
      ctx.fillStyle = '#05070c';
      const ss = 1 / (1 + e.air * 0.8);
      ctx.beginPath(); ctx.ellipse(g.x, g.y, g.Hpx * 0.22 * ss * (e.size > 1.2 ? 1.2 : 1), g.Hpx * 0.045 * ss, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    let rot = 0, sx = 1, sy = 1, bob = 0;
    const ph = e.phase;
    if (mv !== 'fly') {
      const amp = mv === 'brute' || mv === 'boss' ? 0.07 : mv === 'run' || mv === 'ambush' || mv === 'survivor' ? 0.06 : 0.045;
      rot = Math.sin(ph) * amp;
      bob = -Math.abs(Math.sin(ph)) * g.Hpx * (mv === 'run' || mv === 'survivor' ? 0.035 : 0.022);
      sy = 1 + Math.cos(ph * 2) * 0.018; sx = 1 - Math.cos(ph * 2) * 0.012;
      if (mv === 'run') rot += 0.06 * (e.flip ? -1 : 1);
      if (e.mode === 'cwind') rot = -0.08 + Math.sin(e.t * 50) * 0.02;
      if (e.mode === 'rush') { rot = 0.12; sx = 1.06; }
      if (e.mode === 'fall') rot = Math.sin(e.t * 10) * 0.2;
      if (mv === 'boss' && e.binv > 0) { sx *= 1.04 + Math.sin(e.t * 40) * 0.02; sy *= 1.04; }
    } else bob = Math.sin(e.t * 2.3 + e.phase) * g.Hpx * 0.12;
    let pulse = 0;
    if (e.atk) {
      const p = e.atk.t / e.atk.dur; pulse = p;
      rot -= 0.07 * p * (e.flip ? -1 : 1); sx *= 1 + 0.07 * p; sy *= 1 + 0.07 * p;
      if (p > 0.7) rot += Math.sin(e.t * 70) * 0.025;
    }
    if (e.thr) { const p = e.thr.t / e.thr.dur; rot += 0.13 * p * (e.flip ? -1 : 1) - (p > 0.85 ? 0.2 * (e.flip ? -1 : 1) : 0); sx *= 1 + 0.05 * p; sy *= 1 + 0.03 * p; }
    if (e.cast) { const p = e.cast.t / e.cast.dur; sx *= 1 + 0.05 * p; sy *= 1 + 0.05 * p; rot += Math.sin(e.t * 60) * 0.02 * p; }
    if (e.stun > 0) rot += Math.sin(e.t * 6) * 0.08;
    if (e.flash > 0) { sx *= 1.05; sy *= 0.95; }
    const pivX = g.x, baseY = g.y - (e.air + e.rise * 0.6) * g.Hpx, pivY = baseY + bob;
    ctx.save();
    ctx.globalAlpha = e.alpha * (mv === 'ghost' ? 0.88 : 1);
    ctx.translate(pivX, pivY); ctx.rotate(rot); ctx.scale(sx * (r.flip ? -1 : 1), sy);
    const ly = r.y - baseY;
    const drawX = r.flip ? -(r.x + r.w - pivX) : r.x - pivX;
    if (e.ally) { ctx.shadowColor = 'rgba(134,239,172,.95)'; ctx.shadowBlur = 22 + Math.sin(e.t * 6) * 8; }
    else if (e.thr) { ctx.shadowColor = `rgba(251,146,60,${0.5 + 0.5 * e.thr.t / e.thr.dur})`; ctx.shadowBlur = 16 + 26 * e.thr.t / e.thr.dur; }
    else if (e.atk && pulse > 0.15) { ctx.shadowColor = `rgba(255,30,30,${0.5 + 0.5 * pulse})`; ctx.shadowBlur = 18 + 30 * pulse; }
    else if (e.elite || mv === 'boss') { ctx.shadowColor = mv === 'boss' ? (e.bp === 3 ? 'rgba(244,63,94,.9)' : 'rgba(244,114,182,.8)') : 'rgba(250,204,21,.7)'; ctx.shadowBlur = 26 + Math.sin(e.t * 5) * 8; }
    if (e.rise > 0) { ctx.beginPath(); ctx.rect(-r.w, ly - r.h, r.w * 2, r.h * 2 - e.rise * 0.6 * g.Hpx + r.h * 0.02); ctx.clip(); }
    ctx.drawImage(fr, drawX, ly, r.w, r.h);
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    if (e.flash > 0) { ctx.globalAlpha = e.alpha * (mv === 'boss' || e.elite ? 0.45 : 0.85); ctx.drawImage(tinted(fr, e.ally ? '#fca5a5' : '#ffffff'), drawX, ly, r.w, r.h); }
    else if (e.stun > 0 && !e.ally) { ctx.globalAlpha = e.alpha * 0.32; ctx.drawImage(tinted(fr, '#67e8f9'), drawX, ly, r.w, r.h); }
    else if (e.atk && pulse > 0.5) { ctx.globalAlpha = e.alpha * (pulse - 0.5) * 0.7 * (0.6 + 0.4 * Math.sin(e.t * 40)); ctx.drawImage(tinted(fr, '#ff2222'), drawX, ly, r.w, r.h); }
    else if (mv === 'boss' && e.bp === 3) { ctx.globalAlpha = 0.22; ctx.drawImage(tinted(fr, '#57534e'), drawX, ly, r.w, r.h); }
    if (game.freeze > 0 && !e.flash && !e.ally) { ctx.globalAlpha = 0.3; ctx.drawImage(tinted(fr, '#bae6fd'), drawX, ly, r.w, r.h); }
    ctx.restore();

    const hs = monHitShape(e, g);
    if (e.ally) {
      tag('🙋 살려줘!', hs.cx, hs.top - 14 + Math.sin(e.t * 8) * 4, '#86efac', Math.round(clamp(g.Hpx * 0.07, 16, 34)));
      tag('베지 마세요', hs.cx, hs.top + 8, '#dcfce7', Math.round(clamp(g.Hpx * 0.04, 11, 18)));
      return;
    }
    if (mv === 'boss' && e.bp === 3) {
      const hp = heartOf(e, g), pul = 1 + Math.sin(e.t * 7) * 0.12;
      ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(hp.x, hp.y, hp.r * 1.9 * pul, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#fbcfe8'; ctx.strokeStyle = '#831843'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(hp.x, hp.y, hp.r * pul, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore(); tag('💗 약점', hp.x, hp.y - hp.r * 2.1, '#fbcfe8', Math.round(clamp(hp.r * 0.8, 14, 30)));
    }
    if (mv === 'boss' && e.binv > 0) tag('포효!!', hs.cx, hs.top + 20, '#fb7185', Math.round(H * 0.06));
    if (e.chase && game.ents.some((x) => x.id === e.chase)) tag('추격 중!', hs.cx, hs.top - 6, '#fca5a5', Math.round(clamp(g.Hpx * 0.045, 12, 20)));
    if (e.shield && e.alpha > 0.5) {
      ctx.save(); ctx.globalAlpha = 0.5 + Math.sin(e.t * 4) * 0.15;
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = Math.max(3, g.Hpx * 0.012); ctx.setLineDash([g.Hpx * 0.04, g.Hpx * 0.03]);
      ctx.beginPath(); ctx.ellipse(hs.cx, hs.cy + hs.ry * 0.15, hs.rx * 1.05, hs.ry * 0.62, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      if (g.s > 0.32) tag(`🛡 ${c.shield}`, hs.cx, hs.cy + hs.ry * 0.85, '#bfdbfe', Math.round(clamp(g.Hpx * 0.045, 12, 22)));
    }
    if (e.maxHp > 1 && !e.elite && mv !== 'boss' && e.alpha > 0.5 && (e.hp < e.maxHp || g.s > 0.35)) {
      const bw = clamp(g.Hpx * 0.32, 40, 160), by = hs.top - 14;
      ctx.fillStyle = '#05070c'; ctx.fillRect(hs.cx - bw / 2 - 2, by - 2, bw + 4, 10);
      ctx.fillStyle = '#84cc16'; ctx.fillRect(hs.cx - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 6);
    }
    if (e.atk) {
      const p = e.atk.t / e.atk.dur;
      const cx = hs.cx, cy = hs.cy - hs.ry * 0.2, R0 = Math.min(H * 0.22, Math.max(hs.rx, hs.ry * 0.6)) * (1.9 - p * 1.1);
      const pc = opt.coop ? PCOL[e.atk.pi].main : null;
      ctx.save(); ctx.translate(cx, cy);
      ctx.strokeStyle = p > 0.75 ? '#ff1f1f' : (pc || '#f87171'); ctx.lineWidth = 5 + p * 4; ctx.globalAlpha = 0.6 + p * 0.4;
      ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(R0 + 6, 0); ctx.lineTo(R0 + 26, 0); ctx.stroke(); }
      ctx.restore();
      if (p > 0.45) tag(opt.coop ? `! ${PCOL[e.atk.pi].name}` : '!', cx, hs.top - 22, '#ff3b3b', Math.round(clamp(g.Hpx * 0.12, 26, 70)));
    }
    if (e.thr) { // 던지기 예고: 주황 표적이 좁혀지고 "킥!/슛!" 표시
      const p = e.thr.t / e.thr.dur, cx = hs.cx + (e.flip ? -1 : 1) * hs.rx * 0.5, cy = hs.cy - hs.ry * 0.35;
      const R0 = Math.min(H * 0.12, hs.rx * 0.9) * (1.6 - p);
      ctx.save(); ctx.strokeStyle = p > 0.7 ? '#fb923c' : (opt.coop ? PCOL[e.thr.pi].main : '#fdba74'); ctx.lineWidth = 4 + p * 3; ctx.globalAlpha = 0.6 + p * 0.4;
      ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(cx, cy, R0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      tag(`${c.tl || '투척!'}${opt.coop ? ' → ' + PCOL[e.thr.pi].name : ''}`, hs.cx, hs.top - 24, '#fdba74', Math.round(clamp(g.Hpx * 0.07, 18, 38)));
    }
    if (e.cast) {
      const p = e.cast.t / e.cast.dur;
      const label = { shout: '📢 음파! 가드!', drum: '🥁 드럼! 가드!', flash: '📸 플래시! 가드!', gas: '☣️ 독가스! 가드!', tempo: '🎵 지휘 중! 베어서 끊어라!', slam: '⚠️ 강타! 가드!' }[e.cast.kind] || '⚠️';
      tag(label, hs.cx, hs.top - 30, p > 0.6 ? '#fde047' : '#fef9c3', Math.round(clamp(g.Hpx * 0.06, 18, 34)));
      ctx.save(); ctx.globalAlpha = 0.3 + p * 0.5; ctx.strokeStyle = e.cast.kind === 'tempo' ? '#c4b5fd' : '#fde047'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(hs.cx, hs.cy - hs.ry * 0.4, hs.rx * (0.6 + p), 0, TAU * p); ctx.stroke(); ctx.restore();
    }
    if (e.stun > 0 && e.alpha > 0.5) {
      for (let i = 0; i < 3; i++) { const a = e.t * 4 + (i * TAU) / 3; tag('★', hs.cx + Math.cos(a) * hs.rx * 0.6, hs.top + 6 + Math.sin(a) * 8, '#fde047', Math.round(clamp(g.Hpx * 0.05, 14, 30))); }
    }
    if (e.mode === 'cwind' || e.mode === 'rush') tag('돌진!!', hs.cx, hs.top - 24, '#f87171', Math.round(clamp(g.Hpx * 0.07, 18, 40)));
  }
  function drawRoot(o) {
    const fr = IMG.boss_root?.frames?.[0]; if (!fr) return;
    const s = rootShape(o);
    const baseX = o.x, baseY = H + 10;
    if (o.state === 'grow') { // 예고: 땅이 갈라지는 붉은 원
      const p = o.t / o.grow;
      ctx.save(); ctx.globalAlpha = 0.5 + p * 0.5; ctx.strokeStyle = p > 0.7 ? '#ff1f1f' : (opt.coop ? PCOL[o.pi].main : '#f87171'); ctx.lineWidth = 6 + p * 4;
      ctx.beginPath(); ctx.ellipse(baseX, H - 24, s.w * (0.9 - p * 0.35), 26, 0, 0, TAU); ctx.stroke(); ctx.restore();
      if (p > 0.5) tag(opt.coop ? `! ${PCOL[o.pi].name}` : '!', baseX, H - 70 - s.h * o.k, '#ff3b3b', 48);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(baseX - s.w, -10, s.w * 2, baseY + 10); ctx.clip();
    const sway = Math.sin(o.t * 9) * 0.04;
    ctx.translate(baseX, baseY); ctx.rotate(sway);
    ctx.drawImage(fr, -s.w / 2, -s.h * o.k, s.w, s.h);
    if (o.flash > 0) { ctx.globalAlpha = 0.8; ctx.drawImage(tinted(fr, '#ffffff'), -s.w / 2, -s.h * o.k, s.w, s.h); }
    ctx.restore();
  }
  function drawProj(e) {
    const fr = e.art?.frames?.[0];
    const s = e.r * 2;
    ctx.save(); ctx.translate(e.x, e.y);
    if (!e.reflect && e.d < 1.1) {
      const p = clamp((1.1 - e.d) / 0.55, 0, 1);
      ctx.strokeStyle = `rgba(255,40,40,${0.4 + p * 0.6})`; ctx.lineWidth = 4 + p * 3;
      ctx.beginPath(); ctx.arc(0, 0, e.r * (1.6 - p * 0.4), 0, TAU); ctx.stroke();
    }
    if (e.reflect) { ctx.shadowColor = '#fde047'; ctx.shadowBlur = 24; }
    ctx.rotate(e.type === 'proj_disc' || e.type === 'proj_tray' ? Math.sin(e.rot) * 0.25 : e.rot);
    if (fr) { const ar = fr.width / fr.height; ctx.drawImage(fr, -s * ar / 2, -s / 2, s * ar, s); }
    ctx.restore();
  }
  function drawGim(e) {
    const fr = e.art?.frames?.[0]; if (!fr) return;
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.globalAlpha = 0.35 + Math.sin(now() / 90) * 0.15; ctx.fillStyle = e.type === 'gimmick_med' ? '#fda4af' : e.type === 'gimmick_ext' ? '#7dd3fc' : '#67e8f9';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 1.35, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.rotate(e.rot * 0.3);
    const s = e.r * 2, ar = fr.width / fr.height; ctx.drawImage(fr, -s * ar / 2, -s / 2, s * ar, s);
    ctx.restore();
    tag(e.type === 'gimmick_med' ? '💖 구급상자 (회복·기력 완충)' : e.type === 'gimmick_ext' ? '🧯 소화기 (베면 광역 동결)' : '⚡ 홀로 코어 (베면 연쇄 번개)', e.x, e.y - e.r * 1.6, '#e0f2fe', 15);
  }
  function drawHalves() {
    for (const h of game.halves) {
      ctx.save();
      ctx.globalAlpha = clamp(h.life / h.max * 1.6, 0, 1);
      ctx.translate(h.x, h.y); ctx.rotate(h.rot);
      ctx.save(); ctx.rotate(h.ang); ctx.beginPath();
      const big = 4000; if (h.side < 0) ctx.rect(-big, -big, big * 2, big); else ctx.rect(-big, 0, big * 2, big);
      ctx.restore(); ctx.clip();
      if (h.flip) { ctx.scale(-1, 1); ctx.drawImage(h.img, -(h.rect.x + h.rect.w), h.rect.y, h.rect.w, h.rect.h); ctx.scale(-1, 1); }
      else ctx.drawImage(h.img, h.rect.x, h.rect.y, h.rect.w, h.rect.h);
      ctx.rotate(h.ang);
      ctx.strokeStyle = h.bone ? '#efe7d2' : '#b6f05a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-h.rect.w, 0); ctx.lineTo(h.rect.w, 0); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-h.rect.w, 0); ctx.lineTo(h.rect.w, 0); ctx.stroke();
      ctx.restore();
    }
  }
  function drawGoo() {
    for (const g of game.goo) {
      const a = clamp(g.life / g.max * 1.5, 0, 0.85);
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g.col;
      ctx.beginPath(); for (const b of g.blobs) { ctx.moveTo(g.x + b.dx + b.r, g.y + b.dy); ctx.arc(g.x + b.dx, g.y + b.dy, b.r, 0, TAU); } ctx.fill();
      for (const d of g.drips) { ctx.fillRect(g.x + d.dx - d.w / 2, g.y, d.w, d.len); ctx.beginPath(); ctx.arc(g.x + d.dx, g.y + d.len, d.w * 0.8, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#ffffff';
      for (const b of g.blobs.slice(0, 3)) { ctx.beginPath(); ctx.arc(g.x + b.dx - b.r * 0.35, g.y + b.dy - b.r * 0.35, b.r * 0.22, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }
  function fillHalf(pi, style) { // 플레이어별 화면 영역 (협동이면 절반)
    ctx.fillStyle = style;
    if (opt.coop) ctx.fillRect(pi ? W / 2 : 0, 0, W / 2, H); else ctx.fillRect(0, 0, W, H);
  }
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (game.state === 'LOADING') return;
    if (game.state === 'HOME' && !game.paused) { drawBladeTrails(); return; }
    const st = curSt();

    ctx.save();
    if (game.shake > 0.4) ctx.translate(rand(-1, 1) * game.shake, rand(-1, 1) * game.shake);
    if (game.zoomPunch > 0) { const z = 1 + game.zoomPunch; ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); }
    drawBg();
    if (opt.dim > 0) { ctx.fillStyle = `rgba(5,8,16,${opt.dim})`; ctx.fillRect(0, 0, W, H); }
    for (const s of game.splats) {
      ctx.save(); ctx.globalAlpha = clamp(s.life / 2, 0, 0.75); ctx.fillStyle = '#6e9b2a';
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4b1712'; ctx.beginPath(); ctx.ellipse(s.x + s.rx * 0.3, s.y, s.rx * 0.4, s.ry * 0.6, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    if (game.state === 'BRIEF') { drawBrief(st); ctx.restore(); drawBladeTrails(); return; }
    if (game.state === 'CHOICE') { ctx.restore(); drawChoice(); drawParticlesAndFlashes(); drawBladeTrails(); return; }

    const list = game.ents.filter((e) => e.kind === 'mon' || e.kind === 'proj').sort((a, b) => (b.d ?? 0) - (a.d ?? 0));
    for (const e of list) { if (e.kind === 'mon') drawMon(e); else drawProj(e); }
    for (const e of game.ents) if (e.kind === 'root') drawRoot(e);
    for (const r of game.rings) {
      const p = r.t / r.dur;
      ctx.save(); ctx.strokeStyle = r.col; ctx.globalAlpha = 0.85 - p * 0.3;
      for (let i = 0; i < 3; i++) { const rr = (p * 1.2 - i * 0.12) * Math.max(W, H); if (rr <= 0) continue; ctx.lineWidth = 14 - i * 4; ctx.beginPath(); ctx.ellipse(r.x, r.y, rr, rr * 0.55, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
      tag(`⚠️ ${r.label} 충격파! ${opt.coop ? '둘 다 ' : ''}X-가드!`, W / 2, H * 0.3, '#fde047', 34);
    }
    drawHalves();
    for (const e of game.ents) if (e.kind === 'gim') drawGim(e);
    drawParticlesAndFlashes();
    for (const o of game.orbs) {
      ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 6; ctx.beginPath();
      o.trail.forEach((p, i) => (i ? ctx.lineTo(p.x + rand(-6, 6), p.y + rand(-6, 6)) : ctx.moveTo(p.x, p.y))); ctx.stroke();
      ctx.fillStyle = '#ecfeff'; ctx.beginPath(); ctx.arc(o.x, o.y, 16, 0, TAU); ctx.fill();
    }
    if (opt.particles) {
      ctx.fillStyle = st.petals ? 'rgba(249,168,212,.9)' : 'rgba(253,230,138,.35)';
      for (const p of game.petals) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.beginPath(); ctx.ellipse(0, 0, p.sz * (st.petals ? 1.5 : 0.6), p.sz * (st.petals ? 0.7 : 0.6), 0, 0, TAU); ctx.fill(); ctx.restore(); }
    }
    if (game.state === 'VICTORY' || (st.boss && game.state === 'FIGHT' && game.heli < 12)) drawHeli();
    ctx.restore();

    drawGoo();
    if (vignette) { ctx.globalAlpha = 0.55 + (game.danger > 0.55 ? (Math.sin(now() / 70) * 0.5 + 0.5) * 0.2 : 0); ctx.drawImage(vignette, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (game.danger > 0.55) { ctx.fillStyle = `rgba(200,0,0,${(game.danger - 0.55) * 0.35 * (0.6 + 0.4 * Math.sin(now() / 60))})`; ctx.fillRect(0, 0, W, H); }
    if (game.tempo > 0) { ctx.save(); ctx.strokeStyle = `rgba(167,139,250,${0.5 + Math.sin(now() / 80) * 0.3})`; ctx.lineWidth = 16; ctx.strokeRect(8, 8, W - 16, H - 16); ctx.restore(); }
    for (const s of game.scratches) {
      const a = clamp(s.life / 0.7, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      if (s.crack) { ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3; for (let i = 0; i < 9; i++) { const ag = (i / 9) * TAU; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(ag) * 160, s.y + Math.sin(ag) * 160); ctx.stroke(); } }
      else {
        ctx.translate(s.x, H * 0.5); ctx.rotate(s.ang); const L = H * 0.3, grow = clamp((0.7 - s.life) / 0.08, 0, 1);
        for (let i = -1; i <= 1; i++) { const ox = i * H * 0.09; ctx.beginPath(); ctx.moveTo(ox - L * 0.35, -L); ctx.quadraticCurveTo(ox + L * 0.12 + H * 0.03, 0, ox + L * 0.35, L * (2 * grow - 1)); ctx.quadraticCurveTo(ox + L * 0.12 - H * 0.005, 0, ox - L * 0.35, -L); ctx.fillStyle = '#7f1d1d'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fca5a5'; ctx.stroke(); }
      }
      ctx.restore();
    }
    for (let i = 0; i < NP(); i++) drawGuardX(i);
    if (game.parryFlash > 0) { ctx.fillStyle = `rgba(250,204,21,${game.parryFlash * 0.3})`; ctx.fillRect(0, 0, W, H); }
    for (let i = 0; i < NP(); i++) {
      const p = P[i];
      if (p.hurt > 0) fillHalf(i, `rgba(220,38,38,${p.hurt * 0.45})`);
      if (p.blind > 0) { const a = clamp(p.blind / 1.4, 0, 1) * 0.92; fillHalf(i, p.blindCol === '#bef264' ? `rgba(163,230,53,${a * 0.85})` : `rgba(255,253,240,${a})`); }
    }
    if (game.freeze > 0) { ctx.fillStyle = `rgba(125,211,252,${Math.min(0.2, game.freeze * 0.08)})`; ctx.fillRect(0, 0, W, H); }
    if (game.impact > 0) { ctx.fillStyle = `rgba(255,255,255,${game.impact > 0.08 ? 0.9 : 0.4})`; ctx.fillRect(0, 0, W, H); }
    for (const p of game.popups) {
      ctx.save(); ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
      const sc = p.life > p.max - 0.08 ? 1.35 - (p.max - p.life) * 4 : 1;
      ctx.translate(p.x, p.y); ctx.rotate(p.tilt); ctx.scale(sc, sc);
      ctx.font = `900 ${p.size}px 'Black Han Sans', 'Noto Sans KR', sans-serif`; ctx.textAlign = 'center';
      ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#05070c'; ctx.strokeText(p.text, 0, 0); ctx.fillStyle = p.col; ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
    drawBladeTrails();
    drawHUD(st);
  }
  function drawParticlesAndFlashes() {
    for (const p of game.parts) {
      ctx.globalAlpha = clamp(p.life / p.max * 1.3, 0, 1); ctx.fillStyle = p.col;
      if (p.drop) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx)); ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.7, p.r * 0.8, 0, 0, TAU); ctx.fill(); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    for (const f of game.flashes) {
      const k = f.life / f.max;
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang); ctx.globalAlpha = k;
      ctx.strokeStyle = f.col; ctx.lineWidth = 22 * k; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-f.len * 0.55, 0); ctx.lineTo(f.len * 0.55, 0); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 7 * k; ctx.beginPath(); ctx.moveTo(-f.len * 0.62, 0); ctx.lineTo(f.len * 0.62, 0); ctx.stroke();
      ctx.restore();
    }
  }
  function drawGuardX(pi) {
    const p = P[pi];
    p.guardAnim = lerp(p.guardAnim, guarding(pi) ? 1 : 0, 0.35);
    if (p.guardAnim < 0.03) return;
    const cx = halfCX(pi), cy = H * (0.6 - p.guardAnim * 0.06), len = Math.min(opt.coop ? W / 2 : W, H) * 0.38 * p.guardAnim;
    const cols = opt.coop ? [PCOL[pi].main, PCOL[pi].main] : [opt.theme.l, opt.theme.r];
    [[-0.72, cols[0]], [0.72, cols[1]]].forEach(([a, col]) => {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.lineCap = 'round';
      ctx.strokeStyle = col; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.stroke(); ctx.restore();
    });
    tag(p.energy < E_MAX ? `🙅 X-GUARD · ⚡충전 ${Math.floor(p.energy)}%` : '🙅 X-GUARD', cx, cy + len * 0.9, '#fde047', 24);
  }
  function drawHeli() {
    const fr = IMG.heli?.frames?.[0]; if (!fr) return;
    const p = projP(0.5, 0.7);
    const k = game.state === 'VICTORY' ? game.heliY : clamp((12 - game.heli) / 12, 0, 1) * 0.55;
    const w = W * 0.34, h = w * fr.height / fr.width;
    const x = p.x - w / 2, y = lerp(-h * 1.2, p.y - h * 1.1, k) + Math.sin(now() / 200) * 6;
    ctx.drawImage(fr, x, y, w, h);
    const span = w * 0.55 * Math.abs(Math.cos(now() / 25)) + w * 0.1;
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x + w * 0.42 - span, y + h * 0.1); ctx.lineTo(x + w * 0.42 + span, y + h * 0.1); ctx.stroke();
    if (game.state === 'VICTORY') tag('🚁 탈출 성공!!', W / 2, H * 0.24, '#86efac', Math.round(H * 0.07));
  }
  function drawBladeTrails() {
    for (const b of Object.values(motion.blades)) {
      if (b.trail.length < 2 || guarding(b.pi)) continue;
      const p = P[b.pi], fever = p.fever > 0, fs = fever ? 1.7 : 1, dull = !fever && p.energy < E_PROJ && ['FIGHT', 'WARMUP'].includes(game.state);
      const glow = dull ? '#64748b' : bladeCol(b), core = fever ? '#fffbeb' : dull ? '#94a3b8' : '#ffffff';
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 1; i < b.trail.length; i++) {
        const p0 = b.trail[i - 1], p1 = b.trail[i], f = i / b.trail.length;
        ctx.strokeStyle = glow; ctx.globalAlpha = f * (dull ? 0.4 : 0.75); ctx.lineWidth = Math.max(2, f * (dull ? 12 : 26) * fs);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.strokeStyle = core; ctx.globalAlpha = f * (dull ? 0.5 : 1); ctx.lineWidth = Math.max(1, f * 9 * fs); ctx.stroke();
      }
      ctx.restore();
    }
  }
  function routeLabel(l) {
    const opts = ROUTE[l];
    if (opts.length === 1) return STAGES[opts[0]].short;
    if (game.route[l] != null) return STAGES[game.route[l]].short;
    return opts.map((i) => STAGES[i].short).join('/');
  }
  function drawRouteBar(y, sz) {
    const rx = W * 0.14, rw = W * 0.72;
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(rx, y); ctx.lineTo(rx + rw, y); ctx.stroke();
    ctx.strokeStyle = '#a3e635'; ctx.beginPath(); ctx.moveTo(rx, y); ctx.lineTo(rx + rw * game.leg / 6, y); ctx.stroke();
    ROUTE.forEach((opts, i) => {
      const nx = rx + rw * i / 6, cur = i === game.leg && game.state !== 'CHOICE', br = opts.length > 1;
      ctx.fillStyle = cur ? '#f43f5e' : i <= game.leg ? '#84cc16' : br ? '#7c3aed' : '#1e293b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); if (br && !cur) { ctx.moveTo(nx, y - 12); ctx.lineTo(nx + 12, y); ctx.lineTo(nx, y + 12); ctx.lineTo(nx - 12, y); ctx.closePath(); } else ctx.arc(nx, y, cur ? 16 + Math.sin(now() / 100) * 3 : 10, 0, TAU);
      ctx.fill(); ctx.stroke();
      tag(routeLabel(i), nx, y + 34, cur ? '#fde047' : br && game.route[i] == null ? '#c4b5fd' : '#cbd5e1', Math.round(14 * sz));
    });
  }
  function drawBrief(st) {
    ctx.fillStyle = 'rgba(5,7,14,.72)'; ctx.fillRect(0, 0, W, H);
    const k = clamp((3.4 - game.stateT) / 0.35, 0, 1);
    const sz = clamp(H / 900, 0.6, 1.4);
    ctx.save(); ctx.globalAlpha = k;
    tag(`STAGE ${game.leg + 1} / 7  ·  ${st.site}${opt.coop ? '  ·  👥 2인 협동' : ''}`, W / 2, H * 0.17, '#fde047', Math.round(34 * sz));
    tag(st.name, W / 2, H * 0.17 + 78 * sz, '#f8fafc', Math.round(64 * sz));
    tag(st.sub || st.tip, W / 2, H * 0.17 + 122 * sz, '#bae6fd', Math.round(20 * sz));
    const types = [...new Set(st.waves.flatMap((w) => w.pool.map((p) => p[0])).concat(st.elite ? [st.elite.type] : []).concat(st.boss ? ['boss_titan'] : []))].filter((t) => IMG[t]);
    const rowH = H * 0.26, y0 = H * 0.46 + rowH;
    const n = types.length, slotW = Math.min(W * 0.9 / n, rowH * 0.8);
    types.forEach((t, i) => {
      const fr = IMG[t].frames[0]; const isFly = M[t].move === 'fly';
      const h = isFly ? rowH * 0.42 : rowH * Math.min(1, M[t].size) * (t === 'boss_titan' ? 1.05 : 1);
      const w = h * fr.width / fr.height;
      const cx = W / 2 + (i - (n - 1) / 2) * slotW;
      const bob = Math.sin(now() / 300 + i) * 4;
      const dw = Math.min(w, slotW * 1.1), dh = h * Math.min(1, slotW * 1.1 / w);
      ctx.drawImage(fr, cx - dw / 2, y0 - dh * (isFly ? 1.6 : 1) + bob, dw, dh);
      tag(M[t].name, cx, y0 + 26 * sz, st.elite && t === st.elite.type ? '#f9a8d4' : '#e2e8f0', Math.round(clamp(slotW * 0.1, 11, 17)));
    });
    drawRouteBar(H * 0.88, sz);
    tag('화면을 터치하면 바로 시작!', W / 2, H * 0.97, '#67e8f9', Math.round(15 * sz));
    ctx.restore();
  }
  function drawChoice() {
    const c = game.choice; if (!c) return;
    ctx.fillStyle = 'rgba(5,7,14,.78)'; ctx.fillRect(0, 0, W, H);
    const sz = clamp(H / 900, 0.6, 1.4);
    tag('🔀 갈림길! 어느 구역으로 갈까?', W / 2, H * 0.09, '#fde047', Math.round(44 * sz));
    tag(c.picked < 0 ? `카드를 베거나 터치하세요 (1 · 2 / ← · →)  ·  ${Math.ceil(c.t)}초 후 자동 선택` : '출발!', W / 2, H * 0.09 + 40 * sz, '#bae6fd', Math.round(18 * sz));
    c.opts.forEach((idx, k) => {
      const st = STAGES[idx], r = cardRect(k), picked = c.picked === k, dim = c.picked >= 0 && !picked;
      ctx.save();
      const s = picked ? 1 + (1 - c.pickT) * 0.04 : 1 + Math.sin(now() / 400 + k) * 0.008;
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(s, s); ctx.translate(-r.w / 2, -r.h / 2);
      ctx.globalAlpha = dim ? 0.35 : 1;
      ctx.fillStyle = '#0f172a'; ctx.strokeStyle = picked ? '#fde047' : k ? '#f472b6' : '#22d3ee'; ctx.lineWidth = picked ? 8 : 5;
      ctx.beginPath(); ctx.roundRect(0, 0, r.w, r.h, 22); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.roundRect(0, 0, r.w, r.h, 22); ctx.clip();
      const img = BG[st.bg];
      if (img) {
        const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, ph = r.h * 0.56;
        const sc = Math.max(r.w / iw, ph / ih), sw = r.w / sc, shh = ph / sc;
        ctx.drawImage(img, (iw - sw) / 2, (ih - shh) * 0.6, sw, shh, 0, 0, r.w, ph);
      }
      ctx.restore();
      ctx.beginPath(); ctx.roundRect(0, 0, r.w, r.h, 22); ctx.stroke();
      const ty = r.h * 0.56;
      tag(`${st.short}  ·  ${st.site}`, r.w / 2, ty + 46 * sz, k ? '#f9a8d4' : '#67e8f9', Math.round(34 * sz));
      tag(st.name, r.w / 2, ty + 78 * sz, '#f8fafc', Math.round(18 * sz));
      tag(`특징: ${st.tip}`, r.w / 2, ty + 106 * sz, '#fde68a', Math.round(15 * sz));
      const types = [...new Set(st.waves.flatMap((w) => w.pool.map((p) => p[0])))].filter((t) => IMG[t]).slice(0, 6);
      const ih2 = r.h * 0.17, gap = r.w / (types.length + 1);
      types.forEach((t, i) => {
        const fr = IMG[t].frames[0], fly = M[t].move === 'fly', h = fly ? ih2 * 0.5 : ih2, w = h * fr.width / fr.height;
        ctx.drawImage(fr, gap * (i + 1) - w / 2, r.h - 14 - h - (fly ? ih2 * 0.3 : 0), w, h);
      });
      tag(k ? '2' : '1', 30, 44, '#fde047', 34);
      ctx.restore();
      if (picked && c.cut) {
        ctx.save(); ctx.globalAlpha = clamp(c.pickT, 0, 1); ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.lineCap = 'round';
        const [x1, y1, x2, y2] = c.cut, a = Math.atan2(y2 - y1, x2 - x1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        ctx.beginPath(); ctx.moveTo(mx - Math.cos(a) * r.w, my - Math.sin(a) * r.w); ctx.lineTo(mx + Math.cos(a) * r.w, my + Math.sin(a) * r.w); ctx.stroke(); ctx.restore();
      }
    });
    drawRouteBar(H * 0.93, sz);
  }
  function drawEnergy(pi, x, y, w, sz) {
    const p = P[pi], e = p.energy / E_MAX, low = e < 0.25 && p.fever <= 0;
    const h = 14 * sz;
    ctx.save();
    ctx.fillStyle = '#05070c'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(x, y, w, h);
    const blink = low && Math.sin(now() / 90) > 0;
    ctx.fillStyle = p.fever > 0 ? '#fde047' : low ? (blink ? '#ef4444' : '#7f1d1d') : e < 0.5 ? '#f59e0b' : '#facc15';
    ctx.fillRect(x, y, w * e, h);
    for (let i = 1; i < 10; i++) { ctx.fillStyle = 'rgba(5,7,12,.6)'; ctx.fillRect(x + w * i / 10 - 1, y, 2, h); }
    ctx.font = `900 ${Math.round(13 * sz)}px 'Noto Sans KR', sans-serif`; ctx.textAlign = 'left'; ctx.fillStyle = '#fef9c3';
    ctx.lineWidth = 4; ctx.strokeStyle = '#05070c';
    const label = `⚡ ${opt.coop ? PCOL[pi].name + ' ' : ''}기력${p.fever > 0 ? ' ∞' : ''}`;
    ctx.strokeText(label, x, y - 5 * sz); ctx.fillText(label, x, y - 5 * sz);
    ctx.restore();
    if (low && ['FIGHT', 'WARMUP'].includes(game.state)) {
      ctx.save(); ctx.globalAlpha = 0.6 + Math.sin(now() / 120) * 0.4; tag('RELOAD!  X-가드로 기력 충전', halfCX(pi), H * 0.78, '#fde047', Math.round(26 * sz)); ctx.restore();
    }
  }
  function drawPanel(pi, x, y, sz, align) {
    const p = P[pi], st = curSt();
    ctx.save(); ctx.translate(x, y); ctx.scale(sz, sz);
    const w = 360, hh = 92, ox = align === 'right' ? -w : 0;
    ctx.fillStyle = 'rgba(5,8,16,.86)'; ctx.strokeStyle = p.fever > 0 ? '#fde047' : opt.coop ? PCOL[pi].main : '#a3e635'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(ox, 0, w, hh, 16); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = `900 16px 'Noto Sans KR', sans-serif`; ctx.fillStyle = opt.coop ? PCOL[pi].main : '#a3e635';
    ctx.fillText(opt.coop ? `${PCOL[pi].name}  ·  STAGE ${game.leg + 1} ${st.short}` : `STAGE ${game.leg + 1} · ${st.short}${st.boss ? '' : `  ·  WAVE ${game.wave + 1}/${st.waves.length}`}`, ox + 16, 26);
    ctx.font = `900 30px 'Black Han Sans', sans-serif`; ctx.fillStyle = '#facc15'; ctx.fillText(p.score.toLocaleString(), ox + 16, 64);
    ctx.font = `700 13px 'Noto Sans KR', sans-serif`; ctx.fillStyle = '#cbd5e1'; ctx.fillText(`격파 ${p.kills} · 패링 ${p.parries} · 구출 ${p.rescued}`, ox + 16, 84);
    const fx = ox + 206, fw = 138;
    ctx.fillStyle = '#1e293b'; ctx.fillRect(fx, 50, fw, 12);
    ctx.fillStyle = p.fever > 0 ? '#fde047' : '#f97316'; ctx.fillRect(fx, 50, fw * (p.fever > 0 ? p.fever / 8 : p.feverCharge / 14), 12);
    ctx.font = `900 12px 'Noto Sans KR', sans-serif`; ctx.fillStyle = '#fff'; ctx.fillText(p.fever > 0 ? '🔥 쌍검 폭주!' : '폭주 게이지', fx, 44);
    ctx.restore();
    if (p.combo >= 2) tag(`${p.combo} 연참!`, x + (align === 'right' ? -90 : 90) * sz, y + 130 * sz, p.fever > 0 ? '#fde047' : opt.coop ? PCOL[pi].main : '#fb7185', Math.round(clamp(26 + p.combo * 0.5, 26, 48) * sz));
  }
  function drawHUD(st) {
    const sz = clamp(Math.min(W / 1400, H / 850), 0.62, 1.3);
    if (opt.coop && ['FIGHT', 'MOVE', 'WAVECLEAR', 'WARMUP'].includes(game.state)) {
      ctx.save(); ctx.setLineDash([14, 12]); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2, H * 0.14); ctx.lineTo(W / 2, H * 0.86); ctx.stroke(); ctx.restore();
    }
    if (game.state === 'WARMUP') {
      tag(`🥋 연습 ${Math.ceil(game.warmT)}초  ·  베기 ${game.warmCuts}  ·  가드 ${game.warmParries}`, W / 2, 70 * sz, '#86efac', Math.round(28 * sz));
      drawHearts(sz); drawEnergies(sz); return;
    }
    drawPanel(0, 16, 14, sz, 'left');
    if (opt.coop) drawPanel(1, W - 16, 70 * sz + 10, sz, 'right');
    if (!st.boss) {
      const tl = Math.max(0, game.timeLeft), low = tl < 10;
      const pulse = low ? 1 + Math.sin(now() / 80) * 0.06 : 1;
      ctx.save(); ctx.translate(W / 2, 54 * sz); ctx.scale(pulse * sz, pulse * sz);
      tag('TIME', 0, -14, '#e2e8f0', 16);
      ctx.font = `900 52px 'Black Han Sans', sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 9; ctx.strokeStyle = '#05070c';
      const txt = tl.toFixed(1); ctx.strokeText(txt, 0, 34); ctx.fillStyle = low ? '#ef4444' : '#fde047'; ctx.fillText(txt, 0, 34);
      ctx.restore();
      if (game.state === 'FIGHT') {
        const bw = 300 * sz, by = 104 * sz;
        if (game.elite) {
          const e = game.elite;
          ctx.fillStyle = '#05070c'; ctx.fillRect(W / 2 - bw / 2 - 3, by - 3, bw + 6, 18);
          ctx.fillStyle = '#ec4899'; ctx.fillRect(W / 2 - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 12);
          tag(`★ ${e.elite.title}${e.shield ? ' (방패)' : ''}`, W / 2, by + 34 * sz, '#f9a8d4', Math.round(16 * sz));
        } else {
          const r = Math.min(1, game.waveKills / Math.max(1, game.waveQuota));
          ctx.fillStyle = '#05070c'; ctx.fillRect(W / 2 - bw / 2 - 3, by - 3, bw + 6, 14);
          ctx.fillStyle = '#84cc16'; ctx.fillRect(W / 2 - bw / 2, by, bw * r, 8);
          tag(`${game.waveKills} / ${game.waveQuota}`, W / 2, by + 28 * sz, '#d9f99d', Math.round(14 * sz));
        }
      }
    } else {
      const bw = 380 * sz, by = 34 * sz;
      tag(`🚁 구조 헬기 도착까지 ${game.heli.toFixed(1)}초`, W / 2, by, game.heli < 10 ? '#86efac' : '#e2e8f0', Math.round(24 * sz));
      if (game.boss) {
        const b = game.boss;
        ctx.fillStyle = '#05070c'; ctx.fillRect(W / 2 - bw / 2 - 3, by + 18 * sz, bw + 6, 22 * sz);
        ctx.fillStyle = b.bp === 3 ? '#f43f5e' : b.bp === 2 ? '#f472b6' : '#ec4899'; ctx.fillRect(W / 2 - bw / 2, by + 21 * sz, bw * Math.max(0, b.hp / b.maxHp), 16 * sz);
        ctx.fillStyle = '#05070c'; [1 / 3, 2 / 3].forEach((f) => ctx.fillRect(W / 2 - bw / 2 + bw * f - 2, by + 18 * sz, 4, 22 * sz));
        tag(`🌸 ${M.boss_titan.name}  ·  PHASE ${['Ⅰ', 'Ⅱ', 'Ⅲ'][b.bp - 1]}`, W / 2, by + 66 * sz, '#f9a8d4', Math.round(18 * sz));
      } else if (game.bossSpawned) tag(game.heli > 0 ? '보스 격파! 헬기가 올 때까지 버텨라!' : '착륙!', W / 2, by + 40 * sz, '#86efac', Math.round(18 * sz));
      else tag('무언가 거대한 것이 다가온다…', W / 2, by + 40 * sz, '#fda4af', Math.round(18 * sz));
      if (game.heli <= 0 && game.boss) tag('헬기 대기 중! 타이탄을 쓰러뜨려야 탈출할 수 있다!', W / 2, by + 96 * sz, '#fde047', Math.round(20 * sz));
    }
    if (game.tempo > 0) tag(`🎵 알레그로! 좀비 가속 ${game.tempo.toFixed(1)}초`, W / 2, 150 * sz, '#c4b5fd', Math.round(20 * sz));
    drawHearts(sz); drawEnergies(sz);
    if (game.state === 'MOVE' && game.wave > 0) tag('▶▶ MOVE!', W / 2, H * 0.45, '#e2e8f0', Math.round(H * 0.08));
    if (game.state === 'WAVECLEAR') tag('CLEAR!', W / 2, H * 0.45, '#86efac', Math.round(H * 0.09));
    if (bannerObj) {
      const k = bannerObj.life / bannerObj.max, s = k > 0.85 ? 1 + (k - 0.85) * 4 : 1;
      ctx.save(); ctx.translate(W / 2, H * 0.45); ctx.scale(s, s); ctx.globalAlpha = Math.min(1, k * 3);
      ctx.fillStyle = 'rgba(5,7,12,.6)'; ctx.fillRect(-W, -H * 0.07, W * 2, H * 0.11);
      tag(bannerObj.text, 0, H * 0.02, bannerObj.col, Math.round(H * 0.1)); ctx.restore();
    }
    if (game.state === 'STAGECLEAR') {
      ctx.fillStyle = 'rgba(5,7,12,.72)'; ctx.fillRect(0, H * 0.3, W, H * 0.36);
      tag(`STAGE ${game.leg + 1} 돌파!`, W / 2, H * 0.42, '#86efac', Math.round(H * 0.075));
      const ss = game.stageStats;
      tag(`남은 시간 보너스 +${ss.timeBonus.toLocaleString()}   ${ss.noDmg ? '·  무피격 보너스 +1,500' : ''}`, W / 2, H * 0.5, '#fde047', Math.round(H * 0.032));
      const nx = game.leg + 1;
      tag(nx < ROUTE.length ? (ROUTE[nx].length > 1 ? `다음: 🔀 갈림길 (${ROUTE[nx].map((i) => STAGES[i].short).join(' / ')})` : `다음 구역: ${STAGES[ROUTE[nx][0]].name}`) : '헬기 탑승!', W / 2, H * 0.57, '#bae6fd', Math.round(H * 0.028));
    }
    if (game.state === 'GAMEOVER') {
      ctx.fillStyle = `rgba(60,0,0,${Math.min(0.6, game.stateT)})`; ctx.fillRect(0, 0, W, H);
      tag('감염되었다…', W / 2, H * 0.45, '#ef4444', Math.round(H * 0.1));
    }
  }
  function drawEnergies(sz) {
    if (!['FIGHT', 'MOVE', 'WAVECLEAR', 'WARMUP'].includes(game.state)) return;
    if (opt.coop) {
      const w = 240 * sz;
      drawEnergy(0, 18, H - 96 * sz, w, sz);
      drawEnergy(1, W - 18 - w, H - 96 * sz, w, sz);
    } else drawEnergy(0, 18, H - 100 * sz - 64 * sz, 262 * sz, sz);
  }
  function drawHearts(sz) {
    const n = game.maxHp, pw = 22 + n * 45;
    const x = opt.coop ? W / 2 - pw * sz / 2 : 16, y = opt.coop ? H - 16 - 58 * sz - 70 : H - 16 - 58 * sz - 70;
    ctx.save(); ctx.translate(x, y); ctx.scale(sz, sz);
    ctx.fillStyle = 'rgba(5,8,16,.86)'; ctx.strokeStyle = game.hp <= 2 ? '#ef4444' : '#f43f5e'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(0, 0, pw, 58, 16); ctx.fill(); ctx.stroke();
    ctx.font = '26px sans-serif'; ctx.textAlign = 'left';
    for (let i = 0; i < n; i++) {
      const beat = i === game.hp - 1 && game.hp <= 2 ? 1 + Math.abs(Math.sin(now() / 160)) * 0.25 : 1;
      ctx.save(); ctx.translate(14 + i * 45 + 14, 30); ctx.scale(beat, beat); ctx.fillText(i < game.hp ? '❤️' : '🖤', -14, 10); ctx.restore();
    }
    ctx.restore();
  }

  // =========================================================================
  // 11. 랭킹 (개인 · 반 대항전)
  // =========================================================================
  const LB_KEY = 'haeyeon_blade_complete7_v4'; // 기존 기록 유지
  let pending = null, lbTab = 'personal';
  const loadLB = () => { try { const r = localStorage.getItem(LB_KEY); if (r) return JSON.parse(r); } catch {} return [
    { name: '3학년 2반 강태풍', score: 52000, kills: 140, combo: 58, sec: 520, rank: 'S' },
    { name: '2학년 4반 윤서아', score: 39800, kills: 128, combo: 41, sec: 560, rank: 'A' },
    { name: '1학년 1반 조민재', score: 27400, kills: 96, combo: 29, sec: 610, rank: 'B' }]; };
  const saveLB = (a) => { try { localStorage.setItem(LB_KEY, JSON.stringify(a.slice(0, 80))); } catch {} };
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function classOf(name) {
    const s = String(name);
    let m = s.match(/(\d)\s*학년\s*(\d{1,2})\s*반/); if (m) return `${m[1]}학년 ${+m[2]}반`;
    m = s.match(/(?:^|\D)([1-6])\s*-\s*(\d{1,2})(?!\d)/); if (m) return `${m[1]}학년 ${+m[2]}반`;
    return null;
  }
  function renderLB() {
    const list = loadLB().sort((a, b) => b.score - a.score);
    $('lbTbody').innerHTML = list.map((r, i) => `<tr class="${i === 0 ? 'bg-amber-400/10 text-amber-200' : 'text-slate-200'}"><td class="py-2.5 px-3">${['🥇', '🥈', '🥉'][i] || i + 1 + '위'}</td><td class="py-2.5 px-3">${esc(r.name)}${r.mode === '2P' ? ' <span class="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-200">👥협동</span>' : ''}</td><td class="py-2.5 px-3 text-right font-mono text-amber-300">${(+r.score).toLocaleString()}</td><td class="py-2.5 px-3 text-right font-mono text-cyan-300">${+r.kills}</td><td class="py-2.5 px-3 text-right font-mono text-rose-300">${+r.combo}</td><td class="py-2.5 px-3 text-right font-mono">${fmt(+r.sec)}</td><td class="py-2.5 px-3 text-center">${esc(r.rank)}급</td></tr>`).join('');
    // 반 대항전: 반별 상위 5명 점수 합
    const byClass = {};
    for (const r of list) { const c = classOf(r.name); if (!c) continue; (byClass[c] ||= []).push(r); }
    const rows = Object.entries(byClass).map(([c, arr]) => ({ c, total: arr.slice(0, 5).reduce((a, r) => a + +r.score, 0), n: arr.length, ace: arr[0] }))
      .sort((a, b) => b.total - a.total);
    $('lbClassTbody').innerHTML = rows.length ? rows.map((r, i) => `<tr class="${i === 0 ? 'bg-lime-400/10 text-lime-200' : 'text-slate-200'}"><td class="py-2.5 px-3">${['🥇', '🥈', '🥉'][i] || i + 1 + '위'}</td><td class="py-2.5 px-3">${esc(r.c)}</td><td class="py-2.5 px-3 text-right font-mono text-amber-300">${r.total.toLocaleString()}</td><td class="py-2.5 px-3 text-right font-mono">${r.n}명</td><td class="py-2.5 px-3">${esc(r.ace.name)} <span class="text-slate-400 font-mono text-xs">${(+r.ace.score).toLocaleString()}</span></td></tr>`).join('')
      : '<tr><td colspan="5" class="py-6 text-center text-slate-500">아직 반 기록이 없어요. 이름에 "2학년 3반"처럼 적어 주세요.</td></tr>';
    setLbTab(lbTab);
  }
  function setLbTab(t) {
    lbTab = t;
    $('lbPersonalWrap').classList.toggle('hidden', t !== 'personal'); $('lbClassWrap').classList.toggle('hidden', t !== 'class');
    $('tabPersonal').className = `lbtab btn px-4 rounded-xl font-black text-sm ${t === 'personal' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`;
    $('tabClass').className = `lbtab btn px-4 rounded-xl font-black text-sm ${t === 'class' ? 'bg-lime-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`;
  }
  function rankOf(score, win, coop) {
    const k = coop ? 0.65 : 1;
    if (!win) return game.leg >= 4 ? 'B' : 'C';
    return score >= 140000 * k ? 'S' : score >= 90000 * k ? 'A' : 'B';
  }
  function openLB(fromEnd, win) {
    const box = $('lbResultBox'), badge = $('lbRankBadge');
    if (fromEnd) {
      game.elapsed = (now() - game.startAt) / 1000;
      const bonus = win ? game.hp * 1000 : 0;
      const n = NP();
      for (let i = 0; i < n; i++) P[i].score += bonus;
      const team = teamScore();
      const entries = [];
      for (let i = 0; i < n; i++) entries.push({ score: P[i].score, kills: P[i].kills, combo: P[i].maxCombo, sec: Math.round(game.elapsed), rank: rankOf(P[i].score, win, opt.coop), mode: opt.coop ? '2P' : '1P', rescued: P[i].rescued });
      pending = { entries, saved: false };
      const routeTxt = game.route.filter((v) => v != null).map((i) => STAGES[i].short).join(' → ');
      $('prizeWin').classList.toggle('show', !!win);
      $('lbTitle').textContent = win ? (opt.coop ? '🚁 2인 협동 탈출 성공!' : '🚁 HY 캠퍼스 탈출 성공!') : `💀 ${curSt().short}에서 감염됨`;
      $('lbSub').textContent = `경로: ${routeTxt}`;
      $('resScore').textContent = team.toLocaleString(); $('resKills').textContent = `${game.killsTotal}체`;
      $('resCombo').textContent = `${Math.max(P[0].maxCombo, opt.coop ? P[1].maxCombo : 0)}연참`;
      $('resParry').textContent = `${P[0].parries + (opt.coop ? P[1].parries : 0)} / ${game.rescuedTotal}명 / ${fmt(game.elapsed)}`;
      $('resCoop').classList.toggle('hidden', !opt.coop);
      if (opt.coop) $('resCoop').innerHTML = [0, 1].map((i) => `<div class="p-2.5 rounded-xl bg-slate-900 border-2" style="border-color:${PCOL[i].main}"><div style="color:${PCOL[i].main}">${PCOL[i].name} · ${entries[i].rank}급</div><div class="font-title text-xl text-amber-300">${P[i].score.toLocaleString()}</div><div class="text-xs text-slate-400">격파 ${P[i].kills} · 최대 ${P[i].maxCombo}연참 · 구출 ${P[i].rescued}</div></div>`).join('');
      $('lbNameInput').value = ''; $('lbNameInput2').value = '';
      $('lbNameInput2').classList.toggle('hidden', !opt.coop);
      $('lbNameInput').placeholder = opt.coop ? '1P 학년 반 이름' : '학년 반 이름 (예: 2학년 3반 김HY)';
      badge.textContent = `${opt.coop ? rankOf(team / 2, win, true) : entries[0].rank}급`; badge.classList.remove('hidden'); box.classList.remove('hidden'); $('lbForm').classList.remove('hidden');
    } else { $('prizeWin').classList.remove('show'); $('lbTitle').textContent = '🏆 HY 생존자 명예의 전당'; $('lbSub').textContent = '개인 랭킹 · 반 대항전 (상위 5명 합산)'; badge.classList.add('hidden'); box.classList.add('hidden'); }
    renderLB(); $('lbModal').classList.remove('hidden');
  }

  // =========================================================================
  // 12. UI 바인딩
  // =========================================================================
  function buildHomeUI() {
    const gate = blobUrls.bg_gate; if (gate) $('homeHero').style.backgroundImage = `url(${gate})`;
    const order = ['guard', 'gate_teacher', 'prefect', 'late_student', 'pe_teacher', 'soccer_player', 'disc_player', 'track_runner', 'kinball_brute', 'bball_player', 'sakura_student', 'stairs_lurker', 'librarian', 'bookworm'];
    $('lineup').innerHTML = order.filter((k) => blobUrls['sp_' + k]).map((k) => `<img src="${blobUrls['sp_' + k]}" alt="${esc(M[k].name)}" title="${esc(M[k].name)}" style="height:${k === 'stairs_lurker' ? 62 : k === 'kinball_brute' ? 112 : 100}%"/>`).join('');
    const card = (i) => { const s = STAGES[i]; return `<button data-jump="${i}" class="jump w-full text-left rounded-2xl overflow-hidden comic-card bg-slate-900 hover:-translate-y-1 transition"><div class="aspect-video bg-cover bg-center" style="background-image:url(${blobUrls[s.bg] || ''})"></div><div class="p-2"><div class="font-title text-lg text-lime-300">${esc(s.short)}</div><div class="text-[11px] text-slate-400 leading-snug">${esc(s.site)} · ${esc(s.tip)}</div></div></button>`; };
    $('routeList').innerHTML = ROUTE.map((opts, l) => `<div class="flex flex-col gap-2"><div class="text-xs font-black ${opts.length > 1 ? 'text-violet-300' : 'text-slate-400'}">${l + 1}구간${opts.length > 1 ? ' · 🔀 갈림길' : ''}</div>${opts.map(card).join('<div class="text-center text-violet-300 text-xs font-black">또는</div>')}</div>`).join('');
    $('jumpBtns').innerHTML = STAGES.map((s, i) => `<button data-jump="${i}" class="jump btn rounded-xl bg-slate-800 hover:bg-indigo-600 font-black text-xs border border-slate-600">${legOf(i) + 1}. ${esc(s.short)}</button>`).join('');
    document.querySelectorAll('.jump').forEach((b) => b.addEventListener('click', () => startCampaign(+b.dataset.jump)));
    $('hordeBtns').innerHTML = HORDE.map((h, i) => `<button data-h="${i}" class="hb btn rounded-xl font-black text-xs border-2 ${i === opt.horde ? 'bg-lime-400 text-slate-950 border-lime-200' : 'bg-slate-800 border-slate-600'}">${h.label} ${h.mult}x</button>`).join('');
    document.querySelectorAll('.hb').forEach((b) => b.addEventListener('click', () => { opt.horde = +b.dataset.h; saveOpt(); buildHomeUI(); toast(`🧟 좀비 물량: ${HORDE[opt.horde].label}`); }));
    $('themeBtns').innerHTML = Object.entries(THEMES).map(([k, t]) => `<button data-t="${k}" class="tb btn rounded-xl font-black text-xs border-2 ${opt.theme === t ? 'border-white' : 'border-slate-700'}" style="background:linear-gradient(90deg,${t.l},${t.r});color:#05070c">${t.name}</button>`).join('');
    document.querySelectorAll('.tb').forEach((b) => b.addEventListener('click', () => { opt.theme = THEMES[b.dataset.t]; saveOpt(); buildHomeUI(); }));
    applyModeUI();
  }
  const OPT_KEY = 'hy_zombie_opts_v1';
  function saveOpt() { try { localStorage.setItem(OPT_KEY, JSON.stringify({ horde: opt.horde, theme: Object.keys(THEMES).find((k) => THEMES[k] === opt.theme), dim: opt.dim, bgm: opt.bgm, pop: opt.pop, goo: opt.goo, particles: opt.particles, coop: opt.coop, reach: motion.reach, slash: motion.minSlash })); } catch {} }
  function loadOpt() {
    try {
      const o = JSON.parse(localStorage.getItem(OPT_KEY) || 'null');
      if (o) {
        Object.assign(opt, { horde: o.horde ?? 0, theme: THEMES[o.theme] || THEMES.neon, dim: o.dim ?? 0.12, bgm: o.bgm ?? true, pop: o.pop ?? true, goo: o.goo ?? true, particles: o.particles ?? true, coop: !!o.coop });
        motion.reach = o.reach ?? 1.5; motion.minSlash = o.slash ?? 11;
      }
    } catch {}
    $('sliderReach').value = Math.round(motion.reach * 100); $('valReach').textContent = motion.reach.toFixed(2) + 'x';
    $('sliderSlash').value = motion.minSlash; $('valSlash').textContent = motion.minSlash;
    $('sliderDim').value = Math.round(opt.dim * 100); $('valDim').textContent = Math.round(opt.dim * 100) + '%';
    $('chkBgm').checked = opt.bgm; $('chkPop').checked = opt.pop; $('chkGoo').checked = opt.goo; $('chkParticles').checked = opt.particles;
  }
  const P1KEYS = ['Space', 'KeyS', 'ShiftLeft'], P2KEYS = ['Enter', 'NumpadEnter', 'KeyK', 'ShiftRight', 'ArrowDown', 'Numpad0'];
  const keysDown = new Set();
  function bindUI() {
    $('btnStart').addEventListener('click', () => startCampaign(0));
    $('btnWarmup').addEventListener('click', startWarmup);
    $('btnCam').addEventListener('click', connectWebcam);
    $('btnCam2').addEventListener('click', connectWebcam);
    $('btnResume').addEventListener('click', () => hideOverlays());
    document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => {
      opt.coop = +b.dataset.mode === 2; saveOpt(); applyModeUI();
      toast(opt.coop ? '👥 2인 협동: 화면 왼쪽은 1P, 오른쪽은 2P 담당! 체력은 공유, 점수는 따로.' : '👤 1인 플레이');
    }));
    $('btnHome').addEventListener('click', () => showHome(['FIGHT', 'MOVE', 'WAVECLEAR', 'BRIEF', 'WARMUP', 'STAGECLEAR', 'CHOICE'].includes(game.state)));
    $('btnSettings').addEventListener('click', () => { $('settingsModal').classList.remove('hidden'); if (['FIGHT', 'MOVE', 'CHOICE'].includes(game.state)) game.paused = true; });
    $('btnCloseSettings').addEventListener('click', () => { $('settingsModal').classList.add('hidden'); if ($('homeModal').classList.contains('hidden') && $('lbModal').classList.contains('hidden')) game.paused = false; });
    $('btnOpenLB').addEventListener('click', () => openLB(false));
    $('btnCloseLB').addEventListener('click', () => { $('lbModal').classList.add('hidden'); if (['VICTORY', 'GAMEOVER'].includes(game.state)) showHome(false); });
    $('btnRetry').addEventListener('click', () => startCampaign(0));
    $('btnResetLB').addEventListener('click', () => { try { localStorage.removeItem(LB_KEY); } catch {} renderLB(); });
    $('tabPersonal').addEventListener('click', () => setLbTab('personal'));
    $('tabClass').addEventListener('click', () => setLbTab('class'));
    // 한글 IME 대응: 글자를 조합하는 중(받침 입력 등)에 Enter를 누르면
    // 브라우저마다 마지막 글자가 빠지거나 두 번 들어가는 문제가 있어,
    // 조합이 끝난 뒤(compositionend)에 등록하고, 등록 후 늦게 들어온 글자는 다음 입력 때 지운다.
    let composing = false, submitAfterCompose = false;
    const nameInputs = [$('lbNameInput'), $('lbNameInput2')];
    nameInputs.forEach((inp) => {
      inp.addEventListener('compositionstart', () => { composing = true; });
      inp.addEventListener('compositionend', () => {
        composing = false;
        if (submitAfterCompose) { submitAfterCompose = false; setTimeout(submitName, 0); }
      });
      inp.addEventListener('blur', () => { composing = false; });
      inp.addEventListener('input', () => { if (!composing && inp.value.length > 20) inp.value = inp.value.slice(0, 20); }); // 조합 중엔 자르지 않음
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229 || composing)) { e.preventDefault(); submitAfterCompose = true; setTimeout(() => { if (submitAfterCompose && !composing) { submitAfterCompose = false; submitName(); } }, 120); }
      });
    });
    $('lbForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (composing) { submitAfterCompose = true; return; }
      submitName();
    });
    const cleanName = (v) => v.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().normalize('NFC').slice(0, 20);
    function submitName() {
      if (!pending || pending.saved) return;
      const names = [cleanName($('lbNameInput').value) || (opt.coop ? 'HY 생존자 1P' : 'HY 생존자'), cleanName($('lbNameInput2').value) || 'HY 생존자 2P'];
      const arr = loadLB();
      pending.entries.forEach((en, i) => arr.push({ name: names[i], ...en }));
      arr.sort((a, b) => b.score - a.score); saveLB(arr);
      pending.saved = true; if (document.activeElement && nameInputs.includes(document.activeElement)) document.activeElement.blur(); $('lbForm').classList.add('hidden'); renderLB();
      toast(`🏆 ${names.slice(0, pending.entries.length).join(' · ')} 등록 완료!${pending.entries.some((_, i) => classOf(names[i])) ? ' 반 대항전에도 반영됐어요.' : ''}`);
    }
    $('btnFullscreen').addEventListener('click', () => {
      try { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => toast('이 창에서는 전체화면이 막혀 있어요.')); else document.exitFullscreen().catch(() => {}); } catch { toast('이 창에서는 전체화면이 막혀 있어요.'); }
    });
    $('sliderReach').addEventListener('input', (e) => { motion.reach = +e.target.value / 100; $('valReach').textContent = motion.reach.toFixed(2) + 'x'; saveOpt(); });
    $('sliderSlash').addEventListener('input', (e) => { motion.minSlash = +e.target.value; $('valSlash').textContent = e.target.value; saveOpt(); });
    $('sliderDim').addEventListener('input', (e) => { opt.dim = +e.target.value / 100; $('valDim').textContent = e.target.value + '%'; saveOpt(); });
    $('chkBgm').addEventListener('change', (e) => { opt.bgm = e.target.checked; saveOpt(); });
    $('chkPop').addEventListener('change', (e) => { opt.pop = e.target.checked; saveOpt(); });
    $('chkGoo').addEventListener('change', (e) => { opt.goo = e.target.checked; saveOpt(); });
    $('chkParticles').addEventListener('change', (e) => { opt.particles = e.target.checked; saveOpt(); });

    const touchMap = new Map();
    canvas.addEventListener('pointerdown', (e) => {
      sfx.init();
      if (game.state === 'BRIEF') { game.stateT = Math.min(game.stateT, 0.05); return; }
      if (game.state === 'CHOICE' && game.choice?.picked < 0) {
        for (let k = 0; k < 2; k++) { const r = cardRect(k); if (e.clientX > r.x && e.clientX < r.x + r.w && e.clientY > r.y && e.clientY < r.y + r.h) { pickChoice(k); return; } }
      }
      const pi = halfOf(e.clientX);
      if (e.button === 2) { guardOn(pi, 'rmb'); return; }
      const used = new Set(touchMap.values());
      const key = used.has(`t${pi}a`) ? `t${pi}b` : `t${pi}a`;
      touchMap.set(e.pointerId, key); motion.blades[key].active = false;
      pushBlade(motion.blades[key], e.clientX, e.clientY, now());
    });
    canvas.addEventListener('pointermove', (e) => {
      const key = touchMap.get(e.pointerId) || (e.pointerType === 'mouse' ? `t${halfOf(e.clientX)}a` : null);
      if (!key) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of evs.length ? evs : [e]) pushBlade(motion.blades[key], ev.clientX, ev.clientY, now());
    });
    addEventListener('pointerup', (e) => { if (e.button === 2) { P[0].g.rmb = false; P[1].g.rmb = false; } touchMap.delete(e.pointerId); });
    addEventListener('pointercancel', (e) => { touchMap.delete(e.pointerId); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    const bindGuardBtn = (id, pi) => {
      const b = $(id);
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); sfx.init(); guardOn(opt.coop ? pi : 0, 'btn'); try { b.setPointerCapture(e.pointerId); } catch {} });
      const up = () => { P[opt.coop ? pi : 0].g.btn = false; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bindGuardBtn('btnTouchGuard', 0); bindGuardBtn('btnGuardP1', 0); bindGuardBtn('btnGuardP2', 1);
    addEventListener('keydown', (e) => {
      keysDown.add(e.code);
      if (document.activeElement?.tagName === 'INPUT' && document.activeElement.type === 'text') return;
      if (game.state === 'CHOICE' && game.choice?.picked < 0) {
        if (['Digit1', 'Numpad1', 'ArrowLeft'].includes(e.code)) { pickChoice(0); return; }
        if (['Digit2', 'Numpad2', 'ArrowRight'].includes(e.code)) { pickChoice(1); return; }
      }
      if (P1KEYS.includes(e.code)) { e.preventDefault(); guardOn(0, 'key'); }
      else if (P2KEYS.includes(e.code) && opt.coop) { e.preventDefault(); guardOn(1, 'key'); }
      if (e.code === 'Escape' && ['FIGHT', 'MOVE', 'WAVECLEAR', 'BRIEF', 'WARMUP', 'CHOICE'].includes(game.state)) showHome(true);
    });
    addEventListener('keyup', (e) => {
      keysDown.delete(e.code);
      if (P1KEYS.includes(e.code) && !P1KEYS.some((k) => keysDown.has(k))) P[0].g.key = false;
      if (P2KEYS.includes(e.code) && !P2KEYS.some((k) => keysDown.has(k))) P[1].g.key = false;
    });
    addEventListener('blur', () => { P.forEach((p) => { p.g.key = false; p.g.rmb = false; p.g.btn = false; }); keysDown.clear(); });
  }

  // =========================================================================
  // 13. 메인 루프 & 부팅
  // =========================================================================
  let lastT = now(), timeScale = 1;
  function loop(t) {
    const dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000)) * timeScale; lastT = t;
    // 랭킹 창이 떠 있으면 뒤 화면 갱신·웹캠 인식을 쉬어서 이름 입력(한글 조합)이 버벅이지 않게
    const lbUp = !$('lbModal').classList.contains('hidden');
    if (!lbUp) {
      updateMotion(t);
      if (!game.paused && game.state !== 'LOADING') updateWorld(dt);
      else if (game.state === 'HOME') updateFx(dt);
      render();
    }
    const dock = ['FIGHT', 'MOVE', 'WAVECLEAR', 'WARMUP'].includes(game.state) && !game.paused;
    if (dock === $('guardDock').classList.contains('hidden')) $('guardDock').classList.toggle('hidden', !dock);
    const playing = !['HOME', 'LOADING'].includes(game.state) && $('homeModal').classList.contains('hidden');
    if (playing !== document.body.classList.contains('hy-playing')) document.body.classList.toggle('hy-playing', playing);
    requestAnimationFrame(loop);
  }
  async function boot() {
    resize();
    game.petals = Array.from({ length: 42 }, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight), vx: rand(-85, -30), vy: rand(24, 70), sz: rand(4, 9), rot: rand(0, TAU), vr: rand(-3, 3) }));
    requestAnimationFrame(loop);
    await loadAssets((p) => { $('loadBar').style.width = Math.round(p * 100) + '%'; });
    loadOpt(); buildHomeUI(); bindUI(); renderLB();
    $('loadScreen').classList.add('hidden');
    game.state = 'HOME'; showHome(false);
    window.HY_DEBUG = { pickPlayers, checkXCross, stableXCross, guardShape, drawMirror, game, P, STAGES, ROUTE, M, opt, IMG, BG, motion, startCampaign, startWarmup, spawnMon, spawnSurvivor, cutLine, enemyStrike, geom, monHitShape, heartOf, rootShape, pickChoice, applyModeUI, openLB, classOf, guarding, setSpeed: (v) => { timeScale = v; } };
  }
  boot();
})();
