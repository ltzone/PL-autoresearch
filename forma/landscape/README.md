# Landscape

Run from this directory with Node 22.20 or later. Use `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:4173. The public example uses only the protocol fixture.

The pilot connects directly from the browser to api.github.com. Select your own private, non-fork repository on main. Enter owner/repository, the landscape ID and a fine-grained GitHub token for this repository alone. Grant Contents read for browsing or read and write for tasks. Never put a token into a URL. Disconnect or refresh to forget the in-memory session. The hosting service has no GitHub credentials and does not receive workspaces.

Each landscapes/<id> directory has a protocol v1 bundle.json with the catalog and a separate activity.json initialized by emptyActivity() from ../shared/workspace.mjs. The activity arrays override the corresponding empty snapshot arrays. Read and update the small activity file with a GitHub blob SHA. On conflict refresh before repeating the edit. Keep both files below the GitHub Contents inline response limit of 1 MiB. Preserve large artifacts separately.

Deploy from this directory with `./deploy.sh PROJECT_ID` after installing dependencies and authenticating gcloud. Only built assets, the static server and its Dockerfile are staged. This is a separate Cloud Run service from Studio.

## Pilot

[Open Landscape](https://forma-landscape-829644256951.asia-east2.run.app/). Use the synthetic example for a read-only tour. In a real workspace go to Ideas and select a question. A configured [runner](../runner/README.md) picks up requests automatically. Update the runner before using follow-ups or timed tasks.

- **Single run** starts a fresh T3 thread with **Queue E1 exploration**. For a follow-up, open the existing task from **Tasks**, **Inbox** or its idea, choose **Continue conversation**, then **Send follow-up**. Each message queues one reply on the original thread. Earlier reports stay in the log. Replying to an archived task returns its next result to Inbox. The original thread must be available, with the same catalog revision and no other active task on the idea.
- **Continuous** keeps working on this idea in one T3 thread. Authorize the [runner](../runner/README.md) on the Mac before first use. Choose a total budget of 1–240 whole minutes (default 30), optionally select **Continue from the latest report**, then choose **Queue timed E1**. Each round uses model quota. The first claim starts the clock. Waiting for feedback counts. The runner requests a stop at the deadline or finishes earlier if done, stalled or at 24 rounds. It never selects another idea.
- Follow **Tasks** for the countdown, saved findings and **Stop exploration**. Check **Inbox** for questions and results. To continue after expiry, start a new timed task. Use **Open in T3** to see the live thread. An interrupt remains pending until confirmed by T3. If T3 is unavailable, the turn can exceed its time budget. Activity refreshes every 20 seconds while the tab is visible. Reconnect for catalog changes.

Run `CHROME_BIN=/path/to/chrome node check.mjs http://127.0.0.1:4173` against the production preview for mock GitHub browser checks. The optional second argument is a path to a v1 catalog. Keep private test files outside this package.

## Reading reports

The display controls are available before sign-in, in the workspace header and inside the detail panel. Choose English or Simplified Chinese, light or dark mode, and Inter, system, serif or mono. Preferences stay in local browser storage. Research content stays in its original language.

Task findings, checkpoints and results support GitHub-flavored Markdown. Use `$…$` or `\(…\)` for inline math and `$$…$$` or `\[…\]` for display math. KaTeX and its fonts load from the same origin. Code spans and ordinary fenced code blocks preserve literal formulas. External images render as alt text. HTML remains inert. Rendering affects only the display.

## Paper references

Hover over a paper ID or focus it with the keyboard to preview its title, authors, year and publication details when available. Tap the ID on touch screens to open the preview. Choose **View in Literature** for the full entry or **Publication** for the source. Use **Back** to return to the original panel with unsent guidance intact. Only paper IDs in the current workspace are linked. Formulas, existing links and fenced code stay untouched.
