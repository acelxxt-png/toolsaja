const { json, get, CFG, crypto, WMO, UA, upl, edit, nb, yt } = require("./_shared");

const routes = {
  async play(q) {
    const yts = require("yt-search"), r = await yts(q);
    const v = r?.videos?.[0];
    if (!v) throw new Error("Lagu tidak ditemukan");
    return yt(v.url, "mp3", v.title);
  },
};

exports.handler = async (event) => {
  const name = (event.path || "").split("/").filter(Boolean).pop();
  if (event.httpMethod !== "POST") return json(405, { error: "Gunakan POST" });
  if (!routes[name]) return json(404, { error: "Fitur belum tersedia di server" });
  try {
    const b = JSON.parse(event.body || "{}"), q = String(b.q || "").trim();
    if (!q && !b.img && name !== "teks2video_poll") return json(400, { error: "Isi dulu kolom di atas." });
    return json(200, await routes[name](q.slice(0, 4000), b));
  } catch (e) { return json(502, { error: e.name === "AbortError" ? "Waktu habis, coba lagi" : e.message }); }
};
