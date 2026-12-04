// Mobil menyu
const menuToggle = document.querySelector(".menu-toggle");
const menu = document.querySelector("#main-menu");

if (menuToggle && menu) {
    function setMenuOpen(isOpen) {
        menu.classList.toggle("open", isOpen);
        menuToggle.setAttribute("aria-expanded", String(isOpen));
        menuToggle.setAttribute(
            "aria-label",
            isOpen ? "Menyuni yopish" : "Menyuni ochish"
        );
    }

    menuToggle.addEventListener("click", () => {
        setMenuOpen(!menu.classList.contains("open"));
    });

    menu.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => setMenuOpen(false));
    });
}

// Bog‘lanish formasini Netlify’ga yuborish
const contactForm = document.querySelector(".contact-form");

if (contactForm) {
    const phone = contactForm.elements.namedItem("telefon");
    const button = contactForm.querySelector('button[type="submit"]');
    const status = contactForm.querySelector('[role="status"]');

    phone.addEventListener("input", () => {
        phone.setCustomValidity("");
    });

    contactForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (button.disabled) return;

        const number = phone.value.replace(/[\s()-]/g, "");

        if (!/^\+998\d{9}$/.test(number)) {
            status.textContent = "";
            phone.setCustomValidity(
                "Raqamni +998 90 123 45 67 formatida kiriting."
            );
            phone.reportValidity();
            return;
        }

        const fields = new URLSearchParams(new FormData(contactForm));
        fields.set("telefon", number);

        const originalButtonText = button.textContent;
        button.disabled = true;
        button.textContent = "Yuborilmoqda…";
        status.textContent = "Xabar yuborilmoqda…";

        try {
            const response = await fetch("/", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: fields.toString()
            });

            if (!response.ok) {
                throw new Error(`Netlify javobi: ${response.status}`);
            }

            contactForm.reset();
            status.textContent = "Xabaringiz yuborildi. Rahmat!";
        } catch {
            status.textContent =
                "Xabar yuborilmadi. Birozdan keyin qayta urinib ko‘ring.";
        } finally {
            button.disabled = false;
            button.textContent = originalButtonText;
        }
    });
}

// Savol-javobda yangi savol ochilganda oldingi javob yopiladi
const questions = document.querySelectorAll(".faq details");

questions.forEach((question) => {
    question.addEventListener("toggle", () => {
        if (!question.open) return;

        questions.forEach((otherQuestion) => {
            if (otherQuestion !== question) {
                otherQuestion.open = false;
            }
        });
    });
});

// Ekranga kirgan elementlarni asta ko‘rsatish
const revealItems = document.querySelectorAll(
    ".hero > .container > *, .partners li, .cards article, .faq details"
);

if (
    "IntersectionObserver" in window &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("revealed");
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });

    revealItems.forEach((item) => {
        item.classList.add("reveal");
        observer.observe(item);
    });
}