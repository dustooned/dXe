import { renderHistory } from './shell/history.js';
import './polyfills.js';
import './style.css';
import './ui/ui.css';
import './scenes/scenes.css';
import { onRouteChange, navigate, getCurrentRoute } from './shell/router.js';
import { loadSave, loadCheckpoint, latestCheckpoint, clearCheckpoint, importSave, hasEnding } from './shell/save.js';
import { CHAPTERS, FIRST_CHAPTER, chapterStatus, featuredChapter } from './chapters/registry.js';
import { decodeRunCode } from './engine/runCode.js';
import { historyLine } from './ui/runCodePanel.js';
import { createLakeGauge } from './ui/lakeGauge.js';
import { queueRunState } from './shell/debug.js';
import { initFx, fadeToBlack, flash, shake } from './shell/fx.js';
import { initFeelzWord } from './shell/feelzWord.js';
import { setJumpHandler } from './shell/debug.js';
import { reloadForNewBuild } from './shell/staleBuild.js';
import { initHud, setVisible as setHudVisible } from './shell/hud.js';
import { initOrientationPause } from './shell/orientationPause.js';
import { startTitleMusic, stopTitleMusic, playStartJingle, playLogoSting, unlockAudio, playLogoSweep, playLogoSlam, startChapterPreview, stopChapterPreview } from './shell/audio.js';

const app = document.getElementById('app');
const canvas = document.createElement('div');
canvas.className = 'dx-canvas';
app.appendChild(canvas);
initFx(canvas);
// Every FEELZ on screen wears the logo colors (shell/feelzWord.js).
initFeelzWord(canvas);

// Every screen renders into this inner layer, which gets wiped wholesale on
// every teardown() and every scene's own re-render (cutsceneScene.render()
// etc. call stageEl.innerHTML = ''). The HUD (settings gear, fast-forward)
// is mounted straight onto dx-canvas instead, one level up, specifically so
// it survives all of that instead of needing to be rebuilt by every screen.
const stage = document.createElement('div');
stage.className = 'dx-stage';
canvas.appendChild(stage);
initHud(canvas);
// A touch phone held sideways: IT pauses the game until it's turned back.
const turnPause = initOrientationPause(app, canvas);
if (import.meta.env.DEV) window.__turnPause = turnPause; // force it without a phone

let currentUnmount = null;

function teardown() {
  currentUnmount?.();
  currentUnmount = null;
  stage.innerHTML = '';
}

// ─── Preloader ────────────────────────────────────────────────────────────────
// Phase 1 — Loading: spinner + flashing "Reticulating Splines..." while assets
//   prefetch. Any tap during this phase unlocks AudioContext early.
// Phase 2 — Logo: inkflo Graphics video plays with audio. Tap skips.
// After logo: returning players (chaptersCompleted > 0) go to chapter select;
//   new players go to the title menu.

const PRELOAD_ASSETS = [
  '/assets/lake-ulysses/sprites/spr_lake_bg_001/spr_lake_bg_001_0000.webp',
  '/assets/lake-ulysses/sprites/spr_bb/spr_bb_0000.webp',
  '/assets/lake-ulysses/audio/lk_01.mp3',
  '/assets/shared/audio/title/snd_lake_title.mp3',
  '/assets/shared/audio/title/snd_titlemusic.mp3',
  '/assets/shared/title/spr_title_bg.png',
  '/assets/shared/title/spr_game_title.png',
];

// Assets are often warm in cache, which would flash the loading phase past
// before it can be read. Hold it on screen long enough to actually register.
const MIN_LOADING_MS = 2200;

// Grace period before checking whether the logo video actually started. A
// video that's going to play is unpaused well inside this; one that's been
// refused is still paused, and waiting out the ceiling below would mean
// staring at a frozen frame.
const PLAY_PROBE_MS = 1200;

// Hard ceiling on the logo phase. The video runs ~10s, so normal playback
// always ends well before this — it only fires if playback starts and then
// stalls without ever reaching 'ended'.
const LOGO_MAX_MS = 15000;

function prefetchAssets() {
  const fetches = Promise.all(
    PRELOAD_ASSETS.map(src =>
      fetch(src, { priority: 'low' }).catch(() => null)
    )
  );
  const minimumHold = new Promise(resolve => setTimeout(resolve, MIN_LOADING_MS));
  return Promise.all([fetches, minimumHold]);
}

