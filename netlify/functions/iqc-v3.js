// Disalin dari modules/iqcpinkHandler.js (perintah /iqcv3 di script), logika canvas tidak diubah.
// Satu perbaikan kecil: array emoji reaksi di script aslinya berisi 6 string kosong ["","","","","",""]
// (bug yang sudah ada di script — reaksinya memang tidak tampil di bot). Di sini dipakai 6 emoji yang
// sama dengan IQC V2 (❤️🔥👍😂😮😢), karena komentar di iqccanvasHandler.js sendiri bilang set kosong
// itu bug yang sudah diperbaiki di V2 tapi kelewat di V3.
const { json } = require("./_shared");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");
const { writeFile, mkdir, readFile } = require("fs/promises");
const { existsSync } = require("fs");
const { join } = require("path");

const DIR = "/tmp/acel-iqc-v3/fonts";
const APPLE_EMOJI_JSON_URL = "https://media.githubusercontent.com/media/Ditzzx-vibecoder/entahlah/main/emoji-apple.json";
const APPLE_EMOJI_JSON_LOCAL = join(DIR, "emoji-apple-image.json");
const BG_URL_V3 = "https://raw.githubusercontent.com/ryyntwx/allimagerin/refs/heads/main/Iqcbyrin.png";
const BG_LOCAL_V3 = join(DIR, "Iqcbyrin.png");
const INTER_FONTS_V3 = [{ url: "https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff2", file: "Inter-Regular.ttf" }];
const EMOJI_REGEX_V3 = /(\p{Extended_Pictographic})/gu;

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
async function drawTextWithEmojisV3(ctx, text, x, y, fontSize) {
  const parts = text.split(EMOJI_REGEX_V3);
  let cx = x;
  for (const part of parts) {
    if (!part) continue;
    if (/\p{Extended_Pictographic}/u.test(part)) { const s = fontSize * 1.05; await drawAppleEmoji(ctx, part, cx + s / 2, y, s); cx += s; }
    else { ctx.fillText(part, cx, y); cx += ctx.measureText(part).width; }
  }
}
function wrapTextV3(ctx, text, maxWidth, fontSize) {
  ctx.font = `500 ${fontSize}px Inter`;
  const words = text.split(" "); const lines = []; let cur = "";
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (word.includes("\n")) {
      const parts = word.split("\n");
      for (let j = 0; j < parts.length; j++) {
        const test = cur + (cur ? " " : "") + parts[j];
        if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = parts[j]; } else cur = test;
        if (j < parts.length - 1) { lines.push(cur); cur = ""; }
      }
      continue;
    }
    const test = cur + (cur ? " " : "") + word;
    if (ctx.measureText(test).width > maxWidth && i > 0) { lines.push(cur); cur = word; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawRoundedRectV3(ctx, x, y, w, h, r) {
  if (r > w / 2) r = w / 2; if (r > h / 2) r = h / 2;
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

async function render(quote) {
  await mkdir(DIR, { recursive: true });
  for (const f of INTER_FONTS_V3) {
    const dest = join(DIR, f.file);
    if (!existsSync(dest)) await writeFile(dest, await downloadFile(f.url));
    GlobalFonts.registerFromPath(dest, "Inter");
  }
  await loadAppleEmojiMap();
  if (!existsSync(BG_LOCAL_V3)) await writeFile(BG_LOCAL_V3, await downloadFile(BG_URL_V3));

  const now = new Date(); now.setHours(now.getHours() + 7);
  const timeStr = `${String(now.getHours()).padStart(2, "0")}.${String(now.getMinutes()).padStart(2, "0")}`;

  const BG_W = 906, BG_H = 1736, SX = BG_W / 1080, SY = BG_H / 2280;
  const canvas = createCanvas(BG_W, BG_H);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(await loadImage(BG_LOCAL_V3), 0, 0, BG_W, BG_H);

  const rightPadding = Math.round(80 * SX), textPaddingX = Math.round(36 * SX), paddingTop = Math.round(28 * SY), paddingBottom = Math.round(28 * SY);
  const bRadius = Math.round(32 * SX), menuTopBorderY = Math.round(1276 * SY), timeFontSize = Math.round(23 * SX), bubbleWidth = Math.round(746 * SX), fontSize = Math.round(45 * SX);

  ctx.font = `600 ${timeFontSize}px Inter`;
  const timeMetrics = ctx.measureText(timeStr);
  const ticksWidth = Math.round(34 * SX);
  const timestampWidth = timeMetrics.width + ticksWidth + Math.round(12 * SX);
  const timestampHeight = timeFontSize;

  const textLimitW = bubbleWidth - textPaddingX * 2;
  ctx.font = `500 ${fontSize}px Inter`;
  const textLines = wrapTextV3(ctx, quote, textLimitW, fontSize);
  const lineWidths = textLines.map((l) => ctx.measureText(l).width);
  const maxLineWidth = Math.max(...lineWidths, 0);

  let bubbleActualW = 0, timestampOnNewRow = false;
  const minBubbleW = Math.round(280 * SX);
  if (textLines.length === 1) bubbleActualW = maxLineWidth + textPaddingX * 2 + timestampWidth + Math.round(35 * SX);
  else {
    const lastLineWidth = lineWidths[textLines.length - 1] || 0;
    if (lastLineWidth + timestampWidth + Math.round(35 * SX) <= maxLineWidth) bubbleActualW = maxLineWidth + textPaddingX * 2;
    else if (lastLineWidth + timestampWidth + Math.round(35 * SX) <= textLimitW) bubbleActualW = lastLineWidth + timestampWidth + Math.round(35 * SX) + textPaddingX * 2;
    else { bubbleActualW = maxLineWidth + textPaddingX * 2; timestampOnNewRow = true; }
  }
  if (bubbleActualW < minBubbleW) bubbleActualW = minBubbleW;
  if (bubbleActualW > bubbleWidth) bubbleActualW = bubbleWidth;

  const bubbleX = BG_W - bubbleActualW - rightPadding;
  const lineGap = Math.round(12 * SY);
  const textTotalHeight = textLines.length * fontSize + (textLines.length - 1) * lineGap;
  const bubbleHeight = timestampOnNewRow ? paddingTop + textTotalHeight + Math.round(16 * SY) + timestampHeight + paddingBottom : paddingTop + textTotalHeight + paddingBottom;
  const currentBubbleY = menuTopBorderY - bubbleHeight - Math.round(28 * SY);

  ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.05)"; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6; ctx.fillStyle = "#ffc5d5";
  drawRoundedRectV3(ctx, bubbleX, currentBubbleY, bubbleActualW, bubbleHeight, bRadius); ctx.fill(); ctx.restore();

  ctx.save(); ctx.beginPath();
  ctx.moveTo(bubbleX + bubbleActualW - Math.round(15 * SX), currentBubbleY + bubbleHeight - 5);
  ctx.lineTo(bubbleX + bubbleActualW + Math.round(10 * SX), currentBubbleY + bubbleHeight - 5);
  ctx.quadraticCurveTo(bubbleX + bubbleActualW + Math.round(2 * SX), currentBubbleY + bubbleHeight - Math.round(20 * SY), bubbleX + bubbleActualW - Math.round(1 * SX), currentBubbleY + bubbleHeight - Math.round(32 * SY));
  ctx.closePath(); ctx.fillStyle = "#ffc5d5"; ctx.fill(); ctx.restore();

  ctx.save(); ctx.fillStyle = "#111111"; ctx.font = `400 ${fontSize}px Inter`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  for (let i = 0; i < textLines.length; i++) await drawTextWithEmojisV3(ctx, textLines[i], bubbleX + textPaddingX, currentBubbleY + paddingTop + i * (fontSize + lineGap) + fontSize / 2, fontSize);
  ctx.restore();

  ctx.save();
  let timeX = bubbleX + bubbleActualW - textPaddingX - timestampWidth, timeY;
  if (timestampOnNewRow) timeY = currentBubbleY + bubbleHeight - paddingBottom - timestampHeight + Math.round(4 * SY);
  else { const lastLineTop = currentBubbleY + paddingTop + (textLines.length - 1) * (fontSize + lineGap); timeY = lastLineTop + fontSize - timestampHeight + Math.round(2 * SY); }
  ctx.fillStyle = "#5e4146"; ctx.font = `600 ${timeFontSize}px Inter`; ctx.textBaseline = "top"; ctx.fillText(timeStr, timeX, timeY);

  const tickX = timeX + timeMetrics.width + Math.round(10 * SX);
  const t = (n) => Math.round(n * SX);
  const tickY = timeY + timeFontSize / 2 - t(8);
  ctx.strokeStyle = "#8c1d2c"; ctx.lineWidth = 3.6 * SX; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(tickX, tickY + t(8)); ctx.lineTo(tickX + t(6), tickY + t(14)); ctx.lineTo(tickX + t(16), tickY + t(2)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tickX + t(7), tickY + t(8)); ctx.lineTo(tickX + t(7) + t(6), tickY + t(14)); ctx.lineTo(tickX + t(7) + t(16), tickY + t(2)); ctx.stroke();
  ctx.restore();

  const emojis = ["❤️", "🔥", "👍", "😂", "😮", "😢"];
  const emojiNum = emojis.length, emojiSize = Math.round(90 * SX), emojiSpacing = Math.round(110 * SX), startPad = Math.round(52 * SX), plusBtnW = Math.round(80 * SX);
  const rxHeight = Math.round(160 * SX);
  const rxWidth = startPad + (emojiNum - 1) * emojiSpacing + emojiSpacing * 0.5 + plusBtnW + startPad * 0.5;
  const rxX = bubbleX + bubbleActualW - rxWidth + Math.round(15 * SX);
  const rxY = currentBubbleY - rxHeight - 15;
  const rxRadius = rxHeight / 2;

  ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.10)"; ctx.shadowBlur = 36; ctx.shadowOffsetY = 16; ctx.fillStyle = "#FFFFFF";
  drawRoundedRectV3(ctx, rxX, rxY, rxWidth, rxHeight, rxRadius); ctx.fill(); ctx.restore();

  const emojiCY = rxY + rxHeight / 2;
  for (let i = 0; i < emojiNum; i++) await drawAppleEmoji(ctx, emojis[i], rxX + startPad + i * emojiSpacing, emojiCY, emojiSize);

  const plusX = rxX + startPad + (emojiNum - 1) * emojiSpacing + Math.round(90 * SX), plusY = emojiCY, plusR = Math.round(38 * SX), arm = Math.round(13 * SX);
  ctx.beginPath(); ctx.arc(plusX, plusY, plusR, 0, Math.PI * 2); ctx.fillStyle = "#E5E5EA"; ctx.fill();
  ctx.strokeStyle = "#8E8E93"; ctx.lineWidth = 4.5 * SX; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(plusX - arm, plusY); ctx.lineTo(plusX + arm, plusY); ctx.moveTo(plusX, plusY - arm); ctx.lineTo(plusX, plusY + arm); ctx.stroke();

  return canvas.encode("png");
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Gunakan POST" });
  try {
    const b = JSON.parse(event.body || "{}");
    const quote = String(b.q || "").trim();
    if (!quote) return json(400, { error: "Isi teks pesan dulu, contoh: Danz Ganteng" });
    const buffer = await render(quote);
    return json(200, { type: "img", src: `data:image/png;base64,${Buffer.from(buffer).toString("base64")}` });
  } catch (e) { return json(502, { error: "Gagal membuat IQC Pink V3: " + e.message }); }
};
