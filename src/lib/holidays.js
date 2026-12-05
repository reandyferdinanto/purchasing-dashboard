/**
 * Kalender hari libur nasional & cuti bersama Indonesia.
 *
 * Sumber data (bukan tebakan):
 *   2026 — SKB Menteri Agama, Menaker, dan MenPAN-RB No. 1497/2025, 2/2025,
 *          5/2025, ditetapkan 19 September 2025. 17 libur nasional + 8 cuti
 *          bersama.
 *   2027 — SKB No. 1205/2026, 3/2026, 2/2026, ditetapkan 15 September 2026.
 *          18 libur nasional + 8 cuti bersama.
 *
 * Daftar ini sengaja disimpan sebagai data statis, bukan diambil dari API:
 * tanggalnya ditetapkan setahun sekali lewat SKB dan tidak berubah. Menambah
 * tahun baru cukup menambah satu blok di `HOLIDAYS`.
 *
 * Tanggal memakai format `YYYY-MM-DD` dan diperlakukan sebagai tanggal lokal
 * (bukan UTC) supaya tidak bergeser satu hari di zona waktu Indonesia.
 */

/** @typedef {'nasional'|'cuti'|'peringatan'} HolidayType */

export const HOLIDAY_TYPES = {
  nasional: { key: 'nasional', label: 'Libur nasional', short: 'Libur' },
  cuti: { key: 'cuti', label: 'Cuti bersama', short: 'Cuti' },
  peringatan: { key: 'peringatan', label: 'Peringatan', short: 'Event' },
};

/** Hari besar yang diperingati tetapi bukan hari libur. */
const OBSERVANCES = [
  ['04-21', 'Hari Kartini'],
  ['05-02', 'Hari Pendidikan Nasional'],
  ['10-02', 'Hari Batik Nasional'],
  ['10-28', 'Hari Sumpah Pemuda'],
  ['11-10', 'Hari Pahlawan'],
  ['12-22', 'Hari Ibu'],
];

const HOLIDAYS = {
  2026: {
    nasional: [
      ['01-01', 'Tahun Baru 2026 Masehi'],
      ['01-16', 'Isra Mikraj Nabi Muhammad saw.'],
      ['02-17', 'Tahun Baru Imlek 2577 Kongzili'],
      ['03-19', 'Hari Suci Nyepi (Tahun Baru Saka 1948)'],
      ['03-21', 'Idulfitri 1447 H'],
      ['03-22', 'Idulfitri 1447 H'],
      ['04-03', 'Wafat Yesus Kristus'],
      ['04-05', 'Kebangkitan Yesus Kristus (Paskah)'],
      ['05-01', 'Hari Buruh Internasional'],
      ['05-14', 'Kenaikan Yesus Kristus'],
      ['05-27', 'Iduladha 1447 H'],
      ['05-31', 'Hari Raya Waisak 2570 BE'],
      ['06-01', 'Hari Lahir Pancasila'],
      ['06-16', '1 Muharam Tahun Baru Islam 1448 H'],
      ['08-17', 'Proklamasi Kemerdekaan'],
      ['08-25', 'Maulid Nabi Muhammad saw.'],
      ['12-25', 'Kelahiran Yesus Kristus'],
    ],
    cuti: [
      ['02-16', 'Tahun Baru Imlek 2577 Kongzili'],
      ['03-18', 'Hari Suci Nyepi (Tahun Baru Saka 1948)'],
      ['03-20', 'Idulfitri 1447 H'],
      ['03-23', 'Idulfitri 1447 H'],
      ['03-24', 'Idulfitri 1447 H'],
      ['05-15', 'Kenaikan Yesus Kristus'],
      ['05-28', 'Iduladha 1447 H'],
      ['12-24', 'Kelahiran Yesus Kristus'],
    ],
  },
  2027: {
    nasional: [
      ['01-01', 'Tahun Baru 2027 Masehi'],
      ['01-05', 'Isra Mikraj Nabi Muhammad saw. 1448 H'],
      ['02-06', 'Tahun Baru Imlek 2578 Kongzili'],
      ['03-08', 'Hari Suci Nyepi (Tahun Baru Saka 1949)'],
      ['03-10', 'Idulfitri 1448 H'],
      ['03-11', 'Idulfitri 1448 H'],
      ['03-26', 'Wafat Yesus Kristus'],
      ['03-28', 'Kebangkitan Yesus Kristus (Paskah)'],
      ['05-01', 'Hari Buruh Internasional'],
      ['05-06', 'Kenaikan Yesus Kristus'],
      ['05-17', 'Iduladha 1448 H'],
      ['05-20', 'Hari Raya Waisak 2571 BE'],
      ['06-01', 'Hari Lahir Pancasila'],
      ['06-06', '1 Muharam Tahun Baru Islam 1449 H'],
      ['08-15', 'Maulid Nabi Muhammad saw.'],
      ['08-17', 'Proklamasi Kemerdekaan'],
      ['12-25', 'Kelahiran Yesus Kristus'],
      ['12-26', 'Isra Mikraj Nabi Muhammad saw. 1449 H'],
    ],
    cuti: [
      ['02-05', 'Tahun Baru Imlek 2578 Kongzili'],
      ['03-09', 'Idulfitri 1448 H'],
      ['03-12', 'Idulfitri 1448 H'],
      ['03-15', 'Idulfitri 1448 H'],
      ['03-25', 'Wafat Yesus Kristus'],
      ['05-18', 'Iduladha 1448 H'],
      ['05-19', 'Hari Raya Waisak 2571 BE'],
      ['12-24', 'Kelahiran Yesus Kristus'],
    ],
  },
};

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Tahun yang datanya tersedia, terurut naik. */
export const HOLIDAY_YEARS = Object.keys(HOLIDAYS)
  .map(Number)
  .sort((a, b) => a - b);

