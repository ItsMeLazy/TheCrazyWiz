(() => {
  const params = new URLSearchParams(window.location.search);
  const projectId = params.get("id");
  const fallbackRealm = params.get("realm") === "creative" ? "creative" : "dev";

  const { escapeHtml } = window.CrazyWizBlogs;

  const backLink = document.getElementById("back-to-learn");
  const navTitle = document.getElementById("course-nav-title");
  const catEl = document.getElementById("course-category");
  const titleEl = document.getElementById("course-title");
  const treeEl = document.getElementById("chapter-tree");
  const lessonShell = document.getElementById("lesson-shell");
  const missingEl = document.getElementById("course-missing");
  const kickerEl = document.getElementById("lesson-kicker");
  const lessonTitleEl = document.getElementById("lesson-title");
  const videoEl = document.getElementById("lesson-video");
  const proseEl = document.getElementById("lesson-prose");
  const prevBtn = document.getElementById("prev-lesson-btn");
  const nextBtn = document.getElementById("next-lesson-btn");

  let flatLessons = [];
  let currentIndex = 0;

  const parseYouTubeId = (url) => {
    if (!url) return null;
    const m = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
    );
    return m ? m[1] : null;
  };

  const renderVideo = (videoUrl) => {
    if (!videoUrl) {
      videoEl.innerHTML = "";
      videoEl.hidden = true;
      return;
    }
    const ytId = parseYouTubeId(videoUrl);
    if (ytId) {
      videoEl.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytId}" title="Lesson video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      videoEl.hidden = false;
      return;
    }
    videoEl.innerHTML = `<video controls preload="metadata" src="${escapeHtml(videoUrl)}"></video>`;
    videoEl.hidden = false;
  };

  const renderBlocks = (blocks) => {
    if (!Array.isArray(blocks) || blocks.length === 0) {
      return `<p style="color:#5d7280;">No written notes for this chapter yet.</p>`;
    }
    return blocks
      .map((b) => {
        if (b.type === "h2") return `<h2>${escapeHtml(b.text)}</h2>`;
        if (b.type === "quote") return `<blockquote>${escapeHtml(b.text)}</blockquote>`;
        if (b.type === "image" && b.url) {
          const cap = b.caption ? `<figcaption>${escapeHtml(b.caption)}</figcaption>` : "";
          return `<figure class="lesson-figure"><img src="${escapeHtml(b.url)}" alt="${escapeHtml(b.caption || "Lesson visual")}" loading="lazy" />${cap}</figure>`;
        }
        return `<p>${escapeHtml(b.text)}</p>`;
      })
      .join("");
  };

  const selectLesson = (idx) => {
    if (idx < 0 || idx >= flatLessons.length) return;
    currentIndex = idx;
    const item = flatLessons[idx];

    kickerEl.textContent = item.kicker;
    lessonTitleEl.textContent = item.lesson.title;
    renderVideo(item.lesson.videoUrl);
    proseEl.innerHTML = renderBlocks(item.lesson.blocks);

    treeEl.querySelectorAll("[data-flat-idx]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.getAttribute("data-flat-idx")) === idx);
    });

    prevBtn.hidden = idx === 0;
    nextBtn.hidden = idx >= flatLessons.length - 1;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  prevBtn.addEventListener("click", () => selectLesson(currentIndex - 1));
  nextBtn.addEventListener("click", () => selectLesson(currentIndex + 1));

  const renderCourse = (project) => {
    const realm = project.realm === "creative" ? "creative" : "dev";
    document.body.setAttribute("data-realm", realm);
    document.title = `${project.title} — Learn | TheCrazyWiz`;

    backLink.href = `learn.html?realm=${realm}`;
    navTitle.textContent = project.title;
    catEl.textContent = project.category || "General";
    titleEl.textContent = project.title;

    flatLessons = [];
    const treeHtml = [];

    (project.chapters || []).forEach((ch, cIdx) => {
      const chFlatIdx = flatLessons.length;
      flatLessons.push({ kicker: `Chapter ${cIdx + 1}`, lesson: ch });
      treeHtml.push(`
        <button type="button" class="chapter-item" data-flat-idx="${chFlatIdx}">
          <span class="chapter-num">${cIdx + 1}.</span>
          <span>${escapeHtml(ch.title)}</span>
        </button>
      `);

      (ch.subchapters || []).forEach((sub, sIdx) => {
        const subFlatIdx = flatLessons.length;
        flatLessons.push({
          kicker: `Chapter ${cIdx + 1}.${sIdx + 1} · ${ch.title}`,
          lesson: sub,
        });
        treeHtml.push(`
          <button type="button" class="chapter-item chapter-item--sub" data-flat-idx="${subFlatIdx}">
            <span class="chapter-num">${cIdx + 1}.${sIdx + 1}</span>
            <span>${escapeHtml(sub.title)}</span>
          </button>
        `);
      });
    });

    treeEl.innerHTML = treeHtml.join("");
    treeEl.querySelectorAll("[data-flat-idx]").forEach((btn) => {
      btn.addEventListener("click", () =>
        selectLesson(Number(btn.getAttribute("data-flat-idx")))
      );
    });

    if (flatLessons.length > 0) {
      selectLesson(0);
    } else {
      lessonTitleEl.textContent = "No chapters yet";
      proseEl.innerHTML = `<p>Check back soon for lessons in this topic!</p>`;
    }
  };

  const load = async () => {
    if (!projectId) {
      lessonShell.hidden = true;
      missingEl.hidden = false;
      return;
    }

    let project = null;
    try {
      const res = await fetch(`/api/learn?id=${encodeURIComponent(projectId)}`);
      if (res.ok) {
        const json = await res.json();
        project = json.project || null;
      }
    } catch {
      // Fallback to seed JSON
    }

    if (!project) {
      try {
        const seedRes = await fetch("data/default-learn.json");
        if (seedRes.ok) {
          const all = await seedRes.json();
          project = all.find((p) => p.id === projectId) || null;
        }
      } catch {
        project = null;
      }
    }

    if (!project) {
      document.body.setAttribute("data-realm", fallbackRealm);
      lessonShell.hidden = true;
      missingEl.hidden = false;
      return;
    }

    renderCourse(project);
  };

  load();
})();
