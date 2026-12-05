# AGENTS.md — bot-po-ui

Panduan kerja untuk agen AI di repo ini. Baca berkas ini **sebelum** menulis
kode. Bila ada pertentangan antara kebiasaan umum dan berkas ini, ikuti berkas
ini.

Dokumen pendamping (jangan diulang isinya di sini):

| Berkas | Isi |
| --- | --- |
| `README.md` | Ringkasan produk, cara menjalankan, mode mock, catatan backend |
| `docs/UI-PATTERNS.md` | Peta `app.css`, API tiap komponen, urutan menambah halaman, perangkap yang sudah pernah terjadi |

---

## 1. Apa proyek ini

Dashboard **Purchasing / PO 2026** — front-end `React 18 + Vite 5` memakai
template **W3Admin (Bootstrap 5)** untuk backend `bot-po-whatsapp`.

- Repo terpisah dari backend. UI **tidak** boleh menyentuh `bot-po-whatsapp/`.
- Satu-satunya sumber data: endpoint `/api/*` di backend Express.
- `npm run dev` → port **5174** (sengaja, supaya tidak bentrok dengan 5173).
- `npm run preview` → port **4174**.

### Struktur navigasi (dijaga ketat)

Sidebar berisi **tepat tiga menu**:

| Menu | Rute |
| --- | --- |
| Dashboard | `/dashboard` |
| Purchasing → Sheet PO 2026 | `/po-2026` |
| Smart Multi-OCR → Konversi Dokumen | `/multi-ocr` |

`/settings` ada tetapi **bukan menu sidebar** — dibuka dari menu akun di header.
Menambah menu keempat adalah keputusan produk; tanyakan dulu, jangan diputuskan
sendiri.

Submenu sidebar **selalu mulai tertutup**, termasuk grup yang memuat halaman
aktif. Submenu hanya terbuka lewat klik pengguna.

---

## 2. Perintah

```bash
npm install
npm run dev        # http://localhost:5174
npm run build      # wajib lulus sebelum menyatakan selesai
npm run preview    # http://localhost:4174, hasil build
npm run audit:ui   # audit token/anti-slop — WAJIB 0 error
```

Tidak ada `lint`, tidak ada `test`, tidak ada TypeScript. **`npm run build` dan
`npm run audit:ui` adalah satu-satunya gerbang otomatis.** Karena itu auditnya
tidak boleh dilewati.

Mode mock: `.env` berisi `MOCK_API=1` → seluruh `/api/*` dilayani
`mock/mockApiPlugin.js` + `mock/fixtures.js`, tanpa backend dan tanpa token
Google. Ini cara menguji UI tanpa OAuth.

---

## 3. Aturan keras — anggap pelanggaran sebagai build error

### 3.1 Warna

- **Tidak boleh ada nilai warna mentah di JSX atau `app.css`.** Tidak ada hex,
  tidak ada `rgb()`, tidak ada `hsl()`.
- Warna baru → tambahkan dulu sebagai variabel `--po-*` di
  `src/styles/tokens.css`, baru dipakai lewat `var(--po-*)`.
- Varian mode gelap ditulis di blok `[data-theme-version='dark']` pada berkas
  **yang sama** (`tokens.css`). Jangan membuat blok tema di berkas lain.
- Warna yang dipakai kode JS (grafik recharts, SweetAlert2) dibaca lewat
  `cssToken()` dari `src/lib/tokens.js` — bukan string hex.
- Setiap pasangan teks/latar baru wajib diukur: **≥ 4.5:1** untuk teks normal.
  Bila gagal, pakai varian `-light`/`-deep` yang sudah ada, jangan mengubah
  token bersama.

### 3.2 Satu sistem styling

- Hanya dua berkas gaya: `public/assets/css/style.css` (template W3Admin,
  Bootstrap 5 sudah di dalamnya) dan `src/styles/app.css`.
