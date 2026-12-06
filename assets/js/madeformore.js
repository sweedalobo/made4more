/* MADE FOR MORE — homepage interaction layer */
(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  root.classList.add("js");

  /* API helper ------------------------------------------------------------- */
  const postJSON = async (url, payload) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      const isJson = String(response.headers.get("content-type") || "").includes("application/json");
      const data = isJson ? await response.json().catch(() => ({})) : {};
      if (!response.ok) {
        const error = new Error(data.error || "Something went wrong. Please try again.");
        error.apiMissing = !isJson;
        throw error;
      }
      return data;
    } finally {
      window.clearTimeout(timer);
    }
  };

  const formatReviewDate = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  };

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

  const setActiveNav = (href) => {
    $$(".nav a[href^='#']").forEach((link) => {
      const active = link.getAttribute("href") === href;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  const updateNav = () => {
    const y = window.scrollY || window.pageYOffset;
    const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 8;
    let active = "#top";
    $$(".nav a[href^='#']").forEach((link) => {
      const href = link.getAttribute("href");
      if (href === "#top") return;
      const section = document.querySelector(href);
      if (!section) return;
      if (section.getBoundingClientRect().top <= window.innerHeight * 0.45) active = href;
    });
    if (atBottom) active = "#contact";
    if (y < 48) active = "#top";
    setActiveNav(active);
  };

  let scrollTicking = false;
  const onScroll = () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      scrollTicking = false;
      const y = window.scrollY || window.pageYOffset;
      if (header) header.classList.toggle("is-scrolled", y > 18);
      if (progress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.width = `${max > 0 ? Math.min(100, (y / max) * 100) : 0}%`;
      }
      updateNav();
      syncMobileCta();
    });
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
    body.classList.remove("is-locked");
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

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNav();
  });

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
    const darkSections = ".contact, .site-footer, .mfm-showcase, .concept-device-stage, .nav-panel, .intro-dark";

    document.addEventListener("mousemove", (event) => {
      mx = event.clientX;
      my = event.clientY;
      cursorDot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
      cursor.classList.toggle("is-light", Boolean(event.target.closest(darkSections)));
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

  /* Magnetic buttons ------------------------------------------------------- */
  if (fine && !reduced) {
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (event) => {
        const rect = el.getBoundingClientRect();
        const x = (event.clientX - rect.left - rect.width / 2) * 0.11;
        const y = (event.clientY - rect.top - rect.height / 2) * 0.15;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* Hero 3D mark ----------------------------------------------------------- */
  const showcaseStage = document.getElementById("showcase-stage");
  const showcase3d = document.getElementById("showcase-3d");
  if (showcaseStage && showcase3d) {
    let dragging = false;
    let pressed = false;
    let startX = 0;
    let startY = 0;
    let baseX = -7;
    let baseY = 16;
    let rotX = baseX;
    let rotY = baseY;

    const setTilt = (x, y) => {
      rotX = Math.max(-18, Math.min(14, x));
      rotY = Math.max(-30, Math.min(38, y));
      showcase3d.style.setProperty("--sx", `${rotX.toFixed(1)}deg`);
      showcase3d.style.setProperty("--sy", `${rotY.toFixed(1)}deg`);
    };

    setTilt(rotX, rotY);

    if (fine) {
      showcaseStage.addEventListener(
        "pointermove",
        (event) => {
          if (dragging || pressed || event.pointerType === "touch") return;
          const rect = showcaseStage.getBoundingClientRect();
          const nx = (event.clientX - rect.left) / rect.width - 0.5;
          const ny = (event.clientY - rect.top) / rect.height - 0.5;
          setTilt(-7 - ny * 12, 16 + nx * 18);
        },
        { passive: true }
      );
      showcaseStage.addEventListener("pointerleave", () => {
        if (!dragging) setTilt(-7, 16);
      });
    }

    const beginDrag = () => {
      dragging = true;
      showcaseStage.classList.add("is-dragging");
    };

    showcaseStage.addEventListener("pointerdown", (event) => {
      pressed = true;
      startX = event.clientX;
      startY = event.clientY;
      baseX = rotX;
      baseY = rotY;
      try { showcaseStage.setPointerCapture(event.pointerId); } catch {}
      if (event.pointerType !== "touch") {
        beginDrag();
        event.preventDefault();
      }
    });

    showcaseStage.addEventListener("pointermove", (event) => {
      if (!pressed) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 7) return;
        // On touch, let vertical swipes scroll the page instead of rotating.
        if (event.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) {
          pressed = false;
          return;
        }
        beginDrag();
      }
      setTilt(baseX - dy / 4, baseY + dx / 4);
    });

    const endDrag = () => {
      pressed = false;
      dragging = false;
      showcaseStage.classList.remove("is-dragging");
    };
    showcaseStage.addEventListener("pointerup", endDrag);
    showcaseStage.addEventListener("pointercancel", endDrag);

    showcaseStage.addEventListener("keydown", (event) => {
      const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      if (event.key === "ArrowLeft") setTilt(rotX, rotY - 6);
      if (event.key === "ArrowRight") setTilt(rotX, rotY + 6);
      if (event.key === "ArrowUp") setTilt(rotX - 4, rotY);
      if (event.key === "ArrowDown") setTilt(rotX + 4, rotY);
    });
  }

  /* Capability explorer ---------------------------------------------------- */
  const services = [
    {
      title: "Website Development",
      subtitle: "Websites & Portfolios",
      desc: "Custom-coded websites with an easy CMS and a strong performance base.",
      points: ["Bespoke design-to-code", "Editable CMS", "Launch & handover"]
    },
    {
      title: "E-commerce Development",
      subtitle: "Online Stores",
      desc: "Online stores with a clear catalogue, smooth checkout and payments that feel native to the brand.",
      points: ["Product catalogue", "Cart & checkout", "Payment setup"]
    },
    {
      title: "Real Estate Websites",
      subtitle: "Property Platforms",
      desc: "Property sites built for discovery, search and enquiries.",
      points: ["Property listings", "Search & filters", "Enquiry flows"]
    },
    {
      title: "Custom Web Applications",
      subtitle: "Tailored Software",
      desc: "Portals and internal tools built around your exact workflow.",
      points: ["Requirements & flows", "Front-end & database", "Deployment & handover"]
    },
    {
      title: "Mobile App Development",
      subtitle: "Mobile Experiences",
      desc: "Fast, responsive mobile experiences that work across devices.",
      points: ["Mobile-first UI", "PWA build", "Cross-device QA"]
    },
    {
      title: "UI/UX Design",
      subtitle: "Interfaces & Prototypes",
      desc: "Clear interfaces, considered layouts and interactive prototypes.",
      points: ["User journeys", "Interface design", "Prototypes"]
    },
    {
      title: "Payment Gateway Integration",
      subtitle: "Secure Payments",
      desc: "Secure UPI, card and wallet payments with a checkout that feels simple.",
      points: ["Gateway setup", "Checkout flow", "Secure handover"]
    },
    {
      title: "Domain & Hosting Setup",
      subtitle: "Launch Ready",
      desc: "Domain, hosting, deployment and launch — set up cleanly.",
      points: ["Domain, DNS & SSL", "Hosting & deployment", "Access handover"]
    }
  ];

  const capButtons = $$("[data-service]");
  const capTitle = document.getElementById("cap-title");
  const capDesc = document.getElementById("cap-desc");
  const capCount = document.getElementById("cap-count");
  const capList = document.getElementById("cap-list");
  const capLink = document.getElementById("cap-link");

  const selectService = (index) => {
    const service = services[index];
    if (!service) return;
    capButtons.forEach((button, i) => {
      button.classList.toggle("is-active", i === index);
      button.setAttribute("aria-pressed", String(i === index));
    });
    if (capTitle) capTitle.textContent = service.title;
    if (capDesc) capDesc.textContent = service.desc;
    if (capCount) capCount.textContent = `${String(index + 1).padStart(2, "0")} / ${String(services.length).padStart(2, "0")}`;
    if (capList) capList.innerHTML = service.points.map((point) => `<li>${point}</li>`).join("");
    if (capLink) {
      capLink.textContent = `Ask about ${service.title} ↗`;
      capLink.setAttribute("data-enquire", service.title);
    }
  };

  capButtons.forEach((button, index) => {
    button.addEventListener("click", () => selectService(index));
  });
  selectService(0);

  /* Concept work ----------------------------------------------------------- */
  const concepts = [
    {
      title: "Marrow",
      category: "Restaurant",
      tagline: "Cooked over fire.",
      desc: "A dark, editorial restaurant site with a seasonal menu and easy reservations.",
      features: ["Seasonal menu", "Online reservations"],
      href: "demos/01-marrow.html",
      url: "Concept 01",
      desktop: "assets/img/work/01-marrow.webp",
      mobile: "assets/img/work/01-marrow-m.webp"
    },
    {
      title: "Aurel",
      category: "Jewellery",
      tagline: "Objects to keep.",
      desc: "A quiet jewellery store with a considered product edit and private appointments.",
      features: ["Collections", "Appointments"],
      href: "demos/02-aurel.html",
      url: "Concept 02",
      desktop: "assets/img/work/02-aurel.webp",
      mobile: "assets/img/work/02-aurel-m.webp"
    },
    {
      title: "Fieldnote",
      category: "Homeware",
      tagline: "Objects for the everyday.",
      desc: "A small-batch homeware store built for mobile shopping.",
      features: ["Filters", "Cart & quick-add"],
      href: "demos/03-fieldnote.html",
      url: "Concept 03",
      desktop: "assets/img/work/03-fieldnote.webp",
      mobile: "assets/img/work/03-fieldnote-m.webp"
    },
    {
      title: "Still House",
      category: "Wellness",
      tagline: "Return to your body.",
      desc: "A cinematic bathhouse site with rituals and a booking flow that remembers your choice.",
      features: ["Ritual menu", "Booking pre-fill"],
      href: "demos/04-stillhouse.html",
      url: "Concept 04",
      desktop: "assets/img/work/04-stillhouse.webp",
      mobile: "assets/img/work/04-stillhouse-m.webp"
    }
  ];

  const conceptTabs = $$("[data-project]");
  const conceptTitle = document.getElementById("concept-title");
  const conceptCategory = document.getElementById("concept-category");
  const conceptTagline = document.getElementById("concept-tagline");
  const conceptDesc = document.getElementById("concept-desc");
  const conceptFeatures = document.getElementById("concept-features");
  const conceptLink = document.getElementById("concept-link");
  const conceptCount = document.getElementById("concept-count");
  const conceptUrl = document.getElementById("concept-url");
  const conceptDesktop = document.getElementById("concept-desktop");
  const conceptMobile = document.getElementById("concept-mobile");
  const conceptStage = document.getElementById("concept-stage");
  const conceptDevice = document.getElementById("concept-device");
  const deviceButtons = $$("[data-device]");
  let currentConcept = 0;

  const selectConcept = (index) => {
    const project = concepts[index];
    if (!project) return;
    currentConcept = index;
    conceptTabs.forEach((tab, i) => {
      tab.classList.toggle("is-active", i === index);
      tab.setAttribute("aria-selected", String(i === index));
    });
    if (conceptTitle) conceptTitle.textContent = project.title;
    if (conceptCategory) conceptCategory.textContent = project.category;
    if (conceptTagline) conceptTagline.textContent = project.tagline;
    if (conceptDesc) conceptDesc.textContent = project.desc;
    if (conceptFeatures) conceptFeatures.innerHTML = project.features.map((feature) => `<li>${feature}</li>`).join("");
    if (conceptLink) conceptLink.href = project.href;
    if (conceptCount) conceptCount.textContent = `${String(index + 1).padStart(2, "0")} / ${String(concepts.length).padStart(2, "0")}`;
    if (conceptUrl) conceptUrl.textContent = project.url;
    if (conceptDesktop) {
      conceptDesktop.src = project.desktop;
      conceptDesktop.alt = `${project.title} concept project`;
    }
    if (conceptMobile) {
      conceptMobile.src = project.mobile;
      conceptMobile.alt = `${project.title} concept project on mobile`;
    }
  };

  conceptTabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectConcept(index));
  });
  selectConcept(0);

  deviceButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const device = button.getAttribute("data-device");
      deviceButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      if (conceptStage) conceptStage.classList.toggle("is-mobile", device === "mobile");
    });
  });

  if (conceptStage && conceptDevice) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;
    let rotX = -5;
    let rotY = 13;

    const setDeviceRotation = (x, y) => {
      conceptDevice.style.setProperty("--dry", `${y.toFixed(1)}deg`);
      conceptDevice.style.setProperty("--drx", `${x.toFixed(1)}deg`);
    };

    conceptStage.addEventListener("pointerdown", (event) => {
      if (event.target.closest(".device-toggle")) return;
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      baseX = rotX;
      baseY = rotY;
      conceptStage.classList.add("is-dragging");
      try { conceptStage.setPointerCapture(event.pointerId); } catch {}
      // Stop the browser's native image drag from stealing the pointer.
      if (event.pointerType !== "touch") event.preventDefault();
    });
    conceptStage.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      const dx = (event.clientX - startX) / 7;
      const dy = (event.clientY - startY) / 11;
      rotY = Math.max(-28, Math.min(28, baseY + dx));
      rotX = Math.max(-16, Math.min(12, baseX - dy));
      setDeviceRotation(rotX, rotY);
    });
    const endDrag = () => {
      dragging = false;
      conceptStage.classList.remove("is-dragging");
    };
    conceptStage.addEventListener("pointerup", endDrag);
    conceptStage.addEventListener("pointercancel", endDrag);
    conceptStage.addEventListener("pointerleave", endDrag);
  }

  /* Rating stars ----------------------------------------------------------- */
  const ratingButtons = $$(".rating button");
  const ratingInput = document.getElementById("review-rating");
  ratingButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const value = Number(button.getAttribute("data-value"));
      if (ratingInput) ratingInput.value = String(value);
      ratingButtons.forEach((item) => {
        const active = Number(item.getAttribute("data-value")) <= value;
        item.classList.toggle("is-on", active);
        item.setAttribute("aria-pressed", String(active));
      });
    });
  });

  /* Reviews — load published reviews --------------------------------------- */
  const reviewList = document.getElementById("review-list");
  const reviewEmpty = document.getElementById("review-empty");
  const reviewSummary = document.getElementById("review-summary");

  const setStatus = (el, message, ok = false) => {
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("is-ok", ok);
  };

  const renderPublicReviews = (reviews) => {
    if (!reviewList || !reviewEmpty) return;
    reviewList.textContent = "";
    const hasReviews = reviews.length > 0;
    reviewEmpty.hidden = hasReviews;
    if (reviewSummary) reviewSummary.hidden = !hasReviews;

    if (hasReviews && reviewSummary) {
      const avg = reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) / reviews.length;
      const average = document.getElementById("review-average");
      const stars = document.getElementById("review-average-stars");
      const count = document.getElementById("review-count");
      if (average) average.textContent = avg.toFixed(1);
      if (stars) stars.textContent = "★".repeat(Math.round(avg)) + "☆".repeat(5 - Math.round(avg));
      if (count) count.textContent = `Based on ${reviews.length} review${reviews.length === 1 ? "" : "s"}`;
    }

    reviews.forEach((item) => {
      const card = document.createElement("article");
      card.className = "review-card";

      const top = document.createElement("div");
      top.className = "review-card__top";
      const stars = document.createElement("span");
      stars.className = "review-card__stars";
      const value = Math.max(0, Math.min(5, Number(item.rating) || 0));
      stars.textContent = "★".repeat(value) + "☆".repeat(5 - value);
      stars.setAttribute("aria-label", `${value} out of 5 stars`);
      const date = document.createElement("span");
      date.className = "review-card__date";
      date.textContent = formatReviewDate(item.createdAt);
      top.append(stars, date);

      const text = document.createElement("p");
      text.className = "review-card__text";
      text.textContent = item.review;

      const by = document.createElement("div");
      by.className = "review-card__by";
      const name = document.createElement("strong");
      name.textContent = item.name;
      by.append(name);
      if (item.business) {
        const business = document.createElement("span");
        business.textContent = item.business;
        by.append(business);
      }
      if (item.service) {
        const service = document.createElement("span");
        service.className = "review-card__service";
        service.textContent = item.service;
        by.append(service);
      }

      card.append(top, text, by);
      reviewList.append(card);
    });

    const copy = document.getElementById("reviews-copy");
    if (copy && hasReviews) {
      copy.textContent = `Verified feedback from ${reviews.length} real project${reviews.length === 1 ? "" : "s"}. Every review is checked before it goes live.`;
    }
  };

  const loadPublicReviews = async () => {
    if (!reviewList || window.location.protocol === "file:") return;
    try {
      const response = await fetch("/api/reviews/public", {
        headers: { Accept: "application/json" },
        cache: "no-store"
      });
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.reviews)) renderPublicReviews(data.reviews);
    } catch {
      /* Static hosting without the API — keep the empty state. */
    }
  };
  loadPublicReviews();

  /* Review form ------------------------------------------------------------ */
  const reviewForm = document.getElementById("review-form");
  if (reviewForm) {
    const reviewSubmit = reviewForm.querySelector('button[type="submit"]');
    reviewForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const status = document.getElementById("review-status");
      const rating = Number(document.getElementById("review-rating")?.value || 0);
      const name = String(reviewForm.querySelector("#review-name")?.value || "").trim();
      const business = String(reviewForm.querySelector("#review-business")?.value || "").trim();
      const service = String(reviewForm.querySelector("#review-service")?.value || "").trim();
      const review = String(reviewForm.querySelector("#review-text")?.value || "").trim();

      if (!name || !service || !rating || !review) {
        setStatus(status, "Please add your name, service, rating and review.");
        return;
      }
      if (review.length < 10) {
        setStatus(status, "Please write at least 10 characters so your review is useful.");
        return;
      }

      const buttonLabel = reviewSubmit ? reviewSubmit.innerHTML : "";
      if (reviewSubmit) {
        reviewSubmit.disabled = true;
        reviewSubmit.innerHTML = "Sending…";
      }
      setStatus(status, "Sending your review…");

      try {
        await postJSON(reviewForm.getAttribute("data-api") || "/api/reviews", {
          name,
          business,
          service,
          rating,
          review
        });
        reviewForm.reset();
        $$(".rating button", reviewForm).forEach((button) => {
          button.classList.remove("is-on");
          button.setAttribute("aria-pressed", "false");
        });
        const ratingInput = document.getElementById("review-rating");
        if (ratingInput) ratingInput.value = "";
        setStatus(status, "Thank you! Your review is with us and will appear here once approved.", true);
      } catch (error) {
        // Fallback for static hosting: open the visitor's email app instead.
        if (window.location.protocol === "file:" || !navigator.onLine || error instanceof TypeError || error.apiMissing) {
          const email = reviewForm.getAttribute("data-email") || "sweedal5479@gmail.com";
          const subject = `Review — ${name} / ${service}`;
          const lines = [
            `Name: ${name}`,
            `Business: ${business || "—"}`,
            `Service: ${service}`,
            `Rating: ${rating}/5`,
            "",
            review
          ];
          setStatus(status, "Couldn't reach the server — opening your email app instead.");
          window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
        } else {
          setStatus(status, error.message || "Couldn't send your review. Please try again.");
        }
      } finally {
        if (reviewSubmit) {
          reviewSubmit.disabled = false;
          reviewSubmit.innerHTML = buttonLabel;
        }
      }
    });
  }

  /* Multi-step enquiry ----------------------------------------------------- */
  const enquiry = document.getElementById("enquiry-form");
  if (enquiry) {
    const steps = $$(".form-step", enquiry);
    const stepItems = $$(".stepper__item", enquiry);
    const back = document.getElementById("form-back");
    const next = document.getElementById("form-next");
    const submit = document.getElementById("form-submit");
    const count = document.getElementById("form-count");
    let step = 1;

    const validateStep = (stepEl) => {
      if (!stepEl) return true;
      const fields = $$("input[required], select[required], textarea[required]", stepEl);
      for (const field of fields) {
        if (!field.checkValidity()) {
          field.reportValidity();
          return false;
        }
      }
      return true;
    };

    const renderStep = () => {
      steps.forEach((stepEl, i) => stepEl.classList.toggle("is-active", i + 1 === step));
      stepItems.forEach((item, i) => {
        item.classList.toggle("is-active", i + 1 === step);
        item.classList.toggle("is-done", i + 1 < step);
      });
      if (back) back.hidden = step === 1;
      if (next) next.hidden = step === steps.length;
      if (submit) submit.hidden = step !== steps.length;
      if (count) count.textContent = `${String(step).padStart(2, "0")} / ${String(steps.length).padStart(2, "0")}`;
    };

    next?.addEventListener("click", () => {
      if (!validateStep(steps[step - 1])) return;
      if (step < steps.length) {
        step += 1;
        renderStep();
      }
    });

    back?.addEventListener("click", () => {
      if (step > 1) {
        step -= 1;
        renderStep();
      }
    });

    enquiry.addEventListener("submit", async (event) => {
      event.preventDefault();
      for (let i = 1; i <= steps.length; i += 1) {
        if (!validateStep(steps[i - 1])) {
          step = i;
          renderStep();
          return;
        }
      }
      const data = new FormData(enquiry);
      const get = (key) => String(data.get(key) || "").trim();
      const payload = {
        name: get("name"),
        email: get("email"),
        phone: get("phone"),
        company: get("company"),
        service: get("service"),
        budget: get("budget"),
        timeline: get("timeline"),
        requirements: get("requirements")
      };
      const status = document.getElementById("form-status");
      const submitLabel = submit ? submit.innerHTML : "";
      if (submit) {
        submit.disabled = true;
        submit.innerHTML = "Sending…";
      }
      setStatus(status, "Sending your enquiry…");

      try {
        await postJSON(enquiry.getAttribute("data-api") || "/api/enquiries", payload);
        enquiry.reset();
        step = 1;
        renderStep();
        setStatus(status, "Enquiry received — thank you! I'll reply within 1–2 business days.", true);
        if (status) status.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
      } catch (error) {
        // Fallback for static hosting: open the visitor's email app instead.
        if (window.location.protocol === "file:" || !navigator.onLine || error instanceof TypeError || error.apiMissing) {
          const email = enquiry.getAttribute("data-email") || "sweedal5479@gmail.com";
          const subject = `Project enquiry — ${payload.company || payload.name || "New website"}`;
          const lines = [
            "Name: " + payload.name,
            "Email: " + payload.email,
            "Phone: " + (payload.phone || "—"),
            "Business: " + (payload.company || "—"),
            "",
            "Service: " + (payload.service || "—"),
            "Budget: " + (payload.budget || "—"),
            "Timeline: " + (payload.timeline || "—"),
            "",
            "Project requirements:",
            payload.requirements || "—"
          ];
          setStatus(status, "Couldn't reach the server — opening your email app instead. Or email sweedal5479@gmail.com.");
          window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
        } else {
          setStatus(status, error.message || "Couldn't send your enquiry. Please email sweedal5479@gmail.com.");
        }
      } finally {
        if (submit) {
          submit.disabled = false;
          submit.innerHTML = submitLabel;
        }
      }
    });

    renderStep();
  }

  /* Enquire shortcuts ------------------------------------------------------ */
  document.addEventListener("click", (event) => {
    const link = event.target.closest("[data-enquire]");
    if (!link) return;
    const service = link.getAttribute("data-enquire");
    const select = document.getElementById("service");
    if (select && service) {
      for (let i = 0; i < select.options.length; i += 1) {
        if (select.options[i].text === service) {
          select.selectedIndex = i;
          break;
        }
      }
    }
    const contact = document.getElementById("contact");
    if (contact) contact.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  });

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
  const mobileCta = document.querySelector(".mobile-cta");
  const contactSection = document.getElementById("contact");

  function syncMobileCta() {
    if (!mobileCta) return;
    const y = window.scrollY || window.pageYOffset;
    const contactTop = contactSection ? contactSection.getBoundingClientRect().top : Infinity;
    const overlayOpen = body.classList.contains("is-locked");
    const show = y > window.innerHeight * 0.7 && contactTop > window.innerHeight * 0.72 && !overlayOpen;
    mobileCta.classList.toggle("is-visible", show);
  }

  const mobileCtaLink = mobileCta ? mobileCta.querySelector(".mobile-cta__link") : null;
  if (mobileCtaLink && contactSection) {
    mobileCtaLink.addEventListener("click", (event) => {
      event.preventDefault();
      const headerEl = document.querySelector(".site-header");
      const offset = headerEl ? headerEl.offsetHeight : 0;
      const top = Math.max(0, contactSection.getBoundingClientRect().top + window.scrollY - offset);
      const previous = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, top);
      document.documentElement.style.scrollBehavior = previous;
    });
  }

  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  onScroll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(onScroll);
})();
