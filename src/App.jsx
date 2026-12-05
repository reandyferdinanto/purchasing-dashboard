import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import NavHeader from './components/layout/NavHeader.jsx';
import AppHeader from './components/layout/AppHeader.jsx';
import AppSidebar from './components/layout/AppSidebar.jsx';
import AppFooter from './components/layout/AppFooter.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';
import { LoadingState } from './components/ui/States.jsx';
import { DataProvider, useData } from './contexts/DataContext.jsx';
import { ConversionProvider } from './contexts/ConversionContext.jsx';
import { useAuth } from './contexts/AuthContext.jsx';
import { formatDate } from './lib/format.js';

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const PoSheetPage = lazy(() => import('./pages/PoSheetPage.jsx'));
const OcrPage = lazy(() => import('./pages/OcrPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));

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
  '/settings': { title: 'Pengaturan', subtitle: 'Akun dashboard & keamanan password' },
};

function RouteFallback() {
  return <LoadingState message="Memuat halaman…" />;
}

/** Kerangka dashboard: header, sidebar, konten, footer. */
function Shell({ children }) {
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
                <Suspense fallback={<RouteFallback />}>{children}</Suspense>
              </ErrorBoundary>
            </div>
          </div>
          <AppFooter />
        </div>
      </div>
    </div>
  );
}

/** Rute yang butuh login. */
function ProtectedRoutes() {
  // DataProvider baru dipasang SETELAH login: tanpa ini halaman login akan
  // ikut memicu `/api/stats`, `/api/pos`, dan `/api/kurs` yang pasti ditolak
  // 401 — derau di log server dan tiga spinner yang tidak ada gunanya.
  return (
    <DataProvider>
      <ConversionProvider>
        <Shell>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/po-2026" element={<PoSheetPage />} />
            <Route path="/multi-ocr" element={<OcrPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Shell>
      </ConversionProvider>
    </DataProvider>
  );
}

export default function App() {
  const { status } = useAuth();

  // Selama token tersimpan sedang divalidasi, tampilkan layar tunggu yang
  // netral. Merender dashboard lebih dulu lalu memantul ke /login membuat
  // seluruh isi halaman berkedip untuk pengguna yang sesinya sudah habis.
  if (status === 'checking') {
    return (
      <div className="po-auth-checking">
        <LoadingState message="Memeriksa sesi…" />
      </div>
    );
  }

  if (status === 'anon') {
    return (
      <Suspense fallback={<div className="po-auth-checking"><LoadingState message="Memuat…" /></div>}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    );
  }

  return <ProtectedRoutes />;
}
