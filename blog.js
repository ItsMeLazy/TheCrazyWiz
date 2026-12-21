(() => {
  const params = new URLSearchParams(window.location.search);
  const postId = params.get("id");
  const fallbackRealm = params.get("realm") === "dev" ? "dev" : "creative";

  const { renderVisual, escapeHtml } = window.CrazyWizBlogs;

  const backTop = document.getElementById("back-to-blogs");
  const backBottom = document.getElementById("bottom-back-btn");
  const copyBtn = document.getElementById("copy-link-btn");
  const canvasEl = document.getElementById("article-canvas");
  const shellEl = document.getElementById("article-shell");
  const overlaysEl = document.getElementById("article-overlays");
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

  const renderContent = (post) => {
    if (Array.isArray(post.blocks) && post.blocks.length > 0) {
      return post.blocks
        .map((block) => {
          if (block.type === "h2") {
            return `<h2>${escapeHtml(block.text)}</h2>`;
          }
          if (block.type === "quote") {
            return `<blockquote>${escapeHtml(block.text)}</blockquote>`;
          }
          if (block.type === "image" && block.url) {
            const cap = block.caption
              ? `<figcaption>${escapeHtml(block.caption)}</figcaption>`
              : "";
            return `<figure class="article-figure"><img src="${escapeHtml(block.url)}" alt="${escapeHtml(block.caption || "Blog diagram")}" loading="lazy" />${cap}</figure>`;
          }
          return `<p>${escapeHtml(block.text)}</p>`;
        })
        .join("");
    }

    const blocks = Array.isArray(post.body)
      ? post.body
      : String(post.body || "")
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

  const renderOverlays = (overlays) => {
    if (!overlaysEl) return;
    overlaysEl.innerHTML = "";
    if (!Array.isArray(overlays) || overlays.length === 0) return;

    let commentNum = 0;
    overlays.forEach((ov) => {
      const item = document.createElement("div");
      item.className = "live-overlay";
      item.style.left = `${ov.x}%`;
      item.style.top = `${Math.round(ov.y)}px`;
      if (ov.type !== "comment") {
        item.style.width = `${ov.width || 220}px`;
      }

      if (ov.type === "textbox" && ov.text) {
        item.innerHTML = `<div class="live-textbox live-textbox--${escapeHtml(ov.style || "note")}">${escapeHtml(ov.text)}</div>`;
      } else if (ov.type === "comment" && ov.text) {
        commentNum += 1;
        const wrap = document.createElement("div");
        wrap.className = "live-comment";
        wrap.innerHTML = `
          <button type="button" class="live-comment__pin" title="Toggle comment">${commentNum}</button>
          <div class="live-comment__bubble">${escapeHtml(ov.text)}</div>
        `;
        wrap.querySelector(".live-comment__pin").addEventListener("click", () => {
          wrap.classList.toggle("is-collapsed");
        });
        item.appendChild(wrap);
      } else if (ov.type === "image" && ov.url) {
        item.innerHTML = `<div class="live-float-image"><img src="${escapeHtml(ov.url)}" alt="" loading="lazy" /></div>`;
      } else {
        return;
      }

      overlaysEl.appendChild(item);
    });
  };

  const estimateReadTime = (post) => {
    const text =
      Array.isArray(post.blocks) && post.blocks.length > 0
        ? post.blocks.map((b) => b.text || "").join(" ")
        : Array.isArray(post.body)
          ? post.body.join(" ")
          : String(post.body || "");
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(1, Math.round(words / 180));
    return `${mins} min read`;
  };

  const showMissing = () => {
    if (canvasEl) canvasEl.hidden = true;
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
    if (readTimeEl) readTimeEl.textContent = estimateReadTime(post);

    if (coverEl) {
      coverEl.innerHTML = renderVisual(post);
      coverEl.hidden = false;
    }

    if (proseEl) {
      proseEl.innerHTML = renderContent(post);
    }

    renderOverlays(post.overlays);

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
