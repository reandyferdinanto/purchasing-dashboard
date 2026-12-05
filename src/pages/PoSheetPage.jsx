import { useMemo, useState } from 'react';
import { useData } from '../contexts/DataContext.jsx';
import { toast } from '../components/ui/Confirm.js';
import { createPO, errorText } from '../services/api.js';
import SheetTable from '../components/po/SheetTable.jsx';
import RowInspector from '../components/po/RowInspector.jsx';
import PoSummary from '../components/po/PoSummary.jsx';
import CreatePoModal from '../components/po/CreatePoModal.jsx';
import PoScanModal from '../components/po/PoScanModal.jsx';
import PoEntryChooser from '../components/po/PoEntryChooser.jsx';
import EditPoModal from '../components/po/EditPoModal.jsx';
import CancelPoModal from '../components/po/CancelPoModal.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { formatNumber, formatRupiahShort, normalizeStatus } from '../lib/format.js';

const PAGE_SIZES = [25, 50, 100, 200];

/**
 * Sheet PO 2026 — replika tabel 23 kolom (A–W) dengan inspector.
 *
 * Data dari `/api/pos` bisa ribuan baris; tabel dirender per halaman agar
 * tetap responsif. Filter status & pencarian dilakukan di sisi klien supaya
 * perpindahan filter terasa instan (data sudah ada di memori).
 */
