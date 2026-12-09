// Single source of truth for dealership facts (name, address, phone, hours, links).
// Every page, the header/footer and the structured data read from here so the
// business entity stays consistent for search engines and AI answer engines.
// Only put verified facts in this file.

export const site = {
  name: "Cherokee Auto Sales",
  legalName: "Cherokee Auto Sales TN",
  url: "https://cherokeeautosalestn.com",
  foundingYear: "1973", // from the dealership's own "Est. 1973" artwork (public/images/teaser.png)
  phone: {
    display: "(865) 687-7100",
    href: "tel:+18656877100",
    e164: "+1-865-687-7100",
  },
  address: {
    street: "3423 North Broadway St",
    city: "Knoxville",
    region: "TN",
    postalCode: "37917",
    country: "US",
    oneLine: "3423 North Broadway St, Knoxville, TN 37917",
  },
  geo: { latitude: 36.0032478, longitude: -83.9269679 },
  // Matches the hours published in the footer and llms.txt.
  hours: [
    { days: "Monday – Friday", short: "Mon–Fri", time: "9:00 AM – 6:00 PM" },
    { days: "Saturday", short: "Sat", time: "9:00 AM – 3:00 PM" },
    { days: "Sunday", short: "Sun", time: "Closed" },
  ],
  hoursSchema: [
    { dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:00", closes: "18:00" },
    { dayOfWeek: ["Saturday"], opens: "09:00", closes: "15:00" },
  ],
  links: {
    apply: "https://cherokeeautosalestn.neoverify.com/quick_credit",
    quickLead: "https://cherokeeautosalestn.neoverify.com/quick_lead",
    payment: "https://cherokeeautosales.paymycar.com/login",
    appointment: "https://calendly.com/cherokeeautosales/30min",
    directions: "https://maps.app.goo.gl/6fcjt2xbFEEW9UBm9",
    mapsSearch: "https://www.google.com/maps/?q=3423%20North%20Broadway,Knoxville,TN,37917",
    review: "https://g.page/r/CSvr_BPpNqMEEBM/review",
    mapEmbed:
      "https://www.google.com/maps/embed/v1/place?key=AIzaSyA1Kn5Q5FatDiBjhEvkmjUVbudRQGH-OGA&q=3423%20North%20Broadway,Knoxville,TN,37917",
  },
  social: [
    { name: "Facebook", href: "https://www.facebook.com/cherokeeautosales/" },
    { name: "Instagram", href: "https://www.instagram.com/cherokeeautosales/" },
    { name: "YouTube", href: "https://www.youtube.com/@cherokeeautosales5096" },
    { name: "TikTok", href: "https://www.tiktok.com/@cherokeeautosalestn" },
  ],
  // Areas listed on the existing local landing pages.
  areaServed: ["Knoxville", "Fountain City", "Powell", "Halls Crossroads", "Maryville", "Alcoa", "Oak Ridge", "Clinton"],
} as const;

export const nav = [
  { label: "Inventory", href: "/used-cars-knoxville" },
  {
    label: "Financing",
    href: "/buy-here-pay-here",
    children: [
      { label: "Buy Here Pay Here Financing", href: "/buy-here-pay-here", note: "How in-house financing works" },
      { label: "Buy Here Pay Here Knoxville TN", href: "/buy-here-pay-here-knoxville-tn", note: "Local in-house auto loans" },
      { label: "Bad Credit Car Loans", href: "/bad-credit-car-loans-knoxville", note: "No credit, low credit, bankruptcy" },
      { label: "Get Pre-Qualified", href: "/#get-qualified", note: "Short online form" },
    ],
  },
  { label: "Sell Your Car", href: "/sell-here" },
  { label: "Why Cherokee", href: "/#why-cherokee" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/#location" },
] as const;

/** AutoDealer entity used by every page (referenced by @id from page-level schema). */
export function dealerSchema() {
  return {
    "@type": "AutoDealer",
    "@id": `${site.url}/#dealership`,
    name: site.name,
    alternateName: site.legalName,
    url: `${site.url}/`,
    logo: `${site.url}/images/logo.png`,
    image: [`${site.url}/images/opt/og-cherokee-auto-sales.jpg`, `${site.url}/images/warranty.jpg`],
    telephone: site.phone.e164,
    foundingDate: site.foundingYear,
    knowsLanguage: ["en", "es"],
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street,
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      postalCode: site.address.postalCode,
      addressCountry: site.address.country,
    },
    geo: { "@type": "GeoCoordinates", ...site.geo },
    hasMap: site.links.mapsSearch,
    openingHoursSpecification: site.hoursSchema.map((h) => ({ "@type": "OpeningHoursSpecification", ...h })),
    areaServed: site.areaServed.map((name) => ({ "@type": "City", name })),
    sameAs: site.social.map((s) => s.href),
  };
}
