"use strict";

/* ==========================================================================
   MADE FOR MORE — zero-dependency site server + realtime admin API
   Run: node server.js  (or npm start)
   Env: PORT, HOST, ADMIN_PASSWORD
   ========================================================================== */

const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const DATA_DIR = path.join(ROOT, "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");
const PASSWORD_FILE = path.join(DATA_DIR, "admin-password.txt");
const SESSION_TTL = 12 * 60 * 60 * 1000;
const MAX_BODY = 200 * 1024;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json"
};

/* --------------------------------------------------------------------------
   Store
   -------------------------------------------------------------------------- */
fs.mkdirSync(DATA_DIR, { recursive: true });

const readJson = (file, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
};

let store = readJson(STORE_FILE, null);
if (!store || typeof store !== "object") store = {};
if (!Array.isArray(store.reviews)) store.reviews = [];
if (!Array.isArray(store.enquiries)) store.enquiries = [];

let saveQueue = Promise.resolve();
const saveStore = () => {
  const snapshot = JSON.stringify(store, null, 2);
  saveQueue = saveQueue
    .then(async () => {
      const temp = `${STORE_FILE}.tmp`;
      await fsp.writeFile(temp, snapshot, "utf8");
      await fsp.rename(temp, STORE_FILE);
    })
    .catch((error) => console.error("[store] save failed:", error));
  return saveQueue;
};

/* --------------------------------------------------------------------------
   Admin password + sessions
   -------------------------------------------------------------------------- */
const envPassword = String(process.env.ADMIN_PASSWORD || "").trim();
let adminPassword = envPassword;
let generatedPassword = false;

if (!adminPassword) {
  try {
    adminPassword = fs.readFileSync(PASSWORD_FILE, "utf8").trim();
  } catch {
    /* generate below */
  }
  if (!adminPassword) {
    adminPassword = `MFM-${crypto.randomBytes(9).toString("base64url").replace(/[-_]/g, "").slice(0, 12)}`;
    fs.writeFileSync(PASSWORD_FILE, `${adminPassword}\n`, { mode: 0o600 });
    generatedPassword = true;
  }
}

const digest = (value) => crypto.createHash("sha256").update(String(value)).digest();
const passwordMatches = (value) => crypto.timingSafeEqual(digest(value), digest(adminPassword));

const sessions = new Map();
const createSession = () => {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + SESSION_TTL);
  return token;
};
const parseCookies = (req) => {
  const header = req.headers.cookie || "";
  const cookies = {};
  header.split(";").forEach((part) => {
    const index = part.indexOf("=");
    if (index < 0) return;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  });
  return cookies;
};
const sessionToken = (req) => {
  const token = parseCookies(req).mfm_admin;
  if (!token) return null;
  const expires = sessions.get(token);
  if (!expires || expires < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return token;
};
const sessionCookie = (req, token) => {
  const secure = Boolean(req.socket.encrypted) || req.headers["x-forwarded-proto"] === "https";
  return `mfm_admin=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL / 1000)}${secure ? "; Secure" : ""}`;
};
setInterval(() => {
  const now = Date.now();
  for (const [token, expires] of sessions) if (expires < now) sessions.delete(token);
}, 30 * 60 * 1000).unref();

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */
const sendJson = (res, status, payload, extraHeaders = {}) => {
  if (res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders
  });
  res.end(body);
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("Request body too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });

const parseJsonBody = async (req) => {
  const raw = await readBody(req);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    throw Object.assign(new Error("Invalid JSON"), { status: 400 });
  }
};

const clientIp = (req) => {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || req.socket.remoteAddress || "unknown";
};

const buckets = new Map();
const rateLimit = (key, max, windowMs) => {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.reset < now) {
    bucket = { count: 0, reset: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  return bucket.count <= max;
};
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.reset < now) buckets.delete(key);
}, 10 * 60 * 1000).unref();

const clean = (value, max) =>
  String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, max);

const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
const phoneDigits = (value) => (value.match(/\d/g) || []).length;

