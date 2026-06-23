import path from "node:path";
import {
  SemanticSceneSchema,
  ValidationReportSchema,
} from "../domain/schemas.js";
import { readJson, writeJson } from "../io/json.js";
import { createReviewReport } from "./createReviewReport.js";
import { writeReviewHtml } from "./renderReviewHtml.js";

export async function writeReviewArtifacts(input: {
  scenePath: string;
  validationPath: string;
  referenceCropPath?: string;
  previewPath?: string;
  visualDiffPath?: string;
  outDir: string;
}): Promise<void> {
  const scene = SemanticSceneSchema.parse(await readJson(input.scenePath));
  const validation = ValidationReportSchema.parse(
    await readJson(input.validationPath),
  );
  const report = await createReviewReport({
    scene,
    validation,
    referenceCropPath: input.referenceCropPath,
    previewPath: input.previewPath,
    visualDiffPath: input.visualDiffPath,
  });

  const reportPath = path.join(input.outDir, "review.json");
  const htmlPath = path.join(input.outDir, "index.html");
  await writeJson(reportPath, report);
  await writeReviewHtml({
    report,
    scene,
    validation,
    outPath: htmlPath,
  });
}
