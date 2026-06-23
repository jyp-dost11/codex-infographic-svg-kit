import fs from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import type { Crop } from "../domain/schemas.js";
import { createVisualDiff, type VisualDiffMetrics } from "../visual/diff.js";

export interface RenderResult {
  referenceCropPath: string;
  previewPath: string;
  visualDiffPath: string;
  visualDiff: VisualDiffMetrics;
}

export async function renderArtifacts(input: {
  svg: string;
  imagePath: string;
  crop: Crop;
  outDir: string;
}): Promise<RenderResult> {
  await mkdir(input.outDir, { recursive: true });
  const referenceCropPath = path.join(input.outDir, "reference-crop.png");
  const previewPath = path.join(input.outDir, "preview.png");
  const visualDiffPath = path.join(input.outDir, "visual-diff.png");
  const executablePath = findChromiumExecutable();

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--disable-gpu", "--no-first-run"],
  });
  try {
    const page = await browser.newPage({
      viewport: {
        width: Math.round(input.crop.width),
        height: Math.round(input.crop.height),
      },
      deviceScaleFactor: 1,
    });

    await page.setContent(svgHtml(input.svg), { waitUntil: "load" });
    await page.screenshot({ path: previewPath, omitBackground: false });

    const imageData = await readFile(input.imagePath);
    const dataUrl = `data:image/jpeg;base64,${imageData.toString("base64")}`;
    await page.setContent(cropHtml(dataUrl, input.crop), { waitUntil: "load" });
    const cropElement = page.locator("#crop");
    await cropElement.screenshot({
      path: referenceCropPath,
      omitBackground: false,
    });
  } finally {
    await browser.close();
  }

  const visualDiff = await createVisualDiff({
    referencePath: referenceCropPath,
    candidatePath: previewPath,
    diffPath: visualDiffPath,
  });

  return {
    referenceCropPath,
    previewPath,
    visualDiffPath,
    visualDiff,
  };
}

function findChromiumExecutable(): string {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ].filter(Boolean) as string[];

  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error(
      "No Chromium-compatible browser found. Set CHROME_PATH to enable SVG render verification.",
    );
  }
  return found;
}

function svgHtml(svg: string): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: white; }
      svg { display: block; width: 100vw; height: 100vh; }
    </style>
  </head>
  <body>${svg}</body>
</html>`;
}

function cropHtml(dataUrl: string, crop: Crop): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; width: ${crop.width}px; height: ${crop.height}px; overflow: hidden; background: white; }
      #crop { position: relative; width: ${crop.width}px; height: ${crop.height}px; overflow: hidden; }
      img { position: absolute; left: -${crop.x}px; top: -${crop.y}px; width: auto; height: auto; max-width: none; }
    </style>
  </head>
  <body>
    <div id="crop"><img alt="" src="${dataUrl}" /></div>
  </body>
</html>`;
}
