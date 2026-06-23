# Repository Instructions for Codex

## Project mission

Build a trustworthy pipeline that reconstructs a supplied news infographic PNG/JPEG into:

1. editable semantic SVG,
2. machine-readable `scene.json`,
3. reusable `template.schema.json`,
4. validation and visual-diff reports.

The source image is a **visual reference**, not the authority for factual values. Verified facts come from a separate facts/spec file.

## Non-negotiable rules

- Never change a locked number, unit, label, region ID, date, or source.
- Never treat OCR output as final truth when a facts/spec file is present.
- Keep recognized text as native SVG `<text>` wherever possible; do not convert it to paths.
- Prefer deterministic SVG primitives and chart rendering over generative raster reconstruction.
- Do not download multi-gigabyte models, add paid APIs, call external model services, or add production dependencies without explicit approval.
- Optional model integrations must sit behind adapters and feature flags.
- Preserve reference images unchanged under `fixtures/references/`.
- Sanitize SVG: no scripts, event handlers, remote URLs, untrusted foreign objects, or unexpected filesystem references.
- Any automatic prompt-based edit must be expressed as a typed patch and must not mutate locked facts.
- Keep revision history and restore the best valid revision when a change fails validation.
- Run the repository's formatter, type checker, unit tests, and relevant render/visual checks before reporting completion.

## Implementation preferences

- Inspect and follow the existing repository stack first.
- For a new TypeScript implementation, prefer TypeScript, Zod or JSON Schema, SVG DOM, and Playwright-based render verification.
- Separate domain schemas, SVG compilation, extraction adapters, validators, and UI.
- Store semantic identifiers in SVG attributes such as `data-component`, `data-field`, `data-fact-id`, and `data-locked`.
- Use the task document in `docs/CODEX_TASK_IMAGE_TO_SEMANTIC_SVG.md` as the product and architecture source of truth.

## Completion reporting

Report:

- files changed,
- commands run and their results,
- generated artifact paths,
- validation failures or uncertain OCR fields,
- deferred work and why it was deferred.
