const { checkPassword, setSessionCookie } = require("../_lib/auth");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const password = body.password || "";

  if (!checkPassword(password)) {
    return res.status(401).json({ error: "Invalid password" });
  }

  setSessionCookie(res);
  return res.status(200).json({ ok: true });
};
