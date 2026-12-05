import { useEffect, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { getKursUsd, refreshKursUsd, errorText } from '../../services/api.js';
import { formatNumber, kursNumber } from '../../lib/format.js';

/**
 * Kurs USD/IDR di header.
 *
 * Sebelumnya kurs tampil sebagai KPI card di halaman PO dan sebagai ticker di
 * header lama. Sesuai permintaan, kurs dipindah ke dashboard — ticker header
 * hanya akses cepat yang ringkas.
 */
export default function KursTicker({ data, onRefreshed }) {
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState(data);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (data) setLocal(data);
  }, [data]);

  const refresh = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await refreshKursUsd();
      const fresh = res?.data || res?.kursUsd || null;
      if (fresh) setLocal(fresh);
      else {
        const again = await getKursUsd(false);
        setLocal(again?.data || again?.kursUsd || null);
      }
      onRefreshed?.();
    } catch (err) {
      setError(errorText(err, 'Gagal memperbarui kurs'));
    } finally {
      setBusy(false);
    }
  };

  if (!local) {
    return (
      <div className="po-kurs" title="Kurs USD/IDR Bank Indonesia">
        <span className="po-kurs-label">USD</span>
        <span className="po-kurs-value">—</span>
      </div>
    );
  }

  const trend = local.trend;
  const trendIcon = trend === 'up' ? 'bi-arrow-up-right' : trend === 'down' ? 'bi-arrow-down-right' : 'bi-dash';
  const trendClass = trend === 'up' ? 'is-up' : trend === 'down' ? 'is-down' : '';

  return (
    <div
      className="po-kurs"
      title={error || `Kurs Tengah BI · ${local.tanggal || '—'}`}
      role="group"
      aria-label="Kurs USD Bank Indonesia"
    >
      <span className="po-kurs-label">USD/IDR</span>
      <span className="po-kurs-value">
        {formatNumber(kursNumber(local.kursTengahNum ?? local.kursTengah), 0)}
      </span>
      <i className={`bi ${trendIcon} po-kurs-trend ${trendClass}`.trim()} aria-hidden="true" />
      <button
        type="button"
        className="po-kurs-refresh"
        onClick={refresh}
        disabled={busy}
        aria-label="Perbarui kurs USD"
        title="Perbarui kurs"
      >
        <i className={`bi ${busy ? 'bi-arrow-repeat' : 'bi-arrow-clockwise'}`} aria-hidden="true" />
      </button>
    </div>
  );
}
