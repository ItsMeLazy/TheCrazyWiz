"""
Local development server mirroring Vercel static routes + /api/* endpoints
(Used for local full-stack testing when Node/Vercel CLI isn't installed locally).
"""
import hashlib
import hmac
import http.cookies
import json
import os
import re
import time
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ROOT, "data")
SEED_BLOGS = os.path.join(DATA_DIR, "default-blogs.json")
LOCAL_BLOGS = os.path.join(DATA_DIR, "blogs.json")
LOCAL_SUBS = os.path.join(DATA_DIR, "subscribers.json")

ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "crazywiz-dev")
SESSION_SECRET = os.environ.get("SESSION_SECRET", f"cw-secret-{ADMIN_PASSWORD}").encode()
COOKIE_NAME = "cw_admin_session"


def read_json(path, fallback):
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return fallback


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def get_blogs():
    if os.path.exists(LOCAL_BLOGS):
        return read_json(LOCAL_BLOGS, [])
    return read_json(SEED_BLOGS, [])


def get_subs():
    return read_json(LOCAL_SUBS, [])


def sign_token():
    payload = f"admin.{int(time.time()) + 7 * 86400}"
    sig = hmac.new(SESSION_SECRET, payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}.{sig}"


def verify_token(token):
    if not token or token.count(".") != 2:
        return False
    role, exp_str, sig = token.split(".")
    payload = f"{role}.{exp_str}"
    expected = hmac.new(SESSION_SECRET, payload.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return False
    try:
        return int(exp_str) > int(time.time())
    except ValueError:
        return False


class Handler(SimpleHTTPRequestHandler):
    def is_authed(self):
        raw = self.headers.get("Cookie", "")
        jar = http.cookies.SimpleCookie()
        jar.load(raw)
        morsel = jar.get(COOKIE_NAME)
        return verify_token(morsel.value) if morsel else False

    def send_json(self, status, data, extra_headers=None):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def read_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return {}

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/api/auth/me":
            return self.send_json(200, {
                "authenticated": self.is_authed(),
                "storageMode": "local",
                "usingDefaultPassword": "ADMIN_PASSWORD" not in os.environ,
            })

        if path == "/api/newsletter":
            if not self.is_authed():
                return self.send_json(401, {"error": "Unauthorized"})
            return self.send_json(200, {"subscribers": get_subs()})

        if path == "/api/blogs":
            blogs = get_blogs()
            if "id" in qs:
                match = next((b for b in blogs if b.get("id") == qs["id"][0]), None)
                if not match:
                    return self.send_json(404, {"error": "Blog not found"})
                return self.send_json(200, {"blog": match})
            if "realm" in qs and qs["realm"][0] in ("creative", "dev"):
                blogs = [b for b in blogs if b.get("realm") == qs["realm"][0]]
            return self.send_json(200, {"blogs": blogs})

        # Clean URL rewrites matching vercel.json
        rewrites = {"/dev": "/dev.html", "/blogs": "/blogs.html", "/blog": "/blog.html"}
        if path in rewrites:
            self.path = rewrites[path] + (f"?{parsed.query}" if parsed.query else "")

        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        body = self.read_body()

        if path == "/api/auth/login":
            if hmac.compare_digest(str(body.get("password", "")), ADMIN_PASSWORD):
                token = sign_token()
                cookie = f"{COOKIE_NAME}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800"
                return self.send_json(200, {"ok": True}, {"Set-Cookie": cookie})
            return self.send_json(401, {"error": "Invalid password"})

        if path == "/api/auth/logout":
            cookie = f"{COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
            return self.send_json(200, {"ok": True}, {"Set-Cookie": cookie})

        if path == "/api/newsletter":
            email = str(body.get("email", "")).strip().lower()
            source = str(body.get("source", "hero"))[:32]
            if not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
                return self.send_json(400, {"error": "Please enter a valid email address."})
            subs = get_subs()
            exists = any(s.get("email") == email for s in subs)
            if not exists:
                subs.insert(0, {
                    "email": email,
                    "source": source,
                    "createdAt": datetime.utcnow().isoformat() + "Z",
                })
                write_json(LOCAL_SUBS, subs)
            return self.send_json(200, {"ok": True, "alreadySubscribed": exists})

        if path == "/api/blogs":
            if not self.is_authed():
                return self.send_json(401, {"error": "Unauthorized"})
            realm = "dev" if body.get("realm") == "dev" else "creative"
            title = str(body.get("title", "")).strip()
            desc = str(body.get("desc", "")).strip()
            if not title or not desc:
                return self.send_json(400, {"error": "Title and short description are required."})
            raw_tags = body.get("tags", "")
            tags = [t.strip() for t in (raw_tags if isinstance(raw_tags, list) else str(raw_tags).split(",")) if t.strip()][:3]
            raw_body = body.get("body", "")
            paragraphs = [p.strip() for p in re.split(r"\n\s*\n", str(raw_body)) if p.strip()] or [desc]
            date_in = str(body.get("date", "")).strip()
            try:
                date_fmt = datetime.strptime(date_in, "%Y-%m-%d").strftime("%b %d, %Y") if date_in else datetime.now().strftime("%b %d, %Y")
            except ValueError:
                date_fmt = date_in or datetime.now().strftime("%b %d, %Y")

            slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:48] or "post"
            post_id = f"{realm[0]}-{slug}-{int(time.time()) % 10000}"
            new_post = {
                "id": post_id,
                "realm": realm,
                "title": title,
                "desc": desc,
                "tags": tags or [realm.title()],
                "date": date_fmt,
                "motif": str(body.get("motif") or ("code" if realm == "dev" else "palette")),
                "imageUrl": str(body.get("imageUrl", "")).strip(),
                "body": paragraphs,
                "createdAt": datetime.utcnow().isoformat() + "Z",
            }
            blogs = get_blogs()
            blogs.insert(0, new_post)
            write_json(LOCAL_BLOGS, blogs)
            return self.send_json(201, {"ok": True, "blog": new_post})

        return self.send_json(404, {"error": "Not found"})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)
        if parsed.path == "/api/blogs":
            if not self.is_authed():
                return self.send_json(401, {"error": "Unauthorized"})
            post_id = qs.get("id", [""])[0]
            blogs = get_blogs()
            next_blogs = [b for b in blogs if b.get("id") != post_id]
            if len(next_blogs) == len(blogs):
                return self.send_json(404, {"error": "Blog not found"})
            write_json(LOCAL_BLOGS, next_blogs)
            return self.send_json(200, {"ok": True})
        return self.send_json(404, {"error": "Not found"})


if __name__ == "__main__":
    os.chdir(ROOT)
    server = ThreadingHTTPServer(("127.0.0.1", 8765), Handler)
    print("Serving TheCrazyWiz full-stack dev server on http://127.0.0.1:8765")
    server.serve_forever()
