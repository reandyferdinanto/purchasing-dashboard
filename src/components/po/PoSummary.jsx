import { useMemo, useState } from 'react';
import { useData } from '../../contexts/DataContext.jsx';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import Card from '../ui/Card.jsx';
import StatCard from '../ui/StatCard.jsx';
import Segmented from '../ui/Segmented.jsx';
import { EmptyState } from '../ui/States.jsx';
import MonthlyChart from '../dashboard/MonthlyChart.jsx';
import DataSourceCard from '../dashboard/DataSourceCard.jsx';
import {
  availableYears,
  countByStatus,
  monthlyValue,
  summarize,
  topMaterials,
  topSuppliers,
} from '../../lib/analytics.js';
import { formatNumber, formatRupiah, formatRupiahShort } from '../../lib/format.js';

/**
 * Ringkasan transaksi PO di atas tabel.
 *
 * Blok ini dulu berada di Dashboard. Karena isinya menjawab "bagaimana PO
 * saya berjalan" — bukan "apa yang perlu saya ketahui hari ini" — blok ini
 * dipindah ke sini, tepat di atas tabel yang menampilkan sumber angkanya.
 *
 * Bisa dilipat: pengguna yang hanya ingin membaca tabel tidak perlu
 * menggulir melewati grafik.
 */
