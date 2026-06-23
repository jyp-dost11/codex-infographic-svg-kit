import { describe, expect, it } from "vitest";
import { PatchSetSchema } from "../src/domain/schemas.js";
import { applyPatchOperations } from "../src/patches/applyPatch.js";
import { compileSceneToSvg } from "../src/svg/compile.js";
import { validateSceneAndSvg } from "../src/validators/validate.js";
import { buildTestScene } from "./fixtures.js";

describe("typed patches", () => {
  it("allows safe theme token edits without changing facts", async () => {
    const scene = await buildTestScene();
    const patched = applyPatchOperations(scene, [
      { op: "setThemeToken", token: "color.accent", value: "#f67673" },
    ]);

    expect(patched.facts).toEqual(scene.facts);
    expect(patched.theme.tokens["color.accent"]).toBe("#f67673");
    expect(
      validateSceneAndSvg(patched, compileSceneToSvg(patched)).hardPass,
    ).toBe(true);
  });

  it("does not accept arbitrary fact mutation operations", () => {
    const parsed = PatchSetSchema.safeParse([
      { op: "setFactValue", factId: "fact-high", displayValue: "25.3%" },
    ]);
    expect(parsed.success).toBe(false);
  });

  it("fails validation for a geometry-breaking patch so rollback can retain the parent scene", async () => {
    const scene = await buildTestScene();
    const patched = applyPatchOperations(scene, [
      { op: "moveElement", elementId: "segmented-poll-chart", dx: 800, dy: 0 },
    ]);
    const validation = validateSceneAndSvg(patched, compileSceneToSvg(patched));

    expect(validation.hardPass).toBe(false);
    expect(
      validation.checks.find((check) => check.id === "geometry.inBounds")
        ?.status,
    ).toBe("fail");
  });
});
