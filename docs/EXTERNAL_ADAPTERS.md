# External Adapter Setup

This project does not bundle or download heavyweight reconstruction models. External tools are connected through local command adapters so they can be tested without changing the locked-fact pipeline.

## Supported command slots

- `DRAWAI_ADAPTER_COMMAND` or `--drawai-command`
- `VFIG_ADAPTER_COMMAND` or `--vfig-command`
- `OCR_TO_SVG_ADAPTER_COMMAND` or `--ocr-to-svg-command`

Each command receives one JSON request on stdin:

```json
{
  "version": "1.0",
  "providerId": "vfig-command-adapter",
  "outputMode": "svg",
  "imagePath": "/absolute/path/to/reference.jpeg",
  "factsPath": "/absolute/path/to/facts.json",
  "panelId": "mobility-opportunity-poll",
  "crop": { "x": 789, "y": 133, "width": 743, "height": 593 },
  "lockedFacts": [],
  "constraints": { "sum": 100, "sumTolerance": 0.05 }
}
```

The command must write JSON or raw SVG to stdout.

## Output protocol

DrawAI-style scene output:

```json
{
  "version": "1.0",
  "scenePath": "outputs/adapter-fixtures/manual-scene.json",
  "confidence": 0.81,
  "provenance": { "tool": "drawai-local" }
}
```

VFig-style SVG output:

```json
{
  "version": "1.0",
  "svgPath": "outputs/vfig/semantic.svg",
  "confidence": 0.57,
  "provenance": { "tool": "vfig-local" }
}
```

OCR-to-SVG or dots.mocr-svg-style evidence:

```json
{
  "version": "1.0",
  "ocrBlocks": [
    {
      "id": "block-1",
      "text": "25.2%",
      "bbox": { "x": 100, "y": 100, "width": 50, "height": 20 },
      "confidence": 0.83,
      "language": "ko"
    }
  ],
  "confidence": 0.54
}
```

If a command returns a complete `scene` or `scenePath`, it participates as a schema-compatible scene candidate. If it returns SVG/OCR evidence only, the pipeline records the external evidence in provenance and keeps locked facts governed by the facts file.

## Local mock test

```bash
npm run adapters:prepare
npm run adapters:mock
```

This runs all three command slots with local mock scripts:

- `scripts/adapters/mock-drawai.mjs`
- `scripts/adapters/mock-vfig.mjs`
- `scripts/adapters/mock-ocr-to-svg.mjs`

Expected output:

- `outputs/poll-external-mock/candidates.json`
- `outputs/poll-external-mock/semantic.svg`
- `outputs/poll-external-mock/validation.json`
- `outputs/poll-external-mock/preview.png`

## Heavy model boundary

Do not download model weights, start vLLM servers, call paid APIs, or add production model dependencies without explicit approval. Tools such as dots.mocr-svg may require PyTorch/vLLM and model weights; connect them only through the command slots above after the local environment is intentionally prepared.
