import type { SemanticScene } from "../domain/schemas.js";

export function createTemplateSchema(
  scene: SemanticScene,
): Record<string, unknown> {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://example.local/templates/segmented-poll.schema.json",
    title: "SegmentedPollTemplate",
    type: "object",
    additionalProperties: false,
    required: ["question", "segments"],
    properties: {
      question: {
        type: "string",
        const: scene.elements.find((element) => element.id === "question-text")
          ?.content?.text,
      },
      segments: {
        type: "array",
        minItems: scene.facts.length,
        maxItems: scene.facts.length,
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "factId",
            "label",
            "displayValue",
            "rawValue",
            "unit",
            "locked",
          ],
          properties: {
            factId: { enum: scene.facts.map((fact) => fact.id) },
            label: { type: "string" },
            displayValue: { type: "string" },
            rawValue: { type: "number" },
            unit: { type: "string", const: "%" },
            locked: { type: "boolean", const: true },
          },
        },
      },
      themeTokens: {
        type: "object",
        additionalProperties: {
          anyOf: [{ type: "string" }, { type: "number" }, { type: "boolean" }],
        },
      },
    },
    "x-templateCandidate": scene.metadata.templateCandidate,
    "x-lockedFactIds": scene.facts.map((fact) => fact.id),
    "x-generatedBy": "Phase 1 deterministic renderer",
  };
}
