// All sound goes through window.Sound. Real files live in audio/ and are listed in FILES.
// Credits are in audio/CREDITS.txt.
(function () {
  'use strict';
  const FILES = {};
  ['music', 'tap', 'drop', 'merge', 'lint', 'turn', 'fresh', 'goal', 'win', 'lose', 'no'].forEach((n) => { FILES[n] = 'audio/' + n + '.mp3'; });
  const VOL = { music: 0.4, tap: 0.6, drop: 0.7, merge: 0.75, lint: 0.7, turn: 0.7, fresh: 0.8, goal: 0.7, win: 0.8, lose: 0.8, no: 0.6 };

  const AC = window.AudioContext || window.webkitAudioContext;
  const buf = {}, holds = new Set();
  let ctx = null, muted = false, musicNode = null, musicGain = null, jingle = null, unlocked = false;

  function silent() { return muted || holds.size > 0; }
  // One rule for everything that must be quiet: mute button, host mute, host pause, ad, hidden page.
  function apply() {
    if (!ctx || !unlocked) return;
    if (silent()) ctx.suspend().catch(() => {});
    else ctx.resume().then(startMusic).catch(() => {});
  }
  function startMusic() {
    if (musicNode || !buf.music || silent()) return;
    musicGain = ctx.createGain(); musicGain.gain.value = VOL.music; musicGain.connect(ctx.destination);
    musicNode = ctx.createBufferSource(); musicNode.buffer = buf.music; musicNode.loop = true;
    musicNode.loopStart = 0.05; musicNode.loopEnd = 128.05;   // the file repeats its first second at the end
    musicNode.connect(musicGain); musicNode.start(0, 0.05);
  }


  function fetchSound(n) {
    return fetch(FILES[n])
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
      .then((b) => { buf[n] = b; })
      .catch(() => {});                        // a missing sound never stops the game
  }
  // The end jingles have their own melody: the music steps aside while they play.
  function stopJingle() { if (jingle) { try { jingle.stop(); } catch (e) {} jingle = null; } }
  function musicTo(v, seconds) {
    if (!musicGain) return;
    const t = ctx.currentTime; musicGain.gain.cancelScheduledValues(t);
    musicGain.gain.setValueAtTime(musicGain.gain.value, t); musicGain.gain.linearRampToValueAtTime(v, t + seconds);
  }

  window.Sound = {
    FILES,
    load(onProgress) {
      if (!AC) return Promise.resolve();
      try { ctx = new AC(); } catch (e) { return Promise.resolve(); }
      const names = Object.keys(FILES).filter((n) => n !== 'music');
      let done = 0;
      return Promise.all(names.map((n) => fetchSound(n).then(() => { done++; if (onProgress) onProgress(done / names.length); })))
        .then(() => { fetchSound('music').then(apply); });   // long file: it joins when ready
    },
    unlock() { if (!unlocked && ctx) { unlocked = true; apply(); } },   // first tap or key
    play(name, rate) {
      if (!ctx || !unlocked || silent()) return;
      if (!buf[name]) return;
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buf[name]; s.playbackRate.value = rate || 1; g.gain.value = VOL[name];
      s.connect(g); g.connect(ctx.destination); s.start();
      if (name === 'win' || name === 'lose') {
        stopJingle(); jingle = s; musicTo(0, 0.15);
        s.onended = () => { if (jingle === s) { jingle = null; musicTo(VOL.music, 1.2); } };
      }
    },
    // A new run cuts the end jingle short and brings the music back.
    calm() { if (jingle) { stopJingle(); musicTo(VOL.music, 0.6); } },
    setMuted(v) { muted = v; apply(); },
    hold(why, on) { if (on) holds.add(why); else holds.delete(why); apply(); },
    get silent() { return silent(); },
  };
})();
