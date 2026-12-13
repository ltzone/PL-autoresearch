# Autoresearch

This module owns the research workflow design. The [public protocol](../protocol/README.md) describes inputs and outputs. Forma handles interaction and execution infrastructure. Benchmark handles evaluation. No automatic dispatcher is running as part of this module.

## Pilot workflow

The existing tools use fixed repository paths. They can write local research state. Keep the public checkout free of personal data and use a private working copy for experiments. Run from its root.

1. Index existing text papers with `python3 scripts/scan_literature.py`. Review the catalog and matrix manually. An empty matrix cell records a gap in this corpus.
2. Create an isolated workspace with `python3 scripts/new_exploration.py --title "A synthetic question" --generator Simplification --stage E1`. Preserve every outcome, including failure.
3. Follow [the lab protocol](../AGENTS.md) for examples and counterexamples at E1, prototype development at E2 and mechanization at E3. Keep the original prediction separate from the later review.
4. Run `python3 scripts/audit_lean.py explorations/R-0001/lean` against the selected workspace. Structural metrics alone do not establish a theorem.

The template remains under [explorations](../explorations/_template/) and read-only foundations remain in [seeds](../seeds/). Future survey, ideation and execution workflows will use private workspace inputs.
