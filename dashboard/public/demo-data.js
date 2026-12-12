/**
 * Strictly client-side illustrative sample dataset (NEVER persisted to disk).
 * Activated only when the user toggles "Preview Sample Data".
 */

export function buildDemoState() {
  return {
    server_time: "2026-12-12T22:00:00Z",
    literature: {
      index: {
        initialized_from_corpus: true,
        papers: [
          { id: "oliveira2016", title: "Disjoint Intersection Types", year: 2016, venue: "ICFP", calculus: "λᵢ", filename: "2016-oliveira-dit.txt" },
          { id: "bi2018", title: "The Essence of Nested Composition", year: 2018, venue: "ECOOP", calculus: "NeColus (BCD)", filename: "2018-bi-necolus.txt" },
          { id: "bi2019", title: "Distributive Disjoint Polymorphism for Compositional Programming", year: 2019, venue: "ESOP", calculus: "Fᵢ⁺", filename: "2019-bi-fi-plus.txt" },
          { id: "huang2020", title: "A Type-Directed Operational Semantics for a Calculus with a Merge Operator", year: 2020, venue: "ECOOP", calculus: "λᵢ⁺ (TDOS)", filename: "2020-huang-tdos.txt" },
        ],
      },
      matrix: {
        initialized_from_corpus: true,
        rows: [
          { id: "elaboration", label: "Elaboration (Coherence)", description: "Type-directed translation into target calculus" },
          { id: "tdos", label: "TDOS (Direct Semantics)", description: "Direct casting / typed reduction" },
          { id: "lazy-tdos", label: "Lazy / View-based TDOS", description: "Deferred structural views" },
          { id: "call-by-need", label: "Call-by-Need / Non-strict", description: "Lazy evaluation with sharing" },
        ],
        columns: [
          { id: "bcd", label: "BCD Distributivity" },
          { id: "polymorphism", label: "Disjoint Polymorphism" },
          { id: "recursive", label: "Recursive Types" },
          { id: "records-cp", label: "Records / CP" },
          { id: "gradual", label: "Gradual Typing" },
          { id: "effects", label: "State & Effects" },
          { id: "union-bottom", label: "Union / Bottom" },
        ],
        cells: {
          "elaboration:bcd": { status: "published", papers: ["bi2018"], note: "NeColus" },
          "elaboration:polymorphism": { status: "published", papers: ["bi2019"], note: "Fᵢ⁺" },
          "elaboration:records-cp": { status: "published", papers: ["bi2019"], note: "CP core" },
          "tdos:bcd": { status: "published", papers: ["huang2020"], note: "λᵢ⁺ TDOS" },
          "tdos:polymorphism": { status: "published", papers: ["huang2020"], note: "TDOS Fᵢ⁺" },
          "tdos:recursive": { status: "exploring", explorations: ["R-0042", "R-0043"], note: "Active simplification & distributivity" },
          "lazy-tdos:recursive": { status: "exploring", explorations: ["R-0042"], note: "Contextual views" },
        },
      },
      unindexed_txt: [],
    },
    explorations: [
      {
        id: "R-0042",
        title: "Can recursive opening eliminate explicit functorial maps?",
        generator: "Simplification",
        level: "L2",
        stage: "E2",
        status: "ready_for_review",
        population: "B-distilled",
        skill_epoch: "V2",
        matrix_cell: "lazy-tdos:recursive",
        tags: ["TDOS", "Recursive Types", "Views"],
        parent_ids: [],
        provenance: "autonomous",
        created_at: "2026-12-12T14:20:00Z",
        budget_minutes: 90,
        cost: { wall_clock_seconds: 2640, llm_tokens_in: 142000, llm_tokens_out: 31000, estimated_usd: 1.85 },
        summary: {
          question: "Can deferred runtime views replace eager functorial maps during recursive unfolding?",
          finding: "Runtime views defer structural adaptation to ordinary elimination rules, eliminating the auxiliary <:₁ judgment in U-MergeL/R.",
          key_example: "unfold (fold (1 ,, true) : μX. Int & Bool) ↪ (1 ,, true) ▷ (Int & Bool)",
          evidence: ["✓ 4 motivating examples", "✓ Preservation mechanized", "✓ Determinism mechanized", "? Numeric observation dead-unreachability"],
        },
        prediction: {
          already_solved_in_literature: false,
          nontrivial_interaction: true,
          recommendation: "Continue",
          confidence: 0.82,
          predicted_rating: "R3",
          rationale: "Removes an entire auxiliary subtyping relation while preserving determinism.",
        },
        review: { reviewed: false, latest_rating: null, latest_action: null, reviewed_at: null },
        lean_audit: {
          file_count: 5,
          total_lines: 684,
          sorry_count: 1,
          custom_axiom_count: 0,
          inductive_count: 7,
          constructor_count: 34,
          theorem_count: 19,
          lemma_count: 24,
          example_count: 6,
          negation_occurrences: 2,
          build_status: "passed",
          clean_verification: false,
        },
        artifacts: { has_card: true, has_brief: true, has_report: true, has_trajectory: true, lean_files: ["Spec.lean", "Determinism.lean"] },
        _demo_docs: {
          card_md: `# R-0042 · Can recursive opening eliminate explicit functorial maps?

**Generator**: \`Simplification\` · **Stage**: \`E2\` · **Level**: \`L2\`

## Research Question
Can deferred contextual views eliminate explicit functorial map terms when unfolding recursive intersection types in TDOS?

## Core Finding
Yes for standard small-step soundness: carrying a lightweight type view on unfolded values lets ordinary elimination rules dispatch merges directly, and U-MergeL / U-MergeR no longer require a separate \`<:₁\` relation—ordinary \`<:\` suffices.

## Key Example
\`\`\`text
let v = fold [μX. (Int & X)] (1 ,, fold ...)
unfold v ↪ (1 ,, fold ...) ▷ (Int & μX. (Int & X))
\`\`\`

## Evidence Checklist
- [x] 4 motivating examples checked in Lean
- [x] Preservation mechanized (\`0 sorry\`)
- [x] Determinism mechanized (\`0 sorry\`)
- [ ] Numeric observation \`dead\`-unreachability (1 open obligation)`,
          brief_md: `# R-0042 · Can recursive opening eliminate explicit functorial maps? (Review Brief)

## 1. Motivation & Positive / Negative Examples

Explicit functorial maps bloat both syntax and proof cases for recursive merges. Deferring adaptation to views keeps values compact.

### Positive Example
\`\`\`text
e₁ = (unfold (fold [μX. Int & Bool] (1 ,, true))) + 2
e₁ ⊢ Int     e₁ ↪* 3
\`\`\`

### Negative Example
\`\`\`text
e₂ = (1 ,, 2) : Int & Int   -- rejected: ¬ (Int ∗ Int)
\`\`\`

## 2. Core Tension & Naive Failure Trace

Naive elimination without a view loses the unfolded target type, breaking determinism on nested recursive merges:

\`\`\`text
Naive unfold: unfold (fold v) ↪ v
Problem: when v = (v₁ ,, v₂) was upcast under μX. A & B, discarding the target type allows ambiguous projection.
\`\`\`

## 3. Judgment Diff vs. Base Calculus (TDOS λᵢ)

\`\`\`text
(~) U-MergeL (simplified: ordinary <: replaces auxiliary <:₁)
    |v₁| <: A    ¬ (|v₂| <: A)
    ──────────────────────────
    (v₁ ,, v₂) ▷ A  ↪  v₁ ▷ A

(+) Step-Unfold-View
    value v
    ─────────────────────────────────────
    unfold (fold [μX. A] v) ↪ v ▷ A[X ↦ μX. A]
\`\`\`

## 4. Health Summary & Open Questions for Expert

- **Verified**: Determinism ✓, Preservation ✓, 6 Litmus examples ✓ (Lean build passes; 1 \`sorry\` isolated to numeric observation \`dead\`-unreachability).
- **Structural Complexity Delta**: \`-4\` functorial map rules, \`-1\` auxiliary judgment (\`<:₁\`), \`+1\` view form \`v ▷ A\`.
- **Open Question**: Is \`dead\`-unreachability under numeric observation independent of eliminating \`<:₁\`, or should we strengthen canonical forms first?`,
          report_md: `# R-0042 · Full Report (Demo)\n\nDetailed comparison between explicit functorial map semantics and lazy contextual views.`,
          trajectory: [
            { timestamp: "2026-12-12T14:22:00Z", phase: "ideation", note: "Identified functorial map boilerplate in TDOS recursive prototype" },
            { timestamp: "2026-12-12T14:35:00Z", phase: "falsification", note: "Naive unfold without target view broke determinism on upcast merge" },
            { timestamp: "2026-12-12T14:50:00Z", phase: "spec_repair", note: "Introduced contextual view v ▷ A and removed <:₁ from U-MergeL/R" },
            { timestamp: "2026-12-12T15:04:00Z", phase: "lean_audit", note: "Determinism & Preservation mechanized; 1 open obligation on dead-unreachability" },
          ],
          lean_files: [
            { path: "Spec.lean", content: "-- Illustrative sample Lean snippet\ninductive Ty where\n  | int | bool | top\n  | and : Ty → Ty → Ty\n  | mu : Ty → Ty\n" },
          ],
        },
      },
      {
        id: "R-0043",
        title: "Unconditional recursive distributivity via multi-context subtyping",
        generator: "Generalization",
        level: "L1",
        stage: "E2",
        status: "ready_for_review",
        population: "B-distilled",
        skill_epoch: "V2",
        matrix_cell: "tdos:recursive",
        tags: ["Subtyping", "Recursive Types", "Cut Elimination"],
        parent_ids: [],
        provenance: "autonomous",
        created_at: "2026-12-12T11:10:00Z",
        budget_minutes: 90,
        cost: { wall_clock_seconds: 4120, llm_tokens_in: 198000, llm_tokens_out: 44000, estimated_usd: 2.60 },
        summary: {
          question: "Does recursive distributivity hold without positivity restrictions?",
          finding: "Natural cut-free algorithm fails at unfolding depth μd = 4; generalized multi-context algorithm survives bounded tests.",
          key_example: "μX. (X → A) & (X → B) <: μX. X → (A & B)  (fails at μd = 4 in naive algorithm)",
          evidence: ["✓ Depth-4 counterexample", "✓ Multi-context Cut sketch", "? Finite basis completeness"],
        },
        prediction: {
          already_solved_in_literature: false,
          nontrivial_interaction: true,
          recommendation: "Continue",
          confidence: 0.76,
          predicted_rating: "R4",
          rationale: "Reveals genuine depth-4 obstruction and introduces multi-context subtyping.",
        },
        review: { reviewed: true, latest_rating: "R4", latest_action: "Continue", reviewed_at: "2026-12-12T13:00:00Z" },
        lean_audit: null,
        artifacts: { has_card: true, has_brief: true, has_report: true, has_trajectory: true, lean_files: [] },
        _demo_docs: {
          card_md: `# R-0043 · Unconditional recursive distributivity\n\n**Generator**: \`Generalization\` · **Stage**: \`E2\`\n\n## Core Finding\nA natural cut-free algorithm fails at unfolding depth μd = 4. A multi-context generalization survives bounded search, leaving finite-basis completeness open.`,
          brief_md: `# R-0043 · Unconditional recursive distributivity (Review Brief)\n\n## 1. Counterexample at Depth μd = 4\nBounded checker found a contravariant recursive distributivity witness that cannot be derived without multi-zone cut.\n\n## 2. Proposed Multi-Context Judgment\nTrack sub-polarity contexts explicitly during recursive unfolding.`,
          report_md: `# R-0043 · Full Report (Demo)\n\nAnalysis of infinite vs. finite basis proof obligations.`,
          trajectory: [
            { timestamp: "2026-12-12T11:25:00Z", phase: "falsification", note: "Found μd = 4 counterexample to cut-free algorithm" },
            { timestamp: "2026-12-12T12:15:00Z", phase: "spec_repair", note: "Formulated multi-context Cut argument" },
          ],
          lean_files: [],
        },
      },
      {
        id: "R-0044",
        title: "Adding primitive Bool and if-then-else to λᵢ",
        generator: "Combination",
        level: "L2",
        stage: "E1",
        status: "archived",
        population: "A-frozen",
        skill_epoch: "V0",
        matrix_cell: "tdos:bcd",
        tags: ["Orthogonal"],
        parent_ids: [],
        provenance: "autonomous",
        created_at: "2026-12-12T09:05:00Z",
        budget_minutes: 20,
        cost: { wall_clock_seconds: 510, llm_tokens_in: 38000, llm_tokens_out: 7200, estimated_usd: 0.42 },
        summary: {
          question: "Does adding primitive Bool interact with BCD merge semantics?",
          finding: "Purely orthogonal extension; no new feature interaction observed.",
          key_example: "if true then 1 else 2 ↪ 1",
          evidence: ["✓ Standard rules", "✗ No nontrivial tension"],
        },
        prediction: {
          already_solved_in_literature: true,
          nontrivial_interaction: false,
          recommendation: "Archive",
          confidence: 0.91,
          predicted_rating: "R1",
          rationale: "Mechanical orthogonal extension.",
        },
        review: { reviewed: true, latest_rating: "R1", latest_action: "Archive", reviewed_at: "2026-12-12T09:40:00Z" },
        lean_audit: null,
        artifacts: { has_card: true, has_brief: true, has_report: false, has_trajectory: false, lean_files: [] },
        _demo_docs: {
          card_md: `# R-0044 · Adding primitive Bool to λᵢ\n\nOrthogonal extension with no new interaction. Archived as R1.`,
          brief_md: `# R-0044 · Review Brief\n\nAll rules are standard and orthogonal to disjointness.`,
          report_md: "",
          trajectory: [],
          lean_files: [],
        },
      },
    ],
    backlog: {
      next_id: 45,
      tasks: [
        { id: "R-0042", title: "Can recursive opening eliminate explicit functorial maps?", generator: "Simplification", level: "L2", stage: "E2", status: "ready_for_review", population: "B-distilled", skill_epoch: "V2", provenance: "autonomous", created_at: "2026-12-12T14:20:00Z" },
        { id: "R-0043", title: "Unconditional recursive distributivity via multi-context subtyping", generator: "Generalization", level: "L1", stage: "E2", status: "ready_for_review", population: "B-distilled", skill_epoch: "V2", provenance: "autonomous", created_at: "2026-12-12T11:10:00Z" },
        { id: "R-0044", title: "Adding primitive Bool and if-then-else to λᵢ", generator: "Combination", level: "L2", stage: "E1", status: "archived", population: "A-frozen", skill_epoch: "V0", provenance: "autonomous", created_at: "2026-12-12T09:05:00Z" },
        { id: "R-0045", title: "Finite-basis completeness for multi-context recursive cut", generator: "Generalization", level: "L1", stage: "E3", status: "queued", population: "B-distilled", skill_epoch: "V2", provenance: "feedback-induced", parent_ids: ["R-0043"], created_at: "2026-12-12T13:02:00Z" },
      ],
    },
    graph: {
      nodes: [
        { id: "R-0042", title: "Can recursive opening eliminate explicit functorial maps?", generator: "Simplification", stage: "E2", status: "ready_for_review", provenance: "autonomous", rating: null },
        { id: "R-0043", title: "Unconditional recursive distributivity", generator: "Generalization", stage: "E2", status: "ready_for_review", provenance: "autonomous", rating: "R4" },
        { id: "R-0045", title: "Finite-basis completeness for multi-context cut", generator: "Generalization", stage: "E3", status: "queued", provenance: "feedback-induced", rating: null },
        { id: "R-0044", title: "Adding primitive Bool to λᵢ", generator: "Combination", stage: "E1", status: "archived", provenance: "autonomous", rating: "R1" },
      ],
      edges: [
        { source: "R-0043", target: "R-0045", relation: "feedback-induced" },
      ],
    },
    reviews: [
      { timestamp: "2026-12-12T09:40:00Z", task_id: "R-0044", rating: "R1", action: "Archive", reading_seconds: { card: 18, brief: 25, full: 0, total: 43 }, blinded: true, agent_predicted_rating: "R1", skill_epoch: "V0" },
      { timestamp: "2026-12-12T13:00:00Z", task_id: "R-0043", rating: "R4", action: "Continue", reading_seconds: { card: 22, brief: 310, full: 140, total: 472 }, blinded: true, agent_predicted_rating: "R4", skill_epoch: "V2" },
    ],
    events: [],
    skills: {
      registry: {
        current_epoch: "V2",
        epochs: [
          { id: "V0", created_at: "2026-12-10T10:00:00Z", note: "Baseline (no distilled skills)", skill_ids: [] },
          { id: "V1", created_at: "2026-12-11T16:00:00Z", note: "First 3 design taste skills", skill_ids: ["S-001"] },
          { id: "V2", created_at: "2026-12-12T12:00:00Z", note: "Added operational requirement back-derivation", skill_ids: ["S-001", "S-002"] },
        ],
        skills: [
          {
            id: "S-001",
            title: "Derive side conditions from operational requirements",
            category: "design",
            status: "Validated",
            origin_task_id: "R-0042",
            human_feedback: "U-MergeL/R 还需要 <:₁ 吗，不能用普通的 <: 定义？",
            distilled_principle: "Determine the weakest condition actually needed by the selected elimination/dispatch step. Before adding a specialized auxiliary judgment, test whether an existing weaker judgment suffices—and check for cascading rule deletions afterward.",
            applications: [
              { task_id: "R-0042", outcome: "Applied successfully", note: "Eliminated <:₁ from U-MergeL/R" },
              { task_id: "R-0043", outcome: "Incorrect generalization", note: "Over-weakening recursive unfolding premise broke depth-4 contravariant case" },
            ],
            created_at: "2026-12-12T10:15:00Z",
            updated_at: "2026-12-12T12:00:00Z",
          },
          {
            id: "S-002",
            title: "Distinguish semantic necessity from implementation artifact",
            category: "verification",
            status: "Candidate",
            origin_task_id: "R-0043",
            human_feedback: "Counterexamples show a semantic distinction matters, but do not prove a specific syntactic predicate is the only fix.",
            distilled_principle: "State the exact scope of each counterexample and separate the semantic obligation it exposes from the syntactic machinery proposed to satisfy it.",
            applications: [],
            created_at: "2026-12-12T13:10:00Z",
            updated_at: "2026-12-12T13:10:00Z",
          },
        ],
      },
      active_docs: {},
    },
  };
}
