import fs from "fs";
import path from "path";
import LegacyApp from "./legacy-app";

// Membaca markup aplikasi dari index.html (sumber tunggal) saat render,
// lalu merendernya lewat komponen klien. Logika (data.js, app.js) tetap
// dipakai apa adanya dari folder public.
function loadLegacyMarkup() {
  const html = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  let markup = bodyMatch ? bodyMatch[1] : "";
  // Buang tag <script> lama; script dimuat terpisah lewat komponen klien.
  markup = markup.replace(/<script[\s\S]*?<\/script>/gi, "");
  return markup;
}

export default function Page() {
  const markup = loadLegacyMarkup();

  // Konfigurasi Supabase dibaca dari .env.local (TIDAK ikut ke GitHub).
  const env = {
    SUPABASE_URL: process.env.SUPABASE_URL || "",
    ANON_KEY: process.env.SUPABASE_ANON_KEY || "",
    APP_BASE_URL: process.env.APP_BASE_URL || ""
  };

  return <LegacyApp markup={markup} env={env} />;
}
