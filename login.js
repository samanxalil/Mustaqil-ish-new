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
document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("#loginForm") || document.querySelector("form");
  const usernameInput = document.querySelector("#username, input[name='username']");
  const passwordInput = document.querySelector("#password, input[name='password']");
  const errorBox = document.querySelector("#loginError, .error-message");

  if (!form || !usernameInput || !passwordInput) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
      if (errorBox) errorBox.textContent = "Login va parolni kiriting.";
      return;
    }

    try {
      const response = await fetch("/api/login.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        if (errorBox) {
          errorBox.textContent = data.message || "Login yoki parol noto‘g‘ri.";
        }
        return;
      }

      if (data.user) {
        sessionStorage.setItem("ombor_user", JSON.stringify(data.user));
      }

      window.location.href = data.redirect || "/dashboard.php";
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = "Server bilan bog‘lanishda xatolik yuz berdi.";
      }
    }
  });
});