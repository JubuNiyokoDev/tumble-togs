// Platform adapter: one game, several hosts (plain web, chat apps, portals).
// The game only talks to window.Platform, never to a host SDK directly.
(function () {
  // [not-playgama]
  // AdsGram rewarded block id, from partner.adsgram.ai (public, not a secret).
  const ADSGRAM_BLOCK_ID = '67166';
  const BOT_LINK = 'https://t.me/TumbleTogsBot/play';
  const WEB_LINK = 'https://jubuniyokodev.github.io/tumble-togs/';   // opens anywhere, no Telegram needed
  const linkFor = (param) => BOT_LINK + (param ? '?startapp=' + param : '');
  // [/not-playgama]
  const TITLE = 'Tumble Togs', SAVE_KEY = 'tumble_togs_save';

  const P = {
    name: 'web',
    rewardedAvailable: false,
    init() { return Promise.resolve(); },
    loadingStop() {},
    gameplayStart() {},
    gameplayStop() {},
    happytime() {},
    rewarded() { return Promise.resolve(false); },
    interstitial: null, // () => Promise, set only on hosts that show an ad between runs
    onPause: null, onAudio: null, // set by the game: host asks to pause / mute
    haptic(kind) {},
    language: 'en',               // set by the host; elsewhere also read from the player's settings
    dare: '',                     // challenge in the link that opened the game, untrusted text
    loadingProgress(pct) {},
    shareAvailable: false,
    onCopied: null,               // set by the game: the challenge was copied, not shared
    share(text, param) {},
    addHome: null,                // () => void, when the host can put the game on the home screen
  };

  // ---------- saved progress ----------
  // The game reads and writes P.store only. Everything lives under one key, is read once at the
  // start and written back at most every 800 ms.
  let backend = { read: () => Promise.resolve(null), write: () => Promise.resolve() };
  // [not-playgama]
  backend = {
    read: () => Promise.resolve().then(() => localStorage.getItem(SAVE_KEY)),
    write: (json) => Promise.resolve().then(() => localStorage.setItem(SAVE_KEY, json)),
  };
  P.shareAvailable = true;
  P.language = String(new URLSearchParams(location.search).get('lang') || navigator.language || 'en').slice(0, 2).toLowerCase();
  P.dare = new URLSearchParams(location.search).get('c') || '';
  P.share = (text, param) => {
    return sendLink(TITLE, text, WEB_LINK + (param ? '?c=' + param : ''));
  };
  // No share sheet (most computers) or a frame that forbids it (itch.io): the message is copied instead.
  function copyText(t) {
    const old = () => {
      const e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;left:-999px'; document.body.appendChild(e); e.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} e.remove(); return ok;
    };
    return navigator.clipboard ? navigator.clipboard.writeText(t).then(() => true).catch(old) : Promise.resolve(old());
  }
  // Resolves to true when the message left (or was copied), false when the player cancelled or nothing worked.
  function sendLink(title, text, url) {
    const copy = () => copyText(text + ' ' + url).then((ok) => { if (ok && P.onCopied) P.onCopied(); return !!ok; });
    if (!navigator.share) return copy();
    try { return navigator.share({ title, text, url }).then(() => true, (e) => (e && e.name === 'AbortError' ? false : copy())); } catch (e) { return copy(); }
  }
  // [/not-playgama]
  P.useBackend = (b) => { backend = b; };
  let mem = {}, timer = 0, canWrite = false;
  P.store = {
    load() {
      const late = new Promise((_, no) => setTimeout(() => no(new Error('storage timeout')), 6000));
      return Promise.race([backend.read(), late]).then((v) => {
        const o = typeof v === 'string' ? JSON.parse(v) : v;   // some hosts hand back parsed JSON
        if (o && typeof o === 'object') mem = o;
        canWrite = true;
      }).catch((e) => {
        // A corrupt save may be replaced. A save we could not read must not be overwritten.
        canWrite = e instanceof SyntaxError;
      });
    },
    get(k, d) { return k in mem && mem[k] !== null ? mem[k] : d; },
    set(k, v) { mem[k] = v; if (!timer) timer = setTimeout(P.store.flush, 800); },
    flush() {
      if (!timer) return;
      clearTimeout(timer); timer = 0;
      if (canWrite) backend.write(JSON.stringify(mem)).catch(() => {});
    },
  };

  // [not-playgama]
  // Telegram Mini App: Telegram passes its launch data in the URL hash.
  const inTelegram = /tgWebAppData|tgWebAppPlatform/.test(location.hash + location.search);
  if (inTelegram) {
    P.name = 'telegram';
    P.init = () => new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://telegram.org/js/telegram-web-app.js';
      s.onload = () => {
        const tg = window.Telegram && window.Telegram.WebApp;
        if (tg) {
          tg.ready();
          tg.expand();
          if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
          if (tg.setHeaderColor) tg.setHeaderColor('#F6D9A8');
          if (tg.setBackgroundColor) tg.setBackgroundColor('#F6D9A8');
          P.haptic = (kind) => {
            const h = tg.HapticFeedback;
            if (!h) return;
            if (kind === 'merge') h.impactOccurred('light');
            else if (kind === 'lose') h.notificationOccurred('error');
            else if (kind === 'drop') h.selectionChanged();
          };
          P.shareAvailable = !!BOT_LINK;
          const start = tg.initDataUnsafe || {};
          if (start.start_param) P.dare = String(start.start_param);
          if (start.user && start.user.language_code) P.language = String(start.user.language_code).slice(0, 2).toLowerCase();
          if (tg.addToHomeScreen && tg.isVersionAtLeast && tg.isVersionAtLeast('8.0')) P.addHome = () => { try { tg.addToHomeScreen(); } catch (e) {} };
          P.share = (text, param) => {
            const url = 'https://t.me/share/url?url=' + encodeURIComponent(linkFor(param)) + '&text=' + encodeURIComponent(text);
            if (tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank');
          };
        }
        if (!ADSGRAM_BLOCK_ID) return resolve();
        const ad = document.createElement('script');
        ad.src = 'https://sad.adsgram.ai/js/sad.min.js';
        ad.onload = () => {
          try {
            const controller = window.Adsgram.init({ blockId: ADSGRAM_BLOCK_ID });
            P.rewardedAvailable = true;
            // Rewarded: resolves only when the ad was watched to the end.
            P.rewarded = () => controller.show().then(() => true).catch(() => false);
          } catch (e) {}
          resolve();
        };
        ad.onerror = () => resolve();
        document.head.appendChild(ad);
      };
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
  }

  // CrazyGames: their SDK is filled in for the Full Launch build (sdk loaded by their page).
  if (window.CrazyGames && window.CrazyGames.SDK) {
    const sdk = window.CrazyGames.SDK;
    P.name = 'crazygames'; P.language = 'en'; P.dare = '';
    P.shareAvailable = false;
    P.init = () => sdk.init().catch(() => {});
    P.loadingStop = () => { try { sdk.game.loadingStop(); } catch (e) {} };
    P.gameplayStart = () => { try { sdk.game.gameplayStart(); } catch (e) {} };
    P.gameplayStop = () => { try { sdk.game.gameplayStop(); } catch (e) {} };
    P.happytime = () => { try { sdk.game.happytime(); } catch (e) {} };
    P.rewardedAvailable = true;
    P.rewarded = () => new Promise((resolve) => {
      try {
        sdk.ad.requestAd('rewarded', {
          adFinished: () => resolve(true),
          adError: () => resolve(false),
          adStarted: () => {},
        });
      } catch (e) { resolve(false); }
    });
  }

  // [/not-playgama]
  // Playgama Bridge v2: one build for Playgama and its partner portals.
  // Only the portal zip loads the Bridge script (see tools/build_portals.sh).
  if (window.bridge && window.PORTAL_BUILD === 'playgama') {
    const b = window.bridge;
    const send = (m) => { try { b.platform.sendMessage(m); } catch (e) {} };
    P.name = 'playgama';
    P.shareAvailable = false; // portals do not allow links that leave their site
    backend = {
      read: () => b.storage.get([SAVE_KEY]).then((d) => d[0]),
      write: (json) => b.storage.set([SAVE_KEY], [json]),
    };
    P.loadingProgress = (pct) => { try { b.setGameLoadingProgress(pct); } catch (e) {} };
    P.init = () => b.initialize().then(() => {
      P.language = String(b.platform.language || 'en').slice(0, 2).toLowerCase();
      const ads = b.advertisement, EV = b.EVENT_NAME;
      b.platform.on(EV.PAUSE_STATE_CHANGED, (isPaused) => { if (P.onPause) P.onPause(isPaused); });
      b.platform.on(EV.AUDIO_STATE_CHANGED, (isEnabled) => { if (P.onAudio) P.onAudio(isEnabled); });
      if (P.onAudio && b.platform.isAudioEnabled === false) P.onAudio(false);

      // Runs an ad and resolves with true only if the reward was granted.
      const run = (event, show, stateOf) => new Promise((resolve) => {
        let granted = false, finished = false;
        const done = () => { if (!finished) { finished = true; ads.off(event, onState); resolve(granted); } };
        const onState = (s) => {
          if (s === 'rewarded') granted = true;
          else if (s === 'closed' || s === 'failed') done();
        };
        ads.on(event, onState);
        try { show(); } catch (e) { return done(); }
        // If the host never starts the ad, do not leave the player stuck.
        setTimeout(() => { const s = stateOf(); if (s !== 'loading' && s !== 'opened' && s !== 'rewarded') done(); }, 1500);
      });
      if (ads.isRewardedSupported) {
        P.rewardedAvailable = true;
        P.rewarded = () => run(EV.REWARDED_STATE_CHANGED, () => ads.showRewarded('rescue'), () => ads.rewardedState);
      }
      if (ads.isInterstitialSupported) {
        P.interstitial = () => run(EV.INTERSTITIAL_STATE_CHANGED, () => ads.showInterstitial('between_runs'), () => ads.interstitialState);
      }
    }).catch(() => {});
    P.loadingStop = () => send('game_ready');
    P.gameplayStart = () => send('gameplay_started');
    P.gameplayStop = () => send('gameplay_stopped');
  }

  window.Platform = P;
})();
