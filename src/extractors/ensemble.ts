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
import { writeJson, writeText } from "../io/json.js";
import { compileSceneToSvg } from "../svg/compile.js";
import { validateSceneAndSvg } from "../validators/validate.js";
import { writeReconstructionArtifacts } from "../harness/revisions.js";
import { createDefaultProviderRegistry } from "./registry.js";
import type { ReconstructionCandidateProvider } from "./provider.js";

export interface EnsembleResult {
  manifest: CandidateManifest;
  selectedScene?: SemanticScene;
  selectedValidation?: ValidationReport;
  candidateScenes?: Array<{
    summary: CandidateSummary;
    scene: SemanticScene;
    validation: ValidationReport;
  }>;
}

interface CandidateComparisonRow {
  providerId: string;
  score?: number;
  confidence: number;
  hardPass: boolean;
  semanticSvgPath: string;
  previewPath: string;
  validationPath: string;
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
    candidateScenes: candidates,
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
  await writeCandidateArtifacts({
    result,
    outDir: input.outDir,
    render: input.render,
  });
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

async function writeCandidateArtifacts(input: {
  result: EnsembleResult;
  outDir: string;
  render: boolean;
}): Promise<void> {
  const candidateScenes = input.result.candidateScenes ?? [];
  const comparisonRows: CandidateComparisonRow[] = [];
  for (const candidate of candidateScenes) {
    const providerDir = path.join(
      input.outDir,
      "candidate-comparison",
      candidate.summary.providerId,
    );
    const validation = await writeReconstructionArtifacts({
      scene: candidate.scene,
      outDir: providerDir,
      render: input.render,
    });
    comparisonRows.push({
      providerId: candidate.summary.providerId,
      score: candidate.summary.score,
      confidence: candidate.summary.confidence,
      hardPass: validation.hardPass,
      semanticSvgPath: path.join(providerDir, "semantic.svg"),
      previewPath: path.join(providerDir, "preview.png"),
      validationPath: path.join(providerDir, "validation.json"),
    });
  }
  await writeJson(
    path.join(input.outDir, "candidate-comparison", "index.json"),
    comparisonRows,
  );
  await writeText(
    path.join(input.outDir, "candidate-comparison", "index.html"),
    renderCandidateComparisonHtml(comparisonRows),
  );
}

function renderCandidateComparisonHtml(rows: CandidateComparisonRow[]): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Candidate SVG comparison</title>
    <style>
      body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #f5f6fa; color: #151923; }
      header { padding: 18px 22px; background: white; border-bottom: 1px solid #d9dde8; }
      h1 { margin: 0; font-size: 20px; }
      main { padding: 16px; display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px; }
      article { background: white; border: 1px solid #d9dde8; border-radius: 8px; padding: 12px; }
      h2 { margin: 0 0 6px; font-size: 15px; }
      p { margin: 0 0 10px; font-size: 12px; color: #596070; }
      img { width: 100%; display: block; border: 1px solid #d9dde8; background: #eef1f7; }
      a { color: #2459a8; }
    </style>
  </head>
  <body>
    <header>
      <h1>Candidate SVG comparison</h1>
    </header>
    <main>
      ${rows
        .map((row) => {
          const preview = `${row.providerId}/preview.png`;
          const svg = `${row.providerId}/semantic.svg`;
          const validation = `${row.providerId}/validation.json`;
          return `<article>
        <h2>${escapeHtml(row.providerId)}</h2>
        <p>hardPass=${String(row.hardPass)} · confidence=${row.confidence.toFixed(3)} · score=${row.score?.toFixed(3) ?? "n/a"}</p>
        <img src="${preview}" alt="${escapeHtml(row.providerId)} preview" />
        <p><a href="${svg}">semantic.svg</a> · <a href="${validation}">validation.json</a></p>
      </article>`;
        })
        .join("\n")}
    </main>
  </body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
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
