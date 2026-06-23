import type {
  SemanticScene,
  ValidationCheck,
  ValidationReport,
} from "../domain/schemas.js";
import { SemanticSceneSchema } from "../domain/schemas.js";

export function validateSceneAndSvg(
  scene: SemanticScene,
  svg: string,
): ValidationReport {
  const checks: ValidationCheck[] = [];

  add(
    checks,
    "scene.schema",
    SemanticSceneSchema.safeParse(scene).success,
    "Scene matches the versioned schema.",
  );
  validateLockedFacts(scene, svg, checks);
  validateSum(scene, checks);
  validateSvgSecurity(svg, checks);
  validateStructure(svg, checks);
  validateGeometry(scene, svg, checks);

  const hardPass = checks.every(
    (check) => check.severity !== "hard" || check.status === "pass",
  );
  return {
    version: "1.0",
    hardPass,
    checks,
    metrics: {},
    uncertainFields: scene.metadata.uncertainFields,
  };
}

function validateLockedFacts(
  scene: SemanticScene,
  svg: string,
  checks: ValidationCheck[],
): void {
  const ids = new Set(scene.facts.map((fact) => fact.id));
  const allLocked = scene.facts.every((fact) => fact.locked);
  add(checks, "facts.locked", allLocked, "All Phase 1 facts are locked.");

  for (const fact of scene.facts) {
    const hasFactId = svg.includes(`data-fact-id="${fact.id}"`);
    const hasValue = svg.includes(`>${escapeForSearch(fact.displayValue)}<`);
    const hasLabel = svg.includes(`>${escapeForSearch(fact.label)}<`);
    add(
      checks,
      `facts.${fact.id}.displayValue`,
      hasFactId && hasValue,
      `Locked value for ${fact.id} is rendered exactly.`,
    );
    add(
      checks,
      `facts.${fact.id}.label`,
      hasFactId && hasLabel,
      `Locked label for ${fact.id} is rendered exactly.`,
    );
  }

  const chart = scene.elements.find((element) => element.type === "chart");
  const segments = chart?.content?.segments;
  if (Array.isArray(segments)) {
    const missing = segments.filter(
      (segment) =>
        typeof segment === "object" &&
        segment &&
        !ids.has(String(segment.factId)),
    );
    add(
      checks,
      "facts.segmentReferences",
      missing.length === 0,
      "Every chart segment maps to an existing locked fact.",
      {
        missing,
      },
    );
  } else {
    add(
      checks,
      "facts.segmentReferences",
      false,
      "Chart segment references are present.",
    );
  }
}

function validateSum(scene: SemanticScene, checks: ValidationCheck[]): void {
  const constraints = scene.metadata.constraints;
  if (!constraints) {
    add(checks, "facts.sum", true, "No sum constraint was supplied.");
    return;
  }
  const sum = scene.facts.reduce(
    (total, fact) =>
      total + (typeof fact.rawValue === "number" ? fact.rawValue : 0),
    0,
  );
  const delta = Math.abs(sum - constraints.sum);
  add(
    checks,
    "facts.sum",
    delta <= constraints.sumTolerance,
    "Numeric locked facts satisfy configured sum tolerance.",
    {
      sum,
      expected: constraints.sum,
      tolerance: constraints.sumTolerance,
    },
  );
}

