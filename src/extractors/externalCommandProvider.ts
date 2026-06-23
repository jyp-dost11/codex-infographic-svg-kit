import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { findFactsPanel, loadFactsDocument } from "../domain/facts.js";
import {
  SemanticSceneSchema,
  type Crop,
  type LockedFact,
  type ProviderProbe,
  type SemanticScene,
} from "../domain/schemas.js";
import { ManualSeedProvider } from "./manualSeedProvider.js";
import type {
  ReconstructionCandidate,
  ReconstructionCandidateProvider,
} from "./provider.js";

type OutputMode = "scene" | "svg" | "ocr";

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
      .strict()
      .optional(),
    confidence: z.number().min(0).max(1).optional(),
    language: z.string().optional(),
  })
  .passthrough();

const ExternalOutputSchema = z
  .object({
    version: z.string().optional(),
    scene: SemanticSceneSchema.optional(),
    scenePath: z.string().optional(),
    svg: z.string().optional(),
    svgPath: z.string().optional(),
    ocrBlocks: z.array(OcrBlockSchema).optional(),
    ocrPath: z.string().optional(),
    confidence: z.number().min(0).max(1).optional(),
    provenance: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
      .optional(),
    notes: z.array(z.string()).optional(),
    uncertainFields: z.array(z.string()).optional(),
  })
  .passthrough();

export class ExternalCommandProvider implements ReconstructionCandidateProvider {
  readonly capabilities: readonly string[];

  constructor(
    readonly id: string,
    readonly version: string,
    capabilities: readonly string[],
    private readonly envFlag: string,
    private readonly outputMode: OutputMode,
    private readonly command?: string,
    private readonly timeoutMs = 60_000,
  ) {
    this.capabilities = capabilities;
  }

  async probe(): Promise<ProviderProbe> {
    const command = this.getCommand();
    return {
      id: this.id,
      version: this.version,
      available: Boolean(command),
      capabilities: [...this.capabilities],
      reason: command
        ? `Configured by ${this.command ? "CLI flag" : this.envFlag}.`
        : `Set ${this.envFlag} or pass the matching CLI command flag to enable this adapter.`,
    };
  }

  async extract(input: {
    imagePath: string;
    crop?: Crop;
    factsPath?: string;
    panelId?: string;
  }): Promise<ReconstructionCandidate> {
    const command = this.getCommand();
    if (!command) {
      throw new Error(`${this.id} has no configured command.`);
    }
    if (!input.factsPath || !input.panelId) {
      throw new Error(`${this.id} requires factsPath and panelId.`);
    }

    const factsDocument = await loadFactsDocument(input.factsPath);
    const panel = findFactsPanel(factsDocument, input.panelId);
    const startedAt = Date.now();
    const stdout = await runCommand({
      command,
      timeoutMs: this.timeoutMs,
      stdin: {
        version: "1.0",
        providerId: this.id,
        outputMode: this.outputMode,
        imagePath: path.resolve(input.imagePath),
        factsPath: path.resolve(input.factsPath),
        panelId: input.panelId,
        crop: input.crop,
        lockedFacts: panel.facts,
        constraints: panel.constraints,
      },
    });
    const elapsedMs = Date.now() - startedAt;
    const output = await parseExternalOutput(stdout);
    const scene = await this.sceneFromOutput({
      output,
      imagePath: input.imagePath,
      factsPath: input.factsPath,
      panelId: input.panelId,
      lockedFacts: panel.facts,
    });

    return {
      providerId: this.id,
      providerVersion: this.version,
      scene,
      confidence: output.confidence ?? defaultConfidence(this.outputMode),
      provenance: {
        source: "external-command",
        commandEnv: this.envFlag,
        outputMode: this.outputMode,
        elapsedMs,
        stdoutBytes: Buffer.byteLength(stdout),
        ...(output.provenance ?? {}),
      },
    };
  }

