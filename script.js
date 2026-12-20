(() => {
  const navLinks = document.querySelectorAll(".navbar__link");
  const navHome = document.getElementById("nav-home");
  const form = document.getElementById("newsletter-form");
  const emailInput = document.getElementById("newsletter-email");
  const caption = document.getElementById("newsletter-caption");
  const defaultCaption = caption ? caption.textContent : "";

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  // =========================================================================
  // Navbar active state (Creative / Dev / Home)
  // =========================================================================
  navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      navLinks.forEach((item) => item.classList.remove("is-active"));
      link.classList.add("is-active");
    });
  });

  if (navHome) {
    navHome.addEventListener("click", (event) => {
      event.preventDefault();
      navLinks.forEach((item) => item.classList.remove("is-active"));
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // =========================================================================
  // Static client-side newsletter form feedback
  // =========================================================================
  if (form && emailInput && caption) {
    form.addEventListener("submit", (event) => {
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

      caption.textContent = `You're on the list! Welcome aboard, ${email}.`;
      caption.classList.add("is-success");
      form.reset();
    });

    emailInput.addEventListener("input", () => {
      if (caption.classList.contains("is-error")) {
        caption.classList.remove("is-error");
        caption.textContent = defaultCaption;
      }
    });
  }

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

    // Max travel in SVG viewBox units (1024x1536) so pupils stay naturally inside eye area
    const maxOffsetX = 6.2;
    const maxOffsetY = 4.2;

    const handlePointerMove = (event) => {
      const rect = wizardSvg.getBoundingClientRect();
      // Approximate midpoint between both eyes in screen coordinates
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

      // Smoothly ramp gaze to max deflection over ~220px from the eyes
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

  /**
   * Spawns a very slightly visible, fast left-to-right wind stroke ribbon.
   */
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

  /**
   * Main wind animation loop: fires non-continuous gusts with varying speeds,
   * smoothly sweeps the continuous SVG cloth-warp filter left -> right (zero seams),
   * and updates --wind / --wind-flutter for accessories, clouds, and birds.
   */
  const tickWind = (now) => {
    if (!document.hidden) {
      if (now >= nextGustTime) {
        const intensity = rand(0.5, 0.96);
        gustStartTime = now;
        gustDuration = rand(950, 1750);
        gustEndTime = now + gustDuration;
        targetWind = intensity;

        // Natural non-continuous pause between gusts (1.8s - 4.4s)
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

      // Drive continuous SVG cloth displacement wave left -> right with zero seams
      if (windDisp && windOffset) {
        // Keep calm air crystal-crisp (scale 0), ripple smoothly during gusts (up to ~13)
        const warpStrength = Math.max(0, (currentWind - 0.06) * 14.5);
        windDisp.setAttribute("scale", warpStrength.toFixed(2));

        // Sweep turbulence wave left -> right across the gust window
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
