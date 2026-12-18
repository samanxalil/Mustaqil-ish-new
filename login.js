const form = document.querySelector("#login-form");
const error = document.querySelector("#login-error");

form.addEventListener("input", () => (error.textContent = ""));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const res = await fetch("api/login.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: document.querySelector("#email").value.trim().toLowerCase(),
        password: document.querySelector("#password").value,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    location.replace("./demo.html");
  } catch (err) {
    error.textContent = err.message;
  }
});