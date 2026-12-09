import { detailUrl, formatMiles, formatMoney, primaryImage, sizedImage, titleOf, type Vehicle } from "../../lib/vehicles";
import VehicleImg from "./VehicleImg";

interface Props {
  vehicle: Vehicle;
  /** First few cards load eagerly; the rest lazy-load. */
  eager?: boolean;
}

export default function CarCard({ vehicle, eager = false }: Props) {
  const title = titleOf(vehicle);
  const price = formatMoney(vehicle.cost);
  const img = primaryImage(vehicle);
  const href = detailUrl(vehicle);

  return (
    <article className="car-card">
      <a className="car-card__media" href={href} tabIndex={-1} aria-hidden="true">
        {img ? (
          <>
            {/* Tiny 48px copy, blurred, fills the letterbox around the photo. */}
            <img className="car-card__blur" src={sizedImage(img, 48)} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
            <VehicleImg
              className="car-card__img"
              src={img}
              width={480}
              widths={[320, 480, 720, 960]}
              sizes="(min-width: 1280px) 300px, (min-width: 1024px) 24vw, (min-width: 640px) 48vw, 100vw"
              alt=""
              loading={eager ? "eager" : "lazy"}
              fetchPriority={eager ? "high" : "auto"}
              decoding="async"
            />
          </>
        ) : (
          <span className="car-card__noimg">Photo coming soon</span>
        )}
        <span className="car-card__badge">Buy Here Pay Here</span>
      </a>
      <div className="car-card__body">
        <h3 className="car-card__title">
          <a href={href}>{title}</a>
        </h3>
        <ul className="car-card__specs" aria-label="Key details">
          {vehicle.mileage ? <li>{formatMiles(vehicle.mileage)}</li> : null}
          {vehicle.color ? <li className="is-cap">{String(vehicle.color).trim().toLowerCase()}</li> : null}
          {vehicle.stockNumber ? <li>Stock #{vehicle.stockNumber}</li> : null}
        </ul>
        <div className="car-card__footer">
          <div className="car-card__price">
            <small>{price ? "Price" : "Pricing"}</small>
            {price || "Call for price"}
          </div>
          <a className="btn btn--primary btn--sm" href={href} aria-label={`Start purchase: ${title}`}>
            Start Purchase
          </a>
        </div>
      </div>
    </article>
  );
}