const publicReview = (review) => ({
  id: review.id,
  name: review.name,
  business: review.business || "",
  service: review.service,
  rating: review.rating,
  review: review.review,
  createdAt: review.createdAt
});

const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

/* --------------------------------------------------------------------------
   Validation
   -------------------------------------------------------------------------- */
const reviewFromBody = (body) => {
  const name = clean(body.name, 80);
  const business = clean(body.business, 120);
  const service = clean(body.service, 80);
  const review = clean(body.review, 2000);
  const rating = Number(body.rating);

  if (name.length < 2) return { error: "Please enter your name." };
  if (service.length < 2) return { error: "Please select a service." };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Please choose a star rating." };
  if (review.length < 10) return { error: "Please write at least 10 characters in your review." };

  return {
    value: {
      id: crypto.randomUUID(),
      name,
      business,
      service,
      rating,
      review,
      approved: false,
      createdAt: new Date().toISOString()
    }
  };
};

const enquiryFromBody = (body) => {
  const name = clean(body.name, 80);
  const email = clean(body.email, 160).toLowerCase();
  const phone = clean(body.phone, 40);
  const company = clean(body.company, 120);
  const service = clean(body.service, 80);
  const budget = clean(body.budget, 80);
  const timeline = clean(body.timeline, 80);
  const requirements = clean(body.requirements, 3000);

  if (name.length < 2) return { error: "Please enter your name." };
  if (!validEmail(email)) return { error: "Please enter a valid email address." };
  if (phoneDigits(phone) < 6) return { error: "Please enter a valid phone number." };
  if (service.length < 2) return { error: "Please select a service." };
  if (requirements.length < 10) return { error: "Please tell me a little about the project." };

  return {
    value: {
      id: crypto.randomUUID(),
      name,
      email,
      phone,
      company,
      service,
      budget,
      timeline,
      requirements,
      status: "new",
      createdAt: new Date().toISOString()
    }
  };
};

/* --------------------------------------------------------------------------
   Realtime (SSE)
   -------------------------------------------------------------------------- */
const sseClients = new Set();
const broadcast = (event, payload) => {
  const chunk = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(chunk);
    } catch {
      sseClients.delete(client);
    }
  }
};
setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(": ping\n\n");
    } catch {
      sseClients.delete(client);
    }
  }
}, 25 * 1000).unref();

const stats = () => {
  const published = store.reviews.filter((review) => review.approved);
  const average =
    published.length > 0
      ? Math.round((published.reduce((sum, review) => sum + Number(review.rating || 0), 0) / published.length) * 10) / 10
      : 0;
  return {
    reviews: store.reviews.length,
    published: published.length,
    pending: store.reviews.length - published.length,
    average,
    enquiries: store.enquiries.length,
    newEnquiries: store.enquiries.filter((enquiry) => enquiry.status === "new").length
  };
};

/* --------------------------------------------------------------------------
   Routing helpers
   -------------------------------------------------------------------------- */
const adminAuthorized = (req) => Boolean(sessionToken(req));
const sameOrigin = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};

const deny = (res, status, message) => sendJson(res, status, { error: message });

/* --------------------------------------------------------------------------
   Static files
   -------------------------------------------------------------------------- */
const resolveStatic = (rawUrl) => {
  let pathname;
  try {
    pathname = decodeURIComponent(rawUrl.split("?")[0]);
  } catch {
    return null;
  }
  if (pathname === "/" || pathname === "") pathname = "/index.html";
  if (pathname === "/admin" || pathname === "/admin/") pathname = "/admin.html";
  if (pathname.endsWith("/")) pathname += "index.html";

  const segments = pathname.split("/").filter(Boolean);
  if (segments.some((segment) => segment.startsWith("."))) return null;
  if (segments[0] === "data" || segments[0] === "node_modules") return null;
  if (segments[0] === "server.js" || segments[0] === "package-lock.json") return null;

  const file = path.normalize(path.join(ROOT, pathname));
  if (!file.startsWith(ROOT)) return null;
  return file;
};

