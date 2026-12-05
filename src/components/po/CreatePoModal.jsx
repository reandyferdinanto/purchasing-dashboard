import { useEffect, useState } from 'react';
import Modal from '../ui/Modal.jsx';
import { formatRupiah, todayStr } from '../../lib/format.js';
import { getMaterials, errorText } from '../../services/api.js';

/**
 * Input PO manual (multi-item).
 *
 * Validasi ditulis tangan (bukan Formik) karena formulirnya kecil dan
 * dinamis: hanya butuh cek wajib-isi + angka, tidak perlu skema bersarang.
 * Payload akhir mengikuti kontrak `POST /api/pos`:
 *   { noPo, supplier, date, quotation, items: [{ kode, nama, qty, harga, diskon, ppn, total }] }
 * Backend menghitung ulang TOTAL dengan rumus sheet, jadi `total` hanya
 * dipakai sebagai tampilan.
 */

function emptyItem() {
  return { kode: '', nama: '', qty: 1, harga: 0, diskon: 0, usePpn: false, ppn: 0, ket: '' };
}

function itemSubtotal(it) {
  return Number(it.qty || 0) * Number(it.harga || 0) * (1 - Number(it.diskon || 0));
}

function itemPpn(it) {
  const manual = Number(it.ppn || 0);
  if (it.usePpn) return Math.round(itemSubtotal(it) * 0.11);
  return manual;
}

