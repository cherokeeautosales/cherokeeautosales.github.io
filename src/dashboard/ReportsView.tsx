import React, { useMemo, useState } from "react";
import { FaFileDownload, FaPen, FaPrint } from "react-icons/fa";
import type { CarProps } from "./CarCard";
import { DonutChart, Meter, RankList } from "./charts";
import { imagesOf, milesOf, parseDate, priceOf, titleOf, usd } from "./vehicleUtils";

interface ReportsViewProps {
  vehicles: CarProps[];
  postCounts: { total: number; published: number; drafts: number; scheduled: number };
  onExportCsv: () => void;
  onExportJson: () => void;
  onEditVehicle: (vin: string) => void;
}

type RangeFilter = "all" | "30d" | "90d" | "ytd";

export default function ReportsView({
  vehicles,
  postCounts,
  onExportCsv,
  onExportJson,
  onEditVehicle,
}: ReportsViewProps) {
  const [range, setRange] = useState<RangeFilter>("all");

  const filtered = useMemo(() => {
    if (range === "all") return vehicles;
    const now = new Date();
    const cutoff =
      range === "30d"
        ? new Date(now.getTime() - 30 * 864e5)
        : range === "90d"
        ? new Date(now.getTime() - 90 * 864e5)
        : new Date(now.getFullYear(), 0, 1);
    return vehicles.filter((v) => {
      const d = parseDate(v.date);
      return d && d >= cutoff;
    });
  }, [vehicles, range]);

  const metrics = useMemo(() => {
    const priced = filtered.filter((v) => priceOf(v.cost) > 0);
    const totalValue = priced.reduce((sum, v) => sum + priceOf(v.cost), 0);
    const avgPrice = priced.length ? Math.round(totalValue / priced.length) : 0;

    const milesList = filtered.map((v) => milesOf(v.mileage)).filter((m): m is number => m !== null);
    const avgMileage = milesList.length
      ? Math.round(milesList.reduce((a, b) => a + b, 0) / milesList.length)
      : 0;

    const withPhotos = filtered.filter((v) => imagesOf(v).length > 0).length;
    const withStock = filtered.filter((v) => !!v.stockNumber?.trim()).length;

    // Make valuation breakdown
    const makeMap = new Map<string, { count: number; value: number }>();
    filtered.forEach((v) => {
      const m = (v.make || "Unknown").trim() || "Unknown";
      const prev = makeMap.get(m) ?? { count: 0, value: 0 };
      makeMap.set(m, { count: prev.count + 1, value: prev.value + priceOf(v.cost) });
    });
    const byMake = [...makeMap.entries()]
      .sort((a, b) => b[1].value - a[1].value || b[1].count - a[1].count);

    // Price tiers
    const tiers = [
      { label: "Under $6,000", value: 0 },
      { label: "$6,000 – $8,999", value: 0 },
      { label: "$9,000 – $11,999", value: 0 },
      { label: "$12,000+", value: 0 },
      { label: "No price set", value: 0 },
    ];
    filtered.forEach((v) => {
      const p = priceOf(v.cost);
      if (!p) tiers[4].value++;
      else if (p < 6000) tiers[0].value++;
      else if (p < 9000) tiers[1].value++;
      else if (p < 12000) tiers[2].value++;
      else tiers[3].value++;
    });

    // Incomplete records
    const incomplete = filtered
      .map((v) => {
        const missing: string[] = [];
        if (imagesOf(v).length === 0) missing.push("Photo");
        if (!priceOf(v.cost)) missing.push("Price");
        if (!v.stockNumber?.trim()) missing.push("Stock #");
        if (milesOf(v.mileage) === null) missing.push("Mileage");
        return { vehicle: v, missing };
      })
      .filter((x) => x.missing.length > 0);

    return {
      totalValue,
      avgPrice,
      avgMileage,
      pricedCount: priced.length,
      withPhotos,
      withStock,
      byMake,
      tiers,
      incomplete,
    };
  }, [filtered]);

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <h1>Reports & Export</h1>
          <p className="page__sub">
            Live inventory valuation, listing completeness, and content summary from Firestore records.
          </p>
        </div>
        <div className="page__actions no-print">
          <div className="seg" role="group" aria-label="Date range">
            {([
              ["all", "All time"],
              ["ytd", "YTD"],
              ["90d", "90d"],
              ["30d", "30d"],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className="seg-btn"
                aria-pressed={range === k}
                onClick={() => setRange(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--outline btn--sm" onClick={onExportCsv} disabled={!vehicles.length}>
            <FaFileDownload aria-hidden="true" /> Export CSV
          </button>
          <button type="button" className="btn btn--outline btn--sm" onClick={onExportJson} disabled={!vehicles.length}>
            <FaFileDownload aria-hidden="true" /> Backup JSON
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => window.print()}>
            <FaPrint aria-hidden="true" /> Print report
          </button>
        </div>
      </div>

      <section className="kpi-grid" aria-label="Report summary metrics">
        <article className="kpi">
          <div className="kpi__top">
            <h2>Vehicles in range</h2>
          </div>
          <strong className="kpi__num">{filtered.length}</strong>
          <p className="kpi__sub">{metrics.pricedCount} with a published price</p>
        </article>
        <article className="kpi">
          <div className="kpi__top">
            <h2>Total inventory value</h2>
          </div>
          <strong className="kpi__num">{usd(metrics.totalValue)}</strong>
          <p className="kpi__sub">Sum of priced vehicles</p>
        </article>
        <article className="kpi">
          <div className="kpi__top">
            <h2>Average asking price</h2>
          </div>
          <strong className="kpi__num">{metrics.avgPrice ? usd(metrics.avgPrice) : "—"}</strong>
          <p className="kpi__sub">
            Avg mileage: {metrics.avgMileage ? `${metrics.avgMileage.toLocaleString()} mi` : "—"}
          </p>
        </article>
        <article className="kpi">
          <div className="kpi__top">
            <h2>Blog articles</h2>
          </div>
          <strong className="kpi__num">{postCounts.total}</strong>
          <p className="kpi__sub">
            {postCounts.published} live · {postCounts.drafts} drafts · {postCounts.scheduled} scheduled
          </p>
        </article>
      </section>

      <div className="grid-2">
        <DonutChart
          title="Price tier distribution"
          sub="Breakdown of active listings by price bracket"
          data={metrics.tiers}
          unit="vehicles"
          centerLabel="vehicles"
        />
        <RankList
          title="Inventory count by make"
          sub="Top vehicle makes currently listed"
          data={metrics.byMake.slice(0, 8).map(([make, info]) => ({
            label: make,
            value: info.count,
            hint: info.value ? `${usd(info.value)} total` : undefined,
          }))}
          unit="vehicles"
        />
      </div>

      <div className="grid-2">
        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>Listing quality score</h2>
              <p className="chart-card__sub">Percentage of vehicles with complete public fields</p>
            </div>
          </div>
          <div className="meters">
            <Meter
              label="Has at least 1 photo"
              value={metrics.withPhotos}
              total={filtered.length}
              note="Vehicles without photos display a fallback placeholder on the public site."
            />
            <Meter
              label="Has a valid asking price"
              value={metrics.pricedCount}
              total={filtered.length}
              note="Vehicles without a price display 'Call for price'."
            />
            <Meter
              label="Has a stock number"
              value={metrics.withStock}
              total={filtered.length}
              note="Stock numbers create clean, readable /vehicle#<stock> URLs."
            />
          </div>
        </section>

        <section className="panel">
          <div className="panel__head">
            <div>
              <h2>Valuation by make</h2>
              <p className="chart-card__sub">Combined list value across priced units</p>
            </div>
          </div>
          {metrics.byMake.length === 0 ? (
            <p className="chart-empty">No vehicles in selected range.</p>
          ) : (
            <table className="chart-table">
              <thead>
                <tr>
                  <th scope="col">Make</th>
                  <th scope="col" className="num">Units</th>
                  <th scope="col" className="num">Total Value</th>
                </tr>
              </thead>
              <tbody>
                {metrics.byMake.map(([make, info]) => (
                  <tr key={make}>
                    <th scope="row">{make}</th>
                    <td className="num">{info.count}</td>
                    <td className="num">{info.value ? usd(info.value) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>Data completeness audit</h2>
            <p className="chart-card__sub">
              {metrics.incomplete.length === 0
                ? "All vehicles in this range have complete photos, price, stock #, and mileage."
                : `${metrics.incomplete.length} vehicle(s) missing one or more recommended fields.`}
            </p>
          </div>
        </div>
        {metrics.incomplete.length > 0 && (
          <div className="table-scroll">
            <table className="vtable">
              <thead>
                <tr>
                  <th scope="col">Vehicle</th>
                  <th scope="col">VIN</th>
                  <th scope="col">Missing fields</th>
                  <th scope="col" className="col-actions no-print">Action</th>
                </tr>
              </thead>
              <tbody>
                {metrics.incomplete.map(({ vehicle, missing }) => (
                  <tr key={vehicle.vin} className="vrow">
                    <td><strong>{titleOf(vehicle)}</strong></td>
                    <td className="mono">{vehicle.vin}</td>
                    <td>
                      <div className="chips">
                        {missing.map((m) => (
                          <span key={m} className="tag tag--warn">{m}</span>
                        ))}
                      </div>
                    </td>
                    <td className="col-actions no-print">
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        onClick={() => onEditVehicle(vehicle.vin)}
                      >
                        <FaPen aria-hidden="true" /> Fix
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
