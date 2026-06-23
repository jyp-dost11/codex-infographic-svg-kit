# Codex Implementation Task: Infographic Image → Semantic SVG → Reusable News Template

## 0. Execution instruction

Treat this document as the source of truth.

Before editing code:

1. inspect the repository, package manager, existing architecture, test commands, and design tooling;
2. write a short implementation plan mapped to the phases below;
3. implement **Phase 0 and Phase 1 only** unless the user explicitly authorizes later phases;
4. do not install or download heavy vision models or call paid APIs in the initial implementation;
5. finish with tests, a rendered preview, validation reports, and a concise gap analysis.

The initial reference fixture is:

```text
fixtures/references/news-comparison-and-poll.jpeg
```

The immutable facts input is:

```text
fixtures/specs/news-comparison-and-poll.facts.json
```

The first MVP target is the **right-hand segmented poll panel**. The video player chrome and surrounding webpage are not part of the target graphic.

---

## 1. Product goal

Create an open-source, model-agnostic pipeline that accepts a news infographic screenshot or PNG/JPEG plus an optional verified facts file and produces:

```text
semantic.svg
scene.json
template.schema.json
validation.json
preview.png
visual-diff.png
```

The result must be meaningfully editable rather than merely visually traced.

A good result has:

- text as native `<text>` nodes;
- bars, circles, panels, arrows, and dividers as native SVG primitives;
- chart values represented as structured data and re-rendered deterministically;
- semantic groups and stable IDs;
- locked factual fields linked to facts by ID;
- prompt-editable style and layout without altering facts;
- enough structure to promote the reconstruction into a reusable AntV/custom SVG news template.

---

## 2. Core principle

> Use AI to propose structure; use deterministic code to render and verify it.

The source image is authoritative for:

- approximate layout,
- visual hierarchy,
- color relationships,
- typography roles,
- icon and chart placement.

The facts/spec file is authoritative for:

- numbers,
- units,
- labels,
- dates,
- region IDs,
- sources,
- comparison direction.

OCR or a vision model may propose text, but it must not overwrite a locked fact.

---

## 3. Non-goals for the MVP

Do not attempt the following in Phase 0 or Phase 1:

- perfect automatic reconstruction of arbitrary infographic genres;
- automatic factual verification from the screenshot alone;
- production integration with DrawAI, VFig, dots.mocr-svg, OpenDesign, or a paid image API;
- full video-player screenshot removal by a learned segmentation model;
- animation export;
- multi-user editing;
- font identification with guaranteed exactness.

Provide adapter interfaces and extension points, but keep the first implementation deterministic and runnable locally.

---

## 4. Target user flow

```text
reference image + verified facts
        ↓
input normalization / crop
        ↓
scene proposal or manually seeded scene
        ↓
semantic scene graph
        ↓
SVG compiler
        ↓
fact + schema + security + geometry validation
        ↓
PNG render and visual comparison
        ↓
typed prompt patch
        ↓
re-render, validate, score, accept or rollback
        ↓
reusable template package
```

---

## 5. Recommended module boundaries

Follow the current repository conventions. If the repository is empty, use a structure similar to:

```text
apps/
  studio/                 optional browser preview/editor
packages/
  domain/                 schemas and types
  scene/                  scene graph helpers
  svg-compiler/           Scene → sanitized semantic SVG
  validators/             facts, schema, SVG security, geometry
  render/                 SVG → PNG and screenshots
  visual-diff/            reference/candidate comparison
  extractors/             optional OCR/CV/model adapters
  prompt-patches/         typed patch schema and executor
  harness/                revisions, scoring, rollback
  antv-adapter/           later: structured chart/template rendering
cli/                      convert, validate, patch, render commands
fixtures/
  references/
  specs/
outputs/                   ignored generated artifacts
```

Do not force a monorepo if the existing repository has a different structure.

---

## 6. Domain contract

Define a versioned scene schema. A representative shape is below; adapt it to the codebase.

```ts
type ElementType =
  | 'text'
  | 'rect'
  | 'circle'
  | 'line'
  | 'path'
  | 'icon'
  | 'image'
  | 'chart'
  | 'group';

interface SemanticScene {
  version: '1.0';
  id: string;
  canvas: {
    width: number;
    height: number;
    viewBox: [number, number, number, number];
    background?: string;
  };
  source: {
    imagePath: string;
    crop?: { x: number; y: number; width: number; height: number };
  };
  theme: {
    tokens: Record<string, string | number>;
  };
  facts: LockedFact[];
  elements: SceneElement[];
  groups: SceneGroup[];
  metadata: {
    templateCandidate?: string;
    uncertainFields: string[];
  };
}

interface LockedFact {
  id: string;
  label: string;
  displayValue: string;
  rawValue?: number | string;
  unit?: string;
  locked: boolean;
}

interface SceneElement {
  id: string;
  type: ElementType;
  bbox: { x: number; y: number; width: number; height: number };
  role?: string;
  factId?: string;
  locked?: boolean;
  style: Record<string, string | number>;
  content?: Record<string, unknown>;
  confidence?: number;
}
```

