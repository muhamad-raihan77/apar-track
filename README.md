# APAR-Track

Aplikasi web untuk inspeksi & monitoring Alat Pemadam Api Ringan (APAR) berbasis barcode/QR,
dengan penyimpanan data di Supabase.

## Teknologi
- Next.js 14 (App Router)
- Tailwind CSS (via CDN)
- Supabase (REST/PostgREST)
- qrcodejs (generate QR) & html5-qrcode (scan kamera)

## Prasyarat
- Node.js 18+ (disarankan 20/22)
- npm

## Cara Menjalankan (untuk yang meng-clone)
1. Clone repo lalu masuk ke foldernya:
   ```
   git clone https://github.com/muhamad-raihan77/apar-track.git
   cd apar-track
   ```
2. Install dependency:
   ```
   npm install
   ```
3. Siapkan konfigurasi:
   - Salin `.env.example` menjadi `.env.local`
   - Isi nilainya dari dashboard Supabase: **Project Settings -> API**
     - Windows: `copy .env.example .env.local`
     - macOS/Linux: `cp .env.example .env.local`
4. (Opsional, sekali saja) Siapkan tabel di Supabase: jalankan isi `supabase-setup.sql`
   di Supabase **SQL Editor**.
5. Jalankan aplikasi:
   ```
   npm run dev
   ```
   Buka http://localhost:3000

## Konfigurasi `.env.local`
| Variabel             | Wajib | Keterangan                                             |
| -------------------- | ----- | ------------------------------------------------------ |
| `SUPABASE_URL`       | Ya    | Project URL Supabase                                   |
| `SUPABASE_ANON_KEY`  | Ya    | Publishable / anon key Supabase                        |
| `APP_BASE_URL`       | Tidak | URL publik app agar QR menuju domain tetap (opsional)  |

> `.env.local` **tidak** ikut ke GitHub (sudah diabaikan `.gitignore`). Jangan pernah
> commit file yang berisi key.

## Akun admin (login aplikasi)
- Email: `admin@pabrik.com`
- Password: `admin@123#`
- Ubah di `public/data.js` bila perlu.

## Scan dari HP (satu WiFi dengan komputer)
1. Jalankan dev server dengan host LAN:
   ```
   npx next dev -H 0.0.0.0
   ```
2. Cari IP komputer (Windows: `ipconfig`), lalu buka dari HP: `http://<IP-KOMPUTER>:3000`
3. QR yang digenerate otomatis mengarah ke alamat tersebut, sehingga hasil scan terbuka di HP.

## Struktur singkat
```
app/
  layout.jsx      # layout root + CDN (Tailwind, qrcodejs, html5-qrcode) + CSS print
  page.jsx        # membaca markup dari index.html & mengirim konfigurasi .env.local
  legacy-app.jsx  # memuat data.js & app.js setelah DOM siap
public/
  data.js         # data awal, akun admin, konfigurasi Supabase (dari window.__ENV__)
  app.js          # seluruh logika aplikasi (CRUD, scan, QR, Supabase, dsb.)
index.html        # markup UI aplikasi (sumber tampilan)
supabase-setup.sql
```

## Keamanan
- Kredensial hanya ada di `.env.local` (lokal, tidak ter-commit).
- Key yang dipakai adalah **publishable/anon key** (memang untuk sisi klien).
  Pastikan Row Level Security (RLS) di Supabase sudah diatur seperti `supabase-setup.sql`.

lisensi by: Muhamad Raihan