// The boot sequence runs the preloader exactly once, before the router takes
// over. Without this gate a leftover hash (#/menu, #/chapter/...) would route
// straight past the intro — and afterLogo() writing #/menu made that leftover
// hash permanent after a single playthrough.
let booted = false;
let bootRoute = null;

function afterLogo() {
  booted = true;
  setHudVisible(true);
  const route = bootRoute;
  bootRoute = null;

  // Only a chapter deep-link is honored (useful for jumping to a scene).
  // A stale #/menu or #/about is ignored — those are hashes the app wrote
  // itself on a previous visit, and obeying them strands you past the intro.
  // A reload in the middle of a run (a crash, a closed tab reopened) comes back
  // to that chapter: if there's a checkpoint for it, pick up there with the
  // saved state instead of starting the chapter over. An explicit link to a
  // different scene (a debug jump) is still honored as-is.
  // A run link (<site>/#r=<code>, engine/runCode.js): the run card.
  if (route && route.screen?.startsWith('r=')) {
    dispatch(route);
    return;
  }

  if (route && route.screen === 'chapter') {
    const cp = loadCheckpoint(route.param);
    if (cp && (!route.startAt || route.startAt === cp.sceneId)) {
      queueRunState(cp.state);
      dispatch({ ...route, startAt: cp.sceneId });
      return;
    }
    dispatch(route);
    return;
  }

  // Everything else lands on the title screen, every time: it's the front
  // door. ENTER from there decides (first time: straight into the story;
  // returning: chapter select).
  goto('title');
}

// navigate(), but still renders when the hash already equals the target —
// assigning an unchanged location.hash fires no hashchange event.
function goto(path) {
  if (location.hash === `#/${path}`) dispatch(getCurrentRoute());
  else navigate(path);
}

function renderPreloader() {
  teardown();

  const screen = document.createElement('div');
  screen.className = 'dx-screen dx-preloader-screen';

  // ── Phase 1: loading indicator ──────────────────────────────────────────────
  const loadingPhase = document.createElement('div');
  loadingPhase.className = 'dx-loading-phase';

  const spinner = document.createElement('div');
  spinner.className = 'dx-preloader-spinner';

  const loadingText = document.createElement('p');
  loadingText.className = 'dx-loading-text dx-press-start';
  loadingText.textContent = 'Reticulating Spines...';

  loadingPhase.appendChild(spinner);
  loadingPhase.appendChild(loadingText);

  // ── Phase 2: logo video ─────────────────────────────────────────────────────
  const logoPhase = document.createElement('div');
  logoPhase.className = 'dx-logo-phase';
  logoPhase.hidden = true;

  const vid = document.createElement('video');
  vid.className = 'dx-preloader-video';
  vid.muted = true;
  vid.playsInline = true;
  vid.appendChild(Object.assign(document.createElement('source'), {
    src: '/assets/shared/sprites/spr_inkflo_logo.webm', type: 'video/webm',
  }));
  vid.appendChild(Object.assign(document.createElement('source'), {
    src: '/assets/shared/sprites/spr_inkflo_logo.mp4', type: 'video/mp4',
  }));

  const skipPrompt = document.createElement('p');
  skipPrompt.className = 'dx-logo-skip dx-press-start';
  skipPrompt.textContent = '▶ TAP TO SKIP';

  logoPhase.appendChild(vid);
  logoPhase.appendChild(skipPrompt);

  screen.appendChild(loadingPhase);
  screen.appendChild(logoPhase);
  stage.appendChild(screen);

  let audioUnlocked = false;

  // Any tap during loading phase unlocks AudioContext early
  screen.addEventListener('click', () => {
    if (!audioUnlocked) { audioUnlocked = true; unlockAudio(); }
  });

  function startLogo() {
    loadingPhase.hidden = true;
    logoPhase.hidden = false;

    // The sting loads async, so a fast skip can land before there's anything to
    // stop. Without this flag the sting starts *after* the logo is gone and
    // plays over the title screen with no handle left to cut it.
    let stingStop = () => {};
    let stingCancelled = false;
    playLogoSting().then(handle => {
      if (stingCancelled) { handle.stop(); return; }
      stingStop = handle.stop.bind(handle);
    }).catch(() => {});

    let finished = false;
    const timers = [];

    function finish() {
      if (finished) return;
      finished = true;
      stingCancelled = true;
      timers.forEach(clearTimeout);
      vid.removeEventListener('ended', finish);
      screen.removeEventListener('click', finish);
      stingStop();
      screen.classList.add('dx-preloader-out');
      const fallback = setTimeout(() => { teardown(); afterLogo(); }, 700);
      screen.addEventListener('transitionend', () => {
        clearTimeout(fallback);
        teardown();
        afterLogo();
      }, { once: true });
    }

    vid.addEventListener('ended', finish, { once: true });
    // Anywhere on the screen skips, not just the video's box.
    screen.addEventListener('click', finish, { once: true });

    // A logo that can't play (iOS Low Power Mode, autoplay policy, an in-app
    // browser, a file that won't load) parks on frame 0, so 'ended' never
    // fires and the only way out of the boot is a tap the player has no reason
    // to know is required. Ways out, because browsers fail this differently:
    // an explicit rejection, the last source failing, and a probe for a clock
    // that hasn't moved (`paused` alone isn't enough: play() clears it even
    // when nothing loads), and a start that never ends.
    vid.play().catch(() => finish());
    vid.lastElementChild.addEventListener('error', finish, { once: true });
    timers.push(setTimeout(() => { if (vid.paused || vid.currentTime === 0) finish(); }, PLAY_PROBE_MS));
    timers.push(setTimeout(finish, LOGO_MAX_MS));
  }

  prefetchAssets().then(startLogo);
  currentUnmount = () => {};
}

