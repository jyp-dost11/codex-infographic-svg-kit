import { readFile, writeFile } from "node:fs/promises";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";

export interface VisualDiffMetrics {
  width: number;
  height: number;
  mismatchedPixels: number;
  mismatchRatio: number;
}

export async function createVisualDiff(input: {
  referencePath: string;
  candidatePath: string;
  diffPath: string;
}): Promise<VisualDiffMetrics> {
  const reference = PNG.sync.read(await readFile(input.referencePath));
  const candidate = PNG.sync.read(await readFile(input.candidatePath));
  if (
    reference.width !== candidate.width ||
    reference.height !== candidate.height
  ) {
    throw new Error(
      `Visual diff dimensions differ: reference=${reference.width}x${reference.height}, candidate=${candidate.width}x${candidate.height}.`,
    );
  }

  const diff = new PNG({ width: reference.width, height: reference.height });
  const mismatchedPixels = pixelmatch(
    reference.data,
    candidate.data,
    diff.data,
    reference.width,
    reference.height,
    {
      threshold: 0.18,
      includeAA: true,
    },
  );
  await writeFile(input.diffPath, PNG.sync.write(diff));

  return {
    width: reference.width,
    height: reference.height,
    mismatchedPixels,
    mismatchRatio: mismatchedPixels / (reference.width * reference.height),
  };
}
