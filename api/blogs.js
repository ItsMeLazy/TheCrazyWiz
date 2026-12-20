const { isAuthenticated } = require("../_lib/auth");
const { getBlogs, saveBlogs } = require("../_lib/store");

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function formatDate(dateStr) {
  if (dateStr && /[a-zA-Z]/.test(dateStr)) return dateStr.trim();
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  }
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    const blogs = await getBlogs();
    const { realm, id } = req.query || {};

    if (id) {
      const post = blogs.find((b) => b.id === id);
      if (!post) return res.status(404).json({ error: "Blog not found" });
      return res.status(200).json({ blog: post });
    }

    const filtered =
      realm === "creative" || realm === "dev"
        ? blogs.filter((b) => b.realm === realm)
        : blogs;

    return res.status(200).json({ blogs: filtered });
  }

  if (req.method === "POST") {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const realm = body.realm === "dev" ? "dev" : "creative";
    const title = String(body.title || "").trim();
    const desc = String(body.desc || "").trim();
    const rawBody = body.body;

    if (!title || !desc) {
      return res.status(400).json({ error: "Title and short description are required." });
    }

    const tags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
      : String(body.tags || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 3);

    const paragraphs = Array.isArray(rawBody)
      ? rawBody.map((p) => String(p).trim()).filter(Boolean)
      : String(rawBody || "")
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean);

    if (paragraphs.length === 0) {
      paragraphs.push(desc);
    }

    const blogs = await getBlogs();
    const baseSlug = slugify(title) || "post";
    const id = `${realm[0]}-${baseSlug}-${Date.now().toString(36).slice(-4)}`;

    const newPost = {
      id,
      realm,
      title,
      desc,
      tags: tags.length ? tags : [realm === "dev" ? "Dev" : "Creative"],
      date: formatDate(body.date),
      motif: String(body.motif || (realm === "dev" ? "code" : "palette")),
      imageUrl: String(body.imageUrl || "").trim(),
      body: paragraphs,
      createdAt: new Date().toISOString(),
    };

    blogs.unshift(newPost);
    await saveBlogs(blogs);

    return res.status(201).json({ ok: true, blog: newPost });
  }

  if (req.method === "DELETE") {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const id = (req.query && req.query.id) || "";
    if (!id) return res.status(400).json({ error: "Missing blog id" });

    const blogs = await getBlogs();
    const next = blogs.filter((b) => b.id !== id);
    if (next.length === blogs.length) {
      return res.status(404).json({ error: "Blog not found" });
    }
    await saveBlogs(next);
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", "GET, POST, DELETE");
  return res.status(405).json({ error: "Method not allowed" });
};