export default function PoSummary() {
  const { rows, stats, loading, lastLoadedAt, reload } = useData();
  const { isDark } = useTheme();

  const [open, setOpen] = useState(false);

  const years = useMemo(() => availableYears(rows), [rows]);
  const [year, setYear] = useState(() => years[0]);
  const activeYear = years.includes(year) ? year : years[0];

  const summary = useMemo(() => summarize(rows), [rows]);
  const statusCount = useMemo(() => countByStatus(rows), [rows]);
  const monthly = useMemo(() => monthlyValue(rows, activeYear), [rows, activeYear]);
  const suppliers = useMemo(() => topSuppliers(rows, 5), [rows]);
  const materials = useMemo(() => topMaterials(rows, 5), [rows]);

  const maxSupplier = suppliers[0]?.nilai || 1;
  const maxMaterial = materials[0]?.qty || 1;

  const completions = statusCount.Close + statusCount.Cancelled;
  const completionRate = summary.totalPO > 0 ? (completions / summary.totalPO) * 100 : 0;

  return (
    <div className="card po-summary-card mb-3">
      <div className="card-header po-summary-head">
        <div className="po-card-heading">
          <h4 className="card-title mb-0">Ringkasan Transaksi</h4>
          <p className="po-card-sub mb-0">
            {loading
              ? 'Menghitung…'
              : `${formatNumber(summary.totalPO)} PO · ${formatNumber(summary.totalItems)} baris item`}
          </p>
        </div>

        <div className="po-card-action">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            aria-expanded={open}
            aria-controls="po-summary-body"
            onClick={() => setOpen((v) => !v)}
          >
            <i className={`bi ${open ? 'bi-chevron-up' : 'bi-chevron-down'} me-1`} aria-hidden="true" />
            {open ? 'Sembunyikan' : 'Tampilkan ringkasan'}
          </button>
        </div>
      </div>

      <div id="po-summary-body" className={open ? 'po-summary-body' : 'po-summary-body is-collapsed'}>
        <div className="card-body">
          {rows.length === 0 ? (
            <EmptyState
              icon="bi-inbox"
              title="Belum ada transaksi"
              message="Ringkasan muncul setelah sheet 'PO 2026' berisi data."
            />
          ) : (
            <>
              {/* KPI */}
              <div className="row g-3">
                <div className="col-sm-6 col-xl-3">
                  <StatCard
                    label="Total Nilai Aktif"
                    value={formatRupiahShort(summary.totalNilai)}
                    note={`${formatNumber(summary.totalItems)} baris item`}
                    icon={<i className="bi bi-cash-stack" aria-hidden="true" />}
                    tone="primary"
                  />
                </div>
                <div className="col-sm-6 col-xl-3">
                  <StatCard
                    label="Jumlah PO"
                    value={formatNumber(summary.totalPO)}
                    note={`${statusCount.Open} open · ${statusCount.Close} close`}
                    icon={<i className="bi bi-file-earmark-text" aria-hidden="true" />}
                    tone="info"
                  />
                </div>
                <div className="col-sm-6 col-xl-3">
                  <StatCard
                    label="Menunggu GRPO"
                    value={formatNumber(summary.totalPO - statusCount.Close - statusCount.Cancelled)}
                    note={`${statusCount.Pending} berstatus pending`}
                    icon={<i className="bi bi-truck" aria-hidden="true" />}
                    tone="warning"
                  />
                </div>
                <div className="col-sm-6 col-xl-3">
                  <StatCard
                    label="PO Dibatalkan"
                    value={formatNumber(statusCount.Cancelled)}
                    note={formatRupiahShort(summary.totalCancelled)}
                    icon={<i className="bi bi-x-octagon" aria-hidden="true" />}
                    tone="danger"
                  />
                </div>
              </div>

              {/* Distribusi status + progres penyelesaian */}
              <div className="row g-3 mt-0">
                <div className="col-lg-7">
                  <Card title="Status PO" subtitle="Jumlah PO, bukan jumlah baris item">
                    <div className="po-seg mb-3" role="group" aria-label="Distribusi status PO">
                      {[
                        { key: 'Open', label: 'Open' },
                        { key: 'Close', label: 'Close' },
                        { key: 'Pending', label: 'Pending' },
                        { key: 'Cancelled', label: 'Cancelled' },
                      ].map((s) => (
                        <span key={s.key} className="po-seg-static">
                          {s.label}
                          <span className="po-seg-count">{formatNumber(statusCount[s.key])}</span>
                        </span>
                      ))}
                    </div>

                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="po-card-sub mb-0">Tingkat penyelesaian PO</span>
                      <span className="mono po-metric-inline">
                        {completionRate.toFixed(1).replace('.', ',')}%
                      </span>
                    </div>
                    <div className="po-progress mb-0">
                      <span style={{ width: `${completionRate}%` }} />
                    </div>
                    <p className="po-stat-note mt-2 mb-0">
                      {completions} dari {summary.totalPO} PO sudah close atau dibatalkan. Sisa{' '}
                      {summary.totalPO - completions} PO masih berjalan.
                    </p>
                  </Card>
                </div>

                <div className="col-lg-5">
                  <DataSourceCard
                    stats={stats}
                    lastLoadedAt={lastLoadedAt}
                    totalRows={rows.length}
                    onReload={reload}
                    loading={loading}
                  />
                </div>
              </div>

              {/* Grafik */}
              <div className="row g-3 mt-0">
                <div className="col-12">
                  <Card
                    title="Nilai PO per Bulan"
                    subtitle={`Tahun ${activeYear}`}
                    action={
                      years.length > 1 ? (
                        <Segmented
                          ariaLabel="Pilih tahun"
                          value={activeYear}
                          onChange={(v) => setYear(Number(v))}
                          options={years.map((y) => ({ value: y, label: String(y) }))}
                        />
                      ) : (
                        <span className="mono po-text-muted" style={{ fontSize: '0.75rem' }}>
                          {activeYear}
                        </span>
                      )
                    }
                  >
                    <MonthlyChart data={monthly} />
                  </Card>
                </div>
              </div>

              {/* Peringkat */}
              <div className="row g-3 mt-0">
                <div className="col-lg-6">
                  <Card title="Supplier Teratas" subtitle={`Berdasarkan nilai PO tahun ${activeYear} ke atas`}>
                    {suppliers.length === 0 ? (
                      <EmptyState
                        title="Belum ada supplier"
                        message="Data supplier muncul setelah ada transaksi."
                      />
                    ) : (
                      <ul className="po-rank">
                        {suppliers.map((s, i) => (
                          <li key={s.supplier}>
                            <span className="po-rank-no">{i + 1}</span>
                            <span className="po-rank-body">
                              <span className="po-rank-name" title={s.supplier}>
                                {s.supplier}
                              </span>
                              <span className="po-rank-sub">{s.jumlahPo} PO</span>
                              <span className="po-rank-bar">
                                <span style={{ width: `${Math.max(4, (s.nilai / maxSupplier) * 100)}%` }} />
                              </span>
                            </span>
                            <span className="po-rank-value">{formatRupiahShort(s.nilai)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                </div>

                <div className="col-lg-6">
                  <Card title="Material Terbanyak" subtitle="Berdasarkan total quantity dipesan">
                    {materials.length === 0 ? (
                      <EmptyState
                        title="Belum ada material"
                        message="Data material muncul setelah ada transaksi."
                      />
                    ) : (
                      <ul className="po-rank">
                        {materials.map((m, i) => (
                          <li key={m.kode}>
                            <span className="po-rank-no">{i + 1}</span>
                            <span className="po-rank-body">
                              <span className="po-rank-name" title={m.nama}>
                                <span className="mono">{m.kode}</span> · {m.nama}
                              </span>
                              <span className="po-rank-sub">
                                {formatNumber(m.qty)} unit · {formatRupiah(m.nilai)}
                              </span>
                              <span className="po-rank-bar">
                                <span style={{ width: `${Math.max(4, (m.qty / maxMaterial) * 100)}%` }} />
                              </span>
                            </span>
                            <span className="po-rank-value">{formatNumber(m.qty)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                </div>
              </div>

              <div className="d-none" aria-hidden="true" data-theme={isDark ? 'dark' : 'light'} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
