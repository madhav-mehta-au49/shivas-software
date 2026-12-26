"use client";

export interface Point {
  label: string;
  value: number;
}

// ---------------- Line / area chart ----------------
export function LineChart({
  data,
  color = "#0d9488",
  height = 220,
  money = true,
}: {
  data: Point[];
  color?: string;
  height?: number;
  money?: boolean;
}) {
  const W = 720;
  const H = height;
  const padL = 52;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  if (data.length === 0) {
    return <div className="chart-empty">Data nahi hai</div>;
  }

  const max = Math.max(1, ...data.map((d) => d.value));
  const niceMax = niceCeil(max);
  const min = Math.min(0, ...data.map((d) => d.value));
  const niceMin = min < 0 ? -niceCeil(-min) : 0;
  const n = data.length;
  const x = (i: number) => padL + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => padT + innerH - ((v - niceMin) / (niceMax - niceMin)) * innerH;

  const pts = data.map((d, i) => `${x(i)},${y(d.value)}`).join(" ");
  const areaPath =
    `M ${x(0)},${y(0)} ` +
    data.map((d, i) => `L ${x(i)},${y(d.value)}`).join(" ") +
    ` L ${x(n - 1)},${y(0)} Z`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="lc-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      {gridLines.map((g, i) => {
        const value = niceMin + g * (niceMax - niceMin);
        const gy = y(value);
        return (
          <g key={i}>
            <line x1={padL} y1={gy} x2={W - padR} y2={gy} stroke="#e5e7eb" strokeWidth="1" />
            <text x={padL - 8} y={gy + 3} textAnchor="end" className="chart-axis">
              {money ? compact(value) : Math.round(value)}
            </text>
          </g>
        );
      })}

      <path d={areaPath} fill="url(#lc-area)" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />

      {data.map((d, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(d.value)} r="3.5" fill="#fff" stroke={color} strokeWidth="2" />
          {(n <= 12 || i % Math.ceil(n / 8) === 0) && (
            <text x={x(i)} y={H - 12} textAnchor="middle" className="chart-axis">
              {d.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

// ---------------- Donut chart ----------------
export function DonutChart({
  data,
  centerLabel = "Total",
}: {
  data: { label: string; value: number; color: string }[];
  centerLabel?: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 70;
  const C = 2 * Math.PI * R;
  const size = 200;
  const cx = size / 2;
  const cy = size / 2;

  let offset = 0;
  const segments = data
    .filter((d) => d.value > 0)
    .map((d) => {
      const frac = total > 0 ? d.value / total : 0;
      const len = frac * C;
      const seg = { ...d, len, offset };
      offset += len;
      return seg;
    });

  return (
    <div className="donut-wrap">
      <svg viewBox={`0 0 ${size} ${size}`} className="donut-svg">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#eef1f4" strokeWidth="22" />
        {segments.map((s, i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={R}
            fill="none"
            stroke={s.color}
            strokeWidth="22"
            strokeDasharray={`${s.len} ${C - s.len}`}
            strokeDashoffset={-s.offset}
            transform={`rotate(-90 ${cx} ${cy})`}
            strokeLinecap="butt"
          />
        ))}
        <text x={cx} y={cy - 4} textAnchor="middle" className="donut-total">
          {compact(total)}
        </text>
        <text x={cx} y={cy + 16} textAnchor="middle" className="donut-sub">
          {centerLabel}
        </text>
      </svg>
      <ul className="donut-legend">
        {data.map((d, i) => (
          <li key={i}>
            <span className="dot" style={{ background: d.color }} />
            <span className="legend-label">{d.label}</span>
            <span className="legend-val">
              {total > 0 ? Math.round((d.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------- helpers ----------------
function niceCeil(v: number): number {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function compact(n: number): string {
  if (n >= 10000000) return (n / 10000000).toFixed(1) + "Cr";
  if (n >= 100000) return (n / 100000).toFixed(1) + "L";
  if (n >= 1000) return (n / 1000).toFixed(1) + "k";
  return String(Math.round(n));
}