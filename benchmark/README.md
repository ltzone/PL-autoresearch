# Benchmark and evaluation

Run `node benchmark/dashboard/server.mjs` from the repository root and open [the local dashboard](http://localhost:4317). The previous `node dashboard/server.mjs` command still works. This evaluation server is loopback-only. Never deploy it as the user-facing Landscape.

Use Preview Sample Data for a read-only tour. Live mode reads the pilot workspace, records ratings and reading times, and can write task files and skill snapshots. Keep the append-only review and event logs intact. Store predictions separately from human reviews.

[Replay Lab](../research/replay_bench/README.md) collects pre-intervention cases and exports selected prefixes. The existing case format is independent of the [research exchange protocol](../protocol/README.md). Use explicit authorization before admitting new data to a benchmark.

Run `node --test benchmark/dashboard/benchmark.test.mjs` on temporary fixtures. For a live experiment, freeze a fresh skill epoch with `python3 scripts/snapshot_skills.py --epoch V0 --note "Initial baseline"` only if the label is unused. Held-out and intervention replay trials must pin a frozen epoch.
