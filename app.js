(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };

  var body = document.body;
  var intro = $('#intro');
  var bgm = $('#bgm');
  var soundBtn = $('#sound');
  var skipBtn = $('#skip');
  var progressBar = $('#progressBar');
  var playGate = $('#playGate');
  var playBtn = $('#playBtn');
  var after = $('#after');
  var moscow = $('#moscow');
  var modal = $('#videoModal');
  var guy = $('#guy');
  var letterLayer = $('#letterLayer');
  var threadZone = $('#threadZone');
  var thread = $('#thread');
  var threadTag = $('#threadTag');
  var pullHint = $('#pullHint');

  var ready = false;
  var musicWanted = false;
  var ducked = false;
  var videoOpen = false;
  var VOLUME = 0.42;

  function targetVolume() {
    if (ducked) return 0.18;
    if (videoOpen) return 0.3;
    return VOLUME;
  }

  /* ============================================================
     ЗВЁЗДЫ
     ============================================================ */
  (function stars() {
    var sky = $('#sky');
    if (!sky) return;

    for (var i = 0; i < 84; i++) {
      var s = document.createElement('i');
      s.className = 'star';
      var size = (Math.random() < 0.12 ? rand(1.6, 2.6) : rand(0.6, 1.6)).toFixed(2);
      s.style.width = size + 'px';
      s.style.height = size + 'px';
      s.style.left = rand(0, 100).toFixed(2) + '%';
      s.style.top = rand(0, 100).toFixed(2) + '%';
      s.style.setProperty('--dur', rand(3.4, 8.5).toFixed(2) + 's');
      s.style.setProperty('--delay', rand(-8, 0).toFixed(2) + 's');
      s.style.setProperty('--max', rand(0.35, 0.9).toFixed(2));
      if (Math.random() < 0.1) {
        s.style.boxShadow = '0 0 7px 1px rgba(210, 230, 255, .55)';
      }
      sky.appendChild(s);
    }
  })();

  /* ============================================================
     ИНТРО-ВИДЕО: заморозка на последнем кадре
     ============================================================ */
  function hidePlayGate() {
    if (playGate) playGate.hidden = true;
  }

  function finishIntro() {
    if (ready) return;
    ready = true;
    body.classList.remove('is-intro');
    body.classList.add('ready');
    after.setAttribute('aria-hidden', 'false');
    hidePlayGate();
    try { intro.pause(); } catch (err) {}
    progressBar.style.transform = 'scaleX(1)';
  }

  if (intro) {
    intro.muted = true;

    intro.addEventListener('ended', finishIntro);
    intro.addEventListener('error', finishIntro);
    intro.addEventListener('playing', hidePlayGate);

    intro.addEventListener('timeupdate', function () {
      if (ready) return;
      var d = intro.duration;
      if (d && isFinite(d)) {
        progressBar.style.transform = 'scaleX(' + clamp(intro.currentTime / d, 0, 1).toFixed(4) + ')';
      }
    });

    playBtn.addEventListener('click', function () {
      hidePlayGate();
      var p = intro.play();
      if (p && p.catch) {
        p.catch(function () { finishIntro(); });
      }
    });

    skipBtn.addEventListener('click', finishIntro);

    /* если браузер не запустил даже беззвучное видео — предлагаем кнопку */
    setTimeout(function () {
      if (!ready && intro.paused && !intro.ended) {
        playGate.hidden = false;
      }
    }, 1800);
  }

  /* ============================================================
     МУЗЫКА
     ============================================================ */
  function overlaysOpen() {
    return (modal && modal.classList.contains('open')) ||
           (letterLayer && letterLayer.classList.contains('open'));
  }

  function updateSoundUI() {
    if (!soundBtn || !bgm) return;
    var playing = !bgm.paused && !bgm.ended;
    soundBtn.classList.toggle('on', playing);
    soundBtn.classList.toggle('off', !playing && !musicWanted);
    soundBtn.classList.toggle('waiting', !playing && musicWanted);
    soundBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    var label = playing ? 'Выключить музыку' : 'Включить музыку';
    soundBtn.setAttribute('aria-label', label);
    soundBtn.title = label;
  }

  function playMusic() {
    if (!bgm) return;
    musicWanted = true;
    bgm.volume = targetVolume();
    var p = bgm.play();
    if (p && p.catch) {
      p.catch(function () { updateSoundUI(); });
    }
    updateSoundUI();
  }

  function resumeMusic() {
    if (!musicWanted) return;
    bgm.volume = targetVolume();
    var p = bgm.play();
    if (p && p.catch) p.catch(function () {});
    updateSoundUI();
  }

  if (bgm && soundBtn) {
    bgm.volume = VOLUME;

    bgm.addEventListener('play', updateSoundUI);
    bgm.addEventListener('pause', updateSoundUI);
    bgm.addEventListener('ended', updateSoundUI);

    soundBtn.addEventListener('click', function () {
      if (bgm.paused) {
        playMusic();
      } else {
        musicWanted = false;
        bgm.pause();
      }
    });

    function unlockMusic(e) {
      if (e && e.target && e.target.closest && e.target.closest('#sound')) return;
      if (overlaysOpen()) return;
      if (musicWanted && bgm.paused) playMusic();
    }

    document.addEventListener('pointerdown', unlockMusic, true);
    document.addEventListener('keydown', unlockMusic, true);

    updateSoundUI();
  }

  /* ============================================================
     ВИДЕО-ОКНО С ПОЗДРАВЛЕНИЕМ
     ============================================================ */
  var modalClose = modal ? modal.querySelector('.modal-close') : null;
  var lastFocused = null;

  function openVideo() {
    if (!modal || modal.classList.contains('open')) return;
    lastFocused = document.activeElement;

    /* клик по Москве — доверенный жест: включаем музыку вместе с окном */
    videoOpen = true;
    playMusic();

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');

    if (guy) {
      guy.muted = false;
      guy.volume = 1;
      try { guy.currentTime = 0; } catch (err) {}
      var p = guy.play();
      if (p && p.catch) {
        p.catch(function () {
          /* если браузер не разрешил звук — остаются нативные контролы */
        });
      }
    }

    setTimeout(function () {
      if (modalClose) modalClose.focus();
    }, 420);
  }

  function closeVideo() {
    if (!modal || !modal.classList.contains('open')) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    if (guy) {
      guy.pause();
      try { guy.currentTime = 0; } catch (err) {}
    }
    videoOpen = false;
    if (bgm && !bgm.paused) bgm.volume = targetVolume();
    setTimeout(resumeMusic, 350);
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  if (moscow) {
    moscow.addEventListener('click', openVideo);
  }

  if (modal) {
    $$('[data-close-video]', modal).forEach(function (el) {
      el.addEventListener('click', closeVideo);
    });
  }

  /* ============================================================
     ПИСЬМО И НИТОЧКА
     ============================================================ */
  var letterClose = letterLayer ? letterLayer.querySelector('.letter-close') : null;
  var threadReturn = null;

  function openLetter() {
    if (!letterLayer || letterLayer.classList.contains('open')) return;
    if (modal && modal.classList.contains('open')) return;

    threadReturn = document.activeElement;
    resetPull();
    body.classList.add('letter-open');
    letterLayer.classList.add('open');
    letterLayer.setAttribute('aria-hidden', 'false');

    ducked = true;
    if (bgm && !bgm.paused) bgm.volume = targetVolume();

    setTimeout(function () {
      if (letterClose) letterClose.focus();
    }, 500);
  }

  function closeLetter() {
    if (!letterLayer || !letterLayer.classList.contains('open')) return;
    letterLayer.classList.remove('open');
    letterLayer.setAttribute('aria-hidden', 'true');
    body.classList.remove('letter-open');

    ducked = false;
    if (bgm && !bgm.paused) bgm.volume = targetVolume();

    setTimeout(function () {
      if (threadReturn && threadReturn.focus) threadReturn.focus();
      else threadTag.focus();
    }, 250);
  }

  if (letterLayer) {
    $$('[data-close-letter]', letterLayer).forEach(function (el) {
      el.addEventListener('click', closeLetter);
    });
  }

  /* перетаскивание ниточки */
  var dragId = null;
  var startY = 0;
  var pull = 0;
  var moved = false;
  var resetTimer = 0;

  function setPull(value) {
    pull = value;
    thread.style.setProperty('--pull', value.toFixed(1) + 'px');
  }

  function resetPull() {
    clearTimeout(resetTimer);
    threadZone.classList.remove('dragging');
    setPull(0);
  }

  function onThreadDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (letterLayer.classList.contains('open')) return;

    e.preventDefault();
    dragId = e.pointerId;
    startY = e.clientY;
    moved = false;
    setPull(0);
    threadZone.classList.add('dragging');

    try { threadTag.setPointerCapture(e.pointerId); } catch (err) {}
  }

  function onThreadMove(e) {
    if (dragId === null || e.pointerId !== dragId) return;
    e.preventDefault();

    var dy = Math.max(0, e.clientY - startY);
    if (dy > 4) moved = true;

    /* после 120 px ниточка сопротивляется */
    var value = dy < 120 ? dy : 120 + (dy - 120) * 0.32;
    setPull(clamp(value, 0, 178));
  }

  function onThreadUp(e) {
    if (dragId === null || (e && e.pointerId !== dragId)) return;
    dragId = null;
    threadZone.classList.remove('dragging');

    if (e && e.type === 'pointercancel') {
      resetPull();
      return;
    }

    if (pull > 72 || !moved) {
      openLetter();
      resetTimer = setTimeout(resetPull, 500);
    } else {
      resetPull();
    }
  }

  if (threadTag) {
    threadTag.addEventListener('pointerdown', onThreadDown);
    threadTag.addEventListener('pointermove', onThreadMove);
    threadTag.addEventListener('pointerup', onThreadUp);
    threadTag.addEventListener('pointercancel', onThreadUp);

    /* клавиатура: Enter / Space */
    threadTag.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        openLetter();
      }
    });
  }

  /* ============================================================
     ОБЩЕЕ
     ============================================================ */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (letterLayer && letterLayer.classList.contains('open')) closeLetter();
    else if (modal && modal.classList.contains('open')) closeVideo();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (guy && !guy.paused) guy.pause();
    }
  });
})();
