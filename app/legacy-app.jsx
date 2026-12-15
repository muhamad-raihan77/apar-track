"use client";

import { useEffect } from "react";

// Script legacy dimuat berurutan (env.js -> data.js -> app.js) setelah markup ada di DOM,
// karena app.js membaca elemen DOM & global dari data.js saat dijalankan.
export default function LegacyApp({ markup }) {
  useEffect(() => {
    if (window.__APAR_LEGACY_LOADED__) return;
    window.__APAR_LEGACY_LOADED__ = true;

    const sources = ["/env.js", "/data.js", "/app.js"];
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
