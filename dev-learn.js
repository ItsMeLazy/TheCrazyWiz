/* Learn Page Customizer & Single-Page Chapter + Inline Subsections Studio (/admin) */
window.CrazyWizLearnAdmin = (() => {
  const { makeThumb, escapeHtml } = window.CrazyWizBlogs;
  const { sanitizeRichHtml } = window.CrazyWizRich;
  const hist = () => window.CrazyWizStudioHistory;
  const commitLearn = () => hist() && hist().commit("learn");
  const scheduleLearn = () => hist() && hist().schedule("learn");
  const resetLearn = () => hist() && hist().reset("learn");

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
  const subsectionsEl = document.getElementById("learn-subsections-container");
  const mediaInput = document.getElementById("learn-media-input");

  let projects = [];
  let activeProject = null;
  let activeChapterIdx = 0; // Each Chapter occupies one unique page
  let activeSidebarKey = "ch-0";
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

  const getCurrentChapter = () => {
    if (!activeProject || !Array.isArray(activeProject.chapters)) return null;
    return activeProject.chapters[activeChapterIdx] || activeProject.chapters[0];
  };

  const renderVideoInto = (previewEl, clearBtnEl, url) => {
    if (!url) {
      previewEl.innerHTML = "";
      previewEl.hidden = true;
      if (clearBtnEl) clearBtnEl.hidden = true;
      return;
    }
    if (clearBtnEl) clearBtnEl.hidden = false;
    const ytId = parseYouTubeId(url);
    previewEl.innerHTML = ytId
      ? `<iframe src="https://www.youtube.com/embed/${ytId}" title="Video preview" allowfullscreen></iframe>`
      : `<video controls preload="metadata" src="${escapeHtml(url)}"></video>`;
    previewEl.hidden = false;
  };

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
                  <span class="learn-admin-card__meta">${chCount} ${chCount === 1 ? "chapter" : "chapters"} \u00b7 click to edit</span>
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
  // Reusable Editable Blocks Renderer (Used by Chapter AND Every Subsection)
  // =========================================================================
  const renderEditableBlocksInto = (container, ownerNode, focusIdx = -1) => {
    if (!Array.isArray(ownerNode.blocks) || ownerNode.blocks.length === 0) {
      ownerNode.blocks = [{ type: "p", text: "", html: "" }];
    }
    container.innerHTML = "";

    ownerNode.blocks.forEach((block, index) => {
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
        const [item] = ownerNode.blocks.splice(index, 1);
        ownerNode.blocks.splice(index - 1, 0, item);
        renderEditableBlocksInto(container, ownerNode);
        commitLearn();
      });
      tools.querySelector('[data-act="down"]').addEventListener("click", () => {
        if (index >= ownerNode.blocks.length - 1) return;
        const [item] = ownerNode.blocks.splice(index, 1);
        ownerNode.blocks.splice(index + 1, 0, item);
        renderEditableBlocksInto(container, ownerNode);
        commitLearn();
      });
      tools.querySelector('[data-act="del"]').addEventListener("click", () => {
        if (ownerNode.blocks.length === 1) ownerNode.blocks[0] = { type: "p", text: "", html: "" };
        else ownerNode.blocks.splice(index, 1);
        renderEditableBlocksInto(container, ownerNode);
        commitLearn();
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
            scheduleLearn();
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
              renderEditableBlocksInto(container, ownerNode);
              commitLearn();
            });
          });
          imgBox.querySelector("[data-url]").addEventListener("click", () => {
            const u = prompt("Paste image URL (https://...):");
            if (u && u.trim()) {
              block.url = u.trim();
              renderEditableBlocksInto(container, ownerNode);
              commitLearn();
            }
          });
        }
        wrap.appendChild(imgBox);
      } else if (block.type === "code") {
        const codeBox = document.createElement("div");
        codeBox.className = "editor-block__code";
        codeBox.innerHTML = `
          <div class="editor-block__code-bar">
            <input type="text" class="editor-code-lang" value="${escapeHtml(block.lang || "")}" placeholder="Language (e.g. Python, Rust, C++...)" aria-label="Code language" maxlength="40" />
            <button type="button" class="editor-code-copy">Copy</button>
          </div>
          <textarea class="editor-code-textarea" placeholder="Paste or type your code snippet here..." spellcheck="false">${escapeHtml(block.code || "")}</textarea>
        `;
        const langInp = codeBox.querySelector(".editor-code-lang");
        const ta = codeBox.querySelector(".editor-code-textarea");
        const copyBtn = codeBox.querySelector(".editor-code-copy");

        langInp.addEventListener("input", () => {
          block.lang = langInp.value;
          scheduleLearn();
        });
        ta.addEventListener("input", () => {
          block.code = ta.value;
          scheduleLearn();
        });
        copyBtn.addEventListener("click", async () => {
          await navigator.clipboard.writeText(block.code || "");
          copyBtn.textContent = "Copied!";
          setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
        });
        wrap.appendChild(codeBox);
      } else if (block.type === "list") {
        if (!Array.isArray(block.items) || block.items.length === 0) {
          block.items = [{ text: "", html: "" }];
        }
        const listBox = document.createElement("div");
        listBox.className = "editor-block__list";

        const bar = document.createElement("div");
        bar.className = "editor-list-bar";
        bar.innerHTML = `
          <button type="button" class="editor-list-mode${!block.ordered ? " is-active" : ""}" data-list-mode="ul">&bull; Bullets</button>
          <button type="button" class="editor-list-mode${block.ordered ? " is-active" : ""}" data-list-mode="ol">1. Numbered</button>
          <button type="button" class="editor-list-mode" data-list-add>+ Add point</button>
        `;
        bar.querySelector('[data-list-mode="ul"]').addEventListener("click", () => {
          block.ordered = false;
          renderEditableBlocksInto(container, ownerNode);
          commitLearn();
        });
        bar.querySelector('[data-list-mode="ol"]').addEventListener("click", () => {
          block.ordered = true;
          renderEditableBlocksInto(container, ownerNode);
          commitLearn();
        });
        bar.querySelector("[data-list-add]").addEventListener("click", () => {
          block.items.push({ text: "", html: "" });
          renderEditableBlocksInto(container, ownerNode);
          const lis = container.children[index]?.querySelectorAll(".editor-list-item");
          if (lis && lis.length) lis[lis.length - 1].focus();
          commitLearn();
        });
        listBox.appendChild(bar);

        const listEl = document.createElement(block.ordered ? "ol" : "ul");
        listEl.className = "editor-list-items";
        block.items.forEach((item, itemIdx) => {
          if (typeof item === "string") {
            block.items[itemIdx] = { text: item, html: "" };
            item = block.items[itemIdx];
          }
          const li = document.createElement("li");
          li.className = "editable-field editor-list-item";
          li.contentEditable = "true";
          li.dataset.placeholder = "Write a point... (Enter for next point)";
          if (item.html) li.innerHTML = sanitizeRichHtml(item.html);
          else li.textContent = item.text || "";

          li.addEventListener("input", () => {
            item.text = li.textContent;
            item.html = sanitizeRichHtml(li.innerHTML);
            scheduleLearn();
          });
          li.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commitLearn();
              block.items.splice(itemIdx + 1, 0, { text: "", html: "" });
              renderEditableBlocksInto(container, ownerNode);
              const lis = container.children[index]?.querySelectorAll(".editor-list-item");
              if (lis && lis[itemIdx + 1]) lis[itemIdx + 1].focus();
              commitLearn();
            } else if (e.key === "Backspace" && !li.textContent.trim() && block.items.length > 1) {
              e.preventDefault();
              commitLearn();
              block.items.splice(itemIdx, 1);
              renderEditableBlocksInto(container, ownerNode);
              const lis = container.children[index]?.querySelectorAll(".editor-list-item");
              const target = lis && lis[Math.max(0, itemIdx - 1)];
              if (target) target.focus();
              commitLearn();
            }
          });
          listEl.appendChild(li);
          if (index === focusIdx && itemIdx === 0) setTimeout(() => li.focus(), 0);
        });
        listBox.appendChild(listEl);
        wrap.appendChild(listBox);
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
          scheduleLearn();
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
          scheduleLearn();
        });

        el.addEventListener("keydown", (e) => {
          const sel = window.getSelection();
          if (sel && sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement)?.closest("li")) return;
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            commitLearn();
            ownerNode.blocks.splice(index + 1, 0, { type: "p", text: "", html: "" });
            renderEditableBlocksInto(container, ownerNode, index + 1);
            commitLearn();
          } else if (e.key === "Backspace" && !el.textContent.trim() && ownerNode.blocks.length > 1) {
            e.preventDefault();
            commitLearn();
            ownerNode.blocks.splice(index, 1);
            renderEditableBlocksInto(container, ownerNode, Math.max(0, index - 1));
            commitLearn();
          }
        });

        wrap.appendChild(el);
        if (index === focusIdx) setTimeout(() => el.focus(), 0);
      }

      container.appendChild(wrap);
    });
  };

  // =========================================================================
  // Inline Subsections Renderer (All Subsections Live Inside the Same Chapter Page!)
  // =========================================================================
  const renderSubsectionsInto = (parentContainer, list, prefixNums, depth, focusAnchorId = null) => {
    (list || []).forEach((sub, idx) => {
      const nums = [...prefixNums, idx + 1];
      const numLabel = nums.join(".");
      const anchorId = `edit-sec-${nums.join("-")}`;

      const card = document.createElement("section");
      card.id = anchorId;
      card.className = `learn-sub-card${depth > 1 ? " learn-sub-card--nested" : ""}`;

      // Header row: Section number + inline up/down arrows + add nested subsection + delete
      const head = document.createElement("div");
      head.className = "learn-sub-card__head";
      head.innerHTML = `
        <div class="learn-sub-card__left">
          <span class="learn-sub-card__num">Section ${numLabel}</span>
          <button type="button" class="learn-sub-move" data-sub-up title="Move section up"${idx === 0 ? " disabled" : ""}>&uarr;</button>
          <button type="button" class="learn-sub-move" data-sub-down title="Move section down"${idx === list.length - 1 ? " disabled" : ""}>&darr;</button>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="cover-ctrl-btn" data-sub-add-child>+ Sub-section</button>
          <button type="button" class="cover-ctrl-btn" data-sub-del>Delete</button>
        </div>
      `;
      head.querySelector("[data-sub-up]").addEventListener("click", () => {
        if (idx === 0) return;
        commitLearn();
        const [item] = list.splice(idx, 1);
        list.splice(idx - 1, 0, item);
        const newAnchor = `edit-sec-${[...prefixNums, idx].join("-")}`;
        activeSidebarKey = newAnchor;
        renderChapterPage(newAnchor, false);
        commitLearn();
      });
      head.querySelector("[data-sub-down]").addEventListener("click", () => {
        if (idx >= list.length - 1) return;
        commitLearn();
        const [item] = list.splice(idx, 1);
        list.splice(idx + 1, 0, item);
        const newAnchor = `edit-sec-${[...prefixNums, idx + 2].join("-")}`;
        activeSidebarKey = newAnchor;
        renderChapterPage(newAnchor, false);
        commitLearn();
      });
      head.querySelector("[data-sub-add-child]").addEventListener("click", () => {
        commitLearn();
        if (!Array.isArray(sub.subchapters)) sub.subchapters = [];
        const childNums = [...nums, sub.subchapters.length + 1];
        const childAnchor = `edit-sec-${childNums.join("-")}`;
        sub.subchapters.push({
          id: `sub-${Date.now().toString(36)}`,
          title: `Section ${childNums.join(".")}`,
          videoUrl: "",
          blocks: [{ type: "p", text: "", html: "" }],
          subchapters: [],
        });
        activeSidebarKey = childAnchor;
        renderChapterPage(childAnchor, true);
        commitLearn();
      });
      head.querySelector("[data-sub-del]").addEventListener("click", () => {
        commitLearn();
        list.splice(idx, 1);
        renderChapterPage();
        commitLearn();
      });
      card.appendChild(head);

      // Editable Subsection Heading
      const heading = document.createElement(depth === 1 ? "h2" : "h3");
      heading.className = "editable-field learn-sub-card__title";
      heading.contentEditable = "true";
      heading.dataset.placeholder = `Section ${numLabel} heading...`;
      heading.textContent = sub.title || "";
      heading.addEventListener("input", () => {
        sub.title = heading.textContent;
        renderSidebarTree();
        scheduleLearn();
      });
      card.appendChild(heading);

      // Optional Video Bar for this Subsection
      const vidBox = document.createElement("div");
      vidBox.className = "learn-video-box";
      vidBox.innerHTML = `
        <div class="learn-video-preview" hidden></div>
        <div class="learn-video-controls">
          <input type="url" class="learn-video-input" value="${escapeHtml(sub.videoUrl || "")}" placeholder="Optional YouTube link or upload video for this section..." />
          <button type="button" class="cover-ctrl-btn" data-v-up>Upload Video</button>
          <button type="button" class="cover-ctrl-btn" data-v-clr hidden>Remove</button>
        </div>
      `;
      const vPrev = vidBox.querySelector(".learn-video-preview");
      const vInp = vidBox.querySelector(".learn-video-input");
      const vClr = vidBox.querySelector("[data-v-clr]");
      renderVideoInto(vPrev, vClr, sub.videoUrl || "");
      vInp.addEventListener("input", () => {
        sub.videoUrl = vInp.value.trim();
        renderVideoInto(vPrev, vClr, sub.videoUrl);
        scheduleLearn();
      });
      vidBox.querySelector("[data-v-up]").addEventListener("click", () => {
        pickMedia("video/mp4,video/webm", (url) => {
          sub.videoUrl = url;
          vInp.value = url;
          renderVideoInto(vPrev, vClr, url);
          commitLearn();
        });
      });
      vClr.addEventListener("click", () => {
        sub.videoUrl = "";
        vInp.value = "";
        renderVideoInto(vPrev, vClr, "");
        commitLearn();
      });
      card.appendChild(vidBox);

      // Editable Blocks inside this Subsection
      const blocksWrap = document.createElement("div");
      blocksWrap.className = "article-prose editor-blocks";
      renderEditableBlocksInto(blocksWrap, sub);
      card.appendChild(blocksWrap);

      // Quick-Add Strip for this Subsection
      const addStrip = document.createElement("div");
      addStrip.className = "inline-add-strip";
      addStrip.innerHTML = `
        <button type="button" class="inline-add-btn" data-t="p">+ Paragraph</button>
        <button type="button" class="inline-add-btn" data-t="list">+ Points</button>
        <button type="button" class="inline-add-btn" data-t="h3">+ Subheading</button>
        <button type="button" class="inline-add-btn" data-t="quote">+ Quote</button>
        <button type="button" class="inline-add-btn" data-t="callout">+ Highlight Box</button>
        <button type="button" class="inline-add-btn" data-t="code">+ Code</button>
        <button type="button" class="inline-add-btn" data-t="image">+ Image</button>
      `;
      addStrip.querySelectorAll("[data-t]").forEach((btn) => {
        btn.addEventListener("click", () => {
          commitLearn();
          const t = btn.getAttribute("data-t");
          if (t === "image") {
            sub.blocks.push({ type: "image", url: "", caption: "" });
            renderEditableBlocksInto(blocksWrap, sub);
          } else if (t === "code") {
            sub.blocks.push({ type: "code", lang: "", code: "" });
            renderEditableBlocksInto(blocksWrap, sub);
          } else if (t === "list") {
            sub.blocks.push({ type: "list", ordered: false, items: [{ text: "", html: "" }] });
            renderEditableBlocksInto(blocksWrap, sub, sub.blocks.length - 1);
          } else {
            sub.blocks.push({ type: t, text: "", html: "" });
            renderEditableBlocksInto(blocksWrap, sub, sub.blocks.length - 1);
          }
          commitLearn();
        });
      });
      card.appendChild(addStrip);

      // Recursively render any nested child subsections right inside!
      if (Array.isArray(sub.subchapters) && sub.subchapters.length > 0) {
        renderSubsectionsInto(card, sub.subchapters, nums, depth + 1, focusAnchorId);
      }

      parentContainer.appendChild(card);

      if (anchorId === focusAnchorId) {
        setTimeout(() => {
          card.scrollIntoView({ behavior: "smooth", block: "start" });
          heading.focus();
        }, 40);
      }
    });
  };

  // =========================================================================
  // Sidebar Tree (Chapters = Pages, Subsections = Draggable VSCode-Style Tree)
  // =========================================================================
  let draggedSub = null; // { parentList, index, node }

  const clearTreeDropClasses = () => {
    sidebarTree
      .querySelectorAll(".drop-before, .drop-after, .drop-inside, .is-dragging")
      .forEach((el) => el.classList.remove("drop-before", "drop-after", "drop-inside", "is-dragging"));
  };

  const isDescendantNode = (root, target) => {
    if (!root || !target) return false;
    if (root === target) return true;
    return (root.subchapters || []).some((child) => isDescendantNode(child, target));
  };

  const findNodeLocation = (targetNode) => {
    const search = (list, cIdx, prefixNums) => {
      for (let i = 0; i < (list || []).length; i += 1) {
        const nums = [...prefixNums, i + 1];
        if (list[i] === targetNode) {
          return { chapterIdx: cIdx, anchorId: `edit-sec-${nums.join("-")}` };
        }
        const deep = search(list[i].subchapters, cIdx, nums);
        if (deep) return deep;
      }
      return null;
    };
    for (let cIdx = 0; cIdx < (activeProject?.chapters || []).length; cIdx += 1) {
      const found = search(activeProject.chapters[cIdx].subchapters, cIdx, [cIdx + 1]);
      if (found) return found;
    }
    return null;
  };

  const performSubsectionDrop = (targetNode, targetList, targetIdx, mode) => {
    if (!draggedSub) return;
    const { parentList, index, node } = draggedSub;
    draggedSub = null;
    clearTreeDropClasses();

    if (targetNode && isDescendantNode(node, targetNode)) return;

    commitLearn();
    if (mode === "inside") {
      if (!targetNode) return;
      if (!Array.isArray(targetNode.subchapters)) targetNode.subchapters = [];
      parentList.splice(index, 1);
      targetNode.subchapters.push(node);
    } else {
      let insertAt = mode === "before" ? targetIdx : targetIdx + 1;
      parentList.splice(index, 1);
      if (parentList === targetList && index < insertAt) insertAt -= 1;
      targetList.splice(insertAt, 0, node);
    }

    const loc = findNodeLocation(node);
    if (loc) {
      activeChapterIdx = loc.chapterIdx;
      activeSidebarKey = loc.anchorId;
      renderChapterPage(loc.anchorId, false);
    } else {
      renderChapterPage();
    }
    commitLearn();
  };

  const renderSidebarSubnodes = (nodes, cIdx, prefixNums, depth) => {
    (nodes || []).forEach((node, idx) => {
      const nums = [...prefixNums, idx + 1];
      const numLabel = nums.join(".");
      const anchorId = `edit-sec-${nums.join("-")}`;
      const isActive = activeChapterIdx === cIdx && activeSidebarKey === anchorId;

      const row = document.createElement("div");
      row.className = `learn-tree-row learn-tree-row--sub${isActive ? " is-active" : ""}`;
      row.style.marginLeft = `${Math.min(depth, 5) * 14}px`;
      row.draggable = true;
      row.dataset.treeAnchor = anchorId;
      row.innerHTML = `
        <span class="learn-tree-grip" title="Drag to reorder or nest" aria-hidden="true">&#8942;&#8942;</span>
        <button type="button" class="learn-tree-select" data-sel>${numLabel}. ${escapeHtml(node.title || "Untitled")}</button>
        <button type="button" class="learn-tree-mini" data-add-child title="Add nested subsection">+</button>
        <button type="button" class="learn-tree-mini learn-tree-mini--del" data-del title="Delete">&times;</button>
      `;

      row.addEventListener("dragstart", (e) => {
        draggedSub = { parentList: nodes, index: idx, node };
        row.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", node.id || anchorId);
        }
      });

      row.addEventListener("dragend", () => {
        draggedSub = null;
        clearTreeDropClasses();
      });

      row.addEventListener("dragover", (e) => {
        if (!draggedSub || isDescendantNode(draggedSub.node, node)) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        const rect = row.getBoundingClientRect();
        const ratio = (e.clientY - rect.top) / Math.max(1, rect.height);
        row.classList.remove("drop-before", "drop-after", "drop-inside");
        if (ratio < 0.28) row.classList.add("drop-before");
        else if (ratio > 0.72) row.classList.add("drop-after");
        else row.classList.add("drop-inside");
      });

      row.addEventListener("dragleave", () => {
        row.classList.remove("drop-before", "drop-after", "drop-inside");
      });

      row.addEventListener("drop", (e) => {
        if (!draggedSub || isDescendantNode(draggedSub.node, node)) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = row.getBoundingClientRect();
        const ratio = (e.clientY - rect.top) / Math.max(1, rect.height);
        const mode = ratio < 0.28 ? "before" : ratio > 0.72 ? "after" : "inside";
        performSubsectionDrop(node, nodes, idx, mode);
      });

      row.querySelector("[data-sel]").addEventListener("click", () => {
        activeSidebarKey = anchorId;
        if (activeChapterIdx !== cIdx) {
          activeChapterIdx = cIdx;
          renderChapterPage(anchorId, false);
        } else {
          renderSidebarTree();
          const el = document.getElementById(anchorId);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });

      row.querySelector("[data-add-child]").addEventListener("click", (e) => {
        e.stopPropagation();
        commitLearn();
        if (!Array.isArray(node.subchapters)) node.subchapters = [];
        const childNums = [...nums, node.subchapters.length + 1];
        const childAnchor = `edit-sec-${childNums.join("-")}`;
        node.subchapters.push({
          id: `sub-${Date.now().toString(36)}`,
          title: `Section ${childNums.join(".")}`,
          videoUrl: "",
          blocks: [{ type: "p", text: "", html: "" }],
          subchapters: [],
        });
        activeChapterIdx = cIdx;
        activeSidebarKey = childAnchor;
        renderChapterPage(childAnchor, true);
        commitLearn();
      });

      row.querySelector("[data-del]").addEventListener("click", (e) => {
        e.stopPropagation();
        commitLearn();
        nodes.splice(idx, 1);
        activeSidebarKey = `ch-${cIdx}`;
        renderChapterPage();
        commitLearn();
      });

      sidebarTree.appendChild(row);
      if (Array.isArray(node.subchapters) && node.subchapters.length > 0) {
        renderSidebarSubnodes(node.subchapters, cIdx, nums, depth + 1);
      }
    });
  };

  const renderSidebarTree = () => {
    if (!activeProject) return;
    sidebarTree.innerHTML = "";

    (activeProject.chapters || []).forEach((ch, cIdx) => {
      const chKey = `ch-${cIdx}`;
      const isActive = activeChapterIdx === cIdx && activeSidebarKey === chKey;

      const row = document.createElement("div");
      row.className = `learn-tree-row${isActive ? " is-active" : ""}`;
      row.dataset.treeChapter = String(cIdx);
      row.innerHTML = `
        <button type="button" class="learn-tree-select" data-sel>${cIdx + 1}. ${escapeHtml(ch.title || "Untitled Chapter")}</button>
        <button type="button" class="learn-tree-mini" data-add-child title="Add subsection inside this chapter">+</button>
        <button type="button" class="learn-tree-mini learn-tree-mini--del" data-del title="Delete chapter">&times;</button>
      `;

      // Dropping a subsection onto a Chapter row promotes/moves it to a top-level section of that Chapter
      row.addEventListener("dragover", (e) => {
        if (!draggedSub) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        row.classList.add("drop-inside");
      });

      row.addEventListener("dragleave", () => {
        row.classList.remove("drop-inside");
      });

      row.addEventListener("drop", (e) => {
        if (!draggedSub) return;
        e.preventDefault();
        e.stopPropagation();
        performSubsectionDrop(ch, ch.subchapters || (ch.subchapters = []), 0, "inside");
      });

      row.querySelector("[data-sel]").addEventListener("click", () => {
        activeChapterIdx = cIdx;
        activeSidebarKey = chKey;
        renderChapterPage();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      // Clicking + beside a chapter creates a Subsection ON THIS SAME CHAPTER PAGE
      row.querySelector("[data-add-child]").addEventListener("click", (e) => {
        e.stopPropagation();
        commitLearn();
        if (!Array.isArray(ch.subchapters)) ch.subchapters = [];
        const subNums = [cIdx + 1, ch.subchapters.length + 1];
        const subAnchor = `edit-sec-${subNums.join("-")}`;
        ch.subchapters.push({
          id: `sub-${Date.now().toString(36)}`,
          title: `Section ${subNums.join(".")}`,
          videoUrl: "",
          blocks: [{ type: "p", text: "", html: "" }],
          subchapters: [],
        });
        activeChapterIdx = cIdx;
        activeSidebarKey = subAnchor;
        renderChapterPage(subAnchor, true);
        commitLearn();
      });

      row.querySelector("[data-del]").addEventListener("click", (e) => {
        e.stopPropagation();
        if (activeProject.chapters.length <= 1) return;
        commitLearn();
        activeProject.chapters.splice(cIdx, 1);
        activeChapterIdx = Math.max(0, cIdx - 1);
        activeSidebarKey = `ch-${activeChapterIdx}`;
        renderChapterPage();
        commitLearn();
      });

      sidebarTree.appendChild(row);
      if (Array.isArray(ch.subchapters) && ch.subchapters.length > 0) {
        renderSidebarSubnodes(ch.subchapters, cIdx, [cIdx + 1], 1);
      }
    });
  };

  const renderChapterPage = (scrollToAnchor = null, focusHeading = false) => {
    renderSidebarTree();
    const ch = getCurrentChapter();
    if (!ch) return;

    lessonKicker.textContent = `Chapter ${activeChapterIdx + 1}`;
    lessonTitle.textContent = ch.title || "";
    videoUrlInput.value = ch.videoUrl || "";
    renderVideoInto(videoPreview, videoClearBtn, ch.videoUrl || "");
    renderEditableBlocksInto(lessonBlocksEl, ch);

    subsectionsEl.innerHTML = "";
    renderSubsectionsInto(
      subsectionsEl,
      ch.subchapters || [],
      [activeChapterIdx + 1],
      1,
      focusHeading ? scrollToAnchor : null
    );

    if (scrollToAnchor && !focusHeading) {
      setTimeout(() => {
        const el = document.getElementById(scrollToAnchor);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    }
  };

  const openProjectEditor = (project) => {
    activeProject = JSON.parse(JSON.stringify(project));
    if (!Array.isArray(activeProject.chapters) || activeProject.chapters.length === 0) {
      activeProject.chapters = [
        { id: "ch-1", title: "Introduction", videoUrl: "", blocks: [{ type: "p", text: "", html: "" }], subchapters: [] },
      ];
    }
    activeChapterIdx = 0;
    activeSidebarKey = "ch-0";
    document.body.setAttribute("data-realm", activeProject.realm || "dev");

    projTitleInput.value = activeProject.title || "";
    projCatInput.value = activeProject.category || "General";
    viewLiveLink.href = `course.html?id=${encodeURIComponent(activeProject.id)}&realm=${encodeURIComponent(activeProject.realm || "dev")}`;

    overviewEl.hidden = true;
    editorEl.hidden = false;
    renderChapterPage();
    resetLearn();
  };

  if (hist()) {
    hist().register(
      "learn",
      () => ({
        project: activeProject,
        projTitle: projTitleInput.value,
        projCat: projCatInput.value,
        activeChapterIdx,
        activeSidebarKey,
      }),
      (snap) => {
        if (!snap || !snap.project) return;
        activeProject = snap.project;
        projTitleInput.value = snap.projTitle || activeProject.title || "";
        projCatInput.value = snap.projCat || activeProject.category || "General";
        activeChapterIdx = Math.min(
          Math.max(0, snap.activeChapterIdx || 0),
          Math.max(0, (activeProject.chapters || []).length - 1)
        );
        activeSidebarKey = snap.activeSidebarKey || `ch-${activeChapterIdx}`;
        renderChapterPage();
      }
    );
  }

  projTitleInput.addEventListener("input", () => {
    if (activeProject) activeProject.title = projTitleInput.value;
    scheduleLearn();
  });

  projCatInput.addEventListener("input", () => {
    if (activeProject) activeProject.category = projCatInput.value;
    scheduleLearn();
  });

  // =========================================================================
  // Wire Top-Level Chapter & Form Events
  // =========================================================================
  lessonTitle.addEventListener("input", () => {
    const ch = getCurrentChapter();
    if (!ch) return;
    ch.title = lessonTitle.textContent;
    renderSidebarTree();
    scheduleLearn();
  });

  videoUrlInput.addEventListener("input", () => {
    const ch = getCurrentChapter();
    if (!ch) return;
    ch.videoUrl = videoUrlInput.value.trim();
    renderVideoInto(videoPreview, videoClearBtn, ch.videoUrl);
    scheduleLearn();
  });

  document.getElementById("learn-video-upload-btn").addEventListener("click", () => {
    pickMedia("video/mp4,video/webm", (url) => {
      const ch = getCurrentChapter();
      if (!ch) return;
      ch.videoUrl = url;
      videoUrlInput.value = url;
      renderVideoInto(videoPreview, videoClearBtn, url);
      commitLearn();
    });
  });

  videoClearBtn.addEventListener("click", () => {
    const ch = getCurrentChapter();
    if (!ch) return;
    ch.videoUrl = "";
    videoUrlInput.value = "";
    renderVideoInto(videoPreview, videoClearBtn, "");
    commitLearn();
  });

  document.getElementById("add-chapter-btn").addEventListener("click", () => {
    if (!activeProject) return;
    commitLearn();
    activeProject.chapters.push({
      id: `ch-${Date.now().toString(36)}`,
      title: `Chapter ${activeProject.chapters.length + 1}`,
      videoUrl: "",
      blocks: [{ type: "p", text: "", html: "" }],
      subchapters: [],
    });
    activeChapterIdx = activeProject.chapters.length - 1;
    activeSidebarKey = `ch-${activeChapterIdx}`;
    renderChapterPage();
    commitLearn();
    setTimeout(() => lessonTitle.focus(), 0);
  });

  document.querySelectorAll("[data-learn-add-block]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ch = getCurrentChapter();
      if (!ch) return;
      commitLearn();
      const type = btn.getAttribute("data-learn-add-block");
      if (type === "image") {
        ch.blocks.push({ type: "image", url: "", caption: "" });
        renderEditableBlocksInto(lessonBlocksEl, ch);
      } else if (type === "code") {
        ch.blocks.push({ type: "code", lang: "", code: "" });
        renderEditableBlocksInto(lessonBlocksEl, ch);
      } else if (type === "list") {
        ch.blocks.push({ type: "list", ordered: false, items: [{ text: "", html: "" }] });
        renderEditableBlocksInto(lessonBlocksEl, ch, ch.blocks.length - 1);
      } else {
        ch.blocks.push({ type, text: "", html: "" });
        renderEditableBlocksInto(lessonBlocksEl, ch, ch.blocks.length - 1);
      }
      commitLearn();
    });
  });

  document.getElementById("learn-back-btn").addEventListener("click", () => {
    editorEl.hidden = true;
    overviewEl.hidden = false;
    if (hist()) hist().syncButtons();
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