- **Jangan** mengimpor `bootstrap/dist/css/bootstrap.min.css`. Itu memuat
  Bootstrap kedua dan menimpa variabel tema.
- **Jangan** memakai `!important`. Perbaiki spesifisitas atau urutan.
- **Jangan** `transition-all` / `transition: all`. Sebut propertinya.
- Utamakan kelas yang sudah ada sebelum menulis CSS baru (`docs/UI-PATTERNS.md`
  bagian 3 memuat peta 24 seksi `app.css`).

### 3.3 Tanpa jQuery, tanpa Bootstrap JS

- Bootstrap **CSS** dipakai; Bootstrap **JS tidak dimuat**.
- `data-bs-toggle`, `data-bs-dismiss`, `new bootstrap.Modal()`,
  `new bootstrap.Dropdown()` **tidak berfungsi**.
- Perilaku interaktif dikendalikan React:
  - Modal → `src/components/ui/Modal.jsx`
  - Konfirmasi destruktif & toast → `confirmAction` / `toast` di
    `src/components/ui/Confirm.js`
  - Dropdown / menu akun → state React + tutup saat Escape & klik luar
  - Submenu sidebar → kelas `mm-collapse` / `mm-show`

### 3.4 Data & API

- **Jangan** `fetch()` atau `axios` langsung di komponen. Semua lewat
  `src/services/api.js`.
- Data PO bersama (baris, statistik, kurs) berasal dari
  `src/contexts/DataContext.jsx`. Jangan memanggil `/api/pos` lagi di halaman
  baru — pakai `useData()`.
- Galat ditampilkan dengan `errorText(err)` supaya pesannya bisa dibaca
  pengguna, bukan `Request failed with status code 500`.
- Endpoint pembatalan PO hidup di jalur **`/api/api/pos/:noPo`** (lihat
  `CANCEL_PO_PATH`). Ini quirk backend yang sudah ada; jangan "dirapikan".

### 3.5 Status non-happy-path wajib

Setiap permukaan yang memanggil API harus punya **loading, kosong, dan galat +
coba lagi**. Urutan pemeriksaan: `loading` → `error` → `empty` → data.

Alat: `<LoadingState>`, `<EmptyState>`, `<ErrorState>` dari
`src/components/ui/States.jsx`; `StatCard` punya prop `loading`.

Hanya merender jalur sukses adalah **kerja yang belum selesai**, bukan kerja
yang "bisa dilanjut nanti".

### 3.6 Aksesibilitas

- Setiap input punya `<label>` (atau `aria-label` bila benar-benar tak terlihat).
- Tombol ikon-saja wajib `aria-label`. Ikon dekoratif `aria-hidden="true"`.
- `:focus-visible` harus terlihat; jangan `outline: none` tanpa pengganti.
- Status tidak boleh dibedakan hanya dengan warna — tambah teks atau ikon.
- Animasi wajib punya varian `prefers-reduced-motion`.

### 3.7 Bahasa & format

- Seluruh teks antarmuka **Bahasa Indonesia**, kalimat langsung. Hindari
  "Elevate", "Seamless", "Unlock the power".
- Angka, rupiah, tanggal, dan persen lewat `src/lib/format.js`
  (`formatRupiah`, `formatNumber`, `formatDate`, `formatPercent`). Jangan
  menyusun string angka sendiri.
- Nominal dan kode memakai `font-variant-numeric: tabular-nums` (kelas `mono`).

---

## 4. Skala & satuan — sering salah

- **`1rem` = 14px**, bukan 16px. `2rem` = 28px.
- Jarak mengikuti skala **4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 px**.
- Breakpoint template: `576`, `768`, `992`, `1200` px (bootstrap `xxl` = 1200,
  bukan 1400).
- `z-index` tidak boleh angka ajaib ≥ 1000. Pakai `--po-z-nav` atau tambahkan
  token baru.
- Shell aplikasi tidak memakai `100vh`; sudah `100dvh`/`min-h-0`.

---

## 5. Alur menambah halaman (ringkas)

