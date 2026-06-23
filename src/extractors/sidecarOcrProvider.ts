import { access, readFile } from "node:fs/promises";
import { z } from "zod";
import type { ProviderProbe } from "../domain/schemas.js";
import { ManualSeedProvider } from "./manualSeedProvider.js";
import type {
  ReconstructionCandidate,
  ReconstructionCandidateProvider,
} from "./provider.js";

const OcrBlockSchema = z
  .object({
    id: z.string().min(1),
    text: z.string(),
    bbox: z
      .object({
        x: z.number(),
        y: z.number(),
        width: z.number().positive(),
        height: z.number().positive(),
      })
      .strict(),
    confidence: z.number().min(0).max(1),
    language: z.string().optional(),
  })
  .strict();

const OcrSidecarSchema = z
  .object({
    version: z.literal("1.0"),
    blocks: z.array(OcrBlockSchema).default([]),
  })
  .strict();

export class SidecarOcrProvider implements ReconstructionCandidateProvider {
  readonly id = "sidecar-ocr-review";
  readonly version = "1.0.0";
  readonly capabilities = ["ocr-sidecar", "review-queue", "locked-facts"];

  constructor(private readonly sidecarPath?: string) {}

  async probe(): Promise<ProviderProbe> {
    if (!this.sidecarPath) {
      return {
        id: this.id,
        version: this.version,
        available: false,
        capabilities: [...this.capabilities],
        reason: "No OCR sidecar path was supplied.",
      };
    }
    try {
      await access(this.sidecarPath);
      return {
        id: this.id,
        version: this.version,
        available: true,
        capabilities: [...this.capabilities],
      };
    } catch {
      return {
        id: this.id,
        version: this.version,
        available: false,
        capabilities: [...this.capabilities],
        reason: `OCR sidecar does not exist: ${this.sidecarPath}`,
      };
    }
  }

  async extract(input: {
    imagePath: string;
    factsPath?: string;
    panelId?: string;
    sidecarPath?: string;
  }): Promise<ReconstructionCandidate> {
    const sidecarPath = input.sidecarPath ?? this.sidecarPath;
    if (!sidecarPath) {
      throw new Error(`${this.id} requires a sidecarPath.`);
    }
    const sidecar = OcrSidecarSchema.parse(
      JSON.parse(await readFile(sidecarPath, "utf8")),
    );
    const base = await new ManualSeedProvider().extract(input);
    const scene = structuredClone(base.scene);
    scene.metadata.notes = [
      ...scene.metadata.notes,
      `OCR sidecar reviewed: ${sidecar.blocks.length} text candidates.`,
    ];
    scene.metadata.uncertainFields = [
      ...new Set([...scene.metadata.uncertainFields, "ocr sidecar text"]),
    ];

    return {
      providerId: this.id,
      providerVersion: this.version,
      scene,
      confidence: Math.min(0.9, base.confidence),
      provenance: {
        source: "ocr-sidecar",
        sidecarPath,
        blockCount: sidecar.blocks.length,
        factsPath: input.factsPath ?? "",
        panelId: input.panelId ?? "",
      },
    };
  }
}
