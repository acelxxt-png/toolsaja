const { json, get, CFG, crypto, WMO, UA, upl, edit, nb, yt } = require("./_shared");

const routes = {
  async enchard(q) { return { type: "text", v: await require("./jstools").obfuscateCode(q, "low") }; },
  async shadowenc(q) { return { type: "text", v: await require("./jstools").obfuscateCode(q, "medium") }; },
  async ultraenc(q) { return { type: "text", v: await require("./jstools").obfuscateCode(q, "high") }; },
  async decrypt(q) { return { type: "text", v: require("./jstools").staticDeobfuscate(q, "basic") }; },
  async adecrypt(q) { return { type: "text", v: require("./jstools").staticDeobfuscate(q, "advanced") }; },
  async ultradecrypt(q) { return { type: "text", v: require("./jstools").staticDeobfuscate(q, "ultra") }; },
  // downloadHandler.js — sub4unlock & mediafire
};

exports.handler = async (event) => {
  const name = (event.path || "").split("/").filter(Boolean).pop();
  if (event.httpMethod !== "POST") return json(405, { error: "Gunakan POST" });
  if (!routes[name]) return json(404, { error: "Fitur belum tersedia di server" });
  try {
    const b = JSON.parse(event.body || "{}"), q = String(b.q || "").trim();
    if (!q && !b.img && name !== "teks2video_poll") return json(400, { error: "Isi dulu kolom di atas." });
    return json(200, await routes[name](q.slice(0, 300000), b));
  } catch (e) { return json(502, { error: e.name === "AbortError" ? "Waktu habis, coba lagi" : e.message }); }
};
