const menuToggle = document.querySelector(".menu-toggle");
const menu = document.querySelector("#main-menu");

if (menuToggle && menu) {
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menu.classList.toggle("open", !isOpen);
  });

  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuToggle.setAttribute("aria-expanded", "false");
      menu.classList.remove("open");
    });
  });
}

const contactForm = document.querySelector(".contact-form");

if (contactForm) {
  const status = contactForm.querySelector("[role='status']");
  const button = contactForm.querySelector("button");

  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!contactForm.checkValidity()) {
      contactForm.reportValidity();
      return;
    }

    button.disabled = true;
    button.textContent = "Yuborildi";
    status.textContent = "Rahmat! So'rovingiz qabul qilindi.";
    contactForm.reset();

    window.setTimeout(() => {
      button.disabled = false;
      button.textContent = "Xabar yuborish";
    }, 3000);
  });
}

document.querySelectorAll(".faq details").forEach((detail) => {
  detail.addEventListener("toggle", () => {
    if (!detail.open) return;

    document.querySelectorAll(".faq details").forEach((other) => {
      if (other !== detail) other.open = false;
    });
  });
});

const revealItems = document.querySelectorAll(
  ".hero > .container > *, .partners li, .cards article, .faq details",
);

if ("IntersectionObserver" in window) {
  revealItems.forEach((item) => item.classList.add("reveal"));

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 },
  );

  revealItems.forEach((item) => observer.observe(item));
}
const menuButton = document.querySelector(".menu-toggle");
const mainMenu = document.querySelector("#main-menu");

if (menuButton && mainMenu) {
    menuButton.addEventListener("click", () => {
        const isOpen = mainMenu.classList.toggle("open");

        menuButton.setAttribute("aria-expanded", String(isOpen));
        menuButton.setAttribute(
            "aria-label",
            isOpen ? "Menyuni yopish" : "Menyuni ochish"
        );
    });
}