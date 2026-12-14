// Disalin dari modules/iqccanvasHandler.js (perintah /iqcv2 di script), logika canvas tidak diubah.
// Asset font/emoji/background dipindah ke /tmp (satu-satunya folder yang writable di Netlify Functions).
const { json } = require("./_shared");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");
const { writeFile, mkdir, readFile } = require("fs/promises");
const { existsSync } = require("fs");
const { join } = require("path");

const DIR = "/tmp/acel-iqc-v2/fonts";
const APPLE_EMOJI_JSON_URL = "https://media.githubusercontent.com/media/Ditzzx-vibecoder/entahlah/main/emoji-apple.json";
const APPLE_EMOJI_JSON_LOCAL = join(DIR, "emoji-apple-image.json");
const RIN_BG_URL = "https://raw.githubusercontent.com/ryyntwx/allimagerin/refs/heads/main/iqc-hytam.png";
const RIN_BG_LOCAL = join(DIR, "iqc-hytam.png");
const RIN_FONTS = [{ url: "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff2", file: "Inter-Regular.ttf" }];

let appleEmojiMap = null;
const emojiImageCache = new Map();

async function downloadFile(url) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error("HTTP " + r.status + " untuk " + url);
  return Buffer.from(await r.arrayBuffer());
}
function emojiToUnicode(emoji) { return [...emoji].map((c) => c.codePointAt(0).toString(16).padStart(4, "0")).join("-"); }
async function loadAppleEmojiMap() {
  if (appleEmojiMap) return appleEmojiMap;
  await mkdir(DIR, { recursive: true });
  if (!existsSync(APPLE_EMOJI_JSON_LOCAL)) await writeFile(APPLE_EMOJI_JSON_LOCAL, await downloadFile(APPLE_EMOJI_JSON_URL));
  appleEmojiMap = JSON.parse(await readFile(APPLE_EMOJI_JSON_LOCAL, "utf-8"));
  return appleEmojiMap;
}
async function getEmojiImage(emoji) {
  if (emojiImageCache.has(emoji)) return emojiImageCache.get(emoji);
  const map = await loadAppleEmojiMap();
  const base = emojiToUnicode(emoji);
  const variants = [base, base.replace(/-fe0f/gi, ""), `${base.replace(/-fe0f/gi, "")}-fe0f`, base.toUpperCase(), base.replace(/-fe0f/gi, "").toUpperCase(), base.replace(/-fe0f/gi, "").toUpperCase() + "-FE0F"];
  let b64 = null;
  for (const v of variants) if (map[v]) { b64 = map[v]; break; }
  if (!b64) return null;
  const img = await loadImage(Buffer.from(b64, "base64"));
  emojiImageCache.set(emoji, img);
  return img;
}
async function drawAppleEmoji(ctx, emoji, x, y, size) {
  const img = await getEmojiImage(emoji);
  if (!img) { ctx.fillText(emoji, x, y); return; }
  ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
}
const EMOJI_REGEX = /(\p{Emoji_Modifier_Base}\p{Emoji_Modifier}|\p{Emoji_Presentation}\uFE0F?|\p{Emoji}\uFE0F|[\u{1F1E0}-\u{1F1FF}]{2}|\p{Extended_Pictographic}\uFE0F?)/gu;
function measureTextCustom(ctx, text, fontSize) {
  const parts = text.split(EMOJI_REGEX);
  let w = 0;
  for (const part of parts) { if (!part) continue; EMOJI_REGEX.lastIndex = 0; w += EMOJI_REGEX.test(part) ? fontSize * 1.05 : ctx.measureText(part).width; EMOJI_REGEX.lastIndex = 0; }
  return w;
}
async function drawTextWithEmojis(ctx, text, x, y, fontSize) {
  const parts = text.split(EMOJI_REGEX);
  let cx = x;
  for (const part of parts) {
    if (!part) continue; EMOJI_REGEX.lastIndex = 0;
    if (EMOJI_REGEX.test(part)) { const s = fontSize * 1.05; await drawAppleEmoji(ctx, part, cx + s / 2, y, s); cx += s; }
    else { ctx.fillText(part, cx, y); cx += ctx.measureText(part).width; }
    EMOJI_REGEX.lastIndex = 0;
  }
}
function wrapText(ctx, text, maxWidth, fontSize) {
  ctx.font = `${fontSize}px InterRegular`;
  const words = text.split(" "); const lines = []; let cur = "";
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (word.includes("\n")) {
      const parts = word.split("\n");
      for (let j = 0; j < parts.length; j++) {
        const test = cur + (cur ? " " : "") + parts[j];
        if (measureTextCustom(ctx, test, fontSize) > maxWidth && cur) { lines.push(cur); cur = parts[j]; } else cur = test;
        if (j < parts.length - 1) { lines.push(cur); cur = ""; }
      }
      continue;
    }
    const test = cur + (cur ? " " : "") + word;
    if (measureTextCustom(ctx, test, fontSize) > maxWidth && i > 0) { lines.push(cur); cur = word; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawRoundedRect(ctx, x, y, w, h, r) {
  if (r > w / 2) r = w / 2; if (r > h / 2) r = h / 2;
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

async function render(quote) {
  await mkdir(DIR, { recursive: true });
  for (const f of RIN_FONTS) {
    const dest = join(DIR, f.file);
    if (!existsSync(dest)) await writeFile(dest, await downloadFile(f.url));
    GlobalFonts.registerFromPath(dest, "InterRegular");
  }
  if (!existsSync(RIN_BG_LOCAL)) await writeFile(RIN_BG_LOCAL, await downloadFile(RIN_BG_URL));
  await loadAppleEmojiMap();

  const now = new Date(); now.setHours(now.getHours() + 7);
  const timeStr = `${String(now.getHours()).padStart(2, "0")}.${String(now.getMinutes()).padStart(2, "0")}`;

  const BG_W = 941, BG_H = 1671;
  const canvas = createCanvas(BG_W, BG_H);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(await loadImage(RIN_BG_LOCAL), 0, 0, BG_W, BG_H);

  ctx.fillStyle = "#ffffff"; ctx.font = "27px InterRegular"; ctx.textAlign = "center"; ctx.textBaseline = "top";
  ctx.fillText(timeStr, 463, 8);

  const chatFontSize = 30, maxWidthLimit = 530, lineHeight = chatFontSize + 14, paddingX = 30, paddingY = 20, rad = 28, fixedX = 35, fixedBaseY = 946;
  ctx.font = "22px InterRegular";
  const timeWidth = ctx.measureText(timeStr).width;
  ctx.font = `${chatFontSize}px InterRegular`;
  const chatLines = wrapText(ctx, quote, maxWidthLimit, chatFontSize);
  let longestW = 0;
  chatLines.forEach((l) => { const w = measureTextCustom(ctx, l.trim(), chatFontSize); if (w > longestW) longestW = w; });
  let bubbleW = longestW + paddingX * 2;
  bubbleW = Math.max(bubbleW, timeWidth + 75, 180);
  const finalBubbleHeight = chatLines.length * lineHeight + paddingY + 12 + 22;
  const finalY = fixedBaseY - finalBubbleHeight;

  ctx.fillStyle = "#1c1c1e"; drawRoundedRect(ctx, fixedX, finalY, bubbleW, finalBubbleHeight, rad); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(fixedX + 12, finalY + finalBubbleHeight - 20);
  ctx.quadraticCurveTo(fixedX - 2, finalY + finalBubbleHeight - 4, fixedX - 8, finalY + finalBubbleHeight);
  ctx.quadraticCurveTo(fixedX + 6, finalY + finalBubbleHeight, fixedX + 22, finalY + finalBubbleHeight - 2);
  ctx.closePath(); ctx.fill();

  ctx.save(); ctx.fillStyle = "#ffffff"; ctx.font = `${chatFontSize}px InterRegular`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  for (let i = 0; i < chatLines.length; i++) await drawTextWithEmojis(ctx, chatLines[i].trim(), fixedX + paddingX, finalY + paddingY + i * lineHeight + chatFontSize / 2, chatFontSize);
  ctx.restore();

  ctx.fillStyle = "#727278"; ctx.font = "22px InterRegular"; ctx.textAlign = "right"; ctx.textBaseline = "top";
  ctx.fillText(timeStr, fixedX + bubbleW - 22, finalY + finalBubbleHeight - 38);

  const emojiSize = Math.round(54 * 1.03), emCardH = emojiSize + Math.round(44 * 1.03), emCardW = Math.round(530 * 1.03);
  const emCardX = fixedX + 8, emCardY = finalY - emCardH - 18;
  const emojis = ["❤️", "🔥", "👍", "😂", "😮", "😢"];

  ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 2;
  drawRoundedRect(ctx, emCardX, emCardY, emCardW, emCardH, emCardH / 2); ctx.stroke();
  ctx.fillStyle = "#1c1c1e"; drawRoundedRect(ctx, emCardX, emCardY, emCardW, emCardH, emCardH / 2); ctx.fill();

  const startX = emCardX + 55, spacingX = 76, emojiCY = emCardY + emCardH / 2 + 2;
  for (let i = 0; i < Math.min(emojis.length, 6); i++) await drawAppleEmoji(ctx, emojis[i], startX + i * spacingX, emojiCY, emojiSize);

  ctx.fillStyle = "#8e8e93"; ctx.font = `${Math.round(36 * 1.03)}px InterRegular`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("+", startX + 6 * spacingX - 8, emCardY + emCardH / 2 - 2);

  return canvas.encode("png");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Gunakan POST" });
  try {
    const b = JSON.parse(event.body || "{}");
    const quote = String(b.q || "").trim().slice(0, 260);
    if (!quote) return json(400, { error: "Isi teks pesan dulu, contoh: DanzMods" });
    const buffer = await render(quote);
    return json(200, { type: "img", src: `data:image/png;base64,${Buffer.from(buffer).toString("base64")}` });
  } catch (e) { return json(502, { error: "Gagal membuat IQC Canvas V2: " + e.message }); }
};
