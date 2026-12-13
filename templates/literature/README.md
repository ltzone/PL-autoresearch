# Literature Corpus

These are empty public templates. Copy the JSON files to the local ignored literature/ directory only for a new pilot. Keep populated files in private storage.

Place plain-text (`.txt`) versions of related HKUPLG and Disjoint Intersection Types (DIT) papers in `literature/papers/`.

## Initialization Workflow

1. Put `.txt` files into `literature/papers/` (recommended naming: `YYYY-author-shortname.txt`, e.g., `2016-oliveira-disjoint-intersection.txt`).
2. Run `python3 scripts/scan_literature.py` to check newly added files.
3. Run an initialization pass with an agent to:
   - Populate `literature/index.json` (metadata, calculus name, key mechanisms, limitations, open questions).
   - Populate `literature/feature_matrix.json` (map papers onto semantics × feature cells and record known gaps).
4. Open the Dashboard (`Research Map` tab) to inspect the initialized Feature Matrix and launch autonomous explorations.
