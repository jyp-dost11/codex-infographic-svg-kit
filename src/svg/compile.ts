import type { SceneElement, SemanticScene } from "../domain/schemas.js";
import {
  calculateSegmentLayout,
  type SegmentSpec,
} from "../scene/segmentedBar.js";

type StyleValue = string | number | boolean;

interface ChartContent {
  chartType: "segmented-bar";
  orientation: "horizontal";
  total: number;
  bar: { x: number; y: number; width: number; height: number };
  markerY: number;
  labelY: number;
  valueBaselineY: number;
  segments: SegmentSpec[];
}

export function compileSceneToSvg(scene: SemanticScene): string {
  const [viewX, viewY, viewWidth, viewHeight] = scene.canvas.viewBox;
  const question = textFromElement(scene, "question-text");
  const desc = scene.facts
    .map((fact) => `${fact.label} ${fact.displayValue}`)
    .join(", ");
  const body = scene.elements
    .filter((element) => element.visible !== false)
    .map((element) => renderElement(scene, element))
    .join("\n");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.canvas.width}" height="${scene.canvas.height}" viewBox="${viewX} ${viewY} ${viewWidth} ${viewHeight}" role="img" aria-labelledby="title desc">`,
    `  <title id="title">${escapeXml(question)}</title>`,
    `  <desc id="desc">${escapeXml(desc)}</desc>`,
    `  <defs>`,
    `    <linearGradient id="panel-gradient" x1="0" y1="0" x2="1" y2="1">`,
    `      <stop offset="0%" stop-color="${escapeXml(token(scene, "color.panelBackground"))}" />`,
    `      <stop offset="100%" stop-color="${escapeXml(token(scene, "color.panelBackground2"))}" />`,
    `    </linearGradient>`,
    `  </defs>`,
    `  <g id="poll-panel" data-component="SegmentedPoll" data-panel-id="${escapeXml(scene.metadata.panelId ?? "")}" data-locked="true">`,
    body,
    `  </g>`,
    `</svg>`,
  ].join("\n");
}

function renderElement(scene: SemanticScene, element: SceneElement): string {
  if (element.id === "panel-background") {
    return `    <rect id="${element.id}" data-component="PanelBackground" x="${element.bbox.x}" y="${element.bbox.y}" width="${element.bbox.width}" height="${element.bbox.height}" fill="url(#panel-gradient)" />`;
  }

  if (element.type === "text") {
    const text = String(element.content?.text ?? "");
    const fontSize = styleNumber(element, "fontSize", 16);
    const fontWeight = styleValue(element, "fontWeight", 400);
    const opacity = styleValue(element, "opacity", 1);
    const fill = styleToken(scene, element, "fillToken", "color.textLight");
    const uncertain =
      element.content?.uncertain === true ? ` data-uncertain="true"` : "";
    const locked = element.locked ? ` data-locked="true"` : "";
    return `    <text id="${element.id}" data-field="${escapeXml(element.role ?? "text")}"${locked}${uncertain} x="${element.bbox.x}" y="${element.bbox.y + element.bbox.height - 7}" fill="${escapeXml(fill)}" font-family="${escapeXml(token(scene, "font.family"))}" font-size="${fontSize}" font-weight="${fontWeight}" opacity="${opacity}">${escapeXml(text)}</text>`;
  }

  if (
    element.type === "chart" &&
    element.content?.chartType === "segmented-bar"
  ) {
    return renderSegmentedBar(
      scene,
      element,
      element.content as unknown as ChartContent,
    );
  }

  return `    <g id="${escapeXml(element.id)}" data-component="UnsupportedElement" />`;
}

