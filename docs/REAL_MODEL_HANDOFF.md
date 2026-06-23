# Real Model Implementation Handoff

Use this document as the context handoff for implementing real DrawAI, VFig, and OCR-to-SVG/dots.mocr-svg adapters on a model-capable test server.

## Start prompt for the next agent

```text
You are working in the repository `codex-infographic-svg-kit`.

Read these files first:
- AGENTS.md
- docs/CODEX_TASK_IMAGE_TO_SEMANTIC_SVG.md
- docs/EXTERNAL_ADAPTERS.md
- docs/REAL_MODEL_HANDOFF.md
- .agents/skills/infographic-image-to-semantic-svg/SKILL.md

Goal:
Replace the current local mock external adapters with real local model command adapters for DrawAI-style scene extraction, VFig-style image-to-SVG generation, and OCR-to-SVG/dots.mocr-svg text extraction. Preserve the existing locked-fact validation pipeline. Do not let model output overwrite values in `fixtures/specs/news-comparison-and-poll.facts.json`.

Use `fixtures/references/news-comparison-and-poll.jpeg` as the reference image and `fixtures/specs/news-comparison-and-poll.facts.json` as immutable facts. The target panel is `mobility-opportunity-poll`.

First inspect the server GPU/CPU/RAM/disk, Python/conda/docker availability, and each model's official installation instructions. Then implement the real adapters one at a time behind the existing command protocol. Run validation and render comparison after each adapter.
```

## Current repository state

Latest relevant commits:

- `74cbb72` Phase 0/1 deterministic semantic SVG pipeline.
- `8bee396` Phase 2 review inspection workflow.
- `147d31c` Phase 3 provider ensemble probes.
- `07dfcf8` external reconstruction command adapters.
- `583ffd3` per-provider comparison artifacts.

Important existing commands:

```bash
npm install
npm run format:check
npm run typecheck
npm test
npm run build

npm run infographic -- reconstruct \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --out outputs/poll

npm run adapters:prepare
npm run adapters:mock
```

Mock comparison output is generated at:

```text
outputs/poll-external-mock/candidate-comparison/index.html
```

## Non-negotiable constraints

- Never modify `fixtures/specs/news-comparison-and-poll.facts.json`.
- Do not treat OCR/model text as authority over locked facts.
- All candidate output must pass existing validators before selection.
- SVG must remain sanitized: no scripts, event handlers, remote URLs, unsafe `foreignObject`, or embedded source-image-only output.
- If a model emits raster-only or unsafe SVG, keep it as evidence/provenance and fail or normalize it, but do not bypass validators.
- Heavy model downloads, vLLM servers, CUDA dependencies, or paid APIs require explicit user approval on the target server.

## Adapter protocol already implemented

The TypeScript side accepts three command slots:

```bash
--drawai-command "..."
--vfig-command "..."
--ocr-to-svg-command "..."
```

or environment variables:

```bash
DRAWAI_ADAPTER_COMMAND="..."
VFIG_ADAPTER_COMMAND="..."
OCR_TO_SVG_ADAPTER_COMMAND="..."
```

Every command receives one JSON request on stdin and writes JSON or raw SVG to stdout. See `docs/EXTERNAL_ADAPTERS.md` for the exact protocol.

Recommended output per adapter:

- DrawAI: return `{ "scenePath": "..." }` or `{ "scene": SemanticScene }`.
- VFig: return `{ "svgPath": "..." }` or `{ "svg": "<svg ...>" }`.
- OCR-to-SVG/dots.mocr-svg: return `{ "ocrBlocks": [...] }`, `{ "ocrPath": "..." }`, SVG, or a full scene.

The ensemble normalizes locked facts from the facts fixture before validation.

## Implementation plan for the model server

### 1. Server audit

Run and record:

```bash
uname -a
nvidia-smi || true
python3 --version
conda --version || true
docker --version || true
df -h .
free -h || vm_stat
```

Decide whether the server supports GPU inference, CPU fallback, or only light OCR.

### 2. Baseline repository verification

```bash
npm install
npm run format:check
npm run typecheck
npm test
npm run build
npm run adapters:prepare
npm run adapters:mock
```

Do not proceed to model installation until this baseline passes.

### 3. DrawAI-style adapter

Goal: produce a schema-compatible `SemanticScene` or a structured scene-like candidate.

Implementation:

