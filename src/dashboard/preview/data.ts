// Sample vehicles for the dashboard preview. Not real inventory.
const img = (name: string) => `/images/opt/${name}`;

export const sampleVehicles: Record<string, any> = {
  PREVIEW0000000001: {
    stockNumber: "P101", year: "2016", make: "Toyota", model: "Camry LE",
    vin: "PREVIEW0000000001", mileage: "118,400", color: "Silver", cost: "8990",
    date: "2026-12-03", link: "",
    images: [img("family-sedan-1024.webp"), "/images/2.jpg"],
    filePaths: ["preview/a.webp", "preview/b.jpg"], primaryImageIndex: 0, order: 0,
  },
  PREVIEW0000000002: {
    stockNumber: "P102", year: "2014", make: "Honda", model: "Fit EX",
    vin: "PREVIEW0000000002", mileage: "131,050", color: "Blue", cost: "6990",
    date: "2026-11-28", link: "",
    images: [img("family-hatchback-1024.webp")],
    filePaths: ["preview/c.webp"], primaryImageIndex: 0, order: 1,
  },
  PREVIEW0000000003: {
    stockNumber: "P103", year: "2017", make: "Ford", model: "Escape SE 4WD",
    vin: "PREVIEW0000000003", mileage: "107,900", color: "Black", cost: "10990",
    date: "2026-11-18", link: "",
    images: ["/images/3.jpg", "/images/4.jpg", "/images/5.jpg"],
    filePaths: ["preview/d.jpg", "preview/e.jpg", "preview/f.jpg"], primaryImageIndex: 0, order: 2,
  },
  PREVIEW0000000004: {
    stockNumber: "", year: "2013", make: "Chevrolet", model: "Silverado 1500",
    vin: "PREVIEW0000000004", mileage: "165,300", color: "White", cost: "9490",
    date: "2026-12-01", link: "",
    images: [], filePaths: [], primaryImageIndex: 0, order: 3,
  },
  PREVIEW0000000005: {
    stockNumber: "P105", year: "2015", make: "Toyota", model: "Corolla S",
    vin: "PREVIEW0000000005", mileage: "124,200", color: "Gray", cost: "7990",
    date: "2026-10-14", link: "",
    images: [img("family-sedan-1024.webp")],
    filePaths: ["preview/g.webp"], primaryImageIndex: 0, order: 4,
  },
  PREVIEW0000000006: {
    stockNumber: "P106", year: "2018", make: "Nissan", model: "Altima 2.5 S",
    vin: "PREVIEW0000000006", mileage: "98,600", color: "Red", cost: "",
    date: "2026-12-05", link: "",
    images: ["/images/2.jpg"],
    filePaths: ["preview/h.jpg"], primaryImageIndex: 0, order: 5,
  },
  PREVIEW0000000007: {
    stockNumber: "P107", year: "2015", make: "Honda", model: "CR-V LX",
    vin: "PREVIEW0000000007", mileage: "112,800", color: "White", cost: "11490",
    date: "2026-10-22", link: "",
    images: ["/images/3.jpg", "/images/5.jpg"],
    filePaths: ["preview/i.jpg", "preview/j.jpg"], primaryImageIndex: 0, order: 6,
  },
  PREVIEW0000000008: {
    stockNumber: "P108", year: "2012", make: "Ford", model: "Focus SE",
    vin: "PREVIEW0000000008", mileage: "149,500", color: "Silver", cost: "4990",
    date: "2026-09-19", link: "",
    images: [img("family-hatchback-1024.webp")],
    filePaths: ["preview/k.webp"], primaryImageIndex: 0, order: 7,
  },
};

// Sample blog posts for the dashboard preview. Not real content.
export const samplePosts: Record<string, any> = {
  "post-sample-draft": {
    slug: "sample-draft-post",
    title: "Sample draft post",
    metaTitle: "",
    description: "A draft written in the dashboard preview. It is not on the website.",
    body: "## A heading\n\nSome **bold** text, a [link](/used-cars-knoxville) and a list:\n\n- First point\n- Second point\n",
    cover: "/images/opt/family-sedan-1024.webp",
    coverPath: "",
    coverAlt: "A family in a silver sedan",
    pubDate: "2026-12-06",
    status: "draft",
    updatedAt: "2026-12-05T15:00:00.000Z",
  },
  "post-sample-live": {
    slug: "sample-published-post",
    title: "Sample published post",
    metaTitle: "",
    description: "A published post in the dashboard preview.",
    body: "Intro paragraph.\n\n## Section\n\n| Item | Note |\n| --- | --- |\n| One | Example |\n",
    cover: "",
    coverPath: "",
    coverAlt: "",
    pubDate: "2026-11-20",
    status: "published",
    updatedAt: "2026-11-20T15:00:00.000Z",
  },
};
