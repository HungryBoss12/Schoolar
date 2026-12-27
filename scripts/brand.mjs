// npm run brand — regenerate static assets with Playwright's bundled Chromium.
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { colors, ribbon, small, viewBox } from "../app/brand/ribbon.mjs";

const { forest, moss, lime, mist } = colors;
const asset = (file, data) =>
  writeFile(new URL("../public/" + file, import.meta.url), data);
function svg(mark, fill, size, extra = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${extra}<path fill="${fill}" d="${mark.pages}"/><path fill="${lime}" d="${mark.peers}"/></svg>`;
}
const gradient = `<defs><linearGradient id="ribbon" x2="0" y2="100%"><stop stop-color="${moss}"/><stop offset="1" stop-color="${forest}"/></linearGradient></defs>`;
await asset(
  "favicon.svg",
  svg(
    small,
    forest,
    32,
    "<style>@media(prefers-color-scheme:dark){path:first-of-type{fill:white}}</style>",
  ),
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  async function render(width, height, background, body) {
    await page.setViewportSize({ width, height });
    await page.setContent(
      `<!doctype html><style>body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:${background}}</style>${body}`,
    );
    await page.evaluate(() => document.fonts.ready);
    return page.screenshot({ omitBackground: true });
  }
  for (const size of [180, 192, 512]) {
    await asset(
      size === 180 ? "apple-touch-icon.png" : `icon-${size}.png`,
      await render(
        size,
        size,
        forest,
        svg(ribbon, "white", Math.round(size * 0.72)),
      ),
    );
  }
  // ICO directory with two PNG payloads at their native pixel sizes.
  const header = Buffer.alloc(38);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(2, 4);
  const parts = [header];
  let offset = header.length;
  for (const [i, size] of [16, 32].entries()) {
    const png = await render(
      size,
      size,
      "transparent",
      svg(size === 16 ? small : ribbon, forest, size),
    );
    const entry = 6 + 16 * i;
    header[entry] = header[entry + 1] = size;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    parts.push(png);
    offset += png.length;
  }
  await asset("favicon.ico", Buffer.concat(parts));
  const font = await readFile(
    "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
    "base64",
  );
  await asset(
    "og-image.png",
    await render(
      1200,
      630,
      mist,
      `
    <style>@font-face{font-family:DM;src:url(data:font/woff2;base64,${font});font-weight:100 1000}
    body{font:600 126px/1 DM;color:${forest};gap:.55em;letter-spacing:-.025em}
    svg{width:148px}</style>
    ${svg(ribbon, "url(#ribbon)", 217, gradient)}Schoolar`,
    ),
  );
} finally {
  await browser.close();
}
