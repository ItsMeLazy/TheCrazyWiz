const { isAuthenticated } = require("./_lib/auth");
const { getBlogs, saveBlogs } = require("./_lib/store");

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

function sanitizeBlocks(rawBlocks) {
  if (!Array.isArray(rawBlocks)) return [];
  const allowed = new Set(["p", "h2", "h3", "quote", "callout", "code", "image", "list", "divider"]);
  return rawBlocks
    .filter((b) => b && allowed.has(b.type))
    .map((b) => {
      if (b.type === "image") {
        return {
          type: "image",
          url: String(b.url || "").trim(),
          caption: String(b.caption || "").trim(),
        };
      }
      if (b.type === "code") {
        return {
          type: "code",
          lang: String(b.lang || "").trim().slice(0, 40),
          code: String(b.code || b.text || ""),
        };
      }
      if (b.type === "list") {
        const items = Array.isArray(b.items)
          ? b.items
              .map((it) =>
                typeof it === "string"
                  ? { text: it.trim(), html: "" }
                  : {
                      text: String((it && it.text) || "").trim(),
                      html: it && it.html ? String(it.html) : "",
                    }
              )
              .filter((it) => it.text || it.html)
          : [];
        return {
          type: "list",
          ordered: Boolean(b.ordered),
          items,
        };
      }
      if (b.type === "divider") return { type: "divider" };
      return {
        type: b.type,
        text: String(b.text || "").trim(),
        html: b.html ? String(b.html) : "",
      };
    })
    .filter((b) =>
      b.type === "divider" ||
      (b.type === "list"
        ? Array.isArray(b.items) && b.items.length > 0
        : b.text || b.html || b.url || b.code)
    );
}

function sanitizeOverlays(rawOverlays) {
  if (!Array.isArray(rawOverlays)) return [];
  const allowed = new Set(["textbox", "comment", "image"]);
  return rawOverlays
    .filter((o) => o && allowed.has(o.type))
    .map((o, i) => ({
      id: String(o.id || `ov_${i + 1}`),
      type: o.type,
      x: Math.max(0, Math.min(96, Number(o.x) || 10)),
      y: Math.max(0, Number(o.y) || 20),
      width: Math.max(120, Math.min(540, Number(o.width) || 220)),
      style: String(o.style || "note"),
      text: String(o.text || ""),
      url: String(o.url || "").trim(),
      caption: String(o.caption || "").trim(),
    }));
}

function buildPostFields(body) {
  const realm = body.realm === "dev" ? "dev" : "creative";
  const title = String(body.title || "").trim();
  const desc = String(body.desc || "").trim();

  const tags = Array.isArray(body.tags)
    ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
    : String(body.tags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 3);

  const blocks = sanitizeBlocks(body.blocks);
  const overlays = sanitizeOverlays(body.overlays);

  let paragraphs = [];
  if (blocks.length > 0) {
    paragraphs = blocks
      .filter((b) => b.type !== "image" && b.type !== "divider" && b.text)
      .map((b) => {
        if (b.type === "h2") return `## ${b.text}`;
        if (b.type === "quote") return `> ${b.text}`;
        return b.text;
      });
  } else {
    const rawBody = body.body;
    paragraphs = Array.isArray(rawBody)
      ? rawBody.map((p) => String(p).trim()).filter(Boolean)
      : String(rawBody || "")
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean);
  }

  if (paragraphs.length === 0 && desc) {
    paragraphs.push(desc);
  }

  return {
    realm,
    title,
    desc,
    tags: tags.length ? tags : [realm === "dev" ? "Dev" : "Creative"],
    date: formatDate(body.date),
    motif: String(body.motif || (realm === "dev" ? "code" : "palette")),
    imageUrl: String(body.imageUrl || "").trim(),
    body: paragraphs,
    blocks,
    overlays,
  };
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

    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const fields = buildPostFields(body);

    if (!fields.title || !fields.desc) {
      return res.status(400).json({ error: "Title and short description are required." });
    }

    const blogs = await getBlogs();
    const baseSlug = slugify(fields.title) || "post";
    const id = `${fields.realm[0]}-${baseSlug}-${Date.now().toString(36).slice(-4)}`;

    const newPost = {
      id,
      ...fields,
      createdAt: new Date().toISOString(),
    };

    blogs.unshift(newPost);
    await saveBlogs(blogs);

    return res.status(201).json({ ok: true, blog: newPost });
  }

  if (req.method === "PUT") {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const id = (req.query && req.query.id) || "";
    if (!id) return res.status(400).json({ error: "Missing blog id" });

    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const fields = buildPostFields(body);

    if (!fields.title || !fields.desc) {
      return res.status(400).json({ error: "Title and short description are required." });
    }

    const blogs = await getBlogs();
    const idx = blogs.findIndex((b) => b.id === id);
    if (idx === -1) return res.status(404).json({ error: "Blog not found" });

    blogs[idx] = {
      ...blogs[idx],
      ...fields,
      id,
      updatedAt: new Date().toISOString(),
    };

    await saveBlogs(blogs);
    return res.status(200).json({ ok: true, blog: blogs[idx] });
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

  res.setHeader("Allow", "GET, POST, PUT, DELETE");
  return res.status(405).json({ error: "Method not allowed" });
};
