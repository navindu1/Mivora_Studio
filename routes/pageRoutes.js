const express = require("express");
const router = express.Router();
const { getLiveUser, clearSessionCookie, requirePageAuth } = require("../middleware/auth");
const { hasAnyUsers } = require("../config/db");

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
      needsSetup,
    });
  } catch (err) {
    res.status(500).send("Unable to load sign-in page.");
  }
});

// Public Order Tracking Page (No login required)
router.get("/track", (req, res) => {
  res.render("track", { pageTitle: "Track Order" });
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
      user: req.user,
    });
  });
});

module.exports = router;