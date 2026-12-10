-- Jalankan SQL ini di Supabase -> SQL Editor -> New Query
-- Mengatur tabel APAR-Track dengan Row Level Security (RLS) khusus user terautentikasi.

CREATE TABLE IF NOT EXISTS apar_units (
  id TEXT PRIMARY KEY,
  kode TEXT NOT NULL UNIQUE,
  factory TEXT NOT NULL,
  lokasi TEXT NOT NULL,
  no_apk TEXT NOT NULL,
  jenis TEXT NOT NULL,
  kapasitas TEXT NOT NULL,
  expired_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Belum Diperiksa',
  last_check TEXT NOT NULL DEFAULT '-',
  next_check TEXT NOT NULL DEFAULT '-',
  refill_terakhir TEXT NOT NULL DEFAULT '-',
  refill_selanjutnya TEXT NOT NULL DEFAULT '-',
  hydrotest_terakhir TEXT NOT NULL DEFAULT '-',
  hydrotest_selanjutnya TEXT NOT NULL DEFAULT '-',
  inspector TEXT NOT NULL DEFAULT '-',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS apar_history (
  id TEXT PRIMARY KEY,
  kode TEXT NOT NULL,
  factory TEXT NOT NULL,
  lokasi TEXT NOT NULL,
  no_apk TEXT NOT NULL,
  jenis TEXT NOT NULL,
  tekanan TEXT NOT NULL,
  segel_pin TEXT NOT NULL,
  selang_nozzle TEXT NOT NULL,
  fisik_tabung TEXT NOT NULL,
  rambu TEXT NOT NULL,
  status_akhir TEXT NOT NULL,
  catatan TEXT DEFAULT '-',
  inspector TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Cabut akses tulis publik (anon) dan batasi hanya untuk user terautentikasi
REVOKE ALL ON TABLE public.apar_units FROM anon;
REVOKE ALL ON TABLE public.apar_history FROM anon;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON TABLE public.apar_units TO authenticated;
GRANT ALL ON TABLE public.apar_history TO authenticated;

ALTER TABLE apar_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE apar_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public full access apar_units" ON apar_units;
DROP POLICY IF EXISTS "Authenticated full access apar_units" ON apar_units;
CREATE POLICY "Authenticated full access apar_units"
  ON apar_units FOR ALL
  TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Public full access apar_history" ON apar_history;
DROP POLICY IF EXISTS "Authenticated full access apar_history" ON apar_history;
CREATE POLICY "Authenticated full access apar_history"
  ON apar_history FOR ALL
  TO authenticated
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
