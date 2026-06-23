import { findFactsPanel, loadFactsDocument } from "../domain/facts.js";
import type { ProviderProbe } from "../domain/schemas.js";
import { buildMobilityPollScene } from "../scene/buildPollScene.js";
import type {
  ReconstructionCandidate,
  ReconstructionCandidateProvider,
} from "./provider.js";

export class ManualSeedProvider implements ReconstructionCandidateProvider {
  readonly id = "manual-seeded-poll";
  readonly version = "1.0.0";
  readonly capabilities = [
    "deterministic-layout",
    "locked-facts",
    "segmented-poll-panel",
  ];

  async probe(): Promise<ProviderProbe> {
    return {
      id: this.id,
      version: this.version,
      available: true,
      capabilities: [...this.capabilities],
    };
  }

  async extract(input: {
    imagePath: string;
    factsPath?: string;
    panelId?: string;
  }): Promise<ReconstructionCandidate> {
    if (!input.factsPath) {
      throw new Error(`${this.id} requires factsPath.`);
    }
    if (!input.panelId) {
      throw new Error(`${this.id} requires panelId.`);
    }
    const factsDocument = await loadFactsDocument(input.factsPath);
    const panel = findFactsPanel(factsDocument, input.panelId);
    const scene = buildMobilityPollScene({
      imagePath: input.imagePath,
      factsPath: input.factsPath,
      factsDocument,
      panel,
    });

    return {
      providerId: this.id,
      providerVersion: this.version,
      scene,
      confidence: 0.95,
      provenance: {
        source: "manual-seeded-scene",
        factsPath: input.factsPath,
        panelId: input.panelId,
      },
    };
  }
}
