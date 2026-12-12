#!/usr/bin/env python3
"""Static and optional build audit for a Lean 4 formalization directory."""

import argparse
import datetime
import json
import pathlib
import re
import subprocess
import sys


def strip_lean_comments(text: str) -> str:
    # Remove block comments /- ... -/ and line comments -- ...
    text = re.sub(r"/-.*?-/", "", text, flags=re.DOTALL)
    text = re.sub(r"--[^\n]*", "", text)
    return text


def audit_directory(lean_dir: pathlib.Path, run_build: bool = False) -> dict:
    lean_files = sorted(
        p for p in lean_dir.rglob("*.lean")
        if ".lake" not in p.parts
    )
    total_lines = 0
    sorry_count = 0
    axiom_count = 0
    inductive_count = 0
    theorem_count = 0
    lemma_count = 0
    example_count = 0
    constructor_count = 0
    negation_premise_count = 0

    for lf in lean_files:
        raw = lf.read_text(encoding="utf-8", errors="replace")
        total_lines += len(raw.splitlines())
        clean = strip_lean_comments(raw)

        sorry_count += len(re.findall(r"\bsorry\b", clean))
        axiom_count += len(re.findall(r"^\s*axiom\b", clean, flags=re.MULTILINE))
        inductive_count += len(re.findall(r"^\s*inductive\b", clean, flags=re.MULTILINE))
        theorem_count += len(re.findall(r"^\s*theorem\b", clean, flags=re.MULTILINE))
        lemma_count += len(re.findall(r"^\s*lemma\b", clean, flags=re.MULTILINE))
        example_count += len(re.findall(r"^\s*example\b", clean, flags=re.MULTILINE))
        constructor_count += len(re.findall(r"^\s*\|\s+[A-Za-z_]", clean, flags=re.MULTILINE))
        negation_premise_count += len(re.findall(r"(?:¬|Not\s|≠)", clean))

    build_status = "skipped"
    build_seconds = None
    if run_build:
        if (lean_dir / "lakefile.lean").exists() or (lean_dir / "lakefile.toml").exists():
            t0 = datetime.datetime.now()
            proc = subprocess.run(
                ["lake", "build"],
                cwd=str(lean_dir),
                capture_output=True,
                text=True,
            )
            build_seconds = round((datetime.datetime.now() - t0).total_seconds(), 2)
            build_status = "passed" if proc.returncode == 0 else "failed"
        else:
            build_status = "no_lakefile"

    return {
        "audited_at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "lean_dir": str(lean_dir),
        "file_count": len(lean_files),
        "total_lines": total_lines,
        "sorry_count": sorry_count,
        "custom_axiom_count": axiom_count,
        "inductive_count": inductive_count,
        "constructor_count": constructor_count,
        "theorem_count": theorem_count,
        "lemma_count": lemma_count,
        "example_count": example_count,
        "negation_occurrences": negation_premise_count,
        "build_status": build_status,
        "build_seconds": build_seconds,
        "clean_verification": (sorry_count == 0 and axiom_count == 0 and build_status == "passed"),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit Lean 4 files for structural & verification metrics.")
    parser.add_argument("lean_dir", type=pathlib.Path, help="Path to Lean 4 directory")
    parser.add_argument("--build", action="store_true", help="Also run `lake build`")
    parser.add_argument("--write-meta", type=pathlib.Path, default=None,
                        help="Optional path to exploration meta.json to update `lean_audit`")
    args = parser.parse_args()

    if not args.lean_dir.exists():
        print(f"Error: {args.lean_dir} does not exist", file=sys.stderr)
        return 1

    result = audit_directory(args.lean_dir, run_build=args.build)

    if args.write_meta and args.write_meta.exists():
        meta = json.loads(args.write_meta.read_text(encoding="utf-8"))
        meta["lean_audit"] = result
        args.write_meta.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
