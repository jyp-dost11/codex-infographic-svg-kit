import type { Crop, ProviderProbe, SemanticScene } from "../domain/schemas.js";

export interface ReconstructionCandidate {
  readonly providerId: string;
  readonly providerVersion: string;
  readonly scene: SemanticScene;
  readonly confidence: number;
  readonly provenance: Record<string, string | number | boolean>;
}

export interface ReconstructionCandidateProvider {
  readonly id: string;
  readonly version: string;
  readonly capabilities: readonly string[];
  probe(): Promise<ProviderProbe>;
  extract(input: {
    imagePath: string;
    crop?: Crop;
    factsPath?: string;
    panelId?: string;
    sidecarPath?: string;
  }): Promise<ReconstructionCandidate>;
}