function renderTitle() {
  teardown();
  startTitleMusic();
  renderTitleMenu();
}

function renderTitleMenu() {
  stage.innerHTML = '';

  // The title, NES-style: the dithered lake fades in, panning slowly, the DREAM XTREME
  // logo (from the GameMaker beta, still "boiling" frame to frame) arrives
  // split in two, top half from the left and bottom half from the right,
  // they slam together with a flash, the logo strobes, then the menu. A tap
  // skips straight to the finished screen.
  const screen = document.createElement('div');
  screen.className = 'dx-screen dx-title-screen dx-title-intro';
  screen.innerHTML = `
    <div class="dx-title-bg" aria-hidden="true"><div class="dx-title-bg__strip"></div></div>
    <h1 class="dx-title-logo" aria-label="Dream Xtreme">
      <span class="dx-title-logo__half dx-title-logo__half--top"></span>
      <span class="dx-title-logo__half dx-title-logo__half--bottom"></span>
    </h1>
  `;
  const introTimers = [];
  const at = (ms, fn) => introTimers.push(setTimeout(fn, ms));
  at(700, playLogoSweep);
  at(1400, () => {
    playLogoSlam();
    flash('strong', '#ffffff');
    shake('strong');
    screen.classList.add('is-slammed');
  });
  at(2600, () => screen.classList.add('is-ready'));
  screen.addEventListener('pointerdown', () => {
    if (screen.classList.contains('is-ready')) return;
    introTimers.forEach(clearTimeout);
    screen.classList.add('is-skipped', 'is-slammed', 'is-ready');
  });

  const menu = document.createElement('div');
  menu.className = 'dx-menu';

  // A run in progress (the autosave checkpoint): CONTINUE picks it up at the
  // start of the scene it was in, with everything as it was.
  const checkpoint = latestCheckpoint();
  if (checkpoint) {
    const continueBtn = document.createElement('button');
    continueBtn.className = 'dx-btn';
    continueBtn.textContent = 'CONTINUE';
    continueBtn.addEventListener('click', () => {
      queueRunState(checkpoint.state);
      beginTransition(`chapter/${checkpoint.chapterId}/${checkpoint.sceneId}`);
    });
    menu.appendChild(continueBtn);
    // From another build (the chapter's CHECKPOINT_VERSION moved on): no
    // CONTINUE; the chapter would drop it anyway.
    CHAPTERS[checkpoint.chapterId]?.load?.().then((m) => {
      if (m.CHECKPOINT_VERSION === undefined || checkpoint.version === m.CHECKPOINT_VERSION) return;
      clearCheckpoint(checkpoint.chapterId);
      continueBtn.remove();
      enterBtn.textContent = 'ENTER';
    }).catch(() => {});
  }

  const enterBtn = document.createElement('button');
  enterBtn.className = 'dx-btn';
  enterBtn.textContent = checkpoint ? 'NEW GAME' : 'ENTER';
  // Always straight into the story: the label says what it does.
  enterBtn.addEventListener('click', () => beginTransition(`chapter/${FIRST_CHAPTER}`));
  menu.appendChild(enterBtn);

  // Chapter select is always reachable. It used to hide until a chapter was
  // finished (an ending reached), so a player who quit mid-run, with or
  // without a save, had no way in and ENTER just started over. Returning
  // players get the skip-story offer there.
  const chaptersBtn = document.createElement('button');
  chaptersBtn.className = 'dx-btn';
  chaptersBtn.textContent = 'CHAPTERS';
  chaptersBtn.addEventListener('click', () => navigate('menu'));
  menu.appendChild(chaptersBtn);
  screen.appendChild(menu);
  stage.appendChild(screen);

  currentUnmount = stopTitleMusic;
}

