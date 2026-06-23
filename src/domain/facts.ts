import { readFile } from "node:fs/promises";
import {
  FactsDocumentSchema,
  type FactsDocument,
  type FactsPanel,
} from "./schemas.js";

export async function loadFactsDocument(path: string): Promise<FactsDocument> {
  const raw = await readFile(path, "utf8");
  return FactsDocumentSchema.parse(JSON.parse(raw));
}

export function findFactsPanel(
  facts: FactsDocument,
  panelId: string,
): FactsPanel {
  const panel = facts.panels.find((candidate) => candidate.id === panelId);
  if (!panel) {
    throw new Error(`Panel "${panelId}" was not found in facts document.`);
  }
  return panel;
}
