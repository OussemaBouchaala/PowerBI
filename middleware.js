// Vercel Routing Middleware: every request must carry a valid session cookie, except the login page and
// the login endpoint. Static pages redirect to /login.html; API calls get a 401.
import { next } from "@vercel/functions";
import { getUser, json } from "./lib/session.js";

const PUBLIC = new Set(["/login.html", "/js/login.js", "/css/app.css", "/api/login", "/favicon.svg", "/robots.txt"]);

export default async function middleware(request) {
  const url = new URL(request.url);
  if (PUBLIC.has(url.pathname)) return next();
  const user = await getUser(request);
  if (user) return next();
  if (url.pathname.startsWith("/api/")) return json({ error: "Sign in first." }, 401);
  const target = new URL("/login.html", url);
  if (url.pathname !== "/") target.searchParams.set("next", url.pathname + url.search);
  return Response.redirect(target, 302);
}
