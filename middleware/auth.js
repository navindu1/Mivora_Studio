const crypto = require("crypto");
const { pool } = require("../config/db");

const SECRET = () => process.env.JWT_SECRET || "mivora-fallback-secret";

function signToken(user) {
  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", SECRET()).update(encoded).digest("base64url");
  if (sig !== expected) return null;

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

// Verify session user still exists, is active, and has current DB role/name
async function getLiveUser(req) {
  const tokenUser = getUserFromReq(req);
  if (!tokenUser || !tokenUser.id) return null;

  const [rows] = await pool.query(
    "SELECT id, name, email, role FROM users WHERE id = ? AND active = 1 LIMIT 1",
    [tokenUser.id]
  );
  return rows[0] || null;
}

async function requirePageAuth(req, res, next) {
  try {
    const user = await getLiveUser(req);
    if (!user) {
      res.clearCookie("mv_session");
      return res.redirect("/login");
    }
    req.user = user;
    return next();
  } catch (err) {
    return res.redirect("/login");
  }
}

async function requireApiAuth(req, res, next) {
  try {
    const user = await getLiveUser(req);
    if (!user) {
      res.clearCookie("mv_session");
      return res.status(401).json({ error: "Session expired or access revoked" });
    }
    req.user = user;
    return next();
  } catch (err) {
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
  getUserFromReq,
  getLiveUser,
  requirePageAuth,
  requireApiAuth,
  requireAdmin,
};