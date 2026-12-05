import { useEffect, useRef, useState } from 'react';
import Modal from '../ui/Modal.jsx';
import { toast } from '../ui/Confirm.js';
import { EmptyState } from '../ui/States.jsx';
import { parseOcrFiles, commitBatchOCR, getPODetail, errorText } from '../../services/api.js';
import { formatFileSize, formatRupiah } from '../../lib/format.js';

/**
 * Scan dokumen PO — jalur kedua dari tombol "PO Baru" di Sheet PO 2026.
 *
 * Isinya dipindahkan dari halaman Smart Multi-OCR lama: unggah foto/PDF,
 * backend menentukan sendiri apakah dokumen itu Purchase Order (tambah baris)
 * atau Delivery Note / GRPO (perbarui kolom R–W pada PO yang sudah ada),
 * lalu pengguna memverifikasi hasilnya sebelum menyimpan.
 *
 * Halaman Smart Multi-OCR sekarang dipakai untuk konverter universal, jadi
 * alur khusus PO ini hidup di dalam modal agar tetap satu klik dari tabel.
 */

const MAX_FILES = 20;
const MAX_SIZE = 25 * 1024 * 1024;

const INITIAL = { documents: [], processing: false, error: null, busyId: null, batchBusy: false };

function sourceLabel(source) {
  if (!source) return 'OCR';
  if (source.startsWith('router9') || source.includes('ai')) {
    return `AI · ${source.split('_').slice(-1)[0]}`;
  }
  if (source.includes('pdf_render')) return 'Tesseract · PDF render';
  if (source.includes('delivery_pair')) return 'Tesseract · 2 halaman';
  return 'Tesseract';
}

/**
 * Cek cepat sebelum unggah: jumlah dan ukuran. Pesan galat spesifik jauh
 * lebih menolong daripada penolakan `multer` di sisi server.
 */
function validateFiles(files) {
  if (files.length > MAX_FILES) {
    return `Maksimal ${MAX_FILES} berkas sekali proses.`;
  }
  const tooBig = files.find((f) => f.size > MAX_SIZE);
  if (tooBig) {
    return `"${tooBig.name}" melebihi 25 MB.`;
  }
  return null;
}