Detail + contoh kode ada di `docs/UI-PATTERNS.md` bagian 1.

1. `src/pages/NamaPage.jsx` — komponen halaman, tanpa header sendiri.
2. `src/App.jsx` — `lazy()` import, entri `PAGE_META['/rute']`, dan `<Route>`.
3. `src/components/layout/AppSidebar.jsx` — tambahkan ke `GROUPS` (atau buka
   dari menu akun bila itu halaman pendukung).
4. `npm run build` + `npm run audit:ui`.
5. Lihat sendiri di browser: 375 / 768 / 1440 px, terang + gelap, state kosong
   + galat.

Lupa `PAGE_META` → judul header tertukar jadi "Dashboard". Lupa `GROUPS` →
halaman tidak bisa dijangkau.

---

## 6. Jangan menyentuh ini tanpa alasan kuat

| Berkas | Kenapa |
| --- | --- |
| `public/assets/css/style.css` | CSS template asli, 34.000 baris. Semua penyesuaian masuk `app.css`. |
| `public/vendor/` | Aset pihak ketiga yang sudah divendor lokal (tanpa CDN). |
| `mock/fixtures.js` | Bentuk data harus menyerupai respons backend asli. |
| `src/lib/clock.js` | Sumber waktu tunggal. Jangan buat timer kedua. |
| `vite.config.js` blok `preview.proxy` | Tanpa itu `npm run preview` membalas `index.html` untuk `/api/*`. |

Menghapus berkas atau mengganti isinya secara massal tanpa membaca dulu = cara
tercepat menghapus pekerjaan orang lain. Baca, lalu ubah bagiannya.

---

## 7. Verifikasi yang tidak boleh diklaim tanpa dijalankan

Jangan menulis "sudah diverifikasi", "sudah lulus", atau "sudah responsif" bila
perintahnya tidak benar-benar dijalankan. Bila sebuah langkah tidak bisa
dijalankan (mis. tidak ada browser, backend mati), **katakan apa adanya** dan
sebutkan langkah mana yang belum.

Minimal sebelum menyatakan selesai:

```bash
npm run build       # harus "built in …" tanpa error
npm run audit:ui    # harus "0 error(s)"
```

`npm run audit:ui` memakai `scripts/audit-ui.mjs` (Node, berjalan di Linux VPS
maupun Windows). `scripts/audit-ui.ps1` adalah skrip resmi dengan aturan
identik; kalau mengubah satu, ubah keduanya.

---

## 8. Perangkap yang sudah pernah menggigit

Daftar lengkap + penjelasan ada di `docs/UI-PATTERNS.md` bagian 6. Tiga yang
paling sering terulang:

1. **`mm-collapse` wajib** pada `<ul>` submenu. Tanpa itu semua submenu selalu
   terbuka — itu aturan `metisMenu.min.css`, bukan perilaku React.
2. **`delay(res, body, ms)` di mock: argumen ketiga milidetik.** Untuk membalas
   galat gunakan `json(res, body, status)`. Kesalahan ini pernah membuat login
   gagal dibalas `200`.
3. **Jangan menulis berkas lewat `Set-Content -replace` di PowerShell.** Karakter
   `—`, `·`, `→` berubah jadi mojibake. Pakai editor/alat yang sadar UTF-8.

---

## 9. Gaya kode yang diharapkan

- JavaScript (`.jsx`/`.js`), bukan TypeScript. Tanpa semicolon-hunting: ikuti
  berkas di sekitarnya (repo ini memakai titik koma).
- Komentar menjelaskan **alasan**, bukan mengulang kode. Contoh yang baik ada di
  `src/components/layout/AppSidebar.jsx` dan `src/styles/app.css`.
- Komponen baru: satu berkas, satu `export default`, prop diberi nilai default.
- Berkas gaya: satu seksi bernomor di `app.css`, bukan berkas CSS baru.
- Nama kelas baru berawalan `po-`.
