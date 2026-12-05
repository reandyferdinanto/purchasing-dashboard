import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import NavHeader from './components/layout/NavHeader.jsx';
import AppHeader from './components/layout/AppHeader.jsx';
import AppSidebar from './components/layout/AppSidebar.jsx';
import AppFooter from './components/layout/AppFooter.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';
import { LoadingState } from './components/ui/States.jsx';
import { useData } from './contexts/DataContext.jsx';
import { formatDate } from './lib/format.js';

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const PoSheetPage = lazy(() => import('./pages/PoSheetPage.jsx'));
const OcrPage = lazy(() => import('./pages/OcrPage.jsx'));

/**
 * Judul header per-route.
 * Dipakai juga sebagai <title> supaya tab browser informatif.
 */
const PAGE_META = {
  '/dashboard': { title: 'Dashboard', subtitle: 'Kurs, berita keuangan, dan kalender libur nasional' },
  '/po-2026': { title: 'Sheet PO 2026', subtitle: 'Kelola transaksi PO · GRPO · pembayaran' },
  '/multi-ocr': {
    title: 'Smart Multi-OCR',
    subtitle: 'Konversi gambar & PDF menjadi Excel atau Word',
  },
};

function RouteFallback() {
  return <LoadingState message="Memuat halaman…" />;
}

export default function App() {
  const { pathname } = useLocation();
  const { rows, kurs, stats, syncing, lastLoadedAt, reload, syncNow, setKurs } = useData();

  const meta = PAGE_META[pathname] || PAGE_META['/dashboard'];
  const lastSync = lastLoadedAt ? formatDate(lastLoadedAt.toISOString().slice(0, 10)) : null;

  const handleSync = async () => {
    const res = await syncNow();
    if (!res.ok) {
      // Gagal sync tidak boleh diam-diam: beri tahu lewat dialog kecil
      const { toast } = await import('./components/ui/Confirm.js');
      toast(res.error || 'Gagal sinkronisasi', 'error');
    }
  };

  return (
    <div id="main-wrapper">
      <NavHeader />
      <AppHeader
        title={meta.title}
        subtitle={meta.subtitle}
        lastSync={lastSync}
        kurs={kurs}
        onKursRefreshed={reload}
        onSync={handleSync}
        syncing={syncing}
      />
      <AppSidebar totalRows={stats?.totalRows || rows.length} />

      <div className="outer-body">
        <div className="inner-body">
          <div className="content-body">
            <div className="container-fluid">
              <h2 className="head-title">{meta.title}</h2>

              <ErrorBoundary key={pathname}>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route
                      path="/dashboard"
                      element={<DashboardPage kurs={kurs} onKursChange={setKurs} />}
                    />
                    <Route path="/po-2026" element={<PoSheetPage />} />
                    <Route path="/multi-ocr" element={<OcrPage />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </div>
          </div>
          <AppFooter />
        </div>
      </div>
    </div>
  );
}
