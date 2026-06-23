import { ExternalProbeProvider } from "./externalProbeProvider.js";
import { ManualSeedProvider } from "./manualSeedProvider.js";
import type { ReconstructionCandidateProvider } from "./provider.js";
import { SidecarOcrProvider } from "./sidecarOcrProvider.js";

export function createDefaultProviderRegistry(
  input: {
    sidecarPath?: string;
  } = {},
): ReconstructionCandidateProvider[] {
  return [
    new ManualSeedProvider(),
    new SidecarOcrProvider(input.sidecarPath),
    new ExternalProbeProvider(
      "drawai-adapter-probe",
      "0.0.0",
      ["external-orchestration", "image-to-scene"],
      "DRAWAI_ADAPTER_COMMAND",
    ),
    new ExternalProbeProvider(
      "vfig-adapter-probe",
      "0.0.0",
      ["external-model", "image-to-svg"],
      "VFIG_ADAPTER_COMMAND",
    ),
    new ExternalProbeProvider(
      "korean-ocr-adapter-probe",
      "0.0.0",
      ["ocr", "korean-text"],
      "KOREAN_OCR_ADAPTER_COMMAND",
    ),
  ];
}
