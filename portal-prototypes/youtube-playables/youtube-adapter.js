"use strict";

(() => {
  const sdk = typeof ytgame === "undefined" ? null : ytgame;
  const splash = document.getElementById("youtube-loading");
  const game = document.getElementById("app");
  let paused = false;
  let firstFrame = false;
  let ready = false;
  let frame = null;
  let initialize;

  function schedule() {
    if (paused || ready || frame !== null || !initialize) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (paused) return;
      if (!firstFrame) {
        firstFrame = true;
        sdk?.game.firstFrameReady();
        schedule();
        return;
      }
      initialize();
      splash.hidden = true;
      game.hidden = false;
      ready = true;
      sdk?.game.gameReady();
    });
  }

  sdk?.system.onPause(() => {
    paused = true;
    if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
    game.inert = true;
  });
  sdk?.system.onResume(() => {
    paused = false;
    game.inert = false;
    schedule();
  });

  // No timers, audio, network, animations, or game events run while paused.
  // Keep YouTube's Esc handling intact.
  for (const type of ["click", "keydown", "pointerdown", "pointerup", "touchstart", "change"]) {
    game.addEventListener(type, (event) => {
      if (!paused) return;
      if (event.key !== "Escape") event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true, passive: false });
  }

  window.startYoutubeQuiz = (callback) => {
    if (initialize) return;
    initialize = callback;
    schedule();
  };
})();