// Cuts title music, plays snd_start (6.1s), fades to black over the same
// duration, then navigates. Any tap skips the wait and goes straight in.
function beginTransition(destination) {
  stopTitleMusic();
  const FADE_MS = 6100;

  // The jingle is garnish: if it fails or stalls (an old iPad's WebAudio),
  // the start must still happen, so it never gets to block the fade.
  const silent = { stop() {} };
  Promise.race([
    playStartJingle().catch(() => silent),
    new Promise((resolve) => setTimeout(() => resolve(silent), 3000)),
  ]).then((jingle) => {
    const fade = fadeToBlack(FADE_MS, () => {
      jingle.stop();
      navigate(destination);
    });

    canvas.addEventListener('click', () => {
      jingle.stop();
      fade.skip();
    }, { once: true });
  });
}

// ─── Chapter select ───────────────────────────────────────────────────────────

// The chapter's endings as a grid of slots: the ones you've reached by name,
// the rest as ? — from the shallowest water to the deepest.
function endingsRow(chapterId, chapter, save) {
  if (!chapter.endings) return '';
  // Unfound endings are blank slots ("?"), not broken-looking labels; a count
  // on top says what the grid is.
  const found = chapter.endings.filter(([key]) => hasEnding(save, chapterId, key)).length;
  const chips = chapter.endings.map(([key, name]) => hasEnding(save, chapterId, key)
    ? `<span class="dx-chapter-card__ending is-seen">${name}</span>`
    : '<span class="dx-chapter-card__ending" aria-hidden="true">?</span>').join('');
  return `<span class="dx-chapter-card__endings" aria-label="${found} of ${chapter.endings.length} endings found"><span class="dx-chapter-card__endings-count">ENDINGS ${found}/${chapter.endings.length}</span>${chips}</span>`;
}

