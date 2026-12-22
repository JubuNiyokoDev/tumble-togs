// Tumble Togs: screens, animation and input. The rules are in core.js, the drawing kit in art.js.
(function () {
  'use strict';
  const C = window.Core, A = window.Art, P = A.PAL, N = C.N;
  const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
  const QS = new URLSearchParams(location.search), DEBUG = QS.has('debug');

  // ---------- words (the host picks the language, English is the fallback) ----------
  const WORDS = { en: {
    load: 'LOAD', play: 'PLAY', resume: 'RESUME', daily: 'DAILY', free: 'FREE SPIN', best: 'BEST', next: 'NEXT', turn: 'TURN',
    after: 'AFTER LOAD', done: 'ALL CLEAN!', nextLoad: 'NEXT LOAD', full: 'DRUM IS FULL', again: 'TRY AGAIN', dare: 'CHALLENGE A FRIEND', paused: 'PAUSED',
    over: 'START OVER', home: 'HOME', ad: 'WATCH AD', adGives: 'REMOVES 10 ITEMS', newBest: 'NEW BEST!', streak: 'DAY STREAK',
    nextIn: 'NEXT IN', unlocked: 'UNLOCKED', paint: 'NEW PAINT', fresh: 'FRESH!', chain: 'CHAIN', today: 'TODAY',
  } };
  let T = WORDS.en;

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
      streak: S.get('streak', { last: '', n: 0, best: 0 }), muted: S.get('muted', false), runs: S.get('runs', {}) };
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
        infoX: CX, infoY: 150 + e * 0.24, nextX: CX - 284, nextY: 160 + e * 0.24, dialX: CX + 284, dialY: 160 + e * 0.24, lad: { x: CX, y: Math.min(H - 62, by + 432 + e * 0.12), cols: 8, dx: 84 } };
    } else if (shape === 'box') {
      const by = 580 + e * 0.5;
      L = { cell: 112, by, homeX: CX - 405, muteX: CX + 405, barY: 80 + e * 0.2, labelX: CX, labelY: 26 + e * 0.2, infoX: CX, infoY: 98 + e * 0.2,
        nextX: CX - 270, nextY: 82 + e * 0.2, dialX: CX + 270, dialY: 82 + e * 0.2, lad: { x: CX, y: by + 378 + e * 0.1, cols: 8, dx: 84 } };
    } else {
      const by = H / 2 + 62, side = Math.min(W / 2 - 302, 420) / 2 + 302;
      L = { cell: 112, by, homeX: CX - side - 80, muteX: CX + side + 80, barY: 66, labelX: CX - side, labelY: H / 2 - 235, infoX: CX - side, infoY: H / 2 - 140,
        stack: true, nextX: CX + side, nextY: H / 2 - 160, dialX: CX + side, dialY: H / 2 + 70, lad: { x: CX - side, y: H / 2 + 215, cols: 4, dx: 66 } };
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
    shownScore = scoreTo = G.score; chips = G.goals.map((g) => ({ shown: g.have, bump: 0 }));
    syncToks(); think(); screen = 'play';
    keepRun(); if (ready) Platform.gameplayStart();     // the host must hear game_ready first
  }
  function keepRun() {
    // Not a copy per frame: only after a drop, and platform.js groups the writes.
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
    if (mode !== 'load' || panel || step || aiming || hintCol < 0) return false;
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
    queue = steps; idle = 0; aimed = false; hintCol = -1; heldPop = 0; commit(); keepRun();
  }

  const DUR = {
    drop: (s) => 0.1 + 0.035 * s.r, merge: () => 0.15, fall: (s) => 0.07 + 0.035 * Math.max(...s.moves.map((m) => m.d)),
    turn: () => 0.5, lift: () => 0.4,
  };
  const ease = (t) => t * t, smooth = (t) => t * t * (3 - 2 * t);

  function startStep(s) {
    stepT = 0; s.dur = DUR[s.t](s);
    if (s.t === 'drop') { toks.set(s.id, { l: s.l, c: s.c, r: -1.35, r0: -1.35, sq: 0, pop: 1 }); }
    if (s.t === 'fall') for (const m of s.moves) { const t = toks.get(m.id); if (t) { t.r0 = t.r; } }
    if (s.t === 'merge') for (const g of s.groups) for (const id of g.ids) { const t = toks.get(id); if (t) { t.r0 = t.r; t.c0 = t.c; t.front = true; } }
    if (s.t === 'turn') { turnFrom = tilt; Sound.play('turn'); }
  }
  function moveStep(s, k) {
    if (s.t === 'drop') { const t = toks.get(s.id); t.r = t.r0 + (s.r - t.r0) * ease(k); t.sq = -0.12 * k; }
    if (s.t === 'fall') for (const m of s.moves) { const t = toks.get(m.id); if (t) t.r = t.r0 + (m.r - t.r0) * ease(k); }
    if (s.t === 'merge') for (const g of s.groups) for (const id of g.ids) { const t = toks.get(id); if (t && t.r0 !== undefined) { t.r = t.r0 + (g.r - t.r0) * ease(k); t.c = t.c0 + (g.c - t.c0) * ease(k); } }
    if (s.t === 'turn') { angle = turnFrom + (s.dir * Math.PI / 2 - turnFrom) * smooth(k); drumScale = 1 - 0.27 * Math.sin(Math.PI * k); }
    if (s.t === 'lift') for (const o of s.out) { const t = toks.get(o.id); if (t) { t.r = o.r - ease(k) * 7; t.front = true; } }
  }
  function endStep(s) {
    if (s.t === 'drop') { const t = toks.get(s.id); t.r = s.r; t.sq = 0.28; Sound.play('drop'); Platform.haptic('drop'); }
    if (s.t === 'fall') { for (const m of s.moves) { const t = toks.get(m.id); if (t) { t.r = m.r; t.sq = 0.1 + 0.05 * m.d; } } Sound.play('drop', 0.9); }
    if (s.t === 'lift') { for (const o of s.out) toks.delete(o.id); Sound.play('goal'); }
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
        if (g.lint.length) Sound.play('lint');
        if (g.made) fly(g.l + 1, x, y, 'make');
        if (mode !== 'load') pops.push({ x, y: y + 6 - s.chain * 34, t: 0, s: '+' + fmt(g.pts), z: 26 + Math.min(18, s.chain * 5) });
        if (g.l === C.TOP) { pops.push({ x: 0, y: -40, t: -0.1, s: T.fresh, z: 74, big: 1 }); shake = 16; Sound.play('fresh'); Platform.happytime(); for (let i = 0; i < 30; i++) snips(x, y, A.ITEM_COLOR[1 + i % 7], 2, 700); }
      }
      if (s.chain > 1) {
        pops.push({ x: 0, y: -L.cell * 1.6, t: 0, s: T.chain + ' X' + s.chain, z: 40 + Math.min(20, s.chain * 4), big: 1 });
        fly(-1, 0, -L.cell * 1.6, 'chain', s.chain);
      }
      scoreTo += s.pts; shake = Math.max(shake, Math.min(10, 2 + s.chain * 2));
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

  function settled() {
    // All animation for this drop is over.
    chips.forEach((c, i) => { c.want = G.goals[i].have; });
    scoreTo = G.score; tilt = tiltFor(G.spin); spinShown = G.spin;
    if (G.won || G.over) { endT = G.won ? 0.55 : 0.75; Platform.gameplayStop(); if (G.won) { for (let i = 0; i < 9; i++) snips(cx(i % 5), cx(i % 4), A.ITEM_COLOR[1 + i % 7], 7, 620); } return; }
    think();
    if (pending >= 0) { const c = pending; pending = -1; drop(c); }
  }
  // Results are stored the moment they are decided, so closing the page during the ending loses nothing.
  function commit() {
    if (G.won && G.cfg.n === save.load) { save.load++; put('load'); }
    if (!G.over) return;
    if (mode === 'free') { isBest = G.score > save.best; if (isBest) { save.best = G.score; put('best'); } }
    if (mode === 'daily') { isBest = G.score > (save.days[G.cfg.day] || 0); recordDaily(G.cfg.day, G.score); }
  }
  function finishRun() {
    panelT = 0;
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
  function between(next) { if (Platform.interstitial) withAd(Platform.interstitial, next); else next(); }
  function rescue() {
    if (!canRescue()) return;
    withAd(Platform.rewarded, (ok) => {
      if (!ok || !G.over || G.rescued) return;
      const steps = C.rescue(G); if (!steps) return;
      Sound.calm(); panel = null; endT = -1; queue = steps; commit(); keepRun(); Platform.gameplayStart();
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
    if (screen !== 'play' || panel === 'pause') return;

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

  // ---------- drawing helpers ----------
  let btns = [], pressed = null, focusBtn = 0;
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
    for (let y = 0, j = 0; y < H; y += z, j++) for (let i = j % 2; i < n; i += 2) ctx.fillRect(ox + i * z, y, z, z);
    for (const b of bubbles) { const x = b.x * W + Math.sin(time + b.p) * 14, y = b.y * H; ctx.strokeStyle = P.CREAM; ctx.globalAlpha = 0.75; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, b.r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, b.r * 0.6, 3.5, 4.5); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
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
    if (mode === 'load') { text(T.load + ' ' + G.cfg.n, L.labelX, L.labelY, shape === 'box' ? 24 : 34, P.INK, 'center', 1.3); G.goals.forEach((g, i) => drawChip(i)); }
    else {
      const b = mode === 'free' ? save.best : save.days[G.cfg.day] || 0;
      A.fitText(ctx, mode === 'daily' ? T.daily + (b ? ' - ' + T.best + ' ' + fmt(b) : '') : b ? T.best + ' ' + fmt(b) : T.free, L.labelX, L.labelY, shape === 'box' ? 22 : 26, L.stack ? 250 : 440, P.INK, 'center', 1.2);
      A.fitText(ctx, fmt(shownScore), L.infoX, L.infoY - (mode === 'daily' ? 10 : 0), 58, L.stack ? 250 : 330, P.INK, 'center', 1.35);
      if (mode === 'daily') for (let i = 0; i < 3; i++) starAt(L.infoX + (i - 1) * 38, L.infoY + 50, 14, shownScore >= STAR_AT[i]);
    }
    // next item, waiting in the basket
    const small = shape === 'wide' ? 1 : 0.88;
    ctx.save(); ctx.translate(L.nextX, L.nextY); ctx.scale(small, small);
    box(-58, -62, 116, 124, 26, P.CREAM, 5); text(T.next, 0, -40, 17, P.INK, 'center', 1.3); A.item(ctx, C.next(G), 0, 14, 35, K()); ctx.restore();
    drawDial(small);
    // the wardrobe: what merges into what
    const d = L.lad, rows = Math.ceil(8 / d.cols);
    box(d.x - d.cols * d.dx / 2 - 6, d.y - 40, d.cols * d.dx + 12, rows * 74 + 6, 26, 'rgba(255,244,220,.55)', 0);
    for (let l = 1; l <= 8; l++) {
      const i = l - 1, x = d.x + ((i % d.cols) - (d.cols - 1) / 2) * d.dx, y = d.y + Math.floor(i / d.cols) * 74, known = l <= Math.max(save.seen, G.top);
      ctx.globalAlpha = known ? 1 : 0.22; A.item(ctx, l, x, y, d.dx > 70 ? 28 : 25, K(), 1, 1, !known); ctx.globalAlpha = 1;
      if ((i + 1) % d.cols) { A.icon(ctx, 'next', x + d.dx / 2, y, 8, P.INK, 0.5); }
    }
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
    const list = [...toks.entries()].sort((a, b) => (a[1].front ? 1 : 0) - (b[1].front ? 1 : 0));
    for (const [id, t] of list) {
      const p = t.pop < 1 ? 1 + Math.sin(t.pop * Math.PI) * 0.32 - (1 - t.pop) * 0.5 : 1;
      let r = L.cell * (0.39 + 0.007 * t.l) * p, x = cx(t.c), y = cx(t.r), rot = -(angle || tilt);
      if (joins && joins.has(id)) { r *= 1.05 + 0.05 * Math.sin(time * 11); rot += Math.sin(time * 11) * 0.07; }
      else if (danger) rot += Math.sin(time * 16 + id) * 0.02;
      const sx = 1 + t.sq, sy = 1 - t.sq;
      ctx.save(); ctx.translate(x, y + (1 - sy) * r); ctx.rotate(rot); A.item(ctx, t.l, 0, 0, r, K(), sx, sy); ctx.restore();
    }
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
    const ad = panel === 'over' && canRescue(), w = 600, dare = panel !== 'pause' && Platform.shareAvailable, rows = (panel === 'pause' || ad ? 3 : 2) + (dare ? 1 : 0);
    const head = panel === 'pause' ? 136 : panel === 'won' ? 330 : mode === 'load' ? 270 : mode === 'free' ? 306 : 372, h = head + rows * 122 + 30;
    const k = Math.min(1, (H - 40) / h), pop = k * (0.86 + 0.14 * smooth(n01(panelT * 6)));
    ctx.save(); ctx.translate(CX, H / 2); ctx.scale(pop, pop);
    const first = btns.length, top = -h / 2;
    box(-w / 2, top + 12, w, h, 48, P.INK, 7); box(-w / 2, top, w, h, 48, P.CREAM, 7);
    ctx.save(); ctx.strokeStyle = P.CORAL; ctx.lineWidth = 4; ctx.setLineDash([14, 12]); ctx.stroke(A.rr(-w / 2 + 18, top + 18, w - 36, h - 36, 34)); ctx.restore();
    const title = { pause: T.paused, won: T.done, over: T.full }[panel];
    A.fitText(ctx, title, 0, top + 76, 50, w - 90, panel === 'over' ? P.CORAL : P.INK, 'center', 1.45);
    if (panel === 'won') {
      const g = G.goals[0], hop = Math.abs(Math.sin(time * 4)) * 16;
      if (unlock && unlock.paint) { const c = A.PAINTS[unlock.paint]; box(-60, top + 128, 120, 92, 24, c.rim, 6); box(-42, top + 144, 84, 60, 16, c.wall, 5); }
      else A.item(ctx, Math.max(1, g.k === 'make' ? g.l : G.top), 0, top + 178 - hop, 62, K());
      if (unlock) { text(T.unlocked, 0, top + 256, 22, P.PLUM, 'center', 1.3); A.fitText(ctx, unlock.s, 0, top + 292, 28, w - 90, P.INK, 'center', 1.3); }
      else text(T.load + ' ' + G.cfg.n, 0, top + 276, 32, P.PLUM, 'center', 1.3);
    }
    if (panel === 'over') {
      if (mode === 'load') {
        G.goals.forEach((g, i) => { const x = (i - (G.goals.length - 1) / 2) * 220; if (g.k === 'chain') text('X' + g.l, x - 40, top + 190, 40, P.CORAL, 'center', 1.5); else A.item(ctx, g.l, x - 44, top + 190, 46, K()); A.fitText(ctx, g.have + '/' + g.n, x + 46, top + 190, 34, 96, g.have >= g.n ? P.TEAL : P.INK, 'center', 1.25); });
      } else {
        A.fitText(ctx, fmt(G.score), 0, top + 172, 78, w - 100, P.INK, 'center', 1.4);
        const b = mode === 'free' ? save.best : save.days[G.cfg.day] || 0;
        if (mode === 'free') text(isBest ? T.newBest : T.best + ' ' + fmt(b), 0, top + 262, 30, P.PLUM, 'center', 1.3);
        else {
          for (let i = 0; i < 3; i++) starAt((i - 1) * 74 - 130, top + 272, 28, G.score >= STAR_AT[i]);
          text(streakNow() + '', 78, top + 272, 38, P.CORAL, 'center', 1.5); A.fitText(ctx, T.streak, 188, top + 272, 19, 142, P.INK, 'center', 1.25);
          text(T.nextIn + ' ' + untilNext(), 0, top + 332, 20, P.PLUM, 'center', 1.25);
        }
      }
    }
    let y = top + head + 50; const bw = 460, bh = 98, gap = 122;
    const big = (id, s, fill, fn, name) => { button(id, 0, y, bw, bh, fill, fn, () => { A.fitText(ctx, s, 26, 0, 34, bw - 150, P.CREAM, 'center', 1.4); A.icon(ctx, name, -bw / 2 + 58, 0, 23, P.CREAM, 0.26); }); y += gap; };
    if (panel === 'pause') {
      big('resume', T.resume, P.TEAL, closePause, 'next');
      big('over', T.over, P.CORAL, () => between(() => begin(mode, true)), 'again');
      big('gohome', T.home, P.PLUM, goHome, 'home');
    } else {
      if (ad) { button('ad', 0, y, bw, bh, P.TEAL, rescue, () => { A.icon(ctx, 'ad', -bw / 2 + 62, 0, 30, P.CREAM, 0.2); A.fitText(ctx, T.ad, 34, -14, 27, 320, P.CREAM, 'center', 1.4); A.fitText(ctx, T.adGives, 34, 19, 18, 320, P.CREAM, 'center', 1.25); }); y += gap; }
      if (panel === 'won') big('next', T.nextLoad, P.TEAL, () => between(() => begin('load', true)), 'next');
      else big('again', T.again, P.CORAL, () => between(() => begin(mode, true)), 'again');
      if (dare) big('dare', T.dare, P.SKY, () => Platform.share(dareText()), 'share');
      big('gohome', T.home, P.PLUM, goHome, 'home');
    }
    ctx.restore();
    // buttons were laid out in panel space: bring them back to screen space
    for (let i = first; i < btns.length; i++) { const b = btns[i]; b.x = CX + b.x * pop; b.y = H / 2 + b.y * pop; b.w *= pop; b.h *= pop; }
  }
  // Only facts from the player's own save go in the message.
  function dareText() {
    if (mode === 'load') return 'I am on load ' + G.cfg.n + ' in Tumble Togs. How far can you get?';
    return 'I scored ' + fmt(G.score) + ' in Tumble Togs' + (mode === 'daily' ? ' today. Same puzzle for you: can you beat it?' : '. Can you beat it?');
  }
  function untilNext() {
    const s = Math.max(0, Math.ceil((DAY - (nowMs() % DAY)) / 1000)), z = (v) => String(v).padStart(2, '0');
    return z(Math.floor(s / 3600)) + ':' + z(Math.floor(s / 60) % 60) + ':' + z(s % 60);
  }

  // ---------- menu ----------
  function drawMenu() {
    const wide = shape === 'wide', bx = shape === 'box', y = (v) => v * (wide ? H / 820 : bx ? H / 1010 : H / 1240);
    const lx = wide ? CX - 304 : CX, rx = wide ? CX + 290 : CX;
    round('mute', W - 58, 58, save.muted ? 'mute' : 'sound', toggleMute);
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
    button('play', rx, py, 500, 136, P.CORAL, () => begin('load'), () => { text(cur ? T.resume : T.play, 0, -17, 42, P.CREAM, 'center', 1.5); text(T.load + ' ' + save.load, 0, 33, 22, P.CREAM, 'center', 1.3); });
    const cy = y(wide ? 412 : bx ? 613 : 826), open = save.load > DAILY_AT;
    card('daily', rx - 160, cy, P.SKY, T.daily, 'calendar', open && save.load > DAILY_AT, DAILY_AT, () => {
      const s = save.days[today()] || 0;
      for (let i = 0; i < 3; i++) starAt((i - 1) * 52, 18, 21, s >= STAR_AT[i]);
      A.fitText(ctx, s ? fmt(s) : T.today, 0, 66, 24, 240, P.INK, 'center', 1.3);
    });
    card('free', rx + 160, cy, P.MUSTARD, T.free, 'spin', save.load > FREE_AT, FREE_AT, () => { text(T.best, 0, 14, 20, P.INK, 'center', 1.25); A.fitText(ctx, fmt(save.best), 0, 58, 38, 240, P.INK, 'center', 1.35); });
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
    // machine paints
    const gy = y(wide ? 740 : bx ? 908 : 1140), gx = wide ? rx : CX;
    A.PAINTS.forEach((p, i) => {
      const x = gx + (i - 2.5) * 96, ok = save.load > p.at, on = save.paint === i;
      if (ok && !busy) btns.push({ id: 'paint' + i, x: x - 44, y: gy - 44, w: 88, h: 88, fn: () => { save.paint = i; put('paint'); Sound.play('tap'); } });
      box(x - 35, gy - 35, 70, 70, 20, ok ? p.rim : 'rgba(44,36,70,.18)', on ? 8 : 4);
      if (ok) box(x - 18, gy - 18, 36, 36, 10, p.wall, 3); else { A.icon(ctx, 'lock', x, gy - 9, 14, P.INK, 0.22); text(String(p.at), x, gy + 20, 15, P.INK, 'center', 1.35); }
    });
  }
  function card(id, x, y, fill, title, ic, open, at, inside) {
    button(id, x, y, 296, 214, open ? fill : '#CFC3C9', open ? () => begin(id) : () => { deny = 0.35; Sound.play('no'); }, () => {
      A.fitText(ctx, title, 24, -60, 26, 190, P.INK, 'center', 1.35); A.icon(ctx, ic, -108, -60, 18, P.INK, 0.24);
      if (open) inside(); else { A.icon(ctx, 'lock', 0, 4, 28, P.INK, 0.2); text(T.after + ' ' + at, 0, 62, 20, P.INK, 'center', 1.3); }
    });
  }

  function draw() {
    btns = [];
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.lineJoin = 'round';
    wall();
    if (screen === 'menu') drawMenu();
    else { drawHud(); drawDrum(); if (panel) drawPanel(); }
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
    if (was) { if (b && b.id === was) { if (b.id !== 'mute') Sound.play('tap'); b.fn(); } return; }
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
    else if (k === 'Space' || k === 'Enter') { const main = btns.find((b) => ['resume', 'next', 'again', 'play'].includes(b.id)); if (main) { Sound.play('tap'); main.fn(); } }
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
      get s() { return { screen, panel, mode, G, busy, col, moving: !!step || queue.length > 0, endT, toks: [...toks.values()].map((t) => ({ l: t.l, r: t.r, c: t.c })), shape, scale, W, H, btns: btns.map((b) => ({ id: b.id, x: (b.x + b.w / 2) * scale, y: (b.y + b.h / 2) * scale, w: b.w * scale, h: b.h * scale })), colX: [0, 1, 2, 3, 4].map((c) => (CX + cx(c)) * scale), colY: L.by * scale, save }; },
      begin, drop, update, draw, home: goHome, turning: () => (step && step.t === 'turn' ? stepT / step.dur : 0), pops: () => pops.map((p) => p.s), setNow(ms) { fakeNow = ms; }, setSave(o) { Object.assign(save, o); Object.keys(o).forEach(put); }, setRun(g) { G = g; syncToks(); settled(); }, cfgFor,
    };
  }

  Platform.init().then(() => S.load()).then(() => {
    readSave(); T = WORDS[Platform.language] || WORDS.en;
    Platform.loadingProgress(30); Sound.setMuted(save.muted); hidden();
    return Sound.load((k) => Platform.loadingProgress(30 + 60 * k));
  }).then(() => {
    resize();
    if (save.load === 1) begin('load');                 // first visit: straight into the first load
    last = performance.now(); draw(); Platform.loadingProgress(100);
    requestAnimationFrame((t) => { frame(t); ready = true; Platform.loadingStop(); if (screen === 'play') Platform.gameplayStart(); });
  });
})();
