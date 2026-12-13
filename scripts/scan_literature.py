#!/usr/bin/env python3
"""Scan literature/papers/*.txt and report indexed vs. unindexed papers."""

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAPERS_DIR = ROOT / "literature" / "papers"
INDEX_PATH = ROOT / "literature" / "index.json"


def main() -> int:
    source = INDEX_PATH if INDEX_PATH.exists() else ROOT / "templates" / "literature" / "index.json"
    index = json.loads(source.read_text(encoding="utf-8"))
    indexed_files = {p.get("filename") for p in index.get("papers", []) if p.get("filename")}

    txt_files = sorted(PAPERS_DIR.glob("*.txt"))
    unindexed = []
    for p in txt_files:
        text = p.read_text(encoding="utf-8", errors="replace")
        info = {
            "filename": p.name,
            "bytes": p.stat().st_size,
            "lines": len(text.splitlines()),
            "words": len(text.split()),
            "indexed": p.name in indexed_files,
        }
        if not info["indexed"]:
            unindexed.append(info)

    report = {
        "total_txt_files": len(txt_files),
        "indexed_count": len(indexed_files),
        "unindexed_count": len(unindexed),
        "unindexed": unindexed,
    }
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
