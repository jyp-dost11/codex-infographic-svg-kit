import type { ProviderProbe } from "../domain/schemas.js";
import type {
  ReconstructionCandidate,
  ReconstructionCandidateProvider,
} from "./provider.js";

export class ExternalProbeProvider implements ReconstructionCandidateProvider {
  readonly capabilities: readonly string[];

  constructor(
    readonly id: string,
    readonly version: string,
    capabilities: readonly string[],
    private readonly envFlag: string,
  ) {
    this.capabilities = capabilities;
  }

  async probe(): Promise<ProviderProbe> {
    const configured = process.env[this.envFlag];
    return {
      id: this.id,
      version: this.version,
      available: false,
      capabilities: [...this.capabilities],
      reason: configured
        ? `Configured through ${this.envFlag}, but Phase 3 only probes external adapters.`
        : `Set ${this.envFlag} to enable a future optional adapter.`,
    };
  }

  async extract(): Promise<ReconstructionCandidate> {
    throw new Error(
      `${this.id} is a capability probe only; no external model process is executed in Phase 3.`,
    );
  }
}