const serveStatic = async (req, res) => {
  const file = resolveStatic(req.url);
  if (!file) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }
  try {
    const stat = await fsp.stat(file);
    if (stat.isDirectory()) throw Object.assign(new Error("Not found"), { code: "ENOENT" });
    const ext = path.extname(file).toLowerCase();
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": stat.size,
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Cache-Control": ext === ".html" || ext === ".css" || ext === ".js" ? "no-cache" : "public, max-age=86400"
    };
    res.writeHead(200, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(file).pipe(res);
  } catch {
    const notFound = path.join(ROOT, "404.html");
    try {
      const body = await fsp.readFile(notFound);
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
    }
  }
};

/* --------------------------------------------------------------------------
   API
   -------------------------------------------------------------------------- */
const handleApi = async (req, res, url) => {
  const { pathname } = url;
  const method = req.method || "GET";

  if (method === "GET" && pathname === "/api/health") {
    sendJson(res, 200, { ok: true, time: new Date().toISOString() });
    return true;
  }

  /* Public: published reviews */
  if (method === "GET" && pathname === "/api/reviews/public") {
    const reviews = store.reviews.filter((review) => review.approved).sort(byNewest).map(publicReview);
    sendJson(res, 200, { reviews });
    return true;
  }

  /* Public: new review */
  if (method === "POST" && pathname === "/api/reviews") {
    if (!rateLimit(`${clientIp(req)}:review`, 6, 15 * 60 * 1000)) {
      deny(res, 429, "Too many reviews from this device. Please try again later.");
      return true;
    }
    if (!sameOrigin(req)) {
      deny(res, 403, "Request blocked.");
      return true;
    }
    const body = await parseJsonBody(req);
    const result = reviewFromBody(body);
    if (result.error) {
      deny(res, 400, result.error);
      return true;
    }
    store.reviews.push(result.value);
    await saveStore();
    const payload = stats();
    broadcast("new-review", { review: publicReview(result.value), stats: payload });
    broadcast("update", { stats: payload });
    sendJson(res, 201, { ok: true, id: result.value.id });
    return true;
  }

  /* Public: new enquiry */
  if (method === "POST" && pathname === "/api/enquiries") {
    if (!rateLimit(`${clientIp(req)}:enquiry`, 6, 15 * 60 * 1000)) {
      deny(res, 429, "Too many enquiries from this device. Please try again later.");
      return true;
    }
    if (!sameOrigin(req)) {
      deny(res, 403, "Request blocked.");
      return true;
    }
    const body = await parseJsonBody(req);
    const result = enquiryFromBody(body);
    if (result.error) {
      deny(res, 400, result.error);
      return true;
    }
    store.enquiries.push(result.value);
    await saveStore();
    const payload = stats();
    broadcast("new-enquiry", { enquiry: result.value, stats: payload });
    broadcast("update", { stats: payload });
    sendJson(res, 201, { ok: true, id: result.value.id });
    return true;
  }

  /* Admin: login */
  if (method === "POST" && pathname === "/api/admin/login") {
    if (!rateLimit(`${clientIp(req)}:login`, 10, 15 * 60 * 1000)) {
      deny(res, 429, "Too many attempts. Please wait 15 minutes.");
      return true;
    }
    const body = await parseJsonBody(req);
    const password = String(body.password || "");
    if (!password || !passwordMatches(password)) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      deny(res, 401, "Incorrect password.");
      return true;
    }
    const token = createSession();
    sendJson(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(req, token) });
    return true;
  }

  if (method === "POST" && pathname === "/api/admin/logout") {
    const token = sessionToken(req);
    if (token) sessions.delete(token);
    sendJson(res, 200, { ok: true }, {
      "Set-Cookie": "mfm_admin=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0"
    });
    return true;
  }

  if (method === "GET" && pathname === "/api/admin/session") {
    sendJson(res, 200, { ok: adminAuthorized(req) });
    return true;
  }

  /* Everything below requires a session */
  if (pathname.startsWith("/api/admin/") || pathname === "/api/events") {
    if (!adminAuthorized(req)) {
      deny(res, 401, "Not signed in.");
      return true;
    }
  }

  if (method === "GET" && pathname === "/api/admin/data") {
    sendJson(res, 200, {
      reviews: store.reviews.slice().sort(byNewest),
      enquiries: store.enquiries.slice().sort(byNewest),
      stats: stats(),
      updatedAt: new Date().toISOString()
    });
    return true;
  }

  if (method === "GET" && pathname === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });
    res.write("retry: 3000\n\n");
    res.write(`event: ready\ndata: ${JSON.stringify({ stats: stats() })}\n\n`);
    sseClients.add(res);
    req.on("close", () => sseClients.delete(res));
    return true;
  }

  if (pathname.startsWith("/api/admin/reviews/") && (method === "PATCH" || method === "DELETE")) {
    if (!sameOrigin(req)) {
      deny(res, 403, "Request blocked.");
      return true;
    }
    const id = pathname.slice("/api/admin/reviews/".length);
    const review = store.reviews.find((item) => item.id === id);
    if (!review) {
      deny(res, 404, "Review not found.");
      return true;
    }
    if (method === "PATCH") {
      const body = await parseJsonBody(req);
      if (typeof body.approved === "boolean") review.approved = body.approved;
      if (typeof body.review === "string") review.review = clean(body.review, 2000);
      review.updatedAt = new Date().toISOString();
      await saveStore();
      broadcast("update", { stats: stats() });
      sendJson(res, 200, { ok: true, review });
      return true;
    }
    store.reviews = store.reviews.filter((item) => item.id !== id);
    await saveStore();
    broadcast("update", { stats: stats() });
    sendJson(res, 200, { ok: true });
    return true;
  }

  if (pathname.startsWith("/api/admin/enquiries/") && (method === "PATCH" || method === "DELETE")) {
    if (!sameOrigin(req)) {
      deny(res, 403, "Request blocked.");
      return true;
    }
    const id = pathname.slice("/api/admin/enquiries/".length);
    const enquiry = store.enquiries.find((item) => item.id === id);
    if (!enquiry) {
      deny(res, 404, "Enquiry not found.");
      return true;
    }
    if (method === "PATCH") {
      const body = await parseJsonBody(req);
      const allowed = ["new", "in-progress", "done"];
      if (typeof body.status === "string" && allowed.includes(body.status)) {
        enquiry.status = body.status;
        enquiry.updatedAt = new Date().toISOString();
        await saveStore();
        broadcast("update", { stats: stats() });
      }
      sendJson(res, 200, { ok: true, enquiry });
      return true;
    }
    store.enquiries = store.enquiries.filter((item) => item.id !== id);
    await saveStore();
    broadcast("update", { stats: stats() });
    sendJson(res, 200, { ok: true });
    return true;
  }

  return false;
};

/* --------------------------------------------------------------------------
   Server
   -------------------------------------------------------------------------- */
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (url.pathname.startsWith("/api/")) {
      const handled = await handleApi(req, res, url);
      if (!handled) deny(res, 404, "Unknown API route.");
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end("Method not allowed");
      return;
    }

    await serveStatic(req, res);
  } catch (error) {
    console.error("[server]", error);
    if (!res.headersSent) {
      const status = error.status || 500;
      sendJson(res, status, { error: status === 500 ? "Server error" : error.message });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log("");
  console.log("  Made For More — site + admin");
  console.log(`  Site:  http://localhost:${PORT}`);
  console.log(`  Admin: http://localhost:${PORT}/admin`);
  if (generatedPassword) {
    console.log("");
    console.log("  Admin password generated for this install:");
    console.log(`  ${adminPassword}`);
    console.log(`  (stored in ${path.relative(ROOT, PASSWORD_FILE)})`);
  } else if (!envPassword) {
    console.log("  Admin password loaded from data/admin-password.txt");
  }
  console.log("");
  console.log("  Set ADMIN_PASSWORD in production to use your own password.");
  console.log("");
});

const shutdown = async () => {
  try {
    await saveQueue;
  } finally {
    process.exit(0);
  }
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
