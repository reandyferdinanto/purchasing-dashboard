# Bot PO UI — Sheet PO 2026 (W3Admin)

Frontend khusus **PO** untuk backend `bot-po-whatsapp`. Dibangun memakai
template **W3Admin (Bootstrap 5)** dengan tema visual mengikuti
`w3admin-vite.vercel.app` (dashboard `index-3`).

Aplikasi ini **berdiri sendiri** (side-by-side) dan **tidak menyentuh**
`bot-po-whatsapp/src/`. Backend tetap satu-satunya pemilik data; UI hanya
membaca dan mengirim perintah ke endpoint yang sudah ada.

**Bekerja di repo ini?** Baca [`AGENTS.md`](AGENTS.md) lebih dulu — di situ
aturan wajibnya (token warna, larangan Bootstrap CSS kedua & jQuery, state
wajib, perintah verifikasi). Peta teknis ada di
[`docs/UI-PATTERNS.md`](docs/UI-PATTERNS.md): letak tiap kelas CSS, API semua
komponen, dan urutan menambah halaman.

## Lingkup

Sidebar sengaja berisi **tiga menu saja**:

| Menu | Rute | Isi |
| --- | --- | --- |
| Dashboard | `/dashboard` | Jam &amp; tanggal, kurs USD/IDR, berita finansial terbaru (CNBC Indonesia + Detik Finance), dan kalender libur nasional / cuti bersama / hari peringatan Indonesia |
| Purchasing → Sheet PO 2026 | `/po-2026` | Ringkasan PO (KPI, sebaran status, progres penyelesaian, grafik nilai per bulan, supplier & material teratas) + tabel 23 kolom (A–W), pencarian, filter status, pagination, panel detail baris, buat / ubah / batalkan PO |
| Smart Multi-OCR → Konversi Dokumen | `/multi-ocr` | Konverter dokumen universal: gambar/PDF → Excel (`.xlsx`) atau Word (`.docx`). Pratinjau blok teks + tabel sesuai urutan asli, bisa dikoreksi, disalin (Ctrl+V ke Excel/Word), atau diunduh |

Modul di luar PO **sengaja tidak ada**: Kasbon, Kas Kecil, Warehouse,
Maintenance, Supplier, Material, statistik multi-tahun, dan Google Drive
settings.

Submenu sidebar **selalu mulai tertutup**, termasuk grup yang memuat halaman
aktif — submenu hanya terbuka lewat klik. Tanpa itu tinggi menu berubah
sendiri setiap navigasi dan terasa berisik. Judul grup tetap ditandai aktif
(`mm-active`) supaya posisi pengguna masih terbaca.

Halaman **Pengaturan** (akun & keamanan) tidak menjadi menu keempat: ia
dibuka dari menu akun di header. Lihat bagian *Login & akun*.

Ringkasan PO dulu berada di Dashboard. Setelah Dashboard diisi kurs, berita,
dan kalender, ringkasan itu **dipindah ke halaman Sheet PO 2026** (bisa
dilipat) supaya Dashboard tetap ringan dan ringkasan tetap dekat dengan
tabelnya.

### Dua jalur menambah PO

Tombol **PO Baru** di halaman Sheet PO 2026 tidak langsung membuka formulir.
Ia menampilkan pilihan:

| Jalur | Kapan dipakai |
| --- | --- |
| **Input Manual** | PO dibuat langsung di sistem — formulir nomor PO, supplier, dan daftar barang |
| **Scan Dokumen** | PO / surat jalan sudah ada sebagai foto atau PDF — unggah, verifikasi hasil baca, lalu simpan |

Alur scan PO sengaja **tidak** ada di halaman Smart Multi-OCR lagi: halaman
itu sekarang murni konverter dokumen umum, sedangkan hasil scan PO bermuara ke
sheet PO 2026, jadi tempatnya di sana. PO baru menambah baris; surat jalan
memperbarui kolom GRPO pada PO yang sudah ada.

## Konverter dokumen (Smart Multi-OCR)

Empat kombinasi yang didukung: gambar → Excel, PDF → Excel, gambar → Word,
PDF → Word.

Alur di balik layar:

