/* HARDWIRE® — interaction layer */
(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  root.classList.add("js");

  /* --------------------------------------------------------------------------
     Current year
     -------------------------------------------------------------------------- */
  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* --------------------------------------------------------------------------
     Mobile navigation
     -------------------------------------------------------------------------- */
  const menuToggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#nav");

  if (menuToggle && nav) {
    const closeMenu = () => {
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open menu");
      nav.classList.remove("is-open");
      body.classList.remove("nav-open");
      nav.style.top = "";
    };

    const openMenu = () => {
      const header = document.querySelector(".site-header");
      const headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
      nav.style.top = `${headerBottom}px`;
      menuToggle.setAttribute("aria-expanded", "true");
      menuToggle.setAttribute("aria-label", "Close menu");
      nav.classList.add("is-open");
      body.classList.add("nav-open");
    };

    menuToggle.addEventListener("click", () => {
      const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
      if (isOpen) closeMenu();
      else openMenu();
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 960) closeMenu();
    });
  }

  /* --------------------------------------------------------------------------
     Header state + scroll progress
     -------------------------------------------------------------------------- */
  const header = document.querySelector(".site-header");
  const progress = document.querySelector(".scroll-progress span");
  const mobileCta = document.querySelector(".mobile-cta");
  const contactSection = document.querySelector("#contact");

  const onScroll = () => {
    const scrollTop = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle("is-scrolled", scrollTop > 10);

    if (progress) {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      const value = height > 0 ? (scrollTop / height) * 100 : 0;
      progress.style.width = `${Math.min(100, Math.max(0, value))}%`;
    }

    if (mobileCta) {
      const contactTop = contactSection ? contactSection.getBoundingClientRect().top : Infinity;
      const show = scrollTop > 720 && contactTop > window.innerHeight * 0.55;
      mobileCta.classList.toggle("is-visible", show);
    }
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* --------------------------------------------------------------------------
     Reveal on scroll
     -------------------------------------------------------------------------- */
  const revealItems = document.querySelectorAll(".reveal");

  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    revealItems.forEach((item, index) => {
      item.style.transitionDelay = `${Math.min(index * 35, 180)}ms`;
      revealObserver.observe(item);
    });
  }

  /* --------------------------------------------------------------------------
     Active nav item
     -------------------------------------------------------------------------- */
  const navLinks = Array.from(document.querySelectorAll(".nav a[href^='#']"));
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if (sections.length && "IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = `#${entry.target.id}`;
          navLinks.forEach((link) => {
            const isActive = link.getAttribute("href") === id;
            link.classList.toggle("is-active", isActive);
            if (isActive) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
    );

    sections.forEach((section) => navObserver.observe(section));
  }

  /* --------------------------------------------------------------------------
     Custom crosshair cursor (pointer devices only)
     -------------------------------------------------------------------------- */
  const cursor = document.querySelector(".cursor");
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  if (cursor && finePointer && !reducedMotion) {
    let cursorX = window.innerWidth / 2;
    let cursorY = window.innerHeight / 2;
    let targetX = cursorX;
    let targetY = cursorY;
    let cursorFrame = null;

    const renderCursor = () => {
      cursorX += (targetX - cursorX) * 0.22;
      cursorY += (targetY - cursorY) * 0.22;
      cursor.style.left = `${cursorX}px`;
      cursor.style.top = `${cursorY}px`;
      cursorFrame = requestAnimationFrame(renderCursor);
    };

    window.addEventListener(
      "pointermove",
      (event) => {
        targetX = event.clientX;
        targetY = event.clientY;
        cursor.classList.add("is-active");
      },
      { passive: true }
    );

    document.querySelectorAll("a, button, summary, input, select, textarea").forEach((element) => {
      element.addEventListener("pointerenter", () => cursor.classList.add("is-hover"));
      element.addEventListener("pointerleave", () => cursor.classList.remove("is-hover"));
    });

    document.addEventListener("pointerleave", () => cursor.classList.remove("is-active"));
    document.addEventListener("pointerenter", () => cursor.classList.add("is-active"));

    cursorFrame = requestAnimationFrame(renderCursor);

    window.addEventListener("pagehide", () => {
      if (cursorFrame) cancelAnimationFrame(cursorFrame);
    });
  }

  /* --------------------------------------------------------------------------
     Copy email address
     -------------------------------------------------------------------------- */
  document.querySelectorAll("[data-copy]").forEach((button) => {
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

  /* --------------------------------------------------------------------------
     Project form — opens a pre-filled email draft
     -------------------------------------------------------------------------- */
  const form = document.querySelector("#project-form");
  const status = document.querySelector("#form-status");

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

      const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
        lines.join("\n")
      )}`;

      if (status) {
        status.textContent = "Opening your email client… If nothing happens, write to hello@hardwire.studio.";
      }

      window.location.href = mailto;
    });
  }
})();
