// Tumble Togs: screens, animation and input. The rules are in core.js, the drawing kit in art.js.
(function () {
  'use strict';
  const C = window.Core, A = window.Art, P = A.PAL, N = C.N;
  const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
  const QS = new URLSearchParams(location.search), DEBUG = QS.has('debug');

  const WORDS = window.WORDS; let T = WORDS.en;       // words.js

  // ---------- saved progress ----------
  const S = window.Platform.store, Platform = window.Platform, Sound = window.Sound;
  let save;
  const DAILY_AT = 2, FREE_AT = 2;                     // loads finished before these open
  const STAR_AT = [5000, 12000, 30000];                // daily stars
  const DAY = 86400000;
  let fakeNow = 0;                                     // tests only
  const nowMs = () => fakeNow || Date.now();
  const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);     // UTC, the same day for everybody
  const today = () => dayKey(nowMs());
  function readSave() {
    save = { load: S.get('load', 1), best: S.get('best', 0), seen: S.get('seen', 1), days: S.get('days', {}), paint: S.get('paint', 0),
      streak: S.get('streak', { last: '', n: 0, best: 0 }), muted: S.get('muted', false), runs: S.get('runs', {}),
      coins: S.get('coins', 20), packs: S.get('packs', { swap: 1, soap: 1, spin: 1 }), owned: S.get('owned', []), wins: S.get('wins', 0), gift: S.get('gift', { last: '', n: 0 }),
      jobs: S.get('jobs', { day: '', have: [0, 0, 0], paid: [false, false, false] }), ev: S.get('ev', { id: '', n: 0, got: 0 }), dares: S.get('dares', { day: '', beaten: [] }), met: S.get('met', false), invite: S.get('invite', { got: false, sent: '' }) };
  }
  function put(k) { S.set(k, save[k]); }
  function streakNow() {
    const s = save.streak; return s.last === today() || s.last === dayKey(nowMs() - DAY) ? s.n : 0;
  }
  function recordDaily(day, score) {
    const old = save.days[day] || 0; if (score > old) save.days[day] = score; else if (!old) save.days[day] = score;
    for (const k of Object.keys(save.days).sort().slice(0, -30)) delete save.days[k];
    put('days');
    const s = save.streak;
    if (day > s.last) {
      s.n = s.last && Date.parse(day) - Date.parse(s.last) === DAY ? s.n + 1 : 1;
      s.last = day; s.best = Math.max(s.best, s.n); put('streak');
    }
  }

  // ---------- buttons, the money of the game: earned by playing, spent on powers and looks, never sold ----------
  const POWERS = { swap: 8, spin: 15, soap: 20 }, POWERS_AT = 3;
  const GIFTS = [10, 15, 20, 25, 30, 40, 80];          // the ladder waits for the player: a missed day never resets it
  function gain(n) { save.coins = Math.max(0, save.coins + n); put('coins'); coinHop = 1; }
  const owns = (p) => (p.at !== undefined ? save.load > p.at : save.owned.includes(p.id));
  const giftReady = () => save.gift.last !== today();
  function takeGift() {
    if (!giftReady()) return;
    const i = save.gift.n % 7; gain(GIFTS[i]); if (i === 2 || i === 6) addPacks();
    save.gift = { last: today(), n: save.gift.n + 1 }; put('gift'); S.flush(); Sound.play('win'); Platform.happytime(); party();
  }
  function addPacks() { for (const k in POWERS) save.packs[k] = (save.packs[k] || 0) + 1; put('packs'); }
  // Three jobs a day, the same for everybody.
  function jobsToday() {
    const h = C.hashStr('jobs-' + today()), l = 2 + h % 4;
    return [{ k: 'make', l, n: [0, 0, 12, 8, 5, 3][l] }, (h >> 4) % 2 ? { k: 'lint', l: 0, n: 8 } : { k: 'scare', l: 0, n: 3 }, (h >> 6) % 2 ? { k: 'chain', l: 3, n: 3 } : { k: 'load', l: 0, n: 2 }];
  }
  function job(k, l, n) {
    if (save.jobs.day !== today()) save.jobs = { day: today(), have: [0, 0, 0], paid: [false, false, false] };
    jobsToday().forEach((j, i) => {
      if (j.k !== k || save.jobs.paid[i] || (k === 'make' && j.l !== l) || (k === 'chain' && l < j.l)) return;
      save.jobs.have[i] = Math.min(j.n, save.jobs.have[i] + n);
      if (save.jobs.have[i] >= j.n) { save.jobs.paid[i] = true; gain(15); say(T.jobDone + ' +15'); if (save.jobs.paid.every(Boolean)) addPacks(); }
      put('jobs');
    });
  }
  // Winter: from 15 December to 6 January, by the calendar and nothing else.
  const TRACK = [{ at: 30, coins: 30 }, { at: 90, packs: 1 }, { at: 200, look: 'ginger' }, { at: 380, coins: 100 }, { at: 600, look: 'party' }];
  function winter() { const d = new Date(nowMs()), m = d.getUTCMonth(), n = d.getUTCDate(); return m === 11 && n >= 15 ? d.getUTCFullYear() : m === 0 && n <= 6 ? d.getUTCFullYear() - 1 : 0; }
  function newYear() { const d = new Date(nowMs()), m = d.getUTCMonth(), n = d.getUTCDate(); return (m === 11 && n === 31) || (m === 0 && n <= 2); }
  function flakes(n) {
    const y = winter(); if (!y) return;
    if (save.ev.id !== 'w' + y) save.ev = { id: 'w' + y, n: 0, got: 0 };
    save.ev.n += n;
    while (save.ev.got < TRACK.length && save.ev.n >= TRACK[save.ev.got].at) {
      const p = TRACK[save.ev.got++];
      if (p.coins) { gain(p.coins); say(T.event + ' +' + p.coins); }
      if (p.packs) { addPacks(); say(T.event + ': ' + T.gift); }
      if (p.look) { if (!save.owned.includes(p.look)) save.owned.push(p.look); put('owned'); say(T.event + ': ' + T.paint); }
      Sound.play('win');
    }
    put('ev');
  }
  const evN = () => (save.ev.id === 'w' + winter() ? save.ev.n : 0);
  const starsFor = (score) => STAR_AT.filter((v) => score >= v).length;
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');

  // ---------- layout: tall phones, square windows, wide screens ----------
  let dpr = 1, scale = 1, W = 720, H = 1240, CX = 360, shape = 'tall', L = {};
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, window.innerWidth), ch = Math.max(1, window.innerHeight), ratio = cw / ch;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    shape = ratio < 0.85 ? 'tall' : ratio < 1.42 ? 'box' : 'wide';
    const need = { tall: [720, 1240], box: [920, 1010], wide: [1180, 820] }[shape];
    scale = Math.min(cw / need[0], ch / need[1]);
    W = cw / scale; H = ch / scale; CX = W / 2;
    const e = H - need[1];
    if (shape === 'tall') {
      const by = 682 + e * 0.5;
      L = { cell: 120, by, homeX: CX - 306, muteX: CX + 306, barY: 46 + Math.min(e * 0.12, 48), labelX: CX, labelY: 48 + Math.min(e * 0.12, 48),
        infoX: CX, infoY: 150 + e * 0.24, nextX: CX - 284, nextY: 160 + e * 0.24, dialX: CX + 284, dialY: 160 + e * 0.24, lad: { x: CX, y: by + 404 + Math.min(40, e * 0.08), cols: 8, dx: 84 }, pow: { x: CX, y: by + 500 + Math.min(110, e * 0.24), dx: 150, dy: 0 } };
    } else if (shape === 'box') {
      const by = 580 + e * 0.5;
      L = { cell: 112, by, homeX: CX - 405, muteX: CX + 405, barY: 80 + e * 0.2, labelX: CX, labelY: 26 + e * 0.2, infoX: CX, infoY: 98 + e * 0.2,
        nextX: CX - 270, nextY: 82 + e * 0.2, dialX: CX + 270, dialY: 82 + e * 0.2, lad: { x: CX, y: by + 378 + e * 0.1, cols: 8, dx: 84 }, pow: { x: CX + 400, y: by, dx: 0, dy: 118 } };
    } else {
      const by = H / 2 + 62, side = Math.min(W / 2 - 302, 420) / 2 + 302;
      L = { cell: 112, by, homeX: CX - side - 80, muteX: CX + side + 80, barY: 66, labelX: CX - side, labelY: H / 2 - 235, infoX: CX - side, infoY: H / 2 - 140,
        stack: true, nextX: CX + side, nextY: H / 2 - 160, dialX: CX + side, dialY: H / 2 + 70, lad: { x: CX - side, y: H / 2 + 215, cols: 4, dx: 66 }, pow: { x: CX + side, y: H / 2 + 230, dx: 98, dy: 0 } };
    }
    L.half = N * L.cell / 2 + 22; L.heldY = L.by - L.half - 77;
    A.clearCache(); wallCache = null;
  }
  let wallCache = null;
  window.addEventListener('resize', resize);
  const K = () => scale * dpr;

  // ---------- state ----------
  let ready = false, screen = 'menu';        // menu | play
  let panel = null;           // null | pause | won | over
  let G = null, mode = 'load';
  let toks = new Map();       // item id -> what is drawn
  let queue = [], step = null, stepT = 0;
  let col = 2, heldX = 2, aiming = false, aimed = false, pending = -1, idle = 0, hintCol = -1, deny = 0, heldPop = 1;
  let angle = 0, tilt = 0, turnFrom = 0, drumScale = 1, shake = 0;
  let parts = [], pops = [], flys = [], bubbles = [];
  let shownScore = 0, scoreTo = 0, chips = [], endT = -1, panelT = 0, unlock = null, isBest = false, time = 0, busy = false, spinShown = 0;
  let basket = 0, mult = 1, sinceBank = 0, lostN = 0, wonN = 0, wonStreak = 0, lostStreak = 0, doubled = false, boosting = false, coinHop = 0, says = [], sparks = [], beatT = 0, dark = 0, dare = null, dareDone = false, dareWait = false, meetT = 0;
  const say = (s) => { says.push({ s, t: 0 }); };
  function party() { for (let i = 0; i < 70; i++) sparks.push({ x: CX, y: H * 0.42, vx: rand(-620, 620), vy: rand(-900, 100), a: rand(0, 6), w: rand(-9, 9), z: rand(8, 17), life: rand(0.8, 1.7), color: A.ITEM_COLOR[1 + i % 7] }); }
  // Buttons won during a run are only in the basket. The longer they stay, the more they count, and a full drum takes them all.
  const multAt = (n) => (n >= 45 ? 3 : n >= 28 ? 2 : n >= 14 ? 1.5 : 1);
  function toBasket(n) { basket += n; coinHop = 1; }
  function bankIt() {
    if (!canBank() || step || queue.length) return;
    const n = Math.round(basket * mult); gain(n); say(T.safe + ' +' + n); basket = 0; sinceBank = 0; mult = 1; Sound.play('goal'); Platform.haptic('merge'); keepRun(); S.flush();
  }
  const canBank = () => mode === 'free' && basket > 0;
  const rand = (a, b) => a + Math.random() * (b - a);
  const cx = (c) => (c - (N - 1) / 2) * L.cell;        // drum coordinates, centre is 0,0

  function syncToks() {
    toks = new Map();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const x = G.g[r][c]; if (x) toks.set(x.id, { l: x.l, c, r, sq: 0, pop: 1 }); }
  }
  function cfgFor(m) {
    if (m === 'load') return C.loadConfig(save.load);
    if (m === 'daily') return C.openConfig('daily', C.hashStr('tumble-togs-' + today()), today());
    return C.openConfig('free', (Math.random() * 4294967296) | 0);
  }
  function begin(m, fresh) {
    Sound.calm();
    mode = m;
    const old = save.runs[m];
    const ok = !fresh && old && !old.over && !old.won && (m !== 'load' || old.cfg.n === save.load) && (m !== 'daily' || old.cfg.day === today());
    G = ok ? JSON.parse(JSON.stringify(old)) : C.create(cfgFor(m));
    queue = []; step = null; parts = []; pops = []; flys = []; pending = -1; endT = -1; panel = null; unlock = null; isBest = false;
    angle = 0; drumScale = 1; shake = 0; tilt = tiltFor(G.spin); spinShown = G.spin; col = 2; heldX = 2; idle = 0; heldPop = 0;
    basket = G.basket || 0; sinceBank = G.sinceBank || 0; mult = multAt(sinceBank); lostN = wonN = lostStreak = 0; doubled = false; boosting = false; dark = 0;
    dareDone = !!(dare && dare.m === m && G.score > dare.v);
    if (G.cfg.eat && !save.met) { save.met = true; put('met'); meetT = 4.2; Sound.tone('growl'); }
    shownScore = scoreTo = G.score; chips = G.goals.map((g) => ({ shown: g.have, bump: 0 }));
    syncToks(); think(); screen = 'play';
    keepRun(); if (ready) Platform.gameplayStart();     // the host must hear game_ready first
  }
  function keepRun() {
    // Not a copy per frame: only after a drop, and platform.js groups the writes.
    G.basket = basket; G.sinceBank = sinceBank;
    if (G.over || G.won) delete save.runs[mode]; else save.runs[mode] = JSON.parse(JSON.stringify(G));
    put('runs');
  }
  const tiltFor = (n) => (C.turnDir(G) * n * 0.021);

  // Best column for the hint hand: what one careful look would choose.
  function think() {
    let best = -1e9; hintCol = -1;
    for (let c = 0; c < N; c++) {
      if (C.landing(G, c) < 0) continue;
      const t = JSON.parse(JSON.stringify(G)); C.play(t, c);
      let v = (t.won ? 1e5 : 0) - C.count(t) * 50 + (t.score - G.score) - Math.abs(c - 2);
      t.goals.forEach((g, i) => { v += (g.have - G.goals[i].have) * 200; });
      if (v > best) { best = v; hintCol = c; }
    }
  }
  function hintOn() {
    if (panel || step || aiming || hintCol < 0) return false;
    if (mode === 'free' && save.load === 1) return G.i < 4 && idle > 0.35;
    if (mode !== 'load') return false;
    const n = G.cfg.n;
    if (n === 1 && G.i < 4) return idle > 0.35;
    if (n === 4 && G.i < 1) return idle > 0.35;
    return n <= 4 && idle > 6;
  }

  // ---------- playing a drop ----------
  function drop(c) {
    if (screen !== 'play' || panel || !G || G.won || G.over || busy) return;
    if (step || queue.length) { pending = c; return; }
    if (C.landing(G, c) < 0) { deny = 0.35; Sound.play('no'); return; }
    col = c;
    const seenTop = G.top, steps = C.play(G, c);
    if (!steps) return;
    if (G.top > seenTop && G.top > save.seen) { save.seen = G.top; put('seen'); }
    queue = steps; idle = 0; aimed = false; hintCol = -1; heldPop = 0; sinceBank++; mult = multAt(sinceBank); commit(); keepRun();
  }
  const powersOn = () => mode !== 'daily' && (mode === 'free' ? save.load > FREE_AT : G.cfg.n >= POWERS_AT);     // the daily is the same for everybody
  function power(kind) {
    if (!playing() || busy || step || queue.length) return;
    const free = (save.packs[kind] || 0) > 0;
    if (!free && save.coins < POWERS[kind]) { coinHop = 1; Sound.play('no'); return; }
    const steps = C.boost(G, kind); if (!steps) { Sound.play('no'); return; }
    if (free) { save.packs[kind]--; put('packs'); } else gain(-POWERS[kind]);
    idle = 0; hintCol = -1; Platform.haptic('merge');
    if (!steps.length) { heldPop = 0; keepRun(); think(); return; }
    boosting = true; queue = steps; commit(); keepRun();
  }

  const DUR = {
    drop: (s) => 0.1 + 0.035 * s.r, merge: () => 0.15, fall: (s) => 0.07 + 0.035 * Math.max(...s.moves.map((m) => m.d)),
    turn: () => 0.5, lift: () => 0.4, eat: () => 1.05, scared: () => 0.12,
  };
  const ease = (t) => t * t, smooth = (t) => t * t * (3 - 2 * t);

  function startStep(s) {
    stepT = 0; s.dur = DUR[s.t](s);
    if (s.t === 'drop') { toks.set(s.id, { l: s.l, c: s.c, r: -1.35, r0: -1.35, sq: 0, pop: 1 }); }
    if (s.t === 'fall') for (const m of s.moves) { const t = toks.get(m.id); if (t) { t.r0 = t.r; } }
    if (s.t === 'merge') for (const g of s.groups) for (const id of g.ids) { const t = toks.get(id); if (t) { t.r0 = t.r; t.c0 = t.c; t.front = true; } }
    if (s.t === 'turn') { turnFrom = tilt; Sound.play('turn'); }
    if (s.t === 'eat') { Sound.tone('growl'); s.bit = false; }
  }
  function moveStep(s, k) {
    if (s.t === 'drop') { const t = toks.get(s.id); t.r = t.r0 + (s.r - t.r0) * ease(k); t.sq = -0.12 * k; }
    if (s.t === 'fall') for (const m of s.moves) { const t = toks.get(m.id); if (t) t.r = t.r0 + (m.r - t.r0) * ease(k); }
    if (s.t === 'merge') for (const g of s.groups) for (const id of g.ids) { const t = toks.get(id); if (t && t.r0 !== undefined) { t.r = t.r0 + (g.r - t.r0) * ease(k); t.c = t.c0 + (g.c - t.c0) * ease(k); } }
    if (s.t === 'turn') { angle = turnFrom + (s.dir * Math.PI / 2 - turnFrom) * smooth(k); drumScale = 1 - 0.27 * Math.sin(Math.PI * k); }
    if (s.t === 'eat' && k > 0.55 && !s.bit) { s.bit = true; toks.delete(s.id); shake = 22; Sound.tone('crunch'); Platform.haptic('lose'); snips(cx(s.c), cx(s.r), A.ITEM_COLOR[s.l], 22, 520); pops.push({ x: 0, y: L.cell * 1.55, t: 0, s: T.chomp, z: 66, big: 1 }); }
    if (s.t === 'lift') for (const o of s.out) { const t = toks.get(o.id); if (t) { t.r = o.r - ease(k) * 7; t.front = true; } }
  }
  function endStep(s) {
    if (s.t === 'drop') { const t = toks.get(s.id); t.r = s.r; t.sq = 0.28; Sound.play('drop'); Platform.haptic('drop'); }
    if (s.t === 'fall') { for (const m of s.moves) { const t = toks.get(m.id); if (t) { t.r = m.r; t.sq = 0.1 + 0.05 * m.d; } } Sound.play('drop', 0.9); }
    if (s.t === 'lift') { for (const o of s.out) toks.delete(o.id); Sound.play('goal'); }
    if (s.t === 'eat') { toks.delete(s.id); toks.set(s.lint, { l: 0, c: s.c, r: s.r, sq: 0, pop: 0 }); puff(cx(s.c), cx(s.r)); }
    if (s.t === 'scared') { pops.push({ x: 0, y: L.cell * 1.2, t: 0, s: T.scared, z: 38, big: 1 }); toBasket(2); job('scare', 0, 1); }
    if (s.t === 'turn') {
      for (const t of toks.values()) { const r = t.r, c = t.c; if (s.dir > 0) { t.r = c; t.c = N - 1 - r; } else { t.r = N - 1 - c; t.c = r; } }
      angle = 0; tilt = 0; drumScale = 1; shake = 5;
    }
    if (s.t === 'merge') {
      for (const g of s.groups) {
        for (const id of g.ids) toks.delete(id);
        if (g.made) toks.set(g.made, { l: g.l + 1, c: g.c, r: g.r, sq: 0, pop: 0 });
        const x = cx(g.c), y = cx(g.r), color = A.ITEM_COLOR[Math.min(8, g.l + 1)];
        snips(x, y, color, 10 + g.ids.length * 3, 330);
        for (const q of g.lint) { toks.delete(q.id); puff(cx(q.c), cx(q.r)); fly(0, cx(q.c), cx(q.r), 'lint'); }
        for (const q of g.swept) { toks.delete(q.id); snips(cx(q.c), cx(q.r), P.CREAM, 10, 420); }
        if (g.lint.length) { Sound.play('lint'); job('lint', 0, g.lint.length); }
        if (g.made) job('make', g.l + 1, 1);
        flakes(s.chain); if (g.l === C.TOP) toBasket(10);
        if (g.made) fly(g.l + 1, x, y, 'make');
        if (mode !== 'load') pops.push({ x, y: y + 6 - s.chain * 34, t: 0, s: '+' + fmt(g.pts), z: 26 + Math.min(18, s.chain * 5) });
        if (g.l === C.TOP) { pops.push({ x: 0, y: -40, t: -0.1, s: T.fresh, z: 74, big: 1 }); shake = 16; Sound.play('fresh'); Platform.happytime(); for (let i = 0; i < 30; i++) snips(x, y, A.ITEM_COLOR[1 + i % 7], 2, 700); }
      }
      if (s.chain > 1) { if (s.chain > 2) { toBasket(s.chain - 1); job('chain', s.chain, 1); } else toBasket(1);
        pops.push({ x: 0, y: -L.cell * 1.6, t: 0, s: T.chain + ' X' + s.chain, z: 40 + Math.min(20, s.chain * 4), big: 1 });
        fly(-1, 0, -L.cell * 1.6, 'chain', s.chain);
      }
      scoreTo += s.pts;
      if (dare && !dareDone && dare.m === mode && scoreTo > dare.v) beatDare();
      shake = Math.max(shake, Math.min(10, 2 + s.chain * 2));
      Sound.play('merge', Math.pow(2, Math.min(12, (s.chain - 1) * 2 + s.groups[0].l) / 12)); Platform.haptic('merge');
    }
  }
  // A finished item flies up to the goal it counts for.
  function fly(l, x, y, kind, chain) {
    G.goals.forEach((g, i) => {
      if (g.k !== kind || chips[i].shown + flys.filter((f) => f.i === i).length >= g.n) return;
      if (kind === 'make' && g.l !== l) return;
      if (kind === 'chain' && chain !== g.l) return;
      flys.push({ i, l, x: CX + x, y: L.by + y, x0: CX + x, y0: L.by + y, t: 0 });
    });
  }
  function snips(x, y, color, n, v) {
    for (let i = 0; i < n && parts.length < 260; i++) { const a = rand(0, 6.28), s = rand(v * 0.3, v); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, a, w: rand(-9, 9), z: rand(6, 13), life: rand(0.4, 0.8), color, k: 0 }); }
  }
  function puff(x, y) { for (let i = 0; i < 9; i++) { const a = rand(0, 6.28), s = rand(30, 150); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a, w: 0, z: rand(9, 20), life: rand(0.35, 0.65), color: P.LINT, k: 1 }); } }

  // Sending a challenge pays once a day; a new player who comes through one starts with a gift.
  const SEND_PAY = 10, WELCOME_PAY = 15, sendPays = () => save.invite.sent !== today();
  Platform.onCopied = () => say(T.copied);
  function sendDare() {
    Promise.resolve(Platform.share(dareText(), dareParam())).then((ok) => { if (ok !== false) paySend(); });   // hosts that cannot tell count as sent
  }
  function paySend() {
    if (!sendPays()) return;
    save.invite.sent = today(); put('invite'); gain(SEND_PAY); say('+' + SEND_PAY); Sound.play('fresh');
  }
  function welcome() {
    if (dare && save.load === 1) say(T.friend + ' ' + fmt(dare.v));   // a first visit starts in load 1: the sheet with the score comes later
    if (!dare || save.invite.got || save.load > 1 || save.best) return;
    save.invite.got = true; put('invite'); gain(WELCOME_PAY); say(T.friendGift + ' +' + WELCOME_PAY);
  }
  function beatDare() {
    dareDone = true; pops.push({ x: 0, y: 0, t: -0.2, s: T.youWin, z: 60, big: 1 }); Sound.play('fresh'); party();
    if (save.dares.day === today() || save.dares.beaten.includes(dare.v)) return;           // one prize a day, one per challenge
    save.dares = { day: today(), beaten: save.dares.beaten.concat(dare.v).slice(-40) }; put('dares'); gain(25); say(T.youWin + ' +25');
  }
  function settled() {
    boosting = false;
    // All animation for this drop is over.
    chips.forEach((c, i) => { c.want = G.goals[i].have; });
    scoreTo = G.score; tilt = tiltFor(G.spin); spinShown = G.spin;
    if (G.won || G.over) { endT = G.won ? 0.55 : 0.75; Platform.gameplayStop(); if (G.won) { for (let i = 0; i < 9; i++) snips(cx(i % 5), cx(i % 4), A.ITEM_COLOR[1 + i % 7], 7, 620); } return; }
    think();
    if (pending >= 0) { const c = pending; pending = -1; drop(c); }
  }
  // Results are stored the moment they are decided, so closing the page during the ending loses nothing.
  function commit() {
    if (G.won && G.cfg.n === save.load) {
      save.load++; put('load'); save.wins++; put('wins'); wonStreak = save.wins;
      wonN = 5 + Math.min(10, Math.floor(G.cfg.n / 5)) + Math.min(5, save.wins - 1) * 2; gain(wonN); job('load', 0, 1);
    }
    if (!G.over) return;
    if (mode === 'load') { lostStreak = save.wins; save.wins = 0; put('wins'); }
    if (mode === 'daily') { const old = save.days[G.cfg.day] || 0; wonN = Math.max(0, starsFor(G.score) - (old ? starsFor(old) : 0)) * 8 + (old ? 0 : 10); if (wonN) gain(wonN); }
    if (mode === 'free') { isBest = G.score > save.best; if (isBest) { save.best = G.score; put('best'); } }
    if (mode === 'daily') { isBest = G.score > (save.days[G.cfg.day] || 0); recordDaily(G.cfg.day, G.score); }
  }
  function finishRun() {
    panelT = 0;
    if (G.won) { gain(basket); wonN += basket; basket = 0; } else if (mode === 'daily') { gain(basket); wonN += basket; basket = 0; } else { lostN = Math.round(basket * mult); }
    if (G.won) {
      const n = G.cfg.n;
      const paint = A.PAINTS.findIndex((p) => p.at === n);
      unlock = n === DAILY_AT ? { s: T.daily + ' + ' + T.free } : paint > 0 ? { s: T.paint, paint } : null;
      if (paint > 0) { save.paint = paint; put('paint'); }
      panel = 'won'; Sound.play('win'); Platform.happytime();
    } else {
      panel = 'over'; Sound.play('lose'); Platform.haptic('lose');
    }
    S.flush();
  }

  // ---------- between runs, ads ----------
  function withAd(show, then) {
    if (busy) return;
    busy = true; Sound.hold('ad', true);
    const end = (ok) => { busy = false; Sound.hold('ad', false); last = performance.now(); then(ok); };
    show().then(end, () => end(false));
  }
  const FIRST_AD = 90000;   // ms after opening: a new player gets time to like the game first
  function between(next) { if (Platform.interstitial && performance.now() > FIRST_AD) withAd(Platform.interstitial, next); else next(); }
  function rescue() {
    if (!canRescue()) return;
    withAd(Platform.rewarded, (ok) => {
      if (!ok || !G.over || G.rescued) return;
      const steps = C.rescue(G); if (!steps) return;
      Sound.calm(); panel = null; endT = -1; queue = steps; lostN = 0; if (mode === 'load' && lostStreak) { save.wins = lostStreak; put('wins'); lostStreak = 0; } commit(); keepRun(); Platform.gameplayStart();
    });
  }
  function canRescue() { return !!(G && G.over && !G.rescued && Platform.rewardedAvailable); }
  function goHome() { if (screen === 'play' && !panel) Platform.gameplayStop(); panel = null; screen = 'menu'; S.flush(); }
  function openPause() { if (screen !== 'play' || panel || endT >= 0) return; panel = 'pause'; panelT = 0; Platform.gameplayStop(); S.flush(); }
  function closePause() { panel = null; Platform.gameplayStart(); }

  // ---------- update ----------
  function update(dt) {
    time += dt; panelT += dt; deny = Math.max(0, deny - dt); shake = Math.max(0, shake - dt * 45);
    if (bubbles.length < 12 && Math.random() < dt * 1.2) bubbles.push({ x: rand(0, 1), y: 1.05, r: rand(8, 26), v: rand(0.03, 0.08), p: rand(0, 6) });
    for (const b of bubbles) b.y -= b.v * dt; bubbles = bubbles.filter((b) => b.y > -0.08);
    for (const q of parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.95; q.vy = q.k ? q.vy * 0.93 : q.vy * 0.97 + 900 * dt; q.a += q.w * dt; q.life -= dt; }
    parts = parts.filter((q) => q.life > 0);
    for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 0.95);
    coinHop = Math.max(0, coinHop - dt * 3); meetT = Math.max(0, meetT - (panel ? 0 : dt));
    if (says.length) { says[0].t += dt; if (says[0].t > 1.9) says.shift(); }
    for (const q of sparks) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.985; q.vy += 900 * dt; q.a += q.w * dt; q.life -= dt; } sparks = sparks.filter((q) => q.life > 0);
    if (screen !== 'play' || panel === 'pause') return;
    // Fear follows the danger: the monster's courage, a nearly full drum, the last drops.
    const f = panel || endT >= 0 ? 0 : fear(); dark += (f - dark) * Math.min(1, dt * 3);
    beatT -= dt; if (f > 0.35 && beatT <= 0) { Sound.tone('beat'); beatT = 1.15 - 0.6 * f; }

    let left = dt;
    while (left > 0) {
      if (!step) {
        if (!queue.length) break;
        step = queue.shift(); startStep(step);
      }
      const need = step.dur - stepT;
      if (left < need) { stepT += left; left = 0; moveStep(step, stepT / step.dur); }
      else { left -= need; moveStep(step, 1); endStep(step); step = null; if (!queue.length) settled(); }
    }
    if (!step) idle += dt;
    heldPop = Math.min(1, heldPop + dt * 6);
    heldX += (col - heldX) * Math.min(1, dt * 22);
    for (const t of toks.values()) { t.sq *= Math.pow(0.0006, dt); if (t.pop < 1) t.pop = Math.min(1, t.pop + dt * 4.5); }
    shownScore += (scoreTo - shownScore) * Math.min(1, dt * 9); if (Math.abs(scoreTo - shownScore) < 1) shownScore = scoreTo;
    for (const f of flys) {
      f.t += dt * 2.2; const e = smooth(Math.min(1, f.t)), to = chipPos(f.i);
      f.x = f.x0 + (to.x - f.x0) * e; f.y = f.y0 + (to.y - f.y0) * e - Math.sin(e * Math.PI) * 60;
      if (f.t >= 1) { const c = chips[f.i], g = G.goals[f.i]; if (c.shown < g.have) { c.shown++; c.bump = 1; if (c.shown === g.n) Sound.play('goal'); } }
    }
    flys = flys.filter((f) => f.t < 1);
    for (const c of chips) { c.bump = Math.max(0, c.bump - dt * 4); if (!step && !queue.length && !flys.length && c.want !== undefined) c.shown = c.want; }
    if (endT >= 0 && !panel && !flys.length) { endT -= dt; if (endT < 0) finishRun(); }
  }

  const courage = () => (G && G.cfg.eat ? (G.hungry || 0) / C.HUNGER : 0);
  function fear() {
    const l = C.left(G), a = G.cfg.eat && G.hungry >= C.WARN ? 0.45 + 0.4 * (G.hungry - C.WARN + 1) / (C.HUNGER - C.WARN) : 0, b = Math.max(0, C.count(G) - 17) / 7, c = l >= 0 && l <= 5 ? 0.8 - l * 0.1 : 0;
    return Math.min(1, Math.max(a, b, c));
  }

  // ---------- drawing helpers ----------
  let btns = [], pressed = null, focusBtn = 0;
  function fit(s, x, y, z, w, color, weight) { A.fitText(ctx, s, x, y, z, w, color || P.INK, 'center', weight || 1.3); }
  function text(s, x, y, z, color, align, weight) { A.text(ctx, s, x, y, z, color || P.INK, align, weight); }
  function box(x, y, w, h, r, fill, line) { const p = A.rr(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(p); if (line) { ctx.strokeStyle = P.INK; ctx.lineWidth = line; ctx.stroke(p); } return p; }
  // Every button is a felt label with a stitched edge.
  function button(id, x, y, w, h, fill, fn, paint) {
    const down = pressed === id, o = down ? 6 : 0, r = Math.min(30, h / 2.4);
    if (!busy) btns.push({ id, x: x - w / 2, y: y - h / 2, w, h: h + 8, fn });
    box(x - w / 2, y - h / 2 + 9, w, h, r, P.INK, 6);
    const p = box(x - w / 2, y - h / 2 + o, w, h, r, fill, 6); void p;
    ctx.save(); ctx.strokeStyle = 'rgba(255,244,220,.85)'; ctx.lineWidth = 3; ctx.setLineDash([11, 9]); ctx.stroke(A.rr(x - w / 2 + 11, y - h / 2 + o + 11, w - 22, h - 22, Math.max(6, r - 9))); ctx.restore();
    ctx.save(); ctx.translate(x, y + o); paint(); ctx.restore();
  }
  function round(id, x, y, name, fn) {
    if (!busy) btns.push({ id, x: x - 44, y: y - 44, w: 88, h: 88, fn });
    const o = pressed === id ? 4 : 0;
    box(x - 36, y - 30, 72, 72, 24, P.INK, 0); box(x - 36, y - 36 + o, 72, 72, 24, P.CREAM, 5); A.icon(ctx, name, x, y + o, 21, P.INK, 0.24);
  }
  function wall() {
    const pt = A.PAINTS[save.paint];
    ctx.fillStyle = pt.wall; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = pt.tile; const z = 92, ox = (CX % (z * 2)) - z * 2, n = Math.ceil(W / z) + 4;
    pattern(pt.pat, 0, 0, W, H, z, ox, n);
    if (winter()) snow();
    for (const b of bubbles) { const x = b.x * W + Math.sin(time + b.p) * 14, y = b.y * H; ctx.strokeStyle = P.CREAM; ctx.globalAlpha = 0.75; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, b.r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, b.r * 0.6, 3.5, 4.5); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  function pattern(kind, x0, y0, w, h, z, ox, n) {
    if (!kind) { for (let y = 0, j = 0; y < h; y += z, j++) for (let i = j % 2; i < n; i += 2) ctx.fillRect(x0 + ox + i * z, y0 + y, z, z); return; }
    for (let y = 0, j = 0; y < h + z; y += z, j++) for (let i = 0; i < n; i++) {
      const x = x0 + ox + i * z + (j % 2) * z / 2, yy = y0 + y + z / 2, q = z * 0.2;
      if (kind === 'dots') { ctx.beginPath(); ctx.arc(x, yy, q, 0, 7); ctx.fill(); }
      else if (kind === 'hearts') { A.heart(ctx, x, yy, q); ctx.fill(); }
      else if (kind === 'stars') { A.star(ctx, x, yy, q * ((i + j) % 3 ? 0.6 : 1.1)); ctx.fill(); }
      else if (kind === 'candy') { if (j % 2 === 0) ctx.fillRect(x0 + ox + i * z, y0 + y, z * 0.45, z * 2); }
      else if (kind === 'snow') { ctx.beginPath(); ctx.arc(x, yy, q * ((i + j) % 2 ? 0.45 : 0.8), 0, 7); ctx.fill(); }
      else { ctx.save(); ctx.translate(x, yy); ctx.rotate(i * 1.7 + j); ctx.fillStyle = A.ITEM_COLOR[1 + (i + j * 3) % 7]; ctx.fillRect(-q * 0.7, -q * 0.35, q * 1.4, q * 0.7); ctx.restore(); }
    }
  }
  function snow() {
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = 'rgba(90,140,190,.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 46; i++) { const v = 0.035 + (i * 37 % 11) * 0.005, y = ((time * v + i * 0.618) % 1.06 - 0.03) * H, x = ((i * 0.377) % 1) * W + Math.sin(time * 0.8 + i) * 22; ctx.beginPath(); ctx.arc(x, y, 4 + (i * 13 % 7), 0, 7); ctx.fill(); ctx.stroke(); }
  }
  function lights(x0, x1, y, sag) {
    ctx.strokeStyle = P.INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y); ctx.stroke();
    const n = Math.round((x1 - x0) / 62);
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = x0 + (x1 - x0) * u, yy = y + 4 * sag * u * (1 - u), on = Math.sin(time * 3 + i * 2.1) > -0.35, c = [P.CORAL, P.MUSTARD, P.TEAL, P.SKY][i % 4];
      if (on) { ctx.fillStyle = c; ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.arc(x, yy + 13, 23, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
      ctx.fillStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, yy + 13, 9, 12, 0, 0, 7); ctx.globalAlpha = on ? 1 : 0.55; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
    }
  }
  function fireworks() {
    for (let k = 0; k < 4; k++) {
      const p = time * 0.55 + k * 0.27, u = p % 1, id = Math.floor(p) * 7 + k * 3, x = W * (0.12 + 0.76 * ((id * 0.618) % 1)), y = H * (0.08 + 0.24 * ((id * 0.377) % 1)), c = A.ITEM_COLOR[1 + id % 7];
      ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.globalAlpha = 1 - u; ctx.lineWidth = 7;
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, q = 26 + 150 * Math.sqrt(u); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * q * 0.72, y + Math.sin(a) * q * 0.72 + u * u * 40); ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q + u * u * 40); ctx.stroke(); }
    } ctx.globalAlpha = 1;
  }
  function purse(x, y, n) {
    const w = 62 + A.textWidth(fmt(n), 26) + 22, b = 1 + coinHop * 0.12; ctx.save(); ctx.translate(x, y); ctx.scale(b, b);
    box(0, -27, w, 54, 27, P.CREAM, 5); A.coin(ctx, 31, 0, 19); text(fmt(n), 58, 0, 26, P.INK, 'left', 1.35); ctx.restore(); return w;
  }
  // Short messages slide in at the top.
  function drawSays() {
    if (!says.length) return; const m = says[0], k = smooth(n01(m.t * 5)) * smooth(n01((1.9 - m.t) * 5)), w = Math.min(W - 40, A.textWidth(m.s, 30) + 90);
    ctx.save(); ctx.translate(CX, -50 + 108 * k); box(-w / 2, -34, w, 74, 34, P.INK, 0); box(-w / 2, -40, w, 74, 34, P.TEAL, 5); fit(m.s, 0, -3, 30, w - 50, P.CREAM, 1.4); ctx.restore();
  }
  function drawSparks() { for (const q of sparks) { ctx.globalAlpha = Math.min(1, q.life * 2); ctx.fillStyle = q.color; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a); ctx.fillRect(-q.z / 2, -q.z / 3, q.z, q.z * 0.66); ctx.restore(); } ctx.globalAlpha = 1; }
  function chipPos(i) {
    const n = G.goals.length;
    return L.stack ? { x: L.infoX, y: L.infoY + i * 112 } : { x: L.infoX + (i - (n - 1) / 2) * 184, y: L.infoY };
  }
  function drawChip(i) {
    const g = G.goals[i], c = chips[i], p = chipPos(i), ok = c.shown >= g.n, b = 1 + c.bump * 0.14;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(b, b);
    box(-84, -44, 168, 88, 26, ok ? P.LEAF : P.CREAM, 5);
    if (g.k === 'chain') { text('X' + g.l, -40, 0, 32, P.CORAL, 'center', 1.5); A.star(ctx, -40, -28, 9); ctx.fillStyle = P.MUSTARD; ctx.fill(); A.star(ctx, -62, -18, 7); ctx.fill(); A.star(ctx, -18, -18, 7); ctx.fill(); }
    else A.item(ctx, g.l, -44, 0, 29, K());
    if (ok) A.icon(ctx, 'check', 36, 0, 24, P.INK, 0.3); else A.fitText(ctx, c.shown + '/' + g.n, 34, 0, 30, 82, P.INK, 'center', 1.2);
    ctx.restore();
  }

  function drawHud() {
    round('home', L.homeX, L.barY, 'home', openPause);
    round('mute', L.muteX, L.barY, save.muted ? 'mute' : 'sound', toggleMute);
    if (mode === 'load') {
      const l = C.left(G), z = shape === 'box' ? 22 : 30;
      if (shape === 'box') fit(T.load + ' ' + G.cfg.n + (l >= 0 ? '  -  ' + T.drops + ' ' + l : ''), L.labelX, L.labelY, z, 420, l >= 0 && l <= 5 ? P.CORAL : P.INK);
      else fit(T.load + ' ' + G.cfg.n, L.labelX, L.labelY - (l >= 0 ? z * (L.stack ? 0.85 : 0.36) : 0), z, L.stack ? 250 : 380);
      if (l >= 0 && shape !== 'box') { const hot = l <= 5; fit(T.drops + ' ' + l, L.labelX, L.labelY + z * (L.stack ? 0.4 : 0.98), z * (hot ? 0.95 + 0.08 * Math.sin(time * 9) : 0.78), L.stack ? 250 : 380, hot ? P.CORAL : P.PLUM, 1.5); }
      G.goals.forEach((g, i) => drawChip(i));
    } else {
      const b = mode === 'free' ? save.best : save.days[G.cfg.day] || 0;
      if (dare && dare.m === mode && !dareDone) fit(T.beat + ' ' + fmt(dare.v), L.labelX, L.labelY, shape === 'box' ? 22 : 28, L.stack ? 250 : 440, P.CORAL, 1.45);
      else A.fitText(ctx, mode === 'daily' ? T.daily + (b ? ' - ' + T.best + ' ' + fmt(b) : '') : b ? T.best + ' ' + fmt(b) : T.free, L.labelX, L.labelY, shape === 'box' ? 22 : 26, L.stack ? 250 : 440, P.INK, 'center', 1.2);
      A.fitText(ctx, fmt(shownScore), L.infoX, L.infoY - (mode === 'daily' ? 10 : 0), 58, L.stack ? 250 : 330, P.INK, 'center', 1.35);
      if (mode === 'daily') for (let i = 0; i < 3; i++) starAt(L.infoX + (i - 1) * 38, L.infoY + 50, 14, shownScore >= STAR_AT[i]);
    }
    // next item, waiting in the basket
    const small = shape === 'wide' ? 1 : 0.88;
    ctx.save(); ctx.translate(L.nextX, L.nextY); ctx.scale(small, small);
    box(-58, -62, 116, 124, 26, P.CREAM, 5); fit(T.next, 0, -40, 17, 96); A.item(ctx, C.next(G), 0, 14, 35, K()); ctx.restore();
    drawDial(small); drawPowers();
    // the wardrobe: what merges into what
    const d = L.lad, rows = Math.ceil(8 / d.cols);
    box(d.x - d.cols * d.dx / 2 - 6, d.y - 40, d.cols * d.dx + 12, rows * 74 + 6, 26, 'rgba(255,244,220,.55)', 0);
    for (let l = 1; l <= 8; l++) {
      const i = l - 1, x = d.x + ((i % d.cols) - (d.cols - 1) / 2) * d.dx, y = d.y + Math.floor(i / d.cols) * 74, known = l <= Math.max(save.seen, G.top);
      ctx.globalAlpha = known ? 1 : 0.22; A.item(ctx, l, x, y, d.dx > 70 ? 28 : 25, K(), 1, 1, !known); ctx.globalAlpha = 1;
      if ((i + 1) % d.cols) { A.icon(ctx, 'next', x + d.dx / 2, y, 8, P.INK, 0.5); }
    }
  }
  function drawPowers() {
    const p = L.pow, wide = shape === 'wide', slots = powersOn() ? ['swap', 'spin', 'soap'] : [], bag = mode === 'free';
    if (!powersOn() && !bag) return;
    const tall = shape === 'tall', shift = tall ? (bag ? -118 : -74) : 0;
    slots.forEach((k, i) => {
      const x = p.x + shift + (i - 1) * (tall ? 122 : p.dx), y = p.y + (i - 1) * p.dy, n = save.packs[k] || 0, can = n > 0 || save.coins >= POWERS[k], o = pressed === 'p-' + k ? 4 : 0;
      if (!busy) btns.push({ id: 'p-' + k, x: x - 50, y: y - 46, w: 100, h: 104, fn: () => power(k), quiet: true });
      box(x - 40, y - 34, 80, 80, 26, P.INK, 0); ctx.globalAlpha = can ? 1 : 0.6; box(x - 40, y - 41 + o, 80, 80, 26, { swap: P.SKY, spin: P.MUSTARD, soap: P.ROSE }[k], 5); A.icon(ctx, k, x, y - 8 + o, 21, P.INK, 0.22); ctx.globalAlpha = 1;
      box(x - 32, y + 20, 64, 32, 16, n ? P.LEAF : P.CREAM, 4);
      if (n) text('X' + n, x, y + 36, 15, P.INK, 'center', 1.5); else { A.coin(ctx, x - 15, y + 36, 10); text(String(POWERS[k]), x + 12, y + 36, 15, P.INK, 'center', 1.5); }
    });
    if (!bag) { if (powersOn()) purse(L.stack ? L.dialX - 60 : tall ? CX + 122 : L.pow.x - 62, L.stack ? p.y + 95 : tall ? p.y : p.y + 212, save.coins); return; }
    // the basket: everything in it is lost when the drum is full
    const x = tall ? (slots.length ? CX + 190 : CX) : p.x, y = tall ? p.y : wide ? p.y + 116 : p.y + 236, w = tall ? 256 : wide ? 250 : 116, h = tall ? 92 : wide ? 74 : 96, on = canBank(), hot = basket * mult >= 20 && dark > 0.35, z = 1 + coinHop * 0.06 + (hot ? 0.03 * Math.sin(time * 10) : 0), v = fmt(Math.round(basket * mult));
    if (!busy) btns.push({ id: 'bank', x: x - w / 2, y: y - h / 2, w, h: h + 8, fn: bankIt, quiet: true });
    ctx.save(); ctx.translate(x, y); ctx.scale(z, z); const o = pressed === 'bank' ? 5 : 0;
    box(-w / 2, -h / 2 + 8, w, h, 28, P.INK, 0); box(-w / 2, -h / 2 + o, w, h, 28, on ? hot ? P.CORAL : P.TEAL : P.CREAM, 5); const ink = on ? P.CREAM : P.INK;
    if (shape === 'box') { A.icon(ctx, 'bag', -26, -20 + o, 17, ink, 0.24); fit(v, 20, -20 + o, 26, 52, ink, 1.4); fit(on ? T.bank : T.basket, 0, 24 + o, 15, 98, ink, 1.4); }
    else {
      A.icon(ctx, 'bag', -w / 2 + 40, o, 24, ink, 0.22); fit(v, 2, -15 + o, 32, 90, ink, 1.4); fit(on ? T.bank : T.basket, 14, 23 + o, 16, 138, ink, 1.4);
      if (mult > 1) { box(w / 2 - 72, -h / 2 - 12 + o, 74, 40, 18, P.MUSTARD, 4); text('X' + mult, w / 2 - 35, -h / 2 + 8 + o, 19, P.INK, 'center', 1.5); }
    }
    ctx.restore();
  }
  function starAt(x, y, r, on) { A.star(ctx, x, y, r); ctx.fillStyle = on ? P.MUSTARD : 'rgba(44,36,70,.18)'; ctx.fill(); if (on) { ctx.strokeStyle = P.INK; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.stroke(); } }
  // Dial: how many drops until the drum turns, and which way.
  function drawDial(small) {
    const n = G.cfg.turn, turning = step && step.t === 'turn', used = turning ? n : spinShown + (queue.length || step ? 1 : 0), dir = turning ? step.dir : C.turnDir(G);
    const near = !turning && used === n - 1 && !step, pulse = near ? 1 + 0.07 * Math.sin(time * 9) : 1;
    ctx.save(); ctx.translate(L.dialX, L.dialY); ctx.scale(small * pulse, small * pulse);
    ctx.fillStyle = P.CREAM; ctx.strokeStyle = P.INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 60, 0, 7); ctx.fill(); ctx.stroke();
    ctx.lineCap = 'butt';
    for (let i = 0; i < n; i++) {
      const g = 0.16, a = -Math.PI / 2 + dir * (i / n * Math.PI * 2 + g), b = -Math.PI / 2 + dir * ((i + 1) / n * Math.PI * 2 - g);
      ctx.strokeStyle = i < used ? (near ? P.CORAL : P.TEAL) : 'rgba(44,36,70,.16)'; ctx.lineWidth = 13; ctx.beginPath(); ctx.arc(0, 0, 45, a, b, dir < 0); ctx.stroke();
    }
    ctx.scale(dir, 1); ctx.rotate(turning ? stepT / step.dur * Math.PI / 2 : 0); A.icon(ctx, 'spin', 0, 0, 25, P.INK, 0.2); ctx.restore();
  }

  function drawDrum() {
    const pt = A.PAINTS[save.paint], h = L.half, x0 = CX, y0 = L.by, danger = C.count(G) >= 20 && !panel;
    // machine front, with the dark well behind the drum
    box(x0 - h - 18, y0 - h - 8, (h + 18) * 2, (h + 18) * 2, 60, P.INK, 6); box(x0 - h - 18, y0 - h - 18, (h + 18) * 2, (h + 18) * 2, 60, pt.body, 6);
    ctx.fillStyle = P.INK; ctx.beginPath(); ctx.arc(x0, y0, h + 2, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(x0 + (shake ? rand(-shake, shake) * 0.5 : 0), y0 + (shake ? rand(-shake, shake) * 0.5 : 0));
    ctx.rotate(angle || tilt); ctx.scale(drumScale, drumScale);
    box(-h, -h, h * 2, h * 2, 44, danger && Math.sin(time * 7) > 0 ? '#C93A33' : pt.rim, 6);
    const q = N * L.cell / 2 + 4; const inner = box(-q, -q, q * 2, q * 2, 28, '#3D3560', 5);
    ctx.save(); ctx.clip(inner);
    // chosen column and holes of the drum
    const live = screen === 'play' && !panel && endT < 0 && !(step && step.t === 'turn');
    if (live) { ctx.fillStyle = deny ? 'rgba(238,99,82,.35)' : 'rgba(255,244,220,.13)'; ctx.fillRect(cx(col) - L.cell / 2, -q, L.cell, q * 2); }
    // two eyes in the dark at the back of the drum
    const c = courage(), wake = step && step.t === 'eat' ? 1 : c;
    if (G.cfg.eat && (wake > 0.15 || meetT > 0)) { ctx.save(); ctx.rotate(-(angle || tilt)); const b = Math.sin(time * 1.3) > 0.985 ? 0.9 : 0; ctx.globalAlpha = Math.min(1, 0.25 + wake); A.eyes(ctx, 0, -L.cell * 0.9, L.cell * (0.36 + 0.26 * wake), Math.max(wake, meetT > 0 ? 0.6 : 0), Math.max(-1, Math.min(1, (col - 2) / 2)), b); ctx.restore(); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#2C2446'; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { ctx.beginPath(); ctx.arc((i - N / 2) * L.cell, (j - N / 2) * L.cell, 7, 0, 7); ctx.fill(); }
    ctx.restore();
    // rim screws, one marked, so the turn can be followed by eye
    for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * Math.PI / 2); ctx.fillStyle = i ? P.CREAM : P.MUSTARD; ctx.strokeStyle = P.INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-h + 15, -h + 15, i ? 6 : 9, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }

    // where the held item would land, and what it would join
    let joins = null; const cur = C.current(G), idleNow = live && !step && !queue.length;
    if (idleNow) {
      const r = C.landing(G, col);
      if (r >= 0) {
        joins = new Set(); if (cur) for (const [a, b] of [[r + 1, col], [r, col - 1], [r, col + 1]]) { const y = G.g[a] && G.g[a][b]; if (y && y.l === cur) joins.add(y.id); }
        ctx.globalAlpha = joins.size ? 0.5 : 0.28; A.item(ctx, cur, cx(col), cx(r), L.cell * 0.41, K()); ctx.globalAlpha = 1;
      }
    }
    const hunted = G.cfg.eat && !panel && endT < 0 && (G.hungry || 0) >= C.WARN && idleNow ? C.prey(G) : null;
    const list = [...toks.entries()].sort((a, b) => (a[1].front ? 1 : 0) - (b[1].front ? 1 : 0));
    for (const [id, t] of list) {
      const p = t.pop < 1 ? 1 + Math.sin(t.pop * Math.PI) * 0.32 - (1 - t.pop) * 0.5 : 1;
      let r = L.cell * (0.39 + 0.007 * t.l) * p, x = cx(t.c), y = cx(t.r), rot = -(angle || tilt);
      if (joins && joins.has(id)) { r *= 1.05 + 0.05 * Math.sin(time * 11); rot += Math.sin(time * 11) * 0.07; }
      else if (hunted && hunted.id === id) { rot += Math.sin(time * 34) * 0.09; const g = L.cell * (0.47 + 0.02 * Math.sin(time * 9)); ctx.strokeStyle = P.CORAL; ctx.lineWidth = 6; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -time * 60; ctx.stroke(A.rr(x - g, y - g, g * 2, g * 2, 20)); ctx.setLineDash([]); }
      else if (danger) rot += Math.sin(time * 16 + id) * 0.02;
      const sx = 1 + t.sq, sy = 1 - t.sq;
      ctx.save(); ctx.translate(x, y + (1 - sy) * r); ctx.rotate(rot); A.item(ctx, t.l, 0, 0, r, K(), sx, sy); ctx.restore();
    }
    if (step && step.t === 'eat') { const k = stepT / step.dur, a = n01(k * 5) * n01((1 - k) * 5); ctx.save(); ctx.globalAlpha = a; ctx.translate(cx(step.c), cx(step.r)); ctx.rotate(-(angle || tilt)); A.jaws(ctx, 0, 0, L.cell * (0.5 + 0.35 * n01(k * 3)), k < 0.45 ? 0 : n01((k - 0.45) * 9)); ctx.restore(); }
    for (const p of parts) {
      ctx.globalAlpha = Math.min(1, p.life * 3); ctx.fillStyle = p.color; ctx.strokeStyle = P.INK; ctx.lineWidth = 2.5;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      if (p.k) { ctx.beginPath(); ctx.arc(0, 0, p.z * Math.min(1, p.life * 2.5), 0, 7); ctx.fill(); } else { ctx.beginPath(); ctx.rect(-p.z / 2, -p.z / 3, p.z, p.z * 0.66); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // the held item on its peg
    if (live && !(step && step.t === 'drop')) {
      const hx = cx(heldX) + (deny ? Math.sin(deny * 70) * 8 : 0), hy = L.heldY - L.by, s = 0.6 + 0.4 * smooth(heldPop), bob = Math.sin(time * 2.6) * 3;
      ctx.save(); ctx.translate(hx, hy + bob); ctx.rotate((heldX - col) * 0.25 + Math.sin(time * 2.1) * 0.03);
      A.item(ctx, cur, 0, 0, L.cell * 0.4 * s, K()); if (shape !== 'box') A.peg(ctx, 0, -L.cell * 0.4, 19, P.MUSTARD); ctx.restore();
    }
    ctx.restore();
    if (winter()) lights(x0 - h - 8, x0 + h + 8, y0 - h - 16, 9);
    // the light in the room goes down with the fear
    if (dark > 0.02) { const fl = dark > 0.6 && Math.sin(time * 41) * Math.sin(time * 17) > 0.7 ? 0.12 : 0, gr = ctx.createRadialGradient(x0, y0, h * 0.75, x0, y0, Math.max(W, H) * 0.78); gr.addColorStop(0, 'rgba(20,10,35,0)'); gr.addColorStop(1, 'rgba(20,10,35,' + (0.72 * dark + fl).toFixed(3) + ')'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    if (meetT > 0 && !panel) { const a = n01(meetT * 3) * n01((4.2 - meetT) * 3); ctx.globalAlpha = a; const yy = y0 + L.cell * 0.55; box(x0 - 292, yy - 62, 584, 124, 34, P.INK, 0); fit(T.eater, x0, yy - 24, 32, 540, P.MUSTARD, 1.5); fit(T.eaterHow, x0, yy + 24, 20, 540, P.CREAM, 1.4); ctx.globalAlpha = 1; }

    for (const p of pops) {
      if (p.t < 0) continue; const k = Math.min(1, p.t * 8), z = p.z * (0.6 + 0.4 * k), y = L.by + p.y - p.t * 50;
      ctx.globalAlpha = Math.min(1, (0.95 - p.t) * 4); A.text(ctx, p.s, CX + p.x, y, z, P.INK, 'center', 2.5); A.text(ctx, p.s, CX + p.x, y, z, p.big ? P.MUSTARD : P.CREAM, 'center', 1.25);
    }
    ctx.globalAlpha = 1;
    for (const f of flys) { if (f.l < 0) starAt(f.x, f.y, 20, true); else A.item(ctx, f.l, f.x, f.y, 44 - 12 * f.t, K()); }

    if (hintOn()) {
      const c = hintCol, s = (time * 0.9) % 1.6, tap = s > 0.9 && s < 1.15 ? 12 : 0, a = n01(s * 4) * n01((1.6 - s) * 4), x = CX + cx(c), y = L.heldY + 66;
      ctx.globalAlpha = a; ctx.strokeStyle = P.CREAM; ctx.lineWidth = 7; ctx.setLineDash([4, 18]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y + 20); ctx.lineTo(x, L.by + cx(Math.max(0, C.landing(G, c))) - L.cell * 0.4); ctx.stroke(); ctx.setLineDash([]);
      if (tap) { ctx.beginPath(); ctx.arc(x, y - 6, 34, 0, 7); ctx.stroke(); }
      A.hand(ctx, x, y - tap + 8, 44); ctx.globalAlpha = 1;
      if (!aimed) col = c;      // the held item shows the way too, until the player aims
    }
  }
  const n01 = (v) => Math.max(0, Math.min(1, v));

  // ---------- panels ----------
  function drawPanel() {
    btns = [];
    ctx.fillStyle = 'rgba(44,36,70,.62)'; ctx.fillRect(0, 0, W, H);
    const ad = panel === 'over' && canRescue(), w = 600, dare = panel !== 'pause' && Platform.shareAvailable, dbl = panel === 'won' && canDouble(), tell = panel !== 'pause', rows = (panel === 'pause' || ad || dbl ? 3 : 2) + (dare ? 1 : 0);
    const head = (panel === 'pause' ? 136 : panel === 'won' ? 330 : mode === 'load' ? 270 : mode === 'free' ? 306 : 372) + (tell ? 96 : 0), h = head + rows * 122 + 30;
    const k = Math.min(1, (H - 40) / h), pop = k * (0.86 + 0.14 * smooth(n01(panelT * 6)));
    ctx.save(); ctx.translate(CX, H / 2); ctx.scale(pop, pop);
    const first = btns.length, top = -h / 2;
    box(-w / 2, top + 12, w, h, 48, P.INK, 7); box(-w / 2, top, w, h, 48, P.CREAM, 7);
    ctx.save(); ctx.strokeStyle = P.CORAL; ctx.lineWidth = 4; ctx.setLineDash([14, 12]); ctx.stroke(A.rr(-w / 2 + 18, top + 18, w - 36, h - 36, 34)); ctx.restore();
    const title = { pause: T.paused, won: T.done, over: G.out ? T.noDrops : T.full }[panel];
    A.fitText(ctx, title, 0, top + 76, 50, w - 90, panel === 'over' ? P.CORAL : P.INK, 'center', 1.45);
    if (panel === 'won') {
      const g = G.goals[0], hop = Math.abs(Math.sin(time * 4)) * 16;
      if (unlock && unlock.paint) { const c = A.PAINTS[unlock.paint]; box(-60, top + 128, 120, 92, 24, c.rim, 6); box(-42, top + 144, 84, 60, 16, c.wall, 5); }
      else A.item(ctx, Math.max(1, g.k === 'make' ? g.l : G.top), 0, top + 178 - hop, 62, K());
      if (unlock) { fit(T.unlocked, 0, top + 256, 22, w - 90, P.PLUM); A.fitText(ctx, unlock.s, 0, top + 292, 28, w - 90, P.INK, 'center', 1.3); }
      else fit(wonStreak > 1 ? T.wins + ' ' + wonStreak : T.load + ' ' + G.cfg.n, 0, top + 276, 32, w - 90, wonStreak > 1 ? P.CORAL : P.PLUM);
    }
    if (tell) tellCoins(top + head - 58, w);
    if (panel === 'over') {
      if (mode === 'load') {
        const near = G.goals.reduce((a, g) => a + g.have / g.n, 0) / G.goals.length >= 0.7;
        if (near) fit(T.close, 0, top + 122, 24, w - 90, P.PLUM, 1.4);
        G.goals.forEach((g, i) => { const x = (i - (G.goals.length - 1) / 2) * 220; if (g.k === 'chain') text('X' + g.l, x - 40, top + 190, 40, P.CORAL, 'center', 1.5); else A.item(ctx, g.l, x - 44, top + 190, 46, K()); A.fitText(ctx, g.have + '/' + g.n, x + 46, top + 190, 34, 96, g.have >= g.n ? P.TEAL : P.INK, 'center', 1.25); });
      } else {
        A.fitText(ctx, fmt(G.score), 0, top + 172, 78, w - 100, P.INK, 'center', 1.4);
        const b = mode === 'free' ? save.best : save.days[G.cfg.day] || 0;
        if (mode === 'free') fit(isBest ? T.newBest : T.best + ' ' + fmt(b), 0, top + 262, 30, w - 90, P.PLUM);
        else {
          for (let i = 0; i < 3; i++) starAt((i - 1) * 74 - 130, top + 272, 28, G.score >= STAR_AT[i]);
          text(streakNow() + '', 78, top + 272, 38, P.CORAL, 'center', 1.5); A.fitText(ctx, T.streak, 188, top + 272, 19, 142, P.INK, 'center', 1.25);
          fit(T.nextIn + ' ' + untilNext(), 0, top + 332, 20, w - 90, P.PLUM);
        }
      }
    }
    let y = top + head + 50; const bw = 460, bh = 98, gap = 122;
    const big = (id, s, fill, fn, name) => { button(id, 0, y, bw, bh, fill, fn, () => { A.fitText(ctx, s, 26, 0, 34, bw - 150, P.CREAM, 'center', 1.4); A.icon(ctx, name, -bw / 2 + 58, 0, 23, P.CREAM, 0.26); }); y += gap; };
    if (panel === 'pause') {
      big('resume', T.resume, P.TEAL, closePause, 'next');
      big('over', T.over, P.CORAL, () => between(() => { if (mode === 'load' && G.i > 0) { save.wins = 0; put('wins'); } begin(mode, true); }), 'again');
      big('gohome', T.home, P.PLUM, goHome, 'home');
    } else {
      if (ad) { button('ad', 0, y, bw, bh, P.TEAL, rescue, () => { A.icon(ctx, 'ad', -bw / 2 + 62, 0, 30, P.CREAM, 0.2); A.fitText(ctx, T.ad, 34, -14, 27, 320, P.CREAM, 'center', 1.4); A.fitText(ctx, G.out ? T.adDrops : mode === 'free' && basket ? T.adSaves : T.adGives, 34, 19, 18, 320, P.CREAM, 'center', 1.25); }); y += gap; }
      if (panel === 'won') { big('next', T.nextLoad, P.TEAL, () => between(nextLoad), 'next'); if (dbl) big('double', T.adDouble, P.CORAL, doubleIt, 'ad'); }
      else big('again', T.again, P.CORAL, () => between(() => begin(mode, true)), 'again');
      if (dare) big('dare', (mode === 'daily' ? T.shareDay : T.dare) + (sendPays() ? '  +' + SEND_PAY : ''), P.SKY, sendDare, 'share');
      big('gohome', T.home, P.PLUM, goHome, 'home');
    }
    ctx.restore();
    // buttons were laid out in panel space: bring them back to screen space
    for (let i = first; i < btns.length; i++) { const b = btns[i]; b.x = CX + b.x * pop; b.y = H / 2 + b.y * pop; b.w *= pop; b.h *= pop; }
  }
  function nextLoad() { if (dareWait) { dareWait = false; goHome(); sheet('dare'); } else begin('load', true); }
  const canDouble = () => !doubled && wonN >= 5 && Platform.rewardedAvailable;
  function doubleIt() { if (canDouble()) withAd(Platform.rewarded, (ok) => { if (!ok || doubled) return; doubled = true; gain(wonN); say('+' + wonN); wonN *= 2; Sound.play('win'); party(); }); }
  // What this run gave, what it cost, and how far the next look is.
  function tellCoins(y, w) {
    if (panel === 'over' && (lostN > 0 || lostStreak > 1)) {
      const txt = lostStreak > 1 ? T.winsLost + ' ' + lostStreak + (lostN > 0 ? '  -' + fmt(lostN) : '') : T.lost + ' ' + fmt(lostN), most = w - 200, tw = Math.min(most, A.textWidth(txt, 30));
      box(-w / 2 + 40, y - 36, w - 80, 72, 24, P.CORAL, 5); fit(txt, lostN > 0 ? -22 : 0, y, 30, most, P.CREAM, 1.5); if (lostN > 0) A.coin(ctx, tw / 2 + 10, y, 20); return;
    }
    const p = A.PAINTS.filter((q) => q.cost && !owns(q))[0], x = -w / 2 + 44;
    A.coin(ctx, x + 22, y, 21); text('+' + fmt(wonN), x + 54, y, 32, P.INK, 'left', 1.45);
    if (!p) { text(fmt(save.coins), w / 2 - 50, y, 26, P.PLUM, 'right', 1.35); return; }
    const bx = -20, bw = 200, k = n01(save.coins / p.cost); box(bx, y - 20, bw, 40, 20, 'rgba(44,36,70,.14)', 4); if (k > 0.1) box(bx + 4, y - 16, (bw - 8) * k, 32, 16, P.MUSTARD, 0); fit(fmt(Math.min(save.coins, p.cost)) + '/' + p.cost, bx + bw / 2, y, 18, bw - 20, P.INK, 1.4); swatch(p, w / 2 - 78, y, 30);
  }
  function swatch(p, x, y, r) {
    box(x - r, y - r, r * 2, r * 2, r * 0.5, p.rim, 5); const q = r * 0.66; ctx.save(); const c = box(x - q, y - q, q * 2, q * 2, q * 0.4, p.wall, 0); ctx.clip(c); ctx.fillStyle = p.tile; pattern(p.pat, x - q, y - q, q * 2, q * 2, q * 0.8, 0, 5); ctx.restore(); ctx.strokeStyle = P.INK; ctx.lineWidth = 3; ctx.stroke(c);
  }
  // Only facts from the player's own save go in the message. The daily one tells the story in little pictures.
  const EMOJI = ['', '\u{1F9E6}', '\u{1F9E4}', '\u{1F9E2}', '\u{1F9E3}', '\u{1FA73}', '\u{1F455}', '\u{1F9E5}', '\u{1F6CF}\uFE0F'];
  function dareText() {
    if (mode === 'load') return T.msgLoad.replace('{n}', G.cfg.n);
    if (mode === 'free') return T.msgFree.replace('{n}', fmt(G.score));
    const st = starsFor(G.score); return 'Tumble Togs ' + G.cfg.day + '\n' + '\u2B50'.repeat(st) + '\u2606'.repeat(3 - st) + ' ' + fmt(G.score) + '\n' + EMOJI.slice(1, G.top + 1).join('') + (G.eaten ? ' \u{1F440}\u00D7' + G.eaten : '') + (streakNow() > 1 ? ' \u{1F525}' + streakNow() : '') + '\n' + T.msgDay;
  }
  function dareParam() { return mode === 'free' ? 'f_' + G.score : mode === 'daily' ? 'd_' + G.cfg.day.replace(/-/g, '') + '_' + G.score : ''; }
  // The challenge comes from a link anyone can write: a mode and a number, nothing else is read.
  function readDare(p) {
    const m = /^(?:f|d_(\d{8}))_(\d{1,7})$/.exec(String(p || '')); if (!m || !+m[2]) return null;
    return { m: m[1] && m[1] === today().replace(/-/g, '') ? 'daily' : 'free', v: +m[2] };
  }

  // ---------- sheets over the menu: gift, winter, shop, challenge ----------
  function sheet(name) { panel = name; panelT = 0; }
  function closeSheet() { panel = null; }
  function drawSheet() {
    btns = []; ctx.fillStyle = 'rgba(44,36,70,.66)'; ctx.fillRect(0, 0, W, H);
    const wide = shape === 'wide', w = wide ? 940 : 640, h = { gift: wide ? 640 : 900, event: 760, shop: wide ? 640 : 880, dare: 700 }[panel], k = Math.min(1, (H - 30) / h, (W - 20) / w), pop = k * (0.88 + 0.12 * smooth(n01(panelT * 6))), top = -h / 2;
    ctx.save(); ctx.translate(CX, H / 2); ctx.scale(pop, pop);
    box(-w / 2, top + 12, w, h, 48, P.INK, 7); box(-w / 2, top, w, h, 48, P.CREAM, 7);
    ctx.save(); ctx.strokeStyle = panel === 'event' ? P.SKY : P.CORAL; ctx.lineWidth = 4; ctx.setLineDash([14, 12]); ctx.stroke(A.rr(-w / 2 + 18, top + 18, w - 36, h - 36, 34)); ctx.restore();
    const main = (id, label, fill, ic, fn) => button(id, 0, top + h - 88, 480, 96, fill, fn, () => { A.icon(ctx, ic, -186, 0, 24, P.CREAM, 0.24); fit(label, 26, 0, 32, 340, P.CREAM, 1.4); });
    ({ gift: drawGift, event: drawEvent, shop: drawShop, dare: drawDare })[panel](w, h, top, wide, main);
    ctx.restore();
    for (const b of btns) { b.x = CX + b.x * pop; b.y = H / 2 + b.y * pop; b.w *= pop; b.h *= pop; }
  }
  function drawGift(w, h, top, wide, main) {
    const ready = giftReady(), at = save.gift.n % 7, now = ready ? at : (at + 6) % 7;
    fit(T.gift, wide ? -225 : 0, top + 72, 44, wide ? 400 : w - 100, P.INK, 1.45);
    for (let i = 0; i < 7; i++) {
      const row = i < 4 ? 0 : 1, x = (wide ? -225 : 0) + (row ? (i - 5) : (i - 1.5)) * (wide ? 100 : 136), y = top + (wide ? 184 : 190) + row * 150, had = ready ? i < at : i <= now, me = i === now && ready, z = wide ? 88 : 116, hop = me ? Math.abs(Math.sin(time * 4)) * 6 : 0;
      box(x - z / 2, y - 62 - hop, z, 126, 22, had ? P.LEAF : me ? P.MUSTARD : 'rgba(44,36,70,.1)', me ? 7 : 4);
      if (had) A.icon(ctx, 'check', x, y - 8, 26, P.INK, 0.28); else { if (i === 2 || i === 6) A.icon(ctx, 'gift', x, y - 22 - hop, 26, P.INK, 0.2); else A.coin(ctx, x, y - 20 - hop, 22); }
      text(String(GIFTS[i]), x, y + 38 - hop, 24, P.INK, 'center', 1.4);
    }
    const jx = wide ? 225 : 0, jy = wide ? top + 72 : top + 460; fit(T.jobs, jx, jy, 28, wide ? 400 : w - 100, P.PLUM, 1.4);
    jobsToday().forEach((j, i) => {
      const on = save.jobs.day === today(), have = on ? save.jobs.have[i] : 0, paid = on && save.jobs.paid[i], y = jy + 78 + i * (wide ? 112 : 88), bw = wide ? 210 : 330, x = jx - (wide ? 190 : 250);
      if (j.k === 'make' || j.k === 'lint') A.item(ctx, j.l, x + 24, y, 33, K()); else if (j.k === 'chain') text('X' + j.l, x + 24, y, 30, P.CORAL, 'center', 1.6); else if (j.k === 'scare') { box(x - 16, y - 24, 80, 48, 16, '#3D3560', 4); A.eyes(ctx, x + 24, y, 12, 0.7, 0, 0); } else A.icon(ctx, 'spin', x + 24, y, 27, P.INK, 0.2);
      box(x + 80, y - 22, bw, 44, 22, 'rgba(44,36,70,.12)', 4); const q = have / j.n; if (q > 0.08) box(x + 84, y - 18, (bw - 8) * q, 36, 18, paid ? P.LEAF : P.TEAL, 0); text(have + '/' + j.n, x + 80 + bw / 2, y, 20, P.INK, 'center', 1.45);
      if (paid) A.icon(ctx, 'check', x + 80 + bw + 44, y, 20, P.TEAL, 0.32); else { A.coin(ctx, x + 80 + bw + 30, y, 16); text('15', x + 80 + bw + 68, y, 20, P.INK, 'center', 1.45); }
    });
    main('okay', ready ? T.open : T.ok, ready ? P.CORAL : P.TEAL, ready ? 'gift' : 'check', ready ? takeGift : closeSheet);
  }
  function drawEvent(w, h, top, wide, main) {
    fit(newYear() ? T.newYear : T.holidays, 0, top + 74, 42, w - 100, P.CORAL, 1.45); fit(T.until, 0, top + 126, 22, w - 100, P.PLUM, 1.4);
    const n = evN(), x0 = -w / 2 + 70, bw = w - 140, y = top + 330;
    A.icon(ctx, 'flake', -70, top + 196, 34, P.SKY, 0.2); text(fmt(n), -20, top + 196, 48, P.INK, 'left', 1.5);
    box(x0, y - 18, bw, 36, 18, 'rgba(44,36,70,.12)', 4);
    // even steps, so every prize is readable
    let at = 0; for (let i = 0; i < 5; i++) { const a = i ? TRACK[i - 1].at : 0; at += n01((n - a) / (TRACK[i].at - a)) * (i ? 0.2 : 0.1); } if (n >= TRACK[4].at) at = 1; if (at > 0.03) box(x0 + 4, y - 14, (bw - 8) * at, 28, 14, P.SKY, 0);
    TRACK.forEach((t, i) => {
      const x = x0 + bw * (i + 0.5) / 5, got = n >= t.at, z = 47; box(x - z, y + 44, z * 2, 112, 22, got ? P.LEAF : P.CREAM, 5);
      if (t.look) swatch(A.PAINTS.find((p) => p.id === t.look), x, y + 86, 27); else if (t.packs) A.icon(ctx, 'gift', x, y + 86, 26, P.INK, 0.2); else A.coin(ctx, x, y + 86, 24);
      if (got) A.icon(ctx, 'check', x, y + 136, 13, P.INK, 0.34); else text(String(t.at), x, y + 136, 19, P.INK, 'center', 1.45);
    });
    fit(T.eventHow, 0, top + 560, 24, w - 100, P.INK, 1.4);
    main('okay', T.play, P.CORAL, 'next', () => begin('load'));
  }
  function drawShop(w, h, top, wide, main) {
    fit(T.shop, wide ? -160 : -70, top + 72, 42, wide ? 500 : 340, P.INK, 1.45); purse(w / 2 - 210, top + 72, save.coins);
    const cols = wide ? 6 : 4, dx = wide ? 146 : 142, dy = wide ? 184 : 196;
    A.PAINTS.forEach((p, i) => {
      const x = (i % cols - (cols - 1) / 2) * dx, y = top + 188 + Math.floor(i / cols) * dy, ok = owns(p), on = save.paint === i, buy = !ok && p.cost && save.coins >= p.cost;
      btns.push({ id: 'paint' + i, x: x - 62, y: y - 66, w: 124, h: 176, fn: () => { if (ok) { save.paint = i; put('paint'); Sound.play('tap'); } else if (buy) { gain(-p.cost); save.owned.push(p.id); put('owned'); save.paint = i; put('paint'); S.flush(); Sound.play('win'); party(); } else { coinHop = 1; Sound.play('no'); } }, quiet: true });
      if (on) box(x - 66, y - 66, 132, 172, 28, P.MUSTARD, 5); ctx.globalAlpha = ok || buy ? 1 : 0.62; swatch(p, x, y, 50); ctx.globalAlpha = 1;
      if (ok) { if (on) A.icon(ctx, 'check', x, y + 78, 18, P.INK, 0.32); }
      else if (p.cost) { box(x - 52, y + 60, 104, 38, 19, buy ? P.LEAF : P.CREAM, 4); A.coin(ctx, x - 30, y + 79, 12); text(String(p.cost), x + 14, y + 79, 18, P.INK, 'center', 1.45); }
      else if (p.ev) A.icon(ctx, 'flake', x, y + 79, 19, P.SKY, 0.24);
      else { A.icon(ctx, 'lock', x - 20, y + 77, 14, P.INK, 0.24); text(String(p.at), x + 16, y + 79, 19, P.INK, 'center', 1.45); }
    });
    main('okay', T.ok, P.TEAL, 'check', closeSheet);
  }
  function drawDare(w, h, top, wide, main) {
    A.jaws(ctx, 0, top + 152, 50, 0.45 + 0.2 * Math.sin(time * 3)); A.item(ctx, 1, 0, top + 152, 34, K());
    fit(T.friend, 0, top + 300, 34, w - 100, P.INK, 1.4); fit(fmt(dare.v), 0, top + 380, 84, w - 100, P.CORAL, 1.5); fit(T.canYou, 0, top + 470, 32, w - 100, P.INK, 1.4);
    A.coin(ctx, -36, top + 532, 22); text('+25', 0, top + 532, 30, P.PLUM, 'left', 1.45);
    round('shut', w / 2 - 64, top + 66, 'home', closeSheet); main('okay', T.play, P.CORAL, 'next', () => begin(dare.m));
  }
  function untilNext() {
    const s = Math.max(0, Math.ceil((DAY - (nowMs() % DAY)) / 1000)), z = (v) => String(v).padStart(2, '0');
    return z(Math.floor(s / 3600)) + ':' + z(Math.floor(s / 60) % 60) + ':' + z(s % 60);
  }

  // ---------- menu ----------
  function drawMenu() {
    const wide = shape === 'wide', bx = shape === 'box', y = (v) => v * (wide ? H / 820 : bx ? H / 1010 : H / 1240);
    const lx = wide ? CX - 304 : CX, rx = wide ? CX + 290 : CX;
    round('mute', W - 58, 58, save.muted ? 'mute' : 'sound', toggleMute); purse(22, bx ? H * 0.42 : 58, save.coins);
    if (winter()) lights(0, W, -6, 26); if (newYear()) fireworks();
    if (bx) { A.logo(ctx, 'TUMBLE TOGS', CX - 20, y(112), 58, time); } else { const z = wide ? 78 : 86; A.logo(ctx, 'TUMBLE', lx, y(wide ? 160 : 150), z, time); A.logo(ctx, 'TOGS', lx, y(wide ? 160 : 150) + z * 1.74, z, time); }
    // washing line: the wardrobe you have found so far
    const cols = wide ? 4 : 8, dx = wide ? 120 : bx ? 100 : 84, ly = y(wide ? 432 : bx ? 216 : 424), rr = wide ? 42 : bx ? 38 : 33;
    for (let row = 0; row < 8 / cols; row++) {
      const yy = ly + row * 138, half = cols * dx / 2 + 8;
      ctx.strokeStyle = P.INK; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(lx - half, yy - 8); ctx.quadraticCurveTo(lx, yy + 26, lx + half, yy - 8); ctx.stroke();
      for (let i = 0; i < cols; i++) {
        const l = row * cols + i + 1, u = (i + 0.5) / cols * 2 - 1, x = lx + u * cols * dx / 2, sag = yy - 8 + 17 * (1 - u * u), known = l <= save.seen;
        ctx.save(); ctx.translate(x, sag); ctx.rotate(Math.sin(time * 1.7 + l) * 0.06); ctx.globalAlpha = known ? 1 : 0.2; A.item(ctx, l, 0, rr + 4, rr, K(), 1, 1, !known); ctx.globalAlpha = 1; A.peg(ctx, 0, 2, 13, A.ITEM_COLOR[1 + (l + 2) % 7]); ctx.restore();
      }
    }
    const py = y(wide ? 190 : bx ? 404 : 610), cur = !!save.runs.load && save.runs.load.cfg.n === save.load && save.runs.load.i > 0;
    button('play', rx, py, 500, 136, P.CORAL, () => begin('load'), () => { fit(cur ? T.resume : T.play, 0, -17, 42, 420, P.CREAM, 1.5); fit(T.load + ' ' + save.load + (save.wins > 1 ? '  -  ' + T.wins + ' ' + save.wins : ''), 0, 33, 22, 420, P.CREAM); });
    const cy = y(wide ? 412 : bx ? 613 : 826), open = save.load > DAILY_AT;
    card('daily', rx - 160, cy, P.SKY, T.daily, 'calendar', open && save.load > DAILY_AT, DAILY_AT, () => {
      const s = save.days[today()] || 0;
      for (let i = 0; i < 3; i++) starAt((i - 1) * 52, 18, 21, s >= STAR_AT[i]);
      A.fitText(ctx, s ? fmt(s) : T.today, 0, 66, 24, 240, P.INK, 'center', 1.3);
    });
    card('free', rx + 160, cy, P.MUSTARD, T.free, 'spin', save.load > FREE_AT, FREE_AT, () => { fit(T.best, 0, 14, 20, 240); A.fitText(ctx, fmt(save.best), 0, 58, 38, 240, P.INK, 'center', 1.35); });
    // last seven days
    if (open) {
      const wy = y(wide ? 612 : bx ? 789 : 1006), n = streakNow();
      box(rx - 312, wy - 40, 624, 80, 28, P.CREAM, 5);
      text(String(n), rx - 262, wy, 36, P.CORAL, 'center', 1.5); A.fitText(ctx, T.streak, rx - 172, wy, 18, 124, P.INK, 'center', 1.25);
      for (let i = 0; i < 7; i++) {
        const k = dayKey(nowMs() - (6 - i) * DAY), s = save.days[k], x = rx - 72 + i * 55;
        box(x - 21, wy - 21, 42, 42, 13, s ? P.TEAL : 'rgba(44,36,70,.12)', i === 6 ? 5 : 0); if (s) A.icon(ctx, 'check', x, wy, 13, P.CREAM, 0.34);
      }
    }
    // gift, winter, shop
    const gy = y(wide ? 740 : bx ? 912 : 1140), gx = wide ? rx : CX, list = [['gift', T.gift, 'gift', giftReady() ? P.CORAL : P.LEAF, giftReady()], ['shop', T.shop, 'shop', P.PLUM, A.PAINTS.some((p) => p.cost && !owns(p) && save.coins >= p.cost)]];
    if (winter()) list.splice(1, 0, ['event', T.event, 'flake', '#4C8FD0', false]);
    const bw = list.length > 2 ? 200 : 300;
    list.forEach(([id, label, ic, fill, dot], i) => {
      const x = gx + (i - (list.length - 1) / 2) * (bw + 14), q = dot ? Math.sin(time * 5) * 3 : 0;
      button(id, x, gy, bw, 104, fill, () => sheet(id), () => { A.icon(ctx, ic, 0, -19 + q, 19, P.CREAM, 0.24); fit(label, 0, 19, 19, bw - 48, P.CREAM, 1.4); });
      if (dot) { ctx.fillStyle = P.MUSTARD; ctx.strokeStyle = P.INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + bw / 2 - 10, gy - 48, 15 + q * 0.6, 0, 7); ctx.fill(); ctx.stroke(); }
    });
  }
  function card(id, x, y, fill, title, ic, open, at, inside) {
    button(id, x, y, 296, 214, open ? fill : '#CFC3C9', open ? () => begin(id) : () => { deny = 0.35; Sound.play('no'); }, () => {
      A.fitText(ctx, title, 24, -60, 26, 190, P.INK, 'center', 1.35); A.icon(ctx, ic, -108, -60, 18, P.INK, 0.24);
      if (open) inside(); else { A.icon(ctx, 'lock', 0, 4, 28, P.INK, 0.2); fit(T.after + ' ' + at, 0, 62, 20, 250); }
    });
  }

  function draw() {
    btns = [];
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.lineJoin = 'round';
    wall();
    if (screen === 'menu') { drawMenu(); if (panel) drawSheet(); }
    else { drawHud(); drawDrum(); if (panel) drawPanel(); }
    drawSparks(); drawSays();
  }

  // ---------- input ----------
  function toggleMute() { save.muted = !save.muted; Sound.setMuted(save.muted); put('muted'); }
  const at = (e) => ({ x: e.clientX / scale, y: e.clientY / scale });
  const hit = (p) => { for (let i = btns.length - 1; i >= 0; i--) { const b = btns[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b; } return null; };
  const playing = () => screen === 'play' && !panel && endT < 0;
  const colAt = (x) => Math.max(0, Math.min(N - 1, Math.floor((x - CX) / L.cell + N / 2)));
  let pid = null;
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault(); Sound.unlock();
    if (busy || pid !== null || e.button > 0) return;
    pid = e.pointerId; try { canvas.setPointerCapture(pid); } catch (err) {}
    const p = at(e), b = hit(p);
    if (b) { pressed = b.id; return; }
    if (playing()) { aiming = aimed = true; idle = 0; col = colAt(p.x); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = at(e);
    if (aiming && e.pointerId === pid) { const c = colAt(p.x); if (c !== col) { col = c; Platform.haptic('drop'); } }
    else if (pid === null && e.pointerType === 'mouse') { const b = hit(p); canvas.style.cursor = b || playing() ? 'pointer' : 'default'; if (!b && playing()) { aimed = true; col = colAt(p.x); idle = Math.min(idle, 3); } }
  });
  function up(e, cancel) {
    if (e.pointerId !== pid) return;
    pid = null; const b = hit(at(e)), was = pressed, aim = aiming; pressed = null; aiming = false;
    if (cancel || busy) return;
    if (was) { if (b && b.id === was) { if (b.id !== 'mute' && !b.quiet) Sound.play('tap'); b.fn(); } return; }
    if (aim && playing()) drop(colAt(at(e).x));
  }
  canvas.addEventListener('pointerup', (e) => up(e, false));
  canvas.addEventListener('pointercancel', (e) => up(e, true));
  for (const n of ['contextmenu', 'selectstart', 'dragstart']) document.addEventListener(n, (e) => e.preventDefault());
  // Stops the iOS long-press magnifier and page bounce. Pointer events still arrive.
  for (const n of ['touchstart', 'touchmove']) canvas.addEventListener(n, (e) => e.preventDefault(), { passive: false });
  window.addEventListener('keydown', (e) => {
    const k = e.code;
    if (!/^(Arrow(Left|Right|Down|Up)|Space|Enter|Key[ADSMP])$/.test(k) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); Sound.unlock(); if (busy) return;
    if (k === 'KeyM') { if (!e.repeat) toggleMute(); return; }
    if (playing()) {
      idle = 0; aimed = true;
      if (k === 'ArrowLeft' || k === 'KeyA') col = Math.max(0, col - 1);
      else if (k === 'ArrowRight' || k === 'KeyD') col = Math.min(N - 1, col + 1);
      else if (e.repeat) return;
      else if (k === 'KeyP') openPause();
      else if (k !== 'ArrowUp') drop(col);
      return;
    }
    if (e.repeat) return;
    if (k === 'KeyP' && panel === 'pause') closePause();
    else if (k === 'Space' || k === 'Enter') { const main = btns.find((b) => ['okay', 'resume', 'next', 'again', 'play'].includes(b.id)); if (main) { Sound.play('tap'); main.fn(); } }
  });

  // ---------- loop, pause, start ----------
  let last = 0, hostPaused = false;
  function halted() { return document.hidden || hostPaused || busy; }
  function hidden() { Sound.hold('hidden', document.hidden); last = performance.now(); if (document.hidden) S.flush(); }
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('pagehide', () => S.flush());
  Platform.onPause = (v) => { hostPaused = !!v; Sound.hold('host-pause', hostPaused); last = performance.now(); };
  Platform.onAudio = (on) => Sound.hold('host-audio', !on);
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!halted()) update(dt);
    if (!document.hidden) draw();
  }

  if (DEBUG) {
    window.__tt = {
      get s() { return { screen, panel, mode, G, busy, col, moving: !!step || queue.length > 0, step, endT, toks: [...toks.values()].map((t) => ({ l: t.l, r: t.r, c: t.c })), shape, scale, W, H, btns: btns.map((b) => ({ id: b.id, x: (b.x + b.w / 2) * scale, y: (b.y + b.h / 2) * scale, w: b.w * scale, h: b.h * scale })), colX: [0, 1, 2, 3, 4].map((c) => (CX + cx(c)) * scale), colY: L.by * scale, save }; },
      begin, drop, update, draw, home: goHome, turning: () => (step && step.t === 'turn' ? stepT / step.dur : 0), pops: () => pops.map((p) => p.s), setNow(ms) { fakeNow = ms; }, sheet, gain, setDare(p) { dare = readDare(p); return dare; }, dareText, dareParam, power, bankIt, get x() { return { basket, mult, lostN, wonN, dark, jobs: save.jobs, says: says.map((q) => q.s) }; }, setSave(o) { Object.assign(save, o); Object.keys(o).forEach(put); }, setRun(g) { G = g; syncToks(); settled(); }, cfgFor,
    };
  }

  // A host that never answers must not freeze the game.
  Promise.race([Platform.init(), new Promise((ok) => setTimeout(ok, 8000))]).catch(() => {}).then(() => S.load()).then(() => {
    readSave(); T = Object.assign({}, WORDS.en, WORDS[Platform.language]); dare = Platform.dare ? readDare(Platform.dare) : null; try { document.documentElement.lang = WORDS[Platform.language] ? Platform.language : 'en'; } catch (e) {}
    Platform.loadingProgress(60); Sound.setMuted(save.muted); hidden();
    Sound.load();   // not awaited: the game starts at once and each sound joins when it arrives
  }).then(() => {
    resize(); welcome();
    if (save.load === 1) { dareWait = !!dare; begin('load'); }                 // first visit: straight into the first load
    else if (dare) sheet('dare'); else if (giftReady()) sheet('gift');
    last = performance.now(); draw(); Platform.loadingProgress(100);
    // Ready now, not in requestAnimationFrame: a host that hides the game until it is ready would wait forever.
    const cover = document.getElementById('load'); if (cover) cover.remove();
    ready = true; Platform.loadingStop(); if (screen === 'play') Platform.gameplayStart();
    requestAnimationFrame(frame);
  });
})();
