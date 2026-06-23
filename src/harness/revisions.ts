import path from "node:path";
import type {
  RevisionRecord,
  SemanticScene,
  ValidationReport,
} from "../domain/schemas.js";
import { RevisionsSchema, SemanticSceneSchema } from "../domain/schemas.js";
import { readJson, writeJson, writeText } from "../io/json.js";
import { applyPatchOperations } from "../patches/applyPatch.js";
import { renderArtifacts } from "../render/playwright.js";
import { compileSceneToSvg } from "../svg/compile.js";
import { createTemplateSchema } from "../template/templateSchema.js";
import { validateSceneAndSvg } from "../validators/validate.js";

export async function writeReconstructionArtifacts(input: {
  scene: SemanticScene;
  outDir: string;
  render: boolean;
}): Promise<ValidationReport> {
  const svg = compileSceneToSvg(input.scene);
  const report = validateSceneAndSvg(input.scene, svg);
  const scenePath = path.join(input.outDir, "scene.json");
  const svgPath = path.join(input.outDir, "semantic.svg");
  const validationPath = path.join(input.outDir, "validation.json");

  await writeJson(scenePath, input.scene);
  await writeText(svgPath, `${svg}\n`);
  await writeJson(
    path.join(input.outDir, "template.schema.json"),
    createTemplateSchema(input.scene),
  );

  let previewPath: string | undefined;
  let score: number | undefined;
  if (input.render && input.scene.source.crop) {
    const renderResult = await renderArtifacts({
      svg,
      imagePath: path.resolve(input.scene.source.imagePath),
      crop: input.scene.source.crop,
      outDir: input.outDir,
    });
    report.metrics.visualDiff = renderResult.visualDiff;
    previewPath = renderResult.previewPath;
    score = 1 - renderResult.visualDiff.mismatchRatio;
  }

  await writeJson(validationPath, report);
  const revisions: RevisionRecord[] = [
    {
      revision: 1,
      scenePath,
      svgPath,
      validationPath,
      ...(previewPath ? { previewPath } : {}),
      hardPass: report.hardPass,
      ...(typeof score === "number" ? { score } : {}),
      accepted: report.hardPass,
      reason: report.hardPass
        ? "Initial deterministic reconstruction accepted."
        : "Initial reconstruction failed hard validation.",
    },
  ];
  await writeJson(path.join(input.outDir, "revisions.json"), revisions);
  return report;
}

export async function writePatchedArtifacts(input: {
  scenePath: string;
  patchPath: string;
  outDir: string;
  render: boolean;
}): Promise<{ accepted: boolean; validation: ValidationReport }> {
  const parentScene = SemanticSceneSchema.parse(
    await readJson(input.scenePath),
  );
  const patch = await readJson(input.patchPath);
  const candidateScene = applyPatchOperations(parentScene, patch);
  const candidateSvg = compileSceneToSvg(candidateScene);
  const candidateValidation = validateSceneAndSvg(candidateScene, candidateSvg);

  const sourceRevisions = await loadRevisions(path.dirname(input.scenePath));
  const nextRevision =
    Math.max(0, ...sourceRevisions.map((record) => record.revision)) + 1;
  const parentRevision = Math.max(
    1,
    ...sourceRevisions.map((record) => record.revision),
  );
  const accepted = candidateValidation.hardPass;
  const sceneToWrite = accepted ? candidateScene : parentScene;
  const svgToWrite = accepted ? candidateSvg : compileSceneToSvg(parentScene);
  const validationToWrite = accepted
    ? candidateValidation
    : validateSceneAndSvg(parentScene, svgToWrite);

  const sceneOut = path.join(input.outDir, "scene.json");
  const svgOut = path.join(input.outDir, "semantic.svg");
  const validationOut = path.join(input.outDir, "validation.json");
  await writeJson(sceneOut, sceneToWrite);
  await writeText(svgOut, `${svgToWrite}\n`);
  await writeJson(
    path.join(input.outDir, "template.schema.json"),
    createTemplateSchema(sceneToWrite),
  );
  if (!accepted) {
    await writeJson(
      path.join(input.outDir, "rejected-validation.json"),
      candidateValidation,
    );
  }

  let previewPath: string | undefined;
  let score: number | undefined;
  if (input.render && sceneToWrite.source.crop) {
    const renderResult = await renderArtifacts({
      svg: svgToWrite,
      imagePath: path.resolve(sceneToWrite.source.imagePath),
      crop: sceneToWrite.source.crop,
      outDir: input.outDir,
    });
    validationToWrite.metrics.visualDiff = renderResult.visualDiff;
    previewPath = renderResult.previewPath;
    score = 1 - renderResult.visualDiff.mismatchRatio;
  }
  await writeJson(validationOut, validationToWrite);

  const revisions: RevisionRecord[] = [
    ...sourceRevisions,
    {
      revision: nextRevision,
      parentRevision,
      scenePath: sceneOut,
      svgPath: svgOut,
      validationPath: accepted
        ? validationOut
        : path.join(input.outDir, "rejected-validation.json"),
      ...(previewPath ? { previewPath } : {}),
      hardPass: candidateValidation.hardPass,
      ...(typeof score === "number" ? { score } : {}),
      accepted,
      reason: accepted
        ? "Typed patch accepted after validation."
        : "Typed patch failed hard validation; previous valid scene retained.",
    },
  ];
  await writeJson(path.join(input.outDir, "revisions.json"), revisions);

  return {
    accepted,
    validation: accepted ? candidateValidation : candidateValidation,
  };
}

async function loadRevisions(dir: string): Promise<RevisionRecord[]> {
  try {
    return RevisionsSchema.parse(
      await readJson(path.join(dir, "revisions.json")),
    );
  } catch {
    return [];
  }
}
