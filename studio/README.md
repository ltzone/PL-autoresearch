# Forma · PL Theory Studio

Standalone React and TypeScript preview of the research workspace. The sibling dashboard is the local experiment administrator. Neither its APIs nor its research files are deployed here.

Use Node 22.20 or later. Run `npm ci`, then `npm run dev` for development. Run `npm test`, `npm run build` and `npm run preview` for the production build at http://127.0.0.1:4173.

## What works

- Start a project or explore the illustrative recursive opening discussion. Write local notes and paste an existing model reply.
- Fork from a message, compare document revisions, restore a previous revision as a new version and resize the two reading panes.
- Select text in one section or inference rule and choose Theory or Formatting. Save the note. Its quote links to the original section and version.
- Prepare a paper-proof or Lean request from a reply. Export the request with its original specification. No job is dispatched.
- Export one branch as JSON without unsent drafts. All data stays in the browser profile on this origin, including edits and unfinished drafts. Use one tab. Clearing site data removes the workspace.

This public preview has no accounts, research collection endpoint, model connection or proof runtime. Keep confidential material off shared devices. The seeded messages illustrate the interface and are not verification results.

## Cloud Run

After enabling billing, Cloud Build, Cloud Run and Artifact Registry on the intended Google project, authorize the CLI and run `./deploy.sh PROJECT_ID` here. It rebuilds and deploys the public static site to asia-east2 with zero minimum instances. Staging contains only the generated dist directory, Dockerfile and static server. Never use the repository root as a deploy source. Per-instance limits do not enforce a total spending cap.

## Firebase Hosting

Public demo at [pl-theory-vooidtos.web.app](https://pl-theory-vooidtos.web.app/). The static frontend runs on Firebase Hosting. Cloud Run is an alternative deployment option, not a dependency of this site.

Use only Google infrastructure for this preview. For a project with Firebase Hosting enabled, run `npm ci`, `npm test` and `npm run build` here. After signing in to the Firebase CLI, run `firebase deploy --only hosting --project pl-theory-vooidtos` in this directory. Only the generated `dist/` folder is public. Browser storage is scoped to each host, so export before moving to a different URL.

## Browser tests

To test interactions, leave the preview server running and use `CHROME_BIN="/path/to/chromium" npm run test:browser` in a second terminal from this directory. The test opens a clean profile and uses sample data.
