const crypto = require("crypto");
const { pool } = require("../config/db");

const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString("hex");
const SECRET = () => (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) || RUNTIME_FALLBACK_SECRET;

function isHttpsReq(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  return Boolean(req.secure || proto === "https");
}

function cookieOptions(req) {
  const secure = isHttpsReq(req);
  const embedMode = process.env.EMBED_COOKIES === "1";
  const opts = {
    httpOnly: true,
    sameSite: secure && embedMode ? "none" : "lax",
    secure,
    path: "/",
    maxAge: 1000 * 60 * 60 * 24 * 30,
  };
  if (secure && embedMode) opts.partitioned = true;
  return opts;
}

function clearSessionCookie(req, res) {
  const opts = cookieOptions(req);
  delete opts.maxAge;
  res.clearCookie("mv_session", opts);
}

function signToken(user) {
  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac("sha256", SECRET()).update(encoded).digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function getUserFromReq(req) {
  return verifyToken(req.cookies?.mv_session);
}

async function getLiveUser(req) {
  const tokenUser = getUserFromReq(req);
  if (!tokenUser || !tokenUser.id) return null;

  const { rows } = await pool.query(
    "SELECT id, name, email, role FROM users WHERE id = $1 AND active = TRUE LIMIT 1",
    [tokenUser.id]
  );
  return rows[0] || null;
}

function verifySameOriginOrHeader(req) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return true;
  if (req.headers["x-requested-with"]) return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

async function requirePageAuth(req, res, next) {
  try {
    const user = await getLiveUser(req);
    if (!user) {
      clearSessionCookie(req, res);
      return res.redirect("/login");
    }
    req.user = user;
    return next();
  } catch {
    return res.redirect("/login");
  }
}

async function requireApiAuth(req, res, next) {
  try {
    if (!verifySameOriginOrHeader(req)) {
      return res.status(403).json({ error: "Cross-origin request blocked" });
    }
    const user = await getLiveUser(req);
    if (!user) {
      clearSessionCookie(req, res);
      return res.status(401).json({ error: "Session expired or access revoked" });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(500).json({ error: "Authentication check failed" });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin permission required" });
  }
  return next();
}

module.exports = {
  signToken,
  verifyToken,
  cookieOptions,
  clearSessionCookie,
  getUserFromReq,
  getLiveUser,
  requirePageAuth,
  requireApiAuth,
  requireAdmin,
};
