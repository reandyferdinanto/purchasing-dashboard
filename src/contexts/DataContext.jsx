import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getStats, getPOs, getKursUsd, triggerSync } from '../services/api.js';

const DataContext = createContext(null);

/**
 * Sumber data tunggal untuk seluruh halaman.
 *
 * Dashboard, Sheet PO 2026, dan OCR semuanya memakai baris yang sama;
 * menyimpannya di satu provider mencegah tiga permintaan `/api/pos`
 * terpisah dan menjaga angka KPI konsisten dengan isi tabel.
 */
export function DataProvider({ children }) {
  const [stats, setStats] = useState(null);
  const [rows, setRows] = useState([]);
  const [pos, setPos] = useState([]);
  const [kurs, setKurs] = useState(null);
  const [kursHistory, setKursHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);
  const [lastLoadedAt, setLastLoadedAt] = useState(null);
  const inFlight = useRef(false);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (!silent) setLoading(true);
    setError(null);

    try {
      // Semua request dijalankan paralel; kegagalan satu endpoint tidak
      // boleh mengosongkan halaman lain.
      const [statsRes, posRes, kursRes] = await Promise.all([
        getStats().catch((e) => ({ __error: e.friendlyMessage || e.message })),
        getPOs().catch((e) => ({ __error: e.friendlyMessage || e.message })),
        getKursUsd().catch(() => null),
      ]);

      if (statsRes?.stats) setStats(statsRes.stats);
      if (posRes?.rows) {
        setRows(posRes.rows);
        setPos(posRes.pos || []);
        setError(null);
      } else if (posRes?.__error) {
        setError(posRes.__error);
      }

      if (kursRes?.data) {
        setKurs(kursRes.data);
        setKursHistory(kursRes.history || []);
      } else if (statsRes?.stats?.kursUsd) {
        setKurs(statsRes.stats.kursUsd);
      }

      setLastLoadedAt(new Date());
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  /** Sinkron paksa ke Google Sheets lalu muat ulang. */
  const syncNow = useCallback(async () => {
    setSyncing(true);
    try {
      await triggerSync();
      await load({ silent: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.friendlyMessage || err.message };
    } finally {
      setSyncing(false);
    }
  }, [load]);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(
    () => ({
      stats,
      rows,
      pos,
      kurs,
      kursHistory,
      loading,
      syncing,
      error,
      lastLoadedAt,
      reload: load,
      syncNow,
      setKurs: (next, history) => {
        setKurs(next);
        if (history) setKursHistory(history);
      },
    }),
    [stats, rows, pos, kurs, kursHistory, loading, syncing, error, lastLoadedAt, load, syncNow]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData harus dipakai di dalam <DataProvider>');
  return ctx;
}
