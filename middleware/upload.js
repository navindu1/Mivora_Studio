const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { createClient } = require("@supabase/supabase-js");

const BUCKET = "products";
const LOCAL_UPLOAD_DIR = path.resolve(__dirname, "..", "public", "uploads", "products");
const LOCAL_URL_PREFIX = "/uploads/products/";
const ALLOWED_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif"]);

const supabase =
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      })
    : null;

const uploadProductImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/i.test(file.mimetype);
    cb(ok ? null : new Error("Only image files (JPG, PNG, WebP, HEIC) are allowed"), ok);
  },
});

async function uploadToSupabase(file) {
  if (!file) return null;

  const rawExt = (path.extname(file.originalname) || ".jpg").toLowerCase();
  const ext = ALLOWED_EXTS.has(rawExt) ? rawExt : ".jpg";
  const filename = `prod-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;

  if (!supabase) {
    fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
    const dest = path.resolve(LOCAL_UPLOAD_DIR, filename);
    if (!dest.startsWith(LOCAL_UPLOAD_DIR + path.sep)) {
      throw new Error("Invalid upload destination");
    }
    await fs.promises.writeFile(dest, file.buffer);
    return `${LOCAL_URL_PREFIX}${filename}`;
  }

  const { error } = await supabase.storage.from(BUCKET).upload(filename, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
  });
  if (error) throw new Error("Image upload failed: " + error.message);

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename);
  return data.publicUrl;
}

async function deleteFromSupabase(publicUrl) {
  if (!publicUrl) return;

  if (publicUrl.startsWith(LOCAL_URL_PREFIX)) {
    const relName = path.basename(publicUrl.slice(LOCAL_URL_PREFIX.length));
    const target = path.resolve(LOCAL_UPLOAD_DIR, relName);
    if (target.startsWith(LOCAL_UPLOAD_DIR + path.sep)) {
      await fs.promises.unlink(target).catch(() => {});
    }
    return;
  }

  if (!supabase) return;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;
  const filePath = decodeURIComponent(publicUrl.slice(idx + marker.length));
  await supabase.storage.from(BUCKET).remove([filePath]).catch(() => {});
}

module.exports = { uploadProductImage, uploadToSupabase, deleteFromSupabase };