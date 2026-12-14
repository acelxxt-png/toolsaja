// Disalin dari config.js script bot (hanya yang dipakai fitur web). process.env menang atas nilai default,
// jadi untuk produksi isi lewat Netlify > Site settings > Environment variables dan hapus nilai di bawah.
module.exports = {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "AQ.Ab8RN6LSL-eP6ClzAt7YQofPUykkEMjogKxOoGnrk7wix6mA-w",
  CLAUDE_API_KEY: process.env.CLAUDE_API_KEY || "sk_xof_16fa7fb7752a5605395dac395bc4eb78",
  CLAUDE_API_URL: process.env.CLAUDE_API_URL || "https://don-moreover-tea-tobacco.trycloudflare.com/api/respon/endpoint/ai/claude-haiku-4.5-landing",
  TIKTOK2_API: process.env.TIKTOK2_API || "https://r-bots-free-apis.co08.art/api/tiktok2",
  ANGKASA_API_BASE: process.env.ANGKASA_API_BASE || "https://api.betabotz.eu.org/api",
  ANGKASA_API_KEY: process.env.ANGKASA_API_KEY || "",
  LOGO_API_URL: process.env.LOGO_API_URL || "https://ndikz.my.id",
  LOGO_API_KEY: process.env.LOGO_API_KEY || "",
  GEMINI_MODELS: ["gemini-3.5-flash","gemini-3.1-flash-lite","gemini-3-flash-preview"],
  RCH_API_KEY: process.env.RCH_API_KEY || "c97d9437c6b686e051e7bb4adc59e68a6c34fee821ef0ba859a54950ad344bf4",
  JERE_API_KEY: process.env.JERE_API_KEY || "",
  JERE_API_BASE: process.env.JERE_API_BASE || "https://api.jerexd.my.id",
  LOGO_API_URL: process.env.LOGO_API_URL || "https://ndikz.my.id",
  LOGO_API_KEY: process.env.LOGO_API_KEY || "",
  TIKTOK2_API: process.env.TIKTOK2_API || "https://r-bots-free-apis.co08.art/api/tiktok2",
  // Dipakai untuk menggerbangi fitur sensitif (Subdomain) supaya tidak bisa dipicu sembarang pengunjung.
  // WAJIB diisi sendiri di Netlify env — sengaja kosong di sini.
  ADMIN_KEY: process.env.ADMIN_KEY || "",
};
