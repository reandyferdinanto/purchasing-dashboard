import { useEffect, useState } from 'react';
import { formatRupiah, formatDate } from '../../lib/format.js';
import Badge from '../ui/Badge.jsx';
import { getPoDocuments, errorText } from '../../services/api.js';

const STAGES = [
  { key: 'po', label: 'PO', sub: 'Dokumen & Barang' },
  { key: 'grpo', label: 'GRPO', sub: 'Penerimaan Gudang' },
  { key: 'invoice', label: 'INV', sub: 'Invoice & Bayar' },
];

function isFilled(v) {
  return v !== null && v !== undefined && String(v).trim() !== '' && String(v).trim() !== '-';
}

/** Hitung 3 tahap kelengkapan sebuah baris PO. */
export function computeCompletion(row) {
  if (!row) return { percent: 0, stages: STAGES.map((s) => ({ ...s, done: false })) };

  const poDone = [row.noPo, row.supplier, row.date, row.kode, row.nama].every(isFilled);
  const grpoDone = isFilled(row.grpo);
  const invoiceDone = isFilled(row.noInvoice) || isFilled(row.tglInvoice);
  const paidDone = isFilled(row.tglBayar);

  const stages = [
    { ...STAGES[0], done: poDone },
    { ...STAGES[1], done: grpoDone },
    { ...STAGES[2], done: invoiceDone && paidDone },
  ];

  return { percent: Math.round((stages.filter((s) => s.done).length / stages.length) * 100), stages };
}

function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className="btn btn-link btn-sm p-0 ms-1"
      onClick={copy}
      aria-label={`Salin ${label}`}
      title={copied ? 'Tersalin' : `Salin ${label}`}
    >
      <i className={`bi ${copied ? 'bi-check2' : 'bi-clipboard'}`} aria-hidden="true" />
    </button>
  );
}

/**
 * Inspector baris PO: audit 3 tahap + daftar item + dokumen Drive.
 * Desktop: kartu kolom kanan. Tablet/mobile: panel di bawah tabel.
 *
 * `allRows` dipakai untuk mengumpulkan seluruh item milik PO yang sama —
 * satu baris tabel = satu item material, sedangkan user berpikir per PO.
 */