export default function PoScanModal({ open, onClose, onSaved }) {
  const inputRef = useRef(null);
  const cameraRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [state, setState] = useState(INITIAL);
  const [sources, setSources] = useState([]);
  const sourcesRef = useRef([]);

  useEffect(() => {
    sourcesRef.current = sources;
  }, [sources]);

  useEffect(
    () => () => {
      sourcesRef.current.forEach((f) => {
        try {
          URL.revokeObjectURL(f.url);
        } catch {
          /* abaikan */
        }
      });
    },
    []
  );

  const { documents, processing, error, busyId, batchBusy } = state;

  // Draf OCR tidak boleh tertinggal ke sesi berikutnya: hasil untuk PO A
  // sangat berbahaya bila tersimpan tanpa sengaja saat PO B dibuka.
  useEffect(() => {
    if (!open) {
      setState(INITIAL);
      setDragging(false);
      if (inputRef.current) inputRef.current.value = '';
      setSources((prev) => {
        prev.forEach((f) => {
          try {
            URL.revokeObjectURL(f.url);
          } catch {
            /* abaikan */
          }
        });
        return [];
      });
    }
  }, [open]);

  const patchState = (patch) => setState((prev) => ({ ...prev, ...patch }));

  const patchDoc = (id, patch) =>
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((doc) => (doc.id === id ? { ...doc, ...patch } : doc)),
    }));

  const patchItem = (docId, index, patch) =>
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((doc) => {
        if (doc.id !== docId) return doc;
        return {
          ...doc,
          items: (doc.items || []).map((it, i) => (i === index ? { ...it, ...patch } : it)),
        };
      }),
    }));

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const invalid = validateFiles(files);
    if (invalid) {
      toast(invalid, 'warning');
      return;
    }

    const previews = files.map((file, i) => ({
      key: `src-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      isPdf: file.type === 'application/pdf' || /\.pdf$/i.test(file.name || ''),
      url: URL.createObjectURL(file),
    }));
    setSources((prev) => [...prev, ...previews]);

    patchState({ processing: true, error: null });

    try {
      const res = await parseOcrFiles(files);
      if (!res?.success) {
        throw new Error(res?.error || 'Gagal mengekstrak dokumen');
      }

      const incoming = (res.documents || []).map((doc) => ({
        ...doc,
        selected: doc.status !== 'error',
      }));

      setState((prev) => ({
        ...prev,
        processing: false,
        documents: [...prev.documents, ...incoming],
      }));

      toast(
        `${res.totalPOsParsed || incoming.length} dokumen terbaca dari ${res.totalFiles || files.length} berkas`
      );
    } catch (err) {
      patchState({ processing: false, error: errorText(err, 'OCR gagal diproses') });
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  /** Cek ulang referensi PO saat nomor pada surat jalan tidak terbaca jelas. */
  const recheckPo = async (doc) => {
    const noPo = (doc.noPo || '').trim();
    if (!noPo) {
      toast('Isi nomor PO terlebih dahulu', 'warning');
      return;
    }

    try {
      const res = await getPODetail(noPo);
      if (res?.success && res.po) {
        patchDoc(doc.id, {
          poFound: true,
          existingPo: {
            noPo: res.po.noPo,
            supplier: res.po.supplier,
            date: res.po.date,
            status: res.po.status,
            grandTotal: res.po.grandTotal,
          },
          poNotFoundMessage: null,
        });
        toast(`PO ${noPo} ditemukan (status ${res.po.status})`);
      } else {
        throw new Error('tidak ditemukan');
      }
    } catch {
      patchDoc(doc.id, {
        poFound: false,
        poNotFoundMessage: `PO ${noPo} tidak ditemukan di sheet 'PO 2026'.`,
      });
      toast(`PO ${noPo} tidak ditemukan`, 'warning');
    }
  };

  const buildPayload = (doc) => {
    if (doc.tipeDokumen === 'PURCHASE_DELIVERY_NOTE_GRPO') {
      return {
        id: doc.id,
        tipeDokumen: 'PURCHASE_DELIVERY_NOTE_GRPO',
        noPo: doc.noPo || '',
        noGrpo: doc.noGrpo || '',
        lastGrpoDate: doc.lastGrpoDate || '',
        tglBayar: doc.tglBayar || '',
        tglInvoice: doc.tglInvoice || '',
        noInvoice: doc.noInvoice || '',
        ket: doc.ket || '',
        supplier: doc.supplier || '',
        receivedBy: doc.receivedBy || '',
        remarks: doc.remarks || '',
        items: doc.items || [],
        fileRef: doc.fileRef,
        mimeType: doc.mimeType,
      };
    }

    return {
      id: doc.id,
      tipeDokumen: 'PURCHASE_ORDER',
      noPo: doc.noPo || '',
      supplier: doc.supplier || '',
      date: doc.date || '',
      quotation: doc.quotation || '',
      items: (doc.items || []).map((it) => ({
        kode: it.kode || '',
        nama: it.nama || '',
        qty: Number(it.qty || 0),
        uom: it.uom || '',
        harga: Number(it.harga ?? it.priceUnit ?? 0),
        diskon: Number(it.diskon ?? it.discount ?? 0),
        ppn: Number(it.ppn || 0),
      })),
      totals: doc.totals,
      fileRef: doc.fileRef,
      mimeType: doc.mimeType,
    };
  };

  const commitDocs = async (docs) => {
    const res = await commitBatchOCR(docs.map(buildPayload));
    if (!res?.success) throw new Error(res?.error || 'Gagal menyimpan dokumen');

    const failed = (res.results || []).filter((r) => !r.success);
    if (failed.length > 0) throw new Error(failed[0].error || 'Sebagian dokumen gagal disimpan');

    return res;
  };

  const commitOne = async (doc) => {
    if (doc.tipeDokumen === 'PURCHASE_DELIVERY_NOTE_GRPO' && doc.poFound === false) {
      toast('PO referensi belum ditemukan — perbaiki nomor PO dulu', 'warning');
      return;
    }

    patchState({ busyId: doc.id });
    try {
      await commitDocs([doc]);
      setState((prev) => ({
        ...prev,
        busyId: null,
        documents: prev.documents.filter((d) => d.id !== doc.id),
      }));
      toast(
        doc.tipeDokumen === 'PURCHASE_DELIVERY_NOTE_GRPO'
          ? `GRPO ${doc.noGrpo || ''} diterapkan ke PO ${doc.noPo}`
          : `PO ${doc.noPo} tersimpan ke sheet 'PO 2026'`
      );
      onSaved?.();
    } catch (err) {
      patchState({ busyId: null });
      toast(errorText(err, 'Gagal menyimpan dokumen'), 'error');
    }
  };

  const commitSelected = async () => {
    const selected = documents.filter((d) => d.selected && d.status !== 'error');
    if (selected.length === 0) {
      toast('Pilih minimal satu dokumen yang valid', 'warning');
      return;
    }

    const blocked = selected.find(
      (d) => d.tipeDokumen === 'PURCHASE_DELIVERY_NOTE_GRPO' && d.poFound === false
    );
    if (blocked) {
      toast(
        `PO ${blocked.noPo || '(kosong)'} belum ditemukan — hapus centang atau perbaiki nomornya`,
        'warning'
      );
      return;
    }

    patchState({ batchBusy: true });
    try {
      await commitDocs(selected);
      const ids = new Set(selected.map((d) => d.id));
      setState((prev) => ({
        ...prev,
        batchBusy: false,
        documents: prev.documents.filter((d) => !ids.has(d.id)),
      }));
      toast(`${selected.length} dokumen berhasil disimpan`);
      onSaved?.();
    } catch (err) {
      patchState({ batchBusy: false });
      toast(errorText(err, 'Gagal menyimpan batch'), 'error');
    }
  };

  const selectedCount = documents.filter((d) => d.selected && d.status !== 'error').length;
  const allSelected =
    documents.length > 0 && documents.every((d) => d.selected || d.status === 'error');

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      scrollable
      title="Scan Dokumen PO"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            Tutup
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={commitSelected}
            disabled={batchBusy || selectedCount === 0}
          >
            {batchBusy ? 'Menyimpan…' : `Simpan ${selectedCount} dokumen`}
          </button>
        </>
      }
    >
      <input
        ref={inputRef}
        type="file"
        className="visually-hidden"
        multiple
        accept="image/*,application/pdf"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {/* Kamera langsung (mobile): buka kamera belakang, bukan pemilih berkas. */}
      <input
        ref={cameraRef}
        type="file"
        className="visually-hidden"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          const picked = Array.from(e.target.files || []);
          e.target.value = '';
          handleFiles(picked);
        }}
      />

      {processing ? (
        <div className="po-scan">
          <div className="po-scan-line" />
          <i className="bi bi-file-earmark-text" style={{ fontSize: '1.75rem' }} aria-hidden="true" />
          <p className="mb-1 fw-bold mt-2">Membaca dokumen…</p>
          <p className="mb-0 po-text-muted" style={{ fontSize: '0.75rem' }}>
            AI Vision dipakai lebih dulu; bila tidak tersedia otomatis jatuh ke Tesseract.
          </p>
          <div className="po-wave" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      ) : (
        <>
        <button
          type="button"
          className={`po-dropzone po-dropzone-sm ${dragging ? 'is-over' : ''}`.trim()}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <i className="bi bi-cloud-arrow-up" style={{ fontSize: '1.6rem' }} aria-hidden="true" />
          <p className="mb-1 fw-bold mt-2">Tarik foto PO atau surat jalan ke sini</p>
          <p className="mb-0 po-text-muted" style={{ fontSize: '0.75rem' }}>
            JPG, PNG, WEBP, atau PDF · maksimal {MAX_FILES} berkas · 25 MB per berkas
          </p>
        </button>
        <button
          type="button"
          className="btn btn-primary w-100 mt-2 d-inline-flex d-md-none"
          onClick={() => cameraRef.current?.click()}
        >
          <i className="bi bi-camera me-1" aria-hidden="true" />
          Ambil Foto dengan Kamera
        </button>
        </>
      )}

      {sources.length > 0 && (
        <div className="po-src-block">
          <p className="po-src-label mb-0">Berkas dipilih</p>
          <div className="po-src-strip">
            {sources.map((f) => (
              <div className="po-src-item" key={f.key}>
                <a
                  className="po-src-link"
                  href={f.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Buka pratinjau ${f.name}`}
                  title={f.name}
                >
                  {f.isPdf ? (
                    <span className="po-src-thumb is-pdf">
                      <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
                    </span>
                  ) : (
                    <img className="po-src-thumb" src={f.url} alt="" />
                  )}
                  <span className="po-src-name">{f.name}</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-2 mt-3 mb-0" role="alert">
          {error}
        </div>
      )}

      <div className="po-scan-note">
        <i className="bi bi-shield-check" aria-hidden="true" />
        <span>
          PO yang belum terdaftar tidak bisa di-GRPO. Input PO-nya dulu, lalu unggah surat jalannya.
        </span>
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 mb-2">
        <div>
          <h6 className="fw-bold mb-0" style={{ fontSize: '0.85rem' }}>
            Hasil Ekstraksi
          </h6>
          <span className="po-text-muted" style={{ fontSize: '0.72rem' }}>
            {documents.length === 0
              ? 'Belum ada dokumen diproses'
              : `${documents.length} dokumen · ${selectedCount} dipilih`}
          </span>
        </div>

        {documents.length > 0 && (
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                documents: prev.documents.map((d) => ({
                  ...d,
                  selected: d.status === 'error' ? false : !allSelected,
                })),
              }))
            }
          >
            {allSelected ? 'Batal pilih semua' : 'Pilih semua'}
          </button>
        )}
      </div>

      {documents.length === 0 ? (
        <EmptyState
          icon="bi-file-earmark-arrow-up"
          title="Belum ada dokumen"
          message="Unggah foto PO atau surat jalan untuk mulai ekstraksi otomatis."
        />
      ) : (
        <div className="d-flex flex-column gap-3">
          {documents.map((doc, idx) => (
            <ScanCard
              key={doc.id || idx}
              doc={doc}
              busy={busyId === doc.id}
              onToggle={() => patchDoc(doc.id, { selected: !doc.selected })}
              onRemove={() =>
                setState((prev) => ({
                  ...prev,
                  documents: prev.documents.filter((d) => d.id !== doc.id),
                }))
              }
              onPatch={(patch) => patchDoc(doc.id, patch)}
              onPatchItem={(i, patch) => patchItem(doc.id, i, patch)}
              onRecheck={() => recheckPo(doc)}
              onCommit={() => commitOne(doc)}
            />
          ))}
        </div>
      )}
    </Modal>
  );
}

