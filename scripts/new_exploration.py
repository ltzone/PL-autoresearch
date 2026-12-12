#!/usr/bin/env python3
"""Create a new self-contained exploration directory under explorations/ and register it."""

import argparse
import datetime
import json
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXPLORATIONS_DIR = ROOT / "explorations"
TEMPLATE_DIR = EXPLORATIONS_DIR / "_template"
BACKLOG_PATH = ROOT / "research" / "backlog.json"
GRAPH_PATH = ROOT / "research" / "graph.json"
EVENTS_PATH = ROOT / "research" / "events.jsonl"
REGISTRY_PATH = ROOT / "skills" / "registry.json"

GENERATORS = [
    "Combination",
    "Simplification",
    "Generalization",
    "Explanation",
    "Unification",
    "Counterexample",
    "Application",
    "Analogy",
]


def now_iso() -> str:
    return datetime.datetime.now().astimezone().isoformat(timespec="seconds")


def load_json(path: pathlib.Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: pathlib.Path, data: dict) -> None:
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def append_jsonl(path: pathlib.Path, record: dict) -> None:
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Create and register a new PL exploration task.")
    parser.add_argument("--title", required=True, help="Short title of the research question")
    parser.add_argument("--generator", default="Simplification", choices=GENERATORS)
    parser.add_argument("--level", default="L2", choices=["L1", "L2", "L3", "L4"])
    parser.add_argument("--stage", default="E1", choices=["E1", "E2", "E3"])
    parser.add_argument("--population", default="B-distilled")
    parser.add_argument("--provenance", default="autonomous",
                        choices=["autonomous", "human", "feedback-induced", "counterexample-induced", "transfer"])
    parser.add_argument("--parent", action="append", default=[], help="Parent exploration ID (repeatable)")
    parser.add_argument("--matrix-cell", default=None, help="Optional row:col cell key, e.g. tdos:recursive")
    parser.add_argument("--budget", type=int, default=None, help="Budget in minutes")
    parser.add_argument("--tag", action="append", default=[], help="Tag (repeatable)")
    args = parser.parse_args()

    backlog = load_json(BACKLOG_PATH)
    graph = load_json(GRAPH_PATH)
    registry = load_json(REGISTRY_PATH)

    next_num = int(backlog.get("next_id", 1))
    task_id = f"R-{next_num:04d}"
    target_dir = EXPLORATIONS_DIR / task_id
    if target_dir.exists():
        print(f"Error: {target_dir} already exists", file=sys.stderr)
        return 1

    shutil.copytree(TEMPLATE_DIR, target_dir)

    ts = now_iso()
    budget = args.budget if args.budget is not None else {"E1": 20, "E2": 90, "E3": 240}[args.stage]
    skill_epoch = registry.get("current_epoch", "V0")

    meta_path = target_dir / "meta.json"
    meta = load_json(meta_path)
    meta.update({
        "id": task_id,
        "title": args.title,
        "generator": args.generator,
        "level": args.level,
        "stage": args.stage,
        "status": "queued",
        "population": args.population,
        "skill_epoch": skill_epoch,
        "matrix_cell": args.matrix_cell,
        "tags": args.tag,
        "parent_ids": args.parent,
        "provenance": args.provenance,
        "created_at": ts,
        "budget_minutes": budget,
    })
    save_json(meta_path, meta)

    for md_name in ("card.md", "brief.md", "report.md"):
        p = target_dir / md_name
        text = p.read_text(encoding="utf-8")
        text = text.replace("<ID>", task_id).replace("<Title>", args.title)
        p.write_text(text, encoding="utf-8")

    backlog["next_id"] = next_num + 1
    backlog.setdefault("tasks", []).append({
        "id": task_id,
        "title": args.title,
        "generator": args.generator,
        "level": args.level,
        "stage": args.stage,
        "status": "queued",
        "population": args.population,
        "skill_epoch": skill_epoch,
        "provenance": args.provenance,
        "parent_ids": args.parent,
        "matrix_cell": args.matrix_cell,
        "budget_minutes": budget,
        "created_at": ts,
    })
    save_json(BACKLOG_PATH, backlog)

    graph.setdefault("nodes", []).append({
        "id": task_id,
        "title": args.title,
        "generator": args.generator,
        "stage": args.stage,
        "status": "queued",
        "provenance": args.provenance,
        "rating": None,
        "created_at": ts,
    })
    for pid in args.parent:
        graph.setdefault("edges", []).append({
            "source": pid,
            "target": task_id,
            "relation": args.provenance,
            "created_at": ts,
        })
    save_json(GRAPH_PATH, graph)

    append_jsonl(EVENTS_PATH, {
        "timestamp": ts,
        "event": "task_created",
        "task_id": task_id,
        "stage": args.stage,
        "generator": args.generator,
        "population": args.population,
        "skill_epoch": skill_epoch,
        "provenance": args.provenance,
        "parent_ids": args.parent,
    })

    print(json.dumps({"id": task_id, "path": str(target_dir)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
