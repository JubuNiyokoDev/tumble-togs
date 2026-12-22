// Tumble Togs drawing kit: palette, own thread lettering, clothes, icons. All shapes are drawn here.
// Look: cut-out felt patches. Ink outline, flat felt colour, one shade, cream stitching.
(function () {
  'use strict';
  const INK = '#2C2446', CREAM = '#FFF4DC', CORAL = '#EE6352', MUSTARD = '#F4B63F', TEAL = '#2FA39A',
    SKY = '#79B7E3', LEAF = '#93B955', ROSE = '#F59FB4', PLUM = '#8C62AE', LINTC = '#B9AFC4';
  const PAL = { INK, CREAM, CORAL, MUSTARD, TEAL, SKY, LEAF, ROSE, PLUM, LINT: LINTC };
  const ITEM_COLOR = [LINTC, CORAL, MUSTARD, TEAL, SKY, LEAF, ROSE, PLUM, CORAL];
  // Machine paints, unlocked by finishing loads: [after load, enamel, rim, wall, wall tile]
  const PAINTS = [
    { at: 0, body: '#FFF4DC', rim: CORAL, wall: '#F6D9A8', tile: '#F2CF96' },
    { at: 4, body: '#DDF1EA', rim: TEAL, wall: '#A9D8CC', tile: '#9CCFC2' },
    { at: 8, body: '#FFE3E4', rim: PLUM, wall: '#F3B9C0', tile: '#EDABB4' },
    { at: 13, body: '#FFF0C2', rim: LEAF, wall: '#C9DB98', tile: '#BDD189' },
    { at: 20, body: '#E4EEFB', rim: MUSTARD, wall: '#9CC4E8', tile: '#8EB9E0' },
    { at: 30, body: '#EADFF5', rim: ROSE, wall: '#B79BD0', tile: '#AC8EC8' },
    // Bought with buttons
    { id: 'dots', cost: 80, body: '#FFF4DC', rim: SKY, wall: '#FBC9A6', tile: '#F5F0D8', pat: 'dots' },
    { id: 'hearts', cost: 160, body: '#FFE3E4', rim: CORAL, wall: '#F9C4C9', tile: '#EE8E95', pat: 'hearts' },
    { id: 'stars', cost: 280, body: '#E7E0FA', rim: PLUM, wall: '#AFC2F0', tile: '#FFF1B0', pat: 'stars' },
    { id: 'candy', cost: 450, body: '#FFFFFF', rim: ROSE, wall: '#FFD9E4', tile: '#B8E6DA', pat: 'candy' },
    // Earned with snowflakes, winter only
    { id: 'ginger', ev: 1, body: '#C98A52', rim: '#FFF4DC', wall: '#B9DDEB', tile: '#FFFFFF', pat: 'snow' },
    { id: 'party', ev: 1, body: '#FFE7A3', rim: '#3D3560', wall: '#C7B6EA', tile: '#F4B63F', pat: 'party' },
  ];

  // ---------- thread lettering: single-stroke letters on a 4 x 6 grid ----------
  const O = 'M2 0C.7 0 0 .9 0 2.2V3.8C0 5.1 .7 6 2 6C3.3 6 4 5.1 4 3.8V2.2C4 .9 3.3 0 2 0Z';
  const F = {
    A: 'M0 6L2 0L4 6M.8 3.9H3.2', B: 'M0 0V6H2.4C3.4 6 4 5.3 4 4.4C4 3.5 3.4 2.8 2.4 2.8H0M0 0H2.1C3 0 3.6 .6 3.6 1.4C3.6 2.2 3 2.8 2.1 2.8',
    C: 'M3.9 1.2C3.5 .4 2.8 0 2 0C.7 0 0 .9 0 2.2V3.8C0 5.1 .7 6 2 6C2.8 6 3.5 5.6 3.9 4.8', D: 'M0 0V6H1.6C3.2 6 4 5 4 3.6V2.4C4 1 3.2 0 1.6 0Z',
    E: 'M3.6 0H0V6H3.6M0 2.9H3', F: 'M3.6 0H0V6M0 2.9H3', G: 'M3.9 1.2C3.5 .4 2.8 0 2 0C.7 0 0 .9 0 2.2V3.8C0 5.1 .7 6 2 6C3.3 6 4 5.2 4 3.9V3.3H2.4',
    H: 'M0 0V6M4 0V6M0 2.9H4', I: 'M0 0V6', J: 'M3 0V4.3C3 5.4 2.4 6 1.5 6C.6 6 0 5.5 0 4.5', K: 'M0 0V6M3.8 0L0 3.6M1.4 2.4L4 6',
    L: 'M0 0V6H3.4', M: 'M0 6V0L2.5 3.6L5 0V6', N: 'M0 6V0L4 6V0', O, P: 'M0 6V0H2.3C3.4 0 4 .7 4 1.7C4 2.7 3.4 3.4 2.3 3.4H0',
    Q: O + 'M2.6 4.4L4.2 6.2', R: 'M0 6V0H2.3C3.4 0 4 .7 4 1.7C4 2.7 3.4 3.4 2.3 3.4H0M1.9 3.4L4 6',
    S: 'M3.8 1.1C3.4 .4 2.8 0 2 0C.9 0 .2 .6 .2 1.5C.2 3.6 3.9 2.4 3.9 4.5C3.9 5.4 3.1 6 2 6C1.1 6 .4 5.6 0 4.8', T: 'M0 0H4M2 0V6',
    U: 'M0 0V3.9C0 5.2 .7 6 2 6C3.3 6 4 5.2 4 3.9V0', V: 'M0 0L2 6L4 0', W: 'M0 0L1.3 6L2.8 1.6L4.3 6L5.6 0', X: 'M0 0L4 6M4 0L0 6', Y: 'M0 0L2 3L4 0M2 3V6', Z: 'M0 0H4L0 6H4',
    0: O, 1: 'M0 1.2L1.5 0V6', 2: 'M.1 1.6C.1 .6 .9 0 2 0C3.1 0 3.9 .6 3.9 1.7C3.9 3.2 1.5 4.2 0 6H4', 3: 'M.2 0H3.7L1.8 2.4C3.2 2.4 4 3.1 4 4.2C4 5.3 3.2 6 2 6C1 6 .3 5.6 0 4.8',
    4: 'M3 6V0L0 4.2H4', 5: 'M3.6 0H.5L.2 2.7C.7 2.4 1.3 2.2 2 2.2C3.2 2.2 4 3 4 4.1C4 5.2 3.2 6 1.9 6C1 6 .3 5.6 0 4.9', 6: 'M3.4 .3C1.5 .3 0 2 0 4C0 5.2 .8 6 2 6C3.2 6 4 5.2 4 4.1C4 3 3.2 2.3 2.1 2.3C1.1 2.3 .3 2.8 0 3.8',
    7: 'M0 0H4L1.4 6', 8: 'M2 2.8C.9 2.8 .3 2.2 .3 1.4C.3 .6 .9 0 2 0C3.1 0 3.7 .6 3.7 1.4C3.7 2.2 3.1 2.8 2 2.8C.8 2.8 0 3.4 0 4.4C0 5.4 .8 6 2 6C3.2 6 4 5.4 4 4.4C4 3.4 3.2 2.8 2 2.8Z',
    9: 'M.6 5.7C2.5 5.7 4 4 4 2C4 .8 3.2 0 2 0C.8 0 0 .8 0 1.9C0 3 .8 3.7 1.9 3.7C2.9 3.7 3.7 3.2 4 2.2',
    '+': 'M0 3H3M1.5 1.5V4.5', '-': 'M0 3H2', ':': 'M0 1.8V1.9M0 4.6V4.7', '/': 'M2.6 0L0 6', '!': 'M0 0V3.9M0 5.9V6', '.': 'M0 5.9V6', ',': 'M.1 5.9L-.3 6.9',
    '?': 'M.1 1.5C.2 .5 .9 0 1.9 0C3 0 3.8 .6 3.8 1.6C3.8 2.9 1.9 3 1.9 4.2M1.9 5.9V6', '\u00a1': 'M0 2.1V6M0 0V.1', '\u00bf': 'M3.7 4.5C3.6 5.5 2.9 6 1.9 6C.8 6 0 5.4 0 4.4C0 3.1 1.9 3 1.9 1.8M1.9 .1V0', "'": 'M0 0V1.4',
    // Cyrillic letters that do not look like Latin ones
    '\u0411': 'M3.7 0H0V6H2.3C3.3 6 4 5.4 4 4.3C4 3.2 3.3 2.6 2.3 2.6H0', '\u0413': 'M3.4 0H0V6', '\u0414': 'M.8 5L1.6 0H3.6V5M0 6.6V5H4.4V6.6', '\u0416': 'M2.5 0V6M0 0L2.5 3L5 0M0 6L2.5 3L5 6',
    '\u0418': 'M0 0V6L4 0V6', '\u041b': 'M0 6C.8 5.8 1 5 1.2 3.4L1.6 0H4V6', '\u041f': 'M0 6V0H4V6', '\u0423': 'M0 0L2.1 3.7M4 0L1.6 4.9C1.2 5.7 .8 6 .2 6', '\u0424': 'M2.4 0V6M2.4 1C.9 1 0 1.8 0 3C0 4.2 .9 5 2.4 5C3.9 5 4.8 4.2 4.8 3C4.8 1.8 3.9 1 2.4 1Z',
    '\u0426': 'M0 0V6H3.6V0M3.6 6H4.4V7', '\u0427': 'M0 0V2C0 3 .7 3.5 1.7 3.5H4M4 0V6', '\u0428': 'M0 0V6H5V0M2.5 0V6', '\u0429': 'M0 0V6H5V0M2.5 0V6M5 6H5.8V7',
    '\u042a': 'M0 0H1.2V6H2.9C3.9 6 4.5 5.4 4.5 4.4C4.5 3.4 3.9 2.8 2.9 2.8H1.2', '\u042b': 'M0 0V6H1.6C2.6 6 3.2 5.4 3.2 4.4C3.2 3.4 2.6 2.8 1.6 2.8H0M4.6 0V6', '\u042c': 'M0 0V6H2.2C3.3 6 4 5.4 4 4.4C4 3.4 3.3 2.8 2.2 2.8H0',
    '\u042d': 'M.1 1.2C.5 .4 1.2 0 2 0C3.3 0 4 .9 4 2.2V3.8C4 5.1 3.3 6 2 6C1.2 6 .5 5.6 .1 4.8M1.3 2.9H4', '\u042e': 'M0 0V6M0 3H1.4M3.4 0C2.1 0 1.4 .9 1.4 2.2V3.8C1.4 5.1 2.1 6 3.4 6C4.7 6 5.4 5.1 5.4 3.8V2.2C5.4 .9 4.7 0 3.4 0Z', '\u042f': 'M4 6V0H1.7C.6 0 0 .7 0 1.7C0 2.7 .6 3.4 1.7 3.4H4M2.1 3.4L0 6',
  };
  const LOOKALIKE = { '\u0410': 'A', '\u0412': 'B', '\u0415': 'E', '\u0417': '3', '\u041a': 'K', '\u041c': 'M', '\u041d': 'H', '\u041e': 'O', '\u0420': 'P', '\u0421': 'C', '\u0422': 'T', '\u0425': 'X', '\u2019': "'" };
  // Accents, drawn around the middle of the letter before them.
  const MARKS = { '\u0301': 'M-.4 -1L.6 -1.9', '\u0300': 'M.4 -1L-.6 -1.9', '\u0302': 'M-.8 -1L0 -1.8L.8 -1', '\u0303': 'M-1 -1.1C-.5 -1.9 .4 -.8 1 -1.6', '\u0308': 'M-.7 -1.4V-1.3M.7 -1.4V-1.3', '\u0306': 'M-.9 -1.8C-.7 -1 .7 -1 .9 -1.8', '\u0327': 'M0 6.5C.8 6.7 .6 7.6 -.3 7.4' };
  const markP = {}; for (const k in MARKS) markP[k] = new Path2D(MARKS[k]);
  const known = new Map();
  function letters(s) { s = String(s); let v = known.get(s); if (!v) { v = [...s.toUpperCase().normalize('NFD')].map((c) => LOOKALIKE[c] || c); if (known.size > 400) known.clear(); known.set(s, v); } return v; }
  const W = { I: 0, J: 3, L: 3.4, E: 3.6, F: 3.6, M: 5, W: 5.6, 1: 1.5, '+': 3, '-': 2, ':': 0, '/': 2.6, '!': 0, '.': 0, ',': 0, ' ': 1.4, '?': 3.8, '\u00a1': 0, '\u00bf': 3.8, "'": 0, '\u0413': 3.4, '\u0414': 4.4, '\u0416': 5, '\u0424': 4.8, '\u0426': 4.4, '\u0428': 5, '\u0429': 5.8, '\u042a': 4.5, '\u042b': 4.6, '\u042e': 5.4 };
  const gw = (ch) => (ch in W ? W[ch] : 4);
  const GAP = 2.05;
  const glyph = {}; for (const k in F) glyph[k] = new Path2D(F[k]);
  function textWidth(str, size) {
    let w = 0; for (const ch of letters(str)) if (!MARKS[ch]) w += gw(ch) + GAP;
    return (w - GAP) * size / 6;
  }
  // size is the capital height. y is the middle of the letters.
  function text(ctx, str, x, y, size, color, align, weight) {
    const k = size / 6, w = textWidth(str, size);
    let gx = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    ctx.save();
    ctx.strokeStyle = color; ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = weight || 1.12;
    ctx.translate(gx, y - size / 2); ctx.scale(k, k);
    let back = 0;
    for (const ch of letters(str)) {
      if (MARKS[ch]) { ctx.translate(-back, 0); ctx.stroke(markP[ch]); ctx.translate(back, 0); continue; }
      if (glyph[ch]) ctx.stroke(glyph[ch]);
      ctx.translate(gw(ch) + GAP, 0); back = gw(ch) / 2 + GAP;
    }
    ctx.restore();
  }
  // Text that never grows wider than maxW.
  function fitText(ctx, str, x, y, size, maxW, color, align, weight) {
    const w = textWidth(str, size); text(ctx, str, x, y, w > maxW ? size * maxW / w : size, color, align, weight);
  }
  // Logo word: felt letters with stitching, each one knocked over a little by the drum.
  function logo(ctx, word, x, y, size, t) {
    const cols = [CORAL, MUSTARD, TEAL, SKY, ROSE, LEAF, PLUM], tilt = [-0.1, 0.07, -0.04, 0.1, -0.08, 0.05];
    const gap = 3.5, k = size / 6; let w = -gap; for (const ch of word) w += gw(ch) + gap;
    let gx = x - w * k / 2;
    for (let pass = 0; pass < 2; pass++) {
      let px = gx, i = 0;
      for (const ch of word) {
        if (!glyph[ch]) { px += (gw(ch) + gap) * k; continue; }
        const g = gw(ch), a = tilt[i % 6] + Math.sin(t * 1.6 + i) * 0.025, up = (i % 2 ? 0.35 : -0.2);
        ctx.save(); ctx.translate(px + g * k / 2, y); ctx.rotate(a); ctx.scale(k, k); ctx.translate(-g / 2, -3 + up);
        ctx.lineCap = ctx.lineJoin = 'round';
        if (!pass) { ctx.strokeStyle = INK; ctx.lineWidth = 3.1; ctx.translate(0, 0.35); ctx.stroke(glyph[ch]); ctx.translate(0, -0.35); ctx.stroke(glyph[ch]); }
        else {
          ctx.strokeStyle = cols[(i + word.length) % 7]; ctx.lineWidth = 2.2; ctx.stroke(glyph[ch]);
          ctx.strokeStyle = CREAM; ctx.lineWidth = 0.26; ctx.setLineDash([0.75, 0.7]); ctx.stroke(glyph[ch]);
        }
        ctx.restore();
        px += (g + gap) * k; i++;
      }
    }
  }

  // ---------- felt patches ----------
  const LW = 0.11;
  function patch(g, d, fill, noShade) {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    g.fillStyle = fill; g.fill(p);
    if (!noShade) {
      g.save(); g.clip(p); g.fillStyle = INK; g.globalAlpha = 0.17;
      const q = new Path2D(); q.rect(-2, -2, 4, 4); q.addPath(p, new DOMMatrix([1, 0, 0, 1, -0.13, -0.13]));
      g.fill(q, 'evenodd'); g.restore();
    }
    g.strokeStyle = INK; g.lineWidth = LW; g.stroke(p);
  }
  function stitch(g, d, color, w) {
    g.save(); g.strokeStyle = color || CREAM; g.lineWidth = w || 0.05; g.setLineDash([0.12, 0.1]); g.stroke(new Path2D(d)); g.restore();
  }
  function line(g, d, color, w) { g.strokeStyle = color; g.lineWidth = w; g.stroke(new Path2D(d)); }
  function within(g, d, fn) { g.save(); g.clip(new Path2D(d)); fn(); g.restore(); }
  function rr(x, y, w, h, r) { const p = new Path2D(); p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath(); return p; }

  const ITEMS = [
    function lint(g) {
      line(g, 'M-.62 -.5L-.86 -.72M.1 -.74L.16 -.98M.66 -.4L.92 -.56M.7 .4L.94 .56M-.7 .34L-.95 .46', INK, 0.07);
      const p = new Path2D();
      for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, r = 0.72 + 0.09 * Math.sin(a * 9); p.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.94); }
      p.closePath(); patch(g, p, LINTC);
      line(g, 'M-.44 .34C-.3 .5 -.1 .52 .02 .42M.2 .5C.34 .5 .46 .4 .5 .3', '#8F84A0', 0.06);
      for (const s of [-1, 1]) {
        g.fillStyle = CREAM; g.beginPath(); g.arc(s * 0.25, -0.1, 0.2, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.06; g.stroke();
        g.fillStyle = INK; g.beginPath(); g.arc(s * 0.2, -0.05, 0.09, 0, 7); g.fill();
        line(g, s < 0 ? 'M-.5 -.4L-.1 -.27' : 'M.5 -.4L.1 -.27', INK, 0.1);
      }
      line(g, 'M-.12 .26C-.04 .18 .06 .18 .14 .26', INK, 0.07);
    },
    function sock(g) {
      const d = 'M-.5 -.86H.2V.02C.2 .2 .34 .24 .52 .28C.98 .38 .98 .88 .52 .88H-.02C-.36 .88 -.5 .66 -.5 .4Z';
      patch(g, d, CORAL);
      within(g, d, () => { g.fillStyle = CREAM; g.fillRect(-1, -0.42, 2, 0.15); g.fillRect(-1, -0.12, 2, 0.15); g.fillStyle = MUSTARD; g.beginPath(); g.arc(0.86, 0.62, 0.34, 0, 7); g.fill(); g.beginPath(); g.arc(-0.5, 0.86, 0.36, 0, 7); g.fill(); });
      line(g, d, INK, LW); patch(g, rr(-0.58, -0.92, 0.86, 0.3, 0.1), CREAM);
    },
    function mitten(g) {
      patch(g, 'M-.36 .28C-.66 .3 -.98 .02 -.9 -.22C-.82 -.42 -.58 -.34 -.42 -.1Z', MUSTARD);
      patch(g, 'M-.42 .5V-.22C-.42 -.68 -.2 -.92 .12 -.92C.46 -.92 .68 -.68 .68 -.24V.5Z', MUSTARD);
      line(g, 'M.12 -.42C-.02 -.62 -.24 -.42 .12 -.08C.48 -.42 .26 -.62 .12 -.42Z', CORAL, 0.1);
      patch(g, rr(-0.52, 0.42, 1.3, 0.46, 0.14), CREAM);
      line(g, 'M-.22 .54V.76M.06 .54V.76M.34 .54V.76', '#D9C7A6', 0.07);
    },
    function beanie(g) {
      g.fillStyle = MUSTARD; patch(g, (() => { const p = new Path2D(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, r = 0.25 + 0.035 * Math.sin(a * 8); p.lineTo(Math.cos(a) * r, -0.72 + Math.sin(a) * r); } p.closePath(); return p; })(), MUSTARD);
      const d = 'M-.76 .44C-.8 -.3 -.44 -.62 0 -.62C.44 -.62 .8 -.3 .76 .44Z'; patch(g, d, TEAL);
      within(g, d, () => line(g, 'M-.9 .12L-.6 -.12L-.3 .12L0 -.12L.3 .12L.6 -.12L.9 .12', CREAM, 0.1)); line(g, d, INK, LW);
      patch(g, rr(-0.88, 0.32, 1.76, 0.48, 0.2), CREAM);
      line(g, 'M-.56 .44V.68M-.28 .44V.68M0 .44V.68M.28 .44V.68M.56 .44V.68', '#D9C7A6', 0.07);
    },
    function scarf(g) {
      const tail = 'M-.02 -.1L.5 -.16L.62 .72L.08 .78Z';
      line(g, 'M.14 .78L.16 .94M.3 .76L.32 .93M.46 .74L.48 .91', INK, 0.08);
      patch(g, tail, SKY);
      within(g, tail, () => { g.fillStyle = CREAM; g.save(); g.rotate(-0.1); g.fillRect(-1, 0.34, 2, 0.14); g.fillRect(-1, 0.58, 2, 0.1); g.restore(); }); line(g, tail, INK, LW);
      const ring = 'M-.88 -.42C-.88 -.8 -.42 -.88 0 -.88C.42 -.88 .88 -.8 .88 -.42C.88 .02 .44 .16 0 .16C-.44 .16 -.88 .02 -.88 -.42Z'; patch(g, ring, SKY);
      within(g, ring, () => line(g, 'M-.6 -.3L-.74 .1M-.26 -.2L-.32 .3M.6 -.3L.74 .1', CREAM, 0.14)); line(g, ring, INK, LW);
      patch(g, 'M-.5 -.5C-.5 -.66 -.2 -.68 0 -.68C.2 -.68 .5 -.66 .5 -.5C.5 -.34 .24 -.3 0 -.3C-.24 -.3 -.5 -.34 -.5 -.5Z', '#47739F', true);
    },
    function shorts(g) {
      const d = 'M-.72 -.6H.72L.94 .66C.7 .8 .36 .8 .16 .72L0 .08L-.16 .72C-.36 .8 -.7 .8 -.94 .66Z'; patch(g, d, LEAF);
      within(g, d, () => line(g, 'M-.92 .46C-.6 .58 -.34 .58 -.1 .5M.92 .46C.6 .58 .34 .58 .1 .5', CREAM, 0.13)); line(g, d, INK, LW);
      patch(g, rr(-0.78, -0.78, 1.56, 0.32, 0.1), CREAM);
      line(g, 'M-.02 -.58C-.2 -.3 -.24 -.24 -.16 -.1M.02 -.58C.2 -.36 .2 -.26 .14 -.16', INK, 0.07);
      stitch(g, 'M.42 -.34C.44 -.1 .6 .04 .8 .02');
    },
    function shirt(g) {
      const d = 'M-.36 -.78L-.96 -.42L-.74 .06L-.5 -.06V.84H.5V-.06L.74 .06L.96 -.42L.36 -.78C.24 -.54 -.24 -.54 -.36 -.78Z'; patch(g, d, ROSE);
      line(g, 'M-.36 -.78C-.24 -.5 .24 -.5 .36 -.78', CREAM, 0.1); line(g, d, INK, LW);
      star(g, 0, 0.18, 0.33); g.fillStyle = MUSTARD; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.07; g.stroke();
      stitch(g, 'M-.42 .7H.42M-.84 -.36L-.66 0M.84 -.36L.66 0');
    },
    function sweater(g) {
      patch(g, 'M-.42 -.68L-.78 -.46L-.98 .52L-.64 .62L-.4 .0Z', PLUM); patch(g, 'M.42 -.68L.78 -.46L.98 .52L.64 .62L.4 .0Z', PLUM);
      const d = 'M-.34 -.72H.34C.5 -.7 .54 -.6 .54 -.4V.7H-.54V-.4C-.54 -.6 -.5 -.7 -.34 -.72Z'; patch(g, d, PLUM);
      within(g, d, () => { g.fillStyle = CREAM; g.fillRect(-1, -0.2, 2, 0.5); line(g, 'M-.7 .16L-.46 -.06L-.22 .16L0 -.06L.22 .16L.46 -.06L.7 .16', CORAL, 0.11); }); line(g, d, INK, LW);
      patch(g, rr(-0.6, 0.62, 1.2, 0.26, 0.09), MUSTARD); patch(g, rr(-0.32, -0.92, 0.64, 0.28, 0.1), MUSTARD);
      line(g, 'M-.95 .36L-.6 .46M.95 .36L.6 .46', MUSTARD, 0.12);
    },
    function quilt(g) {
      const p = rr(-0.9, -0.9, 1.8, 1.8, 0.22), c = [CORAL, MUSTARD, TEAL, SKY, CREAM, ROSE, LEAF, PLUM, MUSTARD];
      patch(g, p, CREAM); g.save(); g.clip(p);
      for (let i = 0; i < 9; i++) { g.fillStyle = c[i]; g.fillRect(-0.9 + (i % 3) * 0.6, -0.9 + Math.floor(i / 3) * 0.6, 0.6, 0.6); }
      g.fillStyle = INK; g.globalAlpha = 0.15; g.fillRect(-0.9, 0.76, 1.8, 0.2); g.fillRect(0.76, -0.9, 0.2, 1.66); g.globalAlpha = 1;
      line(g, 'M-.3 -.9V.9M.3 -.9V.9M-.9 -.3H.9M-.9 .3H.9', INK, 0.05); g.restore();
      stitch(g, 'M-.76 -.76H.76V.76H-.76Z', CREAM, 0.055);
      heart(g, 0, 0.02, 0.24); g.fillStyle = CORAL; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.06; g.stroke();
      g.strokeStyle = INK; g.lineWidth = LW; g.stroke(p);
    },
  ];
  function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.5 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
  function heart(g, x, y, r) { g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.45); g.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9); g.closePath(); }

  // Clothes are drawn once per size, then blitted: cheap on slow phones.
  let cache = new Map();
  function clearCache() { cache.clear(); }
  function sprite(l, px, ghost) {
    const key = l + '|' + px + (ghost ? 'g' : ''); let c = cache.get(key); if (c) return c;
    if (cache.size > 160) cache.clear();
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(px * 2.24);
    const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(px, px); g.lineCap = g.lineJoin = 'round';
    ITEMS[l](g);
    if (ghost) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = INK; g.fillRect(0, 0, c.width, c.height); }
    cache.set(key, c); return c;
  }
  // r: radius in world units, k: device pixels per world unit.
  function item(ctx, l, x, y, r, k, sx, sy, ghost) {
    const c = sprite(l, Math.max(4, Math.round(r * k)), ghost), w = c.width / k;
    ctx.drawImage(c, x - w / 2 * (sx || 1), y - w / 2 * (sy || 1), w * (sx || 1), w * (sy || 1));
  }

  // ---------- icons ----------
  const ICONS = { share: 'M-.85 .75C-.8 -.1 -.2 -.4 .3 -.4M.05 -.85L.85 -.4L.05 .1',
    home: 'M-.8 -.05L0 -.8L.8 -.05M-.55 -.2V.75H.55V-.2M-.15 .75V.25H.15V.75',
    sound: 'M-.8 -.28H-.45L0 -.68V.68L-.45 .28H-.8ZM.32 -.32C.52 -.14 .52 .14 .32 .32M.58 -.6C.96 -.26 .96 .26 .58 .6',
    mute: 'M-.8 -.28H-.45L0 -.68V.68L-.45 .28H-.8ZM.35 -.27L.88 .27M.88 -.27L.35 .27',
    check: 'M-.7 .05L-.2 .55L.75 -.55', again: 'M.62 -.42A.75 .75 0 1 0 .75 .1M.7 -.85V-.38H.24',
    lock: 'M-.55 -.05H.55V.75H-.55ZM-.35 -.05V-.38C-.35 -.9 .35 -.9 .35 -.38V-.05M0 .28V.42',
    ad: 'M-.85 -.6H.85V.6H-.85ZM-.2 -.28V.28L.3 0Z', next: 'M-.4 -.65L.35 0L-.4 .65',
    swap: 'M-.8 -.35H.7M.35 -.75L.75 -.35L.35 .02M.8 .4H-.7M-.35 0L-.75 .4L-.35 .8', soap: 'M-.7 .1H.7V.75H-.7ZM-.35 -.35A.2 .2 0 1 0 -.34 -.36M.25 -.6A.28 .28 0 1 0 .26 -.61',
    bag: 'M-.75 -.15H.75L.55 .75H-.55ZM-.45 -.15C-.45 -.85 .45 -.85 .45 -.15M-.2 .1V.5M.2 .1V.5', gift: 'M-.75 -.3H.75V0H-.75ZM-.62 0V.75H.62V0M0 -.3V.75M0 -.3C-.2 -.9 -.75 -.75 -.5 -.3M0 -.3C.2 -.9 .75 -.75 .5 -.3',
    flake: 'M0 -.85V.85M-.74 -.42L.74 .42M-.74 .42L.74 -.42M-.22 -.75L0 -.5L.22 -.75M-.22 .75L0 .5L.22 .75', shop: 'M-.7 -.1V.75H.7V-.1M-.85 -.7H.85L.75 -.1C.5 .15 .25 .05 .25 -.1C.1 .1 -.1 .1 -.25 -.1C-.25 .05 -.5 .15 -.75 -.1Z',
    calendar: 'M-.7 -.55H.7V.75H-.7ZM-.7 -.15H.7M-.35 -.8V-.4M.35 -.8V-.4M-.3 .3L-.05 .52L.35 .1',
    spin: 'M.62 -.42A.75 .75 0 1 0 .75 .1M.7 -.85V-.38H.24M-.22 -.22H.22V.22H-.22Z',
  };
  const iconP = {}; for (const k in ICONS) iconP[k] = new Path2D(ICONS[k]);
  function icon(ctx, name, x, y, r, color, w) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r, r); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.lineWidth = w || 0.2; ctx.stroke(iconP[name]); ctx.restore();
  }
  // Pointing glove: the tutorial hand. The fingertip is at (x, y).
  const GLOVE = 'M-.16 .1C-.16 -.06 .16 -.06 .16 .1V.72C.3 .62 .46 .68 .48 .82C.62 .76 .76 .84 .77 .98C.92 .94 1.02 1.04 1.02 1.2V1.5C1.02 1.9 .8 2.1 .42 2.1H.2C-.1 2.1 -.24 1.98 -.4 1.74L-.76 1.2C-.88 1 -.62 .82 -.44 1L-.16 1.28Z';
  function hand(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r, r); ctx.rotate(-0.25); ctx.lineCap = ctx.lineJoin = 'round';
    const p = new Path2D(GLOVE); ctx.fillStyle = CREAM; ctx.fill(p); ctx.strokeStyle = INK; ctx.lineWidth = 0.11; ctx.stroke(p);
    ctx.lineWidth = 0.08; ctx.stroke(new Path2D('M.16 .72V1.1M.48 .84V1.14M.77 1V1.2')); ctx.restore();
  }
  function peg(ctx, x, y, r, color) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r, r); ctx.lineJoin = 'round'; ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = 0.22;
    ctx.fill(rr(-0.36, -1, 0.72, 2, 0.24)); ctx.stroke(rr(-0.36, -1, 0.72, 2, 0.24)); ctx.lineWidth = 0.14; ctx.beginPath(); ctx.moveTo(-0.36, -0.1); ctx.lineTo(0.36, -0.1); ctx.moveTo(0, 0.1); ctx.lineTo(0, 0.95); ctx.stroke(); ctx.restore();
  }

  // A sewing button: the money of the game.
  function coin(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r / 10, r / 10); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.fillStyle = MUSTARD; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,220,.8)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, 7); ctx.stroke(); ctx.fillStyle = INK;
    for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { ctx.beginPath(); ctx.arc(a, b, 1.15, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  // The Sock Eater. eyes(): how awake it is, 0..1. jaws(): 0 open, 1 shut.
  function eyes(ctx, x, y, r, wake, look, blink) {
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(x + side * r * 1.15, y); ctx.rotate(side * 0.22); const h = r * (0.25 + 0.75 * wake) * (1 - blink);
      ctx.shadowColor = '#FFD84A'; ctx.shadowBlur = r * wake; ctx.fillStyle = wake > 0.75 ? '#FF5B3A' : '#FFD84A'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.86, Math.max(1, h), 0, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      if (h > r * 0.2) { ctx.fillStyle = '#15101F'; ctx.beginPath(); ctx.ellipse(look * r * 0.34, h * 0.08, r * 0.17, h * 0.74, 0, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  }
  function jaws(ctx, x, y, r, shut) {
    const gap = r * 1.5 * (1 - shut);
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(x, y + side * gap * 0.62); ctx.scale(1, side);
      ctx.fillStyle = '#5B4290'; ctx.strokeStyle = INK; ctx.lineWidth = r * 0.09; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-r * 1.5, 0); ctx.quadraticCurveTo(-r * 1.4, r * 1.5, 0, r * 1.55); ctx.quadraticCurveTo(r * 1.4, r * 1.5, r * 1.5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // stitched patches and a red gum: it is made of the clothes it ate
      ctx.fillStyle = CORAL; ctx.beginPath(); ctx.moveTo(-r * 1.42, 0); ctx.quadraticCurveTo(0, r * 0.62, r * 1.42, 0); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.setLineDash([r * 0.16, r * 0.13]); ctx.strokeStyle = 'rgba(255,244,220,.65)'; ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.moveTo(-r * 1.2, r * 0.62); ctx.quadraticCurveTo(0, r * 1.75, r * 1.2, r * 0.62); ctx.stroke(); ctx.restore();
      ctx.fillStyle = CREAM; ctx.strokeStyle = INK; ctx.lineWidth = r * 0.07;
      for (let i = -3; i < 3; i++) { const a = i * r * 0.47 + (side > 0 ? 0 : r * 0.12); ctx.beginPath(); ctx.moveTo(a, r * 0.08); ctx.lineTo(a + r * 0.235, -r * 0.42); ctx.lineTo(a + r * 0.47, r * 0.08); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
  }
  window.Art = { coin, eyes, jaws, heart, PAL, PAINTS, ITEM_COLOR, text, fitText, textWidth, logo, item, icon, hand, peg, star, rr, clearCache };
})();