export default function RowInspector({ row, allRows = [], onClose, onEdit, onCancel }) {
  const [docs, setDocs] = useState(null);
  const [docError, setDocError] = useState(null);
  const [tab, setTab] = useState('ringkasan');

  const noPo = row?.noPo;

  useEffect(() => {
    setDocs(null);
    setDocError(null);
    setTab('ringkasan');
  }, [noPo]);

  useEffect(() => {
    if (!noPo || tab !== 'dokumen') return undefined;
    let cancelled = false;

    (async () => {
      try {
        const res = await getPoDocuments(noPo);
        if (!cancelled) setDocs(res?.documents || res?.data || []);
      } catch (err) {
        if (!cancelled) setDocError(errorText(err, 'Gagal memuat dokumen'));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [noPo, tab]);

  if (!row) return null;

  const { percent, stages } = computeCompletion(row);

  // Kumpulkan semua item milik PO yang sama (bukan hanya baris terpilih)
  const samePo = allRows.filter((r) => (r.noPo || '') === (row.noPo || ''));
  const items = samePo.length > 0 ? samePo : [row];

  const poTotal = items.reduce((acc, it) => acc + Number(it.total || 0), 0);
  const poQty = items.reduce((acc, it) => acc + Number(it.qty || 0), 0);

  return (
    <div className="card po-inspector-card">
      <div className="card-header d-flex align-items-start justify-content-between">
        <div>
          <h4 className="card-title mb-1">Inspeksi Baris</h4>
          <span className="po-text-muted" style={{ fontSize: '0.72rem' }}>
            {isFilled(row.rowIndex) ? `Baris sheet #${row.rowIndex}` : 'Ringkasan PO'}
          </span>
        </div>
        {onClose && (
          <button type="button" className="btn btn-link p-0" onClick={onClose} aria-label="Tutup inspeksi">
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="card-body">
        <div className="d-flex gap-2 mb-3">
          {onEdit && (
            <button type="button" className="btn btn-primary btn-sm flex-fill" onClick={() => onEdit(row)}>
              <i className="bi bi-pencil-square me-1" aria-hidden="true" />
              Edit PO
            </button>
          )}
          {onCancel && row.status?.toLowerCase() !== 'cancelled' && (
            <button type="button" className="btn btn-outline-danger btn-sm flex-fill" onClick={() => onCancel(row)}>
              Batalkan
            </button>
          )}
        </div>

        <div className="po-progress">
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="po-text-muted mb-2" style={{ fontSize: '0.72rem' }}>
          Kelengkapan 3 tahap · {percent}%
        </p>

        <div className="po-steps">
          {stages.map((s) => (
            <div key={s.key} className={`po-step ${s.done ? 'is-done' : ''}`.trim()}>
              <strong>{s.label}</strong>
              {s.done ? 'selesai' : 'belum'}
            </div>
          ))}
        </div>

        {/* Tab */}
        <div className="po-seg mb-3" role="group" aria-label="Bagian inspeksi">
          {[
            { v: 'ringkasan', l: 'Ringkasan' },
            { v: 'material', l: `Material (${items.length})` },
            { v: 'dokumen', l: 'Dokumen' },
          ].map((t) => (
            <button
              key={t.v}
              type="button"
              className={tab === t.v ? 'is-active' : ''}
              aria-pressed={tab === t.v}
              onClick={() => setTab(t.v)}
            >
              {t.l}
            </button>
          ))}
        </div>

        {tab === 'ringkasan' && (
          <>
            <h6 className="fw-bold" style={{ fontSize: '0.75rem' }}>
              IDENTITAS DOKUMEN
            </h6>
            <dl className="po-kv">
              <dt>No. PO</dt>
              <dd>
                <span className="mono">{row.noPo || '—'}</span>
                <CopyButton value={row.noPo} label="nomor PO" />
              </dd>
              <dt>Status</dt>
              <dd>
                <Badge tone={row.status?.toLowerCase().startsWith('clos') ? 'success' : 'info'}>
                  {row.status || '—'}
                </Badge>
              </dd>
              <dt>Tanggal PO</dt>
              <dd>{formatDate(row.date)}</dd>
              <dt>Supplier</dt>
              <dd>{row.supplier || '—'}</dd>
              <dt>Ref. Quotation</dt>
              <dd>{row.quotation || '—'}</dd>
            </dl>

            <h6 className="fw-bold" style={{ fontSize: '0.75rem' }}>
              GUDANG &amp; PENERIMAAN
            </h6>
            <dl className="po-kv">
              <dt>No. GRPO</dt>
              <dd>
                <span className="mono">{row.grpo || '—'}</span>
                <CopyButton value={row.grpo} label="nomor GRPO" />
              </dd>
              <dt>Selesai GRPO</dt>
              <dd>{formatDate(row.lastGrpoDate)}</dd>
              <dt>Surat Jalan</dt>
              <dd>{row.doNum || '—'}</dd>
            </dl>

            <h6 className="fw-bold" style={{ fontSize: '0.75rem' }}>
              KEUANGAN &amp; FAKTUR
            </h6>
            <dl className="po-kv">
              <dt>Tanggal Bayar</dt>
              <dd>{isFilled(row.tglBayar) ? formatDate(row.tglBayar) : 'Belum lunas'}</dd>
              <dt>No. Invoice</dt>
              <dd>
                <span className="mono">{row.noInvoice || '—'}</span>
                <CopyButton value={row.noInvoice} label="nomor invoice" />
              </dd>
              <dt>Tgl Invoice</dt>
              <dd>{formatDate(row.tglInvoice)}</dd>
              <dt>Faktur Pajak</dt>
              <dd>{row.fktInv || '—'}</dd>
            </dl>

            {isFilled(row.ket) && (
              <>
                <h6 className="fw-bold" style={{ fontSize: '0.75rem' }}>
                  CATATAN OPERASIONAL
                </h6>
                <p className="mb-0" style={{ fontSize: '0.78rem' }}>
                  {row.ket}
                </p>
              </>
            )}
          </>
        )}

        {tab === 'material' && (
          <>
            <ul className="po-item-list">
              {items.map((it, i) => {
                const qty = Number(it.qty || 0);
                const price = Number(it.priceUnit ?? it.harga ?? 0);
                const disc = Number(it.discount ?? it.diskon ?? 0);
                const ppn = Number(it.ppn || 0);
                const sub = qty * price * (1 - disc);
                return (
                  <li key={`${it.kode || 'item'}-${i}`}>
                    <span className="text-truncate">
                      <span className="mono fw-bold">{it.kode || '—'}</span>
                      <br />
                      {it.nama || '—'}
                    </span>
                    <span className="text-end mono">
                      {qty} × {formatRupiah(price)}
                      {disc > 0 && <><br />-{(disc * 100).toFixed(0)}%</>}
                      <br />
                      <strong>{formatRupiah(sub + ppn)}</strong>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 mb-0 text-end fw-bold">
              Total: <span className="mono">{formatRupiah(items.reduce((a, it) => a + Number(it.total || 0), 0))}</span>
            </p>
          </>
        )}

        {tab === 'dokumen' && (
          <>
            {docError && <div className="alert alert-danger py-2 mb-2">{docError}</div>}
            {docs === null && !docError && <p className="po-text-muted mb-0">Memuat dokumen…</p>}
            {docs && docs.length === 0 && (
              <p className="po-text-muted mb-0">Belum ada dokumen terunggah untuk PO ini.</p>
            )}
            {docs && docs.length > 0 && (
              <ul className="po-item-list">
                {docs.map((doc) => (
                  <li key={doc.id}>
                    <a href={doc.drive_url || `#`} target="_blank" rel="noreferrer" className="text-truncate">
                      <i className={`bi ${doc.mime_type?.includes('pdf') ? 'bi-file-earmark-pdf' : 'bi-file-earmark-image'} me-1`} aria-hidden="true" />
                      {doc.file_name}
                    </a>
                    <a href={`/api/documents/download/${doc.id}`} className="btn btn-link btn-sm p-0" aria-label={`Unduh ${doc.file_name}`}>
                      <i className="bi bi-download" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
