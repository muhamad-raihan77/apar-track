"use client";

import { useEffect } from "react";

// Set konfigurasi runtime dari env (.env.local), lalu muat script legacy
// berurutan (data.js -> app.js) setelah markup ada di DOM.
// app.js membaca elemen DOM & global dari data.js saat dijalankan.
export default function LegacyApp({ markup, env }) {
  useEffect(() => {
    if (window.__APAR_LEGACY_LOADED__) return;
    window.__APAR_LEGACY_LOADED__ = true;

    window.__ENV__ = {
      SUPABASE_URL: env.SUPABASE_URL,
      ANON_KEY: env.ANON_KEY
    };
    window.__APP_BASE_URL__ = env.APP_BASE_URL;

    const sources = ["/data.js", "/app.js"];
    let index = 0;

    const loadNext = () => {
      if (index >= sources.length) return;
      const script = document.createElement("script");
      script.src = sources[index++];
      script.async = false;
      script.onload = loadNext;
      script.onerror = loadNext;
      document.body.appendChild(script);
    };

    loadNext();
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}
