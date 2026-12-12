# Lean 4 Seed Calculi (`seeds/`)

Place shared, read-only Lean 4 anchor calculi and variable-binding scaffolds here (e.g., `seeds/lambda-i-tdos/`, `seeds/fi-plus-base/`).

Why keep seeds separate from `explorations/`?
- Avoids confounding PL design ability with repetitive variable-binding boilerplate.
- Lets E2/E3 explorations reference a stable base calculus and report clean Judgment Diffs (`+` / `~`) in their 2–3 page Review Brief.
- Keeps compiled `.lake/` artifacts minimal across dozens of parallel explorations.