/** Satu kartu hasil ekstraksi di dalam modal. */
function ScanCard({ doc, busy, onToggle, onRemove, onPatch, onPatchItem, onRecheck, onCommit }) {
  const isGrpo = doc.tipeDokumen === 'PURCHASE_DELIVERY_NOTE_GRPO';
  const isError = doc.status === 'error';
  const isAi =
    String(doc.source || '').startsWith('router9') || String(doc.source || '').includes('ai_');

  const classes = ['po-ocr-card'];
  if (isGrpo) classes.push('is-grpo');
  if (isError) classes.push('is-error');
  if (doc.selected && !isError) classes.push('is-selected');

  const items = doc.items || [];
  const itemTotal = items.reduce((acc, it) => {
    const qty = Number(it.qty || 0);
    const price = Number(it.harga ?? it.priceUnit ?? 0);
    const disc = Number(it.diskon ?? it.discount ?? 0);
    return acc + qty * price * (1 - disc) + Number(it.ppn || 0);
  }, 0);

  return (
    <div className={classes.join(' ')}>
      <div className="po-ocr-head">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <input
            type="checkbox"
            className="form-check-input mt-0"
            checked={Boolean(doc.selected)}
            disabled={isError || (isGrpo && doc.poFound === false)}
            onChange={onToggle}
            aria-label={`Pilih dokumen ${doc.filename}`}
          />

          <span className={`po-file-chip ${doc.fileType === 'pdf' ? 'is-pdf' : ''}`.trim()}>
            <i
              className={`bi ${doc.fileType === 'pdf' ? 'bi-file-earmark-pdf' : 'bi-file-earmark-image'}`}
              aria-hidden="true"
            />
            {doc.filename}
            {doc.pageRange ? ` (${doc.pageRange})` : ''}
          </span>

          <span className={`po-source-badge ${isAi ? 'is-ai' : ''}`.trim()}>
            {sourceLabel(doc.source)}
          </span>

          <span className={`po-doc-type ${isGrpo ? 'is-grpo' : ''}`.trim()}>
            {isGrpo ? 'Delivery Note / GRPO' : 'Purchase Order'}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-link btn-sm text-danger p-0"
          onClick={onRemove}
          aria-label="Hapus dari antrian"
        >
          <i className="bi bi-x-lg" aria-hidden="true" />
        </button>
      </div>

      {isError && (
        <div className="alert alert-danger py-2 mb-0" style={{ fontSize: '0.76rem' }}>
          Gagal membaca dokumen: {doc.errorMessage || 'format tidak dikenali'}. Coba unggah ulang
          dengan gambar yang lebih jelas.
        </div>
      )}

      {!isError && (
        <>
          {isGrpo && doc.poFound === true && (
            <div className="alert alert-success py-2 mb-2" style={{ fontSize: '0.76rem' }}>
              PO <strong className="mono">{doc.noPo}</strong> ditemukan
              {doc.existingPo?.supplier ? ` — ${doc.existingPo.supplier}` : ''}
              {doc.existingPo?.status ? ` · status ${doc.existingPo.status}` : ''}. Dokumen ini akan
              memperbarui kolom R–W.
            </div>
          )}

          {isGrpo && doc.poFound === false && (
            <div className="alert alert-warning py-2 mb-2" style={{ fontSize: '0.76rem' }}>
              <strong>PO tidak ditemukan.</strong>{' '}
              {doc.poNotFoundMessage || 'Scan atau input PO-nya dulu.'}
            </div>
          )}

          <div className="row g-2 mb-2">
            <div className={`col-md-${isGrpo ? 3 : 4}`}>
              <label className="po-form-label">No. PO</label>
              <div className="d-flex gap-1">
                <input
                  className="form-control form-control-sm mono"
                  value={doc.noPo || ''}
                  onChange={(e) => onPatch({ noPo: e.target.value })}
                  placeholder="2600120"
                />
                {isGrpo && (
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={onRecheck}
                    title="Cek ulang nomor PO"
                    aria-label="Cek ulang nomor PO"
                  >
                    <i className="bi bi-search" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="col-md-4">
              <label className="po-form-label">Supplier</label>
              <input
                className="form-control form-control-sm"
                value={doc.supplier || ''}
                onChange={(e) => onPatch({ supplier: e.target.value })}
                placeholder="PT …"
              />
            </div>

            {isGrpo ? (
              <>
                <div className="col-md-3">
                  <label className="po-form-label">No. GRPO</label>
                  <input
                    className="form-control form-control-sm mono"
                    value={doc.noGrpo || ''}
                    onChange={(e) => onPatch({ noGrpo: e.target.value })}
                  />
                </div>
                <div className="col-md-2">
                  <label className="po-form-label">Tgl GRPO</label>
                  <input
                    className="form-control form-control-sm"
                    value={doc.lastGrpoDate || ''}
                    onChange={(e) => onPatch({ lastGrpoDate: e.target.value })}
                    placeholder="DD/MM/YYYY"
                  />
                </div>
              </>
            ) : (
              <div className="col-md-2">
                <label className="po-form-label">Tanggal</label>
                <input
                  className="form-control form-control-sm"
                  value={doc.date || ''}
                  onChange={(e) => onPatch({ date: e.target.value })}
                  placeholder="DD/MM/YYYY"
                />
              </div>
            )}
          </div>

          {isGrpo && (
            <div className="row g-2 mb-2">
              <div className="col-md-3">
                <label className="po-form-label">No. Invoice</label>
                <input
                  className="form-control form-control-sm mono"
                  value={doc.noInvoice || ''}
                  onChange={(e) => onPatch({ noInvoice: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="po-form-label">Tgl Invoice</label>
                <input
                  className="form-control form-control-sm"
                  value={doc.tglInvoice || ''}
                  onChange={(e) => onPatch({ tglInvoice: e.target.value })}
                  placeholder="DD/MM/YYYY"
                />
              </div>
              <div className="col-md-3">
                <label className="po-form-label">Tgl Bayar</label>
                <input
                  className="form-control form-control-sm"
                  value={doc.tglBayar || ''}
                  onChange={(e) => onPatch({ tglBayar: e.target.value })}
                  placeholder="DD/MM/YYYY"
                />
              </div>
              <div className="col-md-3">
                <label className="po-form-label">Keterangan</label>
                <input
                  className="form-control form-control-sm"
                  value={doc.ket || ''}
                  onChange={(e) => onPatch({ ket: e.target.value })}
                />
              </div>
            </div>
          )}

          {items.length > 0 && (
            <div className="table-responsive mt-2">
              <table className="table table-sm po-ocr-table mb-0">
                <thead>
                  <tr>
                    <th scope="col">Kode</th>
                    <th scope="col">Nama</th>
                    <th scope="col" className="text-end">
                      Qty
                    </th>
                    <th scope="col" className="text-end">
                      Harga
                    </th>
                    <th scope="col" className="text-end">
                      Subtotal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, i) => {
                    const qty = Number(it.qty || 0);
                    const price = Number(it.harga ?? it.priceUnit ?? 0);
                    const disc = Number(it.diskon ?? it.discount ?? 0);
                    const sub = qty * price * (1 - disc);
                    const unmatched = !it.matchedMaster && !it.suggestedMaster;

                    return (
                      <tr key={`${doc.id}-item-${i}`} className={unmatched ? 'is-unmatched' : ''}>
                        <td style={{ width: '8rem' }}>
                          <input
                            className="form-control form-control-sm mono"
                            value={it.kode || ''}
                            onChange={(e) => onPatchItem(i, { kode: e.target.value.toUpperCase() })}
                            placeholder="RM00355"
                            aria-label={`Kode item ${i + 1}`}
                          />
                        </td>
                        <td>
                          <input
                            className="form-control form-control-sm"
                            value={it.nama || ''}
                            onChange={(e) => onPatchItem(i, { nama: e.target.value })}
                            aria-label={`Nama item ${i + 1}`}
                          />
                          {unmatched && (
                            <span className="po-ocr-warn">
                              <i className="bi bi-exclamation-triangle" aria-hidden="true" /> Kode
                              belum cocok dengan master material
                            </span>
                          )}
                        </td>
                        <td style={{ width: '5rem' }}>
                          <input
                            className="form-control form-control-sm text-end"
                            type="number"
                            min="0"
                            value={it.qty ?? 0}
                            onChange={(e) => onPatchItem(i, { qty: Number(e.target.value) })}
                            aria-label={`Qty item ${i + 1}`}
                          />
                        </td>
                        <td style={{ width: '8rem' }}>
                          <input
                            className="form-control form-control-sm text-end"
                            type="number"
                            min="0"
                            value={it.harga ?? it.priceUnit ?? 0}
                            onChange={(e) => onPatchItem(i, { harga: Number(e.target.value) })}
                            aria-label={`Harga item ${i + 1}`}
                          />
                        </td>
                        <td className="text-end mono" style={{ width: '8rem' }}>
                          {formatRupiah(sub)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4} className="text-end fw-bold">
                      Total terbaca
                    </td>
                    <td className="text-end fw-bold mono">{formatRupiah(itemTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {items.length === 0 && !isGrpo && (
            <p className="po-text-muted mb-0" style={{ fontSize: '0.75rem' }}>
              Tidak ada item terbaca. Periksa kualitas gambar lalu unggah ulang.
            </p>
          )}

          <div className="po-ocr-foot">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onCommit}
              disabled={busy || (isGrpo && doc.poFound === false)}
            >
              {busy ? 'Menyimpan…' : isGrpo ? 'Terapkan GRPO' : 'Simpan PO'}
            </button>

            <span className="po-text-muted" style={{ fontSize: '0.7rem' }}>
              {isGrpo
                ? 'Memperbarui kolom R–W pada baris PO yang sudah ada'
                : 'Menambah baris baru ke sheet PO 2026'}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
