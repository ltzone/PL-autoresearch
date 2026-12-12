# <ID> · <Title> (Review Brief)

> Target reading time: 3–8 minutes. Example-driven, Unicode notation only, focused on the central insight and rule delta.

## 1. Motivation & Positive / Negative Examples

State the expressiveness or conceptual gap in 3–5 lines.

### Positive Example (Should Typecheck & Reduce)
```text
e₁ ⊢ A     e₁ ↪* v₁
```

### Negative Example (Should Be Rejected)
```text
e₂  -- why it must be rejected (e.g., ambiguous merge)
```

## 2. Core Tension & Naive Failure Trace

Show the concrete term `e` where the naive design fails (e.g., determinism fork or type loss):

```text
Naive rule: ...
Trace 1: e ↪ ... ↪ v₁
Trace 2: e ↪ ... ↪ v₂   (v₁ ≠ v₂)
```

## 3. Judgment Diff vs. Base Calculus

Base anchor calculus: `<name / paper>`

Only list **added (`+`)** and **modified (`~`)** rules. Explicitly mark every new side-condition.

```text
(+) Rule-Name
    premise₁    premise₂
    ────────────────────  [side-condition]
    Γ ⊢ e : A
```

## 4. Health Summary & Open Questions for Expert

- **Verified / Checked**: ...
- **Remaining Uncertainty**: ...
- **Structural Complexity Delta**: `+k` rules, `+m` premises, `+n` negative/syntactic side-conditions.
- **Specific Questions for Review**:
  1. ...
  2. ...
