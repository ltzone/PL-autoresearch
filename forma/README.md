# Forma

Forma is the research platform within PL-autoresearch. Start with the [Studio guide](studio/README.md), [development conventions](DEVELOPMENT.md) or [cloud operations](CLOUD.md).

| Directory | Responsibility |
|---|---|
| [landscape](landscape/README.md) | Static research dashboard connected directly to private GitHub |
| [runner](runner/README.md) | Local T3 task execution and reconciliation |
| [shared](shared/) | GitHub transport and task state shared by Landscape and Runner |
| [studio](studio/) | Vite frontend, Firebase Hosting configuration and cross-component tests |
| [api](api/) | Workspace API, existing job protocol, queue and worker coordination |
| [agent](agent/) | Private Codex App Server worker and fixed PL instructions |
| [lean-worker](lean-worker/) | Isolated single-file Lean checker |
| [infra](infra/) | Invite management and agent release staging |

Run Node commands inside the package they target. The Studio tests import two sibling service modules, so keep the full Forma directory together. No root package installation or DIT data is needed. Deploy only the component-specific sources documented in [CLOUD.md](CLOUD.md).

The [v1 exchange format](../protocol/README.md) is a separate contract for private workspaces and future integrations. Existing Studio clients keep their browser storage and API formats. Collector and MCP adapters remain on the [roadmap](../ROADMAP.md).
