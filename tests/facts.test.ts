import { describe, expect, it } from "vitest";
import { loadFactsDocument, findFactsPanel } from "../src/domain/facts.js";

describe("facts fixture", () => {
  it("parses the provided facts fixture and preserves locked values", async () => {
    const facts = await loadFactsDocument(
      "fixtures/specs/news-comparison-and-poll.facts.json",
    );
    const panel = findFactsPanel(facts, "mobility-opportunity-poll");

    expect(panel.question).toBe("노력하면 사회·경제적 지위가 높아질 가능성은?");
    expect(panel.facts.map((fact) => fact.displayValue)).toEqual([
      "25.2%",
      "60.6%",
      "14.2%",
    ]);
    expect(panel.facts.every((fact) => fact.locked)).toBe(true);
  });
});
