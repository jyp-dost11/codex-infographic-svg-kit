# Phase 0 Architecture Decision

## Decision

Use a small npm + TypeScript implementation for Phase 0 and Phase 1. The repository starts from a documentation/fixture kit with no existing package manager or architecture, so this phase adds the minimum local pipeline needed to produce and validate one deterministic semantic SVG reconstruction.

## Boundaries

- `fixtures/specs/news-comparison-and-poll.facts.json` is authoritative for locked labels, values, units, and sum constraints.
- `fixtures/references/news-comparison-and-poll.jpeg` is visual reference only.
- Phase 1 targets only the right-hand `mobility-opportunity-poll` segmented poll panel.
- OCR, CV, model adapters, OpenDesign, and AntV promotion remain later-phase work.

## Implementation Shape

- Zod schemas define facts, scene, chart, patch, validation, and revision contracts.
- A manually configured crop isolates the target panel.
- The scene stores a structured segmented-bar chart; segment widths are derived from `rawValue`.
- The SVG compiler emits native SVG text and primitives with semantic `data-*` metadata.
- Validators enforce locked facts, sum tolerance, SVG security, structural semantics, and chart geometry.
- Playwright Core uses a locally installed Chromium-compatible browser for preview, reference crop, and visual diff generation.

## Dependency Policy

Only lightweight npm dependencies are allowed in Phase 0/1. No heavy vision model, model download, paid API, or production OCR/CV service is added.
