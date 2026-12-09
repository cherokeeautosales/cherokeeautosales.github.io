import { useCallback, useEffect, useMemo, useState } from "react";
import VehicleImg from "./VehicleImg";
import { fetchVehicleById, formatMiles, formatMoney, titleOf, type Vehicle } from "../../lib/vehicles";
import QuickLead from "./QuickLead";
import "./inventory.scss";

const PHONE_HREF = "tel:+18656877100";
const PHONE = "(865) 687-7100";
const APPLY = "https://cherokeeautosalestn.neoverify.com/quick_credit";

/** Vehicle detail. Static-site friendly: the vehicle is read from the URL hash (/vehicle#<stock-or-slug>). */
export default function VehicleDetail() {
  const [routeId, setRouteId] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error" | "none">("loading");
  const [active, setActive] = useState(0);

  useEffect(() => {
    const read = () => setRouteId(decodeURIComponent(window.location.hash.replace(/^#/, "")));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  useEffect(() => {
    if (routeId === null) return;
    if (!routeId) {
      setStatus("none");
      return;
    }
    let alive = true;
    setStatus("loading");
    fetchVehicleById(routeId)
      .then((v) => {
        if (!alive) return;
        setVehicle(v);
        setActive(v?.primaryImageIndex ?? 0);
        setStatus(v ? "ready" : "missing");
      })
      .catch((err) => {
        console.error("Vehicle failed to load", err);
        if (alive) setStatus("error");
      });
    return () => {
      alive = false;
    };
  }, [routeId]);

  const images = useMemo(() => (vehicle ? (vehicle.images.length ? vehicle.images : vehicle.image ? [vehicle.image] : []) : []), [vehicle]);
  const title = vehicle ? titleOf(vehicle) : "";
  const price = vehicle ? formatMoney(vehicle.cost) : undefined;

  // Reflect the vehicle in the tab title and description for sharing and history.
  useEffect(() => {
    if (!vehicle) return;
    document.title = `${title} for Sale in Knoxville, TN | Cherokee Auto Sales`;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", `${title}${price ? ` for ${price}` : ""} at Cherokee Auto Sales, 3423 North Broadway, Knoxville, TN. Buy Here Pay Here in-house financing available.`);
  }, [vehicle, title, price]);

  const go = useCallback(
    (d: number) => setActive((i) => (images.length ? (i + d + images.length) % images.length : 0)),
    [images.length]
  );

  if (status === "loading") {
    return (
      <div className="vd-state" role="status">
        <div className="vd-spinner" />
        <p>Loading vehicle details…</p>
      </div>
    );
  }

  if (status !== "ready" || !vehicle) {
    const copy = {
      none: ["Choose a vehicle", "Browse our current inventory to see vehicle details."],
      missing: ["This vehicle is no longer listed", "It may have just sold. Take a look at what's on the lot now or give us a call."],
      error: ["We couldn't load this vehicle", "Please check your connection and try again, or call us for details."],
    }[status as "none" | "missing" | "error"];
    return (
      <div className="vd-state">
        <h1>{copy[0]}</h1>
        <p>{copy[1]}</p>
        <div className="btn-row">
          <a className="btn btn--primary" href="/used-cars-knoxville">
            View Inventory
          </a>
          <a className="btn btn--outline" href={PHONE_HREF}>
            Call {PHONE}
          </a>
        </div>
      </div>
    );
  }

  const specs: [string, string | undefined][] = [
    ["Year", vehicle.year],
    ["Make", vehicle.make && String(vehicle.make).toLowerCase()],
    ["Model", vehicle.model && String(vehicle.model).toLowerCase()],
    ["Mileage", vehicle.mileage ? formatMiles(vehicle.mileage) : undefined],
    ["Color", vehicle.color && String(vehicle.color).toLowerCase()],
    ["Stock #", vehicle.stockNumber],
    ["VIN", vehicle.vin],
  ];

  return (
    <div className="vd">
      <div>
        <a className="vd__back" href="/used-cars-knoxville">
          ← Back to inventory
        </a>
        <h1 className="vd__title">{title}</h1>

        <div
          className="vd__stage"
          tabIndex={images.length > 1 ? 0 : -1}
          aria-roledescription="carousel"
          aria-label={`${title} photos`}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") go(-1);
            if (e.key === "ArrowRight") go(1);
          }}
        >
          {images[active] ? (
            <VehicleImg
              key={images[active]}
              src={images[active]}
              width={1200}
              widths={[640, 960, 1200, 1600]}
              sizes="(min-width: 1024px) 760px, 100vw"
              alt={`${title}, photo ${active + 1} of ${images.length}`}
              fetchPriority="high"
              decoding="async"
            />
          ) : (
            <div className="vd__noimg">Photos coming soon</div>
          )}
          {images.length > 1 && (
            <>
              <button className="vd__nav vd__nav--prev" type="button" onClick={() => go(-1)} aria-label="Previous photo">
                ‹
              </button>
              <button className="vd__nav vd__nav--next" type="button" onClick={() => go(1)} aria-label="Next photo">
                ›
              </button>
              <span className="vd__counter" aria-live="polite">
                {active + 1} / {images.length}
              </span>
            </>
          )}
        </div>

        {images.length > 1 && (
          <div className="vd__thumbs">
            {images.map((src, i) => (
              <button
                key={src + i}
                type="button"
                className={i === active ? "is-active" : ""}
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === active}
              >
                <VehicleImg src={src} width={160} widths={[160, 320]} sizes="96px" alt="" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
        )}

        <dl className="vd__specs">
          {specs.map(([label, value]) =>
            value ? (
              <div key={label}>
                <dt>{label}</dt>
                <dd style={label === "VIN" || label === "Stock #" ? { textTransform: "uppercase" } : undefined}>{value}</dd>
              </div>
            ) : null
          )}
        </dl>
      </div>

      <aside className="vd__panel">
        <div className="vd__price-card">
          <small>{price ? "Price" : "Pricing"}</small>
          <div className="vd__price">{price || "Call for price"}</div>
          <p>Buy Here Pay Here in-house financing. 12-month / 12,000-mile vehicle service contract available for an additional fee, plus 2 free oil changes.</p>
          <div className="btn-row">
            <a className="btn btn--primary btn--lg" href={PHONE_HREF}>
              Schedule a Test Drive
            </a>
            <a className="btn btn--ghost-light" href={APPLY} target="_blank" rel="noopener">
              Apply for Financing
            </a>
          </div>
        </div>
        <div className="vd__lead">
          <h2>Get pre-approved now</h2>
          <QuickLead />
        </div>
      </aside>
    </div>
  );
}
