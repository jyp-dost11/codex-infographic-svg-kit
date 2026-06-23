import { describe, expect, it } from "vitest";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

describe("CLI", () => {
  it("exits non-zero for invalid input", async () => {
    await expect(
      execFileAsync("node", [
        "--import",
        "tsx",
        "src/cli.ts",
        "validate",
        "missing-scene.json",
      ]),
    ).rejects.toThrow();
  });
});
