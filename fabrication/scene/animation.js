/* =====================================================================
   ANIMATION
   A small RAF loop manager: tracks delta/elapsed time, exposes the live
   prefers-reduced-motion state, and pauses rendering entirely when the
   tab is hidden (performance -- no point animating an invisible canvas).
   ===================================================================== */

export function createClock() {
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedQuery.matches;
  reducedQuery.addEventListener('change', (e) => { reduced = e.matches; });

  let running = false;
  let last = 0;
  let elapsed = 0;
  let rafId = null;
  let tickFn = null;

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    elapsed += dt;
    if (tickFn) tickFn(dt, elapsed, reduced);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    } else if (running && !rafId) {
      last = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  });

  return {
    isReducedMotion: () => reduced,
    start(fn) {
      tickFn = fn;
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    },
  };
}
