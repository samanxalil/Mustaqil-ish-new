const form = document.querySelector("#login-form");
const email = document.querySelector("#email");
const password = document.querySelector("#password");
const remember = document.querySelector("#remember");
const error = document.querySelector("#login-error");
const accessKey = "ombor-demo-login";

form.addEventListener("input", () => {
    error.textContent = "";
});

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const enteredEmail = email.value.trim().toLowerCase();

    if (enteredEmail !== "demo@ombor.uz" || password.value !== "Ombor2026!") {
        error.textContent = "Elektron pochta yoki parol noto‘g‘ri.";
        password.focus();
        return;
    }

    try {
        if (remember.checked) {
            localStorage.setItem(accessKey, "1");
        } else {
            localStorage.removeItem(accessKey);
        }

        sessionStorage.setItem(accessKey, "1");
    } catch {
        error.textContent = "Kirish holatini brauzerda saqlab bo‘lmadi.";
        return;
    }

    window.location.replace("./demo.html");
});