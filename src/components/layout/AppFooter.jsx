/**
 * Footer W3Admin (`div.footer`), ditempatkan di dalam `.inner-body`.
 *
 * Template aslinya hanya berisi satu paragraf copyright rata tengah. Versi ini
 * memakai dua sisi: identitas aplikasi di kiri, status sinkronisasi di kanan.
 * Kalimat "Tema Terang/Gelap" sengaja tidak ditampilkan — mode tema sudah
 * ditunjukkan ikon matahari/bulan di header, jadi mengulangnya di footer hanya
 * menambah noise.
 */
export default function AppFooter() {
  const year = new Date().getFullYear();

  return (
    <div className="footer">
      <div className="copyright">
        <p className="po-footer-brand">
          <span className="po-footer-mark" aria-hidden="true">
            PO
          </span>
          &copy; {year} Dashboard PO
          <span className="po-footer-sep" aria-hidden="true">
            ·
          </span>
          Purchasing
        </p>

        <p className="po-footer-status">
          <span className="po-sync-dot" aria-hidden="true" />
          Data tersinkron otomatis dari Google Sheets setiap 30 menit
        </p>
      </div>
    </div>
  );
}
