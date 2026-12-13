#!/usr/bin/env python3
"""Check the curated DIT corpus, matrix, idea bank and candidate provenance offline."""

import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

LIT = Path(__file__).resolve().parents[1] / "literature"


def read_json(name):
    return json.loads((LIT / name).read_text(encoding="utf-8"))


def audit():
    errors = []

    def check(ok, message):
        if not ok:
            errors.append(message)

    def unique(items, key="id"):
        values = [item[key] for item in items]
        for value, count in Counter(values).items():
            check(count == 1, f"Duplicate {key}: {value}")
        return set(values)

    index = read_json("index.json")
    matrix = read_json("feature_matrix.json")
    bank = read_json("idea_bank.json")
    log = read_json("ideas/audit_log.json")
    papers, cells, ideas = index["papers"], matrix["cells"], bank["ideas"]
    paper_ids, idea_ids = unique(papers), unique(ideas)
    files = unique(papers, "filename")
    disk = {p.name for p in (LIT / "papers").glob("*.txt")}
    check(files == disk, f"Index/file mismatch: {sorted(files ^ disk)}")
    check(index["paper_count"] == len(papers), "Wrong paper count")
    for p in papers:
        name = p["filename"]
        if name not in disk:
            continue
        text = (LIT / "papers" / name).read_text(encoding="utf-8")
        header, _, body = text.partition("\n---\n")
        check(body.strip() and "\ufffd" not in text, f"{name}: missing body or replacement character")
        for label, field in [("Title", "title"), ("Year", "year"), ("Source URL", "source_url")]:
            check(f"{label}: {p[field]}" in header.splitlines(), f"{name}: inconsistent {label}")

    rows, cols = unique(matrix["rows"]), unique(matrix["columns"])
    keys = {f"{r}:{c}" for r in rows for c in cols}
    check(keys == cells.keys(), f"Grid mismatch: {sorted(keys ^ cells.keys())}")
    covered = {pid for cell in cells.values() for pid in cell["papers"]}
    check(covered == paper_ids, f"Matrix paper mismatch: {sorted(covered ^ paper_ids)}")
    published = sum(bool(c["papers"]) for c in cells.values())
    counts = dict(row_count=len(rows), column_count=len(cols), total_cells=len(keys),
                  published_cells=published, unexplored_cells=len(keys) - published,
                  indexed_papers_covered=len(covered))
    for key, count in counts.items():
        check(matrix["stats"][key] == count, f"Wrong matrix count: {key}")

    by_cell = defaultdict(list)
    sources = {}
    doc = (LIT / "RESEARCH_IDEAS.md").read_text(encoding="utf-8")
    guide = (LIT / "FEATURE_MATRIX.md").read_text(encoding="utf-8")
    headings = re.findall(r"^### (IDEA-\d+) · ", doc, re.M)
    check(Counter(headings) == Counter(idea_ids), "Missing or duplicate idea headings")
    table = re.findall(r"^\| `(\w+)` \| \d{4} ", guide, re.M)
    check(Counter(table) == Counter(paper_ids), "Paper comparison table differs from index")
    for i in ideas:
        key, cell = i["id"], i["matrix_cell"]
        by_cell[cell].append(key)
        check(cell in keys, f"{key}: unknown cell {cell}")
        check(i["anchor_papers"] and set(i["anchor_papers"]) <= paper_ids, f"{key}: invalid anchors")
        for source in i["source_ids"]:
            check(source not in sources, f"{source}: duplicate assignment")
            sources[source] = key
        section = doc.partition(f"### {key} · ")[2].partition("\n### ")[0].replace("\n  ", "\n")
        for field in ("title", "target_rule_or_theorem", "research_question", "motivating_example",
                      "core_tension", "litmus_test", "novelty_audit"):
            check(i[field] and i[field] in section, f"{key}: missing or stale {field}")
    for key, cell in cells.items():
        expected = "published" if cell["papers"] else "unexplored"
        check(cell["status"] == expected, f"{key}: inconsistent corpus status")
        check(sorted(cell["candidate_idea_ids"]) == sorted(by_cell.get(key, [])), f"{key}: idea links")
    check(bank["idea_count"] == len(ideas), "Wrong idea count")
    check(bank["stats"]["distinct_matrix_cells_targeted"] == len(by_cell), "Wrong cell coverage")
    for field in ("tier", "generator", "level", "recommended_stage", "source_track"):
        check(Counter(i[field] for i in ideas) == bank["stats"]["by_" + field], f"Wrong {field} counts")

    pool = log["pool"]
    candidates = {f"W1-IDEA-{n:03d}" for n in range(1, pool["baseline"] + 1)}
    for track in ("types", "semantics", "simplify"):
        raw = read_json(f"ideas/track_{track}.json")["ideas"]
        ids = unique(raw)
        check(len(ids) == pool[track] and candidates.isdisjoint(ids), f"Invalid {track} candidate IDs")
        candidates.update(ids)
    mapping = log["id_mapping"]
    check(mapping.keys() == candidates and len(mapping) == pool["total"], "Candidate pool mismatch")
    check({k: v for k, v in mapping.items() if v is not None} == sources, "Source mapping mismatch")
    entries = log["entries"]
    decisions = unique(entries, "candidate_id")
    expected = {k for k, v in mapping.items() if v is None} | {s for i in ideas for s in i["source_ids"][1:]}
    check(decisions == expected, "Missing or unexpected audit decisions")
    for entry in entries:
        key = entry["candidate_id"]
        target = entry["merged_into"]
        check(entry["reason"] and entry["citations"], f"{key}: missing reason or citation")
        if entry["decision"] == "merged":
            check(target and mapping[key] == target["idea_id"] == mapping[target["candidate_id"]],
                  f"{key}: wrong merge target")
        else:
            check(entry["decision"] == "rejected" and mapping[key] is None and target is None,
                  f"{key}: invalid rejection")
    for decision in ("merged", "rejected"):
        count = sum(e["decision"] == decision for e in entries)
        check(count == pool[decision] == bank["curation"][decision], f"Wrong {decision} count")
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"OK: {len(files)} papers, {len(cells)} cells, {len(candidates)} candidates, "
          f"{len(ideas)} curated ideas across {len(by_cell)} cells, {len(entries)} audit decisions.")
    return 0


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, nargs="?", default=LIT)
    LIT = parser.parse_args().directory.resolve()
    sys.exit(audit())
