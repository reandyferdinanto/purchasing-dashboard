/**
 * Agregasi data PO.
 *
 * Semua fungsi menerima `rows` apa adanya dari `/api/pos` (satu baris = satu
 * item material). Baris dengan `noPo` sama adalah satu PO — karena itu
 * perhitungan "jumlah PO" memakai Set, bukan `rows.length`.
 *
 * Dipakai oleh ringkasan di halaman Sheet PO 2026.
 */

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * Parse tanggal dari sheet. Format yang muncul di data nyata:
 *   '14/10/2026', '14-10-2026', '2026-10-14', '' / '-'.
 * Mengembalikan Date lokal atau null.
 */
export function parseSheetDate(value) {
  if (!value) return null;
  const str = String(value).trim();
  if (!str || str === '-') return null;

  let m = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return new Date(Number(m[3]), mo - 1, d);
    return null;
  }

  m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const d = Number(m[3]);
    const mo = Number(m[2]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return new Date(Number(m[1]), mo - 1, d);
    return null;
  }

  return null;
}

function isCancelled(row) {
  return String(row.status || '').toLowerCase().startsWith('cancel');
}

/**
 * Ringkasan angka utama.
 * `totalNilai` mengecualikan PO Cancelled agar sama dengan `totalActiveSum`
 * yang dipakai backend pada /api/stats.
 */
export function summarize(rows) {
  const poSet = new Set();
  const cancelledSet = new Set();
  let totalNilai = 0;
  let totalCancelled = 0;
  let qtyTotal = 0;

  for (const row of rows) {
    const noPo = row.noPo || '(tanpa nomor)';
    poSet.add(noPo);

    const total = Number(row.total || 0);
    const qty = Number(row.qty || 0);
    qtyTotal += qty;

    if (isCancelled(row)) {
      cancelledSet.add(noPo);
      totalCancelled += total;
    } else {
      totalNilai += total;
    }
  }

  return {
    totalItems: rows.length,
    totalPO: poSet.size,
    totalNilai,
    totalCancelled,
    qtyTotal,
    poCancelled: cancelledSet.size,
  };
}

/** Hitung jumlah PO per status (bukan jumlah baris item). */
export function countByStatus(rows) {
  const map = new Map();
  for (const row of rows) {
    const key = row.noPo || '(tanpa nomor)';
    if (!map.has(key)) map.set(key, row.status || 'Open');
  }
  const out = { Open: 0, Close: 0, Pending: 0, Cancelled: 0 };
  for (const status of map.values()) {
    const s = String(status || '');
    if (s.toLowerCase().startsWith('clos')) out.Close += 1;
    else if (s.toLowerCase().startsWith('pend')) out.Pending += 1;
    else if (s.toLowerCase().startsWith('cancel')) out.Cancelled += 1;
    else out.Open += 1;
  }
  return out;
}

/**
 * Nilai PO per bulan untuk satu tahun.
 * Mengembalikan 12 entri { bulan, label, nilai, jumlahPo } — termasuk bulan
 * kosong agar grafik tidak "melebar" hanya karena data sepi.
 */
export function monthlyValue(rows, year) {
  const buckets = Array.from({ length: 12 }, (_, i) => ({
    bulan: i,
    label: MONTH_SHORT[i],
    nilai: 0,
    jumlahPo: 0,
  }));

  const seen = new Set();

  for (const row of rows) {
    if (isCancelled(row)) continue;
    const d = parseSheetDate(row.date);
    if (!d || d.getFullYear() !== year) continue;

    const idx = d.getMonth();
    buckets[idx].nilai += Number(row.total || 0);

    // Hitung PO sekali per bulan, bukan per item
    const key = `${row.noPo}|${idx}`;
    if (!seen.has(key)) {
      seen.add(key);
      buckets[idx].jumlahPo += 1;
    }
  }

  return buckets;
}

/** Daftar tahun yang benar-benar ada di data (terbaru lebih dulu). */
export function availableYears(rows) {
  const years = new Set();
  for (const row of rows) {
    const d = parseSheetDate(row.date);
    if (d) years.add(d.getFullYear());
  }
  if (years.size === 0) years.add(new Date().getFullYear());
  return [...years].sort((a, b) => b - a);
}

/** Supplier dengan nilai terbesar (dibatasi `limit`). */
export function topSuppliers(rows, limit = 5) {
  const map = new Map();
  for (const row of rows) {
    if (isCancelled(row)) continue;
    const key = (row.supplier || '(tanpa supplier)').trim();
    if (!map.has(key)) map.set(key, { supplier: key, nilai: 0, poSet: new Set() });
    const entry = map.get(key);
    entry.nilai += Number(row.total || 0);
    if (row.noPo) entry.poSet.add(row.noPo);
  }

  return [...map.values()]
    .map((e) => ({ supplier: e.supplier, nilai: e.nilai, jumlahPo: e.poSet.size }))
    .sort((a, b) => b.nilai - a.nilai)
    .slice(0, limit);
}

/** Material paling sering dipesan berdasarkan qty. */
export function topMaterials(rows, limit = 5) {
  const map = new Map();
  for (const row of rows) {
    if (isCancelled(row)) continue;
    const kode = (row.kode || '').trim();
    if (!kode) continue;
    if (!map.has(kode)) map.set(kode, { kode, nama: row.nama || '-', qty: 0, nilai: 0 });
    const entry = map.get(kode);
    entry.qty += Number(row.qty || 0);
    entry.nilai += Number(row.total || 0);
    if (!entry.nama || entry.nama === '-') entry.nama = row.nama || '-';
  }

  return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, limit);
}
