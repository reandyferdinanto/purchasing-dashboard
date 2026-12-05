# UI Patterns — bot-po-ui

Peta kerja untuk menambah halaman atau komponen **tanpa menebak**. Semua isi di
sini merujuk ke berkas yang benar-benar ada di repo.

Aturan yang mengikat ada di `AGENTS.md` (root). Dokumen ini hanya menjawab
"di mana" dan "bagaimana", bukan "boleh atau tidak".

> **Catatan nomor baris.** Nomor di bawah diambil saat dokumen ini ditulis
> (`src/styles/app.css` = 4.886 baris). Setelah ada penambahan, nomor bergeser —
> pakai **nama seksi** untuk mencari:
>
> ```bash
> grep -n "^   [0-9]*[a-z]*\. " src/styles/app.css
> ```

---

## 1. Tambah halaman baru — urutan yang benar

Lima berkas, empat di antaranya wajib disentuh. Jangan lewat satu pun: halaman
yang rutenya ada tapi tidak terdaftar di `PAGE_META` akan tampil dengan judul
Dashboard, dan yang tidak ada di `GROUPS` tidak bisa dijangkau lewat sidebar.

### Langkah 1 — buat halamannya

`src/pages/NamaPage.jsx`

```jsx
import { useData } from '../contexts/DataContext.jsx';
import Card from '../components/ui/Card.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { formatRupiah } from '../lib/format.js';

/**
 * Satu paragraf: halaman ini menjawab pertanyaan apa, dan kenapa susunannya
 * seperti ini. Bukan mengulang isi kode.
 */
export default function NamaPage() {
  const { rows, loading, error, reload } = useData();

  if (loading) return <LoadingState message="Memuat data PO…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (rows.length === 0) {
    return <EmptyState title="Belum ada PO" message="Data akan muncul setelah sinkronisasi pertama." />;
  }

  return (
    <Card title="Judul kartu" subtitle="Keterangan singkat">
      {/* isi */}
    </Card>
  );
}
```

Halaman **tidak** perlu membuat header sendiri: `Shell` di `src/App.jsx` sudah
mencetak judul halaman (`h2.head-title`) dan membungkus konten dengan
`.content-body > .container-fluid`. Menambahkan `container` lagi membuat
padding ganda.

### Langkah 2 — daftarkan rute & metadata

`src/App.jsx` — dua tempat, keduanya wajib:

```jsx
// (a) import lazy, di atas — jangan import statis; berkas ini jadi chunk sendiri
const NamaPage = lazy(() => import('./pages/NamaPage.jsx'));

// (b) PAGE_META — judul header + <title> tab browser
const PAGE_META = {
  // …
  '/nama-halaman': { title: 'Nama Halaman', subtitle: 'Satu baris penjelas' },
};

// (c) di dalam <Routes> milik ProtectedRoutes
<Route path="/nama-halaman" element={<NamaPage />} />
```

`PAGE_META[pathname]` di-*lookup* dengan path **persis**. Rute bersarang
(`/po-2026/:noPo`) akan jatuh ke `PAGE_META['/dashboard']`; untuk kasus itu,
tambahkan pencocokan prefix di `Shell`, bukan entri baru yang tidak akan pernah
cocok.

### Langkah 3 — masukkan ke sidebar

`src/components/layout/AppSidebar.jsx`, array `GROUPS`:

```jsx
{
  id: 'laporan',
  label: 'Laporan',
  icon: 'bi-file-earmark-bar-graph', // nama ikon Bootstrap Icons, tanpa awalan "bi-"
  children: [{ path: '/nama-halaman', label: 'Nama Halaman', badgeKey: 'rows' }],
},
```

`badgeKey: 'rows'` menampilkan jumlah baris PO sebagai badge. Hapus bila tidak
relevan.

**Sidebar sengaja tiga menu.** Menambah grup keempat adalah keputusan produk,
bukan keputusan teknis — konfirmasi dulu. Halaman pendukung (seperti
`/settings`) dibuka dari menu akun di header, bukan dari sidebar.

