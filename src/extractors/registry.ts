import { ExternalCommandProvider } from "./externalCommandProvider.js";
import { ManualSeedProvider } from "./manualSeedProvider.js";
import type { ReconstructionCandidateProvider } from "./provider.js";
import { SidecarOcrProvider } from "./sidecarOcrProvider.js";

export function createDefaultProviderRegistry(
  input: {
    sidecarPath?: string;
    drawaiCommand?: string;
    vfigCommand?: string;
    ocrToSvgCommand?: string;
    adapterTimeoutMs?: number;
  } = {},
): ReconstructionCandidateProvider[] {
  return [
    new ManualSeedProvider(),
    new SidecarOcrProvider(input.sidecarPath),
    new ExternalCommandProvider(
      "drawai-command-adapter",
      "1.0.0",
      ["external-orchestration", "image-to-scene"],
      "DRAWAI_ADAPTER_COMMAND",
      "scene",
      input.drawaiCommand,
      input.adapterTimeoutMs,
    ),
    new ExternalCommandProvider(
      "vfig-command-adapter",
      "1.0.0",
      ["external-model", "image-to-svg"],
      "VFIG_ADAPTER_COMMAND",
      "svg",
      input.vfigCommand,
      input.adapterTimeoutMs,
    ),
    new ExternalCommandProvider(
      "ocr-to-svg-command-adapter",
      "1.0.0",
      ["ocr", "ocr-to-svg", "text-candidates"],
      "OCR_TO_SVG_ADAPTER_COMMAND",
      "ocr",
      input.ocrToSvgCommand,
      input.adapterTimeoutMs,
    ),
  ];
}
