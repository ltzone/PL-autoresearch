# AGENTS.md — PL-Autoresearch Lab Protocol

This repository hosts an evaluation-based meta-study on automated Programming Languages (PL) research, using Disjoint Intersection Types (DIT) as the primary experimental domain.

## 1. Strict Access & Hygiene Rules

1. **`admin/` is HUMAN-ONLY (strictly off-limits to agents).**
   - NEVER create, edit, move, or delete any file inside `admin/`.
   - Autonomous research agents executing exploration tasks (E1/E2/E3) MUST NOT read `admin/` so experimental trials remain uncontaminated by private researcher notes or future hypotheses.
2. **Isolation of Explorations (`explorations/<id>/`).**
   - Each research task runs in its own self-contained subdirectory `explorations/<id>/` (e.g., `explorations/R-0001/`).
   - An exploration worker may ONLY write inside its assigned `explorations/<id>/` directory.
   - All outcomes — successful, failed, counterexample-refuted, timed-out, or open — MUST be preserved. Never delete failed attempts.
3. **Append-Only Experiment Logs.**
   - `research/reviews.jsonl` and `research/events.jsonl` are append-only audit trails. Never rewrite or delete historical entries.
4. **Blinded Evaluation Discipline.**
   - Exploration agents record their own pre-review predictions in `explorations/<id>/prediction.json` BEFORE human review.
   - Human reviews are recorded via the dashboard (`research/reviews.jsonl`) without overwriting agent predictions.
5. **Skill Freeze Discipline.**
   - Frozen snapshots under `skills/snapshots/V*/` are immutable once created. Held-out transfer and intervention-replay trials must pin an explicit `skill_epoch` (e.g., `V0`, `V3`).

## 2. Notation & Presentation Conventions

- Use readable **Unicode mathematical notation** in Markdown specs, briefs, cards, and console discussions (e.g., `λᵢ`, `Fᵢ`, `Fᵢ⁺`, `⊢`, `<:`, `∗`, `,,`, `&`, `⊤`, `⊥`, `↪`, `∀ (X ∗ A). B`, `μX. A`, `¬`). Avoid raw LaTeX delimiters unless authoring a `.tex` manuscript.
- Distinguish clearly between conjectures, concrete examples, bounded tests, pen-and-paper arguments, and Lean-mechanized theorems.

## 3. Exploration Depth Stages

- **E1 (Exploration, ~10–20 min budget)**: Formulate problem, check `literature/`, construct concrete motivating examples and naive counterexamples, perform initial mathematical analysis, write `card.md` and `brief.md`.
- **E2 (Development, ~1–2 h budget)**: Deepen design, test alternatives, construct Lean prototype / basic property checks (`lean/`), refine `brief.md` and `report.md`, run `scripts/audit_lean.py`.
- **E3 (Verification, task-scoped budget)**: Full Lean 4 mechanization (zero `sorry`, clean `#print axioms`), systematic comparison against `literature/`, paper-ready synthesis.

## 4. Required Artifacts per Exploration (`explorations/<id>/`)

- `meta.json`: Structured metadata (id, title, generator, stage, population, skill_epoch, status, parent_ids, provenance, metrics, cost).
- `prediction.json`: Agent's pre-review self-assessment (novelty, interaction non-triviality, continue recommendation, predicted R0–R4 distribution, confidence).
- `card.md`: 15–30 second Inbox Card (research question, core finding, 1 key example, evidence checklist).
- `brief.md`: 2–3 page Example-Driven Review Brief following the 4-part protocol:
  1. Motivation & Positive/Negative Examples
  2. Core Tension & Naive Failure Trace
  3. Judgment Diff against Base Calculus (only `+` / `~` rules, highlighting side-conditions)
  4. Automated Health Badge & Open Questions for Expert Review
- `report.md`: Full mathematical exploration, failed branches, and literature comparison.
- `trajectory.jsonl`: Timestamped trace of exploration milestones, counterexamples, spec revisions, and Lean checks.
- `lean/`: Optional (required in E2/E3) self-contained Lean 4 project for the exploration.
