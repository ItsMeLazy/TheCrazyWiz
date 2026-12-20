(() => {
  const params = new URLSearchParams(window.location.search);
  const realm = params.get("realm") === "dev" ? "dev" : "creative";
  const initialTag = params.get("tag") || "All";

  const { renderVisual, escapeHtml } = window.CrazyWizBlogs;

  document.body.setAttribute("data-realm", realm);
  document.title =
    realm === "dev"
      ? "Dev Blogs — TheCrazyWiz"
      : "Creative Blogs — TheCrazyWiz";

  const REALM_META = {
    creative: {
      badge: "Creative Realm",
      subtitle:
        "Minimal notes on illustration, motion, color studies, and creative rabbit holes.",
      switchLabel: "Switch to Dev Blogs \u2192",
      switchHref: "blogs.html?realm=dev",
      highlightedTopics: ["Illustration", "Color Theory", "Motion", "Storytelling"],
    },
    dev: {
      badge: "Dev Workshop",
      subtitle:
        "Curious builds, playful SVG tricks, frontend experiments, and notes from learning out loud.",
      switchLabel: "Switch to Creative Blogs \u2192",
      switchHref: "blogs.html?realm=creative",
      highlightedTopics: ["SVG Tricks", "CSS", "JavaScript", "Web Deploy"],
    },
  };

  const meta = REALM_META[realm];
  const badgeEl = document.getElementById("realm-badge");
  const subtitleEl = document.getElementById("realm-subtitle");
  const switchEl = document.getElementById("realm-switch");
  const filterBar = document.getElementById("blog-filter-bar");
  const blogListEl = document.getElementById("blog-list");
  const latestEl = document.getElementById("latest-blogs-list");
  const topicsEl = document.getElementById("highlighted-topics-list");
  const searchInput = document.getElementById("blog-search-input");
  const searchClear = document.getElementById("blog-search-clear");
  const resultCountEl = document.getElementById("blog-result-count");
  const resetBtn = document.getElementById("blog-reset-btn");
  const emptyEl = document.getElementById("blog-empty");
  const emptyResetBtn = document.getElementById("blog-empty-reset");

  if (badgeEl) badgeEl.textContent = meta.badge;
  if (subtitleEl) subtitleEl.textContent = meta.subtitle;
  if (switchEl) {
    switchEl.textContent = meta.switchLabel;
    switchEl.href = meta.switchHref;
  }

  let realmPosts = [];
  let activeTag = initialTag;
  let searchQuery = "";

  const articleUrl = (post) =>
    `blog.html?id=${encodeURIComponent(post.id)}&realm=${encodeURIComponent(post.realm || realm)}`;

  const renderFilters = () => {
    if (!filterBar) return;
    const allTags = [
      "All",
      ...Array.from(new Set(realmPosts.flatMap((post) => post.tags || []))),
    ];

    filterBar.innerHTML = allTags
      .map(
        (tag) =>
          `<button type="button" class="filter-chip${tag === activeTag ? " is-active" : ""}" data-filter-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`
      )
      .join("");

    filterBar.querySelectorAll("[data-filter-tag]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTag = btn.getAttribute("data-filter-tag") || "All";
        renderAll();
      });
    });
  };

  const getFilteredPosts = () => {
    const q = searchQuery.trim().toLowerCase();
    return realmPosts.filter((post) => {
      const tags = post.tags || [];
      const matchesTag = activeTag === "All" || tags.includes(activeTag);
      const matchesQuery =
        !q ||
        (post.title || "").toLowerCase().includes(q) ||
        (post.desc || "").toLowerCase().includes(q) ||
        tags.some((t) => t.toLowerCase().includes(q));
      return matchesTag && matchesQuery;
    });
  };

  const renderBlogList = () => {
    if (!blogListEl) return;
    const posts = getFilteredPosts();
    const isFiltered = activeTag !== "All" || searchQuery.trim().length > 0;

    if (resultCountEl) {
      resultCountEl.textContent =
        posts.length === realmPosts.length
          ? `Showing all ${posts.length} posts`
          : `Showing ${posts.length} of ${realmPosts.length} posts`;
    }
    if (resetBtn) resetBtn.hidden = !isFiltered;
    if (searchClear) searchClear.hidden = searchQuery.length === 0;

    if (posts.length === 0) {
      blogListEl.innerHTML = "";
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;

    blogListEl.innerHTML = posts
      .map((post) => {
        const href = articleUrl(post);
        const tags = (post.tags || []).slice(0, 3);
        return `
          <article class="blog-card" data-href="${href}" tabindex="0" role="link" aria-label="Read ${escapeHtml(post.title)}">
            <div class="blog-card__content">
              <h2 class="blog-card__title">${escapeHtml(post.title)}</h2>
              <p class="blog-card__desc">${escapeHtml(post.desc)}</p>
              <div class="blog-card__footer">
                <div class="blog-card__tags">
                  ${tags
                    .map(
                      (tag) =>
                        `<button type="button" class="blog-tag" data-inline-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`
                    )
                    .join("")}
                </div>
                <time class="blog-card__date">${escapeHtml(post.date)}</time>
              </div>
            </div>
            <div class="blog-card__thumb" aria-hidden="true">${renderVisual(post)}</div>
          </article>
        `;
      })
      .join("");

    // Clicking an inline tag filters without leaving the page
    blogListEl.querySelectorAll("[data-inline-tag]").forEach((tagBtn) => {
      tagBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        activeTag = tagBtn.getAttribute("data-inline-tag") || "All";
        renderAll();
      });
    });

    // Clicking the card navigates to the standalone Medium-style article page
    blogListEl.querySelectorAll(".blog-card[data-href]").forEach((card) => {
      const go = () => {
        window.location.href = card.getAttribute("data-href");
      };
      card.addEventListener("click", go);
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          go();
        }
      });
    });
  };

  const renderSidebar = () => {
    if (latestEl) {
      latestEl.innerHTML = realmPosts
        .slice(0, 3)
        .map(
          (post) => `
          <a href="${articleUrl(post)}" class="latest-card" style="text-decoration:none">
            <span class="latest-card__title">${escapeHtml(post.title)}</span>
            <span class="latest-card__date">${escapeHtml(post.date)}</span>
          </a>
        `
        )
        .join("");
    }

    if (topicsEl) {
      const dynamicTopics = Array.from(
        new Set([
          ...meta.highlightedTopics,
          ...realmPosts.flatMap((p) => p.tags || []),
        ])
      ).slice(0, 4);

      topicsEl.innerHTML = dynamicTopics
        .map((topic) => {
          const count = realmPosts.filter((p) =>
            (p.tags || []).includes(topic)
          ).length;
          return `
            <button type="button" class="topic-card${activeTag === topic ? " is-active" : ""}" data-topic="${escapeHtml(topic)}">
              <span class="topic-card__name">${escapeHtml(topic)}</span>
              <span class="topic-card__count">${count} ${count === 1 ? "post" : "posts"}</span>
            </button>
          `;
        })
        .join("");

      topicsEl.querySelectorAll("[data-topic]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const topic = btn.getAttribute("data-topic") || "All";
          activeTag = activeTag === topic ? "All" : topic;
          renderAll();
        });
      });
    }
  };

  const renderAll = () => {
    renderFilters();
    renderBlogList();
    renderSidebar();
  };

  const resetFilters = () => {
    activeTag = "All";
    searchQuery = "";
    if (searchInput) searchInput.value = "";
    renderAll();
  };

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      renderBlogList();
    });
  }

  if (searchClear) {
    searchClear.addEventListener("click", () => {
      searchQuery = "";
      if (searchInput) {
        searchInput.value = "";
        searchInput.focus();
      }
      renderBlogList();
    });
  }

  if (resetBtn) resetBtn.addEventListener("click", resetFilters);
  if (emptyResetBtn) emptyResetBtn.addEventListener("click", resetFilters);

  const toastEl = document.getElementById("soon-toast");
  let toastTimer = null;
  document.querySelectorAll("[data-soon]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      if (!toastEl) return;
      const section = link.getAttribute("data-soon");
      toastEl.textContent = `${meta.badge} \u00b7 ${section} is coming soon!`;
      toastEl.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toastEl.hidden = true;
      }, 2400);
    });
  });

  const loadBlogs = async () => {
    try {
      const res = await fetch(`/api/blogs?realm=${encodeURIComponent(realm)}`);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.blogs)) {
          realmPosts = json.blogs;
          renderAll();
          return;
        }
      }
    } catch {
      // Fallback to static seed JSON if API is unavailable
    }

    try {
      const seedRes = await fetch("data/default-blogs.json");
      if (seedRes.ok) {
        const all = await seedRes.json();
        realmPosts = all.filter((p) => p.realm === realm);
      }
    } catch {
      realmPosts = [];
    }

    renderAll();
  };

  loadBlogs();
})();
