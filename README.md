# PL-Autoresearch

An evaluation-based meta-study and continuous research lab for exploring whether AI agents can autonomously conduct Programming Languages (PL) research and learn reusable design judgment from expert feedback — using Disjoint Intersection Types (DIT) as the primary case study.

## Repository Structure

```text
PL-autoresearch/
├── admin/            # Human-only private notes & experiment records (agents never modify; workers never read)
├── dashboard/        # Local interactive web dashboard (Inbox, Research Map, Tree, Skills, Backlog & Metrics)
├── literature/       # Pre-experiment DIT paper corpus (.txt), catalog (index.json), and initial Feature Matrix
├── seeds/            # Read-only Lean 4 anchor calculi & binding scaffolds shared by E2/E3 explorations
├── skills/           # Versioned PL skills (active/, registry.json, frozen snapshots/ for transfer tests)
├── research/         # Experiment state: backlog.json, graph.json, reviews.jsonl, events.jsonl, replay_bench/
├── explorations/     # Self-contained per-task workspaces (explorations/R-0001/, ... + _template/)
└── scripts/          # Lightweight CLI utilities (task creation, Lean structural audit, skill snapshotting, literature scan)
```

### Why Subdirectories (`explorations/<id>/`) Instead of Git Worktrees?

Each PL idea exploration is an independent research artifact (spec, counterexamples, Lean formalization, trajectory) that does not merge into a single shared codebase. Storing each task in its own self-contained subdirectory under `explorations/`:
- Isolates parallel worker agents cleanly (each agent writes only inside its own `explorations/<id>/`),
- Keeps all succeeded, failed, and open runs directly inspectable on `main` for the dashboard and meta-analysis,
- Supports per-exploration Lean 4 formalizations (`explorations/<id>/lean/`) referencing shared base packages in `seeds/` without duplicating heavy dependencies.

(If a future task ever needs to branch an existing shared Lean repository during active execution, ephemeral worktrees can live under `.worktrees/` (gitignored) and archive final outputs into `explorations/<id>/`.)

## Quick Start

### 1. Prepare Literature Corpus
Drop `.txt` versions of related DIT papers into `literature/papers/`, then run:
```bash
python3 scripts/scan_literature.py
```
Then ask an agent to populate `literature/index.json` and `literature/feature_matrix.json` from the corpus.

### 2. Launch the Dashboard
```bash
node dashboard/server.mjs
```
Open `http://localhost:4317` in your browser.
- Includes a **Preview Sample Data** toggle (client-side only; never modifies files) so you can inspect every view before running your first batch of explorations.
- Supports **Blinded Review Mode**, automatic **Card/Brief/Full reading-time tracking**, **R0–R4 ratings**, and direct persistence to `research/reviews.jsonl`, `research/backlog.json`, `research/graph.json`, and `skills/registry.json`.

### 3. Create & Audit Explorations
```bash
# Create a new exploration workspace from template
python3 scripts/new_exploration.py --title "Can recursive opening eliminate explicit maps?" --generator Simplification --stage E1

# Compute structural Lean metrics for an exploration
python3 scripts/audit_lean.py explorations/R-0001/lean

# Freeze a skill epoch snapshot for held-out transfer experiments
python3 scripts/snapshot_skills.py --epoch V0 --note "Initial baseline before expert feedback"
```

### Expert feedback and replay

Open **Replay Lab** to freeze a pre-feedback checkpoint, collect independent local or offline replies and export a selected prefix. This works with pasted exchanges before any corpus or pilot is ready. See the [collection protocol](research/replay_bench/README.md) for privacy, data boundaries and validation.