1. Berkas diunggah ke **`POST /api/convert/parse`**. Backend memakai jalur
   PDF-teks bila dokumen digital, **AI Vision** bila tersedia, dan Tesseract
   sebagai cadangan offline.
2. Balasan berisi **urutan blok** — `text` (baris teks) dan `table` (header +
   baris). Urutan ini dipertahankan apa adanya sehingga dokumen campuran
   (kop → tabel → total → catatan) tidak kehilangan konteks.
3. Pratinjau menampilkan blok tersebut sebagai "kertas". Tombol **Koreksi**
   mengubah baris/sel menjadi input agar salah baca OCR bisa diperbaiki.
4. Keluaran:
   - **Salin ke Excel** — tabrahan kolom (TSV), menempel rapi per sel.
   - **Salin ke Word** — tabel HTML asli, bukan karakter tab.
   - **Unduh** — memanggil **`POST /api/convert/export`** dan menerima berkas
     `.xlsx` / `.docx` sungguhan.

Angka dikonversi ke tipe numerik saat ekspor (kode berawalan nol dan angka
>15 digit tetap teks), jadi kolom kuantitas/harga langsung bisa dijumlahkan di
Excel.

## Menjalankan

```bash
npm install
npm run dev
```

Berjalan di **http://localhost:5174** (port 5173 dipakai app lama).

Dev server **tidak akan crash atau membanjiri konsol** saat backend mati.
`dev/backendGuardPlugin.js` memeriksa ketersediaan backend, lalu membalas
`503` dengan pesan jelas; UI menampilkannya sebagai "Backend belum berjalan…"
lengkap dengan tombol coba lagi. Begitu backend hidup, permintaan langsung
di-proxy lagi tanpa perlu restart.

### Dua mode data

**1. Mode mock (tanpa backend / tanpa token Google)**

```powershell
# PowerShell
$env:MOCK_API="1"; npm run dev
```

```bash
# bash
MOCK_API=1 npm run dev
```

Semua `/api/*` dilayani `mock/fixtures.js` (12 PO, 25 baris). Cocok untuk kerja
UI, review desain, dan demo luring.

Mock juga menangani `/api/auth/*` (akun `admin`/`admin`), `/api/convert/*`, dan
`/api/openwa/*` — termasuk 3 nomor WhatsApp tiruan, QR, saklar fitur, serta
validasi 400/404/409 yang sama dengan backend asli. Jadi kartu **Pengaturan →
Bot WhatsApp** dan **Fitur Bot** bisa diuji penuh tanpa OpenWA, VPS, maupun
token Google. Perubahan saklar & nomor hanya bertahan selama server dev hidup.

**2. Mode backend asli**

```bash
npm run dev
```

Vite mem-proxy `/api` ke `BOT_API_TARGET` (default `http://localhost:3000`).
Backend harus hidup dan `credentials/token.json` harus valid; kalau belum,
`/api/pos` membalas **401** dan UI menampilkan status galat dengan tombol
coba lagi.

Kalau backend sama sekali belum dijalankan, permintaan tidak pernah sampai ke
proxy: guard dev membalas **503** lebih dulu, dan konsol hanya mencetak satu
peringatan per menit — bukan stack trace `ECONNREFUSED` untuk setiap request.

## Konfigurasi

Buat `.env` (lihat `.env.example`):

| Variabel | Default | Arti |
| --- | --- | --- |
| `MOCK_API` | _(kosong)_ | `1` = layani `/api/*` dari mock lokal |
| `BOT_API_TARGET` | `http://localhost:3000` | Alamat backend saat dev / preview |
| `VITE_ADMIN_USER` | `admin` | Hanya **petunjuk** username di formulir login |
| `VITE_ADMIN_PASSWORD` | `admin` | Tidak dipakai UI; lihat catatan di bawah |

`VITE_*` disisipkan Vite ke bundle JavaScript yang dikirim ke browser, jadi
**bukan pengamanan** — siapa pun bisa membacanya. Password sungguhan hanya
ada sebagai hash scrypt di backend (`cache/users.json`), dibuat dari
`AUTH_DEFAULT_USERNAME` / `AUTH_DEFAULT_PASSWORD` di `.env` repo
`bot-po-whatsapp`. Halaman login memakai `VITE_ADMIN_USER` hanya untuk
mengisi kolom username; kolom password selalu kosong.

