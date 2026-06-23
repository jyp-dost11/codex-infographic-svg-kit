import path from "node:path";
import type {
  FactsDocument,
  FactsPanel,
  SemanticScene,
} from "../domain/schemas.js";

export const MOBILITY_POLL_CROP = {
  x: 789,
  y: 133,
  width: 743,
  height: 593,
} as const;

export function buildMobilityPollScene(input: {
  imagePath: string;
  factsPath: string;
  factsDocument: FactsDocument;
  panel: FactsPanel;
}): SemanticScene {
  if (input.panel.id !== "mobility-opportunity-poll") {
    throw new Error(
      `Phase 1 only supports panel "mobility-opportunity-poll". Received "${input.panel.id}".`,
    );
  }
  if (!input.panel.question) {
    throw new Error(
      `Panel "${input.panel.id}" must include a verified question.`,
    );
  }

  const imagePath = path.relative(process.cwd(), path.resolve(input.imagePath));
  const factsPath = path.relative(process.cwd(), path.resolve(input.factsPath));

  return {
    version: "1.0",
    id: "news-comparison-and-poll.mobility-opportunity-poll",
    canvas: {
      width: MOBILITY_POLL_CROP.width,
      height: MOBILITY_POLL_CROP.height,
      viewBox: [0, 0, MOBILITY_POLL_CROP.width, MOBILITY_POLL_CROP.height],
      background: "#8797c9",
    },
    source: {
      imagePath,
      factsPath,
      crop: { ...MOBILITY_POLL_CROP },
    },
    theme: {
      tokens: {
        "color.panelBackground": "#8797c9",
        "color.panelBackground2": "#6f7eac",
        "color.question": "#f1f5ff",
        "color.text": "#111936",
        "color.textLight": "#f6f8ff",
        "color.high": "#dce8ff",
        "color.accent": "#ff8d82",
        "color.unknown": "#eef3ff",
        "color.border": "#f4f6ff",
        "font.family": "Arial, Helvetica, sans-serif",
      },
    },
    facts: input.panel.facts,
    elements: [
      {
        id: "panel-background",
        type: "rect",
        role: "background",
        bbox: {
          x: 0,
          y: 0,
          width: MOBILITY_POLL_CROP.width,
          height: MOBILITY_POLL_CROP.height,
        },
        visible: true,
        style: { fillToken: "color.panelBackground" },
        content: { gradientToken: "color.panelBackground2" },
        confidence: 1,
      },
      {
        id: "question-symbol",
        type: "text",
        role: "question-marker",
        bbox: { x: 72, y: 194, width: 35, height: 42 },
        visible: true,
        style: { fillToken: "color.question", fontSize: 32, fontWeight: 400 },
        content: { text: "Q" },
        confidence: 0.9,
      },
      {
        id: "question-text",
        type: "text",
        role: "question",
        bbox: { x: 111, y: 199, width: 522, height: 36 },
        locked: true,
        visible: true,
        style: { fillToken: "color.question", fontSize: 26, fontWeight: 700 },
        content: { text: input.panel.question },
        confidence: 1,
      },
      {
        id: "source-note",
        type: "text",
        role: "source-note",
        bbox: { x: 640, y: 214, width: 48, height: 18 },
        visible: true,
        style: {
          fillToken: "color.question",
          fontSize: 13,
          fontWeight: 700,
          opacity: 0.72,
        },
        content: { text: "통계청", uncertain: true },
        confidence: 0.55,
      },
      {
        id: "segmented-poll-chart",
        type: "chart",
        role: "segmented-bar",
        bbox: { x: 71, y: 244, width: 615, height: 134 },
        locked: true,
        visible: true,
        style: { fontFamilyToken: "font.family" },
        content: {
          chartType: "segmented-bar",
          orientation: "horizontal",
          total: input.panel.constraints?.sum ?? 100,
          bar: { x: 71, y: 244, width: 615, height: 68 },
          markerY: 323,
          labelY: 368,
          valueBaselineY: 289,
          segments: [
            {
              id: "segment-high",
              factId: "fact-high",
              role: "secondary",
              colorToken: "color.high",
            },
            {
              id: "segment-low",
              factId: "fact-low",
              role: "accent",
              colorToken: "color.accent",
            },
            {
              id: "segment-unknown",
              factId: "fact-unknown",
              role: "neutral",
              colorToken: "color.unknown",
            },
          ],
        },
        confidence: 1,
      },
    ],
    groups: [
      {
        id: "poll-panel",
        component: "SegmentedPoll",
        role: "target-panel",
        elementIds: [
          "panel-background",
          "question-symbol",
          "question-text",
          "source-note",
          "segmented-poll-chart",
        ],
        locked: true,
      },
      {
        id: "headline-group",
        component: "QuestionHeader",
        role: "headline",
        elementIds: ["question-symbol", "question-text", "source-note"],
        locked: true,
      },
      {
        id: "segmented-bar",
        component: "SegmentedBar",
        role: "chart",
        elementIds: ["segmented-poll-chart"],
        locked: true,
      },
    ],
    metadata: {
      templateCandidate: "SegmentedPoll",
      panelId: input.panel.id,
      uncertainFields: input.factsDocument.unverifiedFields,
      constraints: input.panel.constraints,
      notes: [
        "Phase 1 uses a manually configured crop and deterministic chart renderer.",
        "The source image is visual reference only; locked values come from facts JSON.",
      ],
    },
  };
}
