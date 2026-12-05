import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { convertDocuments, errorText } from '../services/api.js';
import { toast } from '../components/ui/Confirm.js';

/**
 * Sesi konversi dokumen yang hidup di level aplikasi (bukan halaman).
 *
 * Multi-berkas diproses BERURUTAN, satu permintaan per berkas:
 *   berkas 1 selesai/gagal → berkas 2 → dst.
 * Dengan begitu satu berkas bermasalah tidak menggagalkan yang lain, hasil
 * tiap berkas langsung muncul, dan laporan galat bisa menyebut berkas/halaman
 * yang gagal. PDF multi-halaman dipecah per 2 halaman oleh server; halaman
 * yang gagal dilaporkan tanpa membatalkan halaman lain.
 *
 * Provider ini dipasang di atas `Shell`, jadi proses tetap berjalan saat
 * pengguna berpindah halaman.
 */

const ConversionContext = createContext(null);

const BASE_MS = 60 * 1000;
const PER_MB_MS = 25 * 1000;
const MIN_MS = 90 * 1000;
const MAX_MS = 15 * 60 * 1000;

let docSeq = 0;
let srcSeq = 0;

function timeoutForFile(file) {
  const mb = (file?.size || 0) / (1024 * 1024);
  const raw = BASE_MS + mb * PER_MB_MS;
  return { mb, timeoutMs: Math.min(MAX_MS, Math.max(MIN_MS, raw)) };
}

