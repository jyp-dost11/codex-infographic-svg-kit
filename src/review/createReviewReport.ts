import type {
  ElementInspectorEntry,
  ReviewItem,
  ReviewReport,
  SemanticScene,
  ValidationReport,
} from "../domain/schemas.js";
import { analyzePngDominantColors } from "./imageProfile.js";

export async function createReviewReport(input: {
  scene: SemanticScene;
  validation: ValidationReport;
  referenceCropPath?: string;
  previewPath?: string;
  visualDiffPath?: string;
}): Promise<ReviewReport> {
  const dominantColors = input.referenceCropPath
    ? await analyzePngDominantColors(input.referenceCropPath)
    : [];
  const hardFailures = input.validation.checks.filter(
    (check) => check.severity === "hard" && check.status === "fail",
  );
  const softFailures = input.validation.checks.filter(
    (check) => check.severity === "soft" && check.status === "fail",
  );

  return {
    version: "1.0",
    sceneId: input.scene.id,
    generatedAt: new Date().toISOString(),
    assets: {
      referenceCropPath: input.referenceCropPath,
      previewPath: input.previewPath,
      visualDiffPath: input.visualDiffPath,
    },
    inspector: createInspector(input.scene),
    imageProfile: dominantColors.length
      ? {
          dominantColors,
        }
      : undefined,
    reviewQueue: [
      ...createUncertainFieldItems(input.scene),
      ...createValidationItems(hardFailures, "error"),
      ...createValidationItems(softFailures, "warning"),
      ...createGeometryReviewItems(input.scene),
    ],
    validationSummary: {
      hardPass: input.validation.hardPass,
      hardFailures: hardFailures.length,
      softFailures: softFailures.length,
    },
  };
}

function createInspector(scene: SemanticScene): ElementInspectorEntry[] {
  return scene.elements.map((element) => ({
    id: element.id,
    type: element.type,
    role: element.role,
    factId: element.factId,
    locked: element.locked === true,
    bbox: element.bbox,
    confidence: element.confidence,
  }));
}

function createUncertainFieldItems(scene: SemanticScene): ReviewItem[] {
  return scene.metadata.uncertainFields.map((field) => ({
    id: `uncertain.${slug(field)}`,
    kind: "uncertain-field",
    status: "open",
    severity: "warning",
    title: `Review ${field}`,
    detail:
      "This field is not verified by the facts file and must be reviewed manually before promotion.",
    field,
  }));
}

function createValidationItems(
  failures: ValidationReport["checks"],
  severity: "warning" | "error",
): ReviewItem[] {
  return failures.map((failure) => ({
    id: `validation.${failure.id}`,
    kind: "validation",
    status: "open",
    severity,
    title: failure.id,
    detail: failure.message,
  }));
}

function createGeometryReviewItems(scene: SemanticScene): ReviewItem[] {
  return scene.elements
    .filter(
      (element) =>
        element.confidence !== undefined && element.confidence < 0.75,
    )
    .map((element) => ({
      id: `geometry.${element.id}`,
      kind: "geometry",
      status: "open",
      severity: "info",
      title: `Inspect ${element.id}`,
      detail:
        "Element placement or visual identity has low confidence and should be checked in the review UI.",
      elementId: element.id,
    }));
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
