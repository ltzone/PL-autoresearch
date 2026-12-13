# Forma · PL Theory Studio

React and TypeScript research workspace with a local demo and an invite-only cloud mode. See [cloud operations](../CLOUD.md) for individual access codes, verification limits and data collection. The [benchmark dashboard](../../benchmark/README.md) is the local experiment administrator. Neither its APIs nor its research files are deployed here.

Run the commands in this guide from `forma/studio/` using Node 22.20 or later. Run `npm ci`, then `npm run dev` for development. Run `npm test`, `npm run build` and `npm run preview` for the production build at http://127.0.0.1:4173.

## Starting a project

Choose 中文 or EN in the header. Use Aa to set the reading font and overall text size (85–140%). Display preferences stay on this device and apply to all projects. Switching languages preserves user text, quotes and model responses.

Sign in with an individual access code for model assistance, then choose New project. Enter the name and initial design goal. Optionally select or drop a single UTF-8 document up to 96 KiB (.md, .markdown, .txt, .tex or .lean). Documents are imported as text. The original goal starts the theory discussion and v1 keeps the input. The model drafts a project overview, a distinguishing example and a question for the expert. If a new version already exists or the response cannot be separated into three parts, the full response stays in the discussion without replacing the document.

The cloud workspace stores submitted research for group review and replay. Unsent drafts last until sign-out or refresh. The local workspace is separate and stays on the device.

## Codex research

After signing in, choose **Codex · PL** above the theory composer. It is the default on a new cloud login. **Chat** uses a single direct model response. The formatting channel and the explicit paper and Lean checks remain separate.

- Turn **Web search** on before sending a public literature query. Opening a new project and switching branches keep web search off. Search may disclose keywords to outside providers. Expand Sources to inspect the returned links. A completed search does not establish that the answer is correct.
- Ask Codex to check the local literature or propose changes to a section. Only text papers staged for this release are available. Choose **Review proposed changes** and accept or decline. A stale proposal cannot replace newer work.
- Use **Steer** to append guidance while the turn runs. **Stop** requests an interruption. A submitted note is marked applied only if Codex acknowledges it. Use **Branch** on a completed reply to explore a different direction.
- Reopen a discussion with the same access code. When a checkpoint is available, the next Codex turn resumes it. The first Codex turn on a fork uses a new thread. A pasted or plain Chat reply starts a new Codex context seeded with recent discussion.

## Local mode

- Start a project or explore the illustrative recursive opening discussion. Write local notes and paste an existing model reply.
- Fork from a message, compare document revisions, restore a previous revision as a new version and resize the two reading panes.
- Select text in one section or inference rule and choose Theory or Formatting. Save the note. Its quote links to the original section and version.
- Prepare a paper-proof or Lean request from a reply. Export the request with its original specification. No job is dispatched.
- Export one branch as JSON without unsent drafts. All data stays in the browser profile on this origin, including edits and unfinished drafts. Use one tab. Clearing site data removes the workspace.

Local mode does not submit research or call the model. Keep confidential material off shared devices. The seeded messages illustrate the interface and are not verification results.

## Separate static-only Cloud Run demo

After enabling billing, Cloud Build, Cloud Run and Artifact Registry on the intended Google project, authorize the CLI and run `./deploy.sh PROJECT_ID` here. It rebuilds and deploys the public static site to asia-east2 with zero minimum instances. Staging contains only the generated dist directory, Dockerfile and static server. Never use the repository root as a deploy source. Per-instance limits do not enforce a total spending cap.

## Firebase Hosting

Public demo at [pl-theory-vooidtos.web.app](https://pl-theory-vooidtos.web.app/). The static frontend runs on Firebase Hosting. Hosting forwards /api/** to the forma-api Cloud Run service in asia-east2 for authenticated requests.

Use only Google infrastructure for this preview. For a project with Firebase Hosting enabled, run `npm ci`, `npm test` and `npm run build` here. After signing in to the Firebase CLI, run `firebase deploy --only hosting --project pl-theory-vooidtos` in this directory. Only the generated `dist/` folder is public. Browser storage is scoped to each host, so export before moving to a different URL.

## Browser tests

To test interactions, leave the preview server running and use `CHROME_BIN="/path/to/chromium" npm run test:browser` in a second terminal from this directory. The test opens a clean profile and uses sample data.

With the same CHROME_BIN setting, run `node tests/opening.mjs` to test the signed-in project flow against a simulated API. It uses synthetic data and makes no model calls.
