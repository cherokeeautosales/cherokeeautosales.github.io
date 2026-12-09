import { useState, type ImgHTMLAttributes } from "react";
import { sizedImage, sizedSrcSet } from "../../lib/vehicles";

interface Props extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet"> {
  /** Original Firebase Storage URL. */
  src: string;
  /** Default width served; also the base of the srcset. */
  width: number;
  /** Extra widths for high-density / larger screens. */
  widths?: number[];
}

/** Resized vehicle photo that falls back to the original file if the resizer fails. */
export default function VehicleImg({ src, width, widths, onError, ...rest }: Props) {
  const [failed, setFailed] = useState(false);
  return (
    <img
      {...rest}
      src={failed ? src : sizedImage(src, width)}
      srcSet={failed ? undefined : sizedSrcSet(src, widths ?? [width])}
      onError={(e) => {
        if (!failed) setFailed(true);
        onError?.(e);
      }}
    />
  );
}
