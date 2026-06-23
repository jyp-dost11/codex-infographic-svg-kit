# Architecture summary

```text
reference image + verified facts
  → crop/normalize
  → semantic scene graph
  → deterministic SVG compiler
  → fact/schema/security/geometry validators
  → PNG render + visual diff
  → typed prompt patch
  → revalidate + score
  → accept or rollback
  → reusable template
```

The image supplies layout/style evidence. The facts file supplies semantic truth.

Optional extractors must implement a shared adapter and cannot bypass validation.
