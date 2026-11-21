const multer = require("multer");
const path = require("path");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const BUCKET = "products";

const supabase =
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      })
    : null;

const uploadProductImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 }, // 4MB (safe under Vercel 4.5MB limit)
  fileFilter: (req, file, cb) => {
    const ok = /^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.mimetype);
    cb(ok ? null : new Error("Only JPG, PNG, WebP, or GIF images are allowed"), ok);
  },
});

async function uploadToSupabase(file) {
  if (!file) return null;
  if (!supabase) throw new Error("Supabase Storage env vars (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are missing");

  const ext = (path.extname(file.originalname) || ".jpg").toLowerCase();
  const filename = `prod-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;

  const { error } = await supabase.storage.from(BUCKET).upload(filename, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
  });
  if (error) throw new Error("Image upload failed: " + error.message);

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename);
  return data.publicUrl;
}

async function deleteFromSupabase(publicUrl) {
  if (!supabase || !publicUrl) return;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;
  const filePath = decodeURIComponent(publicUrl.slice(idx + marker.length));
  await supabase.storage.from(BUCKET).remove([filePath]).catch(() => {});
}

module.exports = { uploadProductImage, uploadToSupabase, deleteFromSupabase };