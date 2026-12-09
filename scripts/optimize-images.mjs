// Generates responsive WebP copies of the site's large photos into public/images/opt/.
// Originals are kept untouched (they are still referenced by structured data and old links).
// Run after adding or replacing a photo:  node scripts/optimize-images.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const src = path.resolve("public/images");
const out = path.join(src, "opt");

// [source file, output base name, widths, quality]
const jobs = [
  ["happyguy.jpg", "hero-happy-driver", [640, 1024, 1600, 2000], 72],
  ["2.jpg", "family-hatchback", [640, 1024], 72],
  ["4.jpg", "family-sedan", [640, 1024], 72],
  ["financingreq.jpg", "financing-requirements", [480, 900], 78],
  ["warranty.jpg", "service-contract", [480, 900], 78],
  ["referral.jpg", "referral-program", [480, 900], 78],
  ["teaser.png", "knoxville-since-1973", [470], 80],
];

await mkdir(out, { recursive: true });

for (const [file, name, widths, quality] of jobs) {
  for (const width of widths) {
    const target = path.join(out, `${name}-${width}.webp`);
    const info = await sharp(path.join(src, file))
      .resize({ width, withoutEnlargement: true })
      .webp({ quality, effort: 6 })
      .toFile(target);
    console.log(`${path.relative(src, target)}  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
  }
}

// Blog card covers, cropped to 16:9 (used by src/components/pieces/PostCard.astro).
const covers = [
  ["blog/bhph/cherokee.jpg", "blog-buy-here-pay-here"],
  ["blog/oil/engine.jpg", "blog-oil-change"],
];
for (const [file, name] of covers) {
  for (const width of [640, 960]) {
    const target = path.join(out, `${name}-${width}.webp`);
    const info = await sharp(path.join(src, file))
      .resize(width, Math.round((width * 9) / 16), { fit: "cover", position: "attention", withoutEnlargement: false })
      .webp({ quality: 74, effort: 6 })
      .toFile(target);
    console.log(`${path.relative(src, target)}  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
  }
}

// Article cover banners. Full-size originals live in assets/blog/ (outside public/, so they are
// not deployed); each gets responsive 16:9 WebP sizes plus a 1200px JPEG for social sharing.
// To add one: drop "<article-slug>.png|jpg" into assets/blog/ and set `cover` in the post's front matter.
const { readdir } = await import("node:fs/promises");
const coverSrc = path.resolve("assets/blog");
for (const file of await readdir(coverSrc)) {
  const slug = file.replace(/\.(png|jpe?g|webp)$/i, "");
  const input = path.join(coverSrc, file);
  for (const width of [640, 960, 1320]) {
    const target = path.join(out, `blog-${slug}-${width}.webp`);
    const info = await sharp(input)
      .resize(width, Math.round((width * 9) / 16), { fit: "cover", position: "centre" })
      .webp({ quality: 76, effort: 6 })
      .toFile(target);
    console.log(`${path.relative(src, target)}  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
  }
  await sharp(input)
    .resize(1200, 675, { fit: "cover", position: "centre" })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(path.join(out, `blog-${slug}-1200.jpg`));
}

// Social share image (1200x630) used for Open Graph / Twitter cards.
const og = path.join(out, "og-cherokee-auto-sales.jpg");
await sharp(path.join(src, "happyguy.jpg"))
  .resize(1200, 630, { fit: "cover", position: "attention" })
  .jpeg({ quality: 80, mozjpeg: true })
  .toFile(og);
console.log(path.relative(src, og));
