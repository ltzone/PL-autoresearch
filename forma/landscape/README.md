# Landscape

Run from this directory with Node 22.20 or later. Use `npm ci`, `npm run build`, then `npm start`. Open http://127.0.0.1:4173. The public example uses only the protocol fixture.

The pilot connects directly from the browser to api.github.com. Select your own private, non-fork repository on main. Enter owner/repository, the landscape ID and a fine-grained GitHub token for this repository alone. Grant Contents read for browsing or read and write for tasks. Never put a token into a URL. Disconnect or refresh to forget the in-memory session. The hosting service has no GitHub credentials and does not receive workspaces.

Each landscapes/<id> directory has a protocol v1 bundle.json with the catalog and a separate activity.json initialized by emptyActivity() from ../shared/workspace.mjs. The activity arrays override the corresponding empty snapshot arrays. Read and update the small activity file with a GitHub blob SHA. On conflict refresh before repeating the edit. Keep both files below the GitHub Contents inline response limit of 1 MiB. Preserve large artifacts separately.

Deploy from this directory with `./deploy.sh PROJECT_ID` after installing dependencies and authenticating gcloud. Only built assets, the static server and its Dockerfile are staged. This is a separate Cloud Run service from Studio.
