/* Shared rich-text sanitizer, callout & clean plain-text code-block renderer */
window.CrazyWizRich = (() => {
  const ALLOWED_TAGS = new Set([
    "B",
    "STRONG",
    "I",
    "EM",
    "U",
    "S",
    "STRIKE",
    "SUP",
    "SUB",
    "CODE",
    "BR",
    "SPAN",
    "UL",
    "OL",
    "LI",
    "A",
  ]);
  const ALLOWED_FONT_CLASSES = new Set([
    "ft-serif",
    "ft-display",
    "ft-ui",
    "ft-round",
    "ft-mono",
  ]);

  const escapeHtml = (str) =>
    String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  /**
   * Sanitizes inline rich HTML (bold, italic, underline, strike, sup, sub,
   * inline code, and approved font-family spans). Strips colors & unsafe tags.
   */
  const sanitizeRichHtml = (rawHtml) => {
    if (!rawHtml) return "";
    const tpl = document.createElement("template");
    tpl.innerHTML = String(rawHtml);

    const cleanNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        return escapeHtml(node.nodeValue || "");
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return "";

      const tag = node.tagName.toUpperCase();
      const children = Array.from(node.childNodes).map(cleanNode).join("");

      if (tag === "BR") return "<br>";
      if (!ALLOWED_TAGS.has(tag)) return children;

      if (tag === "A") {
        const rawHref = (node.getAttribute("href") || "").trim();
        const isSafe =
          /^https?:\/\//i.test(rawHref) ||
          /^mailto:/i.test(rawHref) ||
          rawHref.startsWith("/") ||
          rawHref.startsWith("#");
        if (!isSafe) return children;
        const external = /^https?:\/\//i.test(rawHref)
          ? ' target="_blank" rel="noopener noreferrer"'
          : "";
        return `<a href="${escapeHtml(rawHref)}"${external}>${children}</a>`;
      }

      if (tag === "SPAN") {
        const cls = Array.from(node.classList || []).find((c) =>
          ALLOWED_FONT_CLASSES.has(c)
        );
        return cls ? `<span class="${cls}">${children}</span>` : children;
      }

      const lower = tag === "STRIKE" ? "s" : tag.toLowerCase();
      return `<${lower}>${children}</${lower}>`;
    };

    return Array.from(tpl.content.childNodes).map(cleanNode).join("");
  };

  const getLangLabel = (lang) => {
    const trimmed = String(lang || "").trim();
    return trimmed || "Code";
  };

  const getBlockInnerHtml = (block) => {
    if (block.html) return sanitizeRichHtml(block.html);
    return escapeHtml(block.text || "");
  };

  /**
   * Renders a single content block (p, h2, h3, quote, callout, code, image)
   * for live production reading pages (blog.html & course.html).
   */
  const renderBlockHtml = (block, figureClass = "article-figure") => {
    if (!block || !block.type) return "";

    if (block.type === "h2") {
      return `<h2>${getBlockInnerHtml(block)}</h2>`;
    }
    if (block.type === "h3") {
      return `<h3>${getBlockInnerHtml(block)}</h3>`;
    }
    if (block.type === "quote") {
      return `<blockquote>${getBlockInnerHtml(block)}</blockquote>`;
    }
    if (block.type === "list") {
      const tag = block.ordered ? "ol" : "ul";
      const items = Array.isArray(block.items) ? block.items : [];
      const liHtml = items
        .filter((it) => (it && (it.html || it.text || (typeof it === "string" && it.trim()))))
        .map((it) => {
          if (typeof it === "string") return `<li>${escapeHtml(it)}</li>`;
          return `<li>${it.html ? sanitizeRichHtml(it.html) : escapeHtml(it.text || "")}</li>`;
        })
        .join("");
      return liHtml ? `<${tag} class="cw-list">${liHtml}</${tag}>` : "";
    }
    if (block.type === "callout") {
      return `
        <div class="cw-callout">
          <span class="cw-callout__icon" aria-hidden="true">&#10022;</span>
          <div class="cw-callout__body">${getBlockInnerHtml(block)}</div>
        </div>
      `;
    }
    if (block.type === "code") {
      const label = getLangLabel(block.lang);
      const code = escapeHtml(block.code || block.text || "");
      return `
        <div class="cw-codeblock">
          <div class="cw-codeblock__bar">
            <span class="cw-codeblock__lang">${escapeHtml(label)}</span>
            <button type="button" class="cw-codeblock__copy" data-copy-code>Copy</button>
          </div>
          <pre class="cw-codeblock__pre"><code>${code}</code></pre>
        </div>
      `;
    }
    if (block.type === "image" && block.url) {
      const cap = block.caption
        ? `<figcaption>${escapeHtml(block.caption)}</figcaption>`
        : "";
      return `<figure class="${figureClass}"><img src="${escapeHtml(block.url)}" alt="${escapeHtml(block.caption || "Visual")}" loading="lazy" />${cap}</figure>`;
    }
    return `<p>${getBlockInnerHtml(block)}</p>`;
  };

  /**
   * Wires 1-click Copy buttons on rendered code blocks.
   */
  const enhanceBlocks = (container) => {
    if (!container) return;
    container.querySelectorAll("[data-copy-code]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const block = btn.closest(".cw-codeblock");
        const codeEl = block && block.querySelector("code");
        if (!codeEl) return;
        try {
          await navigator.clipboard.writeText(codeEl.textContent || "");
          btn.textContent = "Copied!";
          setTimeout(() => {
            btn.textContent = "Copy";
          }, 1600);
        } catch {
          btn.textContent = "Copy";
        }
      });
    });
  };

  return {
    escapeHtml,
    sanitizeRichHtml,
    getLangLabel,
    renderBlockHtml,
    enhanceBlocks,
  };
})();