function renderMenu() {
  teardown();
  const save = loadSave();
  const screen = document.createElement('div');
  screen.className = 'dx-screen dx-chapters-screen';
  // Behind everything: hovering a chapter (mouse only) fills the screen with
  // its art, black and white, magnified, with an echo of itself drifting
  // behind, like the card's image thrown up on the wall.
  screen.innerHTML = `<div class="dx-chapters-backdrop" aria-hidden="true"><span class="dx-chapters-backdrop__strip"></span><span class="dx-chapters-backdrop__strip is-echo"></span></div><h2 class="dx-title">CHAPTERS</h2>`;
  const backdrop = screen.querySelector('.dx-chapters-backdrop');
  const canHover = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
  function showBackdrop(b) {
    backdrop.style.setProperty('--banner', `url('${b.src}')`);
    backdrop.style.setProperty('--frames', b.frames);
    backdrop.style.setProperty('--frame-steps', b.frames - 1);
    // A tile's width at the main layer's height (120% of the screen).
    backdrop.style.setProperty('--tile-w', `${(screen.clientHeight * 1.2 * b.tile[0] / b.tile[1]).toFixed(1)}px`);
    backdrop.classList.add('is-on');
  }

  // 'Ready to play?' over the chapter's art. A run in progress: offer to pick
  // it up. Played before: offer to skip the story, or start over.
  function askReady(chapterId, chapter, played, checkpoint) {
    const ask = document.createElement('div');
    ask.className = 'dx-chapter-ask';
    const title = document.createElement('p');
    title.className = 'dx-text dx-chapter-ask__title';
    title.textContent = chapter.title;
    const q = document.createElement('p');
    q.className = 'dx-text';
    q.textContent = checkpoint ? 'You left in the middle of this one.' : played ? "You've been here before. Skip the story?" : 'Ready to play?';
    const row = document.createElement('div');
    row.className = 'dx-menu';
    const options = played && chapter.skipTo
      ? [['SKIP STORY', `chapter/${chapterId}/${chapter.skipTo}`], ['FROM THE START', `chapter/${chapterId}`]]
      : [[checkpoint ? 'FROM THE START' : 'PLAY', `chapter/${chapterId}`]];
    if (checkpoint) options.unshift(['CONTINUE', `chapter/${chapterId}/${checkpoint.sceneId}`, checkpoint.state]);
    for (const [label, to, state] of options) {
      const go = document.createElement('button');
      go.className = 'dx-btn';
      go.textContent = label;
      go.addEventListener('click', () => { if (state) queueRunState(state); stopChapterPreview(); navigate(to); });
      row.appendChild(go);
    }
    const back = document.createElement('button');
    back.className = 'dx-btn dx-chapter-ask__back';
    back.textContent = 'BACK';
    back.addEventListener('click', () => {
      ask.remove();
      setAsking(false);
      backdrop.classList.remove('is-on');
      stopChapterPreview();
      menu.querySelector(`[data-chapter="${chapterId}"]`)?.focus({ preventScroll: true });
    });
    row.appendChild(back);
    ask.append(title, q, row);
    screen.appendChild(ask);
    setAsking(true);
    row.querySelector('button').focus({ preventScroll: true });
  }

  // While it asks, the cards and the way out behind it are out of play.
  function setAsking(on) {
    screen.classList.toggle('is-asking', on);
    menu.inert = on;
    nav.inert = on;
  }

  const menu = document.createElement('div');
  menu.className = 'dx-menu';

  const featured = featuredChapter(save, latestCheckpoint());
  for (const [i, [chapterId, chapter]] of Object.entries(CHAPTERS).entries()) {
    // A banner per chapter: its own art panning behind the title. The one to
    // play next is drawn big; one that isn't out yet is a slot, not a button.
    const checkpoint = chapter.soon ? null : loadCheckpoint(chapterId);
    const btn = document.createElement(chapter.soon ? 'div' : 'button');
    btn.className = 'dx-chapter-card';
    btn.dataset.chapter = chapterId;
    btn.classList.toggle('is-featured', chapterId === featured);
    btn.classList.toggle('is-soon', !!chapter.soon);
    const b = chapter.banner;
    if (b) {
      btn.style.setProperty('--banner', `url('${b.src}')`);
      btn.style.setProperty('--frames', b.frames);
      btn.style.setProperty('--frame-steps', b.frames - 1);
      // One tile's width at the card's height (--card-h): the strip is the
      // card plus one tile wide and slides exactly one tile per loop.
      btn.style.setProperty('--tile-w', `calc(${(b.tile[0] / b.tile[1]).toFixed(4)} * var(--card-h))`);
      btn.style.setProperty('--tint', b.tint ?? 'transparent');
    }
    const done = save.chaptersCompleted.includes(chapterId);
    // The art panel (fixed height, so the banner never stretches) and, below
    // it, a black footer band for the endings, free to wrap.
    btn.innerHTML = `<span class="dx-chapter-card__art"><span class="dx-chapter-card__bg" aria-hidden="true"><span class="dx-chapter-card__strip"></span></span><span class="dx-chapter-card__number">CHAPTER ${i + 1}</span><span class="dx-chapter-card__title"></span><span class="dx-chapter-card__meta">${chapterStatus(chapterId, save, checkpoint)}</span></span>${endingsRow(chapterId, chapter, save)}`;
    btn.querySelector('.dx-chapter-card__title').textContent = chapter.title;
    menu.appendChild(btn);
    if (chapter.soon) continue;
    btn.addEventListener('click', () => {
      // Mouse: straight in. Touch: the art fills the screen first and it
      // asks. A returning player, or one mid-run, is always asked.
      if (canHover && !done && !checkpoint) { stopChapterPreview(); navigate(`chapter/${chapterId}`); return; }
      if (b) showBackdrop(b);
      if (chapter.ambience) startChapterPreview(chapter.ambience);
      askReady(chapterId, chapter, done, checkpoint);
    });
    if (canHover && b) {
      btn.addEventListener('mouseenter', () => { showBackdrop(b); if (chapter.ambience) startChapterPreview(chapter.ambience); });
      // Not while it asks: the question sits over this art.
      btn.addEventListener('mouseleave', () => { if (screen.classList.contains('is-asking')) return; backdrop.classList.remove('is-on'); stopChapterPreview(); });
    }
  }

  // Chapters sit right under the heading; the way out (about, title) sits at
  // the foot of the screen, apart from them.
  menu.classList.add('dx-chapters-list');
  screen.appendChild(menu);
  const nav = document.createElement('div');
  nav.className = 'dx-menu dx-chapters-nav';

  const aboutBtn = document.createElement('button');
  aboutBtn.className = 'dx-btn';
  aboutBtn.textContent = 'ABOUT / CREDITS';
  aboutBtn.addEventListener('click', () => navigate('about'));
  nav.appendChild(aboutBtn);

  const titleBtn = document.createElement('button');
  titleBtn.className = 'dx-btn';
  titleBtn.textContent = 'BACK';
  titleBtn.addEventListener('click', () => navigate('title'));
  nav.appendChild(titleBtn);

  screen.appendChild(nav);

  const buildInfo = document.createElement('p');
  buildInfo.className = 'dx-build-info';
  buildInfo.textContent = `BETA · v${__APP_VERSION__} · build ${__BUILD_NUMBER__} · ${__COMMIT_HASH__}`;
  screen.appendChild(buildInfo);

  stage.appendChild(screen);
  currentUnmount = stopChapterPreview;
}

