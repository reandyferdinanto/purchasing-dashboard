import { useMemo } from 'react';
import { useData } from '../../contexts/DataContext.jsx';
import StatCard from '../ui/StatCard.jsx';
import { EmptyState } from '../ui/States.jsx';
import { countByStatus, summarize } from '../../lib/analytics.js';
import { formatNumber, formatRupiahShort } from '../../lib/format.js';

/**
 * Ringkasan transaksi versi dashboard.
 *
 * Ini BUKAN salinan `PoSummary` di halaman Sheet PO 2026. Halaman itu butuh
 * grafik bulanan dan peringkat supplier/material karena ia juga tempat
 * membaca tabelnya. Dashboard cukup menjawab "seberapa besar beban kerja
 * hari ini", jadi yang ditampilkan hanya empat angka KPI dan baris status.
 *
 * Kelasnya memakai awalan `.po-dash-sum*` supaya perubahan di halaman tabel
 * tidak memengaruhi kartu ini, dan sebaliknya.
 */

export default function DashboardSummary({ onOpenSheet }) {
  const { rows, loading } = useData();

  const summary = useMemo(() => summarize(rows), [rows]);
  const statusCount = useMemo(() => countByStatus(rows), [rows]);

  // "Menunggu GRPO" = PO yang belum close dan belum dibatalkan.
  const waiting = summary.totalPO - statusCount.Close - statusCount.Cancelled;
  const completions = statusCount.Close + statusCount.Cancelled;
  const completionRate = summary.totalPO > 0 ? (completions / summary.totalPO) * 100 : 0;

  if (!loading && rows.length === 0) {
    return (
      <div className="card mb-0">
        <div className="card-body">
          <EmptyState
            icon="bi-inbox"
            title="Belum ada transaksi"
            message="Ringkasan muncul setelah sheet 'PO 2026' berisi data."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="card po-dash-sum mb-0">
      <div className="card-header">
        <div className="po-card-heading">
          <h4 className="card-title mb-0">Ringkasan Transaksi</h4>
          <p className="po-card-sub mb-0">
            {loading
              ? 'Menghitung…'
              : `${formatNumber(summary.totalPO)} PO · ${formatNumber(summary.totalItems)} baris item`}
          </p>
        </div>
        {onOpenSheet && (
          <div className="po-card-action">
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={onOpenSheet}>
              Buka sheet
              <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="card-body">
        <div className="row g-2">
          <div className="col-6 col-xl-3">
            <StatCard
              label="Nilai Aktif"
              value={formatRupiahShort(summary.totalNilai)}
              note={`${formatNumber(summary.totalItems)} item`}
              icon={<i className="bi bi-cash-stack" aria-hidden="true" />}
              tone="primary"
              loading={loading}
            />
          </div>
          <div className="col-6 col-xl-3">
            <StatCard
              label="Jumlah PO"
              value={formatNumber(summary.totalPO)}
              note={`${statusCount.Open} open · ${statusCount.Close} close`}
              icon={<i className="bi bi-file-earmark-text" aria-hidden="true" />}
              tone="info"
              loading={loading}
            />
          </div>
          <div className="col-6 col-xl-3">
            <StatCard
              label="Menunggu GRPO"
              value={formatNumber(waiting)}
              note={`${statusCount.Pending} pending`}
              icon={<i className="bi bi-truck" aria-hidden="true" />}
              tone="warning"
              loading={loading}
            />
          </div>
          <div className="col-6 col-xl-3">
            <StatCard
              label="Dibatalkan"
              value={formatNumber(statusCount.Cancelled)}
              note={formatRupiahShort(summary.totalCancelled)}
              icon={<i className="bi bi-x-octagon" aria-hidden="true" />}
              tone="danger"
              loading={loading}
            />
          </div>
        </div>

        <div className="po-dash-sum-bar">
          <div className="po-dash-sum-bar-head">
            <span className="po-card-sub mb-0">Tingkat penyelesaian PO</span>
            <span className="mono po-metric-inline">
              {loading ? '—' : `${completionRate.toFixed(1).replace('.', ',')}%`}
            </span>
          </div>
          <div className="po-progress mb-0">
            <span style={{ width: `${loading ? 0 : completionRate}%` }} />
          </div>
          <p className="po-stat-note mb-0">
            {completions} dari {summary.totalPO} PO sudah close atau dibatalkan. Sisa {waiting} masih
            berjalan.
          </p>
        </div>
      </div>
    </div>
  );
}
