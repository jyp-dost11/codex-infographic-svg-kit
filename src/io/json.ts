import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export async function readJson(pathname: string): Promise<unknown> {
  return JSON.parse(await readFile(pathname, "utf8"));
}

export async function writeJson(
  pathname: string,
  value: unknown,
): Promise<void> {
  await mkdir(path.dirname(pathname), { recursive: true });
  await writeFile(pathname, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function writeText(
  pathname: string,
  value: string,
): Promise<void> {
  await mkdir(path.dirname(pathname), { recursive: true });
  await writeFile(pathname, value, "utf8");
}
