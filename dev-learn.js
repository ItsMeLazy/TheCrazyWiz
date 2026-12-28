/* Learn Page Customizer & Recursive Live Chapter/Sub-Chapter Studio inside /admin */
window.CrazyWizLearnAdmin = (() => {
  const { makeThumb, escapeHtml } = window.CrazyWizBlogs;
  const { sanitizeRichHtml } = window.CrazyWizRich;

  const CODE_LANGS = [
    ["javascript", "JavaScript"],
    ["typescript", "TypeScript"],
    ["html", "HTML"],
    ["css", "CSS"],
    ["python", "Python"],
    ["json", "JSON"],
    ["bash", "Bash"],
    ["sql", "SQL"],
    ["plaintext", "Plain Text"],
  ];

  const learnCount = document.getElementById("learn-count");
  const overviewEl = document.getElementById("learn-overview");
  const editorEl = document.getElementById("learn-editor");
  const sectionsEl = document.getElementById("learn-admin-sections");
  const createForm = document.getElementById("learn-create-form");
  const catSelect = document.getElementById("learn-new-cat-select");
  const catCustomWrap = document.getElementById("learn-new-cat-custom-wrap");
  const catCustomInput = document.getElementById("learn-new-cat-custom");
  const newCoverInput = document.getElementById("learn-new-cover");
  const publishStatus = document.getElementById("publish-status");

  const projTitleInput = document.getElementById("learn-edit-proj-title");
  const projCatInput = document.getElementById("learn-edit-proj-cat");
  const viewLiveLink = document.getElementById("learn-view-live");
  const saveBtn = document.getElementById("learn-save-btn");
  const sidebarTree = document.getElementById("learn-sidebar-tree");
  const lessonKicker = document.getElementById("learn-lesson-kicker");
  const lessonTitle = document.getElementById("learn-lesson-title");
  const videoPreview = document.getElementById("learn-video-preview");
  const videoUrlInput = document.getElementById("learn-video-url");
  const videoClearBtn = document.getElementById("learn-video-clear-btn");
  const lessonBlocksEl = document.getElementById("learn-lesson-blocks");
  const mediaInput = document.getElementById("learn-media-input");

  let projects = [];
  let activeProject = null;
  let activePath = [0]; // Recursive index path e.g. [0], [0, 1], [0, 1, 0]
  let pendingMediaCb = null;

  const showToast = (html, isError = false) => {
    if (!publishStatus) return;
    publishStatus.innerHTML = html;
    publishStatus.className = isError ? "studio-toast err" : "studio-toast";
    publishStatus.hidden = false;
  };

  const parseYouTubeId = (url) => {
    if (!url) return null;
    const m = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
    );
    return m ? m[1] : null;
  };

  const uploadMedia = async (file) => {
    const dataBase64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    showToast(`Uploading ${escapeHtml(file.name)}...`);
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type || "image/png",
        dataBase64,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Upload failed");
    publishStatus.hidden = true;
    return json.url;
  };

  const pickMedia = (accept, onUrl) => {
    pendingMediaCb = onUrl;
    mediaInput.accept = accept;
    mediaInput.value = "";
    mediaInput.click();
  };

  mediaInput.addEventListener("change", async () => {
    const file = mediaInput.files && mediaInput.files[0];
    if (!file || !pendingMediaCb) return;
    const cb = pendingMediaCb;
    pendingMediaCb = null;
    try {
      const url = await uploadMedia(file);
      cb(url);
    } catch (err) {
      showToast(err.message || "Could not upload file.", true);
    }
  });

  // Recursive tree helpers
  const countNodes = (list) =>
    (list || []).reduce((acc, item) => acc + 1 + countNodes(item.subchapters), 0);

  const getNodeByPath = (pathArr) => {
    if (!activeProject || !Array.isArray(activeProject.chapters)) return null;
    let list = activeProject.chapters;
    let node = null;
    for (let i = 0; i < pathArr.length; i++) {
      node = list && list[pathArr[i]];
      if (!node) return null;
      list = node.subchapters || [];
    }
    return node;
  };

  const getParentListByPath = (pathArr) => {
    if (pathArr.length <= 1) return activeProject.chapters;
    const parent = getNodeByPath(pathArr.slice(0, -1));
    if (!parent) return null;
    if (!Array.isArray(parent.subchapters)) parent.subchapters = [];
    return parent.subchapters;
  };

  const pathEquals = (a, b) =>
    a.length === b.length && a.every((v, idx) => v === b[idx]);

  const formatPathLabel = (pathArr) => pathArr.map((i) => i + 1).join(".");

  // =========================================================================
  // Overview: Categories Dropdown + Grouped Project Cards
  // =========================================================================
  const populateCategoryOptions = () => {
    const existing = Array.from(
      new Set(projects.map((p) => (p.category || "General").trim()).filter(Boolean))
    );
    if (existing.length === 0) existing.push("General");

    catSelect.innerHTML = [
      ...existing.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`),
      `<option value="__new__">+ Create new category...</option>`,
    ].join("");
    catCustomWrap.hidden = catSelect.value !== "__new__";
  };

  const renderOverview = () => {
    learnCount.textContent = String(projects.length);
    populateCategoryOptions();

    if (projects.length === 0) {
      sectionsEl.innerHTML = `<p style="color:#5d7280;">No Learn projects yet. Click <strong>+ New Project</strong> to create your first topic!</p>`;
      return;
    }

    const groups = new Map();
    projects.forEach((p) => {
      const key = `${p.realm === "creative" ? "Creative" : "Dev"} \u00b7 ${p.category || "General"}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    });

    sectionsEl.innerHTML = Array.from(groups.entries())
      .map(([groupTitle, list]) => {
        const cards = list
          .map((p) => {
            const totalLessons = countNodes(p.chapters);
            const bg =
              p.coverUrl && (/^https?:\/\//i.test(p.coverUrl) || p.coverUrl.startsWith("/"))
                ? `<img src="${escapeHtml(p.coverUrl)}" alt="" />`
                : makeThumb(p.realm, p.motif || (p.realm === "dev" ? "code" : "palette"));
            return `
              <div class="learn-admin-card" data-open-proj="${escapeHtml(p.id)}" role="button" tabindex="0">
                <div class="learn-admin-card__bg" aria-hidden="true">${bg}</div>
                <button type="button" class="learn-admin-card__del" data-del-proj="${escapeHtml(p.id)}" title="Delete project">&times;</button>
                <div class="learn-admin-card__foot">
                  <span class="learn-admin-card__name">${escapeHtml(p.title)}</span>
                  <span class="learn-admin-card__meta">${totalLessons} ${totalLessons === 1 ? "lesson" : "lessons"} \u00b7 click to edit</span>
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <div>
            <h3 class="learn-admin-cat-title">${escapeHtml(groupTitle)}</h3>
            <div class="learn-admin-grid">${cards}</div>
          </div>
        `;
      })
      .join("");

    sectionsEl.querySelectorAll("[data-del-proj]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-del-proj");
        if (!confirm("Delete this Learn project and all its chapters?")) return;
        const res = await fetch(`/api/learn?id=${encodeURIComponent(id)}`, { method: "DELETE" });
        if (res.ok) await refresh();
      });
    });

    sectionsEl.querySelectorAll("[data-open-proj]").forEach((card) => {
      const open = () => {
        const proj = projects.find((p) => p.id === card.getAttribute("data-open-proj"));
        if (proj) openProjectEditor(proj);
      };
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  };

  // =========================================================================
  // Live Recursive Chapter & Sub-Chapter Editor
  // =========================================================================
  const renderVideoPreview = (url) => {
    if (!url) {
      videoPreview.innerHTML = "";
      videoPreview.hidden = true;
      videoClearBtn.hidden = true;
      return;
    }
    videoClearBtn.hidden = false;
    const ytId = parseYouTubeId(url);
    if (ytId) {
      videoPreview.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytId}" title="Video preview" allowfullscreen></iframe>`;
    } else {
      videoPreview.innerHTML = `<video controls preload="metadata" src="${escapeHtml(url)}"></video>`;
    }
    videoPreview.hidden = false;
  };

  const renderTreeNodes = (nodes, parentPath) => {
    (nodes || []).forEach((node, idx) => {
      const myPath = [...parentPath, idx];
      const depth = myPath.length - 1;
      const isActive = pathEquals(myPath, activePath);
      const numLabel = formatPathLabel(myPath);

      const row = document.createElement("div");
      row.className = `learn-tree-row${depth > 0 ? " learn-tree-row--sub" : ""}${isActive ? " is-active" : ""}`;
      if (depth > 0) {
        row.style.marginLeft = `${Math.min(depth, 5) * 14}px`;
      }
      row.innerHTML = `
        <button type="button" class="learn-tree-select" data-sel-node>${numLabel}. ${escapeHtml(node.title || "Untitled")}</button>
        <button type="button" class="learn-tree-mini" data-add-child title="Add nested sub-chapter">+</button>
        <button type="button" class="learn-tree-mini learn-tree-mini--del" data-del-node title="Delete">&times;</button>
      `;

      row.querySelector("[data-sel-node]").addEventListener("click", () => {
        activePath = myPath;
        renderLessonEditor();
      });

      // EVERY chapter AND sub-chapter has a + button to add a nested child!
      row.querySelector("[data-add-child]").addEventListener("click", (e) => {
        e.stopPropagation();
        if (!Array.isArray(node.subchapters)) node.subchapters = [];
        const nextNum = `${numLabel}.${node.subchapters.length + 1}`;
        node.subchapters.push({
          id: `sub-${Date.now().toString(36)}`,
          title: `Section ${nextNum}`,
          videoUrl: "",
          blocks: [{ type: "p", text: "", html: "" }],
          subchapters: [],
        });
        activePath = [...myPath, node.subchapters.length - 1];
        renderLessonEditor(true);
      });

      row.querySelector("[data-del-node]").addEventListener("click", (e) => {
        e.stopPropagation();
        const parentList = getParentListByPath(myPath);
        if (!parentList) return;
        if (myPath.length === 1 && parentList.length <= 1) return;
        parentList.splice(idx, 1);
        activePath =
          myPath.length > 1 ? myPath.slice(0, -1) : [Math.max(0, idx - 1)];
        renderLessonEditor();
      });

      sidebarTree.appendChild(row);
      if (Array.isArray(node.subchapters) && node.subchapters.length > 0) {
        renderTreeNodes(node.subchapters, myPath);
      }
    });
  };

  const renderSidebarTree = () => {
    if (!activeProject) return;
    sidebarTree.innerHTML = "";
    renderTreeNodes(activeProject.chapters || [], []);
  };

  const renderLessonBlocks = (lesson, focusIdx = -1) => {
    if (!Array.isArray(lesson.blocks) || lesson.blocks.length === 0) {
      lesson.blocks = [{ type: "p", text: "", html: "" }];
    }
    lessonBlocksEl.innerHTML = "";

    lesson.blocks.forEach((block, index) => {
      const wrap = document.createElement("div");
      wrap.className = "editor-block";

      const tools = document.createElement("div");
      tools.className = "editor-block__tools";
      tools.innerHTML = `
        <button type="button" class="block-mini-btn" data-act="up">&uarr;</button>
        <button type="button" class="block-mini-btn" data-act="down">&darr;</button>
        <button type="button" class="block-mini-btn" data-act="del">&times;</button>
      `;
      tools.querySelector('[data-act="up"]').addEventListener("click", () => {
        if (index === 0) return;
        const [item] = lesson.blocks.splice(index, 1);
        lesson.blocks.splice(index - 1, 0, item);
        renderLessonBlocks(lesson);
      });
      tools.querySelector('[data-act="down"]').addEventListener("click", () => {
        if (index >= lesson.blocks.length - 1) return;
        const [item] = lesson.blocks.splice(index, 1);
        lesson.blocks.splice(index + 1, 0, item);
        renderLessonBlocks(lesson);
      });
      tools.querySelector('[data-act="del"]').addEventListener("click", () => {
        if (lesson.blocks.length === 1) lesson.blocks[0] = { type: "p", text: "", html: "" };
        else lesson.blocks.splice(index, 1);
        renderLessonBlocks(lesson);
      });
      wrap.appendChild(tools);

      if (block.type === "image") {
        const imgBox = document.createElement("div");
        imgBox.className = "editor-block__image-wrap";
        if (block.url) {
          imgBox.innerHTML = `
            <img src="${escapeHtml(block.url)}" alt="" />
            <input type="text" class="editor-block__caption" value="${escapeHtml(block.caption || "")}" placeholder="Add image caption..." />
          `;
          imgBox.querySelector(".editor-block__caption").addEventListener("input", (e) => {
            block.caption = e.target.value;
          });
        } else {
          imgBox.innerHTML = `
            <div class="editor-block__image-empty">
              <span>Add a lesson diagram or image</span>
              <div style="display:flex;gap:8px;">
                <button type="button" class="cover-ctrl-btn" data-up>Upload Image</button>
                <button type="button" class="cover-ctrl-btn" data-url>Paste URL</button>
              </div>
            </div>
          `;
          imgBox.querySelector("[data-up]").addEventListener("click", () => {
            pickMedia("image/*", (url) => {
              block.url = url;
              renderLessonBlocks(lesson);
            });
          });
          imgBox.querySelector("[data-url]").addEventListener("click", () => {
            const u = prompt("Paste image URL (https://...):");
            if (u && u.trim()) {
              block.url = u.trim();
              renderLessonBlocks(lesson);
            }
          });
        }
        wrap.appendChild(imgBox);
      } else if (block.type === "code") {
        const codeBox = document.createElement("div");
        codeBox.className = "editor-block__code";
        const langOptions = CODE_LANGS.map(
          ([val, label]) =>
            `<option value="${val}"${(block.lang || "javascript") === val ? " selected" : ""}>${label}</option>`
        ).join("");
        codeBox.innerHTML = `
          <div class="editor-block__code-bar">
            <select class="editor-code-lang" aria-label="Code language">${langOptions}</select>
            <button type="button" class="editor-code-copy">Copy</button>
          </div>
          <textarea class="editor-code-textarea" placeholder="Paste or type your code snippet here..." spellcheck="false">${escapeHtml(block.code || "")}</textarea>
          <pre class="editor-code-preview"><code class="language-${escapeHtml(block.lang || "javascript")}"></code></pre>
        `;
        const langSel = codeBox.querySelector(".editor-code-lang");
        const ta = codeBox.querySelector(".editor-code-textarea");
        const copyBtn = codeBox.querySelector(".editor-code-copy");
        const previewCode = codeBox.querySelector(".editor-code-preview code");

        const syncHighlight = () => {
          delete previewCode.dataset.highlighted;
          previewCode.className = `language-${block.lang || "javascript"}`;
          previewCode.textContent = block.code || "";
          if (window.hljs) {
            try {
              window.hljs.highlightElement(previewCode);
            } catch {}
          }
        };

        langSel.addEventListener("change", () => {
          block.lang = langSel.value;
          syncHighlight();
        });
        ta.addEventListener("input", () => {
          block.code = ta.value;
          syncHighlight();
        });
        copyBtn.addEventListener("click", async () => {
          await navigator.clipboard.writeText(block.code || "");
          copyBtn.textContent = "Copied!";
          setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
        });
        syncHighlight();
        wrap.appendChild(codeBox);
      } else if (block.type === "callout") {
        const box = document.createElement("div");
        box.className = "editor-block__callout";
        box.innerHTML = `<span class="editor-block__callout-icon" aria-hidden="true">&#10022;</span>`;
        const bodyEl = document.createElement("div");
        bodyEl.className = "editable-field editor-block__callout-body";
        bodyEl.contentEditable = "true";
        bodyEl.dataset.placeholder = "Highlight an important note, tip, or commentary...";
        if (block.html) bodyEl.innerHTML = sanitizeRichHtml(block.html);
        else bodyEl.textContent = block.text || "";

        bodyEl.addEventListener("input", () => {
          block.text = bodyEl.textContent;
          block.html = sanitizeRichHtml(bodyEl.innerHTML);
        });
        box.appendChild(bodyEl);
        wrap.appendChild(box);
        if (index === focusIdx) setTimeout(() => bodyEl.focus(), 0);
      } else {
        const tag =
          block.type === "h2"
            ? "h2"
            : block.type === "h3"
              ? "h3"
              : block.type === "quote"
                ? "blockquote"
                : "p";
        const el = document.createElement(tag);
        el.className = `editable-field editor-block__${block.type}`;
        el.contentEditable = "true";
        if (block.html) el.innerHTML = sanitizeRichHtml(block.html);
        else el.textContent = block.text || "";
        el.dataset.placeholder =
          block.type === "h2"
            ? "Heading..."
            : block.type === "h3"
              ? "Subheading..."
              : block.type === "quote"
                ? "Key takeaway or quote..."
                : "Write lesson notes here... (Press Enter for a new paragraph)";

        el.addEventListener("input", () => {
          block.text = el.textContent;
          block.html = sanitizeRichHtml(el.innerHTML);
        });

        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            lesson.blocks.splice(index + 1, 0, { type: "p", text: "", html: "" });
            renderLessonBlocks(lesson, index + 1);
          } else if (e.key === "Backspace" && !el.textContent.trim() && lesson.blocks.length > 1) {
            e.preventDefault();
            lesson.blocks.splice(index, 1);
            renderLessonBlocks(lesson, Math.max(0, index - 1));
          }
        });

        wrap.appendChild(el);
        if (index === focusIdx) setTimeout(() => el.focus(), 0);
      }

      lessonBlocksEl.appendChild(wrap);
    });
  };

  const renderLessonEditor = (focusTitle = false) => {
    renderSidebarTree();
    const lesson = getNodeByPath(activePath);
    if (!lesson) return;

    lessonKicker.textContent = `Chapter ${formatPathLabel(activePath)}`;
    lessonTitle.textContent = lesson.title || "";
    videoUrlInput.value = lesson.videoUrl || "";
    renderVideoPreview(lesson.videoUrl || "");
    renderLessonBlocks(lesson);
    if (focusTitle) setTimeout(() => lessonTitle.focus(), 0);
  };

  const openProjectEditor = (project) => {
    activeProject = JSON.parse(JSON.stringify(project));
    if (!Array.isArray(activeProject.chapters) || activeProject.chapters.length === 0) {
      activeProject.chapters = [
        { id: "ch-1", title: "Introduction", videoUrl: "", blocks: [{ type: "p", text: "", html: "" }], subchapters: [] },
      ];
    }
    activePath = [0];
    document.body.setAttribute("data-realm", activeProject.realm || "dev");

    projTitleInput.value = activeProject.title || "";
    projCatInput.value = activeProject.category || "General";
    viewLiveLink.href = `course.html?id=${encodeURIComponent(activeProject.id)}&realm=${encodeURIComponent(activeProject.realm || "dev")}`;

    overviewEl.hidden = true;
    editorEl.hidden = false;
    renderLessonEditor();
  };

  // =========================================================================
  // Wire UI Events
  // =========================================================================
  lessonTitle.addEventListener("input", () => {
    const lesson = getNodeByPath(activePath);
    if (!lesson) return;
    lesson.title = lessonTitle.textContent;
    renderSidebarTree();
  });

  videoUrlInput.addEventListener("input", () => {
    const lesson = getNodeByPath(activePath);
    if (!lesson) return;
    lesson.videoUrl = videoUrlInput.value.trim();
    renderVideoPreview(lesson.videoUrl);
  });

  document.getElementById("learn-video-upload-btn").addEventListener("click", () => {
    pickMedia("video/mp4,video/webm", (url) => {
      const lesson = getNodeByPath(activePath);
      if (!lesson) return;
      lesson.videoUrl = url;
      videoUrlInput.value = url;
      renderVideoPreview(url);
    });
  });

  videoClearBtn.addEventListener("click", () => {
    const lesson = getNodeByPath(activePath);
    if (!lesson) return;
    lesson.videoUrl = "";
    videoUrlInput.value = "";
    renderVideoPreview("");
  });

  document.getElementById("add-chapter-btn").addEventListener("click", () => {
    if (!activeProject) return;
    activeProject.chapters.push({
      id: `ch-${Date.now().toString(36)}`,
      title: `Chapter ${activeProject.chapters.length + 1}`,
      videoUrl: "",
      blocks: [{ type: "p", text: "", html: "" }],
      subchapters: [],
    });
    activePath = [activeProject.chapters.length - 1];
    renderLessonEditor(true);
  });

  document.querySelectorAll("[data-learn-add-block]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lesson = getNodeByPath(activePath);
      if (!lesson) return;
      const type = btn.getAttribute("data-learn-add-block");
      if (type === "image") {
        lesson.blocks.push({ type: "image", url: "", caption: "" });
        renderLessonBlocks(lesson);
      } else if (type === "code") {
        lesson.blocks.push({ type: "code", lang: "javascript", code: "" });
        renderLessonBlocks(lesson);
      } else {
        lesson.blocks.push({ type, text: "", html: "" });
        renderLessonBlocks(lesson, lesson.blocks.length - 1);
      }
    });
  });

  document.getElementById("learn-back-btn").addEventListener("click", () => {
    editorEl.hidden = true;
    overviewEl.hidden = false;
    refresh();
  });

  saveBtn.addEventListener("click", async () => {
    if (!activeProject) return;
    activeProject.title = projTitleInput.value.trim() || activeProject.title;
    activeProject.category = projCatInput.value.trim() || "General";

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
    try {
      const res = await fetch(`/api/learn?id=${encodeURIComponent(activeProject.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(activeProject),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save course.");
      const href = `course.html?id=${encodeURIComponent(data.project.id)}&realm=${encodeURIComponent(data.project.realm)}`;
      showToast(`<span>Saved course!</span> <a href="${href}" target="_blank">Open live lessons &rarr;</a>`);
      await refresh(false);
    } catch (err) {
      showToast(err.message || "Error saving course.", true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save Course";
    }
  });

  document.getElementById("learn-new-toggle-btn").addEventListener("click", () => {
    createForm.hidden = !createForm.hidden;
  });

  document.getElementById("learn-create-cancel").addEventListener("click", () => {
    createForm.hidden = true;
  });

  catSelect.addEventListener("change", () => {
    catCustomWrap.hidden = catSelect.value !== "__new__";
    if (!catCustomWrap.hidden) catCustomInput.focus();
  });

  document.getElementById("learn-new-cover-upload").addEventListener("click", () => {
    pickMedia("image/*", (url) => {
      newCoverInput.value = url;
    });
  });

  createForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("learn-new-title").value.trim();
    const realm = document.getElementById("learn-new-realm").value;
    const category =
      catSelect.value === "__new__"
        ? catCustomInput.value.trim() || "General"
        : catSelect.value;
    const motif = document.getElementById("learn-new-motif").value;
    const coverUrl = newCoverInput.value.trim();

    if (!title) return;

    const submitBtn = document.getElementById("learn-create-submit");
    submitBtn.disabled = true;
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, realm, category, motif, coverUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create project.");
      createForm.reset();
      createForm.hidden = true;
      await refresh(false);
      openProjectEditor(data.project);
    } catch (err) {
      showToast(err.message || "Failed to create project.", true);
    } finally {
      submitBtn.disabled = false;
    }
  });

  document.getElementById("learn-refresh-btn").addEventListener("click", () => refresh());

  const refresh = async (renderList = true) => {
    try {
      const res = await fetch("/api/learn");
      if (!res.ok) return;
      const json = await res.json();
      projects = Array.isArray(json.projects) ? json.projects : [];
      if (renderList) renderOverview();
      else learnCount.textContent = String(projects.length);
    } catch {}
  };

  return { refresh };
})();
