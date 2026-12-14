const { json, get, CFG, crypto, WMO, UA, upl, edit, nb, yt } = require("./_shared");

const routes = {
  async brat(q) {
    const r = await get(`https://api.nexray.eu.cc/maker/brat?text=${encodeURIComponent(q)}`, {}, 30000);
    const type = r.headers.get("content-type") || "image/webp";
    return { type: "img", src: `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}` };
  },
  // osintHandler.js
  async osintip(q) {
    if (!/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(q)) throw new Error("Hanya support IP address. Contoh: 8.8.8.8");
    const d = await (await get(`http://ip-api.com/json/${q}`, {}, 10000)).json();
    if (d.status !== "success") throw new Error(d.message || "IP tidak ditemukan");
    const n = (v) => v || "N/A";
    return { type: "text", v: [`Input: ${q}`, `IP: ${n(d.query)}`, `Negara: ${n(d.country)}`, `Region: ${n(d.regionName)}`, `Kota: ${n(d.city)}`, `Kode Pos: ${n(d.zip)}`, `Koordinat: ${n(d.lat)}, ${n(d.lon)}`, `ISP: ${n(d.isp)}`, `Org: ${n(d.org)}`, `AS: ${n(d.as)}`, "", "Data dari sumber publik (ip-api.com), akurasi tidak 100% terjamin."].join("\n") };
  },
  // animeHandler.js
  async nanime(q) {
    const d = await (await get(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=5`, {}, 10000)).json();
    if (!d?.data?.length) throw new Error("Tidak ditemukan");
    return { type: "text", v: d.data.map((a, i) => `${i + 1}. ${a.title}${a.title_english ? `\n   English: ${a.title_english}` : ""}\n   Rating: ${a.score || "N/A"} | Episode: ${a.episodes || "N/A"} | Tahun: ${a.year || "N/A"}\n   MyAnimeList: ${a.url}`).join("\n\n") };
  },
  // stalkHandler.js
  async stalktt(q) {
    const u = q.replace("@", "").trim();
    const d = await (await get(`https://tikwm.com/api/user/info?unique_id=${encodeURIComponent(u)}`, { headers: { "User-Agent": UA } }, 10000)).json();
    if (d?.code !== 0) throw new Error(d?.msg || "Akun tidak ditemukan");
    const { user, stats } = d.data;
    const f = (x) => (!x && x !== 0 ? "0" : x >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x >= 1e3 ? (x / 1e3).toFixed(1) + "K" : String(x));
    return { type: "text", v: [`Username: @${u}`, `Nama: ${user?.nickname || u}`, `Pengikut: ${f(stats?.followerCount ?? user?.followerCount)}`, `Mengikuti: ${f(stats?.followingCount ?? user?.followingCount)}`, `Suka: ${f(stats?.heartCount ?? user?.heartCount)}`, `Video: ${f(stats?.videoCount ?? user?.videoCount)}`, user?.signature ? `Bio: ${user.signature}` : ""].filter(Boolean).join("\n") };
  },
  // pinterestHandler.js
  async pinterest(q) {
    const d = await (await get(`https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(q)}&type=image`)).json();
    const r = (d?.data || []).filter((v) => v.image_url).slice(0, 10);
    if (!r.length) throw new Error("Tidak ditemukan");
    return { type: "gallery", v: r.map((v) => v.image_url) };
  },
  // iqcHandler.js
  async iqc(q) {
    const n = new Date(Date.now() + 7 * 3600e3), jam = `${String(n.getUTCHours()).padStart(2, "0")}.${String(n.getUTCMinutes()).padStart(2, "0")}`;
    const r = await get(`https://api.nexray.eu.cc/maker/v1/iqc?text=${encodeURIComponent(q)}&provider=INDOSAT&jam=${encodeURIComponent(jam)}&baterai=${Math.floor(Math.random() * 30) + 70}`, {}, 30000);
    return { type: "img", src: `data:${r.headers.get("content-type") || "image/png"};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}` };
  },
  // aiimageHandler.js (apikey dari script)
  async aiimage(q) {
    const d = await (await get(`http://api.ikyyxd.my.id/ai/text2img?apikey=kyzz&text=${encodeURIComponent(q)}`, {}, 60000)).json();
    if (!d?.status || !d?.result?.url) throw new Error("Gagal generate gambar");
    return { type: "gallery", v: [d.result.url] };
  },
  // logoHandler.js
  async createlogo(q) {
    let u;
    try { u = (await (await get(`https://api.ikyyxd.my.id/ai/text2img?apikey=kyzz&text=${encodeURIComponent(q)}`, {}, 60000)).json())?.result?.url; } catch (_) {}
    if (!u) u = (await (await get(`https://api.ikyyxd.my.id/ai/photiu?prompt=${encodeURIComponent(q)}`, {}, 60000)).json())?.result?.image;
    if (!u) throw new Error("Gagal membuat logo");
    return { type: "gallery", v: [u] };
  },
  // youtubeHandler.js
  async ytmp3(q) { return yt(q, "mp3"); },
  async ytmp4(q) { return yt(q, "mp4"); },
  // tiktokHandler.js (V1 ikyyxd)
  async tiktok(q) {
    const d = await (await get(`https://api.ikyyxd.my.id/download/tiktok?apikey=kyzz&query=${encodeURIComponent(q)}`, {}, 45000)).json();
    if (!d?.status) throw new Error("Download gagal");
    const r = d.result || {};
    const images = (r.slides || []).map((x) => x.img_result).filter(Boolean);
    if (!r.video && !r.audio && !images.length) throw new Error("API tidak mengembalikan media untuk link ini (mungkin privat atau formatnya berubah)");
    return { type: "media", video: r.video, audio: r.audio, images };
  },
  // pinvidHandler.js
  async pinterestvid(q) {
    const d = await (await get(`https://api.nexray.eu.cc/search/pinterestvideo?q=${encodeURIComponent(q)}`)).json();
    const r = (d?.result || []).map((v) => v.video_url).filter(Boolean).slice(0, 6);
    if (!r.length) throw new Error("Tidak ditemukan");
    return { type: "media", videos: r };
  },
  // gethtmlHandler.js
  async gethtml(q) {
    const d = await (await get(`https://api.nexray.eu.cc/tools/webtozip?url=${encodeURIComponent(q)}`, {}, 30000)).json();
    if (!d?.status || !d?.result?.downloadUrl) throw new Error("Gagal mengambil website");
    return { type: "links", v: [{ t: "Unduh ZIP website", u: d.result.downloadUrl }] };
  },
  // gameHandler.js / tebakgambarHandler.js
  async tebakkata() {
    const d = await (await get("https://api.siputzx.my.id/api/games/tebakkata")).json();
    if (!d.status || !d.data) throw new Error("Gagal mengambil soal");
    return { type: "quiz", q: d.data.soal, a: String(d.data.jawaban).toLowerCase() };
  },
  async tebakgambar() {
    const d = await (await get("https://api.siputzx.my.id/api/games/tebakgambar")).json();
    if (!d.status || !d.data) throw new Error("Gagal mengambil soal");
    return { type: "quiz", q: d.data.deskripsi || "Tebak gambar ini!", img: d.data.img, a: String(d.data.jawaban).toLowerCase() };
  },
  // fixerrorHandler.js
  async fixerror(q) {
    const code = `apa yang salah pada kode berikut?\n${q}\ntolong perbaiki tanpa ada penjelasan`;
    const d = await (await get(`https://api.ikyyxd.my.id/tools/fixerror?lang=javascript&code=${encodeURIComponent(code)}`, {}, 30000)).json();
    if (!d?.status || !d?.result?.fixed) throw new Error("Gagal memperbaiki kode");
    return { type: "text", v: d.result.fixed };
  },
  // aiHandler.js — isi GEMINI_API_KEY di Netlify > Site settings > Environment variables
  async ai(q) {
    const key = CFG.GEMINI_API_KEY;
    if (!key) throw new Error("GEMINI_API_KEY belum diisi");
    const SYS = "Kamu adalah DanzMods AI, teman ngobrol yang santai, lucu, responsif, dan natural untuk pengguna BUILD X MD. Utamakan Bahasa Indonesia gaul yang sopan, boleh bercanda, receh, membuat prank ringan yang aman, memberi ide caption/jokes, dan ikut vibe pengguna tanpa memaksa lelucon. Tetap akurat untuk pertanyaan serius; jangan mengarang fakta. Jangan bantu prank yang membahayakan, menipu soal uang/identitas, mempermalukan, atau mengganggu orang. Gunakan jawaban yang terasa seperti chat manusia, tidak kaku, tidak mengulang salam, dan panjang sesuai kebutuhan.";
    let err;
    for (const m of (process.env.GEMINI_MODELS ? process.env.GEMINI_MODELS.split(",") : CFG.GEMINI_MODELS)) {
      try {
        const r = await get(`https://generativelanguage.googleapis.com/v1beta/models/${m.trim()}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ systemInstruction: { parts: [{ text: SYS }] }, contents: [{ role: "user", parts: [{ text: q }] }], generationConfig: { maxOutputTokens: 8192, temperature: 0.7 } }) }, 25000);
        const t = ((await r.json())?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
        if (t) return { type: "text", v: t };
      } catch (e) { err = e; }
    }
    throw new Error(err ? err.message : "AI tidak memberi jawaban");
  },
  // claudeHandler.js
  async claude(q) {
    const r = await fetch(CFG.CLAUDE_API_URL, { method: "POST", headers: { "X-apikey": CFG.CLAUDE_API_KEY, "Content-Type": "application/json", "User-Agent": "BuildXMD/AI" }, body: JSON.stringify({ prompt: q, history: [] }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`Claude API menolak permintaan (${r.status}): ${String(d?.error?.message || d?.message || "").slice(0, 180)}`);
    const pick = (x) => typeof x === "string" ? x.trim() : !x || typeof x !== "object" ? "" : [x.answer, x.response, x.result, x.text, x.output, x.message, x.choices?.[0]?.message?.content, x.choices?.[0]?.text, Array.isArray(x.content) ? x.content.map((c) => c?.text || "").join("\n") : ""].find((v) => typeof v === "string" && v.trim())?.trim() || pick(x.data);
    const t = pick(d);
    if (!t) throw new Error("Respons Claude kosong atau format API tidak dikenal");
    return { type: "text", v: t };
  },
  // removebgHandler.js
  async removebg(q, b) {
    const r = await get(`https://api.nexray.eu.cc/tools/removebg?url=${encodeURIComponent(await upl(b.img))}`, {}, 60000);
    return { type: "img", src: `data:${r.headers.get("content-type") || "image/png"};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}` };
  },
  // upscaleHandler.js (server 1-4)
  async upscale(q, b) {
    const u = encodeURIComponent(await upl(b.img)), h = { headers: { "User-Agent": UA } };
    let out;
    if (b.opt === "v1") { const d = await (await get(`https://api.ikyyxd.my.id/tools/upscale?url=${u}`, {}, 60000)).json(); if (!d?.status || !d?.result?.upscale) throw new Error("Gagal upscale dari server 1"); out = d.result.upscale; }
    else if (b.opt === "v2") { const d = await (await get(`https://api.lexcode.biz.id/api/tools/upscale?url=${u}`, {}, 60000)).json(); if (!d?.success || !d?.result) throw new Error("Gagal upscale dari server 2"); out = d.result; }
    else if (b.opt === "v3") out = `https://api.zenzxz.my.id/tools/upscale?url=${u}&scale=4`;
    else { const d = await (await get(`https://api.lexcode.biz.id/api/tools/wink-hd?url=${u}`, h, 60000)).json(); if (!d?.result?.image) throw new Error("Gagal upscale dari server 4 (Wink HD)"); out = d.result.image; }
    return { type: "gallery", v: [out] };
  },
  // tourlHandler.js
  async tourl(q, b) {
    const m = /^data:([^;]+);base64,(.+)$/.exec(b.img || ""); if (!m) throw new Error("File tidak valid");
    const f = new FormData(); f.append("file", new Blob([Buffer.from(m[2], "base64")], { type: m[1] }), b.name || "file.bin"); f.append("ttl", "");
    const d = await (await get("https://api.nexray.eu.cc/upload", { method: "POST", body: f }, 60000)).json();
    if (!d?.status || !d?.result?.url) throw new Error(d?.message || "Upload Nexray gagal");
    return { type: "links", v: [{ t: "Buka file", u: d.result.url }], title: d.result.url };
  },
  // nanobananaHandler.js
  async nanobanana(q, b) {
    const url = await upl(b.img), v = b.opt || "nano_v3";
    const ep = v === "nano_v1" ? `https://api.ikyyxd.my.id/edit/nanobanana?image=${encodeURIComponent(url)}&prompt=${encodeURIComponent(q)}` : `https://api.ikyyxd.my.id/edit/${v === "flux2pro" ? "flux2pro" : v === "nano_v2" ? "nanobananav2" : "nanobananav3"}?prompt=${encodeURIComponent(q)}&url=${encodeURIComponent(url)}`;
    return edit(ep);
  },
  // photoHandler.js / messyHandler.js / tofigureHandler.js (prompt persis dari script)
  async hitamkan(q, b) { return nb(b, "ubah kulit nya menjadi hitam jangan ubah postur wajahnya cukup bikin jadi hitam"); },
  async putihkan(q, b) { return nb(b, "ubah kulit nya menjadi putih jangan ubah postur wajah nya cukup buat putih saja kulitnya"); },
  async tomessybun(q, b) { return nb(b, "ubah gaya rambut orang ini menjadi messy bun dan tambahkan kacamata"); },
  async tofigure(q, b) { return nb(b, "Using the model, create a 1/7 scale commercialized figurine of the characters in the picture, in a realistic style, in a real environment. The figurine is placed on an aesthetic computer desk. The figurine has a round transparant acrylic base, with no text on the base. The content on the computer screen is the ZBrush modeling process of this figurine. Next to the computer screen is a BANDAI-style toy packaging box printed with the original art work. The packaging features two-dimensional flat illustrations."); },
  // utiltools.js — hash / weather / ip / short / translate / kurs
  async hash(q) { const h = (a) => crypto.createHash(a).update(q).digest("hex"); return { type: "text", v: `MD5\n${h("md5")}\n\nSHA1\n${h("sha1")}\n\nSHA256\n${h("sha256")}` }; },
  // subdomainHandler.js — createDNSRecord persis dari script. Digerbang ADMIN_KEY karena token Cloudflare
  // di bawah ini token LIVE milik akun pemilik bot; endpoint ini bisa bikin DNS record.
  async subdo(q, b) {
    if (!CFG.ADMIN_KEY) throw new Error("ADMIN_KEY belum diisi di environment Netlify (wajib, supaya fitur ini tidak terbuka untuk semua pengunjung)");
    if (b.adminKey !== CFG.ADMIN_KEY) throw new Error("Admin key salah");
    const [ip, prefix, domain] = String(q).split(/\s+/);
    const ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    const domainData = require("./subdomains.json");
    if (!ip || !ipv4.test(ip)) throw new Error("Format: IP awalan domain — contoh: 134.209.110.254 DanzMods " + Object.keys(domainData)[0]);
    const info = domainData[domain];
    if (!prefix || !info) throw new Error(`Domain tidak ditemukan. Pilihan: ${Object.keys(domainData).join(", ")}`);
    const cf = async (name) => {
      const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${info.zone}/dns_records`, { method: "POST", headers: { Authorization: `Bearer ${info.apitoken}`, "Content-Type": "application/json" }, body: JSON.stringify({ type: "A", name, content: ip, ttl: 120, proxied: false }) });
      const d = await r.json().catch(() => ({}));
      return d?.success;
    };
    const panelSub = `${prefix}.${domain}`, nodeSub = `node.${panelSub}`;
    if (!(await cf(panelSub))) throw new Error("Gagal membuat DNS record untuk panel");
    if (!(await cf(nodeSub))) throw new Error("Panel dibuat, tapi gagal membuat DNS record untuk node");
    return { type: "text", v: `Berhasil!\n\nPanel: ${panelSub}\nNode: ${nodeSub}\nIP: ${ip}` };
  },
  async weather(q) {
    const g = (await (await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=id`)).json())?.results?.[0];
    if (!g) throw new Error(`Kota "${q}" tidak ditemukan.`);
    const c = (await (await get(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`)).json())?.current;
    if (!c) throw new Error("Data cuaca belum tersedia.");
    return { type: "text", v: `${`${g.name}${g.admin1 ? ", " + g.admin1 : ""}, ${g.country || ""}`.replace(/, $/, "")}\n\nKondisi: ${WMO[c.weather_code] || `Kode ${c.weather_code}`}\nSuhu: ${c.temperature_2m}°C\nTerasa: ${c.apparent_temperature}°C\nKelembapan: ${c.relative_humidity_2m}%\nAngin: ${c.wind_speed_10m} km/j` };
  },
  async ip(q) {
    const d = await (await get(`http://ip-api.com/json/${encodeURIComponent(q)}?fields=status,message,country,regionName,city,isp,org,as,query,timezone,lat,lon&lang=id`, {}, 10000)).json();
    if (d?.status !== "success") throw new Error(d?.message === "invalid query" ? "Alamat/domain tidak valid." : d?.message || "Tidak ditemukan.");
    return { type: "text", v: `${d.query}\n\nNegara: ${d.country}\nWilayah: ${d.city}, ${d.regionName}\nISP: ${d.isp}\nOrganisasi: ${d.org || "-"}\nZona waktu: ${d.timezone}\nKoordinat: ${d.lat}, ${d.lon}` };
  },
  async short(q) {
    if (!/^https?:\/\//i.test(q)) throw new Error("Contoh: https://contoh.com/halaman-panjang");
    const d = await (await get(`https://is.gd/create.php?format=json&url=${encodeURIComponent(q)}`)).json();
    if (!d?.shorturl) throw new Error(d?.errormessage || "Gagal memperpendek link.");
    return { type: "links", v: [{ t: d.shorturl, u: d.shorturl }] };
  },
  async translate(q) {
    const m = q.match(/^([a-z]{2}(?:-[A-Za-z]{2})?)\s+([\s\S]+)$/);
    if (!m) throw new Error("Contoh: id Hello world (kode bahasa tujuan: id, en, ja, ar, ...)");
    const d = await (await get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(m[2].slice(0, 450))}&langpair=${encodeURIComponent("Autodetect|" + m[1])}`)).json();
    const out = d?.responseData?.translatedText;
    if (!out || d?.responseStatus !== 200) throw new Error(d?.responseDetails || "Terjemahan gagal.");
    return { type: "text", v: `Terjemahan → ${m[1]}\n\n${out}` };
  },
  async kurs(q) {
    const m = q.match(/^([A-Za-z]{3})\s+([A-Za-z]{3})(?:\s+([\d.,]+))?$/);
    if (!m) throw new Error("Contoh: USD IDR 10");
    const amount = Number(String(m[3] || "1").replace(",", ".")) || 1, from = m[1].toUpperCase(), to = m[2].toUpperCase();
    const r = await (await get(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`)).json(), rate = r?.rates?.[to];
    if (r?.result !== "success" || !rate) throw new Error(`Mata uang ${from}/${to} tidak dikenal.`);
    const f = (n) => n.toLocaleString("id-ID", { maximumFractionDigits: 4 });
    return { type: "text", v: `Kurs ${from} → ${to}\n\nJumlah: ${f(amount)}\nHasil: ${f(rate * amount)}\n1 satuan: ${f(rate)}\nUpdate: ${String(r.time_last_update_utc).slice(0, 25)}` };
  },
  // esctools.js — jadwalShalat
  async waktusholat(q) {
    const d = (await (await get(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(q)}&country=Indonesia&method=20`)).json())?.data, t = d?.timings;
    if (!t) throw new Error("Kota tidak ditemukan.");
    return { type: "text", v: `Jadwal Shalat — ${q}\n${d.date?.readable || ""}\n\n` + [["Imsak", t.Imsak], ["Subuh", t.Fajr], ["Terbit", t.Sunrise], ["Dzuhur", t.Dhuhr], ["Ashar", t.Asr], ["Maghrib", t.Maghrib], ["Isya", t.Isha]].map(([n, v]) => `${n.padEnd(8)} ${String(v).slice(0, 5)}`).join("\n") + "\n\nSumber: aladhan.com • metode Kemenag RI" };
  },
  // encryptHandler.js / decryptHandler.js (lihat jstools.js)
  async sub4unlock(q) {
    const d = await (await get(`http://api.ikyyxd.my.id/tools/skip/sub4unlock?url=${encodeURIComponent(q)}`, {}, 30000)).json();
    if (!d?.ok || !d?.payload?.download_link) throw new Error("Gagal memproses link");
    return { type: "links", v: [{ t: "Buka link download", u: d.payload.download_link }] };
  },
  async mediafire(q) {
    let u; try { u = new URL(q); } catch { throw new Error("URL MediaFire tidak valid."); }
    const h = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || !(h === "mediafire.com" || h.endsWith(".mediafire.com"))) throw new Error("Hanya link HTTPS dari domain MediaFire yang didukung.");
    const html = await (await get(u.toString(), { headers: { "User-Agent": UA } }, 30000)).text();
    const tag = (html.match(/<a[^>]*id=["']downloadButton["'][^>]*>/i) || html.match(/<a[^>]*class=["'][^"']*input[^"']*["'][^>]*href=["'][^"']*download[^"']*["'][^>]*>/i) || [])[0] || "";
    const href = (tag.match(/href=["']([^"']+)["']/i) || [])[1];
    if (!href) throw new Error("Link download tidak ditemukan; link mungkin privat atau berubah.");
    const direct = new URL(href, "https://www.mediafire.com"), dh = direct.hostname.toLowerCase();
    if (direct.protocol !== "https:" || !(dh === "mediafire.com" || dh.endsWith(".mediafire.com"))) throw new Error("URL download mengarah ke domain yang tidak didukung.");
    const name = (html.match(/class=["']filename["'][^>]*>([^<]+)</i) || [])[1] || "File MediaFire", size = (html.match(/class=["']filesize["'][^>]*>([^<]+)</i) || [])[1] || "";
    return { type: "links", title: `${name.trim()}${size ? " (" + size.trim() + ")" : ""}`, v: [{ t: "Unduh file", u: direct.toString() }] };
  },
  // qcHandler.js
  async qc(q) {
    const body = { messages: [{ from: { id: 1, first_name: "User", last_name: "", name: "User", photo: { url: "" } }, text: q, entities: [], avatar: true, media: { url: "" }, mediaType: "", replyMessage: { name: "", text: "", entities: [], chatId: 1 } }], backgroundColor: "#292232", width: 512, height: 512, scale: 2, type: "quote", format: "png", emojiStyle: "apple" };
    const r = await get("https://brat.siputzx.my.id/quoted", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, 30000);
    return { type: "img", src: `data:${r.headers.get("content-type") || "image/png"};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}` };
  },
  // jereApiHandler.js — butuh JERE_API_KEY (tidak ada di script, isi di Netlify env)
  async jere(q) {
    if (!CFG.JERE_API_KEY) throw new Error("JERE_API_KEY belum diisi (tidak ada di config.js script)");
    const r = await fetch(`${CFG.JERE_API_BASE.replace(/\/+$/, "")}/api/ai/chat?prompt=${encodeURIComponent(q)}&apikey=${encodeURIComponent(CFG.JERE_API_KEY)}`, { headers: { Accept: "application/json", "User-Agent": "BuildXMD/10.20" } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d?.status === false) throw new Error(`JERE-API menolak permintaan: ${String(d?.error || d?.message || "HTTP " + r.status).slice(0, 180)}`);
    const t = [d.result, d.response, d.answer, d.text, d.message, d.data?.result, d.data?.response, d.data?.answer, d.data?.text, d.data?.message, d.choices?.[0]?.message?.content].find((v) => typeof v === "string" && v.trim());
    if (!t) throw new Error("Respons JERE-API kosong atau format tidak dikenal");
    return { type: "text", v: t.trim() };
  },
  // rchHandler.js
  async rchwa(q) {
    const a = q.split(/\s+/), link = a[0], emo = a.slice(1).join(" ").replace(/,/g, " ").split(/\s+/).filter((e) => e.trim()).join(",");
    if (!link || !emo) throw new Error("Format: link-post emoji1 emoji2");
    const d = await (await get(`https://react.whyux-xec.my.id/api/rch?link=${encodeURIComponent(link)}&emoji=${encodeURIComponent(emo)}`, { headers: { "x-api-key": CFG.RCH_API_KEY } }, 30000)).json();
    if (!d.success) throw new Error(d.error || d.details?.message || "Gagal mengirim reaksi");
    return { type: "text", v: "Reaksi berhasil dikirim." };
  },
  // jereApiHandler.js (handleJereGrok -> requestJereGrok, endpoint /api/ai/grokai)
  async groq(q) {
    if (!CFG.JERE_API_KEY) throw new Error("JERE_API_KEY belum diisi (tidak ada di config.js script)");
    const r = await fetch(`${CFG.JERE_API_BASE.replace(/\/+$/, "")}/api/ai/grokai?text=${encodeURIComponent(q)}&apikey=${encodeURIComponent(CFG.JERE_API_KEY)}`, { headers: { Accept: "application/json", "User-Agent": "BuildXMD/10.21" } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d?.status === false) throw new Error(`JERE Grok menolak permintaan: ${String(d?.error || d?.message || "HTTP " + r.status).slice(0, 180)}`);
    const t = [d.result, d.response, d.answer, d.text, d.message, d.data?.result, d.data?.response, d.data?.answer, d.data?.text, d.data?.message].find((v) => typeof v === "string" && v.trim());
    if (!t) throw new Error("Respons GROQ kosong atau format tidak dikenal");
    return { type: "text", v: t.trim() };
  },
  // esctools.js logoMaker — URL persis dari script; LOGO_API_KEY kosong di config.js aslinya juga
  async logo(q, b) {
    if (!CFG.LOGO_API_KEY) throw new Error("LOGO_API_KEY belum diisi di config.js (sama seperti pada bot aslinya)");
    const logos = require("../../data/logos.json"), r = logos.find((x) => x.names.includes(b.sel));
    if (!r) throw new Error("Template logo tidak ditemukan");
    const parts = String(q || "").split("|").map((x) => x.trim());
    const params = { text: parts[0] || "" };
    if (r.keys.includes("text2")) params.text2 = parts[1] || "";
    if (r.optkey) params[r.optkey] = b.opt2 || r.options[0];
    params.apikey = CFG.LOGO_API_KEY;
    const d = await (await get(`${CFG.LOGO_API_URL}${r.base}/${b.sel}?${new URLSearchParams(params)}`, {}, 40000)).json();
    const u = d?.result?.url || d?.result || d?.url;
    if (!u) throw new Error("Gagal membuat logo");
    return { type: "gallery", v: [u] };
  },
  // songHandler.js handlePlay — cari video lalu ambil audio dari lexcode (sama seperti ytmp3)
  async hdvid(q, b) {
    const m = /^data:([^;]+);base64,(.+)$/.exec(b.img || ""); if (!m) throw new Error("Pilih video dulu");
    const f = new FormData(); f.append("file", new Blob([Buffer.from(m[2], "base64")], { type: m[1] }), "upload.mp4"); f.append("ttl", "");
    const up = await (await get("https://api.nexray.eu.cc/upload", { method: "POST", body: f }, 60000)).json();
    if (!up?.status || !up?.result?.url) throw new Error(up?.message || "Upload video gagal");
    const d = await (await get(`https://api.nexray.eu.cc/tools/hdvideo?url=${encodeURIComponent(up.result.url)}`, { headers: { "User-Agent": UA } }, 120000)).json();
    if (!d?.status || !d?.result) throw new Error(d?.message || "Gagal memproses video");
    return { type: "links", v: [{ t: "Unduh video HD", u: d.result }] };
  },
  // aivideoHandler.js Text2Video.create — langkah 1/2 (submit); polling dilakukan dari browser lewat teks2video_poll
  async teks2video(q) {
    const f = new FormData(); f.append("prompt", q || "");
    const d = await (await get("https://www.freeaivideos.org/api/video_generation", { method: "POST", headers: { "user-agent": "NB Android/1.0.0", origin: "https://www.freeaivideos.org", referer: "https://www.freeaivideos.org/" }, body: f }, 60000)).json();
    if (!d?.request_id) throw new Error("Gagal memulai pembuatan video");
    return { type: "job", id: d.request_id };
  },
  // aivideoHandler.js Text2Video.polling — langkah 2/2, dipanggil berulang oleh browser
  async teks2video_poll(q) {
    const d = await (await get(`https://www.freeaivideos.org/api/video_generation?request_id=${encodeURIComponent(q)}&prompt=`, { headers: { "user-agent": "NB Android/1.0.0", origin: "https://www.freeaivideos.org", referer: "https://www.freeaivideos.org/" } }, 20000)).json();
    return { type: "poll", done: !!d?.video_url, v: d?.video_url || "" };
  },
  // iqcv2Handler.js / iqccanvasHandler.js / iqcpinkHandler.js dirender ulang lewat renderer quote yang sama dengan /qc
  // (canvas @napi-rs + font/asset remote dari handler asli rapuh di serverless; variasi gaya dipakai sebagai ganti)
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