// ─── About ────────────────────────────────────────────────────────────────────

// A run link opened (a scanned QR, a shared link): a read-only card of the
// run, and the choice to bring it into this device's save or start your own.
// Importing merges (engine/runCode.js mergeSave); nothing here is lost.
function renderRunCard(code) {
  teardown();
  const result = decodeRunCode(code);
  const screen = document.createElement('div');
  screen.className = 'dx-screen dx-runcard';
  const title = document.createElement('h2');
  title.className = 'dx-title';
  screen.appendChild(title);
  const line = (text, cls = '', host = screen) => {
    const p = document.createElement('p');
    p.className = `dx-text ${cls}`;
    p.textContent = text;
    host.appendChild(p);
    return p;
  };
  const btn = (text, fn) => {
    const b = document.createElement('button');
    b.className = 'dx-btn';
    b.textContent = text;
    b.addEventListener('click', fn);
    screen.appendChild(b);
    return b;
  };
  const toTitle = () => { history.replaceState(null, '', location.pathname); goto('title'); };
  if (!result.ok) {
    title.textContent = 'RUN CODE';
    line("This code didn't come through right. Try scanning it again, or ask for the link.");
    btn('TITLE SCREEN', toTitle);
    stage.appendChild(screen);
    return;
  }
  const { history: runs, endingsSeen } = result.data;
  const last = runs[runs.length - 1];
  title.textContent = 'RUN CARD';
  if (last) {
    // The run as a card: who, the lake it left, what happened.
    const card = document.createElement('div');
    card.className = 'dx-runcard__card';
    screen.appendChild(card);
    line('FEELZ · LAKE ULYSSES', 'dx-runcard__kicker', card);
    if (last.handle) line(`@${last.handle}`, 'dx-runcard__handle', card);
    card.appendChild(createLakeGauge(last.truthDebt ?? 0).el);
    line(historyLine(last), 'dx-runcard__run', card);
    if (last.heard?.length) line(`HEARD THE STORY OF ${last.heard.join(', ')}`, '', card);
  }
  line(`${endingsSeen.length} ${endingsSeen.length === 1 ? 'ENDING' : 'ENDINGS'} FOUND · ${runs.length} ${runs.length === 1 ? 'RUN' : 'RUNS'} ON THIS CODE`);
  const status = line('', 'dx-runcard__status');
  const imp = btn('IMPORT TO THIS DEVICE', () => {
    importSave(result.data);
    status.textContent = 'IMPORTED. YOUR ENDINGS AND RUNS ARE HERE NOW.';
    imp.disabled = true;
  });
  btn('START YOUR OWN', toTitle);
  stage.appendChild(screen);
}

const CREDIT_SITE_T = 'https://dustooned.com';

