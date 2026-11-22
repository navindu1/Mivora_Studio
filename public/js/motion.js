// Mivora Studio v5 — Reusable FLIP, Sliding Tab Pill, Stagger & Scroll-Reveal Engine
window.MVMotion = (() => {
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isReduced = () => reducedQuery.matches;

  let scrollObs = null;

  // Assign capped stagger indices (--i: 0..7) so grids never lag past 775ms
  function applyStaggers(root = document) {
    const groups = [
      ".grid > *",
      ".pg > .pcard",
      ".kan > .col",
      ".sc tbody tr",
      ".rw",
      ".log-row",
    ];
    groups.forEach((sel) => {
      const nodes = root.querySelectorAll(sel);
      nodes.forEach((el, idx) => {
        const capped = Math.min(idx, 7);
        el.style.setProperty("--i", String(capped));
        if (sel.includes("tr") || sel === ".rw" || sel === ".log-row") {
          el.classList.add("mv-row");
        } else {
          el.classList.add("mv-stagger");
        }
        // Transient will-change cleanup after entrance animation completes
        if (!isReduced()) {
          el.classList.add("mv-will-anim");
          el.addEventListener("animationend", () => el.classList.remove("mv-will-anim"), { once: true });
        }
      });
    });
  }

  // Sliding pill indicator inside every .tabs group
  function syncTabGliders(root = document) {
    root.querySelectorAll(".tabs").forEach((bar) => {
      const active = bar.querySelector("span.on");
      if (!active) return;
      let glider = bar.querySelector(".tab-glider");
      if (!glider) {
        glider = document.createElement("i");
        glider.className = "tab-glider";
        bar.prepend(glider);
        bar.classList.add("has-glider");
      }
      glider.style.width = `${active.offsetWidth}px`;
      glider.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
    });
  }

  // IntersectionObserver scroll reveal (fires once per element)
  function observeReveals(root = document) {
    const targets = [...root.querySelectorAll(".mv-reveal:not(.in)")];
    if (!targets.length) return;
    if (isReduced() || !("IntersectionObserver" in window)) {
      targets.forEach((t) => t.classList.add("in"));
      return;
    }
    if (!scrollObs) {
      scrollObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("in");
              scrollObs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
      );
    }
    targets.forEach((t) => scrollObs.observe(t));
  }

  // First-Last-Invert-Play (FLIP) 60fps layout animator for Kanban cards & grid filters
  function captureRects(selector, keyAttr = "data-flip-id") {
    const map = new Map();
    if (isReduced()) return map;
    document.querySelectorAll(selector).forEach((el) => {
      const k = el.getAttribute(keyAttr);
      if (k) map.set(k, el.getBoundingClientRect());
    });
    return map;
  }

  function playFlip(prevMap, selector, keyAttr = "data-flip-id", duration = 360) {
    if (isReduced() || !prevMap || !prevMap.size) return;
    document.querySelectorAll(selector).forEach((el) => {
      const k = el.getAttribute(keyAttr);
      const first = prevMap.get(k);
      if (!first) return;
      const last = el.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

      el.classList.add("mv-will-anim");
      const anim = el.animate(
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0)` },
          { transform: "translate3d(0, 0, 0)" },
        ],
        {
          duration,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        }
      );
      anim.onfinish = () => el.classList.remove("mv-will-anim");
    });
  }

  // Elapsed-time rAF counter (stays accurate even under iPhone 30fps Low Power Mode)
  function animateCounters(root = document) {
    if (isReduced()) return;
    root.querySelectorAll(".kpi > div:not(.sub)").forEach((el) => {
      const text = el.textContent;
      const m = text.match(/[\d,]+(\.\d+)?/);
      if (!m) return;
      const raw = m[0];
      const dec = raw.includes(".") ? raw.split(".")[1].length : 0;
      const target = parseFloat(raw.replace(/,/g, ""));
      if (!target) return;

      const start = performance.now();
      const dur = 680;
      function frame(now) {
        const p = Math.min(1, (now - start) / dur);
        const ease = 1 - Math.pow(1 - p, 3);
        const cur = target * ease;
        const formatted = dec ? cur.toFixed(dec) : Math.round(cur).toLocaleString("en-US");
        el.textContent = text.replace(raw, formatted);
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  // Safe same-document View Transition wrapper with graceful fallback
  function transition(domUpdateFn) {
    if (isReduced() || typeof document.startViewTransition !== "function") {
      domUpdateFn();
      return;
    }
    try {
      const vt = document.startViewTransition(() => domUpdateFn());
      vt.ready.catch((err) => {
        if (err && err.name !== "InvalidStateError") console.error(err);
      });
    } catch {
      domUpdateFn();
    }
  }

  // Transient will-change wrapper for slide-over drawers
  function toggleDrawer(el, open) {
    if (!el) return;
    if (!isReduced()) {
      el.classList.add("mv-will-anim");
      const cleanup = () => el.classList.remove("mv-will-anim");
      el.addEventListener("transitionend", cleanup, { once: true });
      if (!el.getAnimations().length) setTimeout(cleanup, 400);
    }
    el.classList.toggle("on", Boolean(open));
  }

  window.addEventListener("resize", () => syncTabGliders(document));

  // Lightweight delegated pointer spotlight for desktop KPI & lookbook cards (zero idle cost)
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let rafId = 0;
    let lastTarget = null;
    let lastX = 0;
    let lastY = 0;
    document.addEventListener(
      "pointermove",
      (e) => {
        if (isReduced()) return;
        const card = e.target && e.target.closest ? e.target.closest(".kpi, .pcard") : null;
        if (!card) return;
        lastTarget = card;
        lastX = e.clientX;
        lastY = e.clientY;
        if (!rafId) {
          rafId = requestAnimationFrame(() => {
            rafId = 0;
            if (!lastTarget || !lastTarget.isConnected) return;
            const r = lastTarget.getBoundingClientRect();
            lastTarget.style.setProperty("--mx", `${(lastX - r.left).toFixed(1)}px`);
            lastTarget.style.setProperty("--my", `${(lastY - r.top).toFixed(1)}px`);
          });
        }
      },
      { passive: true }
    );
  }

  return {
    isReduced,
    applyStaggers,
    syncTabGliders,
    observeReveals,
    captureRects,
    playFlip,
    animateCounters,
    transition,
    toggleDrawer,
  };
})();