// app.js — Logika SPA APAR-Track (Auth, CRUD, JsBarcode, html5-qrcode, Inspeksi, CSV)

(function () {
  "use strict";

  const STORAGE_KEYS = {
    UNITS: "apar_track_units",
    HISTORY: "apar_track_history",
    SESSION: "apar_track_session",
    RATE_LIMIT: "apar_track_login_rl"
  };

  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCK_DURATION_MS = 60000;
  let rateLimitTimer = null;

  const CHECKLIST_ITEMS = [
    { key: "pressureGauge", label: "Pressure Gauge (indikator tekanan)" },
    { key: "fisikTabung", label: "Fisik tabung" },
    { key: "pinSegel", label: "Pin/segel" },
    { key: "segelNozzle", label: "Segel nozzle" },
    { key: "selangHose", label: "Selang/hose" },
    { key: "nozzle", label: "Nozzle" },
    { key: "co2Berat", label: "CO2 Berat Tidak berkurang 10%" },
    { key: "powderGumpal", label: "Powder Tidak Gumpal" },
    { key: "powderBerat", label: "Powder Berat Tidak berkurang 10%" }
  ];

  // State
  let aparUnits = [];
  let inspectionHistory = [];
  let currentAdmin = null;
  let html5QrCode = null;
  let isScanning = false;
  let pendingScanKode = null;

  // DOM Elements
  const publicScanScreen = document.getElementById("public-scan-screen");
  const loginScreen = document.getElementById("login-screen");
  const appScreen = document.getElementById("app-screen");
  const loginForm = document.getElementById("login-form");
  const loginEmail = document.getElementById("login-email");
  const loginPassword = document.getElementById("login-password");
  const loginError = document.getElementById("login-error");
  const currentAdminNameEl = document.getElementById("current-admin-name");

  const searchInput = document.getElementById("search-input");
  const filterStatus = document.getElementById("filter-status");
  const aparTableBody = document.getElementById("apar-table-body");
  const aparCardList = document.getElementById("apar-card-list");
  const emptyAparState = document.getElementById("empty-apar-state");

  const historyTableBody = document.getElementById("history-table-body");
  const historyCardList = document.getElementById("history-card-list");
  const emptyHistoryState = document.getElementById("empty-history-state");

  const aparModal = document.getElementById("apar-modal");
  const aparModalTitle = document.getElementById("apar-modal-title");
  const aparForm = document.getElementById("apar-form");
  const aparFormError = document.getElementById("apar-form-error");

  const inspectionModal = document.getElementById("inspection-modal");
  const inspectionForm = document.getElementById("inspection-form");
  const checklistContainer = document.getElementById("checklist-container");

  const printModal = document.getElementById("print-modal");
  const printGrid = document.getElementById("print-grid");

  const quickScanList = document.getElementById("quick-scan-list");
  const manualScanForm = document.getElementById("manual-scan-form");
  const manualBarcodeInput = document.getElementById("manual-barcode-input");
  const manualScanError = document.getElementById("manual-scan-error");

  const scannerPlaceholder = document.getElementById("scanner-placeholder");
  const scannerError = document.getElementById("scanner-error");
  const btnStartScan = document.getElementById("btn-start-scan");
  const btnStopScan = document.getElementById("btn-stop-scan");

  // ==================== STORAGE & HELPERS ====================

  function safeParseJson(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function loadStorage() {
    const rawUnits = localStorage.getItem(STORAGE_KEYS.UNITS);
    const rawHistory = localStorage.getItem(STORAGE_KEYS.HISTORY);

    const parsedUnits = safeParseJson(rawUnits, null);
    if (!Array.isArray(parsedUnits)) {
      aparUnits = JSON.parse(JSON.stringify(INITIAL_APAR_DATA));
      localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(aparUnits));
    } else {
      aparUnits = parsedUnits;
    }

    const parsedHistory = safeParseJson(rawHistory, null);
    if (!Array.isArray(parsedHistory)) {
      inspectionHistory = JSON.parse(JSON.stringify(INITIAL_INSPECTION_HISTORY));
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(inspectionHistory));
    } else {
      inspectionHistory = parsedHistory;
    }

    const rawSession = localStorage.getItem(STORAGE_KEYS.SESSION);
    const parsedSession = safeParseJson(rawSession, null);
    currentAdmin = isSessionValid(parsedSession) ? parsedSession : null;
    if (!currentAdmin && rawSession) {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
  }

  function saveUnits() {
    localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(aparUnits));
  }

  function saveHistory() {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(inspectionHistory));
  }

  // ==================== CLOUD DATABASE (SUPABASE REST) ====================

  function isCloudEnabled() {
    return (
      typeof SUPABASE_CONFIG !== "undefined" &&
      Boolean(SUPABASE_CONFIG.url && SUPABASE_CONFIG.url.trim()) &&
      Boolean(SUPABASE_CONFIG.anonKey && SUPABASE_CONFIG.anonKey.trim())
    );
  }

  function getSupabaseBaseUrl() {
    return SUPABASE_CONFIG.url.trim().replace(/\/+$/, "");
  }

  async function cloudFetch(path, options = {}) {
    const baseUrl = getSupabaseBaseUrl();
    const key = SUPABASE_CONFIG.anonKey.trim();
    const headers = {
      apikey: key,
      "Content-Type": "application/json",
      ...(options.headers || {})
    };
    if (key.startsWith("eyJ")) {
      headers.Authorization = `Bearer ${key}`;
    }
    const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
      ...options,
      headers
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Supabase ${res.status}: ${errText}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  function mapUnitFromDb(r) {
    return {
      id: r.id,
      kode: r.kode,
      factory: r.factory,
      lokasi: r.lokasi,
      noApk: r.no_apk,
      jenis: r.jenis,
      kapasitas: r.kapasitas,
      expiredDate: r.expired_date,
      status: r.status,
      lastCheck: r.last_check,
      nextCheck: r.next_check || "-",
      refillTerakhir: r.refill_terakhir || "-",
      refillSelanjutnya: r.refill_selanjutnya || "-",
      hydrotestTerakhir: r.hydrotest_terakhir || "-",
      hydrotestSelanjutnya: r.hydrotest_selanjutnya || "-",
      inspector: r.inspector
    };
  }

  function mapUnitToDb(u) {
    return {
      id: u.id,
      kode: u.kode,
      factory: u.factory,
      lokasi: u.lokasi,
      no_apk: u.noApk,
      jenis: u.jenis,
      kapasitas: u.kapasitas,
      expired_date: u.expiredDate,
      status: u.status,
      last_check: u.lastCheck,
      next_check: u.nextCheck || "-",
      refill_terakhir: u.refillTerakhir || "-",
      refill_selanjutnya: u.refillSelanjutnya || "-",
      hydrotest_terakhir: u.hydrotestTerakhir || "-",
      hydrotest_selanjutnya: u.hydrotestSelanjutnya || "-",
      inspector: u.inspector
    };
  }

  function mapHistoryFromDb(r) {
    return {
      id: r.id,
      kode: r.kode,
      factory: r.factory,
      lokasi: r.lokasi,
      noApk: r.no_apk,
      jenis: r.jenis,
      tekanan: r.tekanan,
      segelPin: r.segel_pin,
      selangNozzle: r.selang_nozzle,
      fisikTabung: r.fisik_tabung,
      rambu: r.rambu,
      statusAkhir: r.status_akhir,
      catatan: r.catatan,
      inspector: r.inspector,
      timestamp: r.timestamp
    };
  }

  function mapHistoryToDb(h) {
    return {
      id: h.id,
      kode: h.kode,
      factory: h.factory,
      lokasi: h.lokasi,
      no_apk: h.noApk,
      jenis: h.jenis,
      tekanan: h.tekanan,
      segel_pin: h.segelPin,
      selang_nozzle: h.selangNozzle,
      fisik_tabung: h.fisikTabung,
      rambu: h.rambu,
      status_akhir: h.statusAkhir,
      catatan: h.catatan,
      inspector: h.inspector,
      timestamp: h.timestamp
    };
  }

  function handleCloudError(err, defaultMsg) {
    console.error("Cloud error:", err);
    const msg = String(err && err.message ? err.message : "");
    if (msg.includes("PGRST205") || msg.includes("404")) {
      showToast("Tabel Supabase belum dibuat. Jalankan supabase-setup.sql di SQL Editor.");
    } else {
      showToast(defaultMsg);
    }
  }

  async function syncFromCloud() {
    if (!isCloudEnabled()) return;
    try {
      const unitsRows = await cloudFetch("apar_units?select=*&order=kode.asc");
      if (Array.isArray(unitsRows) && unitsRows.length === 0) {
        // Seed initial 10 demo units if database is still empty
        await cloudFetch("apar_units", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify(INITIAL_APAR_DATA.map(mapUnitToDb))
        });
        await cloudFetch("apar_history", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify(INITIAL_INSPECTION_HISTORY.map(mapHistoryToDb))
        });
        aparUnits = JSON.parse(JSON.stringify(INITIAL_APAR_DATA));
        inspectionHistory = JSON.parse(JSON.stringify(INITIAL_INSPECTION_HISTORY));
      } else if (Array.isArray(unitsRows)) {
        aparUnits = unitsRows.map(mapUnitFromDb);
        const historyRows = await cloudFetch("apar_history?select=*&order=timestamp.desc");
        if (Array.isArray(historyRows)) {
          inspectionHistory = historyRows.map(mapHistoryFromDb);
        }
      }
      saveUnits();
      saveHistory();
      renderAll();
    } catch (err) {
      handleCloudError(err, "Gagal sinkronisasi database cloud, memakai data lokal.");
    }
  }

  async function upsertUnitCloud(unit) {
    if (!isCloudEnabled()) return;
    try {
      await cloudFetch("apar_units", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify(mapUnitToDb(unit))
      });
    } catch (err) {
      handleCloudError(err, "Gagal simpan unit ke cloud database.");
    }
  }

  async function deleteUnitCloud(id) {
    if (!isCloudEnabled()) return;
    try {
      await cloudFetch(`apar_units?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE"
      });
    } catch (err) {
      handleCloudError(err, "Gagal hapus unit di cloud database.");
    }
  }

  async function insertHistoryCloud(record) {
    if (!isCloudEnabled()) return;
    try {
      await cloudFetch("apar_history", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify(mapHistoryToDb(record))
      });
    } catch (err) {
      handleCloudError(err, "Gagal simpan riwayat ke cloud database.");
    }
  }

  async function resetCloudDemo() {
    if (!isCloudEnabled()) return;
    try {
      await cloudFetch("apar_units?id=neq.__none__", { method: "DELETE" });
      await cloudFetch("apar_history?id=neq.__none__", { method: "DELETE" });
      await cloudFetch("apar_units", {
        method: "POST",
        body: JSON.stringify(INITIAL_APAR_DATA.map(mapUnitToDb))
      });
      await cloudFetch("apar_history", {
        method: "POST",
        body: JSON.stringify(INITIAL_INSPECTION_HISTORY.map(mapHistoryToDb))
      });
    } catch (err) {
      console.error("Cloud reset error:", err);
      showToast("Gagal reset cloud database.");
    }
  }

  function sanitizeInput(str) {
    return String(str ?? "")
      .replace(/<[^>]*>/g, "")
      .replace(/javascript\s*:/gi, "")
      .replace(/on\w+\s*=/gi, "")
      .trim();
  }

  function isSessionValid(sessionObj = currentAdmin) {
    if (!sessionObj || typeof sessionObj !== "object" || !sessionObj.email) {
      return false;
    }
    return ADMIN_ACCOUNTS.some(
      (acc) => acc.email.toLowerCase() === String(sessionObj.email).toLowerCase()
    );
  }

  function requireAuth() {
    if (isSessionValid()) return true;
    currentAdmin = null;
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    aparModal.classList.add("hidden");
    inspectionModal.classList.add("hidden");
    printModal.classList.add("hidden");
    appScreen.classList.add("hidden");
    publicScanScreen.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    showToast("Sesi tidak valid atau berakhir. Silakan login kembali.");
    return false;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTimestamp(date) {
    const pad = (n) => String(n).padStart(2, "0");
    return (
      date.getFullYear() +
      "-" +
      pad(date.getMonth() + 1) +
      "-" +
      pad(date.getDate()) +
      " " +
      pad(date.getHours()) +
      ":" +
      pad(date.getMinutes())
    );
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 3000);
  }

  function getStatusBadgeClass(status) {
    switch (status) {
      case "Layak":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "Perlu Isi Ulang":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "Rusak":
        return "bg-red-50 text-red-700 border-red-200";
      default:
        return "bg-slate-100 text-slate-600 border-slate-200";
    }
  }

  // Domain publik produksi. URL preview/branch Vercel dilindungi login,
  // sehingga QR selalu diarahkan ke domain produksi agar hasil scan tidak meminta login.
  const PUBLIC_APP_BASE_URL = "https://apar-track.vercel.app";

  function buildQrPayload(code) {
    const localBase =
      window.location.protocol === "http:" || window.location.protocol === "https:"
        ? `${window.location.origin}${window.location.pathname}`
        : "";
    const base = PUBLIC_APP_BASE_URL || localBase;
    if (!base) return code;
    return `${base}${base.includes("?") ? "&" : "?"}scan=${encodeURIComponent(code)}`;
  }

  function extractAparCode(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return "";
    try {
      if (/^https?:\/\//i.test(text)) {
        const url = new URL(text);
        const scanParam = url.searchParams.get("scan");
        if (scanParam) return scanParam.trim().toUpperCase();
      }
    } catch (_) {
      // Fallback to raw text
    }
    const match = text.match(/[?&]scan=([^&]+)/i);
    if (match && match[1]) {
      return decodeURIComponent(match[1]).trim().toUpperCase();
    }
    return text.toUpperCase();
  }

  function renderQrCode(containerEl, code, size = 76) {
    if (!containerEl || typeof QRCode === "undefined") return;
    containerEl.innerHTML = "";
    try {
      new QRCode(containerEl, {
        text: buildQrPayload(code),
        width: size,
        height: size,
        colorDark: "#0F172A",
        colorLight: "#FFFFFF",
        correctLevel: QRCode.CorrectLevel.M
      });
    } catch (err) {
      console.error("Gagal render QR Code:", code, err);
    }
  }

  function generateNextKode() {
    let maxNum = 0;
    aparUnits.forEach((u) => {
      const match = String(u.kode).match(/(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    return "APAR-KRW-" + String(maxNum + 1).padStart(3, "0");
  }

  // ==================== AUTHENTICATION ====================

  function handlePendingScanAfterAuth() {
    if (!pendingScanKode || !currentAdmin) return;
    const kodeToOpen = pendingScanKode;
    pendingScanKode = null;
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    const found = openInspectionModal(kodeToOpen);
    if (!found) {
      showToast(`Kode "${kodeToOpen}" tidak ditemukan di Master Data APAR.`);
    }
  }

  async function showPublicScanView(kodeInput) {
    await syncFromCloud();
    const unit = findUnitByScanKey(kodeInput);

    const card = document.getElementById("public-scan-card");
    const notFound = document.getElementById("public-scan-not-found");

    if (!unit) {
      card.classList.add("hidden");
      notFound.classList.remove("hidden");
    } else {
      notFound.classList.add("hidden");
      card.classList.remove("hidden");
      document.getElementById("pub-kode").textContent = unit.kode;
      document.getElementById("pub-noapk").textContent = unit.noApk;
      document.getElementById("pub-lokasi").textContent = unit.lokasi;
      document.getElementById("pub-factory").textContent = unit.factory;
      document.getElementById("pub-jenis").textContent = unit.jenis;
      document.getElementById("pub-kapasitas").textContent = unit.kapasitas;
      document.getElementById("pub-inspector").textContent = unit.inspector || "-";
      document.getElementById("pub-lastcheck").textContent = unit.lastCheck || "-";
      document.getElementById("pub-nextcheck").textContent = unit.nextCheck || "-";
      document.getElementById("pub-refill-last").textContent = unit.refillTerakhir || "-";
      document.getElementById("pub-refill-next").textContent = unit.refillSelanjutnya || unit.expiredDate || "-";
      document.getElementById("pub-hydro-last").textContent = unit.hydrotestTerakhir || "-";
      document.getElementById("pub-hydro-next").textContent = unit.hydrotestSelanjutnya || "-";

      const statusEl = document.getElementById("pub-status");
      statusEl.textContent = unit.status;
      statusEl.className = `px-3 py-1 text-xs font-semibold rounded-full border shrink-0 ${getStatusBadgeClass(unit.status)}`;
    }

    loginScreen.classList.add("hidden");
    appScreen.classList.add("hidden");
    publicScanScreen.classList.remove("hidden");
  }

  document.getElementById("btn-public-to-login").addEventListener("click", () => {
    publicScanScreen.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    const loginScanNotice = document.getElementById("login-scan-notice");
    if (pendingScanKode && loginScanNotice) {
      loginScanNotice.textContent = `Unit ${pendingScanKode} terdeteksi dari QR Code. Silakan login untuk edit / inspeksi.`;
      loginScanNotice.classList.remove("hidden");
    }
  });

  function getRateLimitState() {
    const state = safeParseJson(localStorage.getItem(STORAGE_KEYS.RATE_LIMIT), null);
    if (!state || typeof state !== "object") {
      return { attempts: 0, lockUntil: 0 };
    }
    return {
      attempts: Number(state.attempts) || 0,
      lockUntil: Number(state.lockUntil) || 0
    };
  }

  function saveRateLimitState(state) {
    localStorage.setItem(STORAGE_KEYS.RATE_LIMIT, JSON.stringify(state));
  }

  function applyRateLimitUI() {
    const btnLoginSubmit = document.getElementById("btn-login-submit");
    if (!btnLoginSubmit) return;

    clearInterval(rateLimitTimer);
    const updateCountdown = () => {
      const state = getRateLimitState();
      const remainingMs = state.lockUntil - Date.now();
      if (remainingMs > 0) {
        const secs = Math.ceil(remainingMs / 1000);
        btnLoginSubmit.disabled = true;
        loginError.textContent = `Terlalu banyak percobaan login gagal. Coba lagi dalam ${secs} detik.`;
        loginError.classList.remove("hidden");
        return true;
      }
      if (state.lockUntil > 0) {
        saveRateLimitState({ attempts: 0, lockUntil: 0 });
        loginError.classList.add("hidden");
      }
      btnLoginSubmit.disabled = false;
      return false;
    };

    if (updateCountdown()) {
      rateLimitTimer = setInterval(() => {
        if (!updateCountdown()) {
          clearInterval(rateLimitTimer);
        }
      }, 1000);
    }
  }

  async function updateAuthUI() {
    const loginScanNotice = document.getElementById("login-scan-notice");
    if (isSessionValid()) {
      publicScanScreen.classList.add("hidden");
      loginScreen.classList.add("hidden");
      appScreen.classList.remove("hidden");
      if (loginScanNotice) loginScanNotice.classList.add("hidden");
      currentAdminNameEl.textContent = currentAdmin.name;
      renderAll();
      await syncFromCloud();
      handlePendingScanAfterAuth();
    } else if (pendingScanKode) {
      await showPublicScanView(pendingScanKode);
    } else {
      publicScanScreen.classList.add("hidden");
      appScreen.classList.add("hidden");
      loginScreen.classList.remove("hidden");
      applyRateLimitUI();
    }
  }

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const rl = getRateLimitState();
    if (rl.lockUntil > Date.now()) {
      applyRateLimitUI();
      return;
    }

    const email = sanitizeInput(loginEmail.value).toLowerCase();
    const password = loginPassword.value;

    const matched = ADMIN_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === email && acc.password === password
    );

    if (!matched) {
      const nextAttempts = rl.attempts + 1;
      if (nextAttempts >= MAX_LOGIN_ATTEMPTS) {
        saveRateLimitState({ attempts: nextAttempts, lockUntil: Date.now() + LOCK_DURATION_MS });
        applyRateLimitUI();
      } else {
        saveRateLimitState({ attempts: nextAttempts, lockUntil: 0 });
        const sisa = MAX_LOGIN_ATTEMPTS - nextAttempts;
        loginError.textContent = `Email atau password salah. Sisa percobaan: ${sisa}x.`;
        loginError.classList.remove("hidden");
      }
      return;
    }

    saveRateLimitState({ attempts: 0, lockUntil: 0 });
    clearInterval(rateLimitTimer);
    loginError.classList.add("hidden");
    currentAdmin = { email: matched.email, name: matched.name };
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(currentAdmin));
    updateAuthUI();
    showToast("Selamat datang, " + currentAdmin.name);
  });

  document.getElementById("btn-logout").addEventListener("click", async () => {
    await stopScanner();
    currentAdmin = null;
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    loginForm.reset();
    updateAuthUI();
  });

  document.getElementById("btn-sync-data").addEventListener("click", async () => {
    if (!requireAuth()) return;
    if (!isCloudEnabled()) {
      renderAll();
      showToast("Data lokal diperbarui. (Isi Environment Variables SUPABASE_URL & ANON_KEY di Vercel untuk sinkronisasi cloud)");
      return;
    }
    await syncFromCloud();
    showToast("Data berhasil disinkronkan dengan database cloud.");
  });

  document.getElementById("btn-reset-demo").addEventListener("click", async () => {
    if (!requireAuth()) return;
    if (!confirm("Kembalikan semua data ke 10 data awal demo? Perubahan saat ini akan direset.")) {
      return;
    }
    aparUnits = JSON.parse(JSON.stringify(INITIAL_APAR_DATA));
    inspectionHistory = JSON.parse(JSON.stringify(INITIAL_INSPECTION_HISTORY));
    saveUnits();
    saveHistory();
    await resetCloudDemo();
    renderAll();
    showToast("Data demo berhasil dikembalikan ke 10 data awal.");
  });

  // ==================== TABS ====================

  function switchTab(tabName) {
    if (!requireAuth()) return;
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("border-blue-600", active);
      btn.classList.toggle("text-blue-600", active);
      btn.classList.toggle("border-transparent", !active);
      btn.classList.toggle("text-slate-600", !active);
    });

    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("hidden", panel.id !== "tab-" + tabName);
    });

    if (tabName !== "scan" && isScanning) {
      stopScanner();
    }
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("btn-open-scan-tab").addEventListener("click", () => {
    switchTab("scan");
  });

  // ==================== RENDERING ====================

  function renderStats() {
    const total = aparUnits.length;
    const layak = aparUnits.filter((u) => u.status === "Layak").length;
    const refill = aparUnits.filter((u) => u.status === "Perlu Isi Ulang").length;
    const rusak = aparUnits.filter((u) => u.status === "Rusak").length;
    const belum = aparUnits.filter((u) => u.status === "Belum Diperiksa").length;

    document.getElementById("stat-total").textContent = total;
    document.getElementById("stat-layak").textContent = layak;
    document.getElementById("stat-refill").textContent = refill;
    document.getElementById("stat-rusak").textContent = rusak;
    document.getElementById("stat-belum").textContent = belum;
  }

  function getFilteredUnits() {
    const q = searchInput.value.trim().toLowerCase();
    const statusVal = filterStatus.value;

    return aparUnits.filter((u) => {
      const matchQuery =
        !q ||
        u.kode.toLowerCase().includes(q) ||
        u.noApk.toLowerCase().includes(q) ||
        u.lokasi.toLowerCase().includes(q) ||
        u.factory.toLowerCase().includes(q);
      const matchStatus = !statusVal || u.status === statusVal;
      return matchQuery && matchStatus;
    });
  }

  function renderMasterList() {
    const filtered = getFilteredUnits();
    aparTableBody.innerHTML = "";
    aparCardList.innerHTML = "";

    if (filtered.length === 0) {
      emptyAparState.classList.remove("hidden");
      return;
    }
    emptyAparState.classList.add("hidden");

    filtered.forEach((unit) => {
      const badgeClass = getStatusBadgeClass(unit.status);

      // Desktop Row
      const tr = document.createElement("tr");
      tr.className = "hover:bg-slate-50 transition-colors";
      tr.innerHTML = `
        <td class="py-3 px-4 align-middle">
          <div class="inline-flex flex-col items-center bg-white border border-slate-200 rounded-lg p-2">
            <div class="qr-box" data-size="76" data-code="${escapeHtml(unit.id)}"></div>
            <span class="text-[11px] font-bold text-slate-800 mt-1.5 tracking-tight">${escapeHtml(unit.kode)}</span>
          </div>
        </td>
        <td class="py-3 px-4 align-middle">
          <div class="font-bold text-slate-900">${escapeHtml(unit.noApk)}</div>
          <div class="text-xs text-slate-600 mt-0.5">${escapeHtml(unit.lokasi)} &bull; ${escapeHtml(unit.factory)}</div>
        </td>
        <td class="py-3 px-4 align-middle">
          <span class="inline-block px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 text-slate-800">${escapeHtml(unit.jenis)}</span>
          <div class="text-xs text-slate-600 mt-1">${escapeHtml(unit.kapasitas)}</div>
        </td>
        <td class="py-3 px-4 align-middle text-slate-700 font-medium">${escapeHtml(unit.expiredDate)}</td>
        <td class="py-3 px-4 align-middle">
          <span class="inline-block px-2.5 py-1 text-xs font-semibold rounded-full border ${badgeClass}">${escapeHtml(unit.status)}</span>
          <div class="text-xs text-slate-500 mt-1">
            ${unit.lastCheck !== "-" ? escapeHtml(unit.lastCheck) + " (" + escapeHtml(unit.inspector) + ")" : "Belum ada cek"}
          </div>
        </td>
        <td class="py-3 px-4 align-middle text-right">
          <div class="inline-flex items-center gap-1.5">
            <button type="button" data-action="inspect" data-id="${escapeHtml(unit.id)}" class="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer">
              Cek / Scan
            </button>
            <button type="button" data-action="download-qr" data-id="${escapeHtml(unit.id)}" class="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer">
              Download QR
            </button>
            <button type="button" data-action="edit" data-id="${escapeHtml(unit.id)}" class="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
              Edit
            </button>
            <button type="button" data-action="delete" data-id="${escapeHtml(unit.id)}" class="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer">
              Hapus
            </button>
          </div>
        </td>
      `;
      aparTableBody.appendChild(tr);

      // Mobile Slide Card (geser kiri/kanan, nyaman portrait & landscape/miring)
      const card = document.createElement("div");
      card.className = "min-w-[86%] sm:min-w-[62%] snap-center shrink-0 bg-white border border-slate-200 rounded-xl p-4 space-y-3";
      card.innerHTML = `
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="text-xs font-semibold text-blue-700">${escapeHtml(unit.kode)}</div>
            <h3 class="text-base font-bold text-slate-900">${escapeHtml(unit.noApk)}</h3>
            <p class="text-xs text-slate-500">${escapeHtml(unit.lokasi)} &bull; ${escapeHtml(unit.factory)}</p>
          </div>
          <span class="px-2.5 py-1 text-xs font-semibold rounded-full border shrink-0 ${badgeClass}">${escapeHtml(unit.status)}</span>
        </div>

        <div class="flex flex-col items-center justify-center bg-white border border-slate-200 rounded-lg p-3">
          <div class="qr-box" data-size="112" data-code="${escapeHtml(unit.id)}"></div>
          <span class="text-xs font-bold text-slate-800 mt-2">${escapeHtml(unit.kode)}</span>
        </div>

        <div class="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg">
          <div>
            <span class="text-slate-500 block">Jenis</span>
            <strong class="text-slate-800">${escapeHtml(unit.jenis)}</strong>
          </div>
          <div>
            <span class="text-slate-500 block">Kapasitas</span>
            <strong class="text-slate-800">${escapeHtml(unit.kapasitas)}</strong>
          </div>
          <div>
            <span class="text-slate-500 block">Expired</span>
            <strong class="text-slate-800">${escapeHtml(unit.expiredDate)}</strong>
          </div>
        </div>

        <div class="text-xs text-slate-500">
          Cek terakhir: <span class="text-slate-700 font-medium">${escapeHtml(unit.lastCheck)}</span>
          ${unit.inspector !== "-" ? `oleh <span class="text-slate-700 font-medium">${escapeHtml(unit.inspector)}</span>` : ""}
        </div>

        <div class="space-y-2 pt-1">
          <button type="button" data-action="inspect" data-id="${escapeHtml(unit.id)}" class="w-full py-3 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer">
            Simulasi Scan / Cek Unit
          </button>
          <div class="grid grid-cols-3 gap-2">
            <button type="button" data-action="download-qr" data-id="${escapeHtml(unit.id)}" class="py-2.5 px-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer">
              Download QR
            </button>
            <button type="button" data-action="edit" data-id="${escapeHtml(unit.id)}" class="py-2.5 px-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
              Edit
            </button>
            <button type="button" data-action="delete" data-id="${escapeHtml(unit.id)}" class="py-2.5 px-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer">
              Hapus
            </button>
          </div>
        </div>
      `;
      aparCardList.appendChild(card);
    });

    // Render all square QR codes
    document.querySelectorAll(".qr-box").forEach((el) => {
      const size = parseInt(el.dataset.size || "76", 10);
      renderQrCode(el, el.dataset.code, size);
    });
  }

  function renderQuickScanList() {
    quickScanList.innerHTML = "";
    aparUnits.forEach((unit) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "text-left p-2.5 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-colors cursor-pointer";
      btn.innerHTML = `
        <div class="text-xs font-bold text-blue-700">${escapeHtml(unit.kode)}</div>
        <div class="text-sm font-semibold text-slate-900 truncate">${escapeHtml(unit.noApk)}</div>
        <div class="text-xs text-slate-500 truncate">${escapeHtml(unit.lokasi)}</div>
      `;
      btn.addEventListener("click", () => openInspectionModal(unit.id));
      quickScanList.appendChild(btn);
    });
  }

  function renderHistory() {
    historyTableBody.innerHTML = "";
    historyCardList.innerHTML = "";

    if (inspectionHistory.length === 0) {
      emptyHistoryState.classList.remove("hidden");
      return;
    }
    emptyHistoryState.classList.add("hidden");

    inspectionHistory.forEach((item) => {
      const badgeClass = getStatusBadgeClass(item.statusAkhir);
      const checklistSummary = String(item.tekanan || "").includes(":")
        ? [item.tekanan, item.fisikTabung, item.segelPin, item.selangNozzle, item.rambu].join(" | ")
        : [
            `Tekanan: ${item.tekanan}`,
            `Segel: ${item.segelPin}`,
            `Selang: ${item.selangNozzle}`,
            `Tabung: ${item.fisikTabung}`,
            `Rambu: ${item.rambu}`
          ].join(" | ");

      // Desktop Row
      const tr = document.createElement("tr");
      tr.className = "hover:bg-slate-50";
      tr.innerHTML = `
        <td class="py-3 px-4 align-top whitespace-nowrap font-medium text-slate-700">${escapeHtml(item.timestamp)}</td>
        <td class="py-3 px-4 align-top">
          <div class="font-bold text-slate-900">${escapeHtml(item.kode)}</div>
          <div class="text-xs text-slate-600">${escapeHtml(item.noApk)} &bull; ${escapeHtml(item.lokasi)}</div>
        </td>
        <td class="py-3 px-4 align-top text-xs text-slate-600 max-w-xs">${escapeHtml(checklistSummary)}</td>
        <td class="py-3 px-4 align-top">
          <span class="inline-block px-2.5 py-1 text-xs font-semibold rounded-full border ${badgeClass}">${escapeHtml(item.statusAkhir)}</span>
        </td>
        <td class="py-3 px-4 align-top font-medium text-slate-800">${escapeHtml(item.inspector)}</td>
        <td class="py-3 px-4 align-top text-slate-600 text-xs">${escapeHtml(item.catatan || "-")}</td>
      `;
      historyTableBody.appendChild(tr);

      // Mobile Card
      const card = document.createElement("div");
      card.className = "bg-white border border-slate-200 rounded-xl p-4 space-y-2";
      card.innerHTML = `
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="text-xs font-bold text-blue-700">${escapeHtml(item.kode)}</div>
            <div class="text-sm font-bold text-slate-900">${escapeHtml(item.noApk)} (${escapeHtml(item.lokasi)})</div>
          </div>
          <span class="px-2.5 py-1 text-xs font-semibold rounded-full border shrink-0 ${badgeClass}">${escapeHtml(item.statusAkhir)}</span>
        </div>
        <div class="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">${escapeHtml(checklistSummary)}</div>
        <div class="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>Pemeriksa: <strong class="text-slate-700">${escapeHtml(item.inspector)}</strong></span>
          <span>${escapeHtml(item.timestamp)}</span>
        </div>
        ${item.catatan && item.catatan !== "-" ? `<div class="text-xs text-slate-600 border-t border-slate-100 pt-2">Catatan: ${escapeHtml(item.catatan)}</div>` : ""}
      `;
      historyCardList.appendChild(card);
    });
  }

  function renderAll() {
    renderStats();
    renderMasterList();
    renderQuickScanList();
    renderHistory();
  }

  // ==================== CRUD MASTER APAR ====================

  function addMonthsToDateStr(dateStr, months) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return "";
    const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
    const dt = new Date(y, m - 1 + months, d);
    const pad = (n) => String(n).padStart(2, "0");
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  }

  function addYearsToDateStr(dateStr, years) {
    return addMonthsToDateStr(dateStr, years * 12);
  }

  function syncAparModalAutoDates() {
    const lastCheckVal = document.getElementById("apar-lastcheck").value;
    const refillLastVal = document.getElementById("apar-refill-last").value;
    const hydroLastVal = document.getElementById("apar-hydro-last").value;

    document.getElementById("apar-nextcheck").value = addMonthsToDateStr(lastCheckVal, 6);
    document.getElementById("apar-refill-next").value = addYearsToDateStr(refillLastVal, 5);
    document.getElementById("apar-hydro-next").value = addYearsToDateStr(hydroLastVal, 5);
  }

  function syncInspModalAutoDates() {
    const refillLastVal = document.getElementById("insp-refill-last").value;
    const hydroLastVal = document.getElementById("insp-hydro-last").value;

    document.getElementById("insp-refill-next").value = addYearsToDateStr(refillLastVal, 5);
    document.getElementById("insp-hydro-next").value = addYearsToDateStr(hydroLastVal, 5);
  }

  document.getElementById("apar-lastcheck").addEventListener("input", syncAparModalAutoDates);
  document.getElementById("apar-refill-last").addEventListener("input", syncAparModalAutoDates);
  document.getElementById("apar-hydro-last").addEventListener("input", syncAparModalAutoDates);
  document.getElementById("insp-refill-last").addEventListener("input", syncInspModalAutoDates);
  document.getElementById("insp-hydro-last").addEventListener("input", syncInspModalAutoDates);

  function openAparModal(unit = null) {
    if (!requireAuth()) return;
    aparFormError.classList.add("hidden");
    aparForm.reset();

    if (unit) {
      aparModalTitle.textContent = "Edit Data APAR";
      document.getElementById("apar-edit-id").value = unit.id;
      document.getElementById("apar-kode").value = unit.kode;
      document.getElementById("apar-factory").value = unit.factory;
      document.getElementById("apar-lokasi").value = unit.lokasi;
      document.getElementById("apar-noapk").value = unit.noApk;
      document.getElementById("apar-jenis").value = unit.jenis;
      document.getElementById("apar-kapasitas").value = unit.kapasitas;
      document.getElementById("apar-expired").value = unit.expiredDate;
      document.getElementById("apar-lastcheck").value =
        unit.lastCheck && /^\d{4}-\d{2}-\d{2}/.test(unit.lastCheck) ? unit.lastCheck.slice(0, 10) : "";
      document.getElementById("apar-refill-last").value =
        unit.refillTerakhir && unit.refillTerakhir !== "-" ? unit.refillTerakhir : "";
      document.getElementById("apar-hydro-last").value =
        unit.hydrotestTerakhir && unit.hydrotestTerakhir !== "-" ? unit.hydrotestTerakhir : "";
      document.getElementById("apar-petugas").value =
        unit.inspector && unit.inspector !== "-" ? unit.inspector : "";
      syncAparModalAutoDates();
    } else {
      aparModalTitle.textContent = "Tambah Data APAR";
      document.getElementById("apar-edit-id").value = "";
      document.getElementById("apar-kode").value = generateNextKode();
      document.getElementById("apar-factory").value = "Karawang";
      document.getElementById("apar-kapasitas").value = "6 Kg";
      document.getElementById("apar-petugas").value = currentAdmin ? currentAdmin.name : "";
    }

    aparModal.classList.remove("hidden");
  }

  function closeAparModal() {
    aparModal.classList.add("hidden");
  }

  document.getElementById("btn-add-apar").addEventListener("click", () => openAparModal(null));
  document.getElementById("btn-close-apar-modal").addEventListener("click", closeAparModal);
  document.getElementById("btn-cancel-apar-modal").addEventListener("click", closeAparModal);

  aparForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const editId = sanitizeInput(document.getElementById("apar-edit-id").value);
    const kode = sanitizeInput(document.getElementById("apar-kode").value).toUpperCase();
    const factory = sanitizeInput(document.getElementById("apar-factory").value);
    const lokasi = sanitizeInput(document.getElementById("apar-lokasi").value);
    const noApk = sanitizeInput(document.getElementById("apar-noapk").value);
    const jenis = sanitizeInput(document.getElementById("apar-jenis").value);
    const kapasitas = sanitizeInput(document.getElementById("apar-kapasitas").value);
    const expiredDate = sanitizeInput(document.getElementById("apar-expired").value);
    const lastCheckDate = sanitizeInput(document.getElementById("apar-lastcheck").value);
    const nextCheck = lastCheckDate ? addMonthsToDateStr(lastCheckDate, 6) : "-";
    const refillTerakhir = sanitizeInput(document.getElementById("apar-refill-last").value) || "-";
    const refillSelanjutnya = refillTerakhir !== "-" ? addYearsToDateStr(refillTerakhir, 5) : "-";
    const hydrotestTerakhir = sanitizeInput(document.getElementById("apar-hydro-last").value) || "-";
    const hydrotestSelanjutnya = hydrotestTerakhir !== "-" ? addYearsToDateStr(hydrotestTerakhir, 5) : "-";
    const petugasInput = sanitizeInput(document.getElementById("apar-petugas").value);

    const duplicate = aparUnits.find(
      (u) => u.kode.toUpperCase() === kode && u.id !== editId
    );
    if (duplicate) {
      aparFormError.textContent = `Kode Barcode "${kode}" sudah terdaftar. Gunakan kode lain.`;
      aparFormError.classList.remove("hidden");
      return;
    }

    let savedUnit = null;
    if (editId) {
      const idx = aparUnits.findIndex((u) => u.id === editId);
      if (idx !== -1) {
        const prevLastCheck = aparUnits[idx].lastCheck;
        const resolvedLastCheck = lastCheckDate
          ? (prevLastCheck && prevLastCheck.startsWith(lastCheckDate) ? prevLastCheck : lastCheckDate)
          : prevLastCheck;
        aparUnits[idx] = {
          ...aparUnits[idx],
          kode,
          factory,
          lokasi,
          noApk,
          jenis,
          kapasitas,
          expiredDate,
          lastCheck: resolvedLastCheck,
          nextCheck,
          refillTerakhir,
          refillSelanjutnya,
          hydrotestTerakhir,
          hydrotestSelanjutnya,
          inspector: petugasInput || aparUnits[idx].inspector || "-"
        };
        savedUnit = aparUnits[idx];
      }
      showToast(`Data ${kode} berhasil diperbarui.`);
    } else {
      savedUnit = {
        id: kode,
        kode,
        factory,
        lokasi,
        noApk,
        jenis,
        kapasitas,
        expiredDate,
        status: lastCheckDate ? "Layak" : "Belum Diperiksa",
        lastCheck: lastCheckDate || "-",
        nextCheck,
        refillTerakhir,
        refillSelanjutnya,
        hydrotestTerakhir,
        hydrotestSelanjutnya,
        inspector: petugasInput || (lastCheckDate && currentAdmin ? currentAdmin.name : "-")
      };
      aparUnits.push(savedUnit);
      showToast(`Unit ${kode} ditambahkan & QR Code dibuat.`);
    }

    saveUnits();
    if (savedUnit) upsertUnitCloud(savedUnit);
    closeAparModal();
    renderAll();
  });

  function downloadUnitQrPng(unit) {
    if (typeof QRCode === "undefined") {
      showToast("Library QR belum siap.");
      return;
    }

    const tempDiv = document.createElement("div");
    tempDiv.style.position = "fixed";
    tempDiv.style.left = "-9999px";
    document.body.appendChild(tempDiv);

    new QRCode(tempDiv, {
      text: buildQrPayload(unit.id),
      width: 240,
      height: 240,
      colorDark: "#0F172A",
      colorLight: "#FFFFFF",
      correctLevel: QRCode.CorrectLevel.M
    });

    const sourceCanvas = tempDiv.querySelector("canvas");
    if (!sourceCanvas) {
      document.body.removeChild(tempDiv);
      showToast("Gagal membuat file QR.");
      return;
    }

    const outCanvas = document.createElement("canvas");
    outCanvas.width = 300;
    outCanvas.height = 355;
    const ctx = outCanvas.getContext("2d");

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, outCanvas.width - 8, outCanvas.height - 8);

    ctx.drawImage(sourceCanvas, 30, 22, 240, 240);

    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 18px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(unit.kode, 150, 290);

    ctx.fillStyle = "#334155";
    ctx.font = "14px Arial, sans-serif";
    ctx.fillText(`${unit.noApk} • ${unit.lokasi}`, 150, 316);

    ctx.fillStyle = "#64748B";
    ctx.font = "12px Arial, sans-serif";
    ctx.fillText(`${unit.jenis} (${unit.kapasitas}) • Exp: ${unit.expiredDate}`, 150, 338);

    const pngUrl = outCanvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `QR-${unit.kode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    document.body.removeChild(tempDiv);

    showToast(`QR Code ${unit.kode} berhasil diunduh.`);
  }

  // Event delegation for Table & Mobile Card actions
  function handleUnitAction(e) {
    if (!requireAuth()) return;
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const unit = aparUnits.find((u) => u.id === id);
    if (!unit) return;

    if (action === "inspect") {
      openInspectionModal(unit.id);
    } else if (action === "download-qr") {
      downloadUnitQrPng(unit);
    } else if (action === "edit") {
      openAparModal(unit);
    } else if (action === "delete") {
      if (confirm(`Hapus unit ${unit.kode} (${unit.noApk})?`)) {
        aparUnits = aparUnits.filter((u) => u.id !== id);
        saveUnits();
        deleteUnitCloud(id);
        renderAll();
        showToast(`Unit ${unit.kode} dihapus.`);
      }
    }
  }

  aparTableBody.addEventListener("click", handleUnitAction);
  aparCardList.addEventListener("click", handleUnitAction);
  searchInput.addEventListener("input", renderMasterList);
  filterStatus.addEventListener("change", renderMasterList);

  // ==================== CETAK SEMUA BARCODE ====================

  document.getElementById("btn-print-all").addEventListener("click", () => {
    printGrid.innerHTML = "";

    aparUnits.forEach((unit) => {
      const card = document.createElement("div");
      card.className = "print-card border border-slate-300 rounded-lg p-3 bg-white text-center space-y-1.5";
      card.innerHTML = `
        <div class="text-xs font-bold text-slate-900 uppercase tracking-wide">APAR-TRACK &bull; ${escapeHtml(unit.factory)}</div>
        <div class="text-sm font-bold text-blue-700">${escapeHtml(unit.noApk)}</div>
        <div class="text-xs text-slate-600">${escapeHtml(unit.lokasi)} &bull; ${escapeHtml(unit.jenis)} (${escapeHtml(unit.kapasitas)})</div>
        <div class="flex flex-col items-center justify-center py-2">
          <div class="print-qr-box" data-code="${escapeHtml(unit.id)}"></div>
          <div class="text-xs font-bold text-slate-900 mt-1.5">${escapeHtml(unit.kode)}</div>
        </div>
        <div class="text-[11px] text-slate-500">Exp: ${escapeHtml(unit.expiredDate)}</div>
        <button type="button" data-download-id="${escapeHtml(unit.id)}" class="no-print mt-2 w-full py-1.5 px-3 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer">
          Download PNG
        </button>
      `;
      printGrid.appendChild(card);
    });

    printModal.classList.remove("hidden");

    document.querySelectorAll(".print-qr-box").forEach((el) => {
      renderQrCode(el, el.dataset.code, 128);
    });
  });

  document.getElementById("btn-do-print").addEventListener("click", () => {
    window.print();
  });

  document.getElementById("btn-close-print-modal").addEventListener("click", () => {
    printModal.classList.add("hidden");
  });

  printGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-download-id]");
    if (!btn) return;
    const unit = aparUnits.find((u) => u.id === btn.dataset.downloadId);
    if (unit) downloadUnitQrPng(unit);
  });

  // ==================== FORM PEMERIKSAAN / INSPEKSI ====================

  function buildChecklistInputs() {
    checklistContainer.innerHTML = "";
    CHECKLIST_ITEMS.forEach((item) => {
      const row = document.createElement("div");
      row.className = "flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-white";
      row.innerHTML = `
        <span class="text-sm font-medium text-slate-800">${escapeHtml(item.label)}</span>
        <div class="grid grid-cols-2 gap-2 sm:w-52 shrink-0">
          <label class="cursor-pointer">
            <input type="radio" name="chk-${item.key}" value="OK" class="peer sr-only" checked />
            <div class="py-2 px-3 text-center text-xs sm:text-sm font-semibold rounded-md border border-slate-300 text-slate-600 peer-checked:bg-emerald-600 peer-checked:text-white peer-checked:border-emerald-600">
              OK
            </div>
          </label>
          <label class="cursor-pointer">
            <input type="radio" name="chk-${item.key}" value="PERBAIKAN" class="peer sr-only" />
            <div class="py-2 px-3 text-center text-xs sm:text-sm font-semibold rounded-md border border-slate-300 text-slate-600 peer-checked:bg-red-600 peer-checked:text-white peer-checked:border-red-600">
              PERBAIKAN
            </div>
          </label>
        </div>
      `;
      checklistContainer.appendChild(row);
    });
  }

  // Cari unit dari hasil scan: utamakan `id` (kunci permanen yang tidak berubah
  // saat data diedit), lalu fallback ke `kode` agar QR lama tetap terhubung.
  function findUnitByScanKey(rawKey) {
    const key = String(rawKey || "").trim().toUpperCase();
    if (!key) return null;
    return (
      aparUnits.find((u) => String(u.id).toUpperCase() === key) ||
      aparUnits.find((u) => String(u.kode).toUpperCase() === key) ||
      null
    );
  }

  function openInspectionModal(kodeInput) {
    if (!requireAuth()) return false;
    const unit = findUnitByScanKey(kodeInput);

    if (!unit) {
      return false;
    }

    document.getElementById("insp-target-kode").value = unit.kode;
    document.getElementById("insp-kode").textContent = unit.kode;
    document.getElementById("insp-factory").textContent = unit.factory;
    document.getElementById("insp-lokasi").textContent = unit.lokasi;
    document.getElementById("insp-noapk").textContent = unit.noApk;
    document.getElementById("insp-jenis").textContent = `${unit.jenis} (${unit.kapasitas})`;
    document.getElementById("insp-expired").textContent = unit.expiredDate;

    buildChecklistInputs();
    document.querySelector('input[name="insp-status"][value="Layak"]').checked = true;
    document.getElementById("insp-catatan").value = "";
    document.getElementById("insp-petugas").value =
      unit.inspector && unit.inspector !== "-" ? unit.inspector : (currentAdmin ? currentAdmin.name : "");

    const todayStr = formatTimestamp(new Date()).slice(0, 10);
    document.getElementById("insp-nextcheck").value = addMonthsToDateStr(todayStr, 6);
    document.getElementById("insp-refill-last").value =
      unit.refillTerakhir && unit.refillTerakhir !== "-" ? unit.refillTerakhir : "";
    document.getElementById("insp-hydro-last").value =
      unit.hydrotestTerakhir && unit.hydrotestTerakhir !== "-" ? unit.hydrotestTerakhir : "";
    syncInspModalAutoDates();

    inspectionModal.classList.remove("hidden");
    return true;
  }

  function closeInspectionModal() {
    inspectionModal.classList.add("hidden");
  }

  document.getElementById("btn-close-insp-modal").addEventListener("click", closeInspectionModal);
  document.getElementById("btn-cancel-insp-modal").addEventListener("click", closeInspectionModal);

  inspectionForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const kode = sanitizeInput(document.getElementById("insp-target-kode").value);
    const unitIdx = aparUnits.findIndex((u) => u.kode === kode);
    if (unitIdx === -1) return;

    const getChk = (key) => {
      const checked = document.querySelector(`input[name="chk-${key}"]:checked`);
      return checked ? checked.value : "OK";
    };

    const statusAkhir = sanitizeInput(document.querySelector('input[name="insp-status"]:checked').value);
    const catatan = sanitizeInput(document.getElementById("insp-catatan").value) || "-";
    const petugasVal = sanitizeInput(document.getElementById("insp-petugas").value);
    const now = new Date();
    const nowStr = formatTimestamp(now);
    const todayStr = nowStr.slice(0, 10);
    const nextCheckStr = addMonthsToDateStr(todayStr, 6);
    const refillLastVal = document.getElementById("insp-refill-last").value;
    const refillNextVal = refillLastVal ? addYearsToDateStr(refillLastVal, 5) : "";
    const hydroLastVal = document.getElementById("insp-hydro-last").value;
    const hydroNextVal = hydroLastVal ? addYearsToDateStr(hydroLastVal, 5) : "";
    const inspectorName = petugasVal || (currentAdmin ? currentAdmin.name : "Admin");

    // Update master unit
    aparUnits[unitIdx].status = statusAkhir;
    aparUnits[unitIdx].lastCheck = nowStr;
    aparUnits[unitIdx].nextCheck = nextCheckStr;
    if (refillLastVal) {
      aparUnits[unitIdx].refillTerakhir = refillLastVal;
      aparUnits[unitIdx].refillSelanjutnya = refillNextVal;
    }
    if (hydroLastVal) {
      aparUnits[unitIdx].hydrotestTerakhir = hydroLastVal;
      aparUnits[unitIdx].hydrotestSelanjutnya = hydroNextVal;
    }
    aparUnits[unitIdx].inspector = inspectorName;
    saveUnits();

    // Add to history (mapped cleanly to Supabase apar_history columns)
    const unit = aparUnits[unitIdx];
    const historyRecord = {
      id: "INSP-" + Date.now(),
      kode: unit.kode,
      factory: unit.factory,
      lokasi: unit.lokasi,
      noApk: unit.noApk,
      jenis: unit.jenis,
      tekanan: `Pressure Gauge: ${getChk("pressureGauge")}`,
      fisikTabung: `Fisik tabung: ${getChk("fisikTabung")}`,
      segelPin: `Pin/segel: ${getChk("pinSegel")} | Segel nozzle: ${getChk("segelNozzle")}`,
      selangNozzle: `Selang/hose: ${getChk("selangHose")} | Nozzle: ${getChk("nozzle")}`,
      rambu: `CO2 -10%: ${getChk("co2Berat")} | Powder Gumpal: ${getChk("powderGumpal")} | Powder -10%: ${getChk("powderBerat")}`,
      statusAkhir,
      catatan,
      inspector: inspectorName,
      timestamp: nowStr
    };
    inspectionHistory.unshift(historyRecord);
    saveHistory();

    upsertUnitCloud(unit);
    insertHistoryCloud(historyRecord);

    closeInspectionModal();
    renderAll();
    showToast(`Inspeksi ${unit.kode} tersimpan (${statusAkhir}).`);
  });

  // ==================== CAMERA SCANNER (html5-qrcode) ====================

  async function startScanner() {
    scannerError.classList.add("hidden");
    if (typeof Html5Qrcode === "undefined") {
      scannerError.textContent = "Library html5-qrcode gagal dimuat. Periksa koneksi internet Anda.";
      scannerError.classList.remove("hidden");
      return;
    }

    try {
      scannerPlaceholder.classList.add("hidden");
      if (!html5QrCode) {
        html5QrCode = new Html5Qrcode("qr-reader");
      }

      isScanning = true;
      btnStartScan.classList.add("hidden");
      btnStopScan.classList.remove("hidden");

      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const size = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72);
            return { width: Math.max(160, size), height: Math.max(160, size) };
          }
        },
        async (decodedText) => {
          const code = extractAparCode(decodedText);
          await stopScanner();
          const found = openInspectionModal(code);
          if (!found) {
            scannerError.textContent = `QR Code "${code}" terbaca, namun tidak ditemukan di Master Data APAR.`;
            scannerError.classList.remove("hidden");
          }
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
    } catch (err) {
      isScanning = false;
      btnStartScan.classList.remove("hidden");
      btnStopScan.classList.add("hidden");
      scannerPlaceholder.classList.remove("hidden");
      scannerError.textContent =
        "Kamera tidak dapat diakses. Pastikan izin kamera diberikan atau gunakan Input Manual / Simulasi Scan.";
      scannerError.classList.remove("hidden");
      console.error("Scanner error:", err);
    }
  }

  async function stopScanner() {
    if (html5QrCode && isScanning) {
      try {
        await html5QrCode.stop();
        await html5QrCode.clear();
      } catch (err) {
        console.warn("Stop scanner warning:", err);
      }
    }
    isScanning = false;
    btnStartScan.classList.remove("hidden");
    btnStopScan.classList.add("hidden");
    scannerPlaceholder.classList.remove("hidden");
  }

  btnStartScan.addEventListener("click", startScanner);
  btnStopScan.addEventListener("click", stopScanner);

  manualScanForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!requireAuth()) return;
    manualScanError.classList.add("hidden");
    const code = sanitizeInput(manualBarcodeInput.value).toUpperCase();
    if (!code) return;

    const found = openInspectionModal(code);
    if (!found) {
      manualScanError.textContent = `Kode "${code}" tidak ditemukan di Master Data APAR.`;
      manualScanError.classList.remove("hidden");
    } else {
      manualBarcodeInput.value = "";
    }
  });

  // ==================== EXPORT CSV ====================

  document.getElementById("btn-export-csv").addEventListener("click", () => {
    if (!requireAuth()) return;
    if (inspectionHistory.length === 0) {
      showToast("Belum ada data riwayat untuk diekspor.");
      return;
    }

    const headers = [
      "Waktu Cek",
      "Kode Barcode",
      "Factory",
      "Lokasi",
      "No APK",
      "Jenis",
      "Tekanan",
      "Segel/Pin",
      "Selang/Nozzle",
      "Fisik Tabung",
      "Rambu",
      "Status Akhir",
      "Pemeriksa",
      "Catatan"
    ];

    const csvEscape = (val) => {
      const str = String(val ?? "");
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = inspectionHistory.map((h) =>
      [
        h.timestamp,
        h.kode,
        h.factory,
        h.lokasi,
        h.noApk,
        h.jenis,
        h.tekanan,
        h.segelPin,
        h.selangNozzle,
        h.fisikTabung,
        h.rambu,
        h.statusAkhir,
        h.inspector,
        h.catatan
      ]
        .map(csvEscape)
        .join(",")
    );

    const csvContent = "\uFEFF" + [headers.map(csvEscape).join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `riwayat-inspeksi-apar-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast("File CSV riwayat inspeksi berhasil diunduh.");
  });

  // ==================== INIT ====================

  const urlParams = new URLSearchParams(window.location.search);
  const scanParam = urlParams.get("scan");
  if (scanParam) {
    pendingScanKode = extractAparCode(scanParam);
  }

  loadStorage();
  updateAuthUI();
})();
