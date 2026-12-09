import { useEffect, useState } from "react";

// React version of the NeoVerify pre-qualification iframe (used inside the vehicle detail island).
// The static pages use components/ui/LeadForm.astro, which behaves the same way.
const ORIGIN = "https://cherokeeautosalestn.neoverify.com";
const BASE = `${ORIGIN}/quick_lead`;
const PARAMS = ["utm_medium", "utm_source", "utm_campaign", "utm_term", "gclid", "gbraid", "wbraid"];

declare global {
  interface Window {
    dataLayer?: any[];
    __neoLeadListener?: boolean;
  }
}

export default function QuickLead({ height = 640 }: { height?: number }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    const current = new URLSearchParams(window.location.search);
    const forward = new URLSearchParams();
    PARAMS.forEach((p) => current.has(p) && forward.set(p, current.get(p) || ""));
    setSrc(forward.toString() ? `${BASE}?${forward}` : BASE);

    if (window.__neoLeadListener) return;
    window.__neoLeadListener = true;
    window.addEventListener("message", (event: MessageEvent) => {
      if (event.origin !== ORIGIN || typeof event.data !== "string") return;
      if (/neoLeadSubmitted/.test(event.data)) {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: "neoApplicationSubmitted" });
      }
    });
  }, []);

  return (
    <div style={{ position: "relative", width: "100%", height }}>
      {src && (
        <iframe
          title="Get pre-qualified: Cherokee Auto Sales application form"
          src={src}
          loading="lazy"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
        />
      )}
    </div>
  );
}