- Create a local wrapper script such as `scripts/adapters/real-drawai.mjs` or `.py`.
- The wrapper reads stdin JSON, calls the local DrawAI pipeline, writes a scene file under `outputs/drawai/`, and returns:

```json
{
  "version": "1.0",
  "scenePath": "outputs/drawai/scene.json",
  "confidence": 0.7,
  "provenance": {
    "tool": "drawai",
    "model": "record exact model/repo/version here"
  }
}
```

If DrawAI cannot produce this repo's scene schema directly, write an intermediate normalizer. Keep locked values from the facts file, not the model.

Test:

```bash
npm run infographic -- ensemble \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --drawai-command "node scripts/adapters/real-drawai.mjs" \
  --out outputs/poll-drawai
```

### 4. VFig-style adapter

Goal: produce SVG evidence from image-to-SVG model output.

Implementation:

- Create a wrapper such as `scripts/adapters/real-vfig.mjs` or `.py`.
- Crop or pass the target panel image according to stdin `crop`.
- Run VFig/local image-to-SVG model.
- Save raw output under `outputs/vfig/raw.svg`.
- Return:

```json
{
  "version": "1.0",
  "svgPath": "outputs/vfig/raw.svg",
  "confidence": 0.5,
  "provenance": {
    "tool": "vfig",
    "model": "record exact model/repo/version here"
  },
  "uncertainFields": ["external SVG semantic mapping"]
}
```

Current TypeScript normalization treats SVG-only output as evidence and keeps the deterministic locked-fact scene for final validation. If VFig emits parseable semantic elements, add a normalizer that maps safe primitives into `SemanticScene`.

Test:

```bash
npm run infographic -- ensemble \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --vfig-command "node scripts/adapters/real-vfig.mjs" \
  --out outputs/poll-vfig
```

### 5. OCR-to-SVG / dots.mocr-svg adapter

Goal: produce text blocks and optional SVG text evidence without overwriting locked facts.

Implementation:

- Create a wrapper such as `scripts/adapters/real-ocr-to-svg.mjs` or `.py`.
- Run dots.mocr-svg or the local OCR-to-SVG engine on the cropped panel.
- Convert output to normalized OCR blocks:

```json
{
  "version": "1.0",
  "ocrBlocks": [
    {
      "id": "block-1",
      "text": "recognized text",
      "bbox": { "x": 0, "y": 0, "width": 100, "height": 20 },
      "confidence": 0.8,
      "language": "ko"
    }
  ],
  "confidence": 0.6,
  "provenance": {
    "tool": "dots.mocr-svg",
    "model": "record exact model/repo/version here"
  }
}
```

If OCR returns `25.3%` while facts say `25.2%`, the facts value must win and the OCR mismatch should remain a review item.

Test:

```bash
npm run infographic -- ensemble \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --ocr-to-svg-command "node scripts/adapters/real-ocr-to-svg.mjs" \
  --out outputs/poll-ocr
```

### 6. Combined comparison

After all three wrappers work:

```bash
npm run infographic -- ensemble \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --drawai-command "node scripts/adapters/real-drawai.mjs" \
  --vfig-command "node scripts/adapters/real-vfig.mjs" \
  --ocr-to-svg-command "node scripts/adapters/real-ocr-to-svg.mjs" \
  --out outputs/poll-real-models
```

Compare:

```text
outputs/poll-real-models/candidates.json
outputs/poll-real-models/candidate-comparison/index.html
```

## Acceptance criteria

- Baseline TypeScript/manual candidate still passes.
- Each real model adapter appears in `candidates.json` with provenance and no uncaught errors.
- Any selected candidate has `hardPass: true`.
- Locked facts display exactly:
  - `25.2%`
  - `60.6%`
  - `14.2%`
  - `높다`
  - `낮다`
  - `모른다`
- SVG security validator passes.
- Candidate comparison HTML shows all available candidates.
- Report model setup details, model versions, downloaded artifact sizes, and any deferred model due to GPU/RAM/disk limits.

## Commit strategy

Commit after each working adapter:

```bash
git add scripts/adapters docs tests src
git commit -m "Add real DrawAI command adapter"
git commit -m "Add real VFig command adapter"
git commit -m "Add real OCR-to-SVG command adapter"
git commit -m "Compare real reconstruction model candidates"
```

Keep generated `outputs/`, model weights, virtualenvs, and caches out of Git.
