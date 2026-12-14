// Disalin dari modules/iqcv2Handler.js (perintah /iqcstc di script), logika canvas tidak diubah.
// Path asset dipindah dari process.cwd()/assets ke /tmp karena Netlify Functions hanya bisa menulis ke /tmp.
const { json } = require("./_shared");
const { createCanvas, GlobalFonts, loadImage } = require("@napi-rs/canvas");
const https = require("https");
const path = require("path");
const fs = require("fs");

const ROOT_DIR = "/tmp/acel-iqc-sticker";
const ASSETS_DIR = path.join(ROOT_DIR, "assets");
const FONTS_DIR = path.join(ASSETS_DIR, "fonts");
const BG_DIR = path.join(ASSETS_DIR, "backgrounds");
const COLOR_FILE = path.join(ROOT_DIR, ".color_index");

const REMOTE_ASSETS = [
  { url: "https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/Font/SFPRODISPLAYREGULAR.OTF", dest: path.join(FONTS_DIR, "SFPRODISPLAYREGULAR.OTF") },
  { url: "https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/Font/SFPRODISPLAYSEMIBOLD.ttf", dest: path.join(FONTS_DIR, "SFPRODISPLAYSEMIBOLD.ttf") },
  { url: "https://raw.githubusercontent.com/Ditzzx-vibecoder/Assets/main/Image/bg.jpg", dest: path.join(BG_DIR, "bg.jpg") },
];

const WA_COLORS = ["#E53935", "#D81B60", "#8E24AA", "#5E35B1", "#1E88E5", "#039BE5", "#00897B", "#43A047", "#F4511E", "#FB8C00"];

function getNextColor() {
  let idx = 0;
  if (fs.existsSync(COLOR_FILE)) idx = parseInt(fs.readFileSync(COLOR_FILE, "utf8")) || 0;
  const color = WA_COLORS[idx % WA_COLORS.length];
  try { fs.mkdirSync(ROOT_DIR, { recursive: true }); fs.writeFileSync(COLOR_FILE, String((idx + 1) % WA_COLORS.length)); } catch (_) {}
  return color;
}

const config = {
  canvas: { width: 1920, height: 3413 },
  safeZones: {
    namaAtas: { a: 980, b: 1080, c: 250, d: 630, fontSize: 55, maxChars: 25, font: "SFProSemiBold", align: "left" },
    foto: { a: 1125, b: 1713, c: 240, d: 830, radius: 28 },
    waktu: { a: 1750, b: 1860, c: 233, d: 424, fontSize: 45, maxChars: 10, font: "SFProRegular", textColor: "#555555", align: "center" },
    namaBawah: { a: 2701, b: 2880, c: 700, d: 1160, centerY: 2787, fontSize: 67, maxChars: 25, font: "SFProSemiBold", textColor: "#100e0e", align: "left" },
  },
};

function download(url, dest) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(dest) && fs.statSync(dest).size > 0) return resolve();
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
        file.close(() => { if (fs.existsSync(dest)) fs.unlinkSync(dest); download(res.headers.location, dest).then(resolve).catch(reject); });
        return;
      }
      if (res.statusCode !== 200) { file.close(() => { if (fs.existsSync(dest)) fs.unlinkSync(dest); reject(new Error(`HTTP ${res.statusCode} untuk ${url}`)); }); return; }
      res.pipe(file);
      file.on("finish", () => { file.close(() => { if (!fs.existsSync(dest) || fs.statSync(dest).size <= 0) reject(new Error(`Asset gagal disimpan: ${dest}`)); else resolve(); }); });
    }).on("error", (err) => { file.close(() => { if (fs.existsSync(dest)) fs.unlinkSync(dest); reject(err); }); });
  });
}
async function downloadAll() { for (const a of REMOTE_ASSETS) await download(a.url, a.dest); }