function formatDuration(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m} mnt ${s} dtk` : `${s} dtk`;
}

function normalizeDocument(doc) {
  return {
    ...doc,
    key: `doc-${(docSeq += 1)}`,
    blocks: (doc.blocks || []).map((block) =>
      block.type === 'table'
        ? { ...block, rows: (block.rows || []).map((row) => [...row]) }
        : { ...block, lines: [...(block.lines || [])] }
    ),
    pageErrors: Array.isArray(doc.pageErrors) ? doc.pageErrors : [],
    pages: doc.pages || 0,
    pagesRead: doc.pagesRead != null ? doc.pagesRead : doc.pages || 0,
    editing: false,
    busy: false,
  };
}

export function ConversionProvider({ children }) {
  const [documents, setDocuments] = useState([]);
  const [sourceFiles, setSourceFiles] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [job, setJob] = useState(null);
  const [report, setReport] = useState([]);

  const controllerRef = useRef(null);
  const timerRef = useRef(null);
  const reasonRef = useRef(null);
  const cancelAllRef = useRef(false);
  const sourceRef = useRef([]);

  useEffect(() => {
    sourceRef.current = sourceFiles;
  }, [sourceFiles]);

  useEffect(
    () => () => {
      sourceRef.current.forEach((f) => {
        try {
          URL.revokeObjectURL(f.url);
        } catch {
          /* abaikan */
        }
      });
    },
    []
  );

  const patchSource = useCallback((key, patch) => {
    setSourceFiles((prev) => prev.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  }, []);

  const cancel = useCallback(() => {
    if (!controllerRef.current && !processing) return;
    cancelAllRef.current = true;
    reasonRef.current = 'user';
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (controllerRef.current) controllerRef.current.abort();
  }, [processing]);

  const convertFiles = useCallback(async (files, target) => {
    const list = Array.from(files || []);
    if (list.length === 0) return;
    if (controllerRef.current || cancelAllRef.current) {
      toast('Masih ada proses konversi berjalan.', 'warning');
      return;
    }

    const previews = list.map((file) => ({
      key: `src-${(srcSeq += 1)}`,
      name: file.name,
      size: file.size,
      isPdf: file.type === 'application/pdf' || /\.pdf$/i.test(file.name || ''),
      url: URL.createObjectURL(file),
      status: 'pending',
      error: null,
    }));
    setSourceFiles((prev) => [...prev, ...previews]);
    setProcessing(true);
    setError(null);
    setReport([]);
    cancelAllRef.current = false;

    const results = [];

    for (let i = 0; i < list.length; i += 1) {
      if (cancelAllRef.current) break;

      const file = list[i];
      const preview = previews[i];
      const { mb, timeoutMs } = timeoutForFile(file);
      patchSource(preview.key, { status: 'processing', error: null });

      const startedAt = Date.now();
      setJob({
        index: i,
        total: list.length,
        name: file.name,
        startedAt,
        timeoutMs,
        autoCancelAt: startedAt + timeoutMs,
      });

      const controller = new AbortController();
      controllerRef.current = controller;
      reasonRef.current = null;
      timerRef.current = setTimeout(() => {
        reasonRef.current = 'timeout';
        controller.abort();
      }, timeoutMs);

      try {
        const res = await convertDocuments([file], { signal: controller.signal });
        const doc = (res?.documents || [])[0];

        if (!doc) {
          throw new Error(res?.error || 'Tidak ada hasil dari berkas ini.');
        }

        const normalized = normalizeDocument(doc);
        setDocuments((prev) => [...prev, normalized]);

        const entry = {
          key: preview.key,
          name: file.name,
          status: doc.isEmpty ? 'error' : 'done',
          pages: doc.pages || 0,
          pagesRead: doc.pagesRead != null ? doc.pagesRead : doc.pages || 0,
          pageErrors: Array.isArray(doc.pageErrors) ? doc.pageErrors : [],
          error: doc.isEmpty
            ? doc.error || 'Tidak ada teks/tabel yang terbaca.'
            : undefined,
        };
        results.push(entry);
        setReport((prev) => [...prev, entry]);
        patchSource(preview.key, {
          status: doc.isEmpty ? 'error' : 'done',
          error: entry.error || null,
        });
      } catch (err) {
        if (reasonRef.current === 'user') {
          patchSource(preview.key, { status: 'cancelled', error: 'Dibatalkan.' });
          results.push({ key: preview.key, name: file.name, status: 'cancelled', error: 'Dibatalkan.' });
          setReport((prev) => [
            ...prev,
            { key: preview.key, name: file.name, status: 'cancelled', error: 'Dibatalkan.' },
          ]);
          break;
        }

        if (reasonRef.current === 'timeout') {
          const msg = `Melebihi batas ${formatDuration(timeoutMs)} untuk berkas ${mb.toFixed(1)} MB.`;
          patchSource(preview.key, { status: 'error', error: msg });
          results.push({ key: preview.key, name: file.name, status: 'error', error: msg });
          setReport((prev) => [
            ...prev,
            { key: preview.key, name: file.name, status: 'error', error: msg },
          ]);
        } else {
          const msg = errorText(err, 'Gagal mengonversi berkas');
          patchSource(preview.key, { status: 'error', error: msg });
          results.push({ key: preview.key, name: file.name, status: 'error', error: msg });
          setReport((prev) => [
            ...prev,
            { key: preview.key, name: file.name, status: 'error', error: msg },
          ]);
        }
      } finally {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        controllerRef.current = null;
        reasonRef.current = null;
        setJob(null);
      }
    }

    // Berkas yang belum sempat diproses karena dibatalkan manual.
    if (cancelAllRef.current) {
      const rest = previews.slice(results.length);
      for (const p of rest) {
        patchSource(p.key, { status: 'cancelled', error: 'Dibatalkan.' });
        setReport((prev) => [
          ...prev,
          { key: p.key, name: p.name, status: 'cancelled', error: 'Dibatalkan.' },
        ]);
      }
      setError('Konversi dibatalkan.');
      toast('Konversi dibatalkan', 'info');
    } else {
      const failed = results.filter((r) => r.status === 'error');
      const done = results.filter((r) => r.status === 'done');
      if (failed.length > 0 && done.length === 0) {
        setError('Semua berkas gagal dikonversi. Lihat laporan di bawah.');
      }
      if (failed.length > 0) {
        toast(
          `${done.length} berkas selesai, ${failed.length} berkas bermasalah. Lihat laporan.`,
          'warning'
        );
      } else if (done.length > 0) {
        toast(`${done.length} berkas siap disalin ke ${target === 'word' ? 'Word' : 'Excel'}`);
      }
    }

    cancelAllRef.current = false;
    setProcessing(false);
    setJob(null);
  }, [patchSource]);

  const clearAll = useCallback(() => {
    if (processing) return;
    setSourceFiles((prev) => {
      prev.forEach((f) => {
        try {
          URL.revokeObjectURL(f.url);
        } catch {
          /* abaikan */
        }
      });
      return [];
    });
    setDocuments([]);
    setReport([]);
    setError(null);
  }, [processing]);

  const removeSource = useCallback((srcKey) => {
    setSourceFiles((prev) => {
      const target = prev.find((f) => f.key === srcKey);
      if (target) {
        try {
          URL.revokeObjectURL(target.url);
        } catch {
          /* abaikan */
        }
      }
      return prev.filter((f) => f.key !== srcKey);
    });
  }, []);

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
      sourceFiles,
      processing,
      error,
      job,
      report,
      convertFiles,
      cancel,
      clearAll,
      removeSource,
      patchLine,
      patchCell,
      toggleEditing,
      removeDoc,
      setDocBusy,
    }),
    [
      documents,
      sourceFiles,
      processing,
      error,
      job,
      report,
      convertFiles,
      cancel,
      clearAll,
      removeSource,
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
