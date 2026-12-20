// Login form. Only same-site relative paths are accepted as the redirect target.
const form = document.getElementById("login");
const err = form.querySelector(".error");
const btn = form.querySelector(".submit");
const eye = form.querySelector(".eye");
eye.addEventListener("click", () => {
  const show = form.password.type === "password";
  form.password.type = show ? "text" : "password";
  eye.setAttribute("aria-pressed", String(show));
  eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
  form.password.focus();
});
const next = (() => {
  const n = new URLSearchParams(location.search).get("next") || "/";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : "/";
})();
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  err.textContent = "";
  btn.disabled = true;
  try {
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ username: form.username.value.trim(), password: form.password.value }),
    });
    if (r.ok) { form.password.type = "password"; location.href = next; return; }
    const body = await r.json().catch(() => ({}));
    err.textContent = body.error || "Sign-in failed.";
    form.password.select();
  } catch {
    err.textContent = "Network error. Check your connection and try again.";
  } finally {
    btn.disabled = false;
  }
});
