import path from "node:path";
import type {
  CandidateError,
  CandidateManifest,
  CandidateSummary,
  FactsPanel,
  ProviderProbe,
  SemanticScene,
  ValidationReport,
} from "../domain/schemas.js";
import { findFactsPanel, loadFactsDocument } from "../domain/facts.js";
import { writeJson } from "../io/json.js";
import { compileSceneToSvg } from "../svg/compile.js";
import { validateSceneAndSvg } from "../validators/validate.js";
import { writeReconstructionArtifacts } from "../harness/revisions.js";
import { createDefaultProviderRegistry } from "./registry.js";
import type { ReconstructionCandidateProvider } from "./provider.js";

export interface EnsembleResult {
  manifest: CandidateManifest;
  selectedScene?: SemanticScene;
  selectedValidation?: ValidationReport;
}

export async function runProviderEnsemble(input: {
  imagePath: string;
  factsPath: string;
  panelId: string;
  sidecarPath?: string;
  drawaiCommand?: string;
  vfigCommand?: string;
  ocrToSvgCommand?: string;
  adapterTimeoutMs?: number;
  providers?: ReconstructionCandidateProvider[];
}): Promise<EnsembleResult> {
  const factsDocument = await loadFactsDocument(input.factsPath);
  const panel = findFactsPanel(factsDocument, input.panelId);
  const providers =
    input.providers ??
    createDefaultProviderRegistry({
      sidecarPath: input.sidecarPath,
      drawaiCommand: input.drawaiCommand,
      vfigCommand: input.vfigCommand,
      ocrToSvgCommand: input.ocrToSvgCommand,
      adapterTimeoutMs: input.adapterTimeoutMs,
    });
  const probes: ProviderProbe[] = [];
  const errors: CandidateError[] = [];
  const candidates: Array<{
    summary: CandidateSummary;
    scene: SemanticScene;
    validation: ValidationReport;
  }> = [];

  for (const provider of providers) {
    const probe = await provider.probe();
    probes.push(probe);
    if (!probe.available) {
      continue;
    }
    let candidate;
    try {
      candidate = await provider.extract({
        imagePath: input.imagePath,
        factsPath: input.factsPath,
        panelId: input.panelId,
        sidecarPath: input.sidecarPath,
      });
    } catch (error) {
      errors.push({
        providerId: provider.id,
        message: error instanceof Error ? error.message : String(error),
      });
      continue;
    }
    const scene = normalizeCandidateScene(candidate.scene, panel);
    const svg = compileSceneToSvg(scene);
    const validation = validateSceneAndSvg(scene, svg);
    const score = scoreCandidate(candidate.confidence, validation);
    candidates.push({
      scene,
      validation,
      summary: {
        providerId: candidate.providerId,
        sceneId: scene.id,
        confidence: candidate.confidence,
        hardPass: validation.hardPass,
        score,
        provenance: {
          ...candidate.provenance,
          providerVersion: candidate.providerVersion,
        },
      },
    });
  }

  const selected = selectCandidate(candidates);
  return {
    manifest: {
      version: "1.0",
      generatedAt: new Date().toISOString(),
      selectedProviderId: selected?.summary.providerId,
      probes,
      candidates: candidates.map((candidate) => candidate.summary),
      errors,
    },
    selectedScene: selected?.scene,
    selectedValidation: selected?.validation,
  };
}

export async function writeEnsembleArtifacts(input: {
  imagePath: string;
  factsPath: string;
  panelId: string;
  sidecarPath?: string;
  drawaiCommand?: string;
  vfigCommand?: string;
  ocrToSvgCommand?: string;
  adapterTimeoutMs?: number;
  outDir: string;
  render: boolean;
}): Promise<EnsembleResult> {
  const result = await runProviderEnsemble(input);
  await writeJson(path.join(input.outDir, "candidates.json"), result.manifest);
  if (result.selectedScene) {
    await writeReconstructionArtifacts({
      scene: result.selectedScene,
      outDir: input.outDir,
      render: input.render,
    });
    await writeJson(
      path.join(input.outDir, "candidates.json"),
      result.manifest,
    );
  }
  return result;
}

export async function writeProviderProbeReport(input: {
  sidecarPath?: string;
  drawaiCommand?: string;
  vfigCommand?: string;
  ocrToSvgCommand?: string;
  adapterTimeoutMs?: number;
  outPath?: string;
}): Promise<ProviderProbe[]> {
  const probes = await Promise.all(
    createDefaultProviderRegistry({
      sidecarPath: input.sidecarPath,
      drawaiCommand: input.drawaiCommand,
      vfigCommand: input.vfigCommand,
      ocrToSvgCommand: input.ocrToSvgCommand,
      adapterTimeoutMs: input.adapterTimeoutMs,
    }).map((provider) => provider.probe()),
  );
  if (input.outPath) {
    await writeJson(input.outPath, probes);
  }
  return probes;
}

function normalizeCandidateScene(
  scene: SemanticScene,
  panel: FactsPanel,
): SemanticScene {
  const normalized = structuredClone(scene);
  normalized.facts = panel.facts;
  normalized.metadata.constraints = panel.constraints;
  if (panel.question) {
    const question = normalized.elements.find(
      (element) => element.id === "question-text",
    );
    if (question) {
      question.content = {
        ...question.content,
        text: panel.question,
      };
      question.locked = true;
    }
  }
  return normalized;
}

function scoreCandidate(
  confidence: number,
  validation: ValidationReport,
): number {
  if (!validation.hardPass) {
    return 0;
  }
  const hardPassBonus = 0.25;
  const softFailures = validation.checks.filter(
    (check) => check.severity === "soft" && check.status === "fail",
  ).length;
  return Math.max(
    0,
    Math.min(1, confidence * 0.75 + hardPassBonus - softFailures * 0.05),
  );
}

function selectCandidate(
  candidates: Array<{
    summary: CandidateSummary;
    scene: SemanticScene;
    validation: ValidationReport;
  }>,
) {
  return [...candidates]
    .filter((candidate) => candidate.validation.hardPass)
    .sort((a, b) => (b.summary.score ?? 0) - (a.summary.score ?? 0))[0];
}
