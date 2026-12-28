const fs = require("fs");
const path = require("path");
const { isAuthenticated } = require("./_lib/auth");
const { getStorageMode } = require("./_lib/store");

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "video/mp4",
  "video/webm",
]);

function sanitizeName(name) {
  return String(name || "image.png")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!isAuthenticated(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const body =
    typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

  const contentType = String(body.contentType || "image/png").toLowerCase();
  if (!ALLOWED_TYPES.has(contentType)) {
    return res.status(400).json({ error: "Unsupported media type. Use PNG/JPG/WebP/GIF/SVG or MP4/WebM." });
  }

  const base64 = String(body.dataBase64 || "").replace(/^data:[^;]+;base64,/, "");
  if (!base64) {
    return res.status(400).json({ error: "Missing image data." });
  }

  const buffer = Buffer.from(base64, "base64");
  if (buffer.length > 4.2 * 1024 * 1024) {
    return res.status(413).json({ error: "Image must be smaller than 4 MB." });
  }

  const safeName = `${Date.now().toString(36)}-${sanitizeName(body.filename)}`;

  if (getStorageMode() === "blob") {
    const { put } = require("@vercel/blob");
    const uploaded = await put(`thecrazywiz/uploads/${safeName}`, buffer, {
      access: "public",
      contentType,
      addRandomSuffix: true,
    });
    return res.status(200).json({ ok: true, url: uploaded.url });
  }

  const dir = path.join(process.cwd(), "data", "uploads");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, safeName), buffer);
  return res.status(200).json({ ok: true, url: `/data/uploads/${safeName}` });
};
