#!/usr/bin/env python3
"""Freeze current active skills and registry into an immutable epoch snapshot under skills/snapshots/."""

import argparse
import datetime
import json
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKILLS_DIR = ROOT / "skills"
ACTIVE_DIR = SKILLS_DIR / "active"
SNAPSHOTS_DIR = SKILLS_DIR / "snapshots"
REGISTRY_PATH = SKILLS_DIR / "registry.json"
EVENTS_PATH = ROOT / "research" / "events.jsonl"


def main() -> int:
    parser = argparse.ArgumentParser(description="Freeze current skills into an immutable epoch snapshot.")
    parser.add_argument("--epoch", required=True, help="Epoch label, e.g. V0, V1, V2")
    parser.add_argument("--note", default="", help="Description of this snapshot")
    args = parser.parse_args()

    snap_dir = SNAPSHOTS_DIR / args.epoch
    if snap_dir.exists():
        print(f"Error: snapshot {snap_dir} already exists (snapshots are immutable)", file=sys.stderr)
        return 1

    registry = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    ts = datetime.datetime.now().astimezone().isoformat(timespec="seconds")

    snap_dir.mkdir(parents=True)
    shutil.copytree(ACTIVE_DIR, snap_dir / "active")
    shutil.copy2(REGISTRY_PATH, snap_dir / "registry.json")

    active_skill_ids = [
        s["id"] for s in registry.get("skills", [])
        if s.get("status") in ("Candidate", "Validated", "Revised")
    ]
    manifest = {
        "epoch": args.epoch,
        "created_at": ts,
        "note": args.note,
        "skill_ids": active_skill_ids,
    }
    (snap_dir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    registry["current_epoch"] = args.epoch
    epochs = [e for e in registry.get("epochs", []) if e.get("id") != args.epoch]
    epochs.append({
        "id": args.epoch,
        "created_at": ts,
        "note": args.note,
        "skill_ids": active_skill_ids,
    })
    registry["epochs"] = epochs
    REGISTRY_PATH.write_text(json.dumps(registry, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    with EVENTS_PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps({
            "timestamp": ts,
            "event": "skill_snapshot_created",
            "epoch": args.epoch,
            "skill_count": len(active_skill_ids),
            "note": args.note,
        }, ensure_ascii=False) + "\n")

    print(json.dumps(manifest, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
