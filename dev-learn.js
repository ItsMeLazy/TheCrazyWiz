/* Learn Page Customizer & Live Chapter/Sub-Chapter Studio inside /admin */
window.CrazyWizLearnAdmin = (() => {
  const { makeThumb, escapeHtml } = window.CrazyWizBlogs;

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
  let activeRef = { cIdx: 0, sIdx: -1 }; // sIdx = -1 means chapter itself; >= 0 means subchapter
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
      const key = `${p.realm === "creative" ? "Creative" : "Dev"} · ${p.category || "General"}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    });

    sectionsEl.innerHTML = Array.from(groups.entries())
      .map(([groupTitle, list]) => {
        const cards = list
          .map((p) => {
            const chCount = (p.chapters || []).length;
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
                  <span class="learn-admin-card__meta">${chCount} ${chCount === 1 ? "chapter" : "chapters"} · click to edit</span>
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
  // Live Chapter & Sub-Chapter Editor
  // =========================================================================
  const getCurrentLesson = () => {
    if (!activeProject || !activeProject.chapters || !activeProject.chapters.length) return null;
    const ch = activeProject.chapters[activeRef.cIdx] || activeProject.chapters[0];
    if (activeRef.sIdx >= 0 && ch.subchapters && ch.subchapters[activeRef.sIdx]) {
      return ch.subchapters[activeRef.sIdx];
    }
    return ch;
  };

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

  const renderSidebarTree = () => {
    if (!activeProject) return;
    sidebarTree.innerHTML = "";

    (activeProject.chapters || []).forEach((ch, cIdx) => {
      const isChActive = activeRef.cIdx === cIdx && activeRef.sIdx === -1;
      const row = document.createElement("div");
      row.className = `learn-tree-row${isChActive ? " is-active" : ""}`;
      row.innerHTML = `
        <button type="button" class="learn-tree-select" data-sel-ch>${cIdx + 1}. ${escapeHtml(ch.title || "Untitled Chapter")}</button>
        <button type="button" class="learn-tree-mini" data-add-sub title="Add sub-chapter">+</button>
        <button type="button" class="learn-tree-mini learn-tree-mini--del" data-del-ch title="Delete chapter">&times;</button>
      `;

      row.querySelector("[data-sel-ch]").addEventListener("click", () => {
        activeRef = { cIdx, sIdx: -1 };
        renderLessonEditor();
      });

      // Clicking + beside an existing chapter creates a new sub-chapter & opens its live page
      row.querySelector("[data-add-sub]").addEventListener("click", (e) => {
        e.stopPropagation();
        if (!Array.isArray(ch.subchapters)) ch.subchapters = [];
        ch.subchapters.push({
          id: `sub-${Date.now().toString(36)}`,
          title: `Sub-chapter ${cIdx + 1}.${ch.subchapters.length + 1}`,
          videoUrl: "",
          blocks: [{ type: "p", text: "" }],
        });
        activeRef = { cIdx, sIdx: ch.subchapters.length - 1 };
        renderLessonEditor(true);
      });

      row.querySelector("[data-del-ch]").addEventListener("click", (e) => {
        e.stopPropagation();
        if (activeProject.chapters.length <= 1) return;
        activeProject.chapters.splice(cIdx, 1);
        activeRef = { cIdx: Math.max(0, cIdx - 1), sIdx: -1 };
        renderLessonEditor();
      });

      sidebarTree.appendChild(row);

      (ch.subchapters || []).forEach((sub, sIdx) => {
        const isSubActive = activeRef.cIdx === cIdx && activeRef.sIdx === sIdx;
        const subRow = document.createElement("div");
        subRow.className = `learn-tree-row learn-tree-row--sub${isSubActive ? " is-active" : ""}`;
        subRow.innerHTML = `
          <button type="button" class="learn-tree-select" data-sel-sub>${cIdx + 1}.${sIdx + 1} ${escapeHtml(sub.title || "Untitled Sub-chapter")}</button>
          <button type="button" class="learn-tree-mini learn-tree-mini--del" data-del-sub title="Delete sub-chapter">&times;</button>
        `;
        subRow.querySelector("[data-sel-sub]").addEventListener("click", () => {
          activeRef = { cIdx, sIdx };
          renderLessonEditor();
        });
        subRow.querySelector("[data-del-sub]").addEventListener("click", (e) => {
          e.stopPropagation();
          ch.subchapters.splice(sIdx, 1);
          activeRef = { cIdx, sIdx: -1 };
          renderLessonEditor();
        });
        sidebarTree.appendChild(subRow);
      });
    });
  };

  const renderLessonBlocks = (lesson, focusIdx = -1) => {
    if (!Array.isArray(lesson.blocks) || lesson.blocks.length === 0) {
      lesson.blocks = [{ type: "p", text: "" }];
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
        if (lesson.blocks.length === 1) lesson.blocks[0] = { type: "p", text: "" };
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
      } else {
        const tag = block.type === "h2" ? "h2" : block.type === "quote" ? "blockquote" : "p";
        const el = document.createElement(tag);
        el.className = `editable-field editor-block__${block.type}`;
        el.contentEditable = "true";
        el.textContent = block.text || "";
        el.dataset.placeholder =
          block.type === "h2"
            ? "Subheading..."
            : block.type === "quote"
              ? "Key takeaway or quote..."
              : "Write lesson notes here... (Press Enter for a new paragraph)";

        el.addEventListener("input", () => {
          block.text = el.textContent;
        });

        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            lesson.blocks.splice(index + 1, 0, { type: "p", text: "" });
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
    const lesson = getCurrentLesson();
    if (!lesson) return;

    lessonKicker.textContent =
      activeRef.sIdx >= 0
        ? `Chapter ${activeRef.cIdx + 1}.${activeRef.sIdx + 1}`
        : `Chapter ${activeRef.cIdx + 1}`;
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
        { id: "ch-1", title: "Introduction", videoUrl: "", blocks: [{ type: "p", text: "" }], subchapters: [] },
      ];
    }
    activeRef = { cIdx: 0, sIdx: -1 };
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
    const lesson = getCurrentLesson();
    if (!lesson) return;
    lesson.title = lessonTitle.textContent;
    renderSidebarTree();
  });

  videoUrlInput.addEventListener("input", () => {
    const lesson = getCurrentLesson();
    if (!lesson) return;
    lesson.videoUrl = videoUrlInput.value.trim();
    renderVideoPreview(lesson.videoUrl);
  });

  document.getElementById("learn-video-upload-btn").addEventListener("click", () => {
    pickMedia("video/mp4,video/webm", (url) => {
      const lesson = getCurrentLesson();
      if (!lesson) return;
      lesson.videoUrl = url;
      videoUrlInput.value = url;
      renderVideoPreview(url);
    });
  });

  videoClearBtn.addEventListener("click", () => {
    const lesson = getCurrentLesson();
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
      blocks: [{ type: "p", text: "" }],
      subchapters: [],
    });
    activeRef = { cIdx: activeProject.chapters.length - 1, sIdx: -1 };
    renderLessonEditor(true);
  });

  document.querySelectorAll("[data-learn-add-block]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lesson = getCurrentLesson();
      if (!lesson) return;
      const type = btn.getAttribute("data-learn-add-block");
      if (type === "image") {
        lesson.blocks.push({ type: "image", url: "", caption: "" });
        renderLessonBlocks(lesson);
      } else {
        lesson.blocks.push({ type, text: "" });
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

  // New Project Creation Form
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
    } catch {
      // Ignore network error
    }
  };

  return { refresh };
})();