### Langkah 4 — verifikasi

```bash
npm run build
npm run audit:ui
```

lalu buka rutenya di browser pada 375 / 768 / 1440 px, mode terang **dan**
gelap, plus state kosong dan state galat.

---

## 2. Komponen siap pakai — API-nya

Jangan menulis ulang salah satu dari ini. Semuanya sudah menangani mode gelap.

### `Card` — `src/components/ui/Card.jsx`

```jsx
import Card from '../components/ui/Card.jsx';

<Card
  title="Ringkasan"          // h4.card-title; kosongkan → tanpa header
  subtitle="12 PO"           // p.po-card-sub
  action={<button className="btn btn-outline-primary btn-sm">Ubah</button>}
  footer={<div className="card-footer">…</div>}   // opsional
  bodyClassName="p-0"        // opsional
  className="h-100"          // opsional
>
  isi
</Card>
```

Catatan: slot `action` sengaja **tidak** memakai `.card-action` milik template —
selektor `.card-action > a` memaksa setiap tautan jadi kotak ikon 1.875rem
sehingga tombol teks terpotong. Pakai `.po-card-action` (sudah dipasang
otomatis oleh `Card`). Kalau butuh aksi di kartu buatan sendiri, tiru markup
`Card`, jangan pakai `.card-action`.

### `StatCard` — `src/components/ui/StatCard.jsx`

```jsx
import StatCard from '../components/ui/StatCard.jsx';

<StatCard
  label="Total PO"
  value={formatNumber(stats.totalPo)}
  note="Akumulasi tahun ini"     // opsional
  icon={<span className="bi bi-cart-check" aria-hidden="true" />}
  tone="primary"                  // primary | success | warning | danger | info
  onClick={() => setStatus('Open')}  // opsional → dirender <button>, jadi filter
  active={status === 'Open'}         // dipakai bersama onClick
  loading={loading}                  // → spinner menggantikan nilai
  valueClassName="mono"              // opsional
/>
```

`tone` menjadi kelas `bg-{tone}-light` milik template. **`dark` tidak tersedia**
— template W3Admin tidak punya `.bg-dark-light`, jadi kartu akan tampil tanpa
latar berwarna. Tone yang sudah dipakai di repo: `primary`, `info`, `warning`,
`danger`.

Merender `div` bila tanpa `onClick`, `button` bila ada `onClick`. Jangan
menambahkan `onClick` hanya supaya "bisa diklik" — kartu KPI yang bisa diklik
harus benar-benar memfilter sesuatu.

### `Badge` — `src/components/ui/Badge.jsx`

```jsx
import Badge from '../components/ui/Badge.jsx';

<Badge tone="success">Open</Badge>
<Badge tone="danger" light={false}>Cancelled</Badge>  // varian pekat
<Badge size="">Tanpa ukuran</Badge>
```

`tone`: `primary | success | warning | danger | info | dark`. Semua tone itu
punya pasangan `.light.badge-*` **dan** varian pekat di template. `light`
default `true` (pastel). Untuk status PO, gunakan `statusBadgeClass(status)`
dari `src/lib/format.js` bila butuh pemetaan status → tone.

Perhatikan: `Badge` menerima `dark`, tetapi `StatCard` **tidak**. Jangan
menyamakan daftar tone keduanya.

### `Segmented` — `src/components/ui/Segmented.jsx`

```jsx
import Segmented from '../components/ui/Segmented.jsx';

<Segmented
  ariaLabel="Filter status PO"
  value={status}
  onChange={setStatus}
  options={[
    { value: 'ALL', label: 'Semua', count: 12 },
    { value: 'Open', label: 'Open', count: 5 },
  ]}
/>
```

`options` boleh array string (`['ALL', 'Open']`) atau objek
`{ value, label, count }`. `count` opsional.

