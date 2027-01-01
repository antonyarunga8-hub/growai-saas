// Makes every logo file from assets/brand/shapes.json. Usage: node scripts/brand.mjs   Rules and colours: docs/BRAND.md
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";
const { mark, wordmark, logoBox, headline, headlineWidth } = JSON.parse(readFileSync("assets/brand/shapes.json", "utf8"));
const VIOLET = "#7C3AED", LILAC = "#A78BFA", INK = "#111116", SNOW = "#FAFAFC", NIGHT = "#0C0C0F", PAPER = "#F9F9FB", WHITE = "#FFFFFF";

const symbol = (c) => `<path d="${mark.ring}" fill="none" stroke="${c}" stroke-width="${mark.stroke}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${mark.dot.cx}" cy="${mark.dot.cy}" r="${mark.dot.r}" fill="${c}"/>`;
const logo = (m, w) => `${symbol(m)}<path d="${wordmark}" fill="${w}"/>`;
const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img" aria-label="GrowAI">${body}</svg>\n`;
const LOGO = logoBox.join(" "), MARK = "4 4 56 56";
/** The symbol on a violet tile. `fill` is how much of the tile it takes; the platforms cut their own corners. */
const tile = (radius, fill = 0.66) => `<rect width="64" height="64" rx="${radius}" fill="${VIOLET}"/><g transform="translate(32 32) scale(${(fill * 64) / 49}) translate(-32 -32)">${symbol(WHITE)}</g>`;
const at = (x, y, width, body) => `<g transform="translate(${x} ${y}) scale(${width / logoBox[2]}) translate(${-logoBox[0]} ${-logoBox[1]})">${body}</g>`;

const write = (file, data) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, data); console.log(file); };
async function raster(source, width, file, { height, background, jpeg } = {}) {
  let image = sharp(Buffer.from(source), { density: 1200, limitInputPixels: false }).resize({ width, height });
  if (background) image = image.flatten({ background });
  write(file, await (jpeg ? image.jpeg({ quality: 92, chromaSubsampling: "4:4:4" }) : image.png({ compressionLevel: 9 })).toBuffer());
}

// --- Official artwork ---
const B = "assets/brand", variants = { light: [VIOLET, INK], dark: [LILAC, SNOW], black: ["#000000", "#000000"], white: [WHITE, WHITE] };
for (const [name, [m, w]] of Object.entries(variants)) {
  write(`${B}/svg/growai-logo-${name}.svg`, svg(LOGO, logo(m, w)));
  write(`${B}/svg/growai-symbol-${name}.svg`, svg(MARK, symbol(m)));
  await raster(svg(LOGO, logo(m, w)), 1600, `${B}/png/growai-logo-${name}.png`);
  await raster(svg(MARK, symbol(m)), 1024, `${B}/png/growai-symbol-${name}.png`);
}
write(`${B}/svg/growai-app-icon.svg`, svg("0 0 64 64", tile(14.4)));
await raster(svg("0 0 64 64", tile(14.4)), 1024, `${B}/png/growai-app-icon.png`);
await raster(svg("0 0 64 64", tile(0, 0.54)), 1024, `${B}/png/growai-avatar.png`); // most sites cut it to a circle

// --- Preview and sharing pictures ---
const panel = (x, y, bg, body) => `<rect x="${x}" y="${y}" width="1200" height="675" fill="${bg}"/>${body}`;
await raster(svg("0 0 2400 1350", panel(0, 0, PAPER, at(250, 251, 700, logo(VIOLET, INK))) + panel(1200, 0, NIGHT, at(1450, 251, 700, logo(LILAC, SNOW)))
  + panel(0, 675, WHITE, `<g transform="translate(170 842) scale(5.3)">${tile(14.4)}</g><g transform="translate(690 842) scale(5.3)">${symbol("#000000")}</g>`) + panel(1200, 675, VIOLET, at(1450, 926, 700, logo(WHITE, WHITE)))), 2400, `${B}/jpg/growai-logo-preview.jpg`, { jpeg: true });
