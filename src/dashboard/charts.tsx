// Accessible, responsive data visualization components (Bar, Horizontal Rank, Donut, Meter).
// Every chart includes a "Table" toggle so data never relies on color or hover alone.
import React, { useId, useState } from "react";

export type Datum = { label: string; value: number; hint?: string; color?: string };

const fmt = (n: number) => n.toLocaleString("en-US");

const DONUT_PALETTE = [
  "#0f766e",
  "#2563eb",
  "#d97706",
  "#7c3aed",
  "#dc2626",
  "#0891b2",
];

function ChartFrame({
  title,
  sub,
  data,
  unit,
  children,
  actions,
}: {
  title: string;
  sub?: string;
  data: Datum[];
  unit: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  const total = data.reduce((n, d) => n + d.value, 0);

  return (
    <section className="chart-card" aria-labelledby={`${id}-t`}>
      <div className="chart-card__head">
        <div>
          <h2 id={`${id}-t`}>{title}</h2>
          {sub && <p className="chart-card__sub">{sub}</p>}
        </div>
        <div className="chart-card__tools">
          {actions}
          <button
            type="button"
            className="seg-btn"
            aria-pressed={asTable}
            onClick={() => setAsTable((v) => !v)}
            title={asTable ? "Show visual chart" : "Show numbers as a table"}
          >
            {asTable ? "Chart" : "Table"}
          </button>
        </div>
      </div>
      {total === 0 ? (
        <p className="chart-empty">No data available for this period.</p>
      ) : asTable ? (
        <table className="chart-table">
          <thead>
            <tr>
              <th scope="col">{title}</th>
              <th scope="col" className="num">
                {unit[0].toUpperCase() + unit.slice(1)}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <th scope="row">{d.label}</th>
                <td className="num">{fmt(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        children
      )}
    </section>
  );
}

/** Vertical bar chart with interactive tooltips and accessible table fallback. */
export function BarChart({
  title,
  sub,
  data,
  unit = "vehicles",
  actions,
}: {
  title: string;
  sub?: string;
  data: Datum[];
  unit?: string;
  actions?: React.ReactNode;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const peak = data.findIndex((d) => d.value === max);
  const summary = data.map((d) => `${d.label}: ${d.value}`).join(", ");
  const dense = data.length > 10;

  return (
    <ChartFrame title={title} sub={sub} data={data} unit={unit} actions={actions}>
      <div className="bars" role="img" aria-label={`${title}. ${summary}.`}>
        <div className="bars__grid" aria-hidden="true">
          {ticks
            .slice()
            .reverse()
            .map((t) => (
              <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>
                <em>{fmt(t)}</em>
              </span>
            ))}
        </div>
        <div
          className={`bars__plot${dense ? " is-dense" : ""}`}
          aria-hidden="true"
          onMouseLeave={() => setHover(null)}
        >
          {data.map((d, i) => {
            const show = hover === i || (hover === null && i === peak && d.value > 0);
            return (
              <div
                key={d.label}
                className={`bars__col${hover === i ? " is-hover" : ""}`}
                onMouseEnter={() => setHover(i)}
              >
                <div className="bars__track">
                  <div className="bars__bar" style={{ height: `${(d.value / top) * 100}%` }}>
                    {show && (
                      <span className="bars__val">
                        {fmt(d.value)}
                        {hover === i && d.hint ? <small>{d.hint}</small> : null}
                      </span>
                    )}
                  </div>
                </div>
                <span className="bars__label" title={d.label}>
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </ChartFrame>
  );
}

/** Ranked horizontal bars with name and count beside each bar. */
export function RankList({
  title,
  sub,
  data,
  unit = "vehicles",
  actions,
}: {
  title: string;
  sub?: string;
  data: Datum[];
  unit?: string;
  actions?: React.ReactNode;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ChartFrame title={title} sub={sub} data={data} unit={unit} actions={actions}>
      <ol className="rank">
        {data.map((d) => (
          <li key={d.label} title={d.hint}>
            <span className="rank__name">{d.label}</span>
            <span className="rank__track" aria-hidden="true">
              <span style={{ width: `${(d.value / max) * 100}%` }} />
            </span>
            <span className="rank__num">{fmt(d.value)}</span>
          </li>
        ))}
      </ol>
    </ChartFrame>
  );
}

/** Responsive SVG Donut chart with color-coded legend and table fallback. */
export function DonutChart({
  title,
  sub,
  data,
  unit = "items",
  centerLabel,
}: {
  title: string;
  sub?: string;
  data: Datum[];
  unit?: string;
  centerLabel?: string;
}) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const r = 56;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <ChartFrame title={title} sub={sub} data={data} unit={unit}>
      <div className="donut-wrap">
        <svg
          className="donut-svg"
          viewBox="0 0 152 152"
          role="img"
          aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}
        >
          <circle cx="76" cy="76" r={r} fill="none" stroke="var(--soft)" strokeWidth="20" />
          {data.map((d, idx) => {
            if (d.value <= 0 || total <= 0) return null;
            const len = (d.value / total) * c;
            const dash = `${len} ${c - len}`;
            const rot = (offset / total) * 360 - 90;
            offset += d.value;
            const color = d.color || DONUT_PALETTE[idx % DONUT_PALETTE.length];
            return (
              <circle
                key={d.label}
                cx="76"
                cy="76"
                r={r}
                fill="none"
                stroke={color}
                strokeWidth="20"
                strokeDasharray={dash}
                transform={`rotate(${rot} 76 76)`}
              />
            );
          })}
          <text
            x="76"
            y="72"
            textAnchor="middle"
            fill="var(--ink)"
            fontSize="22"
            fontWeight="800"
          >
            {fmt(total)}
          </text>
          <text
            x="76"
            y="92"
            textAnchor="middle"
            fill="var(--muted)"
            fontSize="11"
            fontWeight="600"
          >
            {centerLabel || unit}
          </text>
        </svg>
        <ul className="donut-legend">
          {data.map((d, idx) => {
            const pct = total ? Math.round((d.value / total) * 100) : 0;
            const color = d.color || DONUT_PALETTE[idx % DONUT_PALETTE.length];
            return (
              <li key={d.label}>
                <span className="donut-swatch" style={{ background: color }} aria-hidden="true" />
                <span>{d.label}</span>
                <strong>
                  {fmt(d.value)} <span className="muted small">({pct}%)</span>
                </strong>
              </li>
            );
          })}
        </ul>
      </div>
    </ChartFrame>
  );
}

/** Progress meter: "x of y" with accessible progressbar role. */
export function Meter({
  label,
  value,
  total,
  note,
}: {
  label: string;
  value: number;
  total: number;
  note?: string;
}) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="meter">
      <div className="meter__top">
        <span>{label}</span>
        <strong>
          {fmt(value)} <small>of {fmt(total)} ({pct}%)</small>
        </strong>
      </div>
      <div
        className="meter__track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${pct}%`}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      {note && <small className="meter__note">{note}</small>}
    </div>
  );
}

function niceStep(max: number) {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / mag;
  return Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag);
}