## Login & akun

Halaman `/login` adalah satu-satunya pintu masuk. Selama pengguna belum
masuk, `DataProvider` belum dipasang sehingga tidak ada satu pun permintaan
`/api/pos` atau `/api/stats` yang dikirim (dulu halaman login ikut memicu
401 di log server).

- Akun awal dibuat backend saat pertama dijalankan: `admin` / `admin`
  (ganti lewat **Pengaturan → Keamanan Akun**).
- Password di-hash **scrypt** dengan salt acak per akun dan tidak pernah
  dikirim balik ke UI.
- Sesi memakai token bertanda tangan HMAC (stateless, tidak butuh tabel
  sesi). Token disimpan di `localStorage`; `GET /api/auth/me` memvalidasinya
  saat halaman dimuat.
- Mengganti password menaikkan `tokenVersion` akun, sehingga sesi di
  perangkat lain langsung berakhir tanpa perlu daftar sesi di server.
- Percobaan login dibatasi per kombinasi IP + username (8 kali / 5 menit).
- `AUTH_REQUIRE_API=false` (default) membuat `/api` tetap terbuka seperti
  sebelumnya, supaya dashboard lama dan integrasi yang sudah berjalan tidak
  putus. Set `true` bila seluruh API juga harus menolak tanpa token.

Halaman **Pengaturan** dibuka dari menu akun di header (klik nama/avatar di
kanan atas) — bukan menu sidebar keempat. Sidebar sengaja tetap tiga menu.
Isinya dua hal yang dipisah tegas:

| Bagian | Siapa | Isi |
| --- | --- | --- |
| Keamanan Akun | semua yang login | Ganti password sendiri (butuh password lama) |
| Pengguna Dashboard | admin saja | Tambah akun, ubah nama/peran, reset password, hapus akun |

Viewer tidak melihat tombol kelola pengguna, dan server tetap menolak
(`403`) bila endpoint dipanggil langsung.

## Berita finansial

Sumber: feed RSS resmi **CNBC Indonesia** (`/news`, `/market`, `/syariah`) dan
**Detik Finance** (`finance.detik.com/rss`). Keduanya tidak mengirim header
CORS, jadi browser tidak bisa mem-fetch-nya langsung dari halaman produksi.

Urutan yang dipakai `src/services/news.js`:

1. **`/rss/feed?source=cnbc|detik`** — middleware Vite di
   `dev/newsPlugin.js` yang mengambil feed, mem-parse XML, dan mengembalikan
   JSON. Cache 5 menit, timeout 8 detik, membalas `502` bila gagal.
   Ini berjalan di `npm run dev` dan `npm run preview`.
2. **`https://api.rss2json.com/v1/api.json`** — layanan pihak ketiga sebagai
   cadangan bila proxy tidak tersedia (mis. `dist/` disajikan Nginx statis
   tanpa proses Node). Kuota gratis ±120 permintaan/jam.

Hasil di-cache 10 menit di sisi klien. Kalau kedua jalur gagal dan ada cache
lama, daftar lama tetap ditampilkan bersama penanda galat — bukan layar kosong.

Tampilan berita berupa **carousel**: satu berita utama dengan strip thumbnail
horizontal sebagai navigasi sekaligus penanda posisi ("3 / 6"). Putar-otomatis
berjalan **setiap 3 detik** (`AUTOPLAY_MS`) dan menyala secara bawaan.
Kontrolnya:

- Tombol jeda/putar di header kartu. Pilihan disimpan di
  `localStorage` (`botpo.news.autoplay`), jadi tidak perlu diulang tiap buka.
- Berhenti saat fokus keyboard masuk ke carousel, saat tab disembunyikan, dan
  saat kursor menunjuk tombol kontrol. Timer direset pada setiap perpindahan
  slide supaya bilah progres selalu sinkron dengan sisa waktu.
- Dimatikan seluruhnya saat `prefers-reduced-motion: reduce` — tombol dan
  bilah progres disembunyikan, karena tanpa gerakan bilah hanya terlihat
  seperti garis kosong.

