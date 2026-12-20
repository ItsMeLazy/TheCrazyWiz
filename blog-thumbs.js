/* Shared minimal SVG thumbnails & fallback seed data for blogs.html & blog.html */
window.CrazyWizBlogs = (() => {
  const makeThumb = (realm, motif) => {
    const isDev = realm === "dev";
    const bg = isDev ? "#fff5ea" : "#f5eff8";
    const shape1 = isDev ? "#eb7f25" : "#7d4a8a";
    const shape2 = isDev ? "#f6b26b" : "#c49ad0";

    const motifs = {
      palette: `
        <circle cx="110" cy="76" r="40" fill="${shape1}" opacity="0.22"/>
        <path d="M58 84 C56 54, 82 36, 110 40 C134 44, 146 62, 138 82 C132 96, 118 92, 114 100 C110 108, 94 114, 78 106 C62 98, 60 92, 58 84 Z" fill="#FFFFFF"/>
        <circle cx="84" cy="64" r="7" fill="${shape1}"/>
        <circle cx="108" cy="58" r="7" fill="${shape2}"/>
        <circle cx="124" cy="74" r="6" fill="#38BDF8"/>
        <circle cx="84" cy="86" r="6" fill="#FCC15B"/>
      `,
      motion: `
        <path d="M26 92 C58 46, 112 46, 148 92" stroke="${shape1}" stroke-width="3" stroke-dasharray="6 6" fill="none"/>
        <circle cx="52" cy="70" r="14" fill="${shape2}" opacity="0.35"/>
        <circle cx="94" cy="56" r="18" fill="${shape1}" opacity="0.65"/>
        <circle cx="136" cy="78" r="22" fill="${shape1}"/>
        <circle cx="136" cy="78" r="7" fill="#FFFFFF"/>
      `,
      type: `
        <rect x="34" y="28" width="108" height="76" rx="14" fill="#FFFFFF" stroke="${shape2}" stroke-width="2"/>
        <text x="88" y="82" text-anchor="middle" font-family="Smythe, Georgia, serif" font-size="48" fill="${shape1}">Aa</text>
        <circle cx="134" cy="36" r="6" fill="${shape2}"/>
      `,
      sketch: `
        <rect x="38" y="26" width="100" height="80" rx="12" fill="#FFFFFF"/>
        <path d="M54 88 C68 60, 88 54, 102 70 C112 80, 122 64, 130 50" stroke="${shape1}" stroke-width="4" stroke-linecap="round" fill="none"/>
        <path d="M116 32 L144 60" stroke="${shape2}" stroke-width="6" stroke-linecap="round"/>
      `,
      code: `
        <rect x="28" y="26" width="120" height="80" rx="12" fill="#FFFFFF" stroke="${shape2}" stroke-width="2"/>
        <rect x="28" y="26" width="120" height="20" rx="10" fill="${shape1}"/>
        <circle cx="42" cy="36" r="3" fill="#FFF7EB"/>
        <circle cx="52" cy="36" r="3" fill="#FDE68A"/>
        <path d="M68 68 L54 78 L68 88" stroke="${shape1}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M108 68 L122 78 L108 88" stroke="${shape1}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <path d="M92 64 L84 92" stroke="#175C74" stroke-width="4" stroke-linecap="round"/>
      `,
      svg: `
        <circle cx="88" cy="66" r="38" fill="${shape2}" opacity="0.26"/>
        <path d="M40 86 Q88 22 136 86" stroke="${shape1}" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle cx="40" cy="86" r="6" fill="#FFFFFF" stroke="${shape1}" stroke-width="3"/>
        <circle cx="88" cy="40" r="6" fill="${shape1}"/>
        <circle cx="136" cy="86" r="6" fill="#FFFFFF" stroke="${shape1}" stroke-width="3"/>
      `,
      wind: `
        <path d="M24 54 C54 40, 84 68, 124 52 C140 46, 150 56, 140 66" stroke="${shape1}" stroke-width="4" stroke-linecap="round" fill="none"/>
        <path d="M36 82 C68 72, 98 94, 144 80" stroke="${shape2}" stroke-width="3.5" stroke-linecap="round" fill="none"/>
        <circle cx="52" cy="36" r="5" fill="${shape1}" opacity="0.5"/>
      `,
      deploy: `
        <path d="M88 26 L132 100 H44 Z" fill="${shape1}"/>
        <path d="M88 46 L114 92 H62 Z" fill="#FFFFFF" opacity="0.28"/>
        <circle cx="138" cy="38" r="6" fill="${shape2}"/>
      `,
    };
    return `<svg viewBox="0 0 176 132" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="176" height="132" fill="${bg}"/>${motifs[motif] || motifs.palette}</svg>`;
  };

  const renderVisual = (post) => {
    if (post.imageUrl && /^https?:\/\//i.test(post.imageUrl)) {
      const safe = post.imageUrl.replace(/"/g, "&quot;");
      return `<img src="${safe}" alt="" loading="lazy" />`;
    }
    return makeThumb(post.realm, post.motif || (post.realm === "dev" ? "code" : "palette"));
  };

  const escapeHtml = (str) =>
    String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  return { makeThumb, renderVisual, escapeHtml };
})();