export default function CreatePoModal({ open, onClose, onSubmit }) {
  const [values, setValues] = useState({
    noPo: '',
    supplier: '',
    date: todayStr(),
    quotation: '',
    items: [emptyItem()],
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [materialOptions, setMaterialOptions] = useState([]);

  // Reset saat modal ditutup agar draf lama tidak terbawa
  useEffect(() => {
    if (!open) {
      setValues({ noPo: '', supplier: '', date: todayStr(), quotation: '', items: [emptyItem()] });
      setErrors({});
      setServerError(null);
      setMaterialOptions([]);
    }
  }, [open]);

  const setField = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));

  const setItem = (index, key, value) =>
    setValues((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === index ? { ...it, [key]: value } : it)),
    }));

  const searchMaterials = async (query) => {
    if (!query || query.length < 2) return;
    try {
      const res = await getMaterials({ q: query, limit: 10 });
      setMaterialOptions(res?.items || []);
    } catch {
      /* pencarian master opsional — user tetap bisa mengetik manual */
    }
  };

  const pickMaterial = (index, kode) => {
    const found = materialOptions.find((m) => m.kode === kode);
    if (!found) return;
    setValues((prev) => ({
      ...prev,
      items: prev.items.map((it, i) =>
        i === index
          ? {
              ...it,
              kode,
              nama: found.nama || it.nama,
              harga: Number(found.hargaTerakhir ?? found.hargaTerbaru ?? it.harga) || it.harga,
            }
          : it
      ),
    }));
  };

  const validate = () => {
    const next = {};
    if (!values.noPo.trim()) next.noPo = 'Nomor PO wajib diisi';
    if (!values.supplier.trim()) next.supplier = 'Supplier wajib diisi';
    if (!values.date.trim()) next.date = 'Tanggal wajib diisi';

    const itemErrors = values.items.map((it) => {
      const e = {};
      if (!it.kode.trim() && !it.nama.trim()) e.kode = 'Kode atau nama material wajib diisi';
      if (Number(it.qty) <= 0) e.qty = 'Qty harus lebih dari 0';
      if (Number(it.harga) < 0) e.harga = 'Harga tidak boleh negatif';
      return e;
    });

    if (itemErrors.some((e) => Object.keys(e).length > 0)) next.items = itemErrors;

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    setServerError(null);
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        noPo: values.noPo.trim(),
        supplier: values.supplier.trim(),
        date: values.date.trim(),
        quotation: values.quotation.trim(),
        items: values.items.map((it) => {
          const sub = itemSubtotal(it);
          const ppn = itemPpn(it);
          return {
            kode: it.kode.trim().toUpperCase(),
            nama: it.nama.trim(),
            qty: Number(it.qty),
            harga: Number(it.harga),
            diskon: Number(it.diskon || 0),
            ppn,
            ket: it.ket || '',
            total: Math.round(sub + ppn),
          };
        }),
      };
      await onSubmit(payload);
      onClose?.();
    } catch (err) {
      setServerError(errorText(err, 'Gagal menyimpan PO'));
    } finally {
      setSaving(false);
    }
  };

  let subTotal = 0;
  let totalPpn = 0;
  for (const it of values.items) {
    subTotal += itemSubtotal(it);
    totalPpn += itemPpn(it);
  }

  const itemErrors = errors.items || [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      scrollable
      title="Tambah PO Manual"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={saving}>
            Batal
          </button>
          <button type="submit" form="po-create-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'Menyimpan…' : 'Simpan PO'}
          </button>
        </>
      }
    >
      {serverError && <div className="alert alert-danger py-2">{serverError}</div>}

      <form id="po-create-form" onSubmit={submit} noValidate>
        <datalist id="create-material-options">
          {materialOptions.map((m) => (
            <option key={m.kode} value={m.kode}>
              {m.nama}
            </option>
          ))}
        </datalist>

        <div className="row g-3 mb-3">
          <div className="col-md-3">
            <label className="po-form-label" htmlFor="new-noPo">
              Nomor PO <span className="po-req">*</span>
            </label>
            <input
              id="new-noPo"
              className={`form-control mono ${errors.noPo ? 'is-invalid' : ''}`.trim()}
              value={values.noPo}
              onChange={(e) => setField('noPo', e.target.value)}
              placeholder="2600120"
            />
            {errors.noPo && <div className="po-error">{errors.noPo}</div>}
          </div>

          <div className="col-md-4">
            <label className="po-form-label" htmlFor="new-supplier">
              Supplier <span className="po-req">*</span>
            </label>
            <input
              id="new-supplier"
              className={`form-control ${errors.supplier ? 'is-invalid' : ''}`.trim()}
              value={values.supplier}
              onChange={(e) => setField('supplier', e.target.value)}
              placeholder="PT Buana Logam Perkasa"
            />
            {errors.supplier && <div className="po-error">{errors.supplier}</div>}
          </div>

          <div className="col-md-2">
            <label className="po-form-label" htmlFor="new-date">
              Tanggal <span className="po-req">*</span>
            </label>
            <input
              id="new-date"
              className={`form-control ${errors.date ? 'is-invalid' : ''}`.trim()}
              value={values.date}
              onChange={(e) => setField('date', e.target.value)}
              placeholder="DD/MM/YYYY"
            />
            {errors.date && <div className="po-error">{errors.date}</div>}
          </div>

          <div className="col-md-3">
            <label className="po-form-label" htmlFor="new-quotation">
              Quot. / Vendor Reff
            </label>
            <input
              id="new-quotation"
              className="form-control"
              value={values.quotation}
              onChange={(e) => setField('quotation', e.target.value)}
              placeholder="Opsional"
            />
          </div>
        </div>

        <div className="d-flex align-items-center justify-content-between mb-2">
          <h6 className="fw-bold mb-0" style={{ fontSize: '0.85rem' }}>
            Daftar Barang ({values.items.length} item)
          </h6>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => setValues((prev) => ({ ...prev, items: [...prev.items, emptyItem()] }))}
          >
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            Tambah Item
          </button>
        </div>

        {values.items.map((it, i) => (
          <div className="po-item-card" key={`new-item-${i}`}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="fw-bold" style={{ fontSize: '0.78rem' }}>
                Material #{i + 1}
              </span>
              {values.items.length > 1 && (
                <button
                  type="button"
                  className="btn btn-link btn-sm text-danger p-0"
                  onClick={() =>
                    setValues((prev) => ({ ...prev, items: prev.items.filter((_, idx) => idx !== i) }))
                  }
                  aria-label={`Hapus material ${i + 1}`}
                >
                  <i className="bi bi-trash" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="row g-2">
              <div className="col-md-3">
                <label className="po-form-label">Kode Material</label>
                <input
                  className={`form-control mono ${itemErrors[i]?.kode ? 'is-invalid' : ''}`.trim()}
                  list="create-material-options"
                  value={it.kode}
                  onChange={(e) => {
                    setItem(i, 'kode', e.target.value);
                    searchMaterials(e.target.value);
                  }}
                  onBlur={(e) => pickMaterial(i, e.target.value)}
                  placeholder="RM00355"
                />
                {itemErrors[i]?.kode && <div className="po-error">{itemErrors[i].kode}</div>}
              </div>

              <div className="col-md-4">
                <label className="po-form-label">Nama Material</label>
                <input
                  className="form-control"
                  value={it.nama}
                  onChange={(e) => setItem(i, 'nama', e.target.value)}
                  placeholder="Hex Nipples 1/2"
                />
              </div>

              <div className="col-md-1">
                <label className="po-form-label">Qty</label>
                <input
                  className={`form-control ${itemErrors[i]?.qty ? 'is-invalid' : ''}`.trim()}
                  type="number"
                  min="1"
                  value={it.qty}
                  onChange={(e) => setItem(i, 'qty', Number(e.target.value))}
                />
                {itemErrors[i]?.qty && <div className="po-error">{itemErrors[i].qty}</div>}
              </div>

              <div className="col-md-2">
                <label className="po-form-label">Harga</label>
                <input
                  className={`form-control ${itemErrors[i]?.harga ? 'is-invalid' : ''}`.trim()}
                  type="number"
                  min="0"
                  value={it.harga}
                  onChange={(e) => setItem(i, 'harga', Number(e.target.value))}
                />
                {itemErrors[i]?.harga && <div className="po-error">{itemErrors[i].harga}</div>}
              </div>

              <div className="col-md-2">
                <label className="po-form-label">Diskon (%)</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={Math.round(Number(it.diskon || 0) * 100)}
                  onChange={(e) => setItem(i, 'diskon', Number(e.target.value || 0) / 100)}
                />
              </div>
            </div>

            <div className="d-flex align-items-center justify-content-between mt-2 flex-wrap gap-2">
              <div className="d-flex align-items-center gap-3">
                <div className="form-check mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`new-ppn-${i}`}
                    checked={it.usePpn}
                    onChange={(e) => setItem(i, 'usePpn', e.target.checked)}
                  />
                  <label className="form-check-label" htmlFor={`new-ppn-${i}`} style={{ fontSize: '0.75rem' }}>
                    PPN 11%
                  </label>
                </div>

                {!it.usePpn && (
                  <div className="d-flex align-items-center gap-1">
                    <label className="po-form-label mb-0" htmlFor={`new-ppn-nom-${i}`}>
                      PPN nominal
                    </label>
                    <input
                      id={`new-ppn-nom-${i}`}
                      className="form-control form-control-sm"
                      style={{ width: '7rem' }}
                      type="number"
                      min="0"
                      value={it.ppn}
                      onChange={(e) => setItem(i, 'ppn', Number(e.target.value))}
                    />
                  </div>
                )}
              </div>

              <span className="mono fw-bold" style={{ fontSize: '0.8rem' }}>
                Subtotal {formatRupiah(itemSubtotal(it) + itemPpn(it))}
              </span>
            </div>
          </div>
        ))}

        <div className="po-summary mt-3">
          <span>
            Subtotal: <strong>{formatRupiah(subTotal)}</strong>
          </span>
          <span>
            PPN: <strong>{formatRupiah(totalPpn)}</strong>
          </span>
          <span>
            Grand Total: <strong>{formatRupiah(subTotal + totalPpn)}</strong>
          </span>
        </div>
      </form>
    </Modal>
  );
}
