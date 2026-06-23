import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeJson } from "../src/io/json.js";
import {
  runProviderEnsemble,
  writeProviderProbeReport,
} from "../src/extractors/ensemble.js";
import { buildTestScene } from "./fixtures.js";

describe("provider ensemble", () => {
  it("runs available providers and selects a hard-pass candidate", async () => {
    const result = await runProviderEnsemble({
      imagePath: "fixtures/references/news-comparison-and-poll.jpeg",
      factsPath: "fixtures/specs/news-comparison-and-poll.facts.json",
      panelId: "mobility-opportunity-poll",
    });

    expect(result.manifest.selectedProviderId).toBe("manual-seeded-poll");
    expect(result.manifest.candidates).toHaveLength(1);
    expect(result.manifest.candidates[0]?.hardPass).toBe(true);
    expect(
      result.selectedScene?.facts.map((fact) => fact.displayValue),
    ).toEqual(["25.2%", "60.6%", "14.2%"]);
  });

  it("records unavailable optional model adapters without executing them", async () => {
    const probes = await writeProviderProbeReport({});

    expect(probes.some((probe) => probe.id === "drawai-command-adapter")).toBe(
      true,
    );
    expect(
      probes
        .filter((probe) => probe.id.endsWith("-command-adapter"))
        .every((probe) => !probe.available),
    ).toBe(true);
  });

  it("can include OCR sidecar evidence without mutating locked facts", async () => {
    const sidecarPath = path.join("outputs", "test-ensemble", "ocr.json");
    await mkdir(path.dirname(sidecarPath), { recursive: true });
    await writeFile(
      sidecarPath,
      JSON.stringify({
        version: "1.0",
        blocks: [
          {
            id: "ocr-value-mutated",
            text: "25.3%",
            bbox: { x: 100, y: 100, width: 50, height: 20 },
            confidence: 0.8,
            language: "ko",
          },
        ],
      }),
      "utf8",
    );

    const result = await runProviderEnsemble({
      imagePath: "fixtures/references/news-comparison-and-poll.jpeg",
      factsPath: "fixtures/specs/news-comparison-and-poll.facts.json",
      panelId: "mobility-opportunity-poll",
      sidecarPath,
    });

    expect(
      result.manifest.candidates.map((candidate) => candidate.providerId),
    ).toContain("sidecar-ocr-review");
    expect(
      result.manifest.candidates.every((candidate) => candidate.hardPass),
    ).toBe(true);
    expect(
      result.selectedScene?.facts.map((fact) => fact.displayValue),
    ).toEqual(["25.2%", "60.6%", "14.2%"]);
  });

  it("runs DrawAI, VFig, and OCR-to-SVG command adapters when configured", async () => {
    const scenePath = path.join(
      "outputs",
      "test-adapters",
      "manual-scene.json",
    );
    await writeJson(scenePath, await buildTestScene());

    const result = await runProviderEnsemble({
      imagePath: "fixtures/references/news-comparison-and-poll.jpeg",
      factsPath: "fixtures/specs/news-comparison-and-poll.facts.json",
      panelId: "mobility-opportunity-poll",
      drawaiCommand: `node scripts/adapters/mock-drawai.mjs ${scenePath}`,
      vfigCommand: "node scripts/adapters/mock-vfig.mjs",
      ocrToSvgCommand: "node scripts/adapters/mock-ocr-to-svg.mjs",
    });

    expect(result.manifest.errors).toEqual([]);
    expect(
      result.manifest.candidates.map((candidate) => candidate.providerId),
    ).toEqual(
      expect.arrayContaining([
        "drawai-command-adapter",
        "vfig-command-adapter",
        "ocr-to-svg-command-adapter",
      ]),
    );
    expect(
      result.manifest.candidates.every((candidate) => candidate.hardPass),
    ).toBe(true);
    expect(
      result.selectedScene?.facts.map((fact) => fact.displayValue),
    ).toEqual(["25.2%", "60.6%", "14.2%"]);
  });
});
