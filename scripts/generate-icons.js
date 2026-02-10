import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(".");
const iconsDir = path.join(root, "icons");

const svgForSize = (size) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="100%" height="100%" fill="#151518"/>
  <circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.34}" fill="#1f1f24"/>
  <path d="M ${size * 0.28} ${size * 0.55} L ${size * 0.44} ${size * 0.70} L ${size * 0.72} ${size * 0.36}"
        fill="none" stroke="#f3f1ed" stroke-width="${size * 0.08}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`.trim();

const writeIcon = async (size, filename) => {
  const svg = svgForSize(size);
  const outPath = path.join(iconsDir, filename);
  await sharp(Buffer.from(svg)).png().toFile(outPath);
};

const run = async () => {
  fs.mkdirSync(iconsDir, { recursive: true });
  await writeIcon(192, "icon-192.png");
  await writeIcon(512, "icon-512.png");
  console.log("Icons generated in /icons");
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
