import { useEffect, useMemo, useState } from "react";
import { fetchVehicles, getCachedVehicles, mileageValue, priceValue, titleOf, type Vehicle } from "../../lib/vehicles";
import CarCard from "./ReactCarCard";
import "./inventory.scss";

type Sort = "featured" | "price-asc" | "price-desc" | "year-desc" | "miles-asc";

interface Props {
  /** Show at most this many vehicles (homepage preview). */
  limit?: number;
  /** Show search / filter / sort controls. */
  controls?: boolean;
  /** Pre-rendered vehicles from build time for instant 0ms first paint. */
  initialVehicles?: Vehicle[];
}

const PHONE = "tel:+18656877100";

export function InventoryCards({ limit, controls = false, initialVehicles }: Props) {
  const seed = initialVehicles && initialVehicles.length > 0 ? initialVehicles : null;
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => seed ?? []);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(() => (seed ? "ready" : "loading"));
  const [search, setSearch] = useState("");
  const [make, setMake] = useState("");
  const [sort, setSort] = useState<Sort>("featured");

  const load = (background = false) => {
    if (!background) setStatus("loading");
    fetchVehicles()
      .then((list) => {
        setVehicles(list);
        setStatus("ready");
      })
      .catch((err) => {
        console.error("Inventory failed to load", err);
        if (!background) setStatus("error");
      });
  };
  useEffect(() => {
    const cached = getCachedVehicles();
    if (cached && cached.length > 0) {
      setVehicles(cached);
      setStatus("ready");
      load(true);
    } else {
      load(Boolean(seed));
    }
  }, []);

  const makes = useMemo(
    () => Array.from(new Set(vehicles.map((v) => String(v.make || "").trim().toUpperCase()).filter(Boolean))).sort(),
    [vehicles]
  );

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = vehicles.filter((v) => {
      if (make && String(v.make || "").trim().toUpperCase() !== make) return false;
      if (!q) return true;
      return [titleOf(v), v.color, v.stockNumber].join(" ").toLowerCase().includes(q);
    });
    const num = (n: number | undefined, fallback: number) => (n === undefined ? fallback : n);
    const by: Record<Sort, ((a: Vehicle, b: Vehicle) => number) | null> = {
      featured: null,
      "price-asc": (a, b) => num(priceValue(a.cost), Infinity) - num(priceValue(b.cost), Infinity),
      "price-desc": (a, b) => num(priceValue(b.cost), -Infinity) - num(priceValue(a.cost), -Infinity),
      "year-desc": (a, b) => (parseInt(b.year) || 0) - (parseInt(a.year) || 0),
      "miles-asc": (a, b) => num(mileageValue(a.mileage), Infinity) - num(mileageValue(b.mileage), Infinity),
    };
    if (by[sort]) list = [...list].sort(by[sort]!);
    return limit ? list.slice(0, limit) : list;
  }, [vehicles, search, make, sort, limit]);

  const filtered = Boolean(search || make);

  return (
    <div className="inventory">
      {controls && (
        <form className="inventory__controls" role="search" onSubmit={(e) => e.preventDefault()}>
          <div className="field">
            <label htmlFor="inv-search">Search</label>
            <input
              id="inv-search"
              className="input"
              type="search"
              placeholder="Make, model, year or color"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="inv-make">Make</label>
            <select id="inv-make" className="input" value={make} onChange={(e) => setMake(e.target.value)}>
              <option value="">All makes</option>
              {makes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="inv-sort">Sort by</label>
            <select id="inv-sort" className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="featured">Featured</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="year-desc">Year: newest first</option>
              <option value="miles-asc">Mileage: lowest first</option>
            </select>
          </div>
        </form>
      )}

      <p className="inventory__count" aria-live="polite">
        {status === "loading" && "Loading current inventory…"}
        {status === "ready" &&
          (controls
            ? `${shown.length} vehicle${shown.length === 1 ? "" : "s"}${filtered ? " match your search" : " available"}`
            : "")}
      </p>

      {status === "loading" && (
        <div className="inventory__grid" aria-hidden="true">
          {Array.from({ length: limit ? Math.min(limit, 8) : 8 }).map((_, i) => (
            <div className="car-card car-card--skeleton" key={i}>
              <div className="car-card__media" />
              <div className="car-card__body">
                <span className="sk sk--title" />
                <span className="sk sk--line" />
                <span className="sk sk--btn" />
              </div>
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <div className="inventory__state">
          <h3>We couldn't load the inventory right now</h3>
          <p>Please try again, or call us and we'll tell you what's on the lot today.</p>
          <div className="btn-row" style={{ justifyContent: "center" }}>
            <button className="btn btn--navy" type="button" onClick={() => load(false)}>
              Try again
            </button>
            <a className="btn btn--outline" href={PHONE}>
              Call (865) 687-7100
            </a>
          </div>
        </div>
      )}

      {status === "ready" && shown.length === 0 && (
        <div className="inventory__state">
          <h3>{filtered ? "No vehicles match your search" : "New inventory is on the way"}</h3>
          <p>
            {filtered
              ? "Try a different make or search term, or call us. We get new vehicles in regularly."
              : "Call us to hear about vehicles arriving soon."}
          </p>
          <div className="btn-row" style={{ justifyContent: "center" }}>
            {filtered && (
              <button
                className="btn btn--navy"
                type="button"
                onClick={() => {
                  setSearch("");
                  setMake("");
                }}
              >
                Clear filters
              </button>
            )}
            <a className="btn btn--outline" href={PHONE}>
              Call (865) 687-7100
            </a>
          </div>
        </div>
      )}

      {status === "ready" && shown.length > 0 && (
        <div className="inventory__grid">
          {shown.map((v, i) => (
            <CarCard key={`${v.slug}-${i}`} vehicle={v} eager={i < 4} />
          ))}
        </div>
      )}
    </div>
  );
}

export default InventoryCards;
