import type { Crop, SemanticScene } from "../domain/schemas.js";

export interface ReconstructionCandidate {
  readonly providerId: string;
  readonly scene: SemanticScene;
  readonly confidence: number;
  readonly provenance: Record<string, string | number | boolean>;
}

export interface ReconstructionCandidateProvider {
  readonly id: string;
  isAvailable(): Promise<boolean>;
  extract(input: {
    imagePath: string;
    crop?: Crop;
    factsPath?: string;
  }): Promise<ReconstructionCandidate>;
}
