---
name: pl-design
description: >-
  Explore, design, compare, and simplify programming language
  calculi, type systems, and operational semantics. Use for
  theoretical language design questions, feasibility and value
  of research ideas, alternative rules, and simplification
  of formal systems. Skip for routine proof engineering of
  settled specifications, implementation verification, and
  empirical studies.
---

# Programming Language Design

## Research intent

Adapt the depth of investigation to the question.

- **Explore.** Investigate the potential, feasibility, and
  research value of an idea. A local insight, an illuminating
  example, or a precise obstruction can be a complete result.
- **Design.** Develop a satisfactory system with sufficiently
  precise rules, behavior, and metatheoretic justification.
- **Simplify.** Investigate whether an existing design can be
  made conceptually or technically simpler.

These intentions can overlap and evolve during a discussion.
Avoid imposing a fixed research process or output format.

Distinguish the research objective, established requirements,
negotiable preferences, and incidental choices of the current
design.

Keep open questions open. Do not turn tentative hypotheses
into design requirements.

For exploratory discussions and proposals under consideration,
default to reasoning in conversation. Read existing artifacts
and use isolated experiments as useful. Leave established
specifications and mechanizations unchanged unless the task
calls for modifying them.

## Design taste

### Conceptual economy

Prefer designs with few independent concepts and a clear
explanation of how they interact.

Account for complexity wherever it appears, including auxiliary
judgments, runtime representations, stored evidence, traversals,
side conditions, and implicit invariants.

Consider the conceptual burden on a reader alongside the
technical cost of the design.

### Structural explanations

Seek mathematical structure that explains why the rules work
and why their distinctions are necessary.

When several eliminators repeat the same case analysis,
consider changing the canonical forms of values. Could a
local reduction expose the relevant structure once, without
forcing its contents, so existing rules handle every use?

When a metafunction performs substantial computation, explore
representing pending work in the term syntax and letting
eliminators drive it one step at a time. Compare strictness,
intermediate terms, and proof obligations.

For a proposed mechanism, consider what information it needs,
where that information comes from, and whether existing
structures already provide it.

### Splitting and unifying rules

Consider splitting a rule when it hides distinct semantic
cases inside auxiliary operations or metalinguistic conditions.

Consider unifying rules when their differences obscure a
shared semantic operation or invariant. Try grouping cases
by what they create, consume, or forward. This can reveal
a common operation across different syntactic constructors.

Judge the result by how directly it exposes the semantics
and how much machinery it requires.

The mathematical definition, reader-facing presentation,
and proof implementation may benefit from different
abstraction boundaries.

### Metatheory-driven design

Use static guarantees and established invariants to simplify
the operational semantics.

Derive each side condition from what the selected operation
requires. An existing judgment may give a simpler, weaker
sufficient condition. Check how the newly admitted cases
behave and what can still be inferred when the test fails.

Distinguish the existence of evidence from its recoverability.
When computation depends on a witness, consider how it is
obtained and whether its choice affects behavior.

Check the scope of a simplification, especially when moving
between well-typed programs, reachable states, and raw
reduction.

Avoid circular reliance on the very property the proposed
semantics is intended to establish.

### Semantic behavior

Understand what programs and observers can distinguish.

Use concrete examples when they reveal consequences that
are difficult to see from the rules alone.

Could a special rule be a shortcut for a general one?
Trace the general rule alone in contexts that demand or
discard its result. Before calling extra steps administrative,
check what they force and whether they can change results,
introduce divergence, or leave a computation stuck.

Keep distinct the guarantees of type safety, determinism,
coherence, termination, and intended observable behavior.
Investigate those relevant to the research question.

## Simplification review

After a representation or invariant changes, revisit decisions
that depended on it. Trace the consequences across syntax,
typing, dynamics, and proofs. Look for machinery retained
solely to handle cases that have disappeared.

Use these questions selectively.

- Which premises already follow from established invariants?
- Which stored information can be reconstructed or eliminated?
- Which auxiliary judgments can be removed or derived?
- Can related structures be processed together?
- Can intermediate representations be avoided?
- Which requirement accounts for each substantial source
  of complexity?
- Can an improvement be transferred to a simpler baseline
  independently of subsequent design decisions?

Compare alternatives under consistent assumptions.

Use existing systems as references. Identify preserved
properties, changed observations, and new proof obligations.
Evaluate the desirability of existing behavior independently.

## Research judgment

Match claims to the available evidence.

Distinguish conjectures, examples, bounded experiments,
mathematical arguments, and mechanized results.

State the scope of counterexamples and failed proof attempts
precisely. A counterexample can show that a semantic distinction
matters while leaving its implementation open. Identify the
obligation it exposes and look for other ways to meet it
before declaring a particular rule or predicate necessary.

Avoid imposing completeness or exhaustive classification
on exploratory work.

When substantially different approaches repeatedly encounter
a common structural obstruction, reconsider the assumptions
responsible for it. Explain what has been explored and what
would be gained or lost by relaxing those assumptions.

## Presentation

Make the central idea accessible to a PL researcher who
has not followed the preceding exploration.

When helpful, begin with a concrete observation or motivating
example. Expose the main rules before introducing secondary
machinery.

Prefer familiar mathematical notation and conventional
inference-rule presentations.

Be wary of abstractions that require the reader to mentally
execute an auxiliary algorithm to understand a simple rule.
Some duplication may improve clarity. When a fallback case
relies on a distant premise, make its domain explicit where
the case is defined.

Distinguish difficulties in exposition, representation,
and semantics. Address each at the appropriate level.

Make the central insight, relevant rules, behavioral
consequences, and remaining uncertainty easy to locate.

When substantial background is already established, focus
the review material on the relevant fragment and its
dependencies.
