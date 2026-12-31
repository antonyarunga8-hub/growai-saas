// Draws the app icon, splash mark and store graphics from the same mark as the website's icon.
// Usage: node scripts/brand.mjs
import sharp from "sharp";
const mark = (color, width = 3.4) => `<path d="M22 11.5A8 8 0 1 0 24 17h-7" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const svg = (body, box = "0 0 32 32") => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`);
const png = (source, w, h, file) => sharp(source, { density: 2400 }).resize(w, h).png().toFile(file).then(() => console.log(file));
// Adaptive icons are cropped to a circle that keeps the middle two thirds, so that layer has a margin.
await png(svg(`<rect width="32" height="32" fill="#7c3aed"/>${mark("#fff")}`), 1024, 1024, "growai_app/brand/icon.png");
await png(svg(mark("#fff"), "-10 -10 52 52"), 1024, 1024, "growai_app/brand/foreground.png");
await png(svg(mark("#7c3aed")), 512, 512, "growai_app/brand/splash.png");
await png(svg(`<rect width="32" height="32" fill="#7c3aed"/>${mark("#fff")}`), 512, 512, "growai_app/store/play-icon.png");
await sharp({ create: { width: 1024, height: 500, channels: 3, background: "#7c3aed" } }).composite([{ input: await sharp(svg(mark("#fff")), { density: 2400 }).resize(300, 300).png().toBuffer(), gravity: "centre" }]).png().toFile("growai_app/store/play-feature.png");
