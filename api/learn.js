const { isAuthenticated } = require("./_lib/auth");
const { getLearnProjects, saveLearnProjects } = require("./_lib/store");

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function sanitizeBlocks(rawBlocks) {
  if (!Array.isArray(rawBlocks)) return [];
  const allowed = new Set(["p", "h2", "h3", "quote", "callout", "code", "image", "list"]);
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
      return {
        type: b.type,
        text: String(b.text || "").trim(),
        html: b.html ? String(b.html) : "",
      };
    })
    .filter((b) =>
      b.type === "list"
        ? Array.isArray(b.items) && b.items.length > 0
        : b.text || b.html || b.url || b.code
    );
}

function sanitizeChapters(rawChapters, prefix = "ch", depth = 0) {
  if (!Array.isArray(rawChapters) || depth > 8) return [];
  return rawChapters.map((ch, idx) => {
    const id = String((ch && ch.id) || `${prefix}-${idx + 1}`);
    return {
      id,
      title: String((ch && ch.title) || "Untitled Lesson").trim() || "Untitled Lesson",
      videoUrl: String((ch && ch.videoUrl) || "").trim(),
      blocks: sanitizeBlocks(ch && ch.blocks),
      subchapters: sanitizeChapters(ch && ch.subchapters, `${id}-sub`, depth + 1),
    };
  });
}

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    const projects = await getLearnProjects();
    const { realm, id } = req.query || {};

    if (id) {
      const project = projects.find((p) => p.id === id);
      if (!project) return res.status(404).json({ error: "Project not found" });
      return res.status(200).json({ project });
    }

    const filtered =
      realm === "creative" || realm === "dev"
        ? projects.filter((p) => p.realm === realm)
        : projects;

    return res.status(200).json({ projects: filtered });
  }

  if (req.method === "POST") {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

    const realm = body.realm === "creative" ? "creative" : "dev";
    const title = String(body.title || "").trim();
    const category = String(body.category || "").trim() || "General";

    if (!title) {
      return res.status(400).json({ error: "Topic / project name is required." });
    }

    const projects = await getLearnProjects();
    const slug = slugify(title) || "topic";
    const id = `l-${realm}-${slug}-${Date.now().toString(36).slice(-4)}`;

    const chapters = sanitizeChapters(body.chapters);
    if (chapters.length === 0) {
      chapters.push({
        id: "ch-1",
        title: "Introduction",
        videoUrl: "",
        blocks: [{ type: "p", text: "" }],
        subchapters: [],
      });
    }

    const newProject = {
      id,
      realm,
      title,
      category,
      coverUrl: String(body.coverUrl || "").trim(),
      motif: String(body.motif || (realm === "dev" ? "code" : "palette")),
      chapters,
      createdAt: new Date().toISOString(),
    };

    projects.unshift(newProject);
    await saveLearnProjects(projects);

    return res.status(201).json({ ok: true, project: newProject });
  }

  if (req.method === "PUT") {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const id = (req.query && req.query.id) || "";
    if (!id) return res.status(400).json({ error: "Missing project id" });

    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

    const projects = await getLearnProjects();
    const idx = projects.findIndex((p) => p.id === id);
    if (idx === -1) return res.status(404).json({ error: "Project not found" });

    const existing = projects[idx];
    const next = {
      ...existing,
      realm: body.realm === "creative" || body.realm === "dev" ? body.realm : existing.realm,
      title: String(body.title || existing.title).trim() || existing.title,
      category: String(body.category || existing.category).trim() || existing.category,
      coverUrl:
        body.coverUrl !== undefined ? String(body.coverUrl).trim() : existing.coverUrl,
      motif: body.motif ? String(body.motif) : existing.motif,
      chapters: Array.isArray(body.chapters)
        ? sanitizeChapters(body.chapters)
        : existing.chapters,
      updatedAt: new Date().toISOString(),
    };

    projects[idx] = next;
    await saveLearnProjects(projects);
    return res.status(200).json({ ok: true, project: next });
  }

  if (req.method === "DELETE") {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const id = (req.query && req.query.id) || "";
    if (!id) return res.status(400).json({ error: "Missing project id" });

    const projects = await getLearnProjects();
    const next = projects.filter((p) => p.id !== id);
    if (next.length === projects.length) {
      return res.status(404).json({ error: "Project not found" });
    }
    await saveLearnProjects(next);
    return res.status(200).json({ ok: true });
  }

  res.setHeader("Allow", "GET, POST, PUT, DELETE");
  return res.status(405).json({ error: "Method not allowed" });
};
