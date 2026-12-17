// =========================================================================
// HY 좀비 아포칼립스 — 게임 데이터 (몬스터 · 투사체 · 스테이지 · 갈림길)
// =========================================================================
const HY = (() => {
  const A = BGART.anchor, Pt = BGART.point;
  // 시트에서 잘라낸 캐릭터: ax=발 중심, cx/bw=몸통 중심·폭(이미지 폭 대비)
  const SHEET = {
    guard: { ax: 0.393, cx: 0.40, bw: 0.586 }, gate_teacher: { ax: 0.647, cx: 0.64, bw: 0.513 },
    prefect: { ax: 0.41, cx: 0.378, bw: 0.48 }, late_student: { ax: 0.64, cx: 0.521, bw: 0.589 },
    pe_teacher: { ax: 0.38, cx: 0.356, bw: 0.557 }, soccer_player: { ax: 0.515, cx: 0.577, bw: 0.634 },
    disc_player: { ax: 0.433, cx: 0.386, bw: 0.339 }, track_runner: { ax: 0.38, cx: 0.54, bw: 0.692 },
    kinball_brute: { ax: 0.41, cx: 0.486, bw: 0.668 }, bball_player: { ax: 0.44, cx: 0.523, bw: 0.653 },
    sakura_student: { ax: 0.392, cx: 0.405, bw: 0.391 }, stairs_lurker: { ax: 0.497, cx: 0.495, bw: 0.682 },
    librarian: { ax: 0.562, cx: 0.509, bw: 0.671 }, bookworm: { ax: 0.543, cx: 0.529, bw: 0.661 }
  };

  // move: walk | run | brute | fly | drop | leap | ambush | ghost | charge | boss | survivor
  const M = {
    student_m: { name: '좀비 남학생', hp: 1, spd: 0.48, size: 1.0, move: 'walk', score: 100 },
    student_f: { name: '좀비 여학생', hp: 1, spd: 0.5, size: 0.97, move: 'walk', score: 100 },
    guard: { name: '수위 좀비', hp: 3, spd: 0.30, size: 1.06, move: 'brute', score: 220 },
    gate_teacher: { name: '교문 지도 선생님', hp: 2, spd: 0.30, size: 1.08, move: 'walk', shield: '출석부', score: 200, noFlip: true },
    prefect: { name: '선도부 좀비', hp: 1, spd: 0.52, size: 1.0, move: 'walk', score: 130, noFlip: true },
    late_student: { name: '지각생 좀비', hp: 1, spd: 0.78, size: 0.94, move: 'run', score: 150 },
    crow_gate: { name: '감염 까마귀', hp: 1, spd: 0.62, size: 0.34, move: 'fly', score: 120 },
    bat_scout: { name: '정찰 박쥐', hp: 1, spd: 0.58, size: 0.36, move: 'fly', score: 120 },
    pe_teacher: { name: '체육 교사 좀비', hp: 3, spd: 0.28, size: 1.07, move: 'walk', skill: 'shout', score: 260 },
    soccer_player: { name: '축구부 좀비', hp: 1, spd: 0.46, size: 0.96, move: 'walk', proj: 'proj_soccer', tl: '⚽ 킥!', score: 150 },
    disc_player: { name: '플라잉디스크 좀비', hp: 2, spd: 0.36, size: 0.98, move: 'walk', proj: 'proj_disc', tl: '🥏 던진다!', score: 180, noFlip: true },
    track_runner: { name: '육상부 좀비', hp: 1, spd: 1.0, size: 0.94, move: 'run', proj: 'proj_baton', tl: '🏃 바통 투척!', score: 160, noFlip: true },
    bat_canopy: { name: '그늘막 박쥐', hp: 1, spd: 0.62, size: 0.36, move: 'fly', score: 120 },
    kinball_brute: { name: '킨볼 거구 좀비', hp: 5, spd: 0.24, size: 1.25, move: 'brute', shield: '킨볼', proj: 'proj_kinball', tl: '🟣 굴린다!', score: 350 },
    bball_player: { name: '농구부 좀비', hp: 1, spd: 0.5, size: 1.02, move: 'walk', proj: 'proj_bball', tl: '🏀 슛!', score: 150, noFlip: true },
    volley_spiker: { name: '배구부 좀비', hp: 1, spd: 0.52, size: 0.98, move: 'leap', proj: 'proj_volley', score: 170, noFlip: true },
    bat_gym: { name: '야광 박쥐', hp: 1, spd: 0.66, size: 0.36, move: 'fly', score: 120 },
    bridge_jumper: { name: '구름다리 낙하 좀비', hp: 1, spd: 0.72, size: 1.0, move: 'drop', score: 170 },
    tripod_shield: { name: '방송부 좀비', hp: 2, spd: 0.32, size: 1.02, move: 'walk', shield: '삼각대', skill: 'flash', score: 230, noFlip: true },
    bat_shadow: { name: '그림자 박쥐', hp: 1, spd: 0.7, size: 0.37, move: 'fly', score: 130 },
    librarian: { name: '사서 좀비', hp: 3, spd: 0.26, size: 0.98, move: 'charge', shield: '북카트', score: 280 },
    bookworm: { name: '도서부 좀비', hp: 1, spd: 0.4, size: 0.97, move: 'walk', proj: 'proj_book', tl: '📕 던진다!', score: 150 },
    flying_tome: { name: '저주 고서적', hp: 1, spd: 0.6, size: 0.34, move: 'fly', score: 130 },
    hush_wraith: { name: '정숙 망령', hp: 2, spd: 0.46, size: 1.0, move: 'ghost', score: 230, noFlip: true },
    sakura_student: { name: '벚꽃 동아리 좀비', hp: 2, spd: 0.4, size: 0.96, move: 'walk', skill: 'flash', score: 210 },
    stairs_lurker: { name: '계단 매복 좀비', hp: 1, spd: 1.15, size: 0.62, move: 'ambush', score: 180 },
    bat_sakura: { name: '벚꽃 박쥐', hp: 1, spd: 0.7, size: 0.37, move: 'fly', score: 130 },
    bat_blood: { name: '혈박쥐', hp: 1, spd: 0.78, size: 0.4, move: 'fly', score: 140 },
    // 급식실
    tray_student: { name: '식판 좀비', hp: 1, spd: 0.48, size: 1.0, move: 'walk', proj: 'proj_tray', tl: '🍱 던진다!', score: 150 },
    lunch_lady: { name: '급식 조리원 좀비', hp: 4, spd: 0.26, size: 1.12, move: 'brute', shield: '냄비뚜껑', proj: 'proj_tray', tl: '🍱 던진다!', score: 320, noFlip: true },
    bat_kitchen: { name: '주방 박쥐', hp: 1, spd: 0.68, size: 0.36, move: 'fly', score: 130 },
    // 과학실
    lab_zombie: { name: '과학부 좀비', hp: 2, spd: 0.38, size: 1.0, move: 'walk', proj: 'proj_flask', tl: '🧪 투척!', score: 190, noFlip: true },
    skeleton_model: { name: '인체 모형 해골', hp: 2, spd: 0.95, size: 0.98, move: 'run', score: 200, reassemble: true },
    bat_lab: { name: '실험실 박쥐', hp: 1, spd: 0.7, size: 0.36, move: 'fly', score: 130 },
    // 음악실
    drummer: { name: '마칭밴드 드럼 좀비', hp: 3, spd: 0.3, size: 1.05, move: 'walk', skill: 'drum', score: 260, noFlip: true },
    conductor: { name: '지휘자 좀비', hp: 2, spd: 0.34, size: 1.0, move: 'walk', proj: 'proj_note', tl: '♪ 발사!', skill: 'tempo', score: 240 },
    flying_note: { name: '음표 망령', hp: 1, spd: 0.72, size: 0.36, move: 'fly', score: 130 },
    // 생존자 (아군)
    survivor_m: { name: '생존 학생', hp: 1, spd: 0.6, size: 0.98, move: 'survivor', ally: true, score: 0 },
    survivor_f: { name: '생존 학생', hp: 1, spd: 0.62, size: 0.96, move: 'survivor', ally: true, score: 0 },
    boss_titan: { name: '벚꽃 고목 타이탄', hp: 72, spd: 0.22, size: 2.25, move: 'boss', proj: 'proj_rock', score: 6000, noFlip: true }
  };

  const PROJ = {
    proj_kinball: { r: 0.16, spd: 1.45, arc: 0.03, bounce: true },
    proj_bball: { r: 0.065, spd: 2.3, arc: 0.12 },
    proj_soccer: { r: 0.07, spd: 2.7, arc: 0.05 },
    proj_volley: { r: 0.07, spd: 3.1, arc: -0.04 },
    proj_disc: { r: 0.085, spd: 2.4, arc: 0.03, curve: true },
    proj_book: { r: 0.075, spd: 2.2, arc: 0.1 },
    proj_rock: { r: 0.13, spd: 1.8, arc: 0.14 },
    proj_tray: { r: 0.085, spd: 2.5, arc: 0.06, curve: true },
    proj_flask: { r: 0.07, spd: 2.1, arc: 0.16, toxic: true },
    proj_note: { r: 0.075, spd: 2.6, arc: 0.02, curve: true },
    proj_baton: { r: 0.06, spd: 2.8, arc: 0.04 },
    proj_petal: { r: 0.05, spd: 3.3, arc: 0.0, petal: true }
  };

  const indoorCams = [{ x: 0.5, y: 0.47, z: 1.0 }, { x: 0.5, y: 0.5, z: 1.14 }, { x: 0.5, y: 0.49, z: 1.28 }];
  // 앵커는 배경 이미지 기준 비율. spawns: [x, y(발 위치), 그 지점의 기본 좀비 키(이미지 높이 비율)]
  const STAGES = [
    {
      key: 'gate', bg: 'bg_gate', short: '정문', name: '정문 & 필로티', site: 'A SITE', time: 70, tip: '기본 좀비 · 지각생 질주',
      sub: '수위·교문 지도 선생님·선도부·지각생 좀비가 교문을 막아섰다!',
      spawns: [[0.52, 0.745, 0.09], [0.58, 0.75, 0.10], [0.64, 0.76, 0.11], [0.56, 0.80, 0.13], [0.70, 0.77, 0.12], [0.19, 0.86, 0.19]],
      sky: [[0.75, 0.22], [0.6, 0.32], [0.9, 0.3], [0.45, 0.2]],
      cams: [{ x: 0.55, y: 0.62, z: 1.0 }, { x: 0.6, y: 0.66, z: 1.16 }, { x: 0.57, y: 0.68, z: 1.3 }],
      waves: [
        { q: 6, pool: [['student_m', 3], ['student_f', 3], ['late_student', 2], ['guard', 1], ['crow_gate', 1]] },
        { q: 7, pool: [['prefect', 2], ['late_student', 2], ['student_m', 2], ['guard', 2], ['bat_scout', 1], ['crow_gate', 1]] },
        { q: 7, pool: [['gate_teacher', 2], ['prefect', 2], ['late_student', 2], ['guard', 1], ['student_f', 2], ['crow_gate', 1]] }
      ],
      elite: { type: 'gate_teacher', title: '출석부의 지배자', hp: 11, skills: ['summon:late_student,prefect'] }
    },
    {
      key: 'field', bg: 'bg_field', short: '운동장', name: '그늘막 대운동장', site: 'A SITE', time: 75, tip: '공 투척 · 음파',
      sub: '체육 교사의 확성기 음파와 축구공·원반 투척, 육상부의 질주를 뚫어라!',
      spawns: [[0.46, 0.70, 0.12], [0.62, 0.68, 0.11], [0.80, 0.71, 0.13], [0.90, 0.64, 0.10], [0.33, 0.73, 0.14]],
      sky: [[0.5, 0.15], [0.3, 0.25], [0.75, 0.2]],
      cams: [{ x: 0.5, y: 0.5, z: 1.0 }, { x: 0.62, y: 0.56, z: 1.15 }, { x: 0.7, y: 0.58, z: 1.28 }],
      waves: [
        { q: 7, pool: [['soccer_player', 3], ['student_m', 2], ['track_runner', 2], ['bat_canopy', 1]] },
        { q: 8, pool: [['disc_player', 3], ['soccer_player', 2], ['track_runner', 2], ['pe_teacher', 1], ['bat_canopy', 1]] },
        { q: 8, pool: [['pe_teacher', 2], ['disc_player', 2], ['track_runner', 3], ['student_f', 2], ['bat_canopy', 1]] }
      ],
      elite: { type: 'pe_teacher', title: '호루라기 교관', hp: 13, skills: ['shout', 'summon:track_runner,soccer_player'] }
    },
    {
      key: 'gym', bg: 'bg_gym', short: '체육관', name: '실내 체육관 코트', site: 'C SITE', time: 80, tip: '킨볼 거구 · 점프 스파이크',
      sub: '거대 킨볼이 굴러온다! 농구공과 배구 스파이크, 천장의 야광 박쥐를 조심하라!',
      spawns: [[0.56, 0.535, 0.07], [0.615, 0.535, 0.07], [0.44, 0.62, 0.13], [0.30, 0.57, 0.11], [0.75, 0.58, 0.12]],
      sky: [[0.45, 0.12], [0.7, 0.18], [0.25, 0.2]],
      cams: [{ x: 0.5, y: 0.5, z: 1.0 }, { x: 0.45, y: 0.55, z: 1.18 }, { x: 0.55, y: 0.52, z: 1.32 }],
      waves: [
        { q: 8, pool: [['bball_player', 3], ['student_m', 2], ['student_f', 2], ['bat_gym', 2]] },
        { q: 9, pool: [['volley_spiker', 3], ['bball_player', 2], ['kinball_brute', 1], ['bat_gym', 2]] },
        { q: 9, pool: [['kinball_brute', 2], ['volley_spiker', 2], ['bball_player', 3], ['bat_gym', 2]] }
      ],
      elite: { type: 'kinball_brute', title: '킨볼 폭주기관차', hp: 16, skills: ['throw', 'summon:bball_player,volley_spiker'] }
    },
    {
      key: 'cafeteria', bg: 'bg_cafeteria', short: '급식실', name: '폐허가 된 급식실', site: 'D SITE', time: 80, tip: '식판 투척 · 냄비뚜껑 방패 · 구급상자↑', medBoost: true,
      sub: '식판이 날아온다! 냄비뚜껑을 든 조리원 좀비는 머리를 노리거나 패링으로 방패를 깨라!',
      spawns: [A(0, 16.2), A(-0.7, 14), A(0.8, 12.6), A(-3.35, 12.0), A(3.35, 7.6), A(-0.3, 9.4)],
      sky: [Pt(0, 2.2, 17.2), Pt(-3.5, 2.9, 13), Pt(3.5, 2.9, 13), Pt(0, 3.1, 9)],
      cams: indoorCams,
      waves: [
        { q: 8, pool: [['tray_student', 3], ['student_m', 2], ['student_f', 2], ['bat_kitchen', 2]] },
        { q: 9, pool: [['lunch_lady', 1], ['tray_student', 3], ['late_student', 2], ['bat_kitchen', 2]] },
        { q: 9, pool: [['lunch_lady', 2], ['tray_student', 2], ['student_f', 2], ['bat_kitchen', 2]] }
      ],
      elite: { type: 'lunch_lady', title: '급식실의 여왕', hp: 16, skills: ['throw', 'summon:tray_student,student_m'] }
    },
    {
      key: 'bridge', bg: 'bg_bridge', short: '구름다리', name: '본관-별관 구름다리', site: 'B SITE', time: 80, tip: '낙하 좀비 · 카메라 플래시',
      sub: '유리 구름다리 난간에서 좀비가 떨어진다! 방송부의 카메라 플래시는 X-가드로!',
      spawns: [[0.66, 0.63, 0.09], [0.62, 0.70, 0.13], [0.72, 0.78, 0.17], [0.82, 0.70, 0.12]],
      drops: [[0.58, 0.385, 0.70, 0.13], [0.68, 0.375, 0.72, 0.14], [0.78, 0.37, 0.71, 0.13]],
      sky: [[0.6, 0.12], [0.85, 0.1], [0.35, 0.15]],
      cams: [{ x: 0.55, y: 0.55, z: 1.0 }, { x: 0.63, y: 0.6, z: 1.16 }, { x: 0.66, y: 0.62, z: 1.3 }],
      waves: [
        { q: 9, pool: [['bridge_jumper', 3], ['student_m', 2], ['prefect', 2], ['bat_shadow', 2]] },
        { q: 10, pool: [['tripod_shield', 2], ['bridge_jumper', 3], ['track_runner', 2], ['bat_shadow', 2]] },
        { q: 10, pool: [['tripod_shield', 2], ['bridge_jumper', 3], ['late_student', 2], ['student_f', 1], ['bat_shadow', 2]] }
      ],
      elite: { type: 'tripod_shield', title: '방송부 부장', hp: 14, skills: ['flash', 'summon:bridge_jumper,prefect'] }
    },
    {
      key: 'library', bg: 'bg_library', short: '도서관', name: '꿈을 키우는 도서관', site: 'B SITE', time: 85, tip: '북카트 돌진 · 투명 망령',
      sub: '쉿… 사서의 북카트 돌진은 패링으로, 사라졌다 나타나는 정숙 망령은 보일 때 베어라!',
      spawns: [[0.48, 0.57, 0.09], [0.40, 0.62, 0.11], [0.62, 0.60, 0.11], [0.50, 0.70, 0.15], [0.74, 0.65, 0.13]],
      sky: [[0.15, 0.4], [0.32, 0.45], [0.5, 0.22], [0.7, 0.25]],
      cams: [{ x: 0.5, y: 0.5, z: 1.0 }, { x: 0.45, y: 0.56, z: 1.16 }, { x: 0.55, y: 0.58, z: 1.28 }],
      waves: [
        { q: 9, pool: [['bookworm', 3], ['flying_tome', 3], ['student_f', 2]] },
        { q: 10, pool: [['librarian', 2], ['bookworm', 2], ['hush_wraith', 2], ['flying_tome', 3]] },
        { q: 11, pool: [['hush_wraith', 3], ['librarian', 2], ['bookworm', 2], ['flying_tome', 3]] }
      ],
      elite: { type: 'librarian', title: '침묵의 사서', hp: 15, skills: ['charge', 'summon:flying_tome,flying_tome'] }
    },
    {
      key: 'science', bg: 'bg_science', short: '과학실', name: '오염된 과학실', site: 'E SITE', time: 85, tip: '독성 플라스크 · 부활하는 해골',
      sub: '형광 플라스크는 베거나 가드로 막아라! 쓰러뜨린 해골 모형은 한 번 다시 조립된다!',
      spawns: [A(0, 15), A(-0.9, 13.4), A(1.0, 12), A(-3.0, 10.1), A(3.0, 13.8), A(0.3, 8.2)],
      sky: [Pt(-5.4, 1.6, 14.3), Pt(0, 3.0, 12), Pt(4, 2.8, 10)],
      cams: indoorCams,
      waves: [
        { q: 9, pool: [['lab_zombie', 3], ['student_m', 2], ['skeleton_model', 1], ['bat_lab', 2]] },
        { q: 10, pool: [['skeleton_model', 3], ['lab_zombie', 2], ['bookworm', 1], ['bat_lab', 2]] },
        { q: 11, pool: [['lab_zombie', 3], ['skeleton_model', 3], ['student_f', 1], ['bat_lab', 3]] }
      ],
      elite: { type: 'lab_zombie', title: '매드 사이언티스트', hp: 15, skills: ['gas', 'throw', 'summon:skeleton_model,lab_zombie'] }
    },
    {
      key: 'stairs', bg: 'bg_stairs', short: '벚꽃계단', name: '만개한 벚꽃 돌계단', site: 'A SITE', time: 85, petals: true, tip: '계단 매복 · 셀카 플래시',
      sub: '계단 아래 매복 좀비가 튀어나온다! 벚꽃 동아리의 셀카 플래시와 벚꽃 박쥐 떼를 돌파하라!',
      spawns: [[0.42, 0.43, 0.065], [0.50, 0.43, 0.065], [0.36, 0.55, 0.12], [0.62, 0.52, 0.11]],
      sky: [[0.45, 0.15], [0.2, 0.2], [0.8, 0.2]],
      cams: [{ x: 0.5, y: 0.5, z: 1.0 }, { x: 0.48, y: 0.48, z: 1.14 }, { x: 0.47, y: 0.46, z: 1.28 }],
      waves: [
        { q: 10, pool: [['sakura_student', 3], ['stairs_lurker', 2], ['student_f', 2], ['bat_sakura', 2]] },
        { q: 11, pool: [['stairs_lurker', 3], ['sakura_student', 2], ['track_runner', 1], ['bat_sakura', 3]] },
        { q: 12, pool: [['sakura_student', 3], ['stairs_lurker', 3], ['disc_player', 1], ['bat_sakura', 3]] }
      ],
      elite: { type: 'sakura_student', title: '벚꽃 동아리 회장', hp: 15, skills: ['flash', 'summon:bat_sakura,stairs_lurker'] }
    },
    {
      key: 'music', bg: 'bg_music', short: '음악실', name: '불협화음 음악실', site: 'F SITE', time: 85, tip: '드럼 충격파 · 템포 가속',
      sub: '드럼 충격파는 X-가드로! 지휘자의 "알레그로"가 울리면 좀비가 빨라진다 — 지휘 중에 베어 끊어라!',
      spawns: [A(0, 15.2, 0.66), A(-2.2, 13.4, 0.44), A(2.4, 13.4, 0.44), A(-0.9, 11.8, 0.22), A(1.2, 9.6), A(-1.5, 8.8)],
      sky: [Pt(-5.9, 3.0, 15.5), Pt(5.9, 3.0, 15.5), Pt(0, 3.0, 10)],
      cams: indoorCams,
      waves: [
        { q: 10, pool: [['flying_note', 3], ['student_f', 2], ['student_m', 2], ['drummer', 1]] },
        { q: 11, pool: [['drummer', 2], ['conductor', 2], ['flying_note', 3], ['late_student', 1]] },
        { q: 12, pool: [['conductor', 2], ['drummer', 2], ['flying_note', 3], ['student_f', 2]] }
      ],
      elite: { type: 'conductor', title: '광기의 지휘자', hp: 15, skills: ['tempo', 'drum', 'summon:flying_note,flying_note'] }
    },
    {
      key: 'hill', bg: 'bg_hill', short: '뒷동산', name: '뒷동산 벚꽃 광장 · 헬기장', site: 'HELIPAD', time: 999, boss: true, petals: true, tip: '최종 보스',
      sub: '구조 헬기 도착까지 60초! 3단계로 변하는 벚꽃 고목 타이탄을 쓰러뜨리고 탈출하라!',
      spawns: [[0.35, 0.62, 0.11], [0.58, 0.62, 0.11], [0.80, 0.64, 0.12], [0.20, 0.69, 0.15], [0.50, 0.68, 0.14]],
      bossSpawn: [0.5, 0.66, 0.15],
      sky: [[0.5, 0.1], [0.2, 0.15], [0.8, 0.12]],
      cams: [{ x: 0.5, y: 0.52, z: 1.0 }],
      waves: [{ q: 999, pool: [['bat_blood', 3], ['stairs_lurker', 2], ['sakura_student', 2], ['soccer_player', 1], ['librarian', 1], ['student_m', 2], ['kinball_brute', 1]] }]
    }
  ];
  const IDX = Object.fromEntries(STAGES.map((s, i) => [s.key, i]));
  // 7구간 경로: 3·5·6번째 구간은 갈림길
  const ROUTE = [['gate'], ['field'], ['gym', 'cafeteria'], ['bridge'], ['library', 'science'], ['stairs', 'music'], ['hill']].map((l) => l.map((k) => IDX[k]));
  const legOf = (idx) => ROUTE.findIndex((l) => l.includes(idx));

  const HORDE = [{ mult: 1.0, label: '표준' }, { mult: 1.4, label: '대군세' }, { mult: 1.8, label: '광란' }];
  const THEMES = {
    neon: { name: '청룡·홍련', l: '#22d3ee', r: '#fb7185', lc: '#ffffff', rc: '#ffffff' },
    sakura: { name: '벚꽃·황금', l: '#f472b6', r: '#fbbf24', lc: '#fff1f2', rc: '#fffbeb' },
    toxic: { name: '독성·자수정', l: '#a3e635', r: '#c084fc', lc: '#f7fee7', rc: '#faf5ff' }
  };
  // 2인 협동 색
  const PCOL = [{ main: '#22d3ee', core: '#ecfeff', name: '1P' }, { main: '#fb7185', core: '#fff1f2', name: '2P' }];
  return { SHEET, M, PROJ, STAGES, ROUTE, legOf, HORDE, THEMES, PCOL };
})();
