// Tumble Togs rules engine. Pure logic: no drawing, no timers, no Math.random.
// Runs in the browser (window.Core) and in Node (require) so the tests play the real rules.
(function (root) {
  'use strict';
  const N = 5;            // drum is N x N
  const LINT = 0;         // item level 0 is a lint ball, 1..TOP are clothes
  const TOP = 8;

  // Hash of (seed, index, salt) to [0,1). The queue depends only on the seed and the drop
  // number, never on how the player plays, so a daily seed is the same load for everybody.
  function rnd(seed, i, salt) {
    let h = (seed ^ Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(salt + 1, 0x85EBCA6B)) | 0;
    h = Math.imul(h ^ (h >>> 16), 0x21F0AAAD); h = Math.imul(h ^ (h >>> 15), 0x735A2D97);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h | 0;
  }
  function pick(weights, r) {
    let sum = 0; for (const w of weights) sum += w;
    r *= sum;
    for (let k = 0; k < weights.length; k++) { r -= weights[k]; if (r < 0) return k; }
    return weights.length - 1;
  }

  // How an endless or daily run gets harder: chance of lint, and which clothes drop, by drop number.
  const RAMP = { p0: 0.12, dp: 0.004, max: 0.6, at: [12, 35, 70, 150],
    w: [[5, 4, 1], [4, 4, 3, 2], [3, 3, 3, 3, 2], [3, 3, 3, 3, 3, 2], [2, 2, 2, 2, 2, 2, 1]] };

  // ---------- run settings ----------
  // Free spin and daily: starts gentle, then more lint and more variety, so every run ends.
  function openConfig(mode, seed, day) {
    return { mode, seed, day: day || '', turn: 4, dir: 'cw', goals: [], pre: mode === 'daily' ? 6 : 0,
      preLint: mode === 'daily' ? 2 : 0, lintFrom: 12, ramp: true, lint: 0, w: null, eat: true };
  }
  // Numbered loads: goals grow, clothes get more varied, lint arrives, and the drum changes habits.
  const HAND = [
    { goals: [['make', 2, 3]], w: [1], force: [1, 1, 1, 1, 1, 1], startSock: true },
    { goals: [['make', 3, 3]], w: [1] },
    { goals: [['make', 3, 5], ['chain', 2, 2]], w: [3, 1] },
    { goals: [['lint', 0, 6]], w: [3, 2], lint: 0.15, preLint: 3 },
    { goals: [['make', 4, 4]], w: [4, 2, 1], pre: 3 },
    { goals: [['make', 4, 4], ['lint', 0, 6]], w: [4, 3, 1], lint: 0.13, preLint: 3 },
    { goals: [['make', 5, 2], ['chain', 3, 1]], w: [4, 3, 1], pre: 4 },
    { goals: [['make', 5, 3], ['lint', 0, 8]], w: [4, 3, 2], lint: 0.15, preLint: 4 },
  ];
  // Drop limits for loads 5..80, measured by test/caps.js so that a good share of ordinary players just makes it.
  const CAPS = [22, 26, 20, 48, 42, 30, 42, 38, 42, 30, 33, 43, 55, 41, 63, 51, 39, 49, 59, 54, 52, 53, 50, 96, 72, 40, 126, 64, 74, 84, 56, 82, 100, 38, 47, 76, 72, 117, 97, 61, 48, 158, 84, 69, 126, 51, 80, 136, 83, 76, 93, 54, 109, 134, 76, 81, 134, 47, 64, 144, 71, 63, 120, 76, 119, 123, 105, 48, 155, 54, 71, 0, 67, 63, 117, 77];
  // After load 45 only layouts that proved fair are used, in this order, again and again.
  const FAIR = [47, 49, 50, 51, 53, 54, 56, 58, 59, 61, 62, 63, 65, 66, 67, 70, 71, 72, 74, 75, 77, 78];
  function loadConfig(num) {
    const n = num <= 45 ? num : FAIR[(num - 46) % FAIR.length], c = layout(n);
    c.n = num; if (n >= 5) c.max = CAPS[n - 5];
    return c;
  }
  function layout(n) {
    const seed = hashStr('load-' + n), h = HAND[n - 1];
    const c = { mode: 'load', n, seed, day: '', turn: 4, dir: 'cw', pre: 0, preLint: 0, lintFrom: 3, ramp: false, lint: 0, w: [1], eat: n >= 3 };
    if (h) return Object.assign(c, h, { goals: h.goals.map(goal) });
    const d = Math.min(1, (n - 9) / 36), k = (n - 9) % 6;       // d: how hard, k: flavour
    c.w = [6, 5, 3 + d, 1.5 + 2.5 * d, 0.5 + 3.5 * d, 3 * d];
    c.lint = 0.13 + 0.17 * d;
    c.pre = 4 + Math.round(3 * d); c.preLint = 2 + Math.round(3 * d);
    if (n >= 11 && n % 3 === 2) c.dir = 'ccw';
    if (n >= 16 && n % 4 === 0) c.dir = 'alt';
    if (n >= 13 && n % 5 === 3) c.turn = 3;
    const up = (a, b) => Math.round(a + (b - a) * d);
    const goals = [
      [['make', 5, up(3, 7)], ['lint', 0, up(6, 14)]],
      [['make', 4, up(6, 12)], ['chain', 3, up(1, 3)]],
      [['lint', 0, up(10, 24)], ['make', 5, up(2, 6)]],
      [['make', 6, up(2, 5)], ['lint', 0, up(5, 14)]],
      [['make', 5, up(4, 9)], ['chain', 3, up(2, 4)]],
      d < 0.3 ? [['make', 6, 2], ['make', 4, 5]] : [['make', 7, up(1, 3)], ['lint', 0, up(4, 12)]],
    ][k];
    c.goals = goals.map(goal);
    return c;
  }
  function goal(a) { return { k: a[0], l: a[1], n: a[2], have: 0 }; }

  function rawLint(c, i) {
    if (i < c.lintFrom) return false;
    const p = c.ramp ? Math.min(RAMP.p0 + (i - 12) * RAMP.dp, RAMP.max) : c.lint;
    return rnd(c.seed, i, 1) < p;
  }
  // What the i-th drop of a run is.
  function itemAt(c, i) {
    if (c.force && i < c.force.length) return c.force[i];
    if (rawLint(c, i) && !(rawLint(c, i - 1) && rawLint(c, i - 2))) return LINT;   // never three in a row
    let w = c.w;
    if (!w) w = RAMP.w[i < RAMP.at[0] ? 0 : i < RAMP.at[1] ? 1 : i < RAMP.at[2] ? 2 : i < RAMP.at[3] ? 3 : 4];
    return 1 + pick(w, rnd(c.seed, i, 2));
  }

  // ---------- state ----------
  // Plain JSON object, so a run can be saved and restored as is.
  function create(cfg) {
    const s = { cfg: JSON.parse(JSON.stringify(cfg)), g: [], i: 0, spin: 0, turns: 0, score: 0, nid: 1,
      over: false, won: false, rescued: false, bestChain: 0, top: 1 };
    s.goals = s.cfg.goals; delete s.cfg.goals;
    for (let r = 0; r < N; r++) s.g.push(new Array(N).fill(null));
    if (cfg.startSock) s.g[N - 1][2] = cell(s, 1);
    const total = cfg.pre + cfg.preLint;
    for (let k = 0, tries = 0; k < total && tries < 200; tries++) {
      const col = Math.floor(rnd(cfg.seed, tries, 7) * N), r = landing(s, col);
      if (r < N - 3) continue;
      const lv = k < cfg.preLint ? LINT : 1 + Math.floor(rnd(cfg.seed, tries, 8) * 3);
      if (lv && neighbours(r, col).some(([a, b]) => s.g[a][b] && s.g[a][b].l === lv)) continue;
      s.g[r][col] = cell(s, lv); k++;
    }
    return s;
  }
  function cell(s, l) { return { id: s.nid++, l }; }
  function neighbours(r, c) {
    const out = [];
    if (r > 0) out.push([r - 1, c]); if (r < N - 1) out.push([r + 1, c]);
    if (c > 0) out.push([r, c - 1]); if (c < N - 1) out.push([r, c + 1]);
    return out;
  }
  // Row where a drop in this column would land, or -1 when the column is full.
  function landing(s, c) { let r = -1; while (r + 1 < N && !s.g[r + 1][c]) r++; return r; }
  function count(s) { let n = 0; for (const row of s.g) for (const x of row) if (x) n++; return n; }
  // The SWAP power trades two places in the queue, so the queue itself stays a pure function of the seed.
  function queued(s, k) { const w = s.sw; return w && k === w.i ? w.a : w && k === w.i + 1 ? w.b : itemAt(s.cfg, k); }
  function current(s) { return queued(s, s.i); }
  function next(s) { return queued(s, s.i + 1); }
  function turnDir(s) { const d = s.cfg.dir; return d === 'ccw' ? -1 : d === 'alt' ? (s.turns % 2 ? -1 : 1) : 1; }

  function settle(s, steps) {
    const moves = [];
    for (let c = 0; c < N; c++) {
      let w = N - 1;
      for (let r = N - 1; r >= 0; r--) {
        const x = s.g[r][c]; if (!x) continue;
        if (r !== w) { s.g[w][c] = x; s.g[r][c] = null; moves.push({ id: x.id, r: w, c, d: w - r }); }
        w--;
      }
    }
    if (moves.length) steps.push({ t: 'fall', moves });
  }

  function groups(s) {
    const seen = new Set(), out = [];
    for (let r = N - 1; r >= 0; r--) for (let c = 0; c < N; c++) {
      const x = s.g[r][c];
      if (!x || x.l === LINT || seen.has(x.id)) continue;
      const cells = [], stack = [[r, c]]; seen.add(x.id);
      while (stack.length) {
        const [a, b] = stack.pop(); cells.push([a, b]);
        for (const [p, q] of neighbours(a, b)) {
          const y = s.g[p][q];
          if (y && y.l === x.l && !seen.has(y.id)) { seen.add(y.id); stack.push([p, q]); }
        }
      }
      if (cells.length > 1) out.push(cells);
    }
    return out;
  }

  function progress(s, k, l, n) {
    for (const g of s.goals) {
      if (g.k !== k || g.have >= g.n) continue;
      if (k === 'make' && g.l !== l) continue;
      if (k === 'chain' && l < g.l) continue;
      g.have = Math.min(g.n, g.have + n);
    }
  }

  // Merge everything that touches, let it fall, repeat. Returns the chain length reached.
  function resolve(s, steps, chain, focusId) {
    for (;;) {
      const gs = groups(s);
      if (!gs.length) return chain;
      gs.sort((a, b) => s.g[a[0][0]][a[0][1]].l - s.g[b[0][0]][b[0][1]].l);   // quilts last: they sweep others
      chain++;
      const step = { t: 'merge', chain, groups: [], pts: 0 };
      for (const cells of gs) {
        if (cells.some(([r, c]) => !s.g[r][c])) continue;     // already swept away by a quilt
        const l = s.g[cells[0][0]][cells[0][1]].l;
        let at = cells.find(([r, c]) => s.g[r][c].id === focusId);
        if (!at) at = cells.slice().sort((a, b) => b[0] - a[0] || Math.abs(a[1] - 2) - Math.abs(b[1] - 2))[0];
        const ids = cells.map(([r, c]) => s.g[r][c].id), lint = [], swept = [];
        for (const [r, c] of cells) for (const [a, b] of neighbours(r, c)) {
          const y = s.g[a][b];
          if (y && y.l === LINT) { lint.push({ id: y.id, r: a, c: b }); s.g[a][b] = null; }
        }
        for (const [r, c] of cells) s.g[r][c] = null;
        let pts, made = null;
        if (l === TOP) {                 // two quilts: the whole neighbourhood comes out fresh
          pts = 3000 * chain;
          for (let r = at[0] - 1; r <= at[0] + 1; r++) for (let c = at[1] - 1; c <= at[1] + 1; c++) {
            const y = s.g[r] && s.g[r][c]; if (!y) continue;
            if (y.l === LINT) lint.push({ id: y.id, r, c }); else swept.push({ id: y.id, r, c });
            s.g[r][c] = null;
          }
        } else {
          made = cell(s, l + 1); s.g[at[0]][at[1]] = made;
          if (l + 1 > s.top) s.top = l + 1;
          pts = 5 * Math.pow(2, l) * (cells.length - 1) * chain;
          progress(s, 'make', l + 1, 1);
        }
        pts += lint.length * 15 * chain;
        if (lint.length) progress(s, 'lint', 0, lint.length);
        step.pts += pts;
        step.groups.push({ ids, r: at[0], c: at[1], l, made: made && made.id, pts, lint, swept });
      }
      s.score += step.pts;
      if (chain > s.bestChain) s.bestChain = chain;
      steps.push(step);
      settle(s, steps);
      focusId = 0;
    }
  }

  function rotate(s, dir) {
    const g = []; for (let r = 0; r < N; r++) g.push(new Array(N).fill(null));
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (!s.g[r][c]) continue;
      if (dir > 0) g[c][N - 1 - r] = s.g[r][c]; else g[N - 1 - c][r] = s.g[r][c];
    }
    s.g = g;
  }

  // Drops the current item in a column. Returns the animation steps, or null if not allowed.
  function play(s, c) {
    if (s.over || s.won || c < 0 || c >= N) return null;
    const r = landing(s, c); if (r < 0) return null;
    const it = cell(s, current(s)), steps = [{ t: 'drop', id: it.id, l: it.l, r, c }];
    s.g[r][c] = it; s.i++;
    let chain = resolve(s, steps, 0, it.id);
    s.spin++;
    if (s.spin >= s.cfg.turn) {
      const dir = turnDir(s);
      s.spin = 0; s.turns++;
      rotate(s, dir); steps.push({ t: 'turn', dir });
      settle(s, steps);
      chain = resolve(s, steps, chain, 0);
    }
    if (chain) progress(s, 'chain', chain, 1);
    finish(s);
    if (s.cfg.eat && !s.won && !s.over) hunger(s, steps, chain);
    return steps;
  }

  // The Sock Eater lives in the drum. Every drop without a merge makes it hungrier, a merge scares it
  // back. When it is full of courage it eats the best piece in the drum and leaves lint behind.
  const HUNGER = 5, WARN = 3;
  function prey(s) {
    let best = null;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const x = s.g[r][c]; if (x && x.l > 1 && (!best || x.l > best.l)) best = { id: x.id, l: x.l, r, c }; }
    return best;
  }
  function hunger(s, steps, chain) {
    const was = s.hungry || 0;
    if (chain) { s.hungry = Math.max(0, was - 2 - chain); if (was >= WARN && s.hungry < WARN) steps.push({ t: 'scared' }); return; }
    s.hungry = was + 1;
    if (s.hungry < HUNGER) return;
    const p = prey(s); s.hungry = 0; if (!p) return;
    const it = cell(s, LINT); s.g[p.r][p.c] = it; s.eaten = (s.eaten || 0) + 1;
    steps.push({ t: 'eat', id: p.id, l: p.l, r: p.r, c: p.c, lint: it.id });
  }

  // Powers bought with buttons. Same return value as play(): animation steps, or null if it would do nothing.
  function boost(s, kind) {
    if (s.over || s.won) return null;
    const steps = []; let chain = 0;
    if (kind === 'swap') { const a = current(s), b = next(s); if (a === b) return null; s.sw = { i: s.i, a: b, b: a }; return steps; }
    if (kind === 'soap') {
      const out = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const x = s.g[r][c]; if (x && x.l === LINT) { out.push({ id: x.id, l: 0, r, c }); s.g[r][c] = null; } }
      if (!out.length) return null;
      steps.push({ t: 'lift', out }); progress(s, 'lint', 0, out.length);
    } else if (kind === 'spin') {
      if (!count(s)) return null;
      const dir = turnDir(s); s.spin = 0; s.turns++; rotate(s, dir); steps.push({ t: 'turn', dir });
    } else return null;
    settle(s, steps); chain = resolve(s, steps, 0, 0);
    if (chain) { progress(s, 'chain', chain, 1); s.hungry = Math.max(0, (s.hungry || 0) - 2 - chain); }
    finish(s); return steps;
  }
  function finish(s) {
    if (s.goals.length && s.goals.every((g) => g.have >= g.n)) s.won = true;
    else {
      s.over = count(s) === N * N; s.out = false;
      if (!s.over && s.cfg.max && s.i >= s.cfg.max + (s.extra || 0)) s.over = s.out = true;    // no drops left
    }
  }

  // One rescue per run: lifts out the lint and the smallest clothes, 10 pieces in all.
  const RESCUE = 10, EXTRA = 8;
  const left = (s) => (s.cfg.max ? Math.max(0, s.cfg.max + (s.extra || 0) - s.i) : -1);
  function rescue(s) {
    if (!s.over || s.rescued) return null;
    if (s.out) { s.extra = EXTRA; s.rescued = true; s.over = s.out = false; return [{ t: 'lift', out: [] }]; }
    const all = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (s.g[r][c]) all.push({ id: s.g[r][c].id, l: s.g[r][c].l, r, c });
    all.sort((a, b) => a.l - b.l || a.r - b.r || a.c - b.c);
    const out = all.slice(0, RESCUE), steps = [{ t: 'lift', out }];
    for (const o of out) s.g[o.r][o.c] = null;
    s.rescued = true; s.over = false;
    settle(s, steps); resolve(s, steps, 0, 0); finish(s);
    return steps;
  }

  const api = { N, LINT, TOP, RESCUE, RAMP, rnd, hashStr, openConfig, loadConfig, itemAt, create, landing, count, current, next, turnDir, play, boost, prey, HUNGER, WARN, EXTRA, left, rescue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(typeof window !== 'undefined' ? window : globalThis);
