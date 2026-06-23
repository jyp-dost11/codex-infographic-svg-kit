import path from "node:path";
import { findFactsPanel, loadFactsDocument } from "../src/domain/facts.js";
import type { SemanticScene } from "../src/domain/schemas.js";
import { buildMobilityPollScene } from "../src/scene/buildPollScene.js";

export async function buildTestScene(): Promise<SemanticScene> {
  const factsPath = path.resolve(
    "fixtures/specs/news-comparison-and-poll.facts.json",
  );
  const imagePath = path.resolve(
    "fixtures/references/news-comparison-and-poll.jpeg",
  );
  const facts = await loadFactsDocument(factsPath);
  const panel = findFactsPanel(facts, "mobility-opportunity-poll");
  return buildMobilityPollScene({
    imagePath,
    factsPath,
    factsDocument: facts,
    panel,
  });
}
