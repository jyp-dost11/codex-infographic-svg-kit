---
name: infographic-image-to-semantic-svg
description: Reconstruct supplied news infographic PNG/JPEG images into editable semantic SVG, scene JSON, and reusable templates with locked facts, deterministic chart rendering, validation, prompt-safe typed patches, and rollback. Use for infographic screenshot vectorization, image-to-SVG reconstruction, or prompt-editable news graphics. Do not use for unconstrained artistic image generation.
---

# Infographic Image to Semantic SVG

Follow `docs/CODEX_TASK_IMAGE_TO_SEMANTIC_SVG.md` as the primary workflow and architecture reference.

## Required behavior

1. Inspect the repository and existing tooling before proposing changes.
2. Identify the exact target panel or crop; do not recreate browser/video-player chrome unless explicitly requested.
3. Treat a facts/spec file as the semantic source of truth.
4. Never allow OCR, visual inference, or a prompt patch to overwrite locked facts.
5. Produce semantic SVG with native text and meaningful groups, not a single embedded bitmap.
6. Reconstruct charts from structured values, not traced pixel widths.
7. Apply prompt edits through typed patches.
8. Run fact, schema, security, structure, geometry, and render checks.
9. Save revisions and rollback failed or degraded changes.
10. Do not download heavy models or call paid APIs without explicit approval.

## Default staged workflow

- Phase 0: schemas, interfaces, validators, architecture decision.
- Phase 1: deterministic reconstruction of one known reference panel.
- Stop and obtain approval.
- Phase 2: OCR/CV and review UI.
- Phase 3: optional reconstruction-model adapters.
- Phase 4: OpenDesign prompt editing and AntV/template promotion.

## Expected outputs

```text
semantic.svg
scene.json
template.schema.json
validation.json
preview.png
visual-diff.png
revisions.json
```

## Completion response

State:

- what was implemented;
- what remained manual;
- uncertain OCR or visual fields;
- validators and tests run;
- output artifact paths;
- next phase requiring approval.
