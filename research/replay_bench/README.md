# Replay & Held-Out Benchmark (`research/replay_bench/`)

Store frozen pre-intervention research states and held-out transfer test prompts here:

- `replay_bench/interventions/` — Snapshots of research state `S` immediately prior to a high-value human intervention (used for RQ4 Human Intervention Replay).
- `replay_bench/holdout/` — Frozen exploration tasks excluded from the active feedback loop (used for RQ3 zero-expert cross-epoch transfer tests comparing `Skill_V0`, `Skill_V3`, `Skill_V6`, ...).

## Replay Lab

Run `node dashboard/server.mjs` locally and choose **Replay Lab**. This is a manual checkpoint collector. It does not connect to a model, read chat history or run experiments.

1. Paste a question and the exact pre-reply context, or choose **Prepare a replay case** in the Inbox to edit a copy of the card and brief. Check for outcome hints, personal data and private research before freezing. The source note and parent link stay local. A new checkpoint needs its own self-contained context. Linking never copies previous turns.
2. **Respond locally** opens an independent form. For collaborators, inspect **Download offline review** and distribute just that HTML yourself. Each recipient opens it in a browser and returns JSON for **Import responses**. Do not expose the curator server to collaborators. It has no accounts or access controls.
3. Record verbatim messages in order, or indicate no intervention or uncertainty. No score is preselected. A sequence of hints written together has no intervening model turns. Use a separate linked checkpoint after each actual model turn. Distinguish first exposure, prior knowledge and historical transcription. The timer measures visible, unpaused session time, including typing. Historical entry times measure transcription only.
4. Select a response and a message prefix. Select an existing frozen epoch to export a model input. A registry label alone is insufficient. Use **Skill Evolution** to freeze a snapshot if needed. The exported JSON pins the epoch by name. A separate runner must supply the appropriate skill from that snapshot and keep the registry, other cases, outcomes and evaluator notes outside the model context. The prefix counts messages, not information content.

Raw cases and replies live in the gitignored `interventions/private/` directory. Back them up privately. The study alias is self-reported. The SHA-256 digest binds the question and context to a case ID and detects mismatches, without authenticating contributors. Reimporting the same reply ID is idempotent. Distinct submissions from one alias are retained. Internal replay consent does not authorize publication. Check permission separately for pasted conversations and sharing materials with other people or providers. No keystrokes or unfinished drafts are saved. The ordinary Inbox review log is separate.

Run `node --test benchmark/dashboard/benchmark.test.mjs` to check isolation, reply validation, duplicate handling and prefix exports on temporary data.
