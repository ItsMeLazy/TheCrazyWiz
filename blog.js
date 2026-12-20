(() => {
  const params = new URLSearchParams(window.location.search);
  const postId = params.get("id");
  const fallbackRealm = params.get("realm") === "dev" ? "dev" : "creative";

  const { renderVisual, escapeHtml } = window.CrazyWizBlogs;

  const backTop = document.getElementById("back-to-blogs");
  const backBottom = document.getElementById("bottom-back-btn");
  const copyBtn = document.getElementById("copy-link-btn");
  const shellEl = document.getElementById("article-shell");
  const missingEl = document.getElementById("article-missing");
  const badgeEl = document.getElementById("article-realm-badge");
  const titleEl = document.getElementById("article-title");
  const subtitleEl = document.getElementById("article-subtitle");
  const dateEl = document.getElementById("article-date");
  const readTimeEl = document.getElementById("article-read-time");
  const coverEl = document.getElementById("article-cover");
  const proseEl = document.getElementById("article-prose");
  const tagsEl = document.getElementById("article-tags");
  const moreSection = document.getElementById("article-more");
  const moreGrid = document.getElementById("article-more-grid");

  const renderProse = (body) => {
    const blocks = Array.isArray(body)
      ? body
      : String(body || "")
          .split(/\n\s*\n/)
          .map((b) => b.trim())
          .filter(Boolean);

    return blocks
      .map((block) => {
        if (block.startsWith("## ")) {
          return `<h2>${escapeHtml(block.slice(3))}</h2>`;
        }
        if (block.startsWith("> ")) {
          return `<blockquote>${escapeHtml(block.slice(2))}</blockquote>`;
        }
        return `<p>${escapeHtml(block)}</p>`;
      })
      .join("");
  };

  const estimateReadTime = (body) => {
    const text = Array.isArray(body) ? body.join(" ") : String(body || "");
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(1, Math.round(words / 180));
    return `${mins} min read`;
  };

  const showMissing = () => {
    if (shellEl) shellEl.hidden = true;
    if (missingEl) missingEl.hidden = false;
  };

  const renderPost = (post, allRealmPosts) => {
    const realm = post.realm === "dev" ? "dev" : "creative";
    document.body.setAttribute("data-realm", realm);
    document.title = `${post.title} — TheCrazyWiz`;

    const backHref = `blogs.html?realm=${realm}`;
    if (backTop) backTop.href = backHref;
    if (backBottom) backBottom.href = backHref;

    if (badgeEl) {
      badgeEl.textContent = realm === "dev" ? "Dev Workshop" : "Creative Realm";
    }
    if (titleEl) titleEl.textContent = post.title;
    if (subtitleEl) subtitleEl.textContent = post.desc || "";
    if (dateEl) dateEl.textContent = post.date || "";
    if (readTimeEl) readTimeEl.textContent = estimateReadTime(post.body);

    if (coverEl) {
      coverEl.innerHTML = renderVisual(post);
      coverEl.hidden = false;
    }

    if (proseEl) {
      proseEl.innerHTML = renderProse(post.body);
    }

    if (tagsEl) {
      const tags = Array.isArray(post.tags) ? post.tags.slice(0, 3) : [];
      tagsEl.innerHTML = tags
        .map(
          (tag) =>
            `<a href="blogs.html?realm=${realm}&tag=${encodeURIComponent(tag)}" class="article-tag">${escapeHtml(tag)}</a>`
        )
        .join("");
    }

    const related = allRealmPosts.filter((p) => p.id !== post.id).slice(0, 2);
    if (moreSection && moreGrid && related.length > 0) {
      moreGrid.innerHTML = related
        .map(
          (item) => `
          <a href="blog.html?id=${encodeURIComponent(item.id)}&realm=${realm}" class="more-card">
            <span class="more-card__title">${escapeHtml(item.title)}</span>
            <span class="more-card__date">${escapeHtml(item.date)}</span>
          </a>
        `
        )
        .join("");
      moreSection.hidden = false;
    }
  };

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        copyBtn.textContent = "Copied!";
        setTimeout(() => {
          copyBtn.textContent = "Copy Link";
        }, 1800);
      } catch {
        copyBtn.textContent = "Copy Link";
      }
    });
  }

  const load = async () => {
    if (!postId) {
      showMissing();
      return;
    }

    let posts = [];
    try {
      const res = await fetch("/api/blogs");
      if (res.ok) {
        const json = await res.json();
        posts = Array.isArray(json.blogs) ? json.blogs : [];
      }
    } catch {
      // Fallback to local seed JSON if served statically without API
    }

    if (posts.length === 0) {
      try {
        const seedRes = await fetch("data/default-blogs.json");
        if (seedRes.ok) {
          posts = await seedRes.json();
        }
      } catch {
        posts = [];
      }
    }

    const post = posts.find((p) => p.id === postId);
    if (!post) {
      document.body.setAttribute("data-realm", fallbackRealm);
      showMissing();
      return;
    }

    const sameRealm = posts.filter((p) => p.realm === post.realm);
    renderPost(post, sameRealm);
  };

  load();
})();
