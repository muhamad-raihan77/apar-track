import fs from "fs";
import path from "path";
import LegacyApp from "./legacy-app";

// Membaca markup aplikasi dari index.html (sumber tunggal) saat build/render,
// lalu merendernya melalui komponen legacy. Logika (env.js, data.js, app.js)
// tetap dipakai apa adanya dari folder public sehingga tidak ada logika yang berubah.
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
  return <LegacyApp markup={markup} />;
}
