import { readFile } from "node:fs/promises";
import path from "node:path";
import type {
  ReviewReport,
  SemanticScene,
  ValidationReport,
} from "../domain/schemas.js";
import { writeText } from "../io/json.js";

export async function writeReviewHtml(input: {
  report: ReviewReport;
  scene: SemanticScene;
  validation: ValidationReport;
  outPath: string;
}): Promise<void> {
  const html = await renderReviewHtml(input);
  await writeText(input.outPath, html);
}

async function renderReviewHtml(input: {
  report: ReviewReport;
  scene: SemanticScene;
  validation: ValidationReport;
  outPath: string;
}): Promise<string> {
  const outDir = path.dirname(input.outPath);
  const reference = input.report.assets.referenceCropPath
    ? await imageDataUrl(input.report.assets.referenceCropPath)
    : "";
  const preview = input.report.assets.previewPath
    ? await imageDataUrl(input.report.assets.previewPath)
    : "";
  const diff = input.report.assets.visualDiffPath
    ? await imageDataUrl(input.report.assets.visualDiffPath)
    : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(input.scene.id)} review</title>
    <style>
      :root {
        color-scheme: light;
        font-family: Arial, Helvetica, sans-serif;
        background: #f5f6fa;
        color: #151923;
      }
      body { margin: 0; }
      header { padding: 20px 24px 12px; border-bottom: 1px solid #d9dde8; background: white; }
      h1 { margin: 0; font-size: 20px; }
      main { display: grid; grid-template-columns: minmax(360px, 1.4fr) minmax(320px, 0.8fr); gap: 18px; padding: 18px; }
      section { background: white; border: 1px solid #d9dde8; border-radius: 8px; padding: 14px; }
      h2 { margin: 0 0 10px; font-size: 15px; }
      .image-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
      figure { margin: 0; }
      figcaption { font-size: 12px; font-weight: 700; margin-bottom: 6px; color: #596070; }
      img { display: block; width: 100%; border: 1px solid #d9dde8; background: #eef1f7; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { padding: 7px 6px; border-bottom: 1px solid #eef0f5; text-align: left; vertical-align: top; }
      th { color: #596070; font-weight: 700; }
      .queue { display: grid; gap: 8px; }
      .item { border: 1px solid #dde2ec; border-left-width: 4px; border-radius: 6px; padding: 8px; }
      .error { border-left-color: #c93636; }
      .warning { border-left-color: #d88916; }
      .info { border-left-color: #3a72c2; }
      .swatches { display: flex; flex-wrap: wrap; gap: 8px; }
      .swatch { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; border: 1px solid #dde2ec; padding: 4px 6px; border-radius: 5px; }
      .chip { width: 18px; height: 18px; border: 1px solid #aab1c0; }
      @media (max-width: 1000px) {
        main { grid-template-columns: 1fr; }
        .image-grid { grid-template-columns: 1fr; }
      }
    </style>
  </head>
  <body>
    <header>
      <h1>${escapeHtml(input.scene.id)}</h1>
      <p>Hard pass: ${String(input.validation.hardPass)} · Review items: ${input.report.reviewQueue.length} · Output: ${escapeHtml(path.relative(process.cwd(), outDir))}</p>
    </header>
    <main>
      <div>
        <section>
          <h2>Visual Review</h2>
          <div class="image-grid">
            ${figure("Reference crop", reference)}
            ${figure("Semantic SVG preview", preview)}
            ${figure("Visual diff", diff)}
          </div>
        </section>
        <section>
          <h2>Semantic Element Inspector</h2>
          <table>
            <thead><tr><th>ID</th><th>Type</th><th>Role</th><th>Fact</th><th>Locked</th><th>BBox</th></tr></thead>
            <tbody>
              ${input.report.inspector
                .map(
                  (entry) =>
                    `<tr><td>${escapeHtml(entry.id)}</td><td>${entry.type}</td><td>${escapeHtml(entry.role ?? "")}</td><td>${escapeHtml(entry.factId ?? "")}</td><td>${String(entry.locked)}</td><td>${entry.bbox.x}, ${entry.bbox.y}, ${entry.bbox.width}, ${entry.bbox.height}</td></tr>`,
                )
                .join("\n")}
            </tbody>
          </table>
        </section>
      </div>
      <div>
        <section>
          <h2>Review Queue</h2>
          <div class="queue">
            ${input.report.reviewQueue
              .map(
                (item) =>
                  `<div class="item ${item.severity}"><strong>${escapeHtml(item.title)}</strong><br /><span>${escapeHtml(item.detail)}</span></div>`,
              )
              .join("\n")}
          </div>
        </section>
        <section>
          <h2>Reference Color Samples</h2>
          <div class="swatches">
            ${(input.report.imageProfile?.dominantColors ?? [])
              .map(
                (color) =>
                  `<span class="swatch"><span class="chip" style="background:${color.hex}"></span>${color.hex} ${(color.ratio * 100).toFixed(1)}%</span>`,
              )
              .join("\n")}
          </div>
        </section>
      </div>
    </main>
  </body>
</html>`;
}

function figure(label: string, dataUrl: string): string {
  if (!dataUrl) {
    return `<figure><figcaption>${escapeHtml(label)}</figcaption><div>No image supplied</div></figure>`;
  }
  return `<figure><figcaption>${escapeHtml(label)}</figcaption><img alt="${escapeHtml(label)}" src="${dataUrl}" /></figure>`;
}

async function imageDataUrl(filePath: string): Promise<string> {
  const raw = await readFile(filePath);
  return `data:image/png;base64,${raw.toString("base64")}`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
