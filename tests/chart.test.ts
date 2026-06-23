import { describe, expect, it } from "vitest";
import { calculateSegmentLayout } from "../src/scene/segmentedBar.js";
import { buildTestScene } from "./fixtures.js";

describe("segmented bar", () => {
  it("derives segment widths from raw locked values", async () => {
    const scene = await buildTestScene();
    const chart = scene.elements.find(
      (element) => element.id === "segmented-poll-chart",
    );
    const bar = chart?.content?.bar as { x: number; width: number };
    const segments = chart?.content?.segments as Array<{
      id: string;
      factId: string;
      role: string;
      colorToken: string;
    }>;

    const layout = calculateSegmentLayout({
      facts: scene.facts,
      segments,
      x: bar.x,
      width: bar.width,
      total: 100,
    });

    expect(layout.map((segment) => segment.width)).toEqual([
      154.98, 372.69, 87.33,
    ]);
  });
});
