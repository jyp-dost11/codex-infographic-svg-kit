import { describe, expect, it } from "vitest";
import { compileSceneToSvg } from "../src/svg/compile.js";
import { validateSceneAndSvg } from "../src/validators/validate.js";
import { buildTestScene } from "./fixtures.js";

describe("semantic SVG validation", () => {
  it("passes locked fact, security, structure, and geometry checks", async () => {
    const scene = await buildTestScene();
    const svg = compileSceneToSvg(scene);
    const validation = validateSceneAndSvg(scene, svg);

    expect(validation.hardPass).toBe(true);
    expect(svg).toContain("<text");
    expect(svg).toContain('data-fact-id="fact-high"');
    expect(svg).toContain(">25.2%<");
    expect(svg).toContain(">60.6%<");
    expect(svg).toContain(">14.2%<");
  });

  it("fails when a locked displayed value is mutated", async () => {
    const scene = await buildTestScene();
    const svg = compileSceneToSvg(scene).replace(">25.2%<", ">25.3%<");
    const validation = validateSceneAndSvg(scene, svg);

    expect(validation.hardPass).toBe(false);
    expect(
      validation.checks.find(
        (check) => check.id === "facts.fact-high.displayValue",
      )?.status,
    ).toBe("fail");
  });

  it("rejects unsafe SVG markup", async () => {
    const scene = await buildTestScene();
    const svg = `${compileSceneToSvg(scene)}<script>alert(1)</script>`;
    const validation = validateSceneAndSvg(scene, svg);

    expect(validation.hardPass).toBe(false);
    expect(
      validation.checks.find((check) => check.id === "svg.security.noScript")
        ?.status,
    ).toBe("fail");
  });
});
