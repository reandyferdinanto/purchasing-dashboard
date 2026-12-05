import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { formatNumber, formatRupiah, formatRupiahShort } from '../../lib/format.js';
import { chartPalette } from '../../lib/tokens.js';

/**
 * Grafik nilai PO per bulan.
 *
 * Memakai recharts (sudah jadi dependency) alih-alih ApexCharts seperti
 * template aslinya, supaya dashboard hanya bergantung pada satu library
 * grafik. Varian `area` dipilih karena paling dekat dengan visual
 * "Sales statistics" di dashboard3.
 */

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div className="po-chart-tip">
      <p className="po-chart-tip-title">{label}</p>
      <p className="mb-0">
        Nilai: <strong className="mono">{formatRupiah(point.nilai)}</strong>
      </p>
      <p className="mb-0">
        Jumlah PO: <strong className="mono">{formatNumber(point.jumlahPo)}</strong>
      </p>
    </div>
  );
}

export default function MonthlyChart({ data, height = 260 }) {
  const { isDark } = useTheme();
  const [metric, setMetric] = useState('nilai');

  const axisColor = chartPalette(isDark).axis;
  const gridColor = chartPalette(isDark).grid;
  const primary = chartPalette(isDark).accentStrong;

  const series = useMemo(() => data || [], [data]);

  const total = series.reduce((acc, d) => acc + Number(d[metric] || 0), 0);

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
        <div>
          <span className="po-stat-label mb-1">Akumulasi tahun ini</span>
          <p className="po-stat-value mb-0">
            {metric === 'nilai' ? formatRupiahShort(total) : `${formatNumber(total)} PO`}
          </p>
        </div>

        <div className="po-seg" role="group" aria-label="Metrik grafik">
          <button
            type="button"
            className={metric === 'nilai' ? 'is-active' : ''}
            aria-pressed={metric === 'nilai'}
            onClick={() => setMetric('nilai')}
          >
            Nilai
          </button>
          <button
            type="button"
            className={metric === 'jumlahPo' ? 'is-active' : ''}
            aria-pressed={metric === 'jumlahPo'}
            onClick={() => setMetric('jumlahPo')}
          >
            Jumlah PO
          </button>
        </div>
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer>
          <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="poAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={primary} stopOpacity={0.42} />
                <stop offset="100%" stopColor={primary} stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />

            <XAxis
              dataKey="label"
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
            />

            <YAxis
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={58}
              tickFormatter={(v) => (metric === 'nilai' ? formatRupiahShort(v).replace('Rp ', '') : formatNumber(v))}
            />

            <Tooltip content={<ChartTooltip />} cursor={{ stroke: primary, strokeDasharray: '4 4' }} />

            <Area
              /* `linear` menghubungkan titik bulan dengan garis lurus. Dengan
                 `monotone`, kurva melengkung melewati nol pada bulan yang
                 nilainya 0 dan grafik sempat turun di bawah sumbu. */
              type="linear"
              dataKey={metric}
              stroke={primary}
              strokeWidth={2}
              fill="url(#poAreaFill)"
              activeDot={{ r: 4, strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