### `Modal` — `src/components/ui/Modal.jsx`

```jsx
import Modal from '../components/ui/Modal.jsx';

<Modal
  open={open}
  onClose={() => setOpen(false)}
  title="Tambah pengguna"     // string → h5.modal-title; node → dirender apa adanya
  size="lg"                   // sm | md | lg | xl
  scrollable                  // opsional, untuk isi panjang
  footer={
    <>
      <button className="btn btn-outline-secondary" onClick={() => setOpen(false)}>Batal</button>
      <button className="btn btn-primary" onClick={submit}>Simpan</button>
    </>
  }
>
  isi formulir
</Modal>
```

Sudah menangani: Escape, kunci scroll body, fokus awal ke panel, fokus kembali
ke elemen pemanggil, backdrop klik-tutup, `role="dialog"` + `aria-modal`.
**Jangan** menambahkan `data-bs-toggle` — Bootstrap JS tidak dimuat.

### `States` — `src/components/ui/States.jsx`

```jsx
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';

<LoadingState message="Memuat data…" />                       // role="status" aria-live
<EmptyState icon="bi-inbox" title="Belum ada PO" message="…" action={<button …/>} />
<ErrorState message={err} onRetry={reload} retryLabel="Coba lagi" />  // role="alert"
```

Ketiganya wajib dipakai di setiap permukaan yang memanggil API. Urutan
pemeriksaan yang benar: `loading` → `error` → `empty` → data. Membalik urutan
`error`/`empty` membuat kegagalan jaringan tampil sebagai "belum ada data".

### Tabel props lengkap — `src/components/ui/`

| Komponen | Prop | Tipe | Default | Catatan |
|---|---|---|---|---|
| `Card` | `title` | `string` | — | `h4.card-title`; kosong → header tidak dirender |
| | `subtitle` | `string` | — | `p.po-card-sub` |
| | `action` | `node` | — | slot kanan header, dibungkus `.po-card-action` |
| | `footer` | `node` | `null` | dirender setelah `.card-body` |
| | `bodyClassName` | `string` | `''` | mis. `p-0` untuk tabel penuh |
| | `className` | `string` | `''` | mis. `h-100` |
| | `children` | `node` | wajib | isi kartu |
| `StatCard` | `label` | `string` | wajib | `h6` kecil di atas nilai |
| | `value` | `node` | wajib | biasanya hasil `formatNumber`/`formatRupiah` |
| | `note` | `string` | — | keterangan di bawah nilai |
| | `icon` | `node` | — | dirender di `.icon-box.rounded-circle` |
| | `tone` | `string` | `'primary'` | `primary\|success\|warning\|danger\|info` — **tanpa `dark`** |
| | `onClick` | `fn` | — | ada → elemen jadi `<button>` |
| | `active` | `bool` | `false` | hanya berarti bersama `onClick`; → `aria-pressed` |
| | `valueClassName` | `string` | `''` | mis. `mono` |
| | `loading` | `bool` | `false` | spinner menggantikan `value` |
| `Badge` | `tone` | `string` | `'primary'` | termasuk `dark` (beda dengan `StatCard`) |
| | `children` | `node` | wajib | teks badge |
| | `light` | `bool` | `true` | pastel vs pekat |
| | `size` | `string` | `'sm'` | `sm` → `badge-sm`; `''` → tanpa kelas ukuran |
| | `className` | `string` | `''` | tambahan |
| `Segmented` | `options` | `Array<string\|{value,label,count}>` | wajib | `count` opsional |
| | `value` | `string` | wajib | nilai terpilih |
| | `onChange` | `fn(key)` | wajib | |
| | `ariaLabel` | `string` | — | wajib untuk grup filter tanpa heading |
| `Modal` | `open` | `bool` | wajib | `false` → `null`, tidak dirender |
| | `onClose` | `fn` | wajib | dipanggil oleh Escape, backdrop, tombol X |
| | `title` | `string \| node` | — | string → `h5.modal-title` |
| | `children` | `node` | wajib | isi `.modal-body` |
| | `footer` | `node` | — | isi `.modal-footer` |
| | `size` | `string` | `'lg'` | `sm\|md\|lg\|xl` |
| | `scrollable` | `bool` | `false` | untuk isi panjang |
| `LoadingState` | `message` | `string` | `'Memuat data…'` | `role="status"`, `aria-live="polite"` |
| `EmptyState` | `icon` | `string` | `'bi-inbox'` | nama ikon Bootstrap Icons |
| | `title` | `string` | `'Belum ada data'` | |
| | `message` | `string` | — | jelaskan kenapa kosong + langkah berikutnya |
| | `action` | `node` | — | tombol aksi |
| `ErrorState` | `message` | `string` | `'Terjadi kesalahan…'` | |
| | `onRetry` | `fn` | — | tanpa ini tombol coba lagi tidak muncul |
| | `retryLabel` | `string` | `'Coba lagi'` | |
| `HeaderClock` | `className` | `string` | `''` | jam kecil, satu baris |
| `DashboardClock` | — | — | — | jam besar + tanggal, kartu penuh |

