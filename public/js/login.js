// The login form. It is served before signing in, so it stands alone.
const form = document.querySelector("form"), error = form.querySelector(".error"), eye = form.querySelector(".secret button");

eye.addEventListener("click", () => {
  const show = form.password.type === "password";
  form.password.type = show ? "text" : "password";
  eye.setAttribute("aria-pressed", String(show));
  eye.setAttribute("aria-label", `${show ? "Hide" : "Show"} the password`);
  form.password.focus();
});

// Back to the page that was asked for, on this site only.
const next = new URLSearchParams(location.search).get("next") || "/";
const target = (/^\/(?![/\\])/.test(next) ? next : "/") + location.hash;

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const button = form.querySelector(".primary");
  error.textContent = "";
  button.disabled = true;
  try {
    const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: form.username.value, password: form.password.value }) });
    if (r.ok) { form.password.type = "password"; location.href = target; return; }
    error.textContent = (await r.json().catch(() => ({}))).error || "Signing in failed.";
    form.password.select();
  } catch {
    error.textContent = "Network error. Check your connection and try again.";
  } finally { button.disabled = false; }
});