function findFontFile(dir, basenames) {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir);
  for (const base of basenames) { const m = files.find((f) => f.toLowerCase() === base.toLowerCase()); if (m) return path.join(dir, m); }
  return null;
}
function registerFont(family, ...basenames) {
  const file = findFontFile(FONTS_DIR, basenames);
  if (!file) throw new Error(`Font tidak ditemukan: ${family}`);
  GlobalFonts.registerFromPath(file, family);
  if (!GlobalFonts.families.some((f) => f.family === family)) throw new Error(`Gagal register font: ${family}`);
}
let fontsLoaded = false;
function loadFonts() {
  if (fontsLoaded) return;
  registerFont("SFProSemiBold", "SFPRODISPLAYSEMIBOLD.TTF", "SFPRODISPLAYSEMIBOLD.OTF");
  registerFont("SFProRegular", "SFPRODISPLAYREGULAR.OTF", "SFPRODISPLAYREGULAR.TTF");
  fontsLoaded = true;
}
function roundedClipPath(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function drawText(ctx, text, zone, textColor) {
  const { a, b, c, d, fontSize, maxChars, font, align, fontWeight, centerY } = zone;
  const str = String(text).slice(0, maxChars);
  const boxW = d - c, boxH = b - a, cy = centerY !== undefined ? centerY : a + boxH / 2;
  const weight = fontWeight || (font === "SFProSemiBold" ? "bold" : "normal");
  let size = fontSize;
  ctx.textBaseline = "middle";
  while (size > 12) { ctx.font = `${weight} ${size}px ${font}`; if (ctx.measureText(str).width <= boxW) break; size -= 1; }
  ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = textColor; ctx.shadowColor = "transparent";
  if (align === "center") { ctx.textAlign = "center"; ctx.fillText(str, c + boxW / 2, cy); } else { ctx.textAlign = "left"; ctx.fillText(str, c, cy); }
}
async function drawFoto(ctx, imageBuffer, zone) {
  const { a, b, c, d, radius } = zone;
  const x = c, y = a, w = d - c, h = b - a, r = radius || 28;
  const img = await loadImage(imageBuffer);
  const imgRatio = img.width / img.height, boxRatio = w / h;
  ctx.save(); roundedClipPath(ctx, x, y, w, h, r); ctx.clip();
  ctx.filter = "blur(28px)"; ctx.drawImage(img, x - 40, y - 40, w + 80, h + 80); ctx.filter = "none";
  let fw, fh;
  if (imgRatio > boxRatio) { fw = w; fh = fw / imgRatio; } else { fh = h; fw = fh * imgRatio; }
  ctx.drawImage(img, x + (w - fw) / 2, y + (h - fh) / 2, fw, fh);
  ctx.restore();
}
async function generateIqcImage(nama, waktu, imageBuffer) {
  loadFonts();
  const namaColor = getNextColor();
  const { width, height } = config.canvas;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const bgPath = path.join(BG_DIR, "bg.jpg");
  if (fs.existsSync(bgPath) && fs.statSync(bgPath).size > 0) ctx.drawImage(await loadImage(bgPath), 0, 0, width, height);
  else { ctx.fillStyle = "#f0ece4"; ctx.fillRect(0, 0, width, height); }
  await drawFoto(ctx, imageBuffer, config.safeZones.foto);
  drawText(ctx, nama, config.safeZones.namaAtas, namaColor);
  drawText(ctx, waktu, config.safeZones.waktu, config.safeZones.waktu.textColor);
  drawText(ctx, nama, config.safeZones.namaBawah, config.safeZones.namaBawah.textColor);
  return canvas.toBuffer("image/png");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Gunakan POST" });
  try {
    const b = JSON.parse(event.body || "{}");
    const nama = String(b.q || "").trim().slice(0, 25);
    if (!nama) return json(400, { error: "Isi nama dulu." });
    if (!b.img) return json(400, { error: "Pilih foto/stiker dulu." });
    const m = /^data:([^;]+);base64,(.+)$/.exec(b.img);
    if (!m) return json(400, { error: "File tidak valid." });
    const imageBuffer = Buffer.from(m[2], "base64");

    const now = new Date(), wib = new Date(now.getTime() + 7 * 3600 * 1000);
    const waktu = `${String(wib.getUTCHours()).padStart(2, "0")}.${String(wib.getUTCMinutes()).padStart(2, "0")}`;

    await downloadAll();
    const buffer = await generateIqcImage(nama, waktu, imageBuffer);
    return json(200, { type: "img", src: `data:image/png;base64,${buffer.toString("base64")}` });
  } catch (e) { return json(502, { error: e.message }); }
};