Tabel ini sengaja **tidak** mencakup komponen di `components/po/` dan
`components/dashboard/` — keduanya spesifik domain (kolom PO, carousel berita,
kalender). Baca berkasnya langsung; polanya sama.

### `confirmAction` / `toast` — `src/components/ui/Confirm.js`

```js
import { confirmAction, toast } from '../components/ui/Confirm.js';

const ok = await confirmAction({
  title: 'Batalkan PO?',
  html: 'Tindakan ini tidak bisa dibatalkan.',
  confirmText: 'Ya, batalkan',
  danger: true,          // → ikon warning + fokus ke tombol Batal
});
if (!ok) return;

toast('PO tersimpan', 'success');   // success | error | warning | info
```

Warna tombol dibaca dari CSS variable saat runtime, jadi dialog ikut tema.
Jangan menanam warna di opsi SweetAlert2.

### `Clock` — `src/components/ui/Clock.jsx`

```jsx
import { DashboardClock, HeaderClock } from '../components/ui/Clock.jsx';

<HeaderClock />      // kecil, satu baris, untuk header halaman lain
<DashboardClock />   // besar + tanggal, untuk dashboard
```

Sumber waktu bersama di `src/lib/clock.js`. Jangan membuat `setInterval` sendiri
— dua timer akan berkedip tidak serempak dan membocorkan listener.

### Grafik — `src/components/dashboard/MonthlyChart.jsx`

Palet diambil lewat `chartPalette(isDark)` dari `src/lib/tokens.js`. Untuk
grafik baru, tiru berkas itu; **jangan** menulis `stroke="#a0cf1a"`.

---

## 3. Peta `src/styles/app.css`

4.885 baris, 24 seksi. Cari dulu di sini sebelum menulis CSS baru — kemungkinan
kelasnya sudah ada.

