(() => {
  const params = new URLSearchParams(window.location.search);
  const realm = params.get("realm") === "creative" ? "creative" : "dev";

  const { makeThumb, escapeHtml } = window.CrazyWizBlogs;

  document.body.setAttribute("data-realm", realm);
  document.title =
    realm === "creative" ? "Creative Learn — TheCrazyWiz" : "Dev Learn — TheCrazyWiz";

  // Wire navbar links to current realm
  const navMenu = document.getElementById("learn-nav-menu");
  if (navMenu) {
    navMenu.querySelectorAll("[data-nav]").forEach((a) => {
      const key = a.getAttribute("data-nav");
      if (key === "blogs") a.href = `blogs.html?realm=${realm}`;
      else if (key === "learn") a.href = `learn.html?realm=${realm}`;
      else a.href = `realm.html?realm=${realm}&section=${key}`;
    });
  }

  const badgeEl = document.getElementById("learn-badge");
  const switchEl = document.getElementById("learn-switch");
  const subtitleEl = document.getElementById("learn-subtitle");
  const sectionsEl = document.getElementById("learn-sections");

  if (realm === "creative") {
    badgeEl.textContent = "Creative Realm";
    switchEl.textContent = "Switch to Dev Learn \u2192";
    switchEl.href = "learn.html?realm=dev";
    subtitleEl.textContent =
      "Step-by-step creative lessons on color, character design, and whimsical motion.";
  } else {
    badgeEl.textContent = "Dev Workshop";
    switchEl.textContent = "Switch to Creative Learn \u2192";
    switchEl.href = "learn.html?realm=creative";
    subtitleEl.textContent =
      "Guided coding lessons, SVG tricks, and hands-on web walkthroughs.";
  }

  const countLessons = (project) => {
    const chs = Array.isArray(project.chapters) ? project.chapters : [];
    const subs = chs.reduce(
      (sum, ch) => sum + (Array.isArray(ch.subchapters) ? ch.subchapters.length : 0),
      0
    );
    return chs.length + subs;
  };

  const renderCardBg = (project) => {
    if (project.coverUrl && (/^https?:\/\//i.test(project.coverUrl) || project.coverUrl.startsWith("/"))) {
      return `<img src="${escapeHtml(project.coverUrl)}" alt="" loading="lazy" />`;
    }
    return makeThumb(project.realm || realm, project.motif || (realm === "dev" ? "code" : "palette"));
  };

  const renderSections = (projects) => {
    if (!projects.length) {
      sectionsEl.innerHTML = `<div class="learn-empty">No lessons published in this realm yet — check back soon!</div>`;
      return;
    }

    // Group projects by category while preserving order
    const groups = new Map();
    projects.forEach((p) => {
      const cat = (p.category || "General").trim() || "General";
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(p);
    });

    sectionsEl.innerHTML = Array.from(groups.entries())
      .map(([category, items]) => {
        const cardsHtml = items
          .map((proj) => {
            const lessonCount = countLessons(proj);
            const href = `course.html?id=${encodeURIComponent(proj.id)}&realm=${encodeURIComponent(proj.realm || realm)}`;
            return `
              <a href="${href}" class="topic-course-card">
                <div class="topic-course-card__bg" aria-hidden="true">${renderCardBg(proj)}</div>
                <div class="topic-course-card__footer">
                  <span class="topic-course-card__name">${escapeHtml(proj.title)}</span>
                  <span class="topic-course-card__meta">${lessonCount} ${lessonCount === 1 ? "lesson" : "lessons"}</span>
                </div>
              </a>
            `;
          })
          .join("");

        return `
          <section class="learn-category" aria-label="${escapeHtml(category)}">
            <div class="learn-category__head">
              <h2 class="learn-category__title">${escapeHtml(category)}</h2>
              <span class="learn-category__count">${items.length} ${items.length === 1 ? "topic" : "topics"}</span>
            </div>
            <div class="learn-grid">${cardsHtml}</div>
          </section>
        `;
      })
      .join("");
  };

  const load = async () => {
    let projects = [];
    try {
      const res = await fetch(`/api/learn?realm=${encodeURIComponent(realm)}`);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.projects)) projects = json.projects;
      }
    } catch {
      // Fallback to static seed JSON
    }

    if (projects.length === 0) {
      try {
        const seedRes = await fetch("data/default-learn.json");
        if (seedRes.ok) {
          const all = await seedRes.json();
          projects = all.filter((p) => p.realm === realm);
        }
      } catch {
        projects = [];
      }
    }

    renderSections(projects);
  };

  load();
})();
