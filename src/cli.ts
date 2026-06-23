import path from "node:path";
import { readJson, writeJson } from "./io/json.js";
import { loadFactsDocument, findFactsPanel } from "./domain/facts.js";
import { SemanticSceneSchema } from "./domain/schemas.js";
import {
  writePatchedArtifacts,
  writeReconstructionArtifacts,
} from "./harness/revisions.js";
import { buildMobilityPollScene } from "./scene/buildPollScene.js";
import { compileSceneToSvg } from "./svg/compile.js";
import { validateSceneAndSvg } from "./validators/validate.js";
import { writeReviewArtifacts } from "./review/writeReviewArtifacts.js";
import {
  writeEnsembleArtifacts,
  writeProviderProbeReport,
} from "./extractors/ensemble.js";

interface Args {
  command?: string;
  flags: Map<string, string>;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  switch (args.command) {
    case "reconstruct":
      await reconstruct(args.flags);
      return;
    case "validate":
      await validate(args.flags);
      return;
    case "patch":
      await patch(args.flags);
      return;
    case "review":
      await review(args.flags);
      return;
    case "providers":
      await providers(args.flags);
      return;
    case "ensemble":
      await ensemble(args.flags);
      return;
    default:
      usage();
      process.exitCode = 1;
  }
}

async function providers(flags: Map<string, string>): Promise<void> {
  const probes = await writeProviderProbeReport({
    sidecarPath: flags.get("sidecar"),
    outPath: flags.get("out"),
  });
  console.log(JSON.stringify(probes, null, 2));
}

async function ensemble(flags: Map<string, string>): Promise<void> {
  const result = await writeEnsembleArtifacts({
    imagePath: required(flags, "image"),
    factsPath: required(flags, "facts"),
    panelId: required(flags, "panel"),
    sidecarPath: flags.get("sidecar"),
    outDir: required(flags, "out"),
    render: true,
  });
  console.log(JSON.stringify(result.manifest, null, 2));
  if (!result.selectedScene) {
    process.exitCode = 1;
  }
}

async function review(flags: Map<string, string>): Promise<void> {
  const outDir = required(flags, "out");
  await writeReviewArtifacts({
    scenePath: required(flags, "scene"),
    validationPath: required(flags, "validation"),
    referenceCropPath: flags.get("reference"),
    previewPath: flags.get("preview"),
    visualDiffPath: flags.get("diff"),
    outDir,
  });
  console.log(`Wrote review UI artifacts to ${outDir}`);
}

async function reconstruct(flags: Map<string, string>): Promise<void> {
  const image = required(flags, "image");
  const factsPath = required(flags, "facts");
  const panelId = required(flags, "panel");
  const outDir = required(flags, "out");
  const facts = await loadFactsDocument(factsPath);
  const panel = findFactsPanel(facts, panelId);
  const scene = buildMobilityPollScene({
    imagePath: image,
    factsPath,
    factsDocument: facts,
    panel,
  });
  const report = await writeReconstructionArtifacts({
    scene,
    outDir,
    render: true,
  });
  if (!report.hardPass) {
    process.exitCode = 1;
  }
  console.log(`Wrote reconstruction artifacts to ${outDir}`);
}

async function validate(flags: Map<string, string>): Promise<void> {
  const scenePath = flags.get("_") ?? required(flags, "scene");
  const outPath = flags.get("out");
  const scene = SemanticSceneSchema.parse(await readJson(scenePath));
  const svg = compileSceneToSvg(scene);
  const report = validateSceneAndSvg(scene, svg);
  if (outPath) {
    await writeJson(outPath, report);
  }
  console.log(JSON.stringify(report, null, 2));
  if (!report.hardPass) {
    process.exitCode = 1;
  }
}

async function patch(flags: Map<string, string>): Promise<void> {
  const scenePath = flags.get("_") ?? required(flags, "scene");
  const patchPath = required(flags, "patch");
  const outDir = required(flags, "out");
  const result = await writePatchedArtifacts({
    scenePath,
    patchPath,
    outDir,
    render: true,
  });
  console.log(
    `${result.accepted ? "Accepted" : "Rejected"} patch artifacts in ${outDir}`,
  );
  if (!result.accepted) {
    process.exitCode = 1;
  }
}

function parseArgs(argv: string[]): Args {
  const [command, ...rest] = argv;
  const flags = new Map<string, string>();
  const positional: string[] = [];
  for (let index = 0; index < rest.length; index += 1) {
    const value = rest[index];
    if (value.startsWith("--")) {
      const key = value.slice(2);
      const next = rest[index + 1];
      if (!next || next.startsWith("--")) {
        throw new Error(`Missing value for --${key}`);
      }
      flags.set(key, next);
      index += 1;
    } else {
      positional.push(value);
    }
  }
  if (positional[0]) {
    flags.set("_", positional[0]);
  }
  return { command, flags };
}

function required(flags: Map<string, string>, name: string): string {
  const value = flags.get(name);
  if (!value) {
    throw new Error(`Missing required --${name}`);
  }
  return path.normalize(value);
}

function usage(): void {
  console.error(`Usage:
  npm run infographic -- reconstruct --image fixtures/references/news-comparison-and-poll.jpeg --facts fixtures/specs/news-comparison-and-poll.facts.json --panel mobility-opportunity-poll --out outputs/poll
  npm run infographic -- validate outputs/poll/scene.json
  npm run infographic -- patch outputs/poll/scene.json --patch fixtures/specs/poll-theme-patch.json --out outputs/poll-patched
  npm run infographic -- review --scene outputs/poll/scene.json --validation outputs/poll/validation.json --reference outputs/poll/reference-crop.png --preview outputs/poll/preview.png --diff outputs/poll/visual-diff.png --out outputs/poll/review
  npm run infographic -- providers
  npm run infographic -- ensemble --image fixtures/references/news-comparison-and-poll.jpeg --facts fixtures/specs/news-comparison-and-poll.facts.json --panel mobility-opportunity-poll --out outputs/poll-ensemble`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
