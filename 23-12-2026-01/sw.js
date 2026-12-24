// Serves ./v/<path> by decrypting ./d/<HMAC(path)> with the keys the visitor's password gave (kept in IndexedDB, not extractable).
const EXP = "23-12-2026-01", te = new TextEncoder(); let keys = null;
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8", svg: "image/svg+xml", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", mp4: "video/mp4", webm: "video/webm", wasm: "application/wasm", pdf: "application/pdf", glb: "model/gltf-binary" };
self.addEventListener("install", () => self.skipWaiting()); self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
const load = () => new Promise(ok => { const r = indexedDB.open("experiment-site", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onerror = () => ok(null);
  r.onsuccess = () => { const g = r.result.transaction("k", "readonly").objectStore("k").get("keys"); g.onsuccess = () => ok(g.result || null); g.onerror = () => ok(null); }; });
async function serve(rel) {
  const scope = self.registration.scope; keys = keys || await load(); if (!keys) return Response.redirect(scope, 302);
  const name = EXP + "/" + rel, h = new Uint8Array(await crypto.subtle.sign("HMAC", keys.mac, te.encode(name))).slice(0, 20);
  const r = await fetch(scope + "d/" + [...h].map(b => b.toString(16).padStart(2, "0")).join(""), { cache: "no-cache" }); /* a republished file keeps its name: always revalidate, never a stale copy */ if (!r.ok) return new Response("not found", { status: 404 });
  const b = new Uint8Array(await r.arrayBuffer()); let plain;
  try { plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12), additionalData: te.encode(name) }, keys.enc, b.slice(12))); } catch (e) { keys = null; return Response.redirect(scope, 302); }
  const headers = { "Content-Type": TYPES[rel.split(".").pop().toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" }, body = plain.subarray(1);
  return new Response(plain[0] ? new Blob([body]).stream().pipeThrough(new DecompressionStream("gzip")) : body, { headers });
}
self.addEventListener("fetch", e => {
  const root = self.registration.scope + "v/", url = e.request.url.split("#")[0].split("?")[0]; if (!url.startsWith(root)) return;
  let rel = decodeURIComponent(url.slice(root.length)); if (rel === "" || rel.endsWith("/")) rel += "index.html"; e.respondWith(serve(rel));
});
