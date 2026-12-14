// Helper bersama — dipakai semua function (fetch dgn timeout, JSON response, upload gambar, dsb).
const CFG = require("./config");
const crypto = require("crypto");
const WMO = { 0: "Cerah", 1: "Cerah berawan", 2: "Berawan sebagian", 3: "Mendung", 45: "Berkabut", 48: "Kabut beku", 51: "Gerimis ringan", 53: "Gerimis", 55: "Gerimis lebat", 61: "Hujan ringan", 63: "Hujan", 65: "Hujan lebat", 80: "Hujan lokal", 81: "Hujan lokal sedang", 82: "Hujan lokal deras", 95: "Badai petir", 96: "Badai petir + es", 99: "Badai petir deras" };
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
const json = (code, body) => ({ statusCode: code, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });
const get = async (url, opt = {}, ms = 15000) => {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { ...opt, signal: c.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return r; } finally { clearTimeout(t); }
};
async function upl(dataUrl) {
  const m = /^data:([^;]+);base64,(.+)$/.exec(dataUrl || ""); if (!m) throw new Error("Pilih gambar dulu");
  const f = new FormData(); f.append("file", new Blob([Buffer.from(m[2], "base64")], { type: m[1] }), "upload.jpg");
  const d = await (await get("https://cdnn.ikyyxd.my.id/api/upload.php", { method: "POST", body: f }, 40000)).json();
  if (!d?.success) throw new Error("Upload CDN gagal"); return d.url;
}
async function edit(ep) {
  const d = await (await get(ep, {}, 120000)).json();
  const u = d?.result?.result_url || (typeof d?.result === "string" ? d.result : "");
  if (!d?.status || !u) throw new Error("Gagal memproses gambar"); return { type: "gallery", v: [u] };
}
async function nb(b, prompt) { return edit(`https://api.ikyyxd.my.id/edit/nanobananav3?prompt=${encodeURIComponent(prompt)}&url=${encodeURIComponent(await upl(b.img))}`); }
async function yt(q, format) {
  const r = await (await get(`https://api.lexcode.biz.id/api/dwn/ytdl?url=${encodeURIComponent(q)}&format=${format}`, { headers: { "User-Agent": "Mozilla/5.0" } }, 35000)).json();
  if (!r?.success || !/^https?:\/\//i.test(r?.result?.download_url || "")) throw new Error(r?.message || "Resolver tidak memberikan URL media yang valid");
  return { type: "links", title: r.result.title || "Media YouTube", v: [{ t: `Unduh ${format.toUpperCase()}`, u: r.result.download_url }] };
}
module.exports = { CFG, crypto, WMO, UA, json, get, upl, edit, nb, yt };
