import { useMemo, useRef, useState } from 'react';
import { convertDocuments, exportConverted, errorText } from '../services/api.js';
import { toast } from '../components/ui/Confirm.js';
import { EmptyState } from '../components/ui/States.jsx';
import { blockStats, copyBlocks, downloadBlob, isNumericCell } from '../lib/convert.js';

/**
 * Smart Multi-OCR — konverter dokumen universal.
 *
 * Halaman ini tidak lagi khusus PO. Masukan boleh dokumen apa pun yang
 * mencampur teks dan tabel (invoice, struk, struk bensin, nota, surat jalan),
 * dan keluarannya bisa berupa Excel (.xlsx) atau Word (.docx).
 *
 * Prinsip kerja:
 *   1. Pengguna memilih format tujuan (Excel/Word) dan jenis sumber (gambar/PDF).
 *   2. Backend membaca dokumen dan mengembalikan urutan blok teks + tabel.
 *   3. Hasil dipratinjau apa adanya — urutan kop → tabel → total → catatan
 *      dipertahankan supaya tidak ada informasi yang hilang.
 *   4. Pengguna menyalin (Ctrl+V ke Excel/Word) atau mengunduh berkasnya.
 *
 * Alur khusus Purchase Order (tambah baris PO / terapkan GRPO) sengaja
 * dipindahkan ke modal "Scan Dokumen PO" pada halaman Sheet PO 2026, karena
 * di sanalah datanya bermuara.
 */

const MAX_FILES = 10;
const MAX_SIZE = 25 * 1024 * 1024;

/** Empat kombinasi yang ditawarkan, sesuai permintaan alur kerja. */
const FORMATS = [
  {
    id: 'image-excel',
    source: 'image',
    target: 'excel',
    icon: 'bi-file-earmark-image',
    title: 'Gambar → Excel',
    desc: 'Foto struk, nota, atau tabel',
  },
  {
    id: 'pdf-excel',
    source: 'pdf',
    target: 'excel',
    icon: 'bi-file-earmark-pdf',
    title: 'PDF → Excel',
    desc: 'Invoice atau laporan PDF',
  },
  {
    id: 'image-word',
    source: 'image',
    target: 'word',
    icon: 'bi-file-earmark-image',
    title: 'Gambar → Word',
    desc: 'Foto dokumen jadi .docx',
  },
  {
    id: 'pdf-word',
    source: 'pdf',
    target: 'word',
    icon: 'bi-file-earmark-pdf',
    title: 'PDF → Word',
    desc: 'PDF jadi dokumen editable',
  },
];

function isPdfFile(file) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
}

function sourceLabel(source) {
  switch (source) {
    case 'pdf_text':
      return 'PDF teks digital';
    case 'pdf_scan':
      return 'PDF pindaian';
    case 'vision':
      return 'AI Vision';
    case 'tesseract':
      return 'Tesseract (cadangan)';
    default:
      return 'OCR';
  }
}

/** Nomor unik untuk dokumen hasil konversi (dipakai sebagai key React). */
let docSeq = 0;

