// data.js — Konfigurasi database, data awal & akun admin untuk APAR-Track

// Opsional: Isi URL & Anon Key Supabase jika ingin database sinkron antar Laptop, Android & iPhone.
// Jika dibiarkan kosong (""), aplikasi otomatis menggunakan localStorage browser.
const SUPABASE_CONFIG = {
  url: "",
  anonKey: ""
};

const ADMIN_ACCOUNTS = [
  {
    email: "admin1@pabrik.com",
    password: "admin123",
    name: "Admin 1"
  },
  {
    email: "admin2@pabrik.com",
    password: "admin123",
    name: "Admin 2"
  }
];

const INITIAL_APAR_DATA = [
  {
    id: "APAR-KRW-001",
    kode: "APAR-KRW-001",
    factory: "Karawang",
    lokasi: "EX. AMANO",
    noApk: "Ex Amano",
    jenis: "POWDER",
    kapasitas: "6 Kg",
    expiredDate: "2027-05-15",
    status: "Layak",
    lastCheck: "2026-12-01 08:30",
    inspector: "Admin 1"
  },
  {
    id: "APAR-KRW-002",
    kode: "APAR-KRW-002",
    factory: "Karawang",
    lokasi: "P SILINDER",
    noApk: "Pers Sld -1",
    jenis: "CO2",
    kapasitas: "5 Kg",
    expiredDate: "2027-08-20",
    status: "Layak",
    lastCheck: "2026-12-01 08:45",
    inspector: "Admin 1"
  },
  {
    id: "APAR-KRW-003",
    kode: "APAR-KRW-003",
    factory: "Karawang",
    lokasi: "P SILINDER",
    noApk: "Pers Sld -2",
    jenis: "POWDER",
    kapasitas: "6 Kg",
    expiredDate: "2027-08-20",
    status: "Belum Diperiksa",
    lastCheck: "-",
    inspector: "-"
  },
  {
    id: "APAR-KRW-004",
    kode: "APAR-KRW-004",
    factory: "Karawang",
    lokasi: "P SILINDER",
    noApk: "Pers Sld -3",
    jenis: "CO2",
    kapasitas: "5 Kg",
    expiredDate: "2027-08-20",
    status: "Belum Diperiksa",
    lastCheck: "-",
    inspector: "-"
  },
  {
    id: "APAR-KRW-005",
    kode: "APAR-KRW-005",
    factory: "Karawang",
    lokasi: "P SILINDER",
    noApk: "Pers Sld -4",
    jenis: "POWDER",
    kapasitas: "6 Kg",
    expiredDate: "2027-08-20",
    status: "Perlu Isi Ulang",
    lastCheck: "2026-11-28 14:10",
    inspector: "Admin 2"
  },
  {
    id: "APAR-KRW-006",
    kode: "APAR-KRW-006",
    factory: "Karawang",
    lokasi: "GAS BURNER LMV",
    noApk: "Burner LMV",
    jenis: "CO2",
    kapasitas: "5 Kg",
    expiredDate: "2027-06-10",
    status: "Layak",
    lastCheck: "2026-12-02 09:15",
    inspector: "Admin 2"
  },
  {
    id: "APAR-KRW-007",
    kode: "APAR-KRW-007",
    factory: "Karawang",
    lokasi: "PREPARATION INK 1",
    noApk: "Pers Ink -1",
    jenis: "CO2",
    kapasitas: "5 Kg",
    expiredDate: "2027-09-12",
    status: "Belum Diperiksa",
    lastCheck: "-",
    inspector: "-"
  },
  {
    id: "APAR-KRW-008",
    kode: "APAR-KRW-008",
    factory: "Karawang",
    lokasi: "PREPARATION INK 1",
    noApk: "Pers Ink -2",
    jenis: "POWDER",
    kapasitas: "6 Kg",
    expiredDate: "2027-09-12",
    status: "Layak",
    lastCheck: "2026-12-03 10:05",
    inspector: "Admin 1"
  },
  {
    id: "APAR-KRW-009",
    kode: "APAR-KRW-009",
    factory: "Karawang",
    lokasi: "PREPARATION INK 1",
    noApk: "Pers Ink -3",
    jenis: "POWDER",
    kapasitas: "6 Kg",
    expiredDate: "2027-09-12",
    status: "Belum Diperiksa",
    lastCheck: "-",
    inspector: "-"
  },
  {
    id: "APAR-KRW-010",
    kode: "APAR-KRW-010",
    factory: "Karawang",
    lokasi: "PREPARATION INK 1",
    noApk: "Pers Ink -4",
    jenis: "CO2",
    kapasitas: "5 Kg",
    expiredDate: "2027-09-12",
    status: "Belum Diperiksa",
    lastCheck: "-",
    inspector: "-"
  }
];

const INITIAL_INSPECTION_HISTORY = [
  {
    id: "INSP-001",
    kode: "APAR-KRW-008",
    factory: "Karawang",
    lokasi: "PREPARATION INK 1",
    noApk: "Pers Ink -2",
    jenis: "POWDER",
    tekanan: "Baik",
    segelPin: "Baik",
    selangNozzle: "Baik",
    fisikTabung: "Baik",
    rambu: "Baik",
    statusAkhir: "Layak",
    catatan: "Kondisi normal, siap pakai.",
    inspector: "Admin 1",
    timestamp: "2026-12-03 10:05"
  },
  {
    id: "INSP-002",
    kode: "APAR-KRW-006",
    factory: "Karawang",
    lokasi: "GAS BURNER LMV",
    noApk: "Burner LMV",
    jenis: "CO2",
    tekanan: "Baik",
    segelPin: "Baik",
    selangNozzle: "Baik",
    fisikTabung: "Baik",
    rambu: "Baik",
    statusAkhir: "Layak",
    catatan: "Rutin bulanan aman.",
    inspector: "Admin 2",
    timestamp: "2026-12-02 09:15"
  },
  {
    id: "INSP-003",
    kode: "APAR-KRW-002",
    factory: "Karawang",
    lokasi: "P SILINDER",
    noApk: "Pers Sld -1",
    jenis: "CO2",
    tekanan: "Baik",
    segelPin: "Baik",
    selangNozzle: "Baik",
    fisikTabung: "Baik",
    rambu: "Baik",
    statusAkhir: "Layak",
    catatan: "-",
    inspector: "Admin 1",
    timestamp: "2026-12-01 08:45"
  },
  {
    id: "INSP-004",
    kode: "APAR-KRW-001",
    factory: "Karawang",
    lokasi: "EX. AMANO",
    noApk: "Ex Amano",
    jenis: "POWDER",
    tekanan: "Baik",
    segelPin: "Baik",
    selangNozzle: "Baik",
    fisikTabung: "Baik",
    rambu: "Baik",
    statusAkhir: "Layak",
    catatan: "-",
    inspector: "Admin 1",
    timestamp: "2026-12-01 08:30"
  },
  {
    id: "INSP-005",
    kode: "APAR-KRW-005",
    factory: "Karawang",
    lokasi: "P SILINDER",
    noApk: "Pers Sld -4",
    jenis: "POWDER",
    tekanan: "Tidak",
    segelPin: "Baik",
    selangNozzle: "Baik",
    fisikTabung: "Baik",
    rambu: "Baik",
    statusAkhir: "Perlu Isi Ulang",
    catatan: "Jarum pressure gauge di zona merah, perlu refill.",
    inspector: "Admin 2",
    timestamp: "2026-11-28 14:10"
  }
];
