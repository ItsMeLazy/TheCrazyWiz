(() => {
  const { makeThumb, escapeHtml } = window.CrazyWizBlogs;
  const { sanitizeRichHtml } = window.CrazyWizRich;

  // =========================================================================
  // Shared Undo (Ctrl+Z) & Redo (Ctrl+R) History Manager (Blog + Learn)
  // =========================================================================
  const richBar = document.getElementById("rich-format-bar");
  const fontSelect = document.getElementById("fmt-font-select");
  const undoBtn = document.getElementById("fmt-undo-btn");
  const redoBtn = document.getElementById("fmt-redo-btn");

  const StudioHistory = (() => {
    const MAX = 60;
    const stacks = {};

    const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

    const getActiveKey = () => {
      const dash = document.getElementById("dashboard");
      if (!dash || dash.hidden) return null;
      const tabWrite = document.getElementById("tab-write");
      if (tabWrite && !tabWrite.hidden) return "blog";
      const tabLearn = document.getElementById("tab-learn");
      const learnEd = document.getElementById("learn-editor");
      if (tabLearn && !tabLearn.hidden && learnEd && !learnEd.hidden) return "learn";
      return null;
    };

    const syncButtons = () => {
      const key = getActiveKey();
      const s = key ? stacks[key] : null;
      if (undoBtn) undoBtn.disabled = !s || s.past.length <= 1;
      if (redoBtn) redoBtn.disabled = !s || s.future.length === 0;
    };

    const register = (key, getSnapshot, applySnapshot) => {
      stacks[key] = {
        past: [],
        future: [],
        timer: null,
        restoring: false,
        getSnapshot,
        applySnapshot,
      };
    };

    const reset = (key) => {
      const s = stacks[key];
      if (!s) return;
      clearTimeout(s.timer);
      s.timer = null;
      s.past = [JSON.stringify(s.getSnapshot())];
      s.future = [];
      syncButtons();
    };

    const commit = (key) => {
      const s = stacks[key];
      if (!s || s.restoring) return;
      clearTimeout(s.timer);
      s.timer = null;
      const serialized = JSON.stringify(s.getSnapshot());
      if (s.past.length > 0 && s.past[s.past.length - 1] === serialized) return;
      s.past.push(serialized);
      if (s.past.length > MAX) s.past.shift();
      s.future = [];
      syncButtons();
    };

    const schedule = (key, delay = 350) => {
      const s = stacks[key];
      if (!s || s.restoring) return;
      clearTimeout(s.timer);
      s.timer = setTimeout(() => commit(key), delay);
    };

    const undoActive = () => {
      const key = getActiveKey();
      const s = key ? stacks[key] : null;
      if (!s) return false;
      clearTimeout(s.timer);
      s.timer = null;
      const current = JSON.stringify(s.getSnapshot());
      if (s.past.length === 0 || s.past[s.past.length - 1] !== current) {
        s.past.push(current);
        if (s.past.length > MAX) s.past.shift();
      }
      if (s.past.length <= 1) {
        syncButtons();
        return false;
      }
      const popped = s.past.pop();
      s.future.push(popped);
      const prev = deepClone(JSON.parse(s.past[s.past.length - 1]));
      s.restoring = true;
      try {
        s.applySnapshot(prev);
      } finally {
        s.restoring = false;
      }
      syncButtons();
      return true;
    };

    const redoActive = () => {
      const key = getActiveKey();
      const s = key ? stacks[key] : null;
      if (!s || s.future.length === 0) {
        syncButtons();
        return false;
      }
      clearTimeout(s.timer);
      s.timer = null;
      const nextStr = s.future.pop();
      s.past.push(nextStr);
      const next = deepClone(JSON.parse(nextStr));
      s.restoring = true;
      try {
        s.applySnapshot(next);
      } finally {
        s.restoring = false;
      }
      syncButtons();
      return true;
    };

    return { register, reset, commit, schedule, undoActive, redoActive, syncButtons, getActiveKey };
  })();

  window.CrazyWizStudioHistory = StudioHistory;

  if (undoBtn) {
    undoBtn.addEventListener("mousedown", (e) => e.preventDefault());
    undoBtn.addEventListener("click", () => StudioHistory.undoActive());
  }
  if (redoBtn) {
    redoBtn.addEventListener("mousedown", (e) => e.preventDefault());
    redoBtn.addEventListener("click", () => StudioHistory.redoActive());
  }

  // =========================================================================
  // Shared Rich Text Formatting Bar (Active Toggle States + Clean Unwrap)
  // =========================================================================
  let savedEditableRange = null;

  const getActiveEditable = (node) => {
    if (!node) return null;
    const el = node.nodeType === 1 ? node : node.parentElement;
    return el ? el.closest('[contenteditable="true"]') : null;
  };

  const findAncestorTag = (node, tagName, boundary) => {
    let cur = node && node.nodeType === 1 ? node : node ? node.parentElement : null;
    const target = tagName.toUpperCase();
    while (cur && cur !== boundary) {
      if (cur.tagName === target) return cur;
      cur = cur.parentElement;
    }
    return null;
  };

  const findAncestorFontSpan = (node, boundary) => {
    let cur = node && node.nodeType === 1 ? node : node ? node.parentElement : null;
    while (cur && cur !== boundary) {
      if (cur.tagName === "SPAN" && /\bft-[a-z]+\b/.test(cur.className || "")) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  };

  const selectRangeNodes = (firstNode, lastNode) => {
    if (!firstNode || !lastNode) return;
    const sel = window.getSelection();
    if (!sel) return;
    const r = document.createRange();
    r.setStartBefore(firstNode);
    r.setEndAfter(lastNode);
    sel.removeAllRanges();
    sel.addRange(r);
    savedEditableRange = r.cloneRange();
  };

  const unwrapElement = (el) => {
    const parent = el.parentNode;
    if (!parent) return;
    const first = el.firstChild;
    const last = el.lastChild;
    while (el.firstChild) {
      parent.insertBefore(el.firstChild, el);
    }
    parent.removeChild(el);
    if (first && last) selectRangeNodes(first, last);
  };

  const stripNestedTags = (fragment, selector) => {
    fragment.querySelectorAll(selector).forEach((nested) => {
      const parent = nested.parentNode;
      if (!parent) return;
      while (nested.firstChild) parent.insertBefore(nested.firstChild, nested);
      parent.removeChild(nested);
    });
  };

  const findCodeInSelection = (sel, editable) => {
    if (!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    const anc =
      findAncestorTag(sel.anchorNode, "CODE", editable) ||
      findAncestorTag(sel.focusNode, "CODE", editable) ||
      findAncestorTag(range.commonAncestorContainer, "CODE", editable);
    if (anc) return [anc];

    if (!sel.isCollapsed) {
      const codes = Array.from(editable.querySelectorAll("code")).filter((c) => {
        try {
          return range.intersectsNode(c);
        } catch {
          return false;
        }
      });
      if (codes.length > 0) {
        const selectedText = range.toString().trim();
        const codeText = codes.map((c) => c.textContent).join("").trim();
        if (selectedText && selectedText === codeText) return codes;
      }
    }
    return null;
  };

  const commitActiveFormatChange = (editable) => {
    if (editable) editable.dispatchEvent(new Event("input", { bubbles: true }));
    const activeKey = StudioHistory.getActiveKey();
    if (activeKey) StudioHistory.commit(activeKey);
    syncFormatBarState();
  };

  const normalizeLinkUrl = (raw) => {
    const val = String(raw || "").trim();
    if (!val) return "";
    if (/^(https?:\/\/|mailto:|\/|#)/i.test(val)) return val;
    if (/^[a-z]+:/i.test(val)) return ""; // block javascript:, data:, etc.
    return `https://${val}`;
  };

  const toggleLink = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const editable = getActiveEditable(sel.anchorNode);
    if (!editable) return;

    const range = sel.getRangeAt(0).cloneRange();
    const existingLink =
      findAncestorTag(sel.anchorNode, "A", editable) ||
      findAncestorTag(sel.focusNode, "A", editable) ||
      findAncestorTag(range.commonAncestorContainer, "A", editable);

    if (existingLink) {
      const currentHref = existingLink.getAttribute("href") || "";
      const nextRaw = prompt("Edit link URL (clear it to remove the link):", currentHref);
      if (nextRaw === null) return;
      if (!nextRaw.trim()) {
        unwrapElement(existingLink);
      } else {
        const safe = normalizeLinkUrl(nextRaw);
        if (!safe) return;
        existingLink.setAttribute("href", safe);
        if (/^https?:\/\//i.test(safe)) {
          existingLink.setAttribute("target", "_blank");
          existingLink.setAttribute("rel", "noopener noreferrer");
        } else {
          existingLink.removeAttribute("target");
          existingLink.removeAttribute("rel");
        }
      }
      commitActiveFormatChange(editable);
      return;
    }

    const inputRaw = prompt("Enter URL (e.g. https://example.com):");
    if (inputRaw === null) return;
    const safeUrl = normalizeLinkUrl(inputRaw);
    if (!safeUrl) return;

    sel.removeAllRanges();
    sel.addRange(range);

    const a = document.createElement("a");
    a.setAttribute("href", safeUrl);
    if (/^https?:\/\//i.test(safeUrl)) {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    }

    if (range.collapsed) {
      a.textContent = inputRaw.trim();
      range.insertNode(a);
    } else {
      const frag = range.extractContents();
      stripNestedTags(frag, "a");
      a.appendChild(frag);
      range.insertNode(a);
    }

    const newRange = document.createRange();
    newRange.selectNodeContents(a);
    sel.removeAllRanges();
    sel.addRange(newRange);
    savedEditableRange = newRange.cloneRange();
    commitActiveFormatChange(editable);
  };

  const toggleInlineCode = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const editable = getActiveEditable(sel.anchorNode);
    if (!editable) return;

    const existingCodes = findCodeInSelection(sel, editable);
    if (existingCodes && existingCodes.length > 0) {
      existingCodes.forEach((c) => unwrapElement(c));
      commitActiveFormatChange(editable);
      return;
    }

    if (sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const el = document.createElement("code");
    const frag = range.extractContents();
    stripNestedTags(frag, "code");
    el.appendChild(frag);
    range.insertNode(el);

    const newRange = document.createRange();
    newRange.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(newRange);
    savedEditableRange = newRange.cloneRange();
    commitActiveFormatChange(editable);
  };

  const applyFontClass = (cls) => {
    const sel = window.getSelection();
    if (!sel) return;
    if (savedEditableRange) {
      sel.removeAllRanges();
      sel.addRange(savedEditableRange);
    }
    if (sel.rangeCount === 0) return;
    const editable = getActiveEditable(sel.anchorNode);
    if (!editable) return;

    const existingSpan =
      findAncestorFontSpan(sel.anchorNode, editable) ||
      findAncestorFontSpan(sel.focusNode, editable);

    if (!cls) {
      if (existingSpan) unwrapElement(existingSpan);
      commitActiveFormatChange(editable);
      return;
    }

    if (existingSpan && (sel.isCollapsed || sel.toString().trim() === existingSpan.textContent.trim())) {
      if (existingSpan.className === cls) {
        unwrapElement(existingSpan);
      } else {
        existingSpan.className = cls;
        const r = document.createRange();
        r.selectNodeContents(existingSpan);
        sel.removeAllRanges();
        sel.addRange(r);
        savedEditableRange = r.cloneRange();
      }
      commitActiveFormatChange(editable);
      return;
    }

    if (sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const span = document.createElement("span");
    span.className = cls;
    const frag = range.extractContents();
    stripNestedTags(frag, 'span[class*="ft-"]');
    span.appendChild(frag);
    range.insertNode(span);

    const newRange = document.createRange();
    newRange.selectNodeContents(span);
    sel.removeAllRanges();
    sel.addRange(newRange);
    savedEditableRange = newRange.cloneRange();
    commitActiveFormatChange(editable);
  };

  const syncFormatBarState = () => {
    if (!richBar || richBar.hidden) return;
    const sel = window.getSelection();
    const editable = sel && sel.rangeCount > 0 ? getActiveEditable(sel.anchorNode) : null;

    if (!editable) {
      richBar.querySelectorAll("[data-fmt]").forEach((btn) => btn.classList.remove("is-active"));
      if (fontSelect && document.activeElement !== fontSelect) fontSelect.value = "";
      return;
    }

    savedEditableRange = sel.getRangeAt(0).cloneRange();

    richBar.querySelectorAll("[data-fmt]").forEach((btn) => {
      const cmd = btn.getAttribute("data-fmt");
      let active = false;
      if (cmd === "inlineCode") {
        active = Boolean(findCodeInSelection(sel, editable));
      } else if (cmd === "link") {
        active = Boolean(
          findAncestorTag(sel.anchorNode, "A", editable) ||
            findAncestorTag(sel.focusNode, "A", editable)
        );
      } else {
        try {
          active = Boolean(document.queryCommandState(cmd));
        } catch {
          active = false;
        }
      }
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (fontSelect && document.activeElement !== fontSelect) {
      const span = findAncestorFontSpan(sel.anchorNode, editable);
      const match = span && (span.className || "").match(/\bft-[a-z]+\b/);
      fontSelect.value = match ? match[0] : "";
    }
  };

  document.addEventListener("selectionchange", syncFormatBarState);
  document.addEventListener("keyup", syncFormatBarState);
  document.addEventListener("mouseup", syncFormatBarState);

  if (richBar) {
    richBar.querySelectorAll("[data-fmt]").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () => {
        const cmd = btn.getAttribute("data-fmt");
        if (cmd === "inlineCode") {
          toggleInlineCode();
        } else if (cmd === "link") {
          toggleLink();
        } else {
          document.execCommand(cmd, false, null);
          const active = document.activeElement;
          if (active && active.isContentEditable) {
            commitActiveFormatChange(active);
          } else {
            syncFormatBarState();
          }
        }
      });
    });
  }

  if (fontSelect) {
    fontSelect.addEventListener("change", () => {
      applyFontClass(fontSelect.value);
    });
  }

  // DOM References
  const loginPanel = document.getElementById("login-panel");
  const dashboard = document.getElementById("dashboard");
  const studioTabs = document.getElementById("studio-tabs");
  const realmToggle = document.getElementById("realm-toggle");
  const publishBtn = document.getElementById("publish-btn");
  const logoutBtn = document.getElementById("logout-btn");
  const storageBadge = document.getElementById("storage-badge");
  const defaultPwHint = document.getElementById("default-pw-hint");
  const ephemeralWarning = document.getElementById("ephemeral-warning");

  const loginForm = document.getElementById("login-form");
  const loginPassword = document.getElementById("login-password");
  const loginStatus = document.getElementById("login-status");
  const publishStatus = document.getElementById("publish-status");

  const editorCanvas = document.getElementById("editor-canvas");
  const editorTitle = document.getElementById("editor-title");
  const editorDesc = document.getElementById("editor-desc");
  const editorDate = document.getElementById("editor-date");
  const editorDatePreview = document.getElementById("editor-date-preview");
  const editorReadTime = document.getElementById("editor-read-time");
  const editorRealmBadge = document.getElementById("editor-realm-badge");
  const editorCoverVisual = document.getElementById("editor-cover-visual");
  const editorMotif = document.getElementById("editor-motif");
  const coverClearBtn = document.getElementById("cover-clear-btn");
  const editorBlocksEl = document.getElementById("editor-blocks");
  const overlayLayer = document.getElementById("overlay-layer");
  const placementHint = document.getElementById("placement-hint");
  const placementHintText = document.getElementById("placement-hint-text");
  const editingPill = document.getElementById("editing-pill");
  const fileInput = document.getElementById("image-file-input");

  const tagInputs = [
    document.getElementById("tag-1"),
    document.getElementById("tag-2"),
    document.getElementById("tag-3"),
  ];

  const blogsTbody = document.getElementById("admin-blogs-tbody");
  const blogsCount = document.getElementById("blogs-count");
  const subsTbody = document.getElementById("admin-subs-tbody");
  const subsCount = document.getElementById("subs-count");

  // Studio State
  let editingId = null;
  let activeTool = "select"; // select | textbox | comment | float-image
  let pendingUploadHandler = null;
  let cachedBlogs = [];
  let cachedSubscribers = [];

  let state = {
    realm: "dev",
    motif: "code",
    imageUrl: "",
    blocks: [{ type: "p", text: "" }],
    overlays: [],
  };

  // =========================================================================
  // Helpers
  // =========================================================================
  const showToast = (html, isError = false) => {
    publishStatus.innerHTML = html;
    publishStatus.className = isError ? "studio-toast err" : "studio-toast";
    publishStatus.hidden = false;
  };

  const setRealm = (realm) => {
    state.realm = realm === "creative" ? "creative" : "dev";
    document.body.setAttribute("data-realm", state.realm);
    if (editorRealmBadge) {
      editorRealmBadge.textContent =
        state.realm === "creative" ? "Creative Realm" : "Dev Workshop";
    }
    document.querySelectorAll("[data-set-realm]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-set-realm") === state.realm);
    });
    renderCover();
  };

  const setTool = (tool) => {
    activeTool = tool;
    document.body.setAttribute("data-tool", tool);
    document.querySelectorAll("[data-tool-pick]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-tool-pick") === tool);
    });
    const hints = {
      textbox: "Click anywhere on the page (or on top of a flowchart) to place a textbox",
      comment: "Click anywhere on the page or image to drop a numbered comment pin",
      "float-image": "Click anywhere on the page to place a floating draggable image",
    };
    if (hints[tool]) {
      placementHintText.textContent = hints[tool];
      placementHint.hidden = false;
    } else {
      placementHint.hidden = true;
    }
  };

  const switchTab = (tabName) => {
    document.querySelectorAll(".studio-tab").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-tab") === tabName);
    });
    document.getElementById("tab-write").hidden = tabName !== "write";
    document.getElementById("tab-posts").hidden = tabName !== "posts";
    const learnTab = document.getElementById("tab-learn");
    if (learnTab) learnTab.hidden = tabName !== "learn";
    document.getElementById("tab-subscribers").hidden = tabName !== "subscribers";
    if (richBar) richBar.hidden = tabName !== "write" && tabName !== "learn";
    if (tabName !== "write") setTool("select");
    if (tabName === "learn" && window.CrazyWizLearnAdmin) {
      window.CrazyWizLearnAdmin.refresh();
    }
    StudioHistory.syncButtons();
  };

  const updateReadTime = () => {
    const words = state.blocks
      .map((b) =>
        b.type === "list" && Array.isArray(b.items)
          ? b.items.map((it) => (typeof it === "string" ? it : it.text || "")).join(" ")
          : b.text || ""
      )
      .join(" ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    const mins = Math.max(1, Math.round(words / 180));
    if (editorReadTime) editorReadTime.textContent = `${mins} min read`;
  };

  // =========================================================================
  // Image Upload Helper (Uploads to Vercel Blob in prod or local data/uploads)
  // =========================================================================
  const uploadImageFile = async (file) => {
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
    if (!res.ok) throw new Error(json.error || "Image upload failed");
    publishStatus.hidden = true;
    return json.url;
  };

  const pickImageFile = (onUrl) => {
    pendingUploadHandler = onUrl;
    fileInput.value = "";
    fileInput.click();
  };

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file || !pendingUploadHandler) return;
    const cb = pendingUploadHandler;
    pendingUploadHandler = null;
    try {
      const url = await uploadImageFile(file);
      cb(url);
    } catch (err) {
      showToast(err.message || "Could not upload image.", true);
    }
  });

  // =========================================================================
  // Render Cover
  // =========================================================================
  const renderCover = () => {
    if (state.imageUrl) {
      editorCoverVisual.innerHTML = `<img src="${escapeHtml(state.imageUrl)}" alt="Cover preview" />`;
      coverClearBtn.hidden = false;
    } else {
      editorCoverVisual.innerHTML = makeThumb(state.realm, state.motif);
      coverClearBtn.hidden = true;
    }
  };

  // =========================================================================
  // Render Inline Content Blocks
  // =========================================================================
  const renderBlocks = (focusIndex = -1) => {
    editorBlocksEl.innerHTML = "";
    state.blocks.forEach((block, index) => {
      const wrap = document.createElement("div");
      wrap.className = "editor-block";

      // Block reorder / delete controls
      const tools = document.createElement("div");
      tools.className = "editor-block__tools";
      tools.innerHTML = `
        <button type="button" class="block-mini-btn" data-act="up" title="Move up">&uarr;</button>
        <button type="button" class="block-mini-btn" data-act="down" title="Move down">&darr;</button>
        <button type="button" class="block-mini-btn" data-act="del" title="Delete block">&times;</button>
      `;
      tools.querySelector('[data-act="up"]').addEventListener("click", () => {
        if (index === 0) return;
        const [item] = state.blocks.splice(index, 1);
        state.blocks.splice(index - 1, 0, item);
        renderBlocks();
        StudioHistory.commit("blog");
      });
      tools.querySelector('[data-act="down"]').addEventListener("click", () => {
        if (index >= state.blocks.length - 1) return;
        const [item] = state.blocks.splice(index, 1);
        state.blocks.splice(index + 1, 0, item);
        renderBlocks();
        StudioHistory.commit("blog");
      });
      tools.querySelector('[data-act="del"]').addEventListener("click", () => {
        if (state.blocks.length === 1) {
          state.blocks[0] = { type: "p", text: "" };
        } else {
          state.blocks.splice(index, 1);
        }
        renderBlocks();
        updateReadTime();
        StudioHistory.commit("blog");
      });
      wrap.appendChild(tools);

      if (block.type === "image") {
        const imgBox = document.createElement("div");
        imgBox.className = "editor-block__image-wrap";
        if (block.url) {
          imgBox.innerHTML = `
            <img src="${escapeHtml(block.url)}" alt="${escapeHtml(block.caption || "Diagram")}" />
            <input type="text" class="editor-block__caption" value="${escapeHtml(block.caption || "")}" placeholder="Add a caption for this image or flowchart..." />
          `;
          imgBox.querySelector(".editor-block__caption").addEventListener("input", (e) => {
            block.caption = e.target.value;
            StudioHistory.schedule("blog");
          });
        } else {
          imgBox.innerHTML = `
            <div class="editor-block__image-empty">
              <span>Add a flowchart, diagram, or illustration</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
                <button type="button" class="cover-ctrl-btn" data-img-upload>Upload Image</button>
                <button type="button" class="cover-ctrl-btn" data-img-url>Paste Image URL</button>
              </div>
            </div>
          `;
          imgBox.querySelector("[data-img-upload]").addEventListener("click", () => {
            pickImageFile((url) => {
              block.url = url;
              renderBlocks();
              StudioHistory.commit("blog");
            });
          });
          imgBox.querySelector("[data-img-url]").addEventListener("click", () => {
            const url = prompt("Paste image URL (https://...):");
            if (url && url.trim()) {
              block.url = url.trim();
              renderBlocks();
              StudioHistory.commit("blog");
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
          StudioHistory.schedule("blog");
        });
        ta.addEventListener("input", () => {
          block.code = ta.value;
          StudioHistory.schedule("blog");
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
          renderBlocks();
          StudioHistory.commit("blog");
        });
        bar.querySelector('[data-list-mode="ol"]').addEventListener("click", () => {
          block.ordered = true;
          renderBlocks();
          StudioHistory.commit("blog");
        });
        bar.querySelector("[data-list-add]").addEventListener("click", () => {
          block.items.push({ text: "", html: "" });
          renderBlocks();
          const lis = editorBlocksEl.children[index]?.querySelectorAll(".editor-list-item");
          if (lis && lis.length) lis[lis.length - 1].focus();
          StudioHistory.commit("blog");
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
            updateReadTime();
            StudioHistory.schedule("blog");
          });
          li.addEventListener("keydown", (event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              StudioHistory.commit("blog");
              block.items.splice(itemIdx + 1, 0, { text: "", html: "" });
              renderBlocks();
              const lis = editorBlocksEl.children[index]?.querySelectorAll(".editor-list-item");
              if (lis && lis[itemIdx + 1]) lis[itemIdx + 1].focus();
              StudioHistory.commit("blog");
            } else if (event.key === "Backspace" && !li.textContent.trim() && block.items.length > 1) {
              event.preventDefault();
              StudioHistory.commit("blog");
              block.items.splice(itemIdx, 1);
              renderBlocks();
              const lis = editorBlocksEl.children[index]?.querySelectorAll(".editor-list-item");
              const target = lis && lis[Math.max(0, itemIdx - 1)];
              if (target) target.focus();
              StudioHistory.commit("blog");
            }
          });
          listEl.appendChild(li);
          if (index === focusIndex && itemIdx === 0) setTimeout(() => li.focus(), 0);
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
          updateReadTime();
          StudioHistory.schedule("blog");
        });
        box.appendChild(bodyEl);
        wrap.appendChild(box);
        if (index === focusIndex) setTimeout(() => bodyEl.focus(), 0);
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
            ? "Section heading..."
            : block.type === "h3"
              ? "Subheading..."
              : block.type === "quote"
                ? "Write a memorable pull quote..."
                : "Write your story here... (Press Enter for a new paragraph)";

        el.addEventListener("input", () => {
          block.text = el.textContent;
          block.html = sanitizeRichHtml(el.innerHTML);
          updateReadTime();
          StudioHistory.schedule("blog");
        });

        el.addEventListener("keydown", (event) => {
          const sel = window.getSelection();
          if (sel && sel.anchorNode && findAncestorTag(sel.anchorNode, "LI", el)) return;
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            StudioHistory.commit("blog");
            state.blocks.splice(index + 1, 0, { type: "p", text: "" });
            renderBlocks(index + 1);
            StudioHistory.commit("blog");
          } else if (
            event.key === "Backspace" &&
            !el.textContent.trim() &&
            state.blocks.length > 1
          ) {
            event.preventDefault();
            StudioHistory.commit("blog");
            state.blocks.splice(index, 1);
            renderBlocks(Math.max(0, index - 1));
            StudioHistory.commit("blog");
          }
        });

        wrap.appendChild(el);
        if (index === focusIndex) {
          setTimeout(() => el.focus(), 0);
        }
      }

      editorBlocksEl.appendChild(wrap);
    });
    updateReadTime();
  };

  // =========================================================================
  // Render Freeform Click-Anywhere Overlays (Textboxes, Comments, Images)
  // =========================================================================
  const makeDraggable = (itemEl, handleEl, overlay) => {
    handleEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      itemEl.classList.add("is-dragging");
      const canvasRect = editorCanvas.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = overlay.x;
      const origY = overlay.y;

      const onMove = (ev) => {
        const dxPct = ((ev.clientX - startX) / canvasRect.width) * 100;
        const dyPx = ev.clientY - startY;
        overlay.x = Math.max(0, Math.min(92, origX + dxPct));
        overlay.y = Math.max(10, origY + dyPx);
        itemEl.style.left = `${overlay.x.toFixed(2)}%`;
        itemEl.style.top = `${Math.round(overlay.y)}px`;
      };

      const onUp = () => {
        itemEl.classList.remove("is-dragging");
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        StudioHistory.commit("blog");
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    });
  };

  const renderOverlays = (focusOverlayId = null) => {
    overlayLayer.innerHTML = "";
    let commentNum = 0;

    state.overlays.forEach((ov, idx) => {
      const item = document.createElement("div");
      item.className = "overlay-item";
      item.style.left = `${ov.x}%`;
      item.style.top = `${Math.round(ov.y)}px`;
      if (ov.type !== "comment") {
        item.style.width = `${ov.width || 220}px`;
      }

      const bar = document.createElement("div");
      bar.className = "overlay-item__bar";
      bar.innerHTML = `
        <span class="overlay-drag-handle" title="Drag to move">&#x2630; Move</span>
        ${
          ov.type === "textbox"
            ? `<button type="button" class="overlay-bar-btn" data-act="style">Style</button>`
            : ""
        }
        ${
          ov.type !== "comment"
            ? `<button type="button" class="overlay-bar-btn" data-act="narrow">-</button>
               <button type="button" class="overlay-bar-btn" data-act="widen">+</button>`
            : ""
        }
        <button type="button" class="overlay-bar-btn overlay-bar-btn--del" data-act="del">&times;</button>
      `;

      const handle = bar.querySelector(".overlay-drag-handle");
      makeDraggable(item, handle, ov);

      bar.querySelector('[data-act="del"]').addEventListener("click", (e) => {
        e.stopPropagation();
        state.overlays.splice(idx, 1);
        renderOverlays();
        StudioHistory.commit("blog");
      });

      const styleBtn = bar.querySelector('[data-act="style"]');
      if (styleBtn) {
        styleBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const order = ["note", "accent", "clean"];
          ov.style = order[(order.indexOf(ov.style || "note") + 1) % order.length];
          renderOverlays();
          StudioHistory.commit("blog");
        });
      }

      const narrowBtn = bar.querySelector('[data-act="narrow"]');
      const widenBtn = bar.querySelector('[data-act="widen"]');
      if (narrowBtn && widenBtn) {
        narrowBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          ov.width = Math.max(130, (ov.width || 220) - 36);
          item.style.width = `${ov.width}px`;
          StudioHistory.commit("blog");
        });
        widenBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          ov.width = Math.min(520, (ov.width || 220) + 36);
          item.style.width = `${ov.width}px`;
          StudioHistory.commit("blog");
        });
      }

      item.appendChild(bar);

      if (ov.type === "textbox") {
        const box = document.createElement("div");
        box.className = `overlay-textbox overlay-textbox--${ov.style || "note"}`;
        box.contentEditable = "true";
        box.textContent = ov.text || "";
        box.addEventListener("input", () => {
          ov.text = box.textContent;
          StudioHistory.schedule("blog");
        });
        item.appendChild(box);
        if (ov.id === focusOverlayId) setTimeout(() => box.focus(), 0);
      } else if (ov.type === "comment") {
        commentNum += 1;
        const commentWrap = document.createElement("div");
        commentWrap.className = "overlay-comment";
        const pin = document.createElement("span");
        pin.className = "overlay-comment__pin";
        pin.textContent = String(commentNum);
        makeDraggable(item, pin, ov);

        const bubble = document.createElement("div");
        bubble.className = "overlay-comment__bubble";
        bubble.contentEditable = "true";
        bubble.textContent = ov.text || "";
        bubble.addEventListener("input", () => {
          ov.text = bubble.textContent;
          StudioHistory.schedule("blog");
        });

        commentWrap.appendChild(pin);
        commentWrap.appendChild(bubble);
        item.appendChild(commentWrap);
        if (ov.id === focusOverlayId) setTimeout(() => bubble.focus(), 0);
      } else if (ov.type === "image") {
        const fig = document.createElement("div");
        fig.className = "overlay-image";
        fig.style.cursor = "grab";
        fig.innerHTML = `<img src="${escapeHtml(ov.url)}" alt="" draggable="false" />`;
        makeDraggable(item, fig, ov);
        item.appendChild(fig);
      }

      item.addEventListener("pointerdown", () => {
        overlayLayer
          .querySelectorAll(".overlay-item.is-selected")
          .forEach((el) => el.classList.remove("is-selected"));
        item.classList.add("is-selected");
      });

      overlayLayer.appendChild(item);
    });
  };

  // Click-anywhere placement on the article canvas (and deselect overlays on background click)
  editorCanvas.addEventListener("click", (event) => {
    if (!event.target.closest(".overlay-item")) {
      overlayLayer
        .querySelectorAll(".overlay-item.is-selected")
        .forEach((el) => el.classList.remove("is-selected"));
    }
    if (activeTool === "select") return;
    if (event.target.closest(".overlay-item") || event.target.closest("button") || event.target.closest("select")) {
      return;
    }

    const rect = editorCanvas.getBoundingClientRect();
    const xPct = Math.max(2, Math.min(82, ((event.clientX - rect.left) / rect.width) * 100));
    const yPx = Math.max(16, event.clientY - rect.top);
    const id = `ov_${Date.now().toString(36)}`;

    if (activeTool === "textbox") {
      state.overlays.push({
        id,
        type: "textbox",
        x: Number(xPct.toFixed(2)),
        y: Math.round(yPx),
        width: 220,
        style: "note",
        text: "",
      });
      setTool("select");
      renderOverlays(id);
      StudioHistory.commit("blog");
    } else if (activeTool === "comment") {
      state.overlays.push({
        id,
        type: "comment",
        x: Number(xPct.toFixed(2)),
        y: Math.round(yPx),
        width: 230,
        text: "",
      });
      setTool("select");
      renderOverlays(id);
      StudioHistory.commit("blog");
    } else if (activeTool === "float-image") {
      setTool("select");
      pickImageFile((url) => {
        state.overlays.push({
          id,
          type: "image",
          x: Number(xPct.toFixed(2)),
          y: Math.round(yPx),
          width: 240,
          url,
        });
        renderOverlays();
        StudioHistory.commit("blog");
      });
    }
  });

  // Drag-and-drop image files straight onto the blog page!
  editorCanvas.addEventListener("dragover", (e) => e.preventDefault());
  editorCanvas.addEventListener("drop", async (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file || !file.type.startsWith("image/")) return;
    e.preventDefault();
    try {
      const url = await uploadImageFile(file);
      state.blocks.push({ type: "image", url, caption: "" });
      renderBlocks();
      StudioHistory.commit("blog");
    } catch (err) {
      showToast(err.message || "Drop upload failed.", true);
    }
  });

  // =========================================================================
  // Draft Reset & Load Existing Post Into Editor
  // =========================================================================
  const resetDraft = () => {
    editingId = null;
    editingPill.hidden = true;
    publishBtn.textContent = "Publish";
    editorTitle.textContent = "";
    editorDesc.textContent = "";
    editorDate.value = "";
    editorDatePreview.textContent = "Today";
    tagInputs.forEach((inp) => (inp.value = ""));
    state = {
      realm: state.realm,
      motif: state.realm === "dev" ? "code" : "palette",
      imageUrl: "",
      blocks: [{ type: "p", text: "" }],
      overlays: [],
    };
    editorMotif.value = state.motif;
    renderCover();
    renderBlocks();
    renderOverlays();
    StudioHistory.reset("blog");
  };

  const loadPostIntoEditor = (post) => {
    editingId = post.id;
    editingPill.hidden = false;
    publishBtn.textContent = "Update Post";
    setRealm(post.realm || "dev");

    editorTitle.textContent = post.title || "";
    editorDesc.textContent = post.desc || "";
    editorDate.value = "";
    editorDatePreview.textContent = post.date || "Today";
    state.motif = post.motif || (post.realm === "dev" ? "code" : "palette");
    state.imageUrl = post.imageUrl || "";
    editorMotif.value = state.motif;

    const tags = post.tags || [];
    tagInputs.forEach((inp, i) => (inp.value = tags[i] || ""));

    if (Array.isArray(post.blocks) && post.blocks.length > 0) {
      state.blocks = post.blocks.map((b) => ({ ...b }));
    } else {
      const raw = Array.isArray(post.body) ? post.body : [];
      state.blocks = raw.length
        ? raw.map((line) => {
            if (line.startsWith("## ")) return { type: "h2", text: line.slice(3) };
            if (line.startsWith("> ")) return { type: "quote", text: line.slice(2) };
            return { type: "p", text: line };
          })
        : [{ type: "p", text: "" }];
    }

    state.overlays = Array.isArray(post.overlays)
      ? post.overlays.map((o) => ({ ...o }))
      : [];

    renderCover();
    renderBlocks();
    renderOverlays();
    StudioHistory.reset("blog");
    switchTab("write");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // =========================================================================
  // Publish / Update Post
  // =========================================================================
  const publishPost = async () => {
    const title = editorTitle.textContent.trim();
    const desc = editorDesc.textContent.trim();

    if (!title) {
      showToast("Please add a title before publishing.", true);
      editorTitle.focus();
      return;
    }
    if (!desc) {
      showToast("Please add a short 1-2 line description below the title.", true);
      editorDesc.focus();
      return;
    }

    const tags = tagInputs.map((i) => i.value.trim()).filter(Boolean);
    const payload = {
      realm: state.realm,
      title,
      desc,
      tags,
      date: editorDate.value || (editingId ? editorDatePreview.textContent : ""),
      motif: state.motif,
      imageUrl: state.imageUrl,
      blocks: state.blocks,
      overlays: state.overlays.filter((o) => o.type === "image" || (o.text && o.text.trim())),
    };

    publishBtn.disabled = true;
    publishBtn.textContent = editingId ? "Saving..." : "Publishing...";

    try {
      const url = editingId
        ? `/api/blogs?id=${encodeURIComponent(editingId)}`
        : "/api/blogs";
      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save blog.");

      const liveHref = `blog.html?id=${encodeURIComponent(data.blog.id)}&realm=${encodeURIComponent(data.blog.realm)}`;
      showToast(
        `<span>${editingId ? "Updated!" : "Published!"} Your post is live.</span> <a href="${liveHref}" target="_blank">View live article &rarr;</a>`
      );
      if (!editingId) resetDraft();
      await loadBlogs();
    } catch (err) {
      showToast(err.message || "Error publishing post.", true);
    } finally {
      publishBtn.disabled = false;
      publishBtn.textContent = editingId ? "Update Post" : "Publish";
    }
  };

  // =========================================================================
  // Load Blogs & Subscribers Tables
  // =========================================================================
  const loadBlogs = async () => {
    const res = await fetch("/api/blogs");
    if (!res.ok) return;
    const { blogs = [] } = await res.json();
    cachedBlogs = blogs;
    blogsCount.textContent = String(blogs.length);

    blogsTbody.innerHTML = blogs
      .map(
        (b) => `
        <tr>
          <td><span class="pill-tag">${escapeHtml(b.realm)}</span></td>
          <td><a href="blog.html?id=${encodeURIComponent(b.id)}&realm=${encodeURIComponent(b.realm)}" target="_blank">${escapeHtml(b.title)}</a></td>
          <td>${(b.tags || []).map((t) => `<span class="pill-tag">${escapeHtml(t)}</span>`).join("")}</td>
          <td>${escapeHtml(b.date)}</td>
          <td>
            <button type="button" class="row-btn" data-edit-id="${escapeHtml(b.id)}">Edit</button>
            <button type="button" class="row-btn row-btn--danger" data-delete-id="${escapeHtml(b.id)}">Delete</button>
          </td>
        </tr>
      `
      )
      .join("");

    blogsTbody.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const post = cachedBlogs.find((p) => p.id === btn.getAttribute("data-edit-id"));
        if (post) loadPostIntoEditor(post);
      });
    });

    blogsTbody.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-delete-id");
        if (!confirm("Delete this blog post?")) return;
        const delRes = await fetch(`/api/blogs?id=${encodeURIComponent(id)}`, { method: "DELETE" });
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
      subsTbody.innerHTML = `<tr><td colspan="3" style="color:#5d7280;">No newsletter registrations yet.</td></tr>`;
      return;
    }

    subsTbody.innerHTML = subscribers
      .map(
        (s) => `
        <tr>
          <td>${escapeHtml(s.email)}</td>
          <td><span class="pill-tag">${escapeHtml(s.source || "hero")}</span></td>
          <td>${escapeHtml(new Date(s.createdAt).toLocaleString())}</td>
        </tr>
      `
      )
      .join("");
  };

  // Register Blog Studio Snapshot Handlers for Undo / Redo
  StudioHistory.register(
    "blog",
    () => ({
      realm: state.realm,
      motif: state.motif,
      imageUrl: state.imageUrl,
      title: editorTitle.textContent,
      desc: editorDesc.textContent,
      date: editorDate.value,
      datePreview: editorDatePreview.textContent,
      tags: tagInputs.map((i) => i.value),
      blocks: state.blocks,
      overlays: state.overlays,
    }),
    (snap) => {
      state.realm = snap.realm || "dev";
      state.motif = snap.motif || "code";
      state.imageUrl = snap.imageUrl || "";
      state.blocks = Array.isArray(snap.blocks) && snap.blocks.length ? snap.blocks : [{ type: "p", text: "" }];
      state.overlays = Array.isArray(snap.overlays) ? snap.overlays : [];
      editorTitle.textContent = snap.title || "";
      editorDesc.textContent = snap.desc || "";
      editorDate.value = snap.date || "";
      editorDatePreview.textContent = snap.datePreview || "Today";
      editorMotif.value = state.motif;
      (snap.tags || []).forEach((t, i) => {
        if (tagInputs[i]) tagInputs[i].value = t || "";
      });
      setRealm(state.realm);
      renderBlocks();
      renderOverlays();
    }
  );

  editorTitle.addEventListener("input", () => StudioHistory.schedule("blog"));
  editorDesc.addEventListener("input", () => StudioHistory.schedule("blog"));
  tagInputs.forEach((inp) => inp.addEventListener("input", () => StudioHistory.schedule("blog")));

  // =========================================================================
  // Auth & Initialization
  // =========================================================================
  const showDashboard = async () => {
    loginPanel.hidden = true;
    dashboard.hidden = false;
    studioTabs.hidden = false;
    realmToggle.hidden = false;
    publishBtn.hidden = false;
    logoutBtn.hidden = false;
    if (richBar) richBar.hidden = false;
    renderCover();
    renderBlocks();
    renderOverlays();
    StudioHistory.reset("blog");
    await Promise.all([loadBlogs(), loadSubscribers()]);
    if (window.CrazyWizLearnAdmin) {
      window.CrazyWizLearnAdmin.refresh();
    }
  };

  const showLogin = () => {
    dashboard.hidden = true;
    studioTabs.hidden = true;
    realmToggle.hidden = true;
    publishBtn.hidden = true;
    logoutBtn.hidden = true;
    if (richBar) richBar.hidden = true;
    loginPanel.hidden = false;
  };

  const checkSession = async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (storageBadge) storageBadge.textContent = `storage: ${data.storageMode || "unknown"}`;
      if (defaultPwHint) defaultPwHint.hidden = !data.usingDefaultPassword;
      if (ephemeralWarning) ephemeralWarning.hidden = data.storageMode !== "ephemeral";
      if (data.authenticated) await showDashboard();
      else showLogin();
    } catch {
      if (storageBadge) storageBadge.textContent = "API offline";
      showLogin();
    }
  };

  // Wire UI Events
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginStatus.className = "studio-status";
    loginStatus.textContent = "Unlocking...";
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: loginPassword.value }),
    });
    if (!res.ok) {
      loginStatus.className = "studio-status err";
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

  document.querySelectorAll(".studio-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });

  document.querySelectorAll("[data-set-realm]").forEach((btn) => {
    btn.addEventListener("click", () => setRealm(btn.getAttribute("data-set-realm")));
  });

  document.querySelectorAll("[data-tool-pick]").forEach((btn) => {
    btn.addEventListener("click", () => setTool(btn.getAttribute("data-tool-pick")));
  });

  document.getElementById("cancel-tool-btn").addEventListener("click", () => setTool("select"));

  document.querySelectorAll("[data-add-block]").forEach((btn) => {
    btn.addEventListener("click", () => {
      StudioHistory.commit("blog");
      const type = btn.getAttribute("data-add-block");
      if (type === "image") {
        state.blocks.push({ type: "image", url: "", caption: "" });
        renderBlocks();
      } else if (type === "code") {
        state.blocks.push({ type: "code", lang: "", code: "" });
        renderBlocks();
      } else if (type === "list") {
        state.blocks.push({ type: "list", ordered: false, items: [{ text: "", html: "" }] });
        renderBlocks(state.blocks.length - 1);
      } else {
        state.blocks.push({ type, text: "", html: "" });
        renderBlocks(state.blocks.length - 1);
      }
      StudioHistory.commit("blog");
    });
  });

  document.getElementById("cover-upload-btn").addEventListener("click", () => {
    pickImageFile((url) => {
      state.imageUrl = url;
      renderCover();
      StudioHistory.commit("blog");
    });
  });

  document.getElementById("cover-url-btn").addEventListener("click", () => {
    const url = prompt("Paste cover image URL (https://...):");
    if (url && url.trim()) {
      state.imageUrl = url.trim();
      renderCover();
      StudioHistory.commit("blog");
    }
  });

  coverClearBtn.addEventListener("click", () => {
    state.imageUrl = "";
    renderCover();
    StudioHistory.commit("blog");
  });

  editorMotif.addEventListener("change", () => {
    state.motif = editorMotif.value;
    renderCover();
    StudioHistory.commit("blog");
  });

  editorDate.addEventListener("change", () => {
    if (!editorDate.value) {
      editorDatePreview.textContent = "Today";
      return;
    }
    const d = new Date(`${editorDate.value}T00:00:00`);
    editorDatePreview.textContent = Number.isNaN(d.getTime())
      ? editorDate.value
      : d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
  });

  publishBtn.addEventListener("click", publishPost);
  document.getElementById("new-draft-btn").addEventListener("click", resetDraft);
  document.getElementById("start-write-btn").addEventListener("click", () => {
    resetDraft();
    switchTab("write");
  });
  document.getElementById("refresh-blogs-btn").addEventListener("click", loadBlogs);
  document.getElementById("refresh-subs-btn").addEventListener("click", loadSubscribers);
  document.getElementById("copy-subs-btn").addEventListener("click", async (e) => {
    const emails = cachedSubscribers.map((s) => s.email).join(", ");
    if (!emails) return;
    await navigator.clipboard.writeText(emails);
    e.target.textContent = "Copied!";
    setTimeout(() => (e.target.textContent = "Copy All Emails"), 1500);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeTool !== "select") setTool("select");

    if ((e.ctrlKey || e.metaKey) && !e.altKey && StudioHistory.getActiveKey()) {
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        StudioHistory.undoActive();
      } else if (k === "r" || k === "y" || (k === "z" && e.shiftKey)) {
        e.preventDefault();
        StudioHistory.redoActive();
      }
    }
  });

  checkSession();
})();
