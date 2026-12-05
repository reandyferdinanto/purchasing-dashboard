import { useEffect, useState } from 'react';
import Modal from '../ui/Modal.jsx';
import { formatRupiah } from '../../lib/format.js';
import { getPODetail, getMaterials, updatePO, errorText } from '../../services/api.js';

/**
 * Edit PO — header (kolom B–F, J–W) + daftar item.
 *
 * Backend `PATCH /api/pos/:noPo` memilih jalur `updateCompletePO` ketika
 * payload menyertakan `items`, sehingga satu permintaan cukup untuk
 * memperbarui header sekaligus baris item (termasuk menambah/menghapus).
 * Field yang dikirim memakai nama kolom sheet: priceUnit, discount, ppn, total.
 */

const HEADER_FIELDS = [
  { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Close', 'Pending', 'Cancelled'], col: 'col-md-3' },
  { key: 'date', label: 'Tanggal PO', placeholder: 'DD/MM/YYYY', col: 'col-md-3' },
  { key: 'supplier', label: 'Supplier', col: 'col-md-6' },
  { key: 'quotation', label: 'Quot. / Vendor Reff', col: 'col-md-4' },
  { key: 'ttd', label: 'TTD P Endik / P Adhis', col: 'col-md-4' },
  { key: 'em', label: 'Em (email vendor)', col: 'col-md-4' },
  { key: 'doNum', label: 'DO (surat jalan)', col: 'col-md-4' },
  { key: 'fktInv', label: 'Fkt / Inv', col: 'col-md-4' },
  { key: 'grpo', label: 'No. GRPO', col: 'col-md-4' },
  { key: 'lastGrpoDate', label: 'Tgl selesai GRPO', placeholder: 'DD/MM/YYYY', col: 'col-md-4' },
  { key: 'tglBayar', label: 'Tanggal bayar', placeholder: 'DD/MM/YYYY', col: 'col-md-4' },
  { key: 'tglInvoice', label: 'Tanggal invoice', placeholder: 'DD/MM/YYYY', col: 'col-md-4' },
  { key: 'noInvoice', label: 'No. Invoice', col: 'col-md-6' },
  { key: 'ket', label: 'Keterangan', type: 'textarea', col: 'col-12' },
];

function emptyItem() {
  return { kode: '', nama: '', qty: 1, priceUnit: 0, discount: 0, ppn: 0 };
}

function itemSubtotal(it) {
  const qty = Number(it.qty || 0);
  const price = Number(it.priceUnit || 0);
  const disc = Number(it.discount || 0);
  return qty * price * (1 - disc);
}

function rowToHeader(row) {
  const header = { noPo: row.noPo || '' };
  for (const field of HEADER_FIELDS) {
    header[field.key] = row[field.key] !== undefined && row[field.key] !== null ? String(row[field.key]) : '';
  }
  if (!header.status) header.status = 'Open';
  return header;
}

function rowToItems(row) {
  if (Array.isArray(row.items) && row.items.length > 0) {
    return row.items.map((it) => ({
      kode: it.kode || '',
      nama: it.nama || '',
      qty: Number(it.qty || 0),
      priceUnit: Number(it.priceUnit ?? it.harga ?? 0),
      discount: Number(it.discount ?? it.diskon ?? 0),
      ppn: Number(it.ppn || 0),
    }));
  }
  return [
    {
      kode: row.kode || '',
      nama: row.nama || '',
      qty: Number(row.qty || 0),
      priceUnit: Number(row.priceUnit || 0),
      discount: Number(row.discount || 0),
      ppn: Number(row.ppn || 0),
    },
  ];
}

export default function EditPoModal({ open, row, onClose, onSaved }) {
  const [header, setHeader] = useState({});
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState('dokumen');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [materialOptions, setMaterialOptions] = useState([]);

  // Muat detail terbaru saat modal dibuka
  useEffect(() => {
    if (!open || !row?.noPo) return undefined;
    let cancelled = false;

    setHeader(rowToHeader(row));
    setItems(rowToItems(row));
    setTab('dokumen');
    setError(null);
    setLoading(true);

    (async () => {
      try {
        const res = await getPODetail(row.noPo);
        if (cancelled || !res?.po) return;
        setHeader(rowToHeader(res.po));
        setItems(rowToItems(res.po));
      } catch {
        // Detail gagal diambil: tetap pakai data baris dari tabel
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, row]);

  const searchMaterials = async (query) => {
    if (!query || query.length < 2) return;
    try {
      const res = await getMaterials({ q: query, limit: 10 });
      setMaterialOptions(res?.items || []);
    } catch {
      /* pencarian master bersifat opsional */
    }
  };

  const setField = (key, value) => setHeader((prev) => ({ ...prev, [key]: value }));

  const setItemField = (index, key, value) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, [key]: value } : it)));
  };

  const pickMaterial = (index, kode) => {
    const found = materialOptions.find((m) => m.kode === kode);
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== index) return it;
        return {
          ...it,
          kode,
          nama: found?.nama || it.nama,
        };
      })
    );
  };

  const totalAll = items.reduce((acc, it) => acc + itemSubtotal(it) + Number(it.ppn || 0), 0);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload = {
        ...header,
        isFullUpdate: true,
        items: items.map((it) => {
          const sub = itemSubtotal(it);
          const ppn = Number(it.ppn || 0);
          return { ...it, total: Math.round(sub + ppn) };
        }),
      };
      await updatePO(header.noPo || row.noPo, payload);
      onSaved?.();
      onClose?.();
    } catch (err) {
      setError(errorText(err, 'Gagal menyimpan perubahan'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      scrollable
      title={`Edit PO ${header.noPo || row?.noPo || ''}`}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>
            Batal
          </button>
          <button type="submit" form="po-edit-form" className="btn btn-primary" disabled={saving || loading}>
            {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
          </button>
        </>
      }
    >
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {loading && <div className="alert alert-info py-2">Memuat detail PO terbaru…</div>}

      <form id="po-edit-form" onSubmit={submit} noValidate>
        <div className="po-seg mb-3" role="group" aria-label="Bagian edit">
          <button
            type="button"
            className={tab === 'dokumen' ? 'is-active' : ''}
            aria-pressed={tab === 'dokumen'}
            onClick={() => setTab('dokumen')}
          >
            Dokumen &amp; Status
          </button>
          <button
            type="button"
            className={tab === 'items' ? 'is-active' : ''}
            aria-pressed={tab === 'items'}
            onClick={() => setTab('items')}
          >
            Material ({items.length})
          </button>
        </div>

        {tab === 'dokumen' && (
          <div className="row g-3">
            {HEADER_FIELDS.map((field) => {
              const id = `edit-${field.key}`;
              return (
                <div key={field.key} className={field.col || 'col-md-4'}>
                  <label className="po-form-label" htmlFor={id}>
                    {field.label}
                  </label>

                  {field.type === 'select' ? (
                    <select
                      id={id}
                      className="form-select"
                      value={header[field.key] || ''}
                      onChange={(e) => setField(field.key, e.target.value)}
                    >
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'textarea' ? (
                    <textarea
                      id={id}
                      className="form-control"
                      rows={2}
                      value={header[field.key] || ''}
                      onChange={(e) => setField(field.key, e.target.value)}
                      placeholder="Catatan operasional"
                    />
                  ) : (
                    <input
                      id={id}
                      className="form-control"
                      value={header[field.key] || ''}
                      onChange={(e) => setField(field.key, e.target.value)}
                      placeholder={field.placeholder || ''}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'items' && (
          <>
            <datalist id="edit-material-options">
              {materialOptions.map((m) => (
                <option key={m.kode} value={m.kode}>
                  {m.nama}
                </option>
              ))}
            </datalist>

            {items.map((it, i) => (
              <div className="po-item-card" key={`edit-item-${i}`}>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-bold" style={{ fontSize: '0.78rem' }}>
                    Material #{i + 1}
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-link btn-sm text-danger p-0"
                      onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
                      aria-label={`Hapus material ${i + 1}`}
                    >
                      <i className="bi bi-trash" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="row g-2">
                  <div className="col-md-3">
                    <label className="po-form-label">Kode</label>
                    <input
                      className="form-control mono"
                      list="edit-material-options"
                      value={it.kode}
                      onChange={(e) => {
                        setItemField(i, 'kode', e.target.value);
                        searchMaterials(e.target.value);
                      }}
                      onBlur={(e) => pickMaterial(i, e.target.value)}
                      placeholder="RM00355"
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="po-form-label">Nama Material</label>
                    <input
                      className="form-control"
                      value={it.nama}
                      onChange={(e) => setItemField(i, 'nama', e.target.value)}
                      placeholder="Hex Nipples 1/2"
                    />
                  </div>
                  <div className="col-md-1">
                    <label className="po-form-label">Qty</label>
                    <input
                      className="form-control"
                      type="number"
                      min="0"
                      value={it.qty}
                      onChange={(e) => setItemField(i, 'qty', Number(e.target.value))}
                    />
                  </div>
                  <div className="col-md-2">
                    <label className="po-form-label">Harga</label>
                    <input
                      className="form-control"
                      type="number"
                      min="0"
                      value={it.priceUnit}
                      onChange={(e) => setItemField(i, 'priceUnit', Number(e.target.value))}
                    />
                  </div>
                  <div className="col-md-1">
                    <label className="po-form-label">Disc %</label>
                    <input
                      className="form-control"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={Math.round(Number(it.discount || 0) * 100)}
                      onChange={(e) => setItemField(i, 'discount', Number(e.target.value || 0) / 100)}
                    />
                  </div>
                  <div className="col-md-1">
                    <label className="po-form-label">PPN</label>
                    <input
                      className="form-control"
                      type="number"
                      min="0"
                      value={it.ppn}
                      onChange={(e) => setItemField(i, 'ppn', Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className="text-end mt-2 mono fw-bold" style={{ fontSize: '0.78rem' }}>
                  Subtotal {formatRupiah(itemSubtotal(it) + Number(it.ppn || 0))}
                </div>
              </div>
            ))}

            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => setItems((prev) => [...prev, emptyItem()])}
            >
              <i className="bi bi-plus-lg me-1" aria-hidden="true" />
              Tambah Item
            </button>

            <div className="po-summary mt-3">
              <span>
                Jumlah item: <strong>{items.length}</strong>
              </span>
              <span>
                Grand Total: <strong>{formatRupiah(totalAll)}</strong>
              </span>
            </div>

            <p className="po-stat-note mt-2 mb-0">
              Menghapus item di sini mengosongkan barisnya di sheet, bukan menghapus baris fisik —
              riwayat tetap utuh untuk audit.
            </p>
          </>
        )}
      </form>
    </Modal>
  );
}