export default function PoSheetPage() {
  const { rows, loading, syncing, error, reload } = useData();

  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [selectedKey, setSelectedKey] = useState(null);

  const [chooserOpen, setChooserOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [cancelRow, setCancelRow] = useState(null);

  // Hitung jumlah PO per status untuk label filter
  const statusCounts = useMemo(() => {
    const map = new Map();
    for (const row of rows) {
      const key = row.noPo || '';
      if (!map.has(key)) map.set(key, normalizeStatus(row.status));
    }
    const out = { ALL: map.size, Open: 0, Close: 0, Pending: 0, Cancelled: 0 };
    for (const s of map.values()) out[s] = (out[s] || 0) + 1;
    return out;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rows.filter((row) => {
      if (status !== 'ALL' && normalizeStatus(row.status) !== status) return false;
      if (!q) return true;

      return (
        (row.noPo || '').toLowerCase().includes(q) ||
        (row.supplier || '').toLowerCase().includes(q) ||
        (row.kode || '').toLowerCase().includes(q) ||
        (row.nama || '').toLowerCase().includes(q) ||
        (row.grpo || '').toLowerCase().includes(q) ||
        (row.noInvoice || '').toLowerCase().includes(q)
      );
    });
  }, [rows, status, search]);

  // Reset halaman ketika filter berubah
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pageRows = filtered.slice(start, start + pageSize);

  const selectedRow = useMemo(
    () => pageRows.find((r, i) => `${r.noPo}-${r.rowIndex ?? i}` === selectedKey) || null,
    [pageRows, selectedKey]
  );

  const filterValue = useMemo(() => filtered.reduce((acc, r) => acc + Number(r.total || 0), 0), [filtered]);

  const handleFilterChange = (next) => {
    setStatus(next);
    setPage(1);
  };

  const handleSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleCreate = async (payload) => {
    try {
      await createPO(payload);
      toast(`PO ${payload.noPo} berhasil disimpan ke sheet 'PO 2026'`);
      await reload({ silent: true });
    } catch (err) {
      toast(errorText(err, 'Gagal menyimpan PO'), 'error');
      throw err;
    }
  };

  const handleSaved = async (message) => {
    toast(message || 'Perubahan tersimpan');
    await reload({ silent: true });
  };

  /**
   * Tombol "Tambah PO Baru" membuka pemilih lebih dulu, bukan langsung
   * formulir: input manual dan scan dokumen sama-sama sering dipakai.
   * Modal pemilih ditutup sebelum modal tujuan dibuka agar dua lapisan
   * backdrop tidak bertumpuk.
   */
  const handlePickEntry = (mode) => {
    setChooserOpen(false);
    if (mode === 'scan') setScanOpen(true);
    else setCreateOpen(true);
  };

  const loadingOverlay = <LoadingState message="Memuat transaksi dari Google Sheets…" />;
  const emptyOverlay = (
    <EmptyState
      icon="bi-search"
      title="Tidak ada baris yang cocok"
      message={
        search
          ? `Tidak ditemukan data untuk "${search}" pada status ${status}.`
          : `Belum ada transaksi berstatus ${status}.`
      }
      action={
        (search || status !== 'ALL') && (
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => {
              setSearch('');
              setStatus('ALL');
              setPage(1);
            }}
          >
            Reset filter
          </button>
        )
      }
    />
  );

  return (
    <>
      <PoSummary />

      <div className="row g-3">
        <div className={selectedRow ? 'col-xl-8' : 'col-12'}>
          <div className="card po-sheet-card mb-0">
            {/* Toolbar */}
            <div className="po-toolbar">
              <div className="po-search">
                <label className="visually-hidden" htmlFor="po-search-input">
                  Cari transaksi PO
                </label>
                <div className="input-group input-group-sm">
                  <span className="input-group-text bg-transparent">
                    <i className="bi bi-search" aria-hidden="true" />
                  </span>
                  <input
                    id="po-search-input"
                    type="search"
                    className="form-control"
                    placeholder="Cari No. PO, supplier, kode material, GRPO, invoice…"
                    value={search}
                    onChange={(e) => handleSearch(e.target.value)}
                  />
                </div>
              </div>

              <Segmented
                ariaLabel="Filter status PO"
                value={status}
                onChange={handleFilterChange}
                options={[
                  { value: 'ALL', label: 'Semua', count: statusCounts.ALL },
                  { value: 'Open', label: 'Open', count: statusCounts.Open },
                  { value: 'Close', label: 'Close', count: statusCounts.Close },
                  { value: 'Pending', label: 'Pending', count: statusCounts.Pending },
                  { value: 'Cancelled', label: 'Batal', count: statusCounts.Cancelled },
                ]}
              />

              <div className="po-toolbar-actions ms-auto d-flex align-items-center gap-2">
                <select
                  className="form-select form-select-sm po-page-size"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Jumlah baris per halaman"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size} / hal
                    </option>
                  ))}
                </select>

                <button type="button" className="btn btn-primary btn-sm" onClick={() => setChooserOpen(true)}>
                  <i className="bi bi-plus-lg me-1" aria-hidden="true" />
                  PO Baru
                </button>
              </div>
            </div>

            {error && rows.length === 0 ? (
              <ErrorState message={error} onRetry={reload} />
            ) : (
              <SheetTable
                rows={pageRows}
                selectedKey={selectedKey}
                onSelectRow={(row, key) => setSelectedKey(key === selectedKey ? null : key)}
                loading={loading || syncing}
                loadingComponent={loadingOverlay}
                emptyState={filtered.length === 0 ? emptyOverlay : null}
              />
            )}

            {/* Status bar + paginasi */}
            <div className="po-sheet-status">
              <span>
                {formatNumber(filtered.length)} baris ·{' '}
                <span className="mono">{formatRupiahShort(filterValue)}</span>
                {filtered.length !== rows.length && ` (dari ${formatNumber(rows.length)})`}
              </span>

              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="Halaman sebelumnya"
                >
                  <i className="bi bi-chevron-left" aria-hidden="true" />
                </button>
                <span className="mono" style={{ fontSize: '0.72rem' }}>
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Halaman berikutnya"
                >
                  <i className="bi bi-chevron-right" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {selectedRow && (
          <div className="col-xl-4">
            <RowInspector
              row={selectedRow}
              allRows={rows}
              onClose={() => setSelectedKey(null)}
              onEdit={(row) => setEditRow(row)}
              onCancel={(row) => setCancelRow(row)}
            />
          </div>
        )}
      </div>

      <PoEntryChooser
        open={chooserOpen}
        onClose={() => setChooserOpen(false)}
        onPick={handlePickEntry}
      />

      <CreatePoModal open={createOpen} onClose={() => setCreateOpen(false)} onSubmit={handleCreate} />

      <PoScanModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onSaved={() => reload({ silent: true })}
      />

      <EditPoModal
        open={Boolean(editRow)}
        row={editRow}
        onClose={() => setEditRow(null)}
        onSaved={() => handleSaved('Perubahan PO tersimpan')}
      />

      <CancelPoModal
        open={Boolean(cancelRow)}
        row={cancelRow}
        onClose={() => setCancelRow(null)}
        onCancelled={() => handleSaved('PO berhasil dibatalkan')}
      />
    </>
  );
}