function validateSvgSecurity(svg: string, checks: ValidationCheck[]): void {
  add(
    checks,
    "svg.security.noScript",
    !/<\s*script\b/i.test(svg),
    "SVG contains no script tags.",
  );
  add(
    checks,
    "svg.security.noHandlers",
    !/\son[a-z]+\s*=/i.test(svg),
    "SVG contains no inline event handlers.",
  );
  add(
    checks,
    "svg.security.noRemoteHref",
    !/\s(?:href|xlink:href)\s*=\s*["'](?:https?:|\/\/)/i.test(svg),
    "SVG contains no remote hrefs.",
  );
  add(
    checks,
    "svg.security.noRemoteUrl",
    !/url\(\s*['"]?(?:https?:|\/\/)/i.test(svg),
    "SVG contains no remote url() resources.",
  );
  add(
    checks,
    "svg.security.noForeignObject",
    !/<\s*foreignObject\b/i.test(svg),
    "SVG contains no foreignObject.",
  );
}

function validateStructure(svg: string, checks: ValidationCheck[]): void {
  add(
    checks,
    "svg.structure.nativeText",
    (svg.match(/<text\b/g) ?? []).length >= 7,
    "Locked text is represented by native text nodes.",
  );
  add(
    checks,
    "svg.structure.notSingleBitmap",
    !/<image\b/i.test(svg),
    "SVG is not a single embedded source bitmap.",
  );
  add(
    checks,
    "svg.structure.pollPanel",
    svg.includes('id="poll-panel"'),
    "Poll panel semantic group exists.",
  );
  add(
    checks,
    "svg.structure.segmentedBar",
    svg.includes('id="segmented-bar"'),
    "Segmented bar semantic group exists.",
  );
  add(
    checks,
    "svg.structure.segments",
    ["segment-high", "segment-low", "segment-unknown"].every((id) =>
      svg.includes(`id="${id}"`),
    ),
    "Every poll segment is a separate semantic group.",
  );
}

function validateGeometry(
  scene: SemanticScene,
  svg: string,
  checks: ValidationCheck[],
): void {
  const inBounds = scene.elements.every((element) => {
    const box = element.bbox;
    return (
      box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= scene.canvas.width &&
      box.y + box.height <= scene.canvas.height
    );
  });
  add(
    checks,
    "geometry.inBounds",
    inBounds,
    "Required scene elements lie within the canvas.",
  );

  const textFits = scene.elements
    .filter((element) => element.type === "text")
    .every((element) => {
      const text = String(element.content?.text ?? "");
      const fontSize =
        typeof element.style.fontSize === "number"
          ? element.style.fontSize
          : 16;
      return text.length * fontSize * 0.56 <= element.bbox.width * 1.18;
    });
  add(
    checks,
    "geometry.textSlots",
    textFits,
    "Text estimates fit assigned slots.",
  );

  const chart = scene.elements.find(
    (element) =>
      element.type === "chart" &&
      element.content?.chartType === "segmented-bar",
  );
  const bar = chart?.content?.bar;
  const total = Number(chart?.content?.total ?? 100);
  const segments = Array.isArray(chart?.content?.segments)
    ? chart.content.segments
    : [];
  const factById = new Map(scene.facts.map((fact) => [fact.id, fact]));
  const proportionPass =
    typeof bar === "object" &&
    bar !== null &&
    "width" in bar &&
    segments.every((segment) => {
      const fact = factById.get(String(segment.factId));
      const raw =
        typeof fact?.rawValue === "number" ? fact.rawValue : Number.NaN;
      const width = readSvgNumber(svg, `${segment.id}-bar`, "width");
      const expected = Number((Number(bar.width) * (raw / total)).toFixed(3));
      return Number.isFinite(width) && Math.abs(width - expected) <= 0.01;
    });
  add(
    checks,
    "geometry.chartProportions",
    proportionPass,
    "Segment widths are derived from locked raw values.",
  );
}

function readSvgNumber(svg: string, id: string, attr: string): number {
  const tag =
    svg.match(new RegExp(`<[^>]+id="${escapeRegExp(id)}"[^>]*>`))?.[0] ?? "";
  const raw = tag.match(new RegExp(`${attr}="([^"]+)"`))?.[1];
  return raw ? Number(raw) : Number.NaN;
}

function add(
  checks: ValidationCheck[],
  id: string,
  pass: boolean,
  message: string,
  details?: Record<string, unknown>,
  severity: "hard" | "soft" = "hard",
): void {
  checks.push({
    id,
    severity,
    status: pass ? "pass" : "fail",
    message,
    ...(details ? { details } : {}),
  });
}

function escapeForSearch(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