Validate serialized scene data with Zod or JSON Schema.

---

## 7. Semantic SVG contract

Generated SVG must:

- have a stable `viewBox`;
- use semantic groups;
- include stable IDs;
- attach metadata attributes where relevant;
- preserve native text;
- avoid scriptable or remote content.

Representative output:

```xml
<svg viewBox="0 0 960 540" role="img" aria-labelledby="title desc">
  <title id="title">사회·경제적 지위 상승 가능성 여론조사</title>
  <desc id="desc">높다 25.2%, 낮다 60.6%, 모른다 14.2%</desc>

  <g id="poll-panel" data-component="SegmentedPoll">
    <text id="headline" data-field="question">...</text>

    <g id="segment-high" data-component="PollSegment" data-fact-id="fact-high" data-locked="true">
      <rect ... />
      <text data-field="displayValue">25.2%</text>
      <text data-field="label">높다</text>
    </g>
  </g>
</svg>
```

Hard failures:

- `<script>`;
- inline event handlers;
- remote `href` or `url()` resources;
- unapproved `<foreignObject>`;
- locked fact text mismatch;
- all text converted to paths;
- SVG containing only one embedded copy of the source bitmap.

---

## 8. Chart reconstruction rule

Do not trace a chart as arbitrary pixel paths when its structure can be represented as data.

For the poll panel, create a structured chart specification similar to:

```json
{
  "type": "segmented-bar",
  "orientation": "horizontal",
  "segments": [
    { "factId": "fact-high", "role": "secondary" },
    { "factId": "fact-low", "role": "accent" },
    { "factId": "fact-unknown", "role": "neutral" }
  ],
  "total": 100
}
```

The renderer must derive segment widths from `rawValue`; visual length must never be authored independently of the value.

Phase 1 may use a local custom SVG renderer. Add an AntV/G2/VChart adapter only in a later phase if it improves maintainability.

---

## 9. Typed prompt patches

Prompt-based edits must compile into a typed operation list rather than free-form SVG mutation.

Initial allowed operations:

```ts
type PatchOperation =
  | { op: 'setThemeToken'; token: string; value: string | number }
  | { op: 'setLayoutVariant'; componentId: string; variant: string }
  | { op: 'moveElement'; elementId: string; dx: number; dy: number }
  | { op: 'resizeElement'; elementId: string; scale: number }
  | { op: 'setTypographyRole'; elementId: string; role: string }
  | { op: 'toggleOptionalElement'; elementId: string; visible: boolean }
  | { op: 'replaceIcon'; elementId: string; assetId: string };
```

Disallowed operations:

- change a fact's value, unit, label, date, source, or region ID;
- inject arbitrary markup;
- add remote assets;
- remove source attribution when it is verified and required;
- modify the facts file.

The patch executor must validate before committing a revision.

---

## 10. Harness and rollback

Maintain revision state:

```ts
interface RevisionRecord {
  revision: number;
  parentRevision?: number;
  scenePath: string;
  svgPath: string;
  validationPath: string;
  previewPath: string;
  hardPass: boolean;
  score?: number;
  accepted: boolean;
  reason?: string;
}
```

Loop:

```text
propose patch
→ apply to a copy
→ compile SVG
→ run hard validators
→ render preview
→ calculate soft score / visual diff
→ accept only if valid and not worse than policy threshold
→ otherwise retain or restore best revision
```

Hard validators always outrank visual similarity.

---

## 11. Validators

### Fact validator

- every displayed locked value maps to an existing fact ID;
- displayed text exactly matches the verified display string;
- percentage sum satisfies the configured tolerance;
- locked fields are immutable across revisions.

### SVG security validator

- reject scripts, handlers, remote links, unsafe URLs, and unapproved foreign objects;
- optionally restrict allowed tags and attributes;
- report embedded raster assets separately.

### Structural validator

- required semantic groups and IDs exist;
- text is represented by `<text>`;
- chart segments are represented as separate elements;
- source dimensions and viewBox are valid.

### Geometry validator

- no required element lies outside the safe area;
- no text box exceeds its assigned slot;
- labels do not collide with chart segments;
- rendered chart proportions match facts within tolerance.

### Visual comparison

Generate:

- candidate PNG;
- reference crop PNG;
- alpha overlay or difference image;
- machine-readable layout/color similarity metrics when practical.

Visual similarity is diagnostic, not permission to violate facts.

---

## 12. Optional extractor/model adapters

Create interfaces only in the initial phases.

