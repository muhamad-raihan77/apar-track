// env.js — Mengambil Environment Variables Vercel (SUPABASE_URL & ANON_KEY) saat build,
// dengan fallback ke URL & Publishable Key publik proyek APAR-Track (tanpa secret/service_role key).
window.__ENV__ = window.__ENV__ || {
  SUPABASE_URL: "https://REDACTED_REF.supabase.co",
  ANON_KEY: "REDACTED_KEY"
};
