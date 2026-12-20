(() => {
  const body = document.body;
  const navbar = document.getElementById("navbar");
  const navCreative = document.getElementById("nav-creative");
  const navDev = document.getElementById("nav-dev");
  const navHome = document.getElementById("nav-home");
  const menuCreative = document.getElementById("menu-creative");
  const menuDev = document.getElementById("menu-dev");
  const overlayCreative = document.getElementById("realm-creative");
  const overlayDev = document.getElementById("realm-dev");

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  // =========================================================================
  // Navbar Scroll Contrast State
  // =========================================================================
  const updateNavbarScroll = () => {
    if (!navbar) return;
    const scrolled = window.scrollY > window.innerHeight * 0.55;
    navbar.classList.toggle("is-scrolled", scrolled);
  };
  window.addEventListener("scroll", updateNavbarScroll, { passive: true });
  updateNavbarScroll();

  // =========================================================================
  // Corner Circle Hover & Full-Page Realm Switching (Creative & Dev)
  // =========================================================================
  let activeRealm = null; // null | "creative" | "dev"

  const setRealm = (realm) => {
    activeRealm = realm;
    body.classList.remove("is-hover-creative", "is-hover-dev", "realm-creative", "realm-dev");
    if (navbar) navbar.classList.toggle("is-realm-active", Boolean(realm));

    if (realm === "creative") {
      body.classList.add("realm-creative");
    } else if (realm === "dev") {
      body.classList.add("realm-dev");
    }

    if (navCreative) navCreative.setAttribute("aria-expanded", String(realm === "creative"));
    if (navDev) navDev.setAttribute("aria-expanded", String(realm === "dev"));
    if (menuCreative) menuCreative.setAttribute("aria-hidden", String(realm !== "creative"));
    if (menuDev) menuDev.setAttribute("aria-hidden", String(realm !== "dev"));
    if (overlayCreative) overlayCreative.setAttribute("aria-hidden", String(realm !== "creative"));
    if (overlayDev) overlayDev.setAttribute("aria-hidden", String(realm !== "dev"));
  };

  if (navCreative) {
    navCreative.addEventListener("mouseenter", () => {
      if (!activeRealm) body.classList.add("is-hover-creative");
    });
    navCreative.addEventListener("mouseleave", () => {
      body.classList.remove("is-hover-creative");
    });
    navCreative.addEventListener("focus", () => {
      if (!activeRealm) body.classList.add("is-hover-creative");
    });
    navCreative.addEventListener("blur", () => {
      body.classList.remove("is-hover-creative");
    });
    navCreative.addEventListener("click", (event) => {
      event.preventDefault();
      setRealm(activeRealm === "creative" ? null : "creative");
    });
  }

  if (navDev) {
    navDev.addEventListener("mouseenter", () => {
      if (!activeRealm) body.classList.add("is-hover-dev");
    });
    navDev.addEventListener("mouseleave", () => {
      body.classList.remove("is-hover-dev");
    });
    navDev.addEventListener("focus", () => {
      if (!activeRealm) body.classList.add("is-hover-dev");
    });
    navDev.addEventListener("blur", () => {
      body.classList.remove("is-hover-dev");
    });
    navDev.addEventListener("click", (event) => {
      event.preventDefault();
      setRealm(activeRealm === "dev" ? null : "dev");
    });
  }

  if (navHome) {
    navHome.addEventListener("click", (event) => {
      event.preventDefault();
      setRealm(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // Buttons inside Explore Detail cards that open Creative or Dev realms
  document.querySelectorAll("[data-open-realm]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetRealm = btn.getAttribute("data-open-realm");
      if (targetRealm === "creative" || targetRealm === "dev") {
        setRealm(targetRealm);
      }
    });
  });

  // Return-to-Home buttons inside Coming Soon overlays
  document.querySelectorAll("[data-return-home]").forEach((btn) => {
    btn.addEventListener("click", () => setRealm(null));
  });

  // Slide-in Realm Menu links (allow real page links like Blogs to navigate normally)
  document.querySelectorAll(".realm-menu__link:not(.realm-menu__link--page)").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const label = link.textContent.trim();
      const overlay = activeRealm === "creative" ? overlayCreative : overlayDev;
      if (!overlay) return;
      const eyebrow = overlay.querySelector(".realm-overlay__eyebrow");
      if (eyebrow) {
        eyebrow.textContent = `${activeRealm === "creative" ? "Creative" : "Dev"} · ${label}`;
      }
    });
  });

  // Press Escape to return from Creative/Dev overlay
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeRealm) {
      setRealm(null);
    }
  });

  // =========================================================================
  // Explore Cards -> Expandable Detail Showcase
  // =========================================================================
  const exploreCards = document.querySelectorAll(".explore-card[data-card]");
  const detailPanel = document.getElementById("explore-detail-panel");
  const detailClose = document.getElementById("explore-detail-close");
  const detailPanes = document.querySelectorAll(".detail-pane[data-pane]");
  let activeCardKey = null;

  const closeDetailPanel = () => {
    activeCardKey = null;
    exploreCards.forEach((card) => {
      card.classList.remove("is-selected");
      card.setAttribute("aria-selected", "false");
    });
    if (detailPanel) {
      detailPanel.classList.remove("is-open");
      detailPanel.setAttribute("aria-hidden", "true");
    }
  };

  const openDetailCard = (key) => {
    if (!detailPanel) return;

    if (activeCardKey === key) {
      closeDetailPanel();
      return;
    }

    activeCardKey = key;
    exploreCards.forEach((card) => {
      const isMatch = card.getAttribute("data-card") === key;
      card.classList.toggle("is-selected", isMatch);
      card.setAttribute("aria-selected", String(isMatch));
    });

    detailPanes.forEach((pane) => {
      const isMatch = pane.getAttribute("data-pane") === key;
      pane.hidden = !isMatch;
    });

    // Re-trigger confidence ring animation cleanly when opening Me
    detailPanel.classList.remove("is-open");
    void detailPanel.offsetWidth;
    detailPanel.classList.add("is-open");
    detailPanel.setAttribute("aria-hidden", "false");

    setTimeout(() => {
      detailPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 160);
  };

  exploreCards.forEach((card) => {
    card.addEventListener("click", () => {
      const key = card.getAttribute("data-card");
      if (key) openDetailCard(key);
    });
  });

  if (detailClose) {
    detailClose.addEventListener("click", closeDetailPanel);
  }

  // =========================================================================
  // Newsletter Forms (Hero + "Wanna stalk me ?") -> POST /api/newsletter
  // =========================================================================
  document.querySelectorAll(".js-newsletter-form").forEach((form) => {
    const emailInput = form.querySelector('input[type="email"]');
    const submitBtn = form.querySelector('button[type="submit"]');
    const caption = form.parentElement
      ? form.parentElement.querySelector(".newsletter__caption")
      : null;
    if (!emailInput || !caption) return;

    const defaultCaption = caption.textContent;
    const source = form.id === "stalk-newsletter-form" ? "stalk" : "hero";

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = emailInput.value.trim();
      const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      caption.classList.remove("is-error", "is-success");

      if (!isValid) {
        caption.textContent = "Please enter a valid email address to join.";
        caption.classList.add("is-error");
        emailInput.focus();
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await fetch("/api/newsletter", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, source }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Could not save registration.");
        }
        caption.textContent = data.alreadySubscribed
          ? `You're already on the list, ${email}!`
          : `You're on the list! Welcome aboard, ${email}.`;
        caption.classList.add("is-success");
        form.reset();
      } catch (err) {
        caption.textContent =
          err && err.message ? err.message : "Something went wrong. Please try again.";
        caption.classList.add("is-error");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    emailInput.addEventListener("input", () => {
      if (caption.classList.contains("is-error")) {
        caption.classList.remove("is-error");
        caption.textContent = defaultCaption;
      }
    });
  });

  if (prefersReducedMotion) return;

  const rand = (min, max) => min + Math.random() * (max - min);

  // =========================================================================
  // Smooth Cursor-Tracking Eyes (Left & Right Pupils Follow the Cursor)
  // =========================================================================
  const wizardSvg = document.getElementById("wizard-svg");
  const pupilLeft = document.getElementById("wizard-pupil-left");
  const pupilRight = document.getElementById("wizard-pupil-right");

  if (wizardSvg && pupilLeft && pupilRight) {
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const maxOffsetX = 6.2;
    const maxOffsetY = 4.2;

    const handlePointerMove = (event) => {
      const rect = wizardSvg.getBoundingClientRect();
      const eyesCenterX = rect.left + rect.width * (532.5 / 1024);
      const eyesCenterY = rect.top + rect.height * (372 / 1536);

      const dx = event.clientX - eyesCenterX;
      const dy = event.clientY - eyesCenterY;
      const distance = Math.hypot(dx, dy);

      if (distance < 1) {
        targetX = 0;
        targetY = 0;
        return;
      }

      const strength = Math.min(1, distance / 220);
      targetX = (dx / distance) * maxOffsetX * strength;
      targetY = (dy / distance) * maxOffsetY * strength;
    };

    const resetGaze = () => {
      targetX = 0;
      targetY = 0;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", resetGaze);
    window.addEventListener("blur", resetGaze);

    const tickGaze = () => {
      if (!document.hidden) {
        currentX += (targetX - currentX) * 0.16;
        currentY += (targetY - currentY) * 0.16;
        const transform = `translate(${currentX.toFixed(2)} ${currentY.toFixed(2)})`;
        pupilLeft.setAttribute("transform", transform);
        pupilRight.setAttribute("transform", transform);
      }
      requestAnimationFrame(tickGaze);
    };

    requestAnimationFrame(tickGaze);
  }

  // =========================================================================
  // Natural Wizard Eye-Blinking Scheduler
  // =========================================================================
  if (wizardSvg) {
    const doBlink = () => {
      if (document.hidden) {
        setTimeout(doBlink, 1500);
        return;
      }

      const roll = Math.random();
      const closeDuration = roll < 0.15 ? rand(360, 480) : rand(135, 195);

      wizardSvg.classList.add("is-blinking");
      setTimeout(() => {
        wizardSvg.classList.remove("is-blinking");

        if (roll >= 0.15 && roll < 0.35) {
          setTimeout(() => {
            wizardSvg.classList.add("is-blinking");
            setTimeout(() => {
              wizardSvg.classList.remove("is-blinking");
              setTimeout(doBlink, rand(2600, 5200));
            }, rand(120, 165));
          }, rand(150, 210));
        } else {
          setTimeout(doBlink, rand(2200, 4900));
        }
      }, closeDuration);
    };

    setTimeout(doBlink, rand(1400, 2600));
  }

  // =========================================================================
  // Non-Continuous Left -> Right Wind Gust Engine + Seam-Free Cloth Warp
  // =========================================================================
  const windSvg = document.getElementById("hero-wind");
  const windDisp = document.getElementById("wind-disp");
  const windOffset = document.getElementById("wind-offset");
  const rootStyle = document.documentElement.style;
  const SVG_NS = "http://www.w3.org/2000/svg";

  let currentWind = 0.04;
  let targetWind = 0.04;
  let gustStartTime = 0;
  let gustEndTime = 0;
  let gustDuration = 1200;
  let nextGustTime = performance.now() + 900;

  const spawnWindStroke = (intensity, delayMs) => {
    if (!windSvg || document.hidden) return;

    setTimeout(() => {
      if (document.hidden) return;

      const y = rand(95, 620);
      const startX = rand(-180, 260);
      const span = rand(340, 680) * (0.85 + intensity * 0.35);
      const endX = startX + span;
      const waveAmp = rand(10, 26) * (Math.random() > 0.5 ? 1 : -1);
      const hasCurl = Math.random() < 0.32;

      const cp1x = startX + span * 0.32;
      const cp1y = y - waveAmp;
      const cp2x = startX + span * 0.68;
      const cp2y = y + waveAmp * 0.85;

      let d = `M ${startX.toFixed(1)} ${y.toFixed(1)} C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${endX.toFixed(1)} ${(y - waveAmp * 0.2).toFixed(1)}`;

      if (hasCurl) {
        const curlR = rand(12, 22);
        const cy = y - waveAmp * 0.2;
        d += ` C ${(endX + curlR * 1.4).toFixed(1)} ${(cy - curlR * 0.4).toFixed(1)}, ${(endX + curlR * 1.1).toFixed(1)} ${(cy - curlR * 1.65).toFixed(1)}, ${(endX - curlR * 0.2).toFixed(1)} ${(cy - curlR * 1.25).toFixed(1)}`;
      }

      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("class", "wind-stroke");
      path.setAttribute("stroke-width", rand(1.15, 2.15).toFixed(2));
      windSvg.appendChild(path);

      const totalLength = path.getTotalLength();
      const segLength = totalLength * rand(0.28, 0.46);
      path.style.strokeDasharray = `${segLength.toFixed(1)} ${(totalLength + segLength).toFixed(1)}`;

      const duration = rand(520, 1080) / (0.75 + intensity * 0.45);
      const peakOpacity = rand(0.14, 0.28) * (0.75 + intensity * 0.4);
      const driftX = rand(120, 260);
      const startTime = performance.now();

      const stepStroke = (now) => {
        const t = (now - startTime) / duration;
        if (t >= 1) {
          path.remove();
          return;
        }

        const eased = 1 - Math.pow(1 - t, 1.85);
        const offset = segLength - eased * (totalLength + segLength * 1.15);
        const alpha = Math.sin(t * Math.PI) * peakOpacity;

        path.style.strokeDashoffset = offset.toFixed(1);
        path.style.opacity = alpha.toFixed(3);
        path.style.transform = `translate3d(${(eased * driftX).toFixed(1)}px, 0, 0)`;

        requestAnimationFrame(stepStroke);
      };

      requestAnimationFrame(stepStroke);
    }, delayMs);
  };

  const tickWind = (now) => {
    if (!document.hidden) {
      if (now >= nextGustTime) {
        const intensity = rand(0.5, 0.96);
        gustStartTime = now;
        gustDuration = rand(950, 1750);
        gustEndTime = now + gustDuration;
        targetWind = intensity;
        nextGustTime = gustEndTime + rand(1800, 4400);

        const strokeCount = Math.round(rand(2, 5));
        for (let i = 0; i < strokeCount; i++) {
          spawnWindStroke(intensity, i * rand(110, 260));
        }
      } else if (now >= gustEndTime) {
        targetWind = 0.04;
      }

      const lerpRate = targetWind > currentWind ? 0.085 : 0.035;
      currentWind += (targetWind - currentWind) * lerpRate;

      const flutter =
        (Math.sin(now * 0.0095) * 0.65 + Math.sin(now * 0.0173) * 0.35) *
        currentWind;

      rootStyle.setProperty("--wind", currentWind.toFixed(3));
      rootStyle.setProperty("--wind-flutter", flutter.toFixed(3));

      if (windDisp && windOffset) {
        const warpStrength = Math.max(0, (currentWind - 0.06) * 14.5);
        windDisp.setAttribute("scale", warpStrength.toFixed(2));

        const waveProgress = Math.min(
          1,
          Math.max(0, (now - gustStartTime) / (gustDuration + 900))
        );
        const dx = -28 + waveProgress * 56;
        windOffset.setAttribute("dx", dx.toFixed(1));
      }
    }

    requestAnimationFrame(tickWind);
  };

  requestAnimationFrame(tickWind);
})();
