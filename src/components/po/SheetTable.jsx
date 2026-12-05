import { normalizeStatus, statusBadgeClass, formatRupiah, formatDate } from '../../lib/format.js';

/**
 * Mirror spreadsheet `PO 2026` — 23 kolom A–W.
 *
 * Struktur kolom mengikuti header sheet agar user tetap mengenali posisinya:
 *   A–I   identitas + barang
 *   J–M   verifikasi & dokumen
 *   N–Q   harga, diskon, PPN, total
 *   R–W   GRPO, pembayaran, invoice, catatan
 */
export const SHEET_COLUMNS = [
  { key: 'no', letter: 'A', label: 'NO.', width: 56, align: 'center' },
  { key: 'status', letter: 'B', label: 'STATUS', width: 96, align: 'center', zone: 'barang' },
  { key: 'date', letter: 'C', label: 'DATE', width: 100, zone: 'barang' },
  { key: 'noPo', letter: 'D', label: 'NO. PO', width: 132, zone: 'barang' },
  { key: 'supplier', letter: 'E', label: 'SUPPLIER', width: 200, zone: 'barang' },
  { key: 'quotation', letter: 'F', label: 'QUOT. / VENDOR REFF', width: 140, zone: 'barang' },
  { key: 'kode', letter: 'G', label: 'KODE ITEM MATERIAL', width: 124, zone: 'barang', mono: true },
  { key: 'nama', letter: 'H', label: 'NAMA MATERIAL', width: 240, zone: 'barang' },
  { key: 'qty', letter: 'I', label: 'QUANTITY', width: 80, align: 'right', zone: 'barang' },
  { key: 'ttd', letter: 'J', label: 'TTD P ENDIK / P ADHIS', width: 140 },
  { key: 'em', letter: 'K', label: 'EM', width: 68, align: 'center' },
  { key: 'doNum', letter: 'L', label: 'DO', width: 112 },
  { key: 'fktInv', letter: 'M', label: 'FKT/INV', width: 112 },
  { key: 'priceUnit', letter: 'N', label: 'PRICE UNIT', width: 120, align: 'right', zone: 'total', mono: true },
  { key: 'discount', letter: 'O', label: 'DISCOUNT', width: 84, align: 'right', zone: 'total' },
  { key: 'ppn', letter: 'P', label: 'PPN', width: 104, align: 'right', zone: 'total', mono: true },
  { key: 'total', letter: 'Q', label: 'TOTAL', width: 132, align: 'right', zone: 'total', mono: true },
  { key: 'grpo', letter: 'R', label: 'NO. GRPO', width: 120, zone: 'grpo' },
  { key: 'lastGrpoDate', letter: 'S', label: 'LAST DATE OF GRPO JOB DONE', width: 150, zone: 'grpo' },
  { key: 'tglBayar', letter: 'T', label: 'TANGGAL BAYAR', width: 124, zone: 'grpo' },
  { key: 'tglInvoice', letter: 'U', label: 'TANGGAL INVOICE', width: 130, zone: 'grpo' },
  { key: 'noInvoice', letter: 'V', label: 'NO. INVOICE', width: 132, zone: 'grpo' },
  { key: 'ket', letter: 'W', label: 'KET', width: 220, zone: 'grpo' },
];

/** Kolom yang posisinya di-freeze (A–C) — mengikuti kebutuhan navigasi horizontal. */
const STICKY_INDEX = { 0: 'po-row-num', 1: 'po-sticky-1', 2: 'po-sticky-2' };

function displayCell(col, row) {
  const raw = row[col.key];

  if (col.key === 'status') {
    return (
      <span className={`badge badge-sm border-0 light ${statusBadgeClass(raw)}`}>{normalizeStatus(raw)}</span>
    );
  }

  if (col.key === 'discount') {
    const d = Number(raw || 0);
    return d > 0 ? `${(d * 100).toFixed(d * 100 % 1 === 0 ? 0 : 1)}%` : '—';
  }

  if (col.key === 'priceUnit' || col.key === 'ppn' || col.key === 'total') {
    const n = Number(raw || 0);
    return n > 0 ? formatRupiah(n) : '—';
  }

  if (col.key === 'date' || col.key === 'lastGrpoDate' || col.key === 'tglBayar' || col.key === 'tglInvoice') {
    return formatDate(raw);
  }

  if (col.key === 'qty') {
    const n = Number(raw || 0);
    return n ? String(n) : '—';
  }

  const val = raw === 0 || raw === null || raw === undefined || raw === '' ? '—' : raw;
  return val;
}

/**
 * Tabel 23 kolom dengan header huruf (A–W) di atas header judul.
 * Seluruh gaya dari `.po-sheet*` di app.css — tidak ada inline style.
 */
export default function SheetTable({
  rows,
  selectedKey,
  onSelectRow,
  loading = false,
  emptyState = null,
  scrollRef,
  loadingComponent = null,
}) {
  const showOverlay = loading && loadingComponent;

  return (
    <div className="table-responsive">
      <div className="po-sheet-scroll" ref={scrollRef}>
        {showOverlay ? (
          loadingComponent
        ) : emptyState ? (
          emptyState
        ) : (
          <table className="po-sheet">
            <thead>
              <tr>
                {SHEET_COLUMNS.map((col) => (
                  <th
                    key={`letter-${col.letter}`}
                    className="po-col-letter"
                    style={{ width: col.width }}
                    scope="col"
                  >
                    {col.letter}
                  </th>
                ))}
              </tr>
              <tr>
                {SHEET_COLUMNS.map((col) => (
                  <th
                    key={`head-${col.key}`}
                    className={`po-col-head ${col.zone ? `zone-${col.zone}` : ''}`.trim()}
                    style={{ width: col.width }}
                    scope="col"
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const rowKey = `${row.noPo}-${row.rowIndex ?? idx}`;
                const selected = selectedKey === rowKey;
                return (
                  <tr
                    key={rowKey}
                    className={selected ? 'is-selected' : ''}
                    aria-selected={selected}
                    tabIndex={0}
                    onClick={() => onSelectRow?.(row, rowKey)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectRow?.(row, rowKey);
                      }
                    }}
                  >
                    {SHEET_COLUMNS.map((col, i) => {
                      const sticky = STICKY_INDEX[i];
                      const classes = [
                        sticky,
                        i === 2 ? 'po-freeze-edge' : '',
                        col.align === 'right' ? 'is-right' : '',
                        col.align === 'center' ? 'is-center' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');

                      const content = displayCell(col, row);
                      const muted = content === '—' ? 'is-muted' : '';

                      return (
                        <td key={`${rowKey}-${col.key}`} className={`${classes} ${muted}`.trim()} style={{ width: col.width }}>
                          {content}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
