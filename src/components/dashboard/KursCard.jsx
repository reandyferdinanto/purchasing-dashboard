import { useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { formatDate, formatNumber, kursNumber } from '../../lib/format.js';
import { chartPalette } from '../../lib/tokens.js';
import { refreshKursUsd, errorText } from '../../services/api.js';

/**
 * Kartu kurs USD/IDR di dashboard.
 *
 * Kurs dipindah dari header ke sini sesuai permintaan; ticker ringkas masih
 * ada di header sebagai akses cepat. Kartu ini menampilkan nilai tengah,
 * jual/beli, selisih harian, dan sparkline 14 hari dari `/api/kurs/usd`.
 */
export default function KursCard({ kurs, history, onChange }) {
  const { isDark } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const refresh = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await refreshKursUsd();
      if (res?.data) onChange?.(res.data, res.history);
    } catch (err) {
      setError(errorText(err, 'Gagal memperbarui kurs'));
    } finally {
      setBusy(false);
    }
  };

  if (!kurs) {
    return (
      <div className="card">
        <div className="card-header">
          <h4 className="card-title mb-0">Kurs USD / IDR</h4>
        </div>
        <div className="card-body">
          <p className="mb-0 po-text-muted" style={{ fontSize: '0.8rem' }}>
            Data kurs belum tersedia. Klik muat ulang untuk mengambil dari Bank Indonesia.
          </p>
          <button type="button" className="btn btn-primary btn-sm mt-2" onClick={refresh} disabled={busy}>
            {busy ? 'Memuat…' : 'Muat kurs'}
          </button>
          {error && <p className="po-error mt-2 mb-0">{error}</p>}
        </div>
      </div>
    );
  }

  const trend = kurs.trend;
  const trendIcon = trend === 'up' ? 'bi-arrow-up-right' : trend === 'down' ? 'bi-arrow-down-right' : 'bi-dash';
  const trendClass = trend === 'up' ? 'is-up' : trend === 'down' ? 'is-down' : '';

  // Riwayat dari API tersusun terbaru-dulu; grafik butuh terlama-dulu.
  const spark = Array.isArray(history)
    ? [...history]
        .reverse()
        .map((h) => ({ tanggal: h.tanggal, nilai: kursNumber(h.kursTengahNum ?? h.kursTengah) }))
        .filter((h) => h.nilai > 0)
    : [];

  const palette = chartPalette(isDark);
  const sparkColor =
    trend === 'up' ? palette.up : trend === 'down' ? palette.down : palette.accentStrong;

  return (
    <div className="card">
      <div className="card-header d-flex align-items-start justify-content-between">
        <div>
          <h4 className="card-title mb-0">Kurs USD / IDR</h4>
          <span className="po-text-muted" style={{ fontSize: '0.7rem' }}>
            Kurs tengah Bank Indonesia
          </span>
        </div>
        <button
          type="button"
          className="po-icon-btn"
          onClick={refresh}
          disabled={busy}
          aria-label="Perbarui kurs USD"
          title="Perbarui kurs"
        >
          <i className={`bi ${busy ? 'bi-arrow-repeat spin' : 'bi-arrow-clockwise'}`} aria-hidden="true" />
        </button>
      </div>

      <div className="card-body">
        {error && <div className="alert alert-warning py-1 px-2 mb-2" style={{ fontSize: '0.72rem' }}>{error}</div>}

        <div className="d-flex align-items-baseline gap-2 flex-wrap">
          <p className="po-kurs-card-value mb-0">
            {formatNumber(kursNumber(kurs.kursTengahNum ?? kurs.kursTengah), 0)}
          </p>
          <span className={`po-kurs-delta ${trendClass}`.trim()}>
            <i className={`bi ${trendIcon}`} aria-hidden="true" />
            {kurs.selisih || '0'}
          </span>
        </div>

        <div className="po-kurs-meta">
          <span>
            Beli <strong className="mono">{formatNumber(kursNumber(kurs.kursBeliNum ?? kurs.kursBeli), 0)}</strong>
          </span>
          <span>
            Jual <strong className="mono">{formatNumber(kursNumber(kurs.kursJualNum ?? kurs.kursJual), 0)}</strong>
          </span>
          <span>Per {formatDate(kurs.tanggal)}</span>
        </div>

        {spark.length > 1 && (
          <div className="po-kurs-spark">
            <ResponsiveContainer>
              <AreaChart data={spark} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="kursSpark" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={sparkColor} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={sparkColor} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <YAxis hide domain={['dataMin - 20', 'dataMax + 20']} />
                <Area
                  type="monotone"
                  dataKey="nilai"
                  stroke={sparkColor}
                  strokeWidth={2}
                  fill="url(#kursSpark)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {kurs.warning && (
          <p className="po-text-muted mb-0 mt-2" style={{ fontSize: '0.68rem' }}>
            {kurs.warning}
          </p>
        )}
        {kurs.fromCache && !kurs.warning && (
          <p className="po-text-muted mb-0 mt-2" style={{ fontSize: '0.68rem' }}>
            Data cache — klik ikon segarkan untuk ambil terbaru.
          </p>
        )}
      </div>
    </div>
  );
}
