require("dotenv").config();
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");

const { ensureDefaultAdmin } = require("./config/db");
const pageRoutes = require("./routes/pageRoutes");
const apiRoutes = require("./routes/apiRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

const PUBLIC_URL = (process.env.PUBLIC_URL || "https://mivoraclothing.store").trim().replace(/\/+$/, "");
const STUDIO_URL = (process.env.STUDIO_URL || "https://studio.mivoraclothing.store").trim().replace(/\/+$/, "");
const PUBLIC_OG_IMAGE = (process.env.PUBLIC_OG_IMAGE || "/images/og-mivora-studio.jpg").trim();
const REDIRECT_PUBLIC_FROM_STUDIO = String(process.env.REDIRECT_PUBLIC_FROM_STUDIO || "true").toLowerCase() !== "false";

function extractHost(urlStr) {
  try {
    return new URL(urlStr).host.toLowerCase();
  } catch {
    return "";
  }
}

function getRequestHost(req) {
  const raw = req.headers["x-forwarded-host"] || req.get("host") || `localhost:${PORT}`;
  return String(raw).split(",")[0].trim().toLowerCase();
}

function normalizePath(p) {
  if (!p || p === "/") return "/";
  return p.replace(/\/+$/, "") || "/";
}

function safePath(urlStr) {
  return typeof urlStr === "string" && urlStr.startsWith("/") && !urlStr.startsWith("//")
    ? urlStr
    : "/";
}

function resolveOgImageUrl(rawPathOrUrl, baseUrl) {
  const val = String(rawPathOrUrl || "").trim();
  if (!val) return `${baseUrl}/images/og-mivora-studio.jpg`;
  if (/^https?:\/\//i.test(val)) return val;
  return `${baseUrl}${val.startsWith("/") ? val : `/${val}`}`;
}

function guessImageMime(urlStr) {
  const clean = String(urlStr || "").split("?")[0].split("#")[0].toLowerCase();
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".gif")) return "image/gif";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  return "";
}

const PUBLIC_HOST = extractHost(PUBLIC_URL);
const WWW_PUBLIC_HOST = PUBLIC_HOST && !PUBLIC_HOST.startsWith("www.") ? `www.${PUBLIC_HOST}` : "";
const STUDIO_HOST = extractHost(STUDIO_URL);
const SAME_HOST = Boolean(PUBLIC_HOST && STUDIO_HOST && PUBLIC_HOST === STUDIO_HOST);

if (SAME_HOST) {
  console.warn("PUBLIC_URL and STUDIO_URL share the same host; host-based routing disabled.");
}

const PUBLIC_PATHS = new Set(["/links", "/track"]);
const STUDIO_PATHS = new Set([
  "/login",
  "/inventory",
  "/orders",
  "/finance",
  "/customers",
  "/suppliers",
  "/planner",
  "/analytics",
  "/settings",
]);

app.set("trust proxy", 1);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Host flags + block search engine indexing on studio subdomain (pages & static assets)
app.use((req, res, next) => {
  const reqHost = getRequestHost(req);
  req.reqHost = reqHost;
  req.isPublicHost = Boolean(!SAME_HOST && PUBLIC_HOST && reqHost === PUBLIC_HOST);
  req.isWwwPublicHost = Boolean(!SAME_HOST && WWW_PUBLIC_HOST && reqHost === WWW_PUBLIC_HOST);
  req.isStudioHost = Boolean(!SAME_HOST && STUDIO_HOST && reqHost === STUDIO_HOST);

  if (req.isStudioHost) {
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  next();
});

// Dynamic robots.txt per host (no DB call needed)
app.get("/robots.txt", (req, res) => {
  res.type("text/plain");
  if (req.isStudioHost) {
    return res.send("User-agent: *\nDisallow: /\n");
  }
  return res.send("User-agent: *\nAllow: /links\nAllow: /track\nDisallow: /api/\n");
});

app.use(express.static(path.join(__dirname, "public")));

// Host-based routing & privacy protection (skipped on localhost & *.vercel.app previews)
app.use((req, res, next) => {
  const isRead = req.method === "GET" || req.method === "HEAD";
  const cleanPath = normalizePath(req.path).toLowerCase();

  // Never redirect or block Vercel Cron health check
  if (cleanPath === "/api/health") return next();

  // www.mivoraclothing.store -> mivoraclothing.store
  if (req.isWwwPublicHost && isRead) {
    return res.redirect(301, `${PUBLIC_URL}${safePath(req.originalUrl)}`);
  }

  // Main public domain (mivoraclothing.store)
  if (req.isPublicHost) {
    if (isRead && cleanPath === "/") {
      // Temporary redirect until the new main website launches
      return res.redirect(302, "/links");
    }
    if (STUDIO_PATHS.has(cleanPath)) {
      // Return 404 instead of redirecting so the studio subdomain is never leaked
      return res.status(404).type("text/plain").send("Not Found");
    }
  }

  // Studio subdomain (studio.mivoraclothing.store)
  if (req.isStudioHost && isRead && REDIRECT_PUBLIC_FROM_STUDIO && PUBLIC_PATHS.has(cleanPath)) {
    return res.redirect(302, `${PUBLIC_URL}${safePath(req.originalUrl)}`);
  }

  next();
});

// Ensure default admin exists once per cold start
app.use(async (req, res, next) => {
  try {
    await ensureDefaultAdmin();
    next();
  } catch (err) {
    console.error("Database init error:", err.message);
    res.status(500).send("Database initialization failed. Check DATABASE_URL or server logs.");
  }
});

// Dynamic absolute URL & OpenGraph social card metadata for all pages
app.use((req, res, next) => {
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto = protoHeader ? String(protoHeader).split(",")[0].trim() : (req.protocol || "https");
  const cleanPath = normalizePath(req.path).toLowerCase();
  const isPublicPage = PUBLIC_PATHS.has(cleanPath);
  const isKnownHost = req.isPublicHost || req.isStudioHost;

  const localBase = `${proto}://${req.reqHost}`;
  const publicBase = isKnownHost ? PUBLIC_URL : localBase;
  const studioBase = isKnownHost ? STUDIO_URL : localBase;
  const baseUrl = req.isPublicHost || isPublicPage ? publicBase : studioBase;
  const urlPath = cleanPath === "/" ? "" : cleanPath;

  const ogImageUrl = isPublicPage || req.isPublicHost
    ? resolveOgImageUrl(PUBLIC_OG_IMAGE, publicBase)
    : `${studioBase}/images/og-mivora-studio.jpg`;

  res.locals.isStudioHost = req.isStudioHost;
  res.locals.publicBaseUrl = publicBase;
  res.locals.studioBaseUrl = studioBase;
  res.locals.appBaseUrl = baseUrl;
  res.locals.canonicalUrl = `${baseUrl}${urlPath}`;
  res.locals.ogImageUrl = ogImageUrl;
  res.locals.ogImageType = guessImageMime(ogImageUrl);
  res.locals.ogTitle = "Mivora Studio – Luxury Apparel Operations & Atelier";
  res.locals.ogDescription = "Manage luxury apparel collections, real-time inventory, order fulfillment, and atelier finance seamlessly with Mivora Studio.";
  next();
});

app.use("/api", apiRoutes);
app.use("/", pageRoutes);

// Local development only (Vercel uses api/index.js export)
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Mivora Studio running at http://localhost:${PORT}`);
  });
}

module.exports = app;
