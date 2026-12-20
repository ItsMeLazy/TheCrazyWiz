(() => {
  const loginPanel = document.getElementById("login-panel");
  const dashboard = document.getElementById("dashboard");
  const logoutBtn = document.getElementById("logout-btn");
  const storageBadge = document.getElementById("storage-badge");
  const defaultPwHint = document.getElementById("default-pw-hint");
  const ephemeralWarning = document.getElementById("ephemeral-warning");

  const loginForm = document.getElementById("login-form");
  const loginPassword = document.getElementById("login-password");
  const loginStatus = document.getElementById("login-status");

  const publishForm = document.getElementById("publish-form");
  const publishBtn = document.getElementById("publish-btn");
  const publishStatus = document.getElementById("publish-status");

  const blogsTbody = document.getElementById("admin-blogs-tbody");
  const blogsCount = document.getElementById("blogs-count");
  const subsTbody = document.getElementById("admin-subs-tbody");
  const subsCount = document.getElementById("subs-count");

  let cachedSubscribers = [];

  const esc = (s) =>
    String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const loadBlogs = async () => {
    const res = await fetch("/api/blogs");
    if (!res.ok) return;
    const { blogs = [] } = await res.json();
    blogsCount.textContent = String(blogs.length);

    blogsTbody.innerHTML = blogs
      .map(
        (b) => `
        <tr>
          <td><span class="tag">${esc(b.realm)}</span></td>
          <td><a href="blog.html?id=${encodeURIComponent(b.id)}&realm=${encodeURIComponent(b.realm)}" target="_blank">${esc(b.title)}</a></td>
          <td>${(b.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</td>
          <td>${esc(b.date)}</td>
          <td><button type="button" class="danger" data-delete-id="${esc(b.id)}">Delete</button></td>
        </tr>
      `
      )
      .join("");

    blogsTbody.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-delete-id");
        if (!confirm("Delete this blog post?")) return;
        const delRes = await fetch(`/api/blogs?id=${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (delRes.ok) loadBlogs();
      });
    });
  };

  const loadSubscribers = async () => {
    const res = await fetch("/api/newsletter");
    if (!res.ok) return;
    const { subscribers = [] } = await res.json();
    cachedSubscribers = subscribers;
    subsCount.textContent = String(subscribers.length);

    if (subscribers.length === 0) {
      subsTbody.innerHTML = `<tr><td colspan="3" style="color:#8b9bb0;">No newsletter registrations yet.</td></tr>`;
      return;
    }

    subsTbody.innerHTML = subscribers
      .map(
        (s) => `
        <tr>
          <td>${esc(s.email)}</td>
          <td><span class="tag">${esc(s.source || "hero")}</span></td>
          <td>${esc(new Date(s.createdAt).toLocaleString())}</td>
        </tr>
      `
      )
      .join("");
  };

  const showDashboard = async () => {
    loginPanel.hidden = true;
    dashboard.hidden = false;
    logoutBtn.hidden = false;
    await Promise.all([loadBlogs(), loadSubscribers()]);
  };

  const showLogin = () => {
    dashboard.hidden = true;
    logoutBtn.hidden = true;
    loginPanel.hidden = false;
  };

  const checkSession = async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (storageBadge) storageBadge.textContent = `Storage: ${data.storageMode || "unknown"}`;
      if (defaultPwHint) defaultPwHint.hidden = !data.usingDefaultPassword;
      if (ephemeralWarning) ephemeralWarning.hidden = data.storageMode !== "ephemeral";

      if (data.authenticated) {
        await showDashboard();
      } else {
        showLogin();
      }
    } catch {
      if (storageBadge) storageBadge.textContent = "Storage: API unreachable";
      showLogin();
    }
  };

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginStatus.className = "status";
    loginStatus.textContent = "Signing in...";

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: loginPassword.value }),
    });

    if (!res.ok) {
      loginStatus.className = "status err";
      loginStatus.textContent = "Invalid password.";
      return;
    }

    loginPassword.value = "";
    loginStatus.textContent = "";
    await showDashboard();
  });

  logoutBtn.addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    showLogin();
  });

  publishForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    publishBtn.disabled = true;
    publishStatus.className = "status";
    publishStatus.textContent = "Publishing...";

    const payload = {
      realm: document.getElementById("blog-realm").value,
      date: document.getElementById("blog-date").value,
      title: document.getElementById("blog-title").value.trim(),
      desc: document.getElementById("blog-desc").value.trim(),
      tags: document.getElementById("blog-tags").value,
      motif: document.getElementById("blog-motif").value,
      imageUrl: document.getElementById("blog-image").value.trim(),
      body: document.getElementById("blog-body").value,
    };

    try {
      const res = await fetch("/api/blogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to publish");

      publishForm.reset();
      publishStatus.className = "status ok";
      publishStatus.innerHTML = `Published! <a href="blog.html?id=${encodeURIComponent(data.blog.id)}&realm=${encodeURIComponent(data.blog.realm)}" target="_blank">Open article &rarr;</a>`;
      await loadBlogs();
    } catch (err) {
      publishStatus.className = "status err";
      publishStatus.textContent = err.message || "Error publishing blog.";
    } finally {
      publishBtn.disabled = false;
    }
  });

  document.getElementById("refresh-blogs-btn").addEventListener("click", loadBlogs);
  document.getElementById("refresh-subs-btn").addEventListener("click", loadSubscribers);
  document.getElementById("copy-subs-btn").addEventListener("click", async (e) => {
    const emails = cachedSubscribers.map((s) => s.email).join(", ");
    if (!emails) return;
    await navigator.clipboard.writeText(emails);
    e.target.textContent = "Copied!";
    setTimeout(() => {
      e.target.textContent = "Copy All Emails";
    }, 1500);
  });

  checkSession();
})();
