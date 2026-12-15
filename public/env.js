// env.js — Konfigurasi runtime APAR-Track (Supabase URL & Publishable Key publik).
window.__ENV__ = window.__ENV__ || {
  SUPABASE_URL: "https://REDACTED_REF.supabase.co",
  ANON_KEY: "REDACTED_KEY"
};

// Opsional: isi URL publik aplikasi (mis. saat sudah di-hosting) agar QR selalu
// mengarah ke domain tersebut. Biarkan kosong untuk memakai origin saat ini.
window.__APP_BASE_URL__ = window.__APP_BASE_URL__ || "";
