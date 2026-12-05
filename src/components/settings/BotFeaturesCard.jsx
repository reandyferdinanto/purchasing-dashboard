import { useCallback, useEffect, useState } from 'react';
import Card from '../ui/Card.jsx';
import { EmptyState, ErrorState, LoadingState } from '../ui/States.jsx';
import { toast } from '../ui/Confirm.js';
import { errorText, getBotFeatures, setBotFeature } from '../../services/api.js';

/**
 * Saklar fitur bot.
 *
 * Setiap fitur punya on/off yang langsung tersimpan di server (tanpa restart).
 * Perintah atau alur media yang fiturnya mati akan dibalas bot dengan pesan
 * "fitur dinonaktifkan", bukan diabaikan diam-diam.
 */
export default function BotFeaturesCard() {
  const [features, setFeatures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyKey, setBusyKey] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getBotFeatures();
      setFeatures(res?.features || []);
    } catch (err) {
      setError(errorText(err, 'Gagal memuat daftar fitur.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (feature) => {
    const next = !feature.enabled;
    setBusyKey(feature.key);
    // Perubahan optimistis supaya saklar tidak terasa "lambat"; dikembalikan
    // bila server menolak.
    setFeatures((prev) => prev.map((f) => (f.key === feature.key ? { ...f, enabled: next } : f)));
    try {
      const res = await setBotFeature(feature.key, next);
      if (Array.isArray(res?.featureList)) setFeatures(res.featureList);
      toast(`${feature.label} ${next ? 'diaktifkan' : 'dinonaktifkan'}`, 'success');
    } catch (err) {
      setFeatures((prev) => prev.map((f) => (f.key === feature.key ? { ...f, enabled: !next } : f)));
      toast(errorText(err, 'Gagal menyimpan fitur.'), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const activeCount = features.filter((f) => f.enabled).length;

  return (
    <Card
      title="Fitur Bot"
      subtitle={
        loading || error ? 'Mengatur perintah dan alur yang aktif' : `${activeCount} dari ${features.length} fitur aktif`
      }
    >
      {loading ? (
        <LoadingState message="Memuat fitur…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : features.length === 0 ? (
        <EmptyState
          icon="bi-toggles"
          title="Belum ada fitur"
          message="Server belum mengirim daftar fitur. Muat ulang halaman atau hubungi admin."
          action={
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={load}>
              Muat ulang
            </button>
          }
        />
      ) : (
        <div>
          {features.map((feature) => {
            const busy = busyKey === feature.key;
            return (
              <div key={feature.key} className="po-feature-row">
                <div className="po-feature-text">
                  <p className="po-feature-label mb-0">{feature.label}</p>
                  <p className="po-feature-desc mb-0">{feature.description}</p>
                </div>
                <div className="form-check form-switch po-feature-switch mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    role="switch"
                    id={`bot-feature-${feature.key}`}
                    checked={feature.enabled}
                    disabled={busy}
                    onChange={() => toggle(feature)}
                    aria-label={`${feature.enabled ? 'Nonaktifkan' : 'Aktifkan'} ${feature.label}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
