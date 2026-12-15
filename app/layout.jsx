import "./globals.css";
import Script from "next/script";

export const metadata = {
  title: "APAR-Track — Sistem Inspeksi & Monitoring APAR Berbasis Barcode"
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <head>
        <Script
          src="https://cdn.tailwindcss.com"
          strategy="beforeInteractive"
        />
        <Script
          src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"
          strategy="beforeInteractive"
        />
        <Script
          src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"
          strategy="beforeInteractive"
        />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