const share = (w, h) => svg(`0 0 ${w} ${h}`, `<rect width="${w}" height="${h}" fill="${NIGHT}"/>${at(100, h / 2 - 115, 440, logo(LILAC, SNOW))}<g transform="translate(100 ${h / 2 + 60}) scale(${(w - 200) / headlineWidth})"><path d="${headline}" fill="${SNOW}" transform="translate(0 -4)"/></g>`);
await raster(share(1200, 630), 1200, "src/app/opengraph-image.png");
await raster(share(1280, 640), 1280, `${B}/png/growai-github-social-preview.png`);

// --- Web app ---
write("src/app/icon.svg", svg("0 0 64 64", tile(14.4, 0.7)));
await raster(svg("0 0 64 64", tile(0)), 180, "src/app/apple-icon.png"); // Apple rounds the corners itself
for (const size of [192, 512]) await raster(svg("0 0 64 64", tile(14.4)), size, `public/icons/icon-${size}.png`);
await raster(svg("0 0 64 64", tile(0, 0.52)), 512, "public/icons/maskable-512.png"); // Android keeps the middle four fifths
await raster(svg(MARK, symbol(WHITE)), 96, "public/icons/badge-96.png"); // Android's status bar uses its outline only
const frames = await Promise.all([16, 32, 48].map((s) => sharp(Buffer.from(svg("0 0 64 64", tile(14.4, 0.74))), { density: 1200 }).resize(s).png().toBuffer()));
const head = Buffer.alloc(6 + 16 * frames.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(frames.length, 4);
frames.reduce((offset, png, i) => { const p = 6 + 16 * i, s = [16, 32, 48][i]; head[p] = s; head[p + 1] = s; head.writeUInt16LE(1, p + 4); head.writeUInt16LE(32, p + 6); head.writeUInt32LE(png.length, p + 8); head.writeUInt32LE(offset, p + 12); return offset + png.length; }, head.length);
write("src/app/favicon.ico", Buffer.concat([head, ...frames]));

// --- Phone apps: tool/platforms.sh makes each platform's sizes from these ---
const A = "growai_app/brand", padded = (box, c) => svg(box, symbol(c)), wide = "-17 -17 98 98"; // the launcher may cut a circle from the middle two thirds
await raster(svg("0 0 64 64", tile(0)), 1024, `${A}/icon.png`);
await raster(padded(wide, WHITE), 1024, `${A}/foreground.png`);
await raster(padded("-5 -5 74 74", LILAC), 1024, `${A}/icon-ios-dark.png`);
await raster(padded("-5 -5 74 74", WHITE), 1024, `${A}/icon-ios-tinted.png`, { background: "#000000" });
await raster(padded(MARK, VIOLET), 512, `${A}/splash.png`);
await raster(padded(MARK, LILAC), 512, `${A}/splash-dark.png`);
const word = svg(`68.5 7.5 ${logoBox[2] + 7.5 - 68.5} 49`, `<path d="${wordmark}" fill="${WHITE}"/>`);
for (const n of [1, 2, 3, 4]) await raster(word, 76 * n, `${A}/${n === 1 ? "" : `${n}.0x/`}wordmark.png`); // tinted by the app
const [r, d] = [mark.ring, mark.dot];
write(`${A}/ic_stat_growai.xml`, `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="64" android:viewportHeight="64">
    <path android:pathData="${r}" android:strokeColor="#FFFFFFFF" android:strokeWidth="${mark.stroke}" android:strokeLineCap="round" android:strokeLineJoin="round" />
    <path android:pathData="M${d.cx - d.r} ${d.cy}a${d.r} ${d.r} 0 1 0 ${2 * d.r} 0a${d.r} ${d.r} 0 1 0 ${-2 * d.r} 0Z" android:fillColor="#FFFFFFFF" />
</vector>
`);
await raster(svg("0 0 64 64", tile(0)), 512, "growai_app/store/play-icon.png");
await raster(svg("0 0 1024 500", `<rect width="1024" height="500" fill="${VIOLET}"/>${at(232, 162, 560, logo(WHITE, WHITE))}`), 1024, "growai_app/store/play-feature.png", { background: VIOLET });
