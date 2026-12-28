(() => {
  const params = new URLSearchParams(window.location.search);
  const projectId = params.get("id");
  const fallbackRealm = params.get("realm") === "creative" ? "creative" : "dev";

  const { escapeHtml } = window.CrazyWizBlogs;
  const { renderBlockHtml, enhanceBlocks } = window.CrazyWizRich;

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

  let activeProject = null;
  let activeChapterIdx = 0;

  const parseYouTubeId = (url) => {
    if (!url) return null;
    const m = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
    );
    return m ? m[1] : null;
  };

  const renderVideoHtml = (videoUrl) => {
    if (!videoUrl) return "";
    const ytId = parseYouTubeId(videoUrl);
    if (ytId) {
      return `<div class="lesson-video"><iframe src="https://www.youtube.com/embed/${ytId}" title="Lesson video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`;
    }
    return `<div class="lesson-video"><video controls preload="metadata" src="${escapeHtml(videoUrl)}"></video></div>`;
  };

  const renderBlocksHtml = (blocks) => {
    if (!Array.isArray(blocks) || blocks.length === 0) return "";
    return blocks.map((b) => renderBlockHtml(b, "lesson-figure")).join("");
  };

  /**
   * Recursively renders all nested subsections (1.1, 1.1.1, ...) directly
   * inside the same Chapter page with clean anchor IDs for sidebar jumping.
   */
  const renderSubsectionsHtml = (nodes, prefixNums, depth) => {
    if (!Array.isArray(nodes) || nodes.length === 0) return "";
    return nodes
      .map((sub, idx) => {
        const nums = [...prefixNums, idx + 1];
        const label = nums.join(".");
        const anchorId = `sec-${nums.join("-")}`;
        const hTag = depth === 1 ? "h2" : depth === 2 ? "h3" : "h4";
        const videoHtml = renderVideoHtml(sub.videoUrl);
        const blocksHtml = renderBlocksHtml(sub.blocks);
        const childrenHtml = renderSubsectionsHtml(sub.subchapters, nums, depth + 1);

        return `
          <section id="${anchorId}" class="chapter-subsection chapter-subsection--depth-${Math.min(depth, 3)}">
            <${hTag} class="chapter-subsection__heading">
              <span class="chapter-subsection__num">${label}</span>
              ${escapeHtml(sub.title || "Untitled Section")}
            </${hTag}>
            ${videoHtml}
            <div class="chapter-subsection__body">${blocksHtml}</div>
            ${childrenHtml}
          </section>
        `;
      })
      .join("");
  };

  const highlightSidebarItem = (targetKey) => {
    treeEl.querySelectorAll("[data-nav-key]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-nav-key") === targetKey);
    });
  };

  /**
   * Renders a full Chapter page (its own intro + ALL nested subsections).
   * If anchorId is provided, smoothly scrolls straight to that subsection!
   */
  const selectChapter = (cIdx, anchorId = null) => {
    const chapters = (activeProject && activeProject.chapters) || [];
    if (cIdx < 0 || cIdx >= chapters.length) return;

    const changedChapter = cIdx !== activeChapterIdx || !proseEl.innerHTML;
    activeChapterIdx = cIdx;
    const ch = chapters[cIdx];

    if (changedChapter) {
      kickerEl.textContent = `Chapter ${cIdx + 1}`;
      lessonTitleEl.textContent = ch.title || `Chapter ${cIdx + 1}`;

      // Main chapter video
      if (ch.videoUrl) {
        const ytId = parseYouTubeId(ch.videoUrl);
        videoEl.innerHTML = ytId
          ? `<iframe src="https://www.youtube.com/embed/${ytId}" title="Chapter video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
          : `<video controls preload="metadata" src="${escapeHtml(ch.videoUrl)}"></video>`;
        videoEl.hidden = false;
      } else {
        videoEl.innerHTML = "";
        videoEl.hidden = true;
      }

      const introBlocks = renderBlocksHtml(ch.blocks);
      const subsectionsHtml = renderSubsectionsHtml(ch.subchapters, [cIdx + 1], 1);
      proseEl.innerHTML =
        introBlocks || subsectionsHtml
          ? `${introBlocks}${subsectionsHtml}`
          : `<p style="color:#5d7280;">No written notes for this chapter yet.</p>`;

      enhanceBlocks(proseEl);

      prevBtn.textContent =
        cIdx > 0 ? `\u2190 Ch. ${cIdx}: ${chapters[cIdx - 1].title}` : "\u2190 Previous";
      nextBtn.textContent =
        cIdx < chapters.length - 1
          ? `Ch. ${cIdx + 2}: ${chapters[cIdx + 1].title} \u2192`
          : "Next \u2192";
      prevBtn.hidden = cIdx === 0;
      nextBtn.hidden = cIdx >= chapters.length - 1;
    }

    if (anchorId) {
      highlightSidebarItem(anchorId);
      const targetEl = document.getElementById(anchorId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } else {
      highlightSidebarItem(`ch-${cIdx}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  prevBtn.addEventListener("click", () => selectChapter(activeChapterIdx - 1));
  nextBtn.addEventListener("click", () => selectChapter(activeChapterIdx + 1));

  const renderCourse = (project) => {
    activeProject = project;
    const realm = project.realm === "creative" ? "creative" : "dev";
    document.body.setAttribute("data-realm", realm);
    document.title = `${project.title} — Learn | TheCrazyWiz`;

    backLink.href = `learn.html?realm=${realm}`;
    navTitle.textContent = project.title;
    catEl.textContent = project.category || "General";
    titleEl.textContent = project.title;

    const treeHtml = [];

    const walkSubtree = (nodes, cIdx, prefixNums, depth) => {
      (nodes || []).forEach((node, idx) => {
        const nums = [...prefixNums, idx + 1];
        const label = nums.join(".");
        const anchorId = `sec-${nums.join("-")}`;
        const padLeft = 12 + Math.min(depth, 5) * 16;
        treeHtml.push(`
          <button
            type="button"
            class="chapter-item chapter-item--sub"
            style="padding-left:${padLeft}px"
            data-chapter-idx="${cIdx}"
            data-anchor="${anchorId}"
            data-nav-key="${anchorId}"
          >
            <span class="chapter-num">${label}</span>
            <span>${escapeHtml(node.title || "Untitled")}</span>
          </button>
        `);
        if (Array.isArray(node.subchapters) && node.subchapters.length > 0) {
          walkSubtree(node.subchapters, cIdx, nums, depth + 1);
        }
      });
    };

    (project.chapters || []).forEach((ch, cIdx) => {
      treeHtml.push(`
        <button
          type="button"
          class="chapter-item"
          data-chapter-idx="${cIdx}"
          data-nav-key="ch-${cIdx}"
        >
          <span class="chapter-num">${cIdx + 1}.</span>
          <span>${escapeHtml(ch.title || `Chapter ${cIdx + 1}`)}</span>
        </button>
      `);
      if (Array.isArray(ch.subchapters) && ch.subchapters.length > 0) {
        walkSubtree(ch.subchapters, cIdx, [cIdx + 1], 1);
      }
    });

    treeEl.innerHTML = treeHtml.join("");
    treeEl.querySelectorAll("[data-chapter-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cIdx = Number(btn.getAttribute("data-chapter-idx"));
        const anchor = btn.getAttribute("data-anchor") || null;
        selectChapter(cIdx, anchor);
      });
    });

    if ((project.chapters || []).length > 0) {
      activeChapterIdx = -1;
      selectChapter(0);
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
    } catch {}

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