/** `YYYY-MM-DD` -> Date lokal (jam 00:00). */
export function parseISODate(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date lokal -> `YYYY-MM-DD`. */
export function isoKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function monthName(index) {
  return MONTH_NAMES[index] || '';
}

export function monthShort(index) {
  return MONTH_SHORT[index] || '';
}

export function dayName(date) {
  return DAY_NAMES[date.getDay()] || '';
}

/**
 * Semua entri kalender untuk satu tahun, terurut tanggal.
 * Bentuk: { date, key, name, type, year }
 */
export function holidaysForYear(year) {
  const out = [];
  const data = HOLIDAYS[year];
  if (!data) return out;

  for (const type of ['nasional', 'cuti']) {
    for (const [md, name] of data[type]) {
      out.push({ key: `${year}-${md}`, name, type });
    }
  }

  for (const [md, name] of OBSERVANCES) {
    out.push({ key: `${year}-${md}`, name, type: 'peringatan' });
  }

  return out
    .map((entry) => ({ ...entry, date: parseISODate(entry.key), year }))
    .filter((entry) => entry.date)
    .sort((a, b) => a.date - b.date);
}

/**
 * Peta `YYYY-MM-DD` -> daftar entri pada tanggal itu.
 * Satu tanggal bisa punya libur nasional sekaligus peringatan; keduanya
 * dipertahankan agar keterangan tidak hilang.
 */
export function holidayMap(year) {
  const map = new Map();
  for (const entry of holidaysForYear(year)) {
    const list = map.get(entry.key) || [];
    list.push(entry);
    map.set(entry.key, list);
  }
  return map;
}

/** Apakah tanggal termasuk hari kerja (bukan Sabtu/Minggu, bukan libur/cuti). */
export function isWorkday(date, map) {
  const dow = date.getDay();
  if (dow === 0 || dow === 6) return false;
  const list = map?.get(isoKey(date)) || [];
  return !list.some((e) => e.type === 'nasional' || e.type === 'cuti');
}

/**
 * Rangkaian libur panjang: 3 hari berurutan atau lebih yang tidak masuk kerja.
 *
 * Berguna untuk perencanaan pengiriman: vendor dan ekspedisi biasanya
 * berhenti beroperasi pada rangkaian ini, bukan hanya pada tanggal merahnya.
 */
export function longWeekends(year, map = holidayMap(year)) {
  const runs = [];
  const end = new Date(year, 11, 31);
  let cursor = new Date(year, 0, 1);

  while (cursor <= end) {
    if (isWorkday(cursor, map)) {
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
      continue;
    }

    const start = new Date(cursor);
    let last = new Date(cursor);

    while (last < end) {
      const next = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
      if (isWorkday(next, map)) break;
      last = next;
    }

    const days = Math.round((last - start) / 86400000) + 1;
    if (days >= 3) {
      // Hanya rangkaian yang mengandung minimal satu tanggal dari SKB —
      // Sabtu-Minggu biasa tidak dihitung sebagai libur panjang.
      const special = [];
      for (let d = new Date(start); d <= last; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
        for (const e of map.get(isoKey(d)) || []) {
          if (e.type !== 'peringatan') special.push(e);
        }
      }
      if (special.length > 0) {
        runs.push({
          start,
          end: last,
          days,
          label: special[0].name,
          extra: special.length - 1,
        });
      }
    }

    cursor = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  }

  return runs;
}

/** Libur/cuti berikutnya setelah `from` (bisa melewati tahun berikutnya). */
export function nextHoliday(from = new Date()) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());

  for (const year of [...HOLIDAY_YEARS, ...HOLIDAY_YEARS.map((y) => y + 1)]) {
    const list = holidaysForYear(year).filter((e) => e.type !== 'peringatan');
    const found = list.find((e) => e.date >= today);
    if (found) {
      return {
        ...found,
        daysLeft: Math.round((found.date - today) / 86400000),
      };
    }
  }

  return null;
}

/** "14 Okt 2026" */
export function formatDateID(date) {
  if (!date) return '—';
  return `${date.getDate()} ${monthShort(date.getMonth())} ${date.getFullYear()}`;
}

/** "14 Okt 2026 – 18 Okt 2026" (diringkas jadi "14–18 Okt 2026" bila sebulan). */
export function formatRange(start, end) {
  if (!start || !end) return '—';
  if (isoKey(start) === isoKey(end)) return formatDateID(start);
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${start.getDate()}–${end.getDate()} ${monthShort(start.getMonth())} ${start.getFullYear()}`;
  }
  return `${formatDateID(start)} – ${formatDateID(end)}`;
}

/** Matriks kalender Senin–Minggu untuk satu bulan (null = sel kosong). */
export function buildMonthMatrix(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));
  return cells;
}
