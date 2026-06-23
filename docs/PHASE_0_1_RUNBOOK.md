# Phase 0/1 Local Runbook

Install dependencies:

```bash
npm install
```

Run checks:

```bash
npm run format:check
npm run typecheck
npm test
```

Build the deterministic poll panel reconstruction:

```bash
npm run infographic -- reconstruct \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --out outputs/poll
```

Validate an existing scene:

```bash
npm run infographic -- validate outputs/poll/scene.json
```

Apply a safe typed style patch:

```bash
npm run infographic -- patch outputs/poll/scene.json \
  --patch fixtures/specs/poll-theme-patch.json \
  --out outputs/poll-patched
```

Generate the Phase 2 static review UI:

```bash
npm run infographic -- review \
  --scene outputs/poll/scene.json \
  --validation outputs/poll/validation.json \
  --reference outputs/poll/reference-crop.png \
  --preview outputs/poll/preview.png \
  --diff outputs/poll/visual-diff.png \
  --out outputs/poll/review
```

Probe Phase 3 providers without running external services:

```bash
npm run infographic -- providers
```

Prepare local mock commands for all three external adapter slots:

```bash
npm run infographic -- prepare-adapter-fixtures --out outputs/adapter-fixtures
```

Probe configured DrawAI/VFig/OCR-to-SVG command adapters:

```bash
npm run infographic -- providers \
  --drawai-command "node scripts/adapters/mock-drawai.mjs outputs/adapter-fixtures/manual-scene.json" \
  --vfig-command "node scripts/adapters/mock-vfig.mjs" \
  --ocr-to-svg-command "node scripts/adapters/mock-ocr-to-svg.mjs"
```

Run the Phase 3 local ensemble:

```bash
npm run infographic -- ensemble \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --out outputs/poll-ensemble
```

Run the Phase 3 ensemble with all three external adapter slots configured:

```bash
npm run infographic -- ensemble \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --drawai-command "node scripts/adapters/mock-drawai.mjs outputs/adapter-fixtures/manual-scene.json" \
  --vfig-command "node scripts/adapters/mock-vfig.mjs" \
  --ocr-to-svg-command "node scripts/adapters/mock-ocr-to-svg.mjs" \
  --out outputs/poll-external-mock
```

Equivalent shortcut:

```bash
npm run adapters:prepare
npm run adapters:mock
```

Each real external command receives a JSON request on stdin and must write one of these to stdout:

- DrawAI: `{ "scene": SemanticScene }` or `{ "scenePath": "path/to/scene.json" }`
- VFig: `{ "svg": "<svg ...>" }`, `{ "svgPath": "path/to/file.svg" }`, or a full scene
- OCR-to-SVG: `{ "ocrBlocks": [...] }`, `{ "ocrPath": "path/to/ocr.json" }`, SVG, or a full scene

The pipeline still treats `fixtures/specs/news-comparison-and-poll.facts.json` as authoritative and normalizes locked facts before validation.

Expected Phase 1 outputs:

- `outputs/poll/reference-crop.png`
- `outputs/poll/scene.json`
- `outputs/poll/template.schema.json`
- `outputs/poll/semantic.svg`
- `outputs/poll/preview.png`
- `outputs/poll/visual-diff.png`
- `outputs/poll/validation.json`
- `outputs/poll/revisions.json`

Uncertain visual fields remain intentionally marked for review: source label, small brand or institution text, exact font family, and minor typography/layout differences.
