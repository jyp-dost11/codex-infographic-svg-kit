import { z } from "zod";

export const BBoxSchema = z
  .object({
    x: z.number(),
    y: z.number(),
    width: z.number().positive(),
    height: z.number().positive(),
  })
  .strict();

export const CropSchema = BBoxSchema;

export const LockedFactSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    displayValue: z.string().min(1),
    rawValue: z.union([z.number(), z.string()]).optional(),
    unit: z.string().optional(),
    locked: z.boolean(),
  })
  .strict();

export const FactsPanelSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().optional(),
    question: z.string().optional(),
    facts: z.array(LockedFactSchema).min(1),
    constraints: z
      .object({
        sum: z.number(),
        sumTolerance: z.number().nonnegative(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const FactsDocumentSchema = z
  .object({
    version: z.literal("1.0"),
    referenceImage: z.string().min(1),
    panels: z.array(FactsPanelSchema).min(1),
    unverifiedFields: z.array(z.string()).default([]),
  })
  .strict();

export const ElementTypeSchema = z.enum([
  "text",
  "rect",
  "circle",
  "line",
  "path",
  "icon",
  "image",
  "chart",
  "group",
]);

export const StyleValueSchema = z.union([z.string(), z.number(), z.boolean()]);
export const StyleSchema = z.record(z.string(), StyleValueSchema);

export const SceneElementSchema = z
  .object({
    id: z.string().min(1),
    type: ElementTypeSchema,
    bbox: BBoxSchema,
    role: z.string().optional(),
    factId: z.string().optional(),
    locked: z.boolean().optional(),
    visible: z.boolean().default(true),
    style: StyleSchema.default({}),
    content: z.record(z.string(), z.unknown()).optional(),
    confidence: z.number().min(0).max(1).optional(),
  })
  .strict();

export const SceneGroupSchema = z
  .object({
    id: z.string().min(1),
    role: z.string().optional(),
    component: z.string().optional(),
    elementIds: z.array(z.string()).default([]),
    locked: z.boolean().optional(),
  })
  .strict();

export const SemanticSceneSchema = z
  .object({
    version: z.literal("1.0"),
    id: z.string().min(1),
    canvas: z
      .object({
        width: z.number().positive(),
        height: z.number().positive(),
        viewBox: z.tuple([
          z.number(),
          z.number(),
          z.number().positive(),
          z.number().positive(),
        ]),
        background: z.string().optional(),
      })
      .strict(),
    source: z
      .object({
        imagePath: z.string().min(1),
        factsPath: z.string().min(1).optional(),
        crop: CropSchema.optional(),
      })
      .strict(),
    theme: z
      .object({
        tokens: z.record(z.string(), StyleValueSchema),
      })
      .strict(),
    facts: z.array(LockedFactSchema).min(1),
    elements: z.array(SceneElementSchema).min(1),
    groups: z.array(SceneGroupSchema).default([]),
    metadata: z
      .object({
        templateCandidate: z.string().optional(),
        panelId: z.string().optional(),
        uncertainFields: z.array(z.string()).default([]),
        constraints: z
          .object({
            sum: z.number(),
            sumTolerance: z.number().nonnegative(),
          })
          .strict()
          .optional(),
        notes: z.array(z.string()).default([]),
      })
      .strict(),
  })
  .strict();

export const PatchOperationSchema = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("setThemeToken"),
      token: z.string().min(1),
      value: StyleValueSchema,
    })
    .strict(),
  z
    .object({
      op: z.literal("setLayoutVariant"),
      componentId: z.string().min(1),
      variant: z.string().min(1),
    })
    .strict(),
  z
    .object({
      op: z.literal("moveElement"),
      elementId: z.string().min(1),
      dx: z.number(),
      dy: z.number(),
    })
    .strict(),
  z
    .object({
      op: z.literal("resizeElement"),
      elementId: z.string().min(1),
      scale: z.number().positive(),
    })
    .strict(),
  z
    .object({
      op: z.literal("setTypographyRole"),
      elementId: z.string().min(1),
      role: z.string().min(1),
    })
    .strict(),
  z
    .object({
      op: z.literal("toggleOptionalElement"),
      elementId: z.string().min(1),
      visible: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal("replaceIcon"),
      elementId: z.string().min(1),
      assetId: z.string().min(1),
    })
    .strict(),
]);

export const PatchSetSchema = z.array(PatchOperationSchema);

