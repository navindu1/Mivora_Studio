require("dotenv").config();
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");

const { ensureDefaultAdmin } = require("./config/db");
const pageRoutes = require("./routes/pageRoutes");
const apiRoutes = require("./routes/apiRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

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
  const configured = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  const proto = req.protocol || "https";
  const host = req.get("host") || `localhost:${PORT}`;
  const baseUrl = configured || `${proto}://${host}`;
  const cleanPath = req.path === "/" ? "" : req.path;

  res.locals.appBaseUrl = baseUrl;
  res.locals.canonicalUrl = `${baseUrl}${cleanPath}`;
  res.locals.ogImageUrl = `${baseUrl}/images/og-mivora-studio.jpg`;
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