```ts
interface ReconstructionCandidateProvider {
  readonly id: string;
  isAvailable(): Promise<boolean>;
  extract(input: {
    imagePath: string;
    crop?: { x: number; y: number; width: number; height: number };
    factsPath?: string;
  }): Promise<ReconstructionCandidate>;
}
```

Future candidates may include:

- an orchestration pipeline such as DrawAI;
- native image-to-SVG models such as VFig-like or OCR-to-SVG models;
- VTracer for deterministic flat-icon or map fallback;
- a Korean OCR provider;
- asset-library matching;
- AntV-based deterministic chart reconstruction.

Requirements for all integrations:

- optional dependency or external process adapter;
- capability probe;
- timeout and error isolation;
- provenance metadata;
- no silent fallback to paid services;
- no model download without explicit approval;
- candidate output must pass the same validators as manually built scenes.

Do not assume a named project or model is installed or API-compatible. Verify availability before integration.

---

## 13. Phase plan

### Phase 0 — Repository audit and contracts

Deliverables:

- repository and build-system audit;
- architecture decision note;
- scene, fact, chart, patch, validation, and revision schemas;
- CLI/API contract;
- test strategy;
- generated-output ignore rules.

Acceptance:

- schemas parse the provided facts fixture;
- invalid locked-fact mutations fail tests;
- no heavy model dependency added.

### Phase 1 — Deterministic right-panel reconstruction

Target: the right segmented poll panel in `news-comparison-and-poll.jpeg`.

Implement:

1. a configured crop for the panel;
2. a manually seeded or rule-derived semantic scene using the verified facts;
3. deterministic SVG compilation;
4. percentage-derived segment widths;
5. semantic IDs and `data-fact-id` metadata;
6. SVG sanitization and fact validation;
7. PNG rendering;
8. visual-diff output;
9. a minimal CLI;
10. at least one safe typed style patch followed by validation and rollback support.

Suggested CLI:

```bash
# Build from verified facts and reference geometry
pnpm infographic reconstruct \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --out outputs/poll

# Validate an existing scene or SVG
pnpm infographic validate outputs/poll/scene.json

# Apply a safe prompt-equivalent typed patch
pnpm infographic patch outputs/poll/scene.json \
  --patch fixtures/specs/poll-theme-patch.json
```

Adapt command syntax to the repository tooling.

Expected outputs:

```text
outputs/poll/reference-crop.png
outputs/poll/scene.json
outputs/poll/semantic.svg
outputs/poll/preview.png
outputs/poll/visual-diff.png
outputs/poll/validation.json
outputs/poll/revisions.json
```

Phase 1 acceptance criteria:

- 25.2%, 60.6%, and 14.2% display exactly;
- the sum validator passes;
- widths are derived from raw values;
- text is native SVG text;
- no script or remote asset exists;
- a color-token patch changes style without changing facts;
- an attempted fact mutation is rejected;
- generated SVG opens in a browser and renders to PNG;
- tests and type checks pass;
- the implementation documents remaining typography/layout differences.

Stop after Phase 1 and request approval before Phase 2.

### Phase 2 — Generic extraction and review UI

Later work:

- OCR candidate adapter;
- simple color/shape geometry extraction;
- manual correction UI;
- semantic element inspector;
- side-by-side/overlay comparison;
- uncertain-field review queue.

### Phase 3 — Candidate model adapters and ensemble

Later work:

- run multiple available reconstruction providers;
- normalize candidates into the shared scene schema;
- choose or merge candidates by element type;
- keep text/facts governed by verified inputs;
- record provider/version/provenance.

### Phase 4 — OpenDesign and reusable template promotion

Later work:

- expose semantic SVG, scene JSON, and reference PNG to OpenDesign;
- translate prompt edits into typed patches;
- preserve fact locks;
- revalidate after each patch;
- promote accepted scenes into reusable template components;
- optionally map charts to AntV/G2/VChart specs.

---

## 14. Testing requirements

Minimum tests for Phase 1:

- facts schema success and failure cases;
- percentage sum validation;
- fact immutability across patches;
- chart width calculation;
- SVG sanitizer rejection cases;
- semantic SVG snapshot or structural assertions;
- renderer smoke test;
- CLI success and invalid-input exit codes;
- rollback when a patch fails hard validation.

Prefer structural assertions over brittle full-string SVG snapshots.

---

## 15. Definition of done for this Codex task

This task is complete only when Codex provides:

1. an implemented Phase 0 and Phase 1;
2. generated poll-panel artifacts under an output directory;
3. test/typecheck/build results;
4. a short README with the exact local commands;
5. a report of uncertain visual details rather than invented facts;
6. no unapproved heavy model/API integration;
7. a clear request for approval before proceeding to automatic OCR/model extraction.
