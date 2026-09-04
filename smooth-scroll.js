/* ── Smooth scrolling ─────────────────────────────────────────────────────
   A wheel tick is a discrete jump: the page teleports by whatever the OS
   reports, which reads as a stutter on a tall board whose sections are read
   rather than skimmed. Lenis intercepts the wheel, keeps its own target
   position and eases the window toward it each frame, so a tick becomes a
   short glide instead of a jump.

   It drives the real window scroll, so every existing `scroll` listener on
   this page — the printing receipt, the progress bar, the header — keeps
   working untouched.

   Where it deliberately stays out of the way:
     • Touch. Native momentum on a phone is better than anything we'd ease,
       and the mobile testimonial carousel already owns its own scroller.
     • Reduced motion. Easing scroll is exactly the motion that setting asks
       us not to add.
     • Nested scrollers (the auth overlay, the mobile card rail), which carry
       `data-lenis-prevent` so a wheel over them scrolls them, not the page. */
import Lenis from './vendor/lenis.mjs';

const fineInput = matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const smallScreen = matchMedia('(max-width: 767px)');

let lenis = null;
let frame = 0;

const wanted = () =>
  fineInput.matches && !reducedMotion.matches && !smallScreen.matches;

const tick = time => {
  frame = requestAnimationFrame(tick);
  lenis?.raf(time);
};

function start() {
  if (lenis) return;

  lenis = new Lenis({
    /* Per-frame approach to the target. Low enough that a single tick reads
       as a glide, high enough that a fast flick still feels like the page is
       under the finger rather than trailing it. */
    lerp: 0.11,
    wheelMultiplier: 1,
    smoothWheel: true,
    syncTouch: false,       // phones and trackpad-less tablets stay native
    autoRaf: false,         // one loop, driven below
    anchors: { offset: 0 }, // in-page hash links ease instead of jumping
  });

  frame = requestAnimationFrame(tick);
}

function stop() {
  if (!lenis) return;
  cancelAnimationFrame(frame);
  frame = 0;
  lenis.destroy();
  lenis = null;
}

const sync = () => (wanted() ? start() : stop());

for (const query of [fineInput, reducedMotion, smallScreen]) {
  query.addEventListener?.('change', sync);
}
sync();

/* The page scrolls itself in a few places — opening the auth overlay, and
   switching audience back to the top. Those calls have to go through the
   easing loop while it owns the scroll position, otherwise Lenis eases back
   to its own stale target and the jump is undone a frame later. */
window.silverScroll = {
  get active() { return Boolean(lenis); },

  to(target, { immediate = false } = {}) {
    if (lenis) lenis.scrollTo(target, { immediate, force: true });
    else window.scrollTo({ top: target, behavior: immediate ? 'auto' : 'smooth' });
  },

  /* Pause while a modal owns the screen, resume when it closes. */
  pause() { lenis?.stop(); },
  resume() { lenis?.start(); },
};