Foto utama memakai rasio **16:9**, sama dengan rasio gambar dari feed
Detik/CNBC (terukur 1.773–1.791), sehingga `object-fit: cover` tidak memangkas
apa pun. Ini dicapai dengan menurunkan **tinggi dari lebar**, bukan mematok
tinggi. Percobaan sebelumnya mematok tinggi 105px pada foto selebar kartu:
wadahnya jadi 5,7:1 dan sekitar 69% tinggi gambar terpangkas — foto terlihat
terpotong. Di layar ≥ 1200px foto diletakkan di samping judul (kolom kiri
12.5rem) agar kartu tidak terlalu tinggi; di bawah itu hero bertumpuk dengan
lebar foto dibatasi 18rem supaya kolom judul tetap cukup lebar.

Judul sengaja ditempatkan **di luar** foto, tidak ditumpuk di atasnya, karena
gambar berasal dari situs lain yang kecerahannya tidak bisa dikendalikan
sehingga teks di atas foto tidak dapat dijamin terbaca.

**Catatan produksi:** untuk memakai jalur pertama di server, jalankan proses
Node kecil yang memasang `newsPlugin()` (atau salin logikanya ke Express) lalu
proxy `/rss/` ke proses itu dari Nginx. Tanpa itu, cadangan rss2json yang
dipakai.

Pada filter **Semua**, daftar diselang-seling per sumber. Detik menerbitkan
belasan artikel per jam sedangkan CNBC beberapa per hari; kalau hanya diurutkan
menurut waktu, enam slot teratas selalu terisi Detik.

## Jam digital

Dua bentuk dari **satu sumber waktu** (`src/lib/clock.js`):

| Tempat | Bentuk |
| --- | --- |
| Header — semua halaman | Kecil: `HH:MM`, ikon jam, tanpa tanggal |
| Dashboard | Besar: `HH:MM` + nama hari dan tanggal Indonesia di bawahnya |

Detik **tidak** ditampilkan. Satu-satunya penanda waktu berjalan adalah titik
dua yang berkedip sekali per detik.

Yang perlu diketahui kalau nanti mengubahnya:

- **Satu timer untuk semua jam.** Header dan dashboard berlangganan ke timer
  yang sama (`useSyncExternalStore`), bukan `setInterval` masing-masing. Dua
  interval terpisah pasti meleset beberapa milidetik, sehingga pada pergantian
  menit satu jam bisa menunjukkan `14:30` sementara yang lain `14:29`, dan
  titik duanya berkedip bergantian.
- **Fase kedipan dihitung dari detik epoch**, bukan dari animasi CSS. Karena
  itu kedua jam berkedip serempak dan tetap selaras dengan jam dinding.
- **Penjadwalan ulang ke awal detik**, bukan `setInterval(1000)`. `setInterval`
  menumpuk drift; setelah beberapa jam angka yang tampil bisa meleset beberapa
  detik. Timer juga disinkronkan ulang saat tab kembali terlihat, karena
  browser menahan timer di tab latar.
- **Timer mati saat tidak ada pelanggan**, jadi halaman tanpa jam tidak
  membangunkan timer sama sekali.
- Angka memakai font mono dengan `tabular-nums`; tanpa lebar digit tetap, `14:11`
  sedikit lebih sempit dari `14:00` sehingga jam bergeser setiap pergantian
  menit.
- Titik dua diberi `margin` negatif berbasis `em` karena JetBrains Mono memberi
  setiap glyph lebar penuh 0.6em — tanpa itu jam terbaca `13 : 30`.
- Singkatan zona (`WIB`/`WITA`/`WIT`) hanya muncul bila zona waktu browser
  dikenali; di luar itu disembunyikan alih-alih menebak.

Untuk pembaca layar, angka jam ditandai `aria-hidden` dan diganti teks
"Pukul 14 30 WIB" — tanpa itu akan terbaca "14 titik dua 30", dan bila
dipasangi `aria-live` seluruh jam akan dibacakan ulang setiap detik.

## Kalender libur

`src/lib/holidays.js` memuat data statis:

- **Libur nasional + cuti bersama** sesuai SKB 3 Menteri untuk **2026** dan
  **2027**.
- **Hari peringatan** (bukan hari libur): Kartini, Hardiknas, Batik, Sumpah
  Pemuda, Pahlawan, Ibu.

