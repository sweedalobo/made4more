/* MADE FOR MORE — realtime admin dashboard */
(() => {
  "use strict";

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  const loginView = document.getElementById("login-view");
  const appView = document.getElementById("app-view");
  const loginForm = document.getElementById("login-form");
  const loginStatus = document.getElementById("login-status");
  const banner = document.getElementById("admin-banner");
  const viewTitle = document.getElementById("view-title");
  const searchInput = document.getElementById("admin-search");
  const toastStack = document.getElementById("toast-stack");
  const liveChip = document.getElementById("live-chip");

  const state = {
    reviews: [],
    enquiries: [],
    stats: { reviews: 0, published: 0, pending: 0, average: 0, enquiries: 0, newEnquiries: 0 },
    view: "overview",
    search: "",
    reviewFilter: "all",
    messageFilter: "all"
  };

  let stream = null;
  let loading = false;
  let refreshTimer = 0;

  /* ---------------------------------------------------------------------- */
  /* Helpers                                                                */
  /* ---------------------------------------------------------------------- */
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  const api = async (path, options = {}) => {
    const init = { credentials: "same-origin", cache: "no-store", ...options };
    if (init.body && typeof init.body !== "string") {
      init.headers = { "Content-Type": "application/json", Accept: "application/json", ...(init.headers || {}) };
      init.body = JSON.stringify(init.body);
    }
    const response = await fetch(path, init);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "Request failed. Please try again.");
      error.status = response.status;
      throw error;
    }
    return data;
  };

  const timeAgo = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const seconds = (Date.now() - date.getTime()) / 1000;
    if (seconds < 60) return "just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  const setBanner = (message = "") => {
    if (banner) banner.textContent = message;
  };

  const toast = (title, meta) => {
    if (!toastStack) return;
    const el = make("div", "admin-toast");
    el.append(make("i"), (() => {
      const wrap = document.createElement("div");
      wrap.append(make("strong", "", title), make("span", "", meta || ""));
      return wrap;
    })());
    toastStack.append(el);
    window.setTimeout(() => {
      el.classList.add("is-out");
      window.setTimeout(() => el.remove(), 320);
    }, 5200);
  };

  const setLive = (online) => {
    if (!liveChip) return;
    liveChip.classList.toggle("is-offline", !online);
    const label = liveChip.querySelector("span");
    if (label) label.textContent = online ? "Live" : "Reconnecting";
  };

  const setEmpty = (container, title, note) => {
    container.textContent = "";
    const box = make("div", "item-empty");
    box.append(make("strong", "", title), make("span", "", note));
    container.append(box);
  };

  const stars = (rating) => {
    const value = Math.max(0, Math.min(5, Number(rating) || 0));
    return "★".repeat(value) + "☆".repeat(5 - value);
  };

  const matches = (text) => !state.search || String(text || "").toLowerCase().includes(state.search);

  /* ---------------------------------------------------------------------- */
  /* Auth                                                                   */
  /* ---------------------------------------------------------------------- */
  const showLogin = () => {
    if (appView) appView.hidden = true;
    if (loginView) loginView.hidden = false;
    setLive(false);
    if (stream) {
      stream.close();
      stream = null;
    }
  };

  const showApp = () => {
    if (loginView) loginView.hidden = true;
    if (appView) appView.hidden = false;
  };

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const input = document.getElementById("login-password");
      const button = loginForm.querySelector("button[type='submit']");
      const password = String(input?.value || "");
      if (!password) {
        if (loginStatus) loginStatus.textContent = "Please enter the admin password.";
        return;
      }
      if (loginStatus) loginStatus.textContent = "Checking…";
      if (button) button.disabled = true;
      try {
        await api("/api/admin/login", { method: "POST", body: { password } });
        if (input) input.value = "";
        if (loginStatus) loginStatus.textContent = "";
        showApp();
        await loadData();
        connectStream();
      } catch (error) {
        if (loginStatus) loginStatus.textContent = error.message || "Could not sign in.";
      } finally {
        if (button) button.disabled = false;
      }
    });
  }

  const logout = async () => {
    try {
      await api("/api/admin/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    showLogin();
    if (loginStatus) loginStatus.textContent = "Signed out.";
    state.reviews = [];
    state.enquiries = [];
  };

  /* ---------------------------------------------------------------------- */
  /* Data + realtime                                                        */
  /* ---------------------------------------------------------------------- */
  const loadData = async ({ silent = false } = {}) => {
    if (loading) return;
    loading = true;
    try {
      const data = await api("/api/admin/data");
      state.reviews = Array.isArray(data.reviews) ? data.reviews : [];
      state.enquiries = Array.isArray(data.enquiries) ? data.enquiries : [];
      state.stats = data.stats || state.stats;
      setBanner("");
      render();
      setLive(true);
    } catch (error) {
      if (error.status === 401) {
        showLogin();
      } else if (!silent) {
        setBanner(error.message || "Could not load the dashboard.");
      }
    } finally {
      loading = false;
    }
  };

  const scheduleRefresh = () => {
    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => loadData({ silent: true }), 260);
  };

  const connectStream = () => {
    if (stream) stream.close();
    if (typeof EventSource === "undefined") {
      setLive(false);
      return;
    }
    stream = new EventSource("/api/events");
    stream.addEventListener("open", () => setLive(true));
    stream.addEventListener("ready", () => setLive(true));
    stream.addEventListener("new-review", (event) => {
      try {
        const payload = JSON.parse(event.data);
        toast("New review received", `${payload.review.name} · ${payload.review.rating}/5`);
      } catch {
        toast("New review received", "Open the Reviews tab to see it.");
      }
      scheduleRefresh();
    });
    stream.addEventListener("new-enquiry", (event) => {
      try {
        const payload = JSON.parse(event.data);
        toast("New project enquiry", `${payload.enquiry.name}${payload.enquiry.company ? ` · ${payload.enquiry.company}` : ""}`);
      } catch {
        toast("New project enquiry", "Open the Messages tab to see it.");
      }
      scheduleRefresh();
    });
    stream.addEventListener("update", scheduleRefresh);
    stream.addEventListener("error", () => setLive(false));
  };

  /* ---------------------------------------------------------------------- */
  /* Rendering                                                              */
  /* ---------------------------------------------------------------------- */
  const VIEW_TITLES = { overview: "Overview", reviews: "Reviews", messages: "Messages" };

  const setView = (view) => {
    if (!VIEW_TITLES[view]) return;
    state.view = view;
    $$(".admin-nav__item").forEach((button) => {
      button.classList.toggle("is-active", button.getAttribute("data-view") === view);
    });
    $$(".admin-view").forEach((section) => {
      const active = section.id === `view-${view}`;
      section.classList.toggle("is-active", active);
      section.hidden = !active;
    });
    if (viewTitle) viewTitle.textContent = VIEW_TITLES[view];
  };

  const renderStats = () => {
    const stats = state.stats;
    const set = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };
    set("stat-reviews", stats.reviews);
    set("stat-reviews-meta", `${stats.published} published · ${stats.pending} pending`);
    set("stat-average", Number(stats.average || 0).toFixed(1));
    set("stat-average-meta", stats.published ? `${stats.published} published review${stats.published === 1 ? "" : "s"}` : "No published reviews");
    set("stat-pending", stats.pending);
    set("stat-enquiries", stats.enquiries);
    set("stat-enquiries-meta", `${stats.newEnquiries} new`);
    set("nav-reviews", stats.pending);
    set("nav-messages", stats.newEnquiries);
  };

  const miniReview = (review) => {
    const item = make("div", "mini-item");
    const top = make("div", "mini-item__top");
    top.append(make("strong", "", review.name), make("span", "", `${stars(review.rating)} · ${timeAgo(review.createdAt)}`));
    const text = make("p", "", review.review);
    item.append(top, text);
    return item;
  };

  const miniEnquiry = (enquiry) => {
    const item = make("div", "mini-item");
    const top = make("div", "mini-item__top");
    top.append(
      make("strong", "", enquiry.company || enquiry.name),
      make("span", "", timeAgo(enquiry.createdAt))
    );
    item.append(top, make("p", "", `${enquiry.service}${enquiry.budget ? ` · ${enquiry.budget}` : ""}`));
    return item;
  };

  const renderOverview = () => {
    const reviewsBox = document.getElementById("overview-reviews");
    const messagesBox = document.getElementById("overview-messages");
    if (reviewsBox) {
      const list = state.reviews.filter((review) => matches(review.name) || matches(review.business) || matches(review.review)).slice(0, 4);
      if (list.length) {
        reviewsBox.textContent = "";
        list.forEach((review) => reviewsBox.append(miniReview(review)));
      } else {
        setEmpty(reviewsBox, "No reviews yet", "New reviews appear here instantly.");
      }
    }
    if (messagesBox) {
      const list = state.enquiries.filter((enquiry) => matches(enquiry.name) || matches(enquiry.company) || matches(enquiry.email) || matches(enquiry.requirements)).slice(0, 4);
      if (list.length) {
        messagesBox.textContent = "";
        list.forEach((enquiry) => messagesBox.append(miniEnquiry(enquiry)));
      } else {
        setEmpty(messagesBox, "No enquiries yet", "New project briefs appear here instantly.");
      }
    }
  };

  const setReviewApproved = async (review, approved, button) => {
    if (button) button.disabled = true;
    try {
      await api(`/api/admin/reviews/${encodeURIComponent(review.id)}`, { method: "PATCH", body: { approved } });
      review.approved = approved;
      toast(approved ? "Review published" : "Review unpublished", `${review.name} · ${review.service}`);
      await loadData({ silent: true });
    } catch (error) {
      setBanner(error.message || "Could not update the review.");
      if (button) button.disabled = false;
    }
  };

  const deleteReview = async (review, button) => {
    if (!window.confirm(`Delete the review from ${review.name}? This cannot be undone.`)) return;
    if (button) button.disabled = true;
    try {
      await api(`/api/admin/reviews/${encodeURIComponent(review.id)}`, { method: "DELETE" });
      toast("Review deleted", review.name);
      await loadData({ silent: true });
    } catch (error) {
      setBanner(error.message || "Could not delete the review.");
      if (button) button.disabled = false;
    }
  };

  const setEnquiryStatus = async (enquiry, status, select, onError) => {
    if (select) select.disabled = true;
    try {
      await api(`/api/admin/enquiries/${encodeURIComponent(enquiry.id)}`, { method: "PATCH", body: { status } });
      enquiry.status = status;
      toast("Enquiry updated", `${enquiry.name} · ${status.replace("-", " ")}`);
      await loadData({ silent: true });
    } catch (error) {
      setBanner(error.message || "Could not update the enquiry.");
      if (select) {
        select.value = enquiry.status;
        select.disabled = false;
      }
      if (onError) onError();
    }
  };

  const deleteEnquiry = async (enquiry, button) => {
    if (!window.confirm(`Delete the enquiry from ${enquiry.name}? This cannot be undone.`)) return;
    if (button) button.disabled = true;
    try {
      await api(`/api/admin/enquiries/${encodeURIComponent(enquiry.id)}`, { method: "DELETE" });
      toast("Enquiry deleted", enquiry.name);
      await loadData({ silent: true });
    } catch (error) {
      setBanner(error.message || "Could not delete the enquiry.");
      if (button) button.disabled = false;
    }
  };

  const reviewCard = (review) => {
    const card = make("article", "item-card");
    const head = make("div", "item-card__head");
    const who = make("div", "item-card__who");
    who.append(make("strong", "", review.name));
    if (review.business) who.append(make("span", "", review.business));
    const meta = make("div", "item-card__meta");
    meta.append(
      make("span", "item-card__stars", stars(review.rating)),
      make("span", "item-card__time", timeAgo(review.createdAt)),
      make("span", `pill ${review.approved ? "pill--published" : "pill--pending"}`, review.approved ? "Published" : "Pending")
    );
    head.append(who, meta);

    const text = make("p", "item-card__text", review.review);

    const facts = make("div", "item-card__facts");
    facts.append(make("span", "", review.service));

    const foot = make("div", "item-card__foot");
    const actions = make("div", "item-card__actions");
    const publish = make("button", `action-btn ${review.approved ? "" : "action-btn--approve"}`, review.approved ? "Unpublish" : "Approve & publish");
    publish.type = "button";
    publish.addEventListener("click", () => setReviewApproved(review, !review.approved, publish));
    const remove = make("button", "action-btn action-btn--danger", "Delete");
    remove.type = "button";
    remove.addEventListener("click", () => deleteReview(review, remove));
    actions.append(publish, remove);
    foot.append(actions);

    card.append(head, text, facts, foot);
    return card;
  };

  const renderReviews = () => {
    const container = document.getElementById("review-list");
    if (!container) return;
    const list = state.reviews.filter((review) => {
      if (state.reviewFilter === "pending" && review.approved) return false;
      if (state.reviewFilter === "published" && !review.approved) return false;
      return (
        matches(review.name) ||
        matches(review.business) ||
        matches(review.service) ||
        matches(review.review)
      );
    });
    container.textContent = "";
    if (!list.length) {
      setEmpty(container, "Nothing here yet", state.search ? "Try a different search." : "Reviews submitted on the website will appear here.");
      return;
    }
    list.forEach((review) => container.append(reviewCard(review)));
  };

  const enquiryCard = (enquiry) => {
    const card = make("article", "item-card item-card--wide");
    const head = make("div", "item-card__head");
    const who = make("div", "item-card__who");
    who.append(make("strong", "", enquiry.name));
    who.append(make("span", "", enquiry.company || "Individual project"));
    const meta = make("div", "item-card__meta");
    meta.append(
      make("span", `pill pill--${enquiry.status}`, enquiry.status.replace("-", " ")),
      make("span", "item-card__time", timeAgo(enquiry.createdAt))
    );
    head.append(who, meta);

    const contact = make("div", "item-card__contact");
    const emailLink = make("a", "", enquiry.email);
    emailLink.href = `mailto:${enquiry.email}`;
    const phoneLink = make("a", "", enquiry.phone);
    phoneLink.href = `tel:${String(enquiry.phone).replace(/[^\d+]/g, "")}`;
    contact.append(emailLink, phoneLink);

    const facts = make("div", "item-card__facts");
    const addFact = (label, value) => {
      if (!value) return;
      const span = make("span", "", `${label} · `);
      const b = make("b", "", value);
      span.append(b);
      facts.append(span);
    };
    addFact("Service", enquiry.service);
    addFact("Budget", enquiry.budget);
    addFact("Timeline", enquiry.timeline);

    const text = make("p", "item-card__text", enquiry.requirements);

    const foot = make("div", "item-card__foot");
    const status = document.createElement("select");
    status.className = "status-select";
    status.setAttribute("aria-label", `Status for ${enquiry.name}`);
    [["new", "New"], ["in-progress", "In progress"], ["done", "Done"]].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      status.append(option);
    });
    status.value = enquiry.status;
    status.addEventListener("change", () => setEnquiryStatus(enquiry, status.value, status));

    const actions = make("div", "item-card__actions");
    const reply = make("a", "action-btn", "Reply by email");
    reply.href = `mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: your ${enquiry.service} enquiry — Made For More`)}&body=${encodeURIComponent(`Hi ${enquiry.name},\n\nThanks for getting in touch about ${enquiry.service}.\n\n`)}`;
    const remove = make("button", "action-btn action-btn--danger", "Delete");
    remove.type = "button";
    remove.addEventListener("click", () => deleteEnquiry(enquiry, remove));
    actions.append(reply, remove);

    foot.append(status, actions);
    card.append(head, contact, facts, text, foot);
    return card;
  };

  const renderMessages = () => {
    const container = document.getElementById("message-list");
    if (!container) return;
    const list = state.enquiries.filter((enquiry) => {
      if (state.messageFilter !== "all" && enquiry.status !== state.messageFilter) return false;
      return (
        matches(enquiry.name) ||
        matches(enquiry.company) ||
        matches(enquiry.email) ||
        matches(enquiry.phone) ||
        matches(enquiry.service) ||
        matches(enquiry.requirements)
      );
    });
    container.textContent = "";
    if (!list.length) {
      setEmpty(container, "No enquiries here", state.search ? "Try a different search." : "Project briefs from the website will appear here.");
      return;
    }
    list.forEach((enquiry) => container.append(enquiryCard(enquiry)));
  };

  const render = () => {
    renderStats();
    renderOverview();
    renderReviews();
    renderMessages();
    const lastUpdated = document.getElementById("last-updated");
    if (lastUpdated) {
      lastUpdated.textContent = `Updated ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
    }
  };

  /* ---------------------------------------------------------------------- */
  /* UI events                                                              */
  /* ---------------------------------------------------------------------- */
  $$(".admin-nav__item").forEach((button) => {
    button.addEventListener("click", () => setView(button.getAttribute("data-view")));
  });
  $$("[data-go]").forEach((button) => {
    button.addEventListener("click", () => setView(button.getAttribute("data-go")));
  });

  const reviewFilters = document.getElementById("review-filters");
  if (reviewFilters) {
    reviewFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      state.reviewFilter = button.getAttribute("data-filter");
      $$("[data-filter]", reviewFilters).forEach((item) => item.classList.toggle("is-active", item === button));
      renderReviews();
    });
  }

  const messageFilters = document.getElementById("message-filters");
  if (messageFilters) {
    messageFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      state.messageFilter = button.getAttribute("data-filter");
      $$("[data-filter]", messageFilters).forEach((item) => item.classList.toggle("is-active", item === button));
      renderMessages();
    });
  }

  let searchTimer = 0;
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        state.search = String(searchInput.value || "").trim().toLowerCase();
        renderOverview();
        renderReviews();
        renderMessages();
      }, 140);
    });
  }

  const refreshButton = document.getElementById("refresh");
  if (refreshButton) {
    refreshButton.addEventListener("click", async () => {
      refreshButton.disabled = true;
      await loadData();
      refreshButton.disabled = false;
      toast("Dashboard refreshed", "Latest submissions loaded.");
    });
  }

  const logoutButton = document.getElementById("logout");
  if (logoutButton) logoutButton.addEventListener("click", logout);

  /* CSV export */
  const csvCell = (value) => {
    let text = String(value ?? "").replace(/\r?\n/g, " ");
    // Prevent spreadsheet formula injection from public submissions.
    if (/^[=+\-@\t]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const downloadCsv = (filename, rows) => {
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const exportReviews = document.getElementById("export-reviews");
  if (exportReviews) {
    exportReviews.addEventListener("click", () => {
      if (!state.reviews.length) {
        toast("Nothing to export", "No reviews yet.");
        return;
      }
      const rows = [["Date", "Name", "Business", "Service", "Rating", "Published", "Review"]];
      state.reviews.forEach((review) => {
        rows.push([
          new Date(review.createdAt).toLocaleString("en-IN"),
          review.name,
          review.business,
          review.service,
          review.rating,
          review.approved ? "Yes" : "No",
          review.review
        ]);
      });
      downloadCsv(`reviews-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    });
  }

  const exportEnquiries = document.getElementById("export-enquiries");
  if (exportEnquiries) {
    exportEnquiries.addEventListener("click", () => {
      if (!state.enquiries.length) {
        toast("Nothing to export", "No enquiries yet.");
        return;
      }
      const rows = [["Date", "Name", "Email", "Phone", "Business", "Service", "Budget", "Timeline", "Status", "Requirements"]];
      state.enquiries.forEach((enquiry) => {
        rows.push([
          new Date(enquiry.createdAt).toLocaleString("en-IN"),
          enquiry.name,
          enquiry.email,
          enquiry.phone,
          enquiry.company,
          enquiry.service,
          enquiry.budget,
          enquiry.timeline,
          enquiry.status,
          enquiry.requirements
        ]);
      });
      downloadCsv(`enquiries-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    });
  }

  /* Poll as a safety net when the stream is asleep. */
  window.setInterval(() => {
    if (appView && !appView.hidden && document.visibilityState === "visible") loadData({ silent: true });
  }, 60000);

  /* ---------------------------------------------------------------------- */
  /* Boot                                                                   */
  /* ---------------------------------------------------------------------- */
  (async () => {
    setView("overview");
    try {
      const session = await api("/api/admin/session");
      if (session.ok) {
        showApp();
        await loadData();
        connectStream();
        return;
      }
    } catch {
      /* fall through to login */
    }
    showLogin();
  })();
})();