export const ValidationCheckSchema = z
  .object({
    id: z.string().min(1),
    severity: z.enum(["hard", "soft"]),
    status: z.enum(["pass", "fail"]),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export const ValidationReportSchema = z
  .object({
    version: z.literal("1.0"),
    hardPass: z.boolean(),
    checks: z.array(ValidationCheckSchema),
    metrics: z.record(z.string(), z.unknown()).default({}),
    uncertainFields: z.array(z.string()).default([]),
  })
  .strict();

export const RevisionRecordSchema = z
  .object({
    revision: z.number().int().positive(),
    parentRevision: z.number().int().positive().optional(),
    scenePath: z.string().min(1),
    svgPath: z.string().min(1),
    validationPath: z.string().min(1),
    previewPath: z.string().min(1).optional(),
    hardPass: z.boolean(),
    score: z.number().optional(),
    accepted: z.boolean(),
    reason: z.string().optional(),
  })
  .strict();

export const RevisionsSchema = z.array(RevisionRecordSchema);

export const ImageColorSampleSchema = z
  .object({
    hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    count: z.number().int().nonnegative(),
    ratio: z.number().min(0).max(1),
  })
  .strict();

export const ElementInspectorEntrySchema = z
  .object({
    id: z.string().min(1),
    type: ElementTypeSchema,
    role: z.string().optional(),
    factId: z.string().optional(),
    locked: z.boolean(),
    bbox: BBoxSchema,
    confidence: z.number().min(0).max(1).optional(),
  })
  .strict();

export const ReviewItemSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum([
      "uncertain-field",
      "validation",
      "geometry",
      "ocr-candidate",
    ]),
    status: z.enum(["open", "accepted", "rejected"]).default("open"),
    severity: z.enum(["info", "warning", "error"]),
    title: z.string().min(1),
    detail: z.string(),
    elementId: z.string().optional(),
    field: z.string().optional(),
  })
  .strict();

export const ReviewReportSchema = z
  .object({
    version: z.literal("1.0"),
    sceneId: z.string().min(1),
    generatedAt: z.string().min(1),
    assets: z
      .object({
        referenceCropPath: z.string().optional(),
        previewPath: z.string().optional(),
        visualDiffPath: z.string().optional(),
      })
      .strict(),
    inspector: z.array(ElementInspectorEntrySchema),
    imageProfile: z
      .object({
        dominantColors: z.array(ImageColorSampleSchema),
      })
      .strict()
      .optional(),
    reviewQueue: z.array(ReviewItemSchema),
    validationSummary: z
      .object({
        hardPass: z.boolean(),
        hardFailures: z.number().int().nonnegative(),
        softFailures: z.number().int().nonnegative(),
      })
      .strict(),
  })
  .strict();

export const ProviderProbeSchema = z
  .object({
    id: z.string().min(1),
    version: z.string().min(1),
    available: z.boolean(),
    capabilities: z.array(z.string()).default([]),
    reason: z.string().optional(),
  })
  .strict();

export const CandidateSummarySchema = z
  .object({
    providerId: z.string().min(1),
    sceneId: z.string().min(1),
    confidence: z.number().min(0).max(1),
    hardPass: z.boolean(),
    score: z.number().optional(),
    validationPath: z.string().optional(),
    provenance: z.record(z.string(), StyleValueSchema),
  })
  .strict();

export const CandidateErrorSchema = z
  .object({
    providerId: z.string().min(1),
    message: z.string().min(1),
  })
  .strict();

export const CandidateManifestSchema = z
  .object({
    version: z.literal("1.0"),
    generatedAt: z.string().min(1),
    selectedProviderId: z.string().optional(),
    probes: z.array(ProviderProbeSchema),
    candidates: z.array(CandidateSummarySchema),
    errors: z.array(CandidateErrorSchema).default([]),
  })
  .strict();

export type BBox = z.infer<typeof BBoxSchema>;
export type Crop = z.infer<typeof CropSchema>;
export type LockedFact = z.infer<typeof LockedFactSchema>;
export type FactsPanel = z.infer<typeof FactsPanelSchema>;
export type FactsDocument = z.infer<typeof FactsDocumentSchema>;
export type SceneElement = z.infer<typeof SceneElementSchema>;
export type SceneGroup = z.infer<typeof SceneGroupSchema>;
export type SemanticScene = z.infer<typeof SemanticSceneSchema>;
export type PatchOperation = z.infer<typeof PatchOperationSchema>;
export type ValidationCheck = z.infer<typeof ValidationCheckSchema>;
export type ValidationReport = z.infer<typeof ValidationReportSchema>;
export type RevisionRecord = z.infer<typeof RevisionRecordSchema>;
export type ImageColorSample = z.infer<typeof ImageColorSampleSchema>;
export type ElementInspectorEntry = z.infer<typeof ElementInspectorEntrySchema>;
export type ReviewItem = z.infer<typeof ReviewItemSchema>;
export type ReviewReport = z.infer<typeof ReviewReportSchema>;
export type ProviderProbe = z.infer<typeof ProviderProbeSchema>;
export type CandidateSummary = z.infer<typeof CandidateSummarySchema>;
export type CandidateError = z.infer<typeof CandidateErrorSchema>;
export type CandidateManifest = z.infer<typeof CandidateManifestSchema>;
