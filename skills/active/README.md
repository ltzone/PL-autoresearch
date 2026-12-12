# Active Skills Directory

Distilled PL research skills are organized into three categories to prevent context bloat and cross-concern interference:

- `ideation/` — Research problem selection, tension detection, literature gap analysis.
- `design/` — Semantic & typing rule design taste, anti-patterns (design smells), simplification moves.
- `verification/` — Counterexample search, bounded testing, Lean 4 formalization & proof engineering strategies.

All skill metadata, lineage, subsequent applications, and incorrect generalizations are tracked in `skills/registry.json`.
Use `python3 scripts/snapshot_skills.py --epoch V<n>` to freeze an epoch under `skills/snapshots/` before running held-out transfer evaluations.
