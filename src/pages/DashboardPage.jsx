import { useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext.jsx';
import KursCard from '../components/dashboard/KursCard.jsx';
import NewsFeed from '../components/dashboard/NewsFeed.jsx';
import HolidayCalendar from '../components/dashboard/HolidayCalendar.jsx';
import DataSourceCard from '../components/dashboard/DataSourceCard.jsx';
import DashboardSummary from '../components/dashboard/DashboardSummary.jsx';
import { DashboardClock } from '../components/ui/Clock.jsx';

/**
 * Dashboard — ringkasan keadaan hari ini, bukan tempat membaca tabel.
 *
 * Susunan baris pertama sengaja dibuat seimbang tingginya:
 *
 *   ┌───────────────┬──────────────────────────────────┐
 *   │ Jam           │                                  │
 *   ├───────────────┤ Berita (carousel kecil)          │
 *   │ Kurs          │                                  │
 *   ├───────────────┼──────────────────────────────────┤
 *   │ Sumber data   │ Ringkasan transaksi (4 KPI)      │
 *   └───────────────┴──────────────────────────────────┘
 *
 * Sebelumnya berita mengisi kolom kanan sendirian dengan foto besar, sehingga
 * kartunya jauh lebih tinggi dari kolom kiri dan menyisakan ruang kosong di
 * bawah. Sekarang foto berita dibatasi 105px (pratinjau, bukan headline),
 * ringkasan transaksi mengisi sisa kolom kanan, dan kolom kiri tidak lagi
 * menggantung.
 *
 * Ringkasan transaksi di sini HANYA empat KPI + baris status. Grafik bulanan
 * dan peringkat supplier/material tetap di halaman Sheet PO 2026, tempat
 * tabelnya berada — angka tanpa tabel sumbernya hanya menambah gulir.
 *
 * Catatan: kurs dan berita punya sumber berbeda dari sheet, sehingga
 * kegagalan salah satu tidak boleh mengosongkan yang lain. Setiap kartu
 * menangani loading/error-nya sendiri.
 */
export default function DashboardPage() {
  const { kurs, kursHistory, stats, lastLoadedAt, loading, reload, setKurs } = useData();
  const navigate = useNavigate();

  return (
    <>
      <div className="row g-3">
        <div className="col-xl-5 po-dash-aside">
          <DashboardClock />

          <KursCard kurs={kurs} history={kursHistory} onChange={setKurs} />

          <DataSourceCard
            stats={stats}
            lastLoadedAt={lastLoadedAt}
            onReload={reload}
            loading={loading}
            compact
          />
        </div>

        <div className="col-xl-7 po-dash-main">
          <NewsFeed limit={6} />

          <DashboardSummary onOpenSheet={() => navigate('/po-2026')} />
        </div>
      </div>

      <div className="row g-3 mt-0">
        <div className="col-12">
          <div className="card po-holiday-card mb-0">
            <div className="card-header">
              <div className="po-card-heading">
                <h4 className="card-title mb-0">Kalender Libur Nasional</h4>
                <p className="po-card-sub mb-0">
                  Libur nasional · cuti bersama · hari besar — acuan jadwal kirim &amp; terima barang
                </p>
              </div>
            </div>
            <div className="card-body">
              <HolidayCalendar />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