function renderSegmentedBar(
  scene: SemanticScene,
  element: SceneElement,
  chart: ChartContent,
): string {
  const layouts = calculateSegmentLayout({
    facts: scene.facts,
    segments: chart.segments,
    x: chart.bar.x,
    width: chart.bar.width,
    total: chart.total,
  });
  const segmentMarkup = layouts
    .map((layout) => {
      const fill = token(scene, layout.colorToken);
      const markerFill =
        layout.id === "segment-low"
          ? token(scene, "color.accent")
          : token(scene, "color.border");
      const valueFontSize = fitFontSize(
        layout.displayValue,
        layout.width - 8,
        34,
        28,
      );
      const markerSize = 12;
      const markerPoints = [
        `${layout.centerX - markerSize / 2},${chart.markerY}`,
        `${layout.centerX + markerSize / 2},${chart.markerY}`,
        `${layout.centerX},${chart.markerY + markerSize}`,
      ].join(" ");
      return [
        `      <g id="${layout.id}" data-component="PollSegment" data-fact-id="${escapeXml(layout.factId)}" data-locked="true" data-role="${escapeXml(layout.role)}">`,
        `        <rect id="${layout.id}-bar" data-field="bar" data-fact-id="${escapeXml(layout.factId)}" data-value="${layout.rawValue}" data-derived-width="${layout.width}" x="${layout.x}" y="${chart.bar.y}" width="${layout.width}" height="${chart.bar.height}" fill="${escapeXml(fill)}" />`,
        `        <text id="${layout.id}-value" data-field="displayValue" data-fact-id="${escapeXml(layout.factId)}" data-locked="true" x="${layout.centerX}" y="${chart.valueBaselineY}" text-anchor="middle" fill="${escapeXml(token(scene, "color.text"))}" font-family="${escapeXml(token(scene, "font.family"))}" font-size="${valueFontSize}" font-weight="800">${escapeXml(layout.displayValue)}</text>`,
        `        <polygon id="${layout.id}-marker" data-field="marker" data-fact-id="${escapeXml(layout.factId)}" points="${markerPoints}" fill="${escapeXml(markerFill)}" opacity="0.9" />`,
        `        <text id="${layout.id}-label" data-field="label" data-fact-id="${escapeXml(layout.factId)}" data-locked="true" x="${layout.centerX}" y="${chart.labelY}" text-anchor="middle" fill="${escapeXml(token(scene, "color.textLight"))}" font-family="${escapeXml(token(scene, "font.family"))}" font-size="34" font-weight="800">${escapeXml(layout.label)}</text>`,
        `      </g>`,
      ].join("\n");
    })
    .join("\n");

  return [
    `    <g id="segmented-bar" data-component="SegmentedBar" data-field="chart" data-locked="true">`,
    `      <rect id="segmented-bar-border" data-field="bar-frame" x="${chart.bar.x}" y="${chart.bar.y}" width="${chart.bar.width}" height="${chart.bar.height}" fill="none" stroke="${escapeXml(token(scene, "color.border"))}" stroke-width="3" />`,
    segmentMarkup,
    `      <rect id="segmented-bar-outline" data-field="bar-outline" x="${chart.bar.x}" y="${chart.bar.y}" width="${chart.bar.width}" height="${chart.bar.height}" fill="none" stroke="${escapeXml(token(scene, "color.border"))}" stroke-width="3" />`,
    `    </g>`,
  ].join("\n");
}

function fitFontSize(
  text: string,
  availableWidth: number,
  max: number,
  min: number,
): number {
  const estimatedWidthFactor = 0.52;
  const fitted = Math.floor(
    availableWidth / Math.max(1, text.length * estimatedWidthFactor),
  );
  return Math.max(min, Math.min(max, fitted));
}

function textFromElement(scene: SemanticScene, elementId: string): string {
  const element = scene.elements.find(
    (candidate) => candidate.id === elementId,
  );
  return String(element?.content?.text ?? scene.id);
}

function styleValue(
  element: SceneElement,
  key: string,
  fallback: StyleValue,
): StyleValue {
  return element.style[key] ?? fallback;
}

function styleNumber(
  element: SceneElement,
  key: string,
  fallback: number,
): number {
  const value = styleValue(element, key, fallback);
  return typeof value === "number" ? value : fallback;
}

function styleToken(
  scene: SemanticScene,
  element: SceneElement,
  key: string,
  fallbackToken: string,
): string {
  const tokenName = element.style[key];
  return token(
    scene,
    typeof tokenName === "string" ? tokenName : fallbackToken,
  );
}

function token(scene: SemanticScene, key: string): string {
  const value = scene.theme.tokens[key];
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  throw new Error(`Missing theme token "${key}".`);
}

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
