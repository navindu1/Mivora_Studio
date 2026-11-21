require("dotenv").config();
const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");

const { ensureDefaultAdmin } = require("./config/db");
const apiRoutes = require("./routes/apiRoutes");
const pageRoutes = require("./routes/pageRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

// View engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

// Routes
app.use("/api", apiRoutes);
app.use("/", pageRoutes);

// Multer / Global Error Handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Request failed" });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).send("404 - Page Not Found");
});

// Boot Server
(async () => {
  try {
    await ensureDefaultAdmin();
    app.listen(PORT, () => {
      console.log(`Mivora Studio running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to connect to MySQL. Check your .env credentials and schema.sql:", err.message);
    process.exit(1);
  }
})();