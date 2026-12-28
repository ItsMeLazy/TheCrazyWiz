const fs = require("fs");
const path = require("path");

const DEFAULT_BLOGS_PATH = path.join(process.cwd(), "data", "default-blogs.json");
const DEFAULT_LEARN_PATH = path.join(process.cwd(), "data", "default-learn.json");
const TMP_DIR = "/tmp/thecrazywiz-data";

function getStorageMode() {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "blob";
  if (process.env.VERCEL) return "ephemeral";
  return "local";
}

function readSeedBlogs() {
  try {
    return require("../../data/default-blogs.json");
  } catch {
    try {
      return JSON.parse(fs.readFileSync(DEFAULT_BLOGS_PATH, "utf8"));
    } catch {
      return [];
    }
  }
}

function localFilePath(name) {
  const dir = process.env.VERCEL ? TMP_DIR : path.join(process.cwd(), "data");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name);
}

async function readJsonFromBlob(pathname) {
  const { list } = require("@vercel/blob");
  const { blobs } = await list({ prefix: pathname, limit: 5 });
  const match = blobs.find((b) => b.pathname === pathname) || blobs[0];
  if (!match) return null;
  const res = await fetch(match.url, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

async function writeJsonToBlob(pathname, data) {
  const { put } = require("@vercel/blob");
  await put(pathname, JSON.stringify(data, null, 2), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
  });
}

async function getBlogs() {
  if (getStorageMode() === "blob") {
    try {
      const fromBlob = await readJsonFromBlob("thecrazywiz/blogs.json");
      if (Array.isArray(fromBlob)) return fromBlob;
    } catch {
      // Fall through to seed
    }
    return readSeedBlogs();
  }

  const file = localFilePath("blogs.json");
  if (fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Ignore corrupt local file
    }
  }
  return readSeedBlogs();
}

async function saveBlogs(blogs) {
  if (getStorageMode() === "blob") {
    await writeJsonToBlob("thecrazywiz/blogs.json", blogs);
    return;
  }
  const file = localFilePath("blogs.json");
  fs.writeFileSync(file, JSON.stringify(blogs, null, 2), "utf8");
}

async function getSubscribers() {
  if (getStorageMode() === "blob") {
    try {
      const fromBlob = await readJsonFromBlob("thecrazywiz/subscribers.json");
      if (Array.isArray(fromBlob)) return fromBlob;
    } catch {
      return [];
    }
    return [];
  }

  const file = localFilePath("subscribers.json");
  if (fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return [];
    }
  }
  return [];
}

async function saveSubscribers(subscribers) {
  if (getStorageMode() === "blob") {
    await writeJsonToBlob("thecrazywiz/subscribers.json", subscribers);
    return;
  }
  const file = localFilePath("subscribers.json");
  fs.writeFileSync(file, JSON.stringify(subscribers, null, 2), "utf8");
}

function readSeedLearn() {
  try {
    return require("../../data/default-learn.json");
  } catch {
    try {
      return JSON.parse(fs.readFileSync(DEFAULT_LEARN_PATH, "utf8"));
    } catch {
      return [];
    }
  }
}

async function getLearnProjects() {
  if (getStorageMode() === "blob") {
    try {
      const fromBlob = await readJsonFromBlob("thecrazywiz/learn.json");
      if (Array.isArray(fromBlob)) return fromBlob;
    } catch {
      // Fall through to seed
    }
    return readSeedLearn();
  }

  const file = localFilePath("learn.json");
  if (fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Ignore corrupt local file
    }
  }
  return readSeedLearn();
}

async function saveLearnProjects(projects) {
  if (getStorageMode() === "blob") {
    await writeJsonToBlob("thecrazywiz/learn.json", projects);
    return;
  }
  const file = localFilePath("learn.json");
  fs.writeFileSync(file, JSON.stringify(projects, null, 2), "utf8");
}

module.exports = {
  getStorageMode,
  getBlogs,
  saveBlogs,
  getSubscribers,
  saveSubscribers,
  getLearnProjects,
  saveLearnProjects,
};
