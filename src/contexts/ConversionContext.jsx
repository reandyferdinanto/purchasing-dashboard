import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { convertDocuments, errorText } from '../services/api.js';
import { toast } from '../components/ui/Confirm.js';

/**
 * Sesi konversi dokumen yang hidup di level aplikasi.
 *
 * Provider ini sengaja dipasang di atas `Shell`, bukan di dalam halaman OCR.
 * Akibatnya proses konversi tetap berjalan walau pengguna berpindah halaman
 * (halaman OCR unmount, promise dan state tetap di provider), dan hasilnya
 * masih ada ketika pengguna kembali.
 *
 * Pembatalan:
 *   - manual: `cancel()` dari tombol Batal di halaman;
 *   - otomatis: pengaman waktu yang diskalakan dari total ukuran berkas.
 * Tidak ada pembatalan lain (mis. pindah halaman) — sesuai permintaan.
 */

const ConversionContext = createContext(null);

const BASE_MS = 60 * 1000;
const PER_MB_MS = 25 * 1000;
const PER_EXTRA_FILE_MS = 15 * 1000;
const MIN_MS = 90 * 1000;
const MAX_MS = 15 * 60 * 1000;

let docSeq = 0;

function timeoutForFiles(files) {
  const totalBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
  const mb = totalBytes / (1024 * 1024);
  const raw = BASE_MS + mb * PER_MB_MS + Math.max(0, files.length - 1) * PER_EXTRA_FILE_MS;
  return { totalBytes, mb, timeoutMs: Math.min(MAX_MS, Math.max(MIN_MS, raw)) };
}

function formatDuration(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m} mnt ${s} dtk` : `${s} dtk`;
}

export function ConversionProvider({ children }) {
  const [documents, setDocuments] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [job, setJob] = useState(null);

  const controllerRef = useRef(null);
  const timerRef = useRef(null);
  const reasonRef = useRef(null);

  const cancel = useCallback(() => {
    if (!controllerRef.current) return;
    reasonRef.current = 'user';
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    controllerRef.current.abort();
  }, []);

  const convertFiles = useCallback(async (files, target) => {
    const list = Array.from(files || []);
    if (list.length === 0) return;
    if (controllerRef.current) {
      toast('Masih ada konversi yang berjalan. Tunggu atau batalkan dulu.', 'warning');
      return;
    }

    const { totalBytes, mb, timeoutMs } = timeoutForFiles(list);
    const controller = new AbortController();
    controllerRef.current = controller;
    reasonRef.current = null;

    const startedAt = Date.now();
    setProcessing(true);
    setError(null);
    setJob({
      startedAt,
      timeoutMs,
      autoCancelAt: startedAt + timeoutMs,
      fileCount: list.length,
      totalBytes,
      target,
    });

    timerRef.current = setTimeout(() => {
      reasonRef.current = 'timeout';
      controller.abort();
    }, timeoutMs);

    try {
      const res = await convertDocuments(list, { signal: controller.signal });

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
      if (reasonRef.current === 'user') {
        setError('Konversi dibatalkan.');
        toast('Konversi dibatalkan', 'info');
      } else if (reasonRef.current === 'timeout') {
        setError(
          `Konversi dihentikan otomatis karena melebihi batas ${formatDuration(
            timeoutMs
          )} untuk berkas ${mb.toFixed(1)} MB. Coba pecah PDF menjadi beberapa bagian atau kecilkan berkas.`
        );
        toast('Konversi dihentikan otomatis (terlalu lama)', 'warning');
      } else {
        const msg = errorText(err, 'Gagal mengonversi dokumen');
        setError(msg);
        toast(msg, 'error');
      }
    } finally {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      controllerRef.current = null;
      reasonRef.current = null;
      setProcessing(false);
      setJob(null);
    }
  }, []);

  const clearAll = useCallback(() => {
    if (processing) return;
    setDocuments([]);
    setError(null);
  }, [processing]);

  const patchLine = useCallback(
    (docKey, lineIndex, value) =>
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
      ),
    []
  );

  const patchCell = useCallback(
    (docKey, blockIndex, rowIndex, colIndex, value) =>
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
      ),
    []
  );

  const toggleEditing = useCallback(
    (docKey) =>
      setDocuments((prev) =>
        prev.map((doc) => (doc.key === docKey ? { ...doc, editing: !doc.editing } : doc))
      ),
    []
  );

  const removeDoc = useCallback(
    (docKey) => setDocuments((prev) => prev.filter((doc) => doc.key !== docKey)),
    []
  );

  const setDocBusy = useCallback(
    (docKey, busy) =>
      setDocuments((prev) => prev.map((doc) => (doc.key === docKey ? { ...doc, busy } : doc))),
    []
  );

  const value = useMemo(
    () => ({
      documents,
      processing,
      error,
      job,
      convertFiles,
      cancel,
      clearAll,
      patchLine,
      patchCell,
      toggleEditing,
      removeDoc,
      setDocBusy,
    }),
    [
      documents,
      processing,
      error,
      job,
      convertFiles,
      cancel,
      clearAll,
      patchLine,
      patchCell,
      toggleEditing,
      removeDoc,
      setDocBusy,
    ]
  );

  return <ConversionContext.Provider value={value}>{children}</ConversionContext.Provider>;
}

export function useConversion() {
  const ctx = useContext(ConversionContext);
  if (!ctx) throw new Error('useConversion harus dipakai di dalam ConversionProvider.');
  return ctx;
}
