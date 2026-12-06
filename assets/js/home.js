/* HARDWIRE® — homepage interaction layer */
(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  root.classList.add("js");

  /* Loader ----------------------------------------------------------------- */
  const loader = document.getElementById("loader");
  let loaded = false;

  const finishLoad = () => {
    if (loaded) return;
    loaded = true;
    body.classList.remove("is-loading");
    body.classList.add("loaded");
    if (loader) {
      loader.classList.add("is-done");
      window.setTimeout(() => {
        if (loader.parentNode) loader.parentNode.removeChild(loader);
      }, 800);
    }
  };

  const compact = window.innerWidth < 1024;
  if (document.readyState !== "loading") {
    window.setTimeout(finishLoad, reduced ? 0 : compact ? 280 : 520);
  } else {
    document.addEventListener("DOMContentLoaded", () => {
      window.setTimeout(finishLoad, reduced ? 0 : compact ? 280 : 520);
    });
  }
  window.setTimeout(finishLoad, compact ? 1400 : 3000);

  /* Header / progress ------------------------------------------------------ */
  const header = $(".site-header");
  const progress = document.getElementById("progress");

  const onScroll = () => {
    const y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle("is-scrolled", y > 18);
    if (progress) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = `${max > 0 ? Math.min(100, (y / max) * 100) : 0}%`;
    }
    syncMobileCta();
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  /* Mobile navigation ------------------------------------------------------ */
  const navPanel = document.getElementById("nav-panel");
  const menuToggle = $(".menu-toggle");

  const openNav = () => {
    if (!navPanel || !menuToggle) return;
    navPanel.classList.add("is-open");
    navPanel.setAttribute("aria-hidden", "false");
    body.classList.add("is-locked");
    menuToggle.setAttribute("aria-expanded", "true");
    menuToggle.setAttribute("aria-label", "Close menu");
    syncMobileCta();
  };

  const closeNav = () => {
    if (!navPanel || !menuToggle) return;
    navPanel.classList.remove("is-open");
    navPanel.setAttribute("aria-hidden", "true");
    if (!reel.classList.contains("is-open")) body.classList.remove("is-locked");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open menu");
    syncMobileCta();
  };

  if (menuToggle && navPanel) {
    menuToggle.addEventListener("click", () => {
      if (menuToggle.getAttribute("aria-expanded") === "true") closeNav();
      else openNav();
    });
    const navClose = document.getElementById("nav-close");
    if (navClose) navClose.addEventListener("click", closeNav);
    navPanel.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeNav));
  }

  /* Active navigation ------------------------------------------------------ */
  const navLinks = $$(".nav a[href^='#']");
  const navSections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if (navSections.length && "IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          navLinks.forEach((link) => {
            const active = link.getAttribute("href") === id;
            link.classList.toggle("is-active", active);
            if (active) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-38% 0px -54% 0px", threshold: 0 }
    );
    navSections.forEach((section) => navObserver.observe(section));
  }

  /* Custom cursor ---------------------------------------------------------- */
  const cursor = document.getElementById("cursor");
  const cursorDot = document.getElementById("cursor-dot");
  const cursorRing = document.getElementById("cursor-ring");
  const cursorLabel = document.getElementById("cursor-label");

  if (cursor && cursorDot && cursorRing && fine && !reduced) {
    cursor.style.display = "block";
    body.style.cursor = "none";

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx;
    let ry = my;
    const darkSections = ".studio, .contact, .site-footer, .marquee, .reel, .outcomes";

    const updateCursorTheme = (target) => {
      const isLight = target && target.closest(darkSections);
      cursor.classList.toggle("is-light", Boolean(isLight));
    };

    document.addEventListener("mousemove", (event) => {
      mx = event.clientX;
      my = event.clientY;
      cursorDot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
      updateCursorTheme(event.target);
    });

    document.addEventListener("mouseover", (event) => {
      const target = event.target.closest("[data-cursor]");
      if (target) {
        cursor.classList.add("is-active");
        if (cursorLabel) cursorLabel.textContent = target.getAttribute("data-cursor") || "View";
      } else {
        cursor.classList.remove("is-active");
      }
    });

    $$("input, textarea, select").forEach((field) => {
      field.addEventListener("mouseenter", () => {
        cursorDot.style.opacity = "0";
        cursorRing.style.opacity = "0";
      });
      field.addEventListener("mouseleave", () => {
        cursorDot.style.opacity = "1";
        cursorRing.style.opacity = "1";
      });
    });

    (function cursorLoop() {
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      cursorRing.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      window.requestAnimationFrame(cursorLoop);
    })();
  }

  /* Reveals ---------------------------------------------------------------- */
  const revealItems = $$("[data-reveal]");
  if (reduced || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-in"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -7% 0px" }
    );
    revealItems.forEach((item) => revealObserver.observe(item));
  }

  /* Counters --------------------------------------------------------------- */
  const counters = $$("[data-count]");
  const animateCounter = (el) => {
    const target = parseFloat(el.getAttribute("data-count")) || 0;
    if (reduced) {
      el.textContent = String(target);
      return;
    }
    let start = null;
    const duration = 1300;
    const step = (now) => {
      if (start === null) start = now;
      const progressValue = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progressValue, 3);
      el.textContent = String(Math.round(target * eased));
      if (progressValue < 1) window.requestAnimationFrame(step);
      else el.textContent = String(target);
    };
    window.requestAnimationFrame(step);
  };

  if ("IntersectionObserver" in window) {
    const counterObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.6 }
    );
    counters.forEach((el) => counterObserver.observe(el));
  } else {
    counters.forEach(animateCounter);
  }

  /* Magnetic buttons ------------------------------------------------------- */
  if (fine && !reduced) {
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (event) => {
        const rect = el.getBoundingClientRect();
        const x = (event.clientX - rect.left - rect.width / 2) * 0.12;
        const y = (event.clientY - rect.top - rect.height / 2) * 0.16;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* Work filters ----------------------------------------------------------- */
  const filterButtons = $$(".work__filters [data-filter]");
  const workCards = $$(".work-card");

  const applyWorkFilter = (filter) => {
    filterButtons.forEach((button) => {
      const active = button.getAttribute("data-filter") === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    workCards.forEach((card) => {
      const show = filter === "all" || card.getAttribute("data-cat") === filter;
      card.classList.toggle("is-filtered", !show);
      if (show) {
        card.classList.remove("is-in");
        void card.offsetWidth;
        card.classList.add("is-in");
      }
    });
  };

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => applyWorkFilter(button.getAttribute("data-filter")));
  });

  /* Showreel --------------------------------------------------------------- */
  const reel = document.getElementById("reel");
  const reelSlides = $$(".reel__slide");
  const reelBars = $$("#reel-bars button");
  const reelCount = document.getElementById("reel-count");
  const reelPrev = document.getElementById("reel-prev");
  const reelNext = document.getElementById("reel-next");
  let reelIndex = 0;
  let reelTimer = null;

  const renderReel = () => {
    reelSlides.forEach((slide, index) => slide.classList.toggle("is-active", index === reelIndex));
    reelBars.forEach((bar, index) => {
      bar.classList.toggle("is-active", index === reelIndex);
      bar.classList.toggle("is-done", index < reelIndex);
    });
    if (reelCount) reelCount.textContent = `${String(reelIndex + 1).padStart(2, "0")} / ${String(reelSlides.length).padStart(2, "0")}`;
  };

  const restartReelTimer = () => {
    window.clearInterval(reelTimer);
    if (!reel || !reel.classList.contains("is-open") || reduced) return;
    reelTimer = window.setInterval(() => {
      reelIndex = (reelIndex + 1) % reelSlides.length;
      renderReel();
    }, 5200);
  };

  const openReel = () => {
    if (!reel) return;
    closeNav();
    reelIndex = 0;
    reel.classList.add("is-open");
    reel.setAttribute("aria-hidden", "false");
    body.classList.add("is-locked");
    renderReel();
    restartReelTimer();
    const close = reel.querySelector("[data-reel-close]");
    if (close) close.focus({ preventScroll: true });
    syncMobileCta();
  };

  const closeReel = () => {
    if (!reel) return;
    reel.classList.remove("is-open");
    reel.setAttribute("aria-hidden", "true");
    window.clearInterval(reelTimer);
    if (!navPanel.classList.contains("is-open")) body.classList.remove("is-locked");
    syncMobileCta();
  };

  if (reel) {
    $$("[data-reel]").forEach((button) => button.addEventListener("click", openReel));
    $$("[data-reel-close]").forEach((button) => button.addEventListener("click", closeReel));
    if (reelPrev) reelPrev.addEventListener("click", () => {
      reelIndex = (reelIndex - 1 + reelSlides.length) % reelSlides.length;
      renderReel();
      restartReelTimer();
    });
    if (reelNext) reelNext.addEventListener("click", () => {
      reelIndex = (reelIndex + 1) % reelSlides.length;
      renderReel();
      restartReelTimer();
    });
    reelBars.forEach((bar, index) => {
      bar.addEventListener("click", () => {
        reelIndex = index;
        renderReel();
        restartReelTimer();
      });
    });
    document.addEventListener("keydown", (event) => {
      if (!reel.classList.contains("is-open")) return;
      if (event.key === "Escape") closeReel();
      if (event.key === "ArrowLeft") {
        reelIndex = (reelIndex - 1 + reelSlides.length) % reelSlides.length;
        renderReel();
        restartReelTimer();
      }
      if (event.key === "ArrowRight") {
        reelIndex = (reelIndex + 1) % reelSlides.length;
        renderReel();
        restartReelTimer();
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNav();
  });

  /* Project form ----------------------------------------------------------- */
  const form = document.getElementById("project-form");
  const status = document.getElementById("form-status");

  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        if (status) status.textContent = "Please complete the required fields.";
        return;
      }
      const data = new FormData(form);
      const get = (key) => String(data.get(key) || "").trim();
      const email = form.getAttribute("data-email") || "hello@hardwire.studio";
      const subject = `Project enquiry — ${get("company") || get("name") || "New website"}`;
      const lines = [
        `Name: ${get("name")}`,
        `Email: ${get("email")}`,
        `Company: ${get("company") || "—"}`,
        `Budget: ${get("budget") || "—"}`,
        `Service: ${get("service") || "—"}`,
        "",
        "Brief:",
        get("message"),
      ];
      if (status) status.textContent = "Opening your email client… If nothing happens, write to hello@hardwire.studio.";
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
    });
  }

  /* Copy email ------------------------------------------------------------- */
  $$("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const value = button.getAttribute("data-copy") || "";
      const original = button.textContent;
      try {
        await navigator.clipboard.writeText(value);
        button.textContent = "Copied ✓";
      } catch {
        button.textContent = value;
      }
      window.setTimeout(() => {
        button.textContent = original;
      }, 2200);
    });
  });

  /* Mobile CTA ------------------------------------------------------------- */
  const mobileCta = $(".mobile-cta");
  const contact = document.getElementById("contact");

  function syncMobileCta() {
    if (!mobileCta) return;
    const y = window.scrollY || window.pageYOffset;
    const contactTop = contact ? contact.getBoundingClientRect().top : Infinity;
    const overlayOpen = body.classList.contains("is-locked");
    const show = y > window.innerHeight * 0.7 && contactTop > window.innerHeight * 0.72 && !overlayOpen;
    mobileCta.classList.toggle("is-visible", show);
  }

  /* Studio clock ----------------------------------------------------------- */
  const clock = document.getElementById("studio-clock");
  if (clock) {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const renderClock = () => {
      clock.textContent = `IST / ${formatter.format(new Date())}`;
    };
    renderClock();
    window.setInterval(renderClock, 30000);
  }

  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  onScroll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(onScroll);
})();