Tidak ada API: daftar ini diterbitkan sekali setahun dan tidak berubah, jadi
data statis lebih cepat, tetap jalan offline, dan tidak butuh kunci.

Penanda jenis memakai **bentuk berbeda** (lingkaran / kotak / belah ketupat),
bukan hanya warna, agar tetap terbaca oleh pengguna buta warna. Di layar
< 576 px label nama hari disembunyikan (sel hanya ~40 px) dan agenda di bawah
kalender yang menampilkan nama lengkapnya.

## Build

```bash
npm run build     # hasil di dist/
npm run preview   # cek hasil build secara lokal di http://localhost:4174
npm run audit:ui  # audit warna mentah / !important / transition-all
```

`audit:ui` menjalankan `scripts/audit-ui.mjs` (Node murni, jalan di Linux VPS
maupun Windows) dan harus melaporkan **0 error**. `scripts/audit-ui.ps1`
adalah skrip resmi dengan aturan identik untuk mesin yang punya PowerShell.
Keduanya mengecualikan `src/styles/tokens.css` (satu-satunya tempat hex boleh
ditulis); berkas lain tidak punya pengecualian.

`preview` memakai port **4174** dan tetap melayani mock API serta proxy
`/rss/feed`, jadi hasil build bisa diuji penuh tanpa backend maupun koneksi
ke layanan pihak ketiga. Tanpa konfigurasi `preview.proxy`, Vite membalas
`index.html` untuk `/api/*` dan tabel PO akan tampak kosong.

## Struktur

```text
index.html                  atribut tema <body> (data-theme-version, data-layout, …)
public/assets/css/style.css  CSS template W3Admin (Bootstrap 5 sudah di dalamnya)
public/vendor/bootstrap-icons/  ikon (disalin lokal, tanpa CDN)
mock/                       fixtures + middleware mock API
dev/
  backendGuardPlugin.js     penjaga backend & pesan 503 yang jelas
  newsPlugin.js             proxy /rss/feed + parser RSS
src/
  App.jsx                   shell + routing + gerbang login
  pages/                    LoginPage, DashboardPage, PoSheetPage, OcrPage,
                            SettingsPage (akun & keamanan)
  contexts/                 ThemeContext, AuthContext (sesi & token), DataContext,
                            ConversionContext (pekerjaan konversi tetap jalan antar halaman)
  components/
    layout/                 NavHeader, AppSidebar, AppHeader (+ menu akun), AppFooter
    ui/                     Card, StatCard, Badge, Segmented, Modal, Confirm, States,
                            KursTicker, Clock (HeaderClock / DashboardClock)
    po/                     PoSummary, SheetTable, RowInspector, Create/Edit/Cancel PO,
                            PoEntryChooser (manual vs scan), PoScanModal (scan PO/GRPO)
    ocr/                    ConversionReport (ringkasan + galat per halaman)
    settings/               BotWhatsappCard (nomor OpenWA), BotFeaturesCard (saklar fitur)
    dashboard/              KursCard, NewsFeed, HolidayCalendar, DataSourceCard
  services/
    api.js                  satu-satunya lapisan HTTP PO (axios, baseURL /api)
                            + interceptor token Bearer & event `botpo:unauthorized`
                            + errorText() untuk pesan galat siap tampil
                            + convertDocuments() / exportConverted()
                            + login/logout/getMe/getUsers/createUser/changePassword
                            + getOpenwaOverview/createOpenwaSession/… + saklar fitur
    news.js                 rantai /rss/feed → rss2json + cache 10 menit
  styles/tokens.css         SEMUA nilai warna mentah (--po-*)
  styles/app.css            kelas komponen; tidak boleh ada hex
  lib/                      format angka, agregasi, kalender libur, token chart,
                            clock.js (sumber waktu bersama untuk jam),
                            convert.js (TSV/HTML/pratinjau, salin, unduh)
scripts/
  audit-ui.mjs              audit token/anti-slop versi Node (lintas platform)
  audit-ui.ps1              versi resmi PowerShell, aturan identik
```

Dua berkas panduan: `AGENTS.md` (aturan wajib untuk manusia maupun agen) dan
`docs/UI-PATTERNS.md` (peta CSS, API komponen, urutan menambah halaman).