  private async sceneFromOutput(input: {
    output: z.infer<typeof ExternalOutputSchema>;
    imagePath: string;
    factsPath: string;
    panelId: string;
    lockedFacts: LockedFact[];
  }): Promise<SemanticScene> {
    const loadedScene = await loadSceneFromOutput(input.output);
    if (loadedScene) {
      loadedScene.metadata.notes = [
        ...loadedScene.metadata.notes,
        `${this.id} supplied a schema-compatible scene.`,
      ];
      return loadedScene;
    }
    if (this.outputMode === "scene") {
      throw new Error(`${this.id} must output a semantic scene or scenePath.`);
    }

    const base = await new ManualSeedProvider().extract({
      imagePath: input.imagePath,
      factsPath: input.factsPath,
      panelId: input.panelId,
    });
    const scene = structuredClone(base.scene);
    const outputKinds = outputKindsFrom(input.output);
    scene.metadata.notes = [
      ...scene.metadata.notes,
      `${this.id} supplied ${outputKinds.join(
        ", ",
      )} evidence; locked facts and semantic scene were normalized locally.`,
      ...(input.output.notes ?? []),
    ];
    scene.metadata.uncertainFields = [
      ...new Set([
        ...scene.metadata.uncertainFields,
        ...uncertainFieldsFor(this.outputMode),
        ...(input.output.uncertainFields ?? []),
      ]),
    ];
    scene.facts = input.lockedFacts;
    return scene;
  }

  private getCommand(): string | undefined {
    return this.command ?? process.env[this.envFlag];
  }
}

async function loadSceneFromOutput(
  output: z.infer<typeof ExternalOutputSchema>,
): Promise<SemanticScene | undefined> {
  if (output.scene) {
    return SemanticSceneSchema.parse(output.scene);
  }
  if (output.scenePath) {
    return SemanticSceneSchema.parse(
      JSON.parse(await readFile(path.resolve(output.scenePath), "utf8")),
    );
  }
  return undefined;
}

function outputKindsFrom(
  output: z.infer<typeof ExternalOutputSchema>,
): string[] {
  const kinds: string[] = [];
  if (output.svg || output.svgPath) {
    kinds.push("svg");
  }
  if (output.ocrBlocks || output.ocrPath) {
    kinds.push("ocr");
  }
  return kinds.length ? kinds : ["unknown"];
}

function uncertainFieldsFor(outputMode: OutputMode): string[] {
  if (outputMode === "svg") {
    return ["external SVG semantic mapping"];
  }
  if (outputMode === "ocr") {
    return ["ocr-to-svg text candidates"];
  }
  return [];
}

function defaultConfidence(outputMode: OutputMode): number {
  if (outputMode === "scene") {
    return 0.82;
  }
  if (outputMode === "svg") {
    return 0.58;
  }
  return 0.55;
}

async function parseExternalOutput(
  stdout: string,
): Promise<z.infer<typeof ExternalOutputSchema>> {
  const trimmed = stdout.trim();
  if (!trimmed) {
    throw new Error("External adapter produced empty stdout.");
  }
  if (trimmed.startsWith("<svg")) {
    return ExternalOutputSchema.parse({
      svg: trimmed,
    });
  }
  const parsed = ExternalOutputSchema.parse(JSON.parse(trimmed));
  if (parsed.ocrPath && !parsed.ocrBlocks) {
    const ocr = JSON.parse(
      await readFile(path.resolve(parsed.ocrPath), "utf8"),
    );
    parsed.ocrBlocks = Array.isArray(ocr.blocks) ? ocr.blocks : ocr;
  }
  if (parsed.svgPath && !parsed.svg) {
    parsed.svg = await readFile(path.resolve(parsed.svgPath), "utf8");
  }
  return parsed;
}

function runCommand(input: {
  command: string;
  timeoutMs: number;
  stdin: Record<string, unknown>;
}): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(input.command, {
      shell: true,
      stdio: ["pipe", "pipe", "pipe"],
      env: process.env,
    });
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(
        new Error(
          `External adapter timed out after ${input.timeoutMs}ms: ${input.command}`,
        ),
      );
    }, input.timeoutMs);
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(`External adapter exited ${code}: ${stderr.trim()}`));
      }
    });
    child.stdin.end(`${JSON.stringify(input.stdin)}\n`);
  });
}
