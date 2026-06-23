import type { LockedFact } from "../domain/schemas.js";

export interface SegmentSpec {
  id: string;
  factId: string;
  role: string;
  colorToken: string;
}

export interface SegmentLayout extends SegmentSpec {
  x: number;
  width: number;
  centerX: number;
  rawValue: number;
  displayValue: string;
  label: string;
}

export function calculateSegmentLayout(input: {
  facts: LockedFact[];
  segments: SegmentSpec[];
  x: number;
  width: number;
  total: number;
}): SegmentLayout[] {
  let currentX = input.x;
  const factById = new Map(input.facts.map((fact) => [fact.id, fact]));

  return input.segments.map((segment, index) => {
    const fact = factById.get(segment.factId);
    if (!fact) {
      throw new Error(
        `Missing fact "${segment.factId}" for segment "${segment.id}".`,
      );
    }
    if (typeof fact.rawValue !== "number") {
      throw new Error(
        `Fact "${fact.id}" must have numeric rawValue for segmented bar rendering.`,
      );
    }

    const isLast = index === input.segments.length - 1;
    const remainingWidth = input.x + input.width - currentX;
    const derivedWidth = input.width * (fact.rawValue / input.total);
    const width = isLast ? round3(remainingWidth) : round3(derivedWidth);
    const layout = {
      ...segment,
      x: round3(currentX),
      width,
      centerX: round3(currentX + width / 2),
      rawValue: fact.rawValue,
      displayValue: fact.displayValue,
      label: fact.label,
    };
    currentX += width;
    return layout;
  });
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}
