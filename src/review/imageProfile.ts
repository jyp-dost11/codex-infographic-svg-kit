import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";
import type { ImageColorSample } from "../domain/schemas.js";

export async function analyzePngDominantColors(
  pngPath: string,
  limit = 8,
): Promise<ImageColorSample[]> {
  const png = PNG.sync.read(await readFile(pngPath));
  const counts = new Map<string, number>();
  const step = png.width * png.height > 250_000 ? 2 : 1;

  for (let y = 0; y < png.height; y += step) {
    for (let x = 0; x < png.width; x += step) {
      const index = (png.width * y + x) << 2;
      const alpha = png.data[index + 3] ?? 255;
      if (alpha < 16) {
        continue;
      }
      const red = quantize(png.data[index] ?? 0);
      const green = quantize(png.data[index + 1] ?? 0);
      const blue = quantize(png.data[index + 2] ?? 0);
      const hex = toHex(red, green, blue);
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
    }
  }

  const sampledPixels = [...counts.values()].reduce(
    (total, count) => total + count,
    0,
  );
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([hex, count]) => ({
      hex,
      count,
      ratio: sampledPixels === 0 ? 0 : count / sampledPixels,
    }));
}

function quantize(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value / 16) * 16));
}

function toHex(red: number, green: number, blue: number): string {
  return `#${channel(red)}${channel(green)}${channel(blue)}`;
}

function channel(value: number): string {
  return value.toString(16).padStart(2, "0");
}
