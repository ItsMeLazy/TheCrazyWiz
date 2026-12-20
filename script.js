(() => {
  const navLinks = document.querySelectorAll(".navbar__link");
  const navHome = document.getElementById("nav-home");
  const form = document.getElementById("newsletter-form");
  const emailInput = document.getElementById("newsletter-email");
  const caption = document.getElementById("newsletter-caption");
  const defaultCaption = caption ? caption.textContent : "";

  // Navbar active state (Creative / Dev / Home)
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

  // Static client-side newsletter form feedback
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
})();
