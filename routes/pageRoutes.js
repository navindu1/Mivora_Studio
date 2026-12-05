const express = require("express");
const router = express.Router();
const { getLiveUser, clearSessionCookie, requirePageAuth } = require("../middleware/auth");
const { hasAnyUsers } = require("../config/db");
const { loadHub } = require("../lib/hub");
const hubIcons = require("../public/js/hub-icons.js");

const PAGES = [
  { route: "/",          id: "dash", title: "Overview",  view: "pages/dashboard", script: "dashboard" },
  { route: "/inventory", id: "inv",  title: "Inventory", view: "pages/inventory", script: "inventory" },
  { route: "/orders",    id: "ord",  title: "Orders",    view: "pages/orders",    script: "orders" },
  { route: "/finance",   id: "fin",  title: "Finance",   view: "pages/finance",   script: "finance",  adminOnly: true },
  { route: "/customers", id: "cus",  title: "Customers", view: "pages/customers", script: "customers" },
  { route: "/suppliers", id: "sup",  title: "Suppliers", view: "pages/suppliers", script: "suppliers" },
  { route: "/planner",   id: "pln",  title: "Planner",   view: "pages/planner",   script: "planner" },
  { route: "/analytics", id: "ana",  title: "Analytics", view: "pages/analytics", script: "analytics" },
  { route: "/settings",  id: "set",  title: "Settings",  view: "pages/settings",  script: "settings", adminOnly: true },
];

router.get("/login", async (req, res) => {
  try {
    const user = await getLiveUser(req);
    if (user) return res.redirect("/");
    if (req.cookies?.mv_session) clearSessionCookie(req, res);
    const needsSetup = !(await hasAnyUsers());
    res.render("login", {
      pageTitle: needsSetup ? "Create Studio Admin" : "Sign In",
      ogTitle: "Mivora Studio – Luxury Apparel Operations & Atelier",
      ogDescription: "Wear Your Aura. Manage bespoke apparel inventory, live orders, studio analytics, and client fulfillment with Mivora Studio.",
      needsSetup,
    });
  } catch (err) {
    res.status(500).send("Unable to load sign-in page.");
  }
});

// Public Order Tracking Page (No login required)
router.get("/track", (req, res) => {
  res.render("track", {
    pageTitle: "Track Your Order",
    ogTitle: "Track Your Order – Mivora Couture Atelier",
    ogDescription: "Follow every handcrafted step of your Mivora garment from our studio atelier to your doorstep with live courier updates.",
  });
});

// Public Link Hub — managed from Settings → Link Hub
router.get("/links", async (req, res) => {
  try {
    const { settings, links } = await loadHub({ onlyActive: true });
    res.set("Cache-Control", "no-cache");
    res.render("links", {
      pageTitle: settings.title,
      ogTitle: `${settings.title} – Links`,
      ogDescription: settings.bio || settings.tagline || "",
      hub: settings,
      links,
      iconSvg: hubIcons.svg,
    });
  } catch (err) {
    console.error("Link hub error:", err.message);
    res.status(500).send("Unable to load links.");
  }
});

PAGES.forEach((p) => {
  router.get(p.route, requirePageAuth, (req, res) => {
    if (p.adminOnly && req.user.role !== "admin") {
      return res.redirect("/");
    }
    res.render(p.view, {
      activePage: p.id,
      pageTitle: p.title,
      pageScript: p.script,
      ogTitle: `${p.title} · Mivora Studio – Luxury Apparel Atelier`,
      ogDescription: "Real-time luxury apparel inventory, active order tracking, Recharts executive summary, and atelier finance by Mivora Studio.",
      user: req.user,
    });
  });
});

module.exports = router;