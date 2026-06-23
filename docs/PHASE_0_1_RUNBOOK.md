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

Run the Phase 3 local ensemble:

```bash
npm run infographic -- ensemble \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  --facts fixtures/specs/news-comparison-and-poll.facts.json \
  --panel mobility-opportunity-poll \
  --out outputs/poll-ensemble
```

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