export default function OcrPage() {
  const inputRef = useRef(null);
  const [formatId, setFormatId] = useState('image-excel');
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [documents, setDocuments] = useState([]);

  const format = FORMATS.find((f) => f.id === formatId) || FORMATS[0];
  const target = format.target;

  const accept = format.source === 'pdf' ? 'application/pdf' : 'image/*,application/pdf';

  const totalStats = useMemo(() => {
    return documents.reduce(
      (acc, doc) => {
        const s = blockStats(doc.blocks);
        return {
          tables: acc.tables + s.tables,
          rows: acc.rows + s.rows,
          lines: acc.lines + s.lines,
        };
      },
      { tables: 0, rows: 0, lines: 0 }
    );
  }, [documents]);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    if (inputRef.current) inputRef.current.value = '';

    if (files.length > MAX_FILES) {
      toast(`Maksimal ${MAX_FILES} berkas sekali konversi`, 'warning');
      return;
    }

    const tooBig = files.find((f) => f.size > MAX_SIZE);
    if (tooBig) {
      toast(`"${tooBig.name}" melebihi 25 MB`, 'error');
      return;
    }

    // Jenis berkas yang dijatuhkan bisa berbeda dari kartu yang dipilih.
    // Yang menentukan hasil tetap isi berkas, jadi pilihan disesuaikan agar
    // label pratinjau tidak menyesatkan.
    const hasPdf = files.some(isPdfFile);
    const hasImage = files.some((f) => !isPdfFile(f));
    if (hasPdf && !hasImage && format.source === 'image') {
      const next = FORMATS.find((f) => f.source === 'pdf' && f.target === target);
      if (next) setFormatId(next.id);
    } else if (hasImage && !hasPdf && format.source === 'pdf') {
      const next = FORMATS.find((f) => f.source === 'image' && f.target === target);
      if (next) setFormatId(next.id);
    }

    setProcessing(true);
    setError(null);

    try {
      const res = await convertDocuments(files);

      const incoming = (res?.documents || []).map((doc) => ({
        ...doc,
        key: `doc-${(docSeq += 1)}`,
        blocks: (doc.blocks || []).map((block) =>
          block.type === 'table'
            ? { ...block, rows: (block.rows || []).map((row) => [...row]) }
            : { ...block, lines: [...(block.lines || [])] }
        ),
        editing: false,
        busy: false,
      }));

      setDocuments((prev) => [...prev, ...incoming]);

      const readable = incoming.filter((doc) => !doc.isEmpty).length;
      if (readable === 0) {
        setError(
          res?.error ||
            'Dokumen tidak dapat dibaca. Coba foto ulang dengan pencahayaan yang lebih baik.'
        );
      } else {
        toast(`${readable} dokumen siap disalin ke ${target === 'word' ? 'Word' : 'Excel'}`);
      }
    } catch (err) {
      setError(errorText(err, 'Gagal mengonversi dokumen'));
    } finally {
      setProcessing(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  /**
   * Perubahan kecil pada hasil: satu baris teks atau satu sel tabel.
   *
   * `lineIndex` dihitung global lintas blok teks (bukan per blok), supaya
   * `ConvertedDoc` cukup memberi satu nomor urut tanpa tahu blok mana yang
   * memuat baris itu. Kursor di sini harus menempuh urutan yang sama.
   */
  const patchLine = (docKey, lineIndex, value) =>
    setDocuments((prev) =>
      prev.map((doc) => {
        if (doc.key !== docKey) return doc;

        let cursor = 0;
        return {
          ...doc,
          blocks: doc.blocks.map((block) => {
            if (block.type === 'table') return block;

            const lines = block.lines.map((line) => {
              const at = cursor;
              cursor += 1;
              return at === lineIndex ? value : line;
            });

            return { ...block, lines };
          }),
        };
      })
    );

  const patchCell = (docKey, blockIndex, rowIndex, colIndex, value) =>
    setDocuments((prev) =>
      prev.map((doc) => {
        if (doc.key !== docKey) return doc;
        return {
          ...doc,
          blocks: doc.blocks.map((block, bi) => {
            if (bi !== blockIndex) return block;
            return {
              ...block,
              rows: block.rows.map((row, ri) =>
                ri === rowIndex ? row.map((cell, ci) => (ci === colIndex ? value : cell)) : row
              ),
            };
          }),
        };
      })
    );

  const toggleEditing = (docKey) =>
    setDocuments((prev) =>
      prev.map((doc) => (doc.key === docKey ? { ...doc, editing: !doc.editing } : doc))
    );

  const removeDoc = (docKey) =>
    setDocuments((prev) => prev.filter((doc) => doc.key !== docKey));

  const clearAll = () => {
    setDocuments([]);
    setError(null);
  };

  const handleCopy = async (doc, flavor) => {
    const res = await copyBlocks(doc.blocks, { title: doc.title, flavor });
    toast(res.message, res.ok ? 'success' : 'warning');
  };

  const handleDownload = async (doc) => {
    setDocuments((prev) =>
      prev.map((d) => (d.key === doc.key ? { ...d, busy: true } : d))
    );

    try {
      const { blob, filename } = await exportConverted({
        title: doc.title,
        blocks: doc.blocks,
        target,
      });
      downloadBlob(blob, filename);
      toast(`Berkas ${filename} diunduh`);
    } catch (err) {
      toast(errorText(err, 'Gagal mengunduh berkas'), 'error');
    } finally {
      setDocuments((prev) => prev.map((d) => (d.key === doc.key ? { ...d, busy: false } : d)));
    }
  };

  return (
    <>
      {/* ---------- Format + unggah ---------- */}
      <div className="row g-3 mb-1">
        <div className="col-lg-8">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center justify-content-between gap-2">
              <div>
                <h4 className="card-title mb-0">Format Hasil</h4>
                <span className="po-text-muted" style={{ fontSize: '0.72rem' }}>
                  Pilih tujuan konversi. Jenis berkas menyesuaikan otomatis saat diunggah.
                </span>
              </div>
              {documents.length > 0 && (
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={clearAll}>
                  Kosongkan
                </button>
              )}
            </div>

            <div className="card-body">
              <div className="po-fmt-grid" role="group" aria-label="Format hasil konversi">
                {FORMATS.map((opt) => {
                  const active = opt.id === formatId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`po-fmt ${active ? 'is-active' : ''}`.trim()}
                      aria-pressed={active}
                      onClick={() => setFormatId(opt.id)}
                    >
                      <span className="po-fmt-icon" aria-hidden="true">
                        <i className={`bi ${opt.icon}`} aria-hidden="true" />
                      </span>
                      <span className="po-fmt-title">{opt.title}</span>
                      <span className="po-fmt-desc">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>

              <input
                ref={inputRef}
                type="file"
                className="visually-hidden"
                multiple
                accept={accept}
                onChange={(e) => handleFiles(e.target.files)}
              />

              <div className="mt-3">
                {processing ? (
                  <div className="po-scan">
                    <div className="po-scan-line" />
                    <i
                      className="bi bi-file-earmark-text"
                      style={{ fontSize: '1.75rem' }}
                      aria-hidden="true"
                    />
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
                  <button
                    type="button"
                    className={`po-dropzone ${dragging ? 'is-over' : ''}`.trim()}
                    onClick={() => inputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                    aria-describedby="conv-drop-hint"
                  >
                    <i className="bi bi-cloud-arrow-up" style={{ fontSize: '2rem' }} aria-hidden="true" />
                    <p className="mb-1 fw-bold mt-2">
                      Tarik berkas ke sini atau klik untuk memilih
                    </p>
                    <p id="conv-drop-hint" className="mb-0 po-text-muted" style={{ fontSize: '0.75rem' }}>
                      {format.source === 'pdf'
                        ? 'PDF · hasil dipecah per halaman lalu digabung berurutan'
                        : 'JPG, PNG, WEBP, atau PDF'} · maksimal {MAX_FILES} berkas · 25 MB per berkas
                    </p>
                  </button>
                )}
              </div>

              {error && (
                <div className="alert alert-danger py-2 mt-3 mb-0" role="alert">
                  {error}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card h-100">
            <div className="card-header">
              <h4 className="card-title mb-0">Cara Kerja</h4>
            </div>
            <div className="card-body">
              <ol className="po-ocr-steps">
                <li>
                  <strong>Pilih format</strong> Excel atau Word, lalu unggah foto atau PDF. Dokumen
                  boleh apa saja — invoice, struk, nota bensin, surat jalan.
                </li>
                <li>
                  <strong>Periksa hasil</strong> yang tampil persis seperti aslinya: kop, tabel,
                  total, dan catatan tetap berurutan. Aktifkan <em>Koreksi</em> bila ada angka yang
                  salah baca.
                </li>
                <li>
                  <strong>Salin atau unduh</strong>. Tombol salin menempel rapi di Excel/Word;
                  tombol unduh menghasilkan berkas .xlsx atau .docx asli.
                </li>
              </ol>

              <div className="po-ocr-note">
                <i className="bi bi-info-circle" aria-hidden="true" />
                <span>
                  Untuk memasukkan hasil scan <strong>Purchase Order</strong> ke sheet PO 2026,
                  gunakan tombol “Tambah PO Baru → Scan Dokumen” di halaman Sheet PO 2026.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ---------- Hasil konversi ---------- */}
      <div className="card">
        <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h4 className="card-title mb-0">Hasil Konversi</h4>
            <span className="po-text-muted" style={{ fontSize: '0.72rem' }}>
              {documents.length === 0
                ? 'Belum ada dokumen dikonversi'
                : `${documents.length} dokumen · ${totalStats.tables} tabel · ${totalStats.rows + totalStats.lines} baris`}
            </span>
          </div>
        </div>

        <div className="card-body">
          {documents.length === 0 ? (
            <EmptyState
              icon="bi-file-earmark-arrow-up"
              title="Belum ada dokumen"
              message="Unggah foto atau PDF untuk mengubahnya menjadi Excel atau Word."
            />
          ) : (
            <div className="d-flex flex-column gap-3">
              {documents.map((doc) =>
                doc.isEmpty ? (
                  <div className="po-conv-doc is-error" key={doc.key}>
                    <div className="po-conv-doc-head">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span className="po-file-chip">
                          <i className="bi bi-exclamation-triangle" aria-hidden="true" />
                          {doc.filename}
                        </span>
                        <span className="po-source-badge">tidak terbaca</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-link btn-sm text-danger p-0"
                        onClick={() => removeDoc(doc.key)}
                        aria-label={`Hapus ${doc.filename}`}
                      >
                        <i className="bi bi-x-lg" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="po-text-muted mb-0" style={{ fontSize: '0.75rem' }}>
                      {doc.error ||
                        'Tidak ada teks yang bisa dibaca. Coba foto ulang dengan pencahayaan lebih baik.'}
                    </p>
                  </div>
                ) : (
                  <ConvertedDoc
                    key={doc.key}
                    doc={doc}
                    target={target}
                    onToggleEdit={() => toggleEditing(doc.key)}
                    onPatchLine={(i, v) => patchLine(doc.key, i, v)}
                    onPatchCell={(bi, ri, ci, v) => patchCell(doc.key, bi, ri, ci, v)}
                    onCopy={(flavor) => handleCopy(doc, flavor)}
                    onDownload={() => handleDownload(doc)}
                    onRemove={() => removeDoc(doc.key)}
                  />
                )
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * Satu dokumen hasil konversi.
 *
 * Blok dirender berurutan. Mode baca memakai teks/tabel biasa (ringan dan
 * mudah dibaca); mode koreksi menggantinya dengan input agar salah baca OCR
 * bisa diperbaiki sebelum disalin.
 */
function ConvertedDoc({ doc, target, onToggleEdit, onPatchLine, onPatchCell, onCopy, onDownload, onRemove }) {
  const stats = blockStats(doc.blocks);
  const isPdf = doc.filename.toLowerCase().endsWith('.pdf');

  // Baris teks diberi indeks global agar `patchLine` tidak perlu mengetahui
  // blok mana yang memuatnya.
  let lineCursor = 0;

  return (
    <div className="po-conv-doc">
      <div className="po-conv-doc-head">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className={`po-file-chip ${isPdf ? 'is-pdf' : ''}`.trim()}>
            <i
              className={`bi ${isPdf ? 'bi-file-earmark-pdf' : 'bi-file-earmark-image'}`}
              aria-hidden="true"
            />
            {doc.filename}
          </span>

          <span className="po-source-badge">{sourceLabel(doc.source)}</span>

          <span className="po-conv-meta">
            {stats.tables > 0 && `${stats.tables} tabel`}
            {stats.tables > 0 && stats.lines > 0 && ' · '}
            {stats.lines > 0 && `${stats.lines} baris teks`}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-link btn-sm text-danger p-0"
          onClick={onRemove}
          aria-label={`Hapus ${doc.filename}`}
        >
          <i className="bi bi-x-lg" aria-hidden="true" />
        </button>
      </div>

      {doc.title && <h6 className="po-conv-title">{doc.title}</h6>}

      <div className="po-conv-body">
        {doc.blocks.map((block, bi) => {
          if (block.type === 'table') {
            const headers = block.headers || [];
            const colCount = Math.max(headers.length, ...block.rows.map((r) => r.length), 1);

            return (
              <div className="table-responsive po-conv-table-wrap" key={`t-${bi}`}>
                <table className="table table-sm po-conv-table mb-0">
                  <thead>
                    <tr>
                      {Array.from({ length: colCount }, (_, c) => (
                        <th scope="col" key={`h-${c}`}>
                          {headers[c] || ''}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, ri) => (
                      <tr key={`r-${ri}`}>
                        {Array.from({ length: colCount }, (_, ci) => {
                          const value = row[ci] ?? '';
                          if (doc.editing) {
                            return (
                              <td key={`c-${ci}`} className={isNumericCell(value) ? 'is-num' : ''}>
                                <input
                                  className="form-control form-control-sm"
                                  value={String(value)}
                                  onChange={(e) => onPatchCell(bi, ri, ci, e.target.value)}
                                  aria-label={`Baris ${ri + 1} kolom ${ci + 1}`}
                                />
                              </td>
                            );
                          }
                          return (
                            <td key={`c-${ci}`} className={isNumericCell(value) ? 'is-num' : ''}>
                              {String(value)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          return (
            <div className="po-conv-text" key={`x-${bi}`}>
              {(block.lines || []).map((line) => {
                const lineIndex = lineCursor;
                lineCursor += 1;

                if (doc.editing) {
                  return (
                    <input
                      key={`l-${lineIndex}`}
                      className="form-control form-control-sm po-conv-line-input"
                      value={line}
                      onChange={(e) => onPatchLine(lineIndex, e.target.value)}
                      aria-label={`Baris teks ${lineIndex + 1}`}
                    />
                  );
                }

                return (
                  <p className="po-conv-line" key={`l-${lineIndex}`}>
                    {line}
                  </p>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="po-conv-actions">
        <button
          type="button"
          className={`btn btn-sm ${doc.editing ? 'btn-primary' : 'btn-outline-secondary'}`}
          onClick={onToggleEdit}
          aria-pressed={doc.editing}
        >
          <i className={`bi ${doc.editing ? 'bi-check2' : 'bi-pencil'} me-1`} aria-hidden="true" />
          {doc.editing ? 'Selesai koreksi' : 'Koreksi'}
        </button>

        <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => onCopy('excel')}>
          <i className="bi bi-clipboard me-1" aria-hidden="true" />
          Salin ke Excel
        </button>

        <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => onCopy('word')}>
          <i className="bi bi-clipboard me-1" aria-hidden="true" />
          Salin ke Word
        </button>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onDownload}
          disabled={doc.busy}
        >
          {doc.busy ? (
            'Menyiapkan…'
          ) : (
            <>
              <i className="bi bi-download me-1" aria-hidden="true" />
              Unduh {target === 'word' ? '.docx' : '.xlsx'}
            </>
          )}
        </button>

        <span className="po-conv-hint">
          {target === 'word'
            ? 'Hasil salin berbentuk tabel Word; unduhan berupa dokumen .docx.'
            : 'Hasil salin berupa tabrahan kolom; unduhan berupa .xlsx dengan angka numerik.'}
        </span>
      </div>
    </div>
  );
}
