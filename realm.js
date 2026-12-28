(() => {
  const params = new URLSearchParams(window.location.search);
  const realm = params.get("realm") === "dev" ? "dev" : "creative";
  const rawSection = (params.get("section") || "fun").toLowerCase();
  const validSections = ["fun", "news", "projects", "commissions"];
  const section = validSections.includes(rawSection) ? rawSection : "fun";

  const { makeThumb, escapeHtml } = window.CrazyWizBlogs;

  document.body.setAttribute("data-realm", realm);

  // Update navbar links to point to the active realm
  const navMenu = document.getElementById("realm-nav-menu");
  if (navMenu) {
    navMenu.querySelectorAll("[data-nav]").forEach((a) => {
      const key = a.getAttribute("data-nav");
      a.href =
        key === "blogs"
          ? `blogs.html?realm=${realm}`
          : key === "learn"
            ? `learn.html?realm=${realm}`
            : `realm.html?realm=${realm}&section=${key}`;
      const isActive = key === section;
      a.classList.toggle("is-active", isActive);
      if (isActive) a.setAttribute("aria-current", "page");
    });
  }

  const CONTENT = {
    creative: {
      badge: "Creative Realm",
      switchLabel: (sec) => `Switch to Dev ${sec} \u2192`,
      switchHref: (sec) => `realm.html?realm=dev&section=${sec}`,
      sections: {
        fun: {
          title: "Fun",
          subtitle: "Little sketchbook experiments, whimsical doodles, and playful creative toys.",
          items: [
            { title: "Cloud Creature Generator", tag: "Mini Toy", date: "Preview", motif: "sketch", desc: "Click around to spawn goofy floating cloud spirits with random hats and expressions." },
            { title: "Storybook Palette Mixer", tag: "Color Play", date: "Preview", motif: "palette", desc: "Blend warm sunset oranges, sky teals, and plum-violets into instant illustration palettes." },
            { title: "30-Second Silhouette Prompts", tag: "Sketchbook", date: "Preview", motif: "motion", desc: "A playful daily warm-up deck that tosses random whimsical silhouettes to draw." },
          ],
        },
        news: {
          title: "News",
          subtitle: "Cozy dispatches, studio milestones, and what I’ve been tinkering on lately.",
          items: [
            { title: "The Floating Realm Officially Launched!", tag: "Milestone", date: "Dec 2026", motif: "motion", desc: "Our brand-new storybook home above the clouds is finally live with animated wind and blinking eyes." },
            { title: "New 3-Color Minimal Palette", tag: "Studio Note", date: "Dec 2026", motif: "palette", desc: "Settled on Sky Teal, Warm Orange, and Storybook Plum-Violet across the whole site." },
            { title: "Sketchbook Zine Vol. 1 Teaser", tag: "Upcoming", date: "Jan 2027", motif: "type", desc: "Collecting my favorite character studies and tiny creatures into a mini digital zine." },
          ],
        },
        projects: {
          title: "Projects",
          subtitle: "Curated visual worlds, character studies, and motion storytelling pieces.",
          items: [
            { title: "TheCrazyWiz Character World", tag: "Illustration", date: "2026", motif: "sketch", desc: "Full character sheet, layered vector art, and atmospheric sky scenery for this portfolio." },
            { title: "Whimsical Icon & Badge Set", tag: "Visual Design", date: "2026", motif: "palette", desc: "Hand-crafted cozy icons, botanical flourishes, and custom storybook display lettering." },
            { title: "Floating Islands Motion Short", tag: "Animation", date: "2026", motif: "motion", desc: "A gentle looping short exploring parallax clouds, wind ribbons, and soft daylight." },
          ],
        },
        commissions: {
          title: "Commissions",
          subtitle: "Want to collaborate on a whimsical illustration, character, or visual identity?",
          items: [
            { title: "Custom Character Illustration", tag: "Open Soon", date: "1-2 Weeks", motif: "sketch", desc: "Warm storybook-style character portrait or full-body piece with soft cel-shading." },
            { title: "Animated Avatar / Hero Mascot", tag: "Open Soon", date: "2 Weeks", motif: "motion", desc: "Layered vector mascot built for the web with gentle blinking, wind, or cursor reactions." },
            { title: "Cozy Brand & Icon Kit", tag: "Open Soon", date: "2-3 Weeks", motif: "palette", desc: "Playful logo mark, custom color palette, and matching hand-drawn icons for your corner of the web." },
          ],
        },
      },
    },
    dev: {
      badge: "Dev Workshop",
      switchLabel: (sec) => `Switch to Creative ${sec} \u2192`,
      switchHref: (sec) => `realm.html?realm=creative&section=${sec}`,
      sections: {
        fun: {
          title: "Fun",
          subtitle: "Tiny interactive web toys, shader/SVG playgrounds, and curious code experiments.",
          items: [
            { title: "Interactive Wind & Cloth Lab", tag: "SVG Toy", date: "Preview", motif: "wind", desc: "Tweak turbulence frequency and gust strength live to see SVG displacement filters ripple." },
            { title: "Cursor-Following Eyes Sandbox", tag: "JS Experiment", date: "Preview", motif: "svg", desc: "Play with lerp speeds and goofy eye shapes that follow your pointer across the screen." },
            { title: "Corner Portal Transition Tester", tag: "CSS Play", date: "Preview", motif: "code", desc: "Experiment with cubic-bezier curves and expanding corner-circle page transitions." },
          ],
        },
        news: {
          title: "News",
          subtitle: "Dev logs, backend upgrades, and shipping notes from the workshop.",
          items: [
            { title: "WYSIWYG Blog Studio Is Live!", tag: "Release", date: "Dec 2026", motif: "code", desc: "Built a visual click-anywhere blog editor with flowchart uploads, textboxes, and comment pins." },
            { title: "Deployed to www.thecrazywiz.com", tag: "Launch", date: "Dec 2026", motif: "deploy", desc: "Connected GitHub auto-deploys, Vercel Serverless Functions, and persistent Vercel Blob storage." },
            { title: "Next Up: Interactive Code Embeds", tag: "Roadmap", date: "Jan 2027", motif: "svg", desc: "Planning live runnable code snippets right inside Dev Workshop articles." },
          ],
        },
        projects: {
          title: "Projects",
          subtitle: "Playful web builds, frontend craft, and full-stack experiments.",
          items: [
            { title: "TheCrazyWiz Full-Stack Realm", tag: "Vanilla + Vercel", date: "2026", motif: "deploy", desc: "Zero-framework storybook portfolio with SVG animations, Medium-style blogs, and Vercel Blob backend." },
            { title: "Visual Flowchart Blog Studio", tag: "Editor Tool", date: "2026", motif: "code", desc: "Custom WYSIWYG canvas supporting inline blocks, drag-and-drop images, and freeform annotations." },
            { title: "Seam-Free SVG Wind Engine", tag: "Animation", date: "2026", motif: "wind", desc: "Lightweight non-continuous gust scheduler synchronizing SVG displacement filters and wind ribbons." },
          ],
        },
        commissions: {
          title: "Commissions",
          subtitle: "Need a playful, memorable interactive website or creative frontend build?",
          items: [
            { title: "Interactive Portfolio Website", tag: "Open Soon", date: "2-3 Weeks", motif: "code", desc: "Bespoke, lightweight animated portfolio tailored to your story with custom micro-interactions." },
            { title: "Animated SVG & Hero Experience", tag: "Open Soon", date: "1 Week", motif: "svg", desc: "Bring your existing mascot or landing page to life with smooth, GPU-friendly SVG motion." },
            { title: "Lightweight Full-Stack Micro-App", tag: "Open Soon", date: "2 Weeks", motif: "deploy", desc: "Clean frontend paired with Vercel Serverless APIs and storage — fast, simple, and maintainable." },
          ],
        },
      },
    },
  };

  const realmData = CONTENT[realm];
  const secData = realmData.sections[section];

  document.title = `${secData.title} (${realmData.badge}) — TheCrazyWiz`;
  document.getElementById("realm-badge").textContent = realmData.badge;
  document.getElementById("section-title").textContent = secData.title;
  document.getElementById("section-subtitle").textContent = secData.subtitle;
  const switchEl = document.getElementById("realm-switch");
  switchEl.textContent = realmData.switchLabel(secData.title);
  switchEl.href = realmData.switchHref(section);

  const cardsView = document.getElementById("cards-view");
  const soonView = document.getElementById("coming-soon-view");
  const gridEl = document.getElementById("realm-grid");
  const soonBackLabel = document.getElementById("soon-back-label");
  const soonArt = document.getElementById("soon-art");
  const soonTitle = document.getElementById("soon-title");
  const soonDesc = document.getElementById("soon-desc");

  const showComingSoon = (item) => {
    soonBackLabel.textContent = secData.title;
    soonArt.innerHTML = makeThumb(realm, item.motif);
    soonTitle.textContent = item.title;
    soonDesc.textContent = item.desc;
    cardsView.hidden = true;
    soonView.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const showGrid = () => {
    soonView.hidden = true;
    cardsView.hidden = false;
  };

  gridEl.innerHTML = secData.items
    .map(
      (item, idx) => `
      <button type="button" class="realm-card" data-item-idx="${idx}">
        <div class="realm-card__art" aria-hidden="true">${makeThumb(realm, item.motif)}</div>
        <div class="realm-card__body">
          <div class="realm-card__meta">
            <span class="realm-card__tag">${escapeHtml(item.tag)}</span>
            <span class="realm-card__date">${escapeHtml(item.date)}</span>
          </div>
          <h2 class="realm-card__title">${escapeHtml(item.title)}</h2>
          <p class="realm-card__desc">${escapeHtml(item.desc)}</p>
          <span class="realm-card__cta">Peek inside &rarr;</span>
        </div>
      </button>
    `
    )
    .join("");

  gridEl.querySelectorAll("[data-item-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = secData.items[Number(btn.getAttribute("data-item-idx"))];
      if (item) showComingSoon(item);
    });
  });

  document.getElementById("soon-back-btn").addEventListener("click", showGrid);
  document.getElementById("soon-return-btn").addEventListener("click", showGrid);
})();