function renderAbout() {
  teardown();
  const screen = document.createElement('div');
  screen.className = 'dx-screen dx-about';
  screen.innerHTML = `
    <h1 class="dx-about__logo" role="img" aria-label="Dream Xtreme"></h1>
    <p class="dx-text">Dream Xtreme is an interactive zine. Each chapter is a
    self-contained short story you play with a swipe, a tap, or a click.</p>

    <h3 class="dx-credits__head dx-credits__head--bright">THE CREATORS</h3>
    <div class="dx-about__creators">
      <div class="dx-about__creator">
        <img class="dx-about__avatar" src="/assets/lake-ulysses/characters/therapist/neutral_1.png" alt="The Therapist" width="96" height="96">
        <p class="dx-text dx-credits__name">JT Vernon</p>
      </div>
      <div class="dx-about__creator">
        <img class="dx-about__avatar" src="/assets/lake-ulysses/characters/gabriel/pastor_gabriel.gif" alt="Pastor Gabriel" width="96" height="96">
        <p class="dx-text dx-credits__name"><a href="${CREDIT_SITE_T}" target="_blank" rel="noopener">T'</a></p>
      </div>
    </div>

    <h3 class="dx-credits__head">SPECIAL THANKS</h3>
    <p class="dx-text">To everyone who contributed and tested. This game is a
    communal effort.</p>
  `;

  const historyBtn = document.createElement('button');
  historyBtn.className = 'dx-btn';
  historyBtn.textContent = 'OVERVIEW & HISTORY';
  historyBtn.addEventListener('click', () => navigate('history'));
  screen.appendChild(historyBtn);

  const backBtn = document.createElement('button');
  backBtn.className = 'dx-btn';
  backBtn.textContent = 'BACK';
  backBtn.addEventListener('click', () => navigate('menu'));
  screen.appendChild(backBtn);
  stage.appendChild(screen);
}

// ─── Chapter ──────────────────────────────────────────────────────────────────

// Bumped on every chapter render: a load that finishes after a newer render
// started (a debug jump during boot, a fast double navigation) is dropped
// instead of mounting over it and eating the newer one's debug state.
let chapterRender = 0;

async function renderChapter(chapterId, startAt) {
  teardown();
  const chapter = CHAPTERS[chapterId];
  if (!chapter?.load) { navigate('menu'); return; }
  const ticket = ++chapterRender;
  let mod;
  try {
    mod = await chapter.load();
  } catch {
    // The chapter's code didn't come (a tab open across a deploy, or offline):
    // reload once for the new build, else say so instead of a blank page.
    if (ticket !== chapterRender || reloadForNewBuild()) return;
    const msg = document.createElement('div');
    msg.className = 'dx-screen';
    msg.innerHTML = '<p class="dx-text">The chapter did not load.</p><p class="dx-text dx-tap-hint">(tap to reload. Your progress is saved.)</p>';
    msg.addEventListener('click', () => location.reload(), { once: true });
    stage.appendChild(msg);
    return;
  }
  if (ticket !== chapterRender) return;
  currentUnmount = mod.mount(stage, {
    // Only a finished run exits (quitting is the HUD's): on to the chapter
    // select, where the new ending and the next chapter's card are.
    exit: () => navigate('menu'),
    // Settings panel's "Restart Chapter" (shell/hud.js) — re-enters the same
    // chapter fresh. Re-navigating via the hash wouldn't fire hashchange
    // since it's already there, so this calls back in directly instead.
    restart: () => renderChapter(chapterId, null),
    startSceneId: startAt || null,
  });
}

// The settings panel's DEBUG page jumps straight into a scene: the hash
// follows along without a hashchange re-render.
setJumpHandler((chapterId, sceneId) => {
  history.replaceState(null, '', `#/chapter/${chapterId}/${sceneId}`);
  renderChapter(chapterId, sceneId);
});

// ─── Router ───────────────────────────────────────────────────────────────────

function dispatch({ screen, param, startAt }) {
  if (screen?.startsWith('r='))  renderRunCard(screen.slice(2));
  else if (screen === 'menu')    renderMenu();
  else if (screen === 'about')   renderAbout();
  else if (screen === 'history') { teardown(); renderHistory(stage, { back: () => navigate('about') }); }
  else if (screen === 'chapter') renderChapter(param, startAt);
  else                           renderTitle();
}

onRouteChange((route) => {
  // First fire is app boot — hold the route and play the intro first.
  if (!booted) {
    bootRoute = route;
    renderPreloader();
    return;
  }
  dispatch(route);
});