## Aturan yang dipatuhi

- **Satu sumber warna.** Tidak ada hex di `app.css` atau di JSX. Warna baru
  wajib ditambahkan dulu ke `src/styles/tokens.css`, dan grafik membaca token
  lewat `src/lib/tokens.js`.
- **Satu sistem styling.** Hanya `style.css` template + `app.css`. Jangan
  menambahkan `bootstrap/dist/css/bootstrap.min.css`.
- **Tanpa jQuery.** Modal, backdrop, dropdown, submenu sidebar, dan menu akun
  dikendalikan React (kelas `show` / `mm-show`), bukan metisMenu/plugin
  template.
- **Status lengkap.** Setiap daftar punya loading, kosong, galat + coba lagi,
  dan kondisi terfilter-kosong.
- **Kontras terukur.** Setiap pasangan teks/latar dicek WCAG 4.5:1 di mode
  terang dan gelap.

## Catatan backend

- **Endpoint auth baru**: `POST /api/auth/login`, `GET /api/auth/me`,
  `POST /api/auth/logout`, `GET|POST /api/auth/users`,
  `PATCH|DELETE /api/auth/users/:id`, `POST /api/auth/change-password`.
  Akun disimpan di `cache/users.json` (di-gitignore) dan kunci penanda tangan
  token di `cache/auth_secret.key`. Keduanya harus ikut di-backup.
- **Endpoint konversi**: `POST /api/convert/parse` (multipart `files`) dan
  `POST /api/convert/export` (`{ title, blocks, target }` → berkas biner).
  Keduanya memakai AI Vision yang sudah ada.
- `DELETE` pembatalan PO didaftarkan backend sebagai `/api/pos/:noPo` di dalam
  router yang sudah di-mount pada `/api`, jadi URL hidupnya
  **`/api/api/pos/:noPo`**. UI memakai path itu apa adanya (lihat
  `CANCEL_PO_PATH` di `src/services/api.js`) sampai backend dirapikan.
- Backend menyajikan SPA lamanya dari `bot-po-whatsapp/client/dist`
  (`src/server.js`). Agar app ini tampil di domain produksi, hasil `dist/`
  harus disajikan terpisah (blok `root` Nginx sendiri) dan `/api` di-proxy ke
  Express.
- Data asli butuh `node auth-google.js` di repo backend untuk menghasilkan
  `credentials/token.json`. Tanpa itu `/api/pos` membalas 401.
- Konversi tetap jalan tanpa `ROUTER9_API_KEY`: AI Vision dilewati dan
  Tesseract lokal yang dipakai (lebih lambat dan tanpa deteksi tabel).

## Verifikasi terakhir

```bash
npm run build
powershell -NoProfile -File "C:/Users/eluon/.config/opencode/skills/ui-build-guardrails/scripts/audit-ui.ps1" -Path src
```

Hasil: build lulus, audit `0 error(s), 0 warning(s)`, dan tampilan
diverifikasi pada 375 / 768 / 992 / 1440 px dalam mode terang dan gelap —
termasuk state galat "backend mati" (bukan hanya happy path).

Alur login diuji di browser terhadap mock API: login `admin`/`admin` masuk ke
`/dashboard`, password salah menampilkan "Username atau password salah." di
dalam formulir (bukan hanya di konsol), logout mengembalikan ke `/login` dan
menghapus `localStorage.botpo.auth`. Sweep kontras otomatis pada `/login` dan
`/settings` (terang + gelap, 375 dan 1440 px) menghasilkan **0 pelanggaran**;
dua temuan awal diperbaiki — titik pemisah `--po-faint` (2.55:1) dan penanda
wajib `*` merah tua (3.94:1 di atas kartu gelap).

Konverter diuji end-to-end terhadap backend asli: gambar bertext → teks
terbaca (jalur Tesseract tanpa `ROUTER9_API_KEY`), lalu `.xlsx` (7 KB, `PK`,
dibuka ulang dengan ExcelJS) dan `.docx` (2,5 KB, semua bagian ZIP valid)
benar-benar terbentuk. Tombol salin menampilkan pesan cadangan saat browser
menolak akses clipboard tanpa izin pengguna — bukan gagal diam-diam.
