const { isAuthenticated } = require("../_lib/auth");
const { getSubscribers, saveSubscribers } = require("../_lib/store");

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const subscribers = await getSubscribers();
    return res.status(200).json({ subscribers });
  }

  if (req.method === "POST") {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const email = String(body.email || "").trim().toLowerCase();
    const source = String(body.source || "hero").slice(0, 32);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }

    const subscribers = await getSubscribers();
    const exists = subscribers.some((item) => item.email === email);
    if (!exists) {
      subscribers.unshift({
        email,
        source,
        createdAt: new Date().toISOString(),
      });
      await saveSubscribers(subscribers);
    }

    return res.status(200).json({ ok: true, alreadySubscribed: exists });
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed" });
};
