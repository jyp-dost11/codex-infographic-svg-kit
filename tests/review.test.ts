import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { validateSceneAndSvg } from "../src/validators/validate.js";
import { compileSceneToSvg } from "../src/svg/compile.js";
import { createReviewReport } from "../src/review/createReviewReport.js";
import { buildTestScene } from "./fixtures.js";

describe("review report", () => {
  it("creates an uncertain-field queue and semantic inspector", async () => {
    const scene = await buildTestScene();
    const validation = validateSceneAndSvg(scene, compileSceneToSvg(scene));
    const report = await createReviewReport({ scene, validation });

    expect(report.validationSummary.hardPass).toBe(true);
    expect(
      report.inspector.some((entry) => entry.id === "segmented-poll-chart"),
    ).toBe(true);
    expect(report.reviewQueue.map((item) => item.kind)).toContain(
      "uncertain-field",
    );
  });

  it("samples dominant colors from a PNG reference crop", async () => {
    const pngPath = path.join("outputs", "test-review", "sample.png");
    await mkdir(path.dirname(pngPath), { recursive: true });
    const png = new PNG({ width: 2, height: 1 });
    png.data.set([255, 0, 0, 255, 0, 0, 255, 255]);
    await writeFile(pngPath, PNG.sync.write(png));

    const scene = await buildTestScene();
    const validation = validateSceneAndSvg(scene, compileSceneToSvg(scene));
    const report = await createReviewReport({
      scene,
      validation,
      referenceCropPath: pngPath,
    });

    expect(
      report.imageProfile?.dominantColors.map((sample) => sample.hex),
    ).toEqual(expect.arrayContaining(["#ff0000", "#0000ff"]));
  });
});