| Seksi | Isi | Kelas utama |
|---|---|---|
| 1 | Variabel bantu (`--po-*` lokal, alias `--border`/`--card-bg`) | — |
| 2 | Root shell, heading kartu, kolom dashboard | `.po-card-heading`, `.po-card-sub`, `.po-card-action`, `.po-dash-aside`, `.po-dash-main` |
| 3 | Header & topbar | `.po-header-title`, `.po-header-sub`, `.po-header-btn`, `.po-icon-btn`, `.po-sync-dot` |
| 4 | Kurs ticker | `.po-kurs`, `.po-kurs-value`, `.po-kurs-trend`, `.po-kurs-refresh` |
| 5 | Sidebar | `.po-brand-mark`, `.po-nav-badge`, `.po-menu-glyph` |
| 6 | KPI / stat | `.po-stat`, `.po-stat-value`, `.po-stat-note` |
| 7 | Toolbar tabel | `.po-toolbar`, `.po-toolbar-actions`, `.po-seg` |
| 7b | Tombol | varian `.btn` lokal |
| 8 | Tabel PO 23 kolom | `.po-sheet`, `.po-sheet-card`, `.po-sheet-scroll`, `.po-sheet-status` |
| 9 | Inspector | `.po-inspector`, `.po-kv`, `.po-steps`, `.po-progress` |
| 10 | Kalender transaksi | `.po-cal`, `.po-cal-cell`, `.po-cal-legend` |
| 11 | Modal & form | `.po-form-label`, `.po-req`, `.po-error`, `.po-summary` |
| 12 | OCR | `.po-dropzone`, `.po-scan`, `.po-ocr-*` |
| 12a | Konverter universal | `.po-choice-*`, `.po-fmt-*`, `.po-conv-*` |
| 12b | Footer | `.po-footer-brand`, `.po-footer-mark`, `.po-footer-sep` |
| 13 | Utilitas | `.po-loading`, `.po-empty`, `.po-spinner`, `.po-rank-*`, `.po-clamp` |
| 13b | Utilitas tambahan | `.min-w-0`, `.mono`, `.spin` |
| 14 | Responsif umum | `@media` 1199 / 767 / 575 |
| 15 | Dashboard: berita, kalender, ringkasan | `.po-hero`, `.po-thumb-strip`, `.po-carousel`, `.po-autoplay-*`, `.po-holiday-*`, `.po-brief-*` |
| 15b | Jam digital | `.po-clock-*` |
| 16 | Login | `.po-auth-*` |
| 17 | Menu pengguna | `.po-user-*` |
| 18 | Pengaturan akun | `.po-settings-*`, `.po-strength-*` |
| 19 | Responsif login & pengaturan | `@media` 991.98 / 575.98 |

Seksi **14 dan 19 diletakkan setelah seksi 18** karena ditambahkan belakangan,
jadi nomornya tidak berurutan dengan letaknya di berkas. Kalau menambah aturan
responsif untuk seksi baru, letakkan di akhir berkas setelah seksi 19 dan beri
nomor lanjut (mis. `20.`), jangan menyisipkan di tengah — urutan media query
menentukan pemenang.

---

## 4. Menambah warna atau ukuran

`src/styles/tokens.css` adalah **satu-satunya** tempat nilai warna mentah. Nilai
di template `style.css` (`--primary`, `--title`, `--border`, …) boleh dipakai
langsung lewat `var()`, tapi jangan menambah hex di `app.css`.

```css
/* tokens.css — :root */
--po-chart-band: #eef2fb;   /* komentar: diukur 4.9:1 terhadap --po-paper */
```

```css
/* app.css — pakai lewat var() */
.po-chart-band { background: var(--po-chart-band); }
```

Bila nilai itu harus berbeda di mode gelap, tambahkan di blok
`[data-theme-version='dark']` pada berkas yang sama. Jangan membuat blok tema
di berkas lain.

Untuk kode JS (grafik recharts, SweetAlert2) baca token lewat
`cssToken()` dari `src/lib/tokens.js`, jangan menanam string hex.

**Ukuran jarak**: gunakan skala 4/8/12/16/24/32/48/64 px. `1rem` di aplikasi ini
**14px**, bukan 16px — `2rem: 28px`, bukan 32px. Ini sering salah.

---

## 5. State checklist sebelum menyatakan selesai

| State | Wajib? | Alat |
|---|---|---|
| Loading | ya, tiap pemanggilan API | `<LoadingState>` / `StatCard loading` |
| Kosong | ya, bila daftar bisa kosong | `<EmptyState>` + aksi berikutnya |
| Galat + coba lagi | ya | `<ErrorState onRetry>` |
| Terfilter kosong | ya, bila ada pencarian/filter | `<EmptyState>` dengan pesan berbeda |
| Sebagian data | bila ada beberapa sumber | tangani per kartu, jangan kosongkan semua |
| Tanpa izin | ya, bila ada aksi admin | sembunyikan tombol + server tetap menolak 403 |
| Sedang mengirim | ya, pada formulir | label tetap, tambah spinner, disable |

