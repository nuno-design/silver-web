/* Lightweight, native motion: no remote runtime and no layout-triggering props. */
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const formatCounter = (element, value) => {
  const prefix = element.dataset.prefix ?? "";
  const suffix = element.dataset.suffix ?? "";
  element.textContent = `${prefix}${Math.round(value).toLocaleString()}${suffix}`;
};

if (!reduced) {
  /* Count each headline stat once using one requestAnimationFrame loop. */
  const counterObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;

      const element = entry.target;
      const target = Number(element.dataset.count);
      const index = [...element.parentElement.parentElement.children].indexOf(element.parentElement);
      const delay = Math.max(0, index) * 65;
      const duration = 1050;
      const origin = performance.now() + delay;
      observer.unobserve(element);
      formatCounter(element, 0);

      const tick = (now) => {
        const progress = Math.min(1, Math.max(0, (now - origin) / duration));
        const eased = 1 - Math.pow(1 - progress, 4);
        formatCounter(element, target * eased);
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.35 });

  document.querySelectorAll("[data-count]").forEach((counter) => counterObserver.observe(counter));

  /* Short, quiet reveals. `translate` preserves authored transforms and,
     with opacity, remains compositor-friendly. */
  const revealGroups = [
    ".hero-copy > *, .phone",
    ".phone .app-value-ring, .phone .app-sources, .phone .app-last",
    ".stat",
    ".easier h2, .easier .media, .easier .step",
    ".lovehead h2, .card .paper",
    ".sec-a > *, .sec-b > *, .sec-c > *, .sec-d > *, .sec-e > *",
    ".sec-f > *, .sec-h > *",
  ];
  const revealElements = [];
  const revealDelays = new WeakMap();

  revealGroups.forEach((selector) => {
    const elements = [...document.querySelectorAll(selector)];
    elements.forEach((element) => {
      const siblingIndex = elements.filter((candidate) =>
        candidate.parentElement === element.parentElement
      ).indexOf(element);
      element.classList.add("motion-reveal");
      revealElements.push(element);
      revealDelays.set(element, Math.max(0, siblingIndex) * 40);
    });
  });

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;

      const element = entry.target;
      observer.unobserve(element);
      element.style.willChange = "opacity, translate";

      const animation = element.animate([
        { opacity: 0.35, translate: "0 8px" },
        { opacity: 1, translate: "0 0" },
      ], {
        duration: 850,
        delay: revealDelays.get(element) ?? 0,
        easing: "cubic-bezier(.22,.8,.25,1)",
        fill: "both",
      });

      animation.finished.then(() => {
        element.classList.remove("motion-reveal");
        element.style.willChange = "";
        animation.cancel();
      }).catch(() => {});
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

  revealElements.forEach((element) => revealObserver.observe(element));

  /* One rAF-throttled listener replaces the former scroll animation runtime. */
  const progress = document.createElement("div");
  progress.className = "scroll-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.append(progress);
  let progressFrame = 0;
  const updateProgress = () => {
    progressFrame = 0;
    const range = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    progress.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / range))})`;
  };
  const requestProgress = () => {
    if (!progressFrame) progressFrame = requestAnimationFrame(updateProgress);
  };
  addEventListener("scroll", requestProgress, { passive: true });
  addEventListener("resize", requestProgress, { passive: true });
  updateProgress();
}