Pola "sebagian data" sudah dicontohkan `DataContext`: `Promise.all` dengan
`.catch()` per endpoint, sehingga kegagalan `/api/kurs` tidak mengosongkan
tabel PO.

---

## 6. Perangkap yang sudah pernah menggigit

Semuanya nyata di repo ini; masing-masing sudah diperbaiki dan mudah terulang.

1. **`mm-collapse` wajib ada.** `metisMenu.min.css` menyembunyikan submenu hanya
   lewat `.metismenu .mm-collapse:not(.mm-show) { display: none }`. Tanpa
   `mm-collapse`, semua submenu selalu terlihat.
2. **`PAGE_META` harus punya entri per path persis.** Tanpa itu judul header
   jatuh ke Dashboard.
3. **`.card-action` template ≠ slot aksi `Card`.** Lihat seksi 2.
4. **Bootstrap CSS kedua = kerusakan tampilan.** `style.css` template sudah
   memuat Bootstrap 5. Impor `bootstrap/dist/css/bootstrap.min.css` lagi akan
   menimpa variabel dan menghapus penyesuaian tema.
5. **Bootstrap JS tidak dimuat.** `data-bs-toggle`, `data-bs-dismiss`, dan
   `new bootstrap.Modal(...)` tidak berfungsi. Pakai `Modal.jsx` / state React.
6. **`1rem` = 14px**, bukan 16px.
7. **Tombol nav-control menyusut di bawah 64rem.** Sudah ditangani seksi 3,
   tapi jangan menambah `position: fixed` baru untuk kontrol header.
8. **`preview` tidak mewarisi `server.proxy`.** `vite.config.js` sudah
   menyalinnya ke `preview.proxy`; jangan hapus blok itu, kalau tidak
   `npm run preview` membalas `index.html` untuk `/api/*` dan tabel tampak kosong.
9. **Mock `delay()` argumen ketiga adalah milidetik, bukan status HTTP.** Untuk
   membalas galat gunakan `json(res, body, status)`. Kesalahan ini pernah membuat
   login gagal dibalas 200.
10. **Jangan menulis berkas ber-UTF-8 lewat `Set-Content -replace` di
    PowerShell.** Karakter `—`, `·`, `→` berubah jadi mojibake. Pakai editor /
    alat tulis yang sadar UTF-8.
11. **Daftar `tone` `Badge` ≠ daftar `tone` `StatCard`.** Template punya
    `.light.badge-dark` tetapi **tidak** punya `.bg-dark-light`; memakai
    `tone="dark"` di `StatCard` menghasilkan kartu tanpa latar berwarna, tanpa
    error apa pun. Sebelum memakai tone baru, pastikan kelasnya ada:

    ```bash
    node -e "const c=require('fs').readFileSync('public/assets/css/style.css','utf8');console.log('.bg-info-light:',c.includes('.bg-info-light'))"
    ```

---

## 7. Verifikasi cepat

```bash
npm run audit:ui     # 0 error wajib; warning perlu alasan
npm run build        # chunk baru harus muncul
```

`npm run audit:ui` memanggil `scripts/audit-ui.mjs` (Node, jalan di Linux VPS
maupun Windows). Skrip resmi `scripts/audit-ui.ps1` memberi hasil identik dan
dipakai bila PowerShell tersedia.

Pemeriksaan yang **tidak bisa** diotomatiskan dan harus dilihat mata:

- 375 / 768 / 1440 px, terang dan gelap
- Tab sampai habis: focus ring terlihat, urutan masuk akal
- Kontras teks terhadap latarnya ≥ 4.5:1 (token di `tokens.css` sudah diukur,
  tapi kombinasi baru belum)
- State kosong dan galat, bukan hanya jalur sukses
