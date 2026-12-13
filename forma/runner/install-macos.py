"""Run one bounded polling pass per interval in the current macOS login session."""
import argparse
import os
from pathlib import Path
import plistlib
import re
import shutil
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("repository")
parser.add_argument("project", type=Path)
parser.add_argument("--landscape", default="dit")
parser.add_argument("--runner", default="mac-mini")
args = parser.parse_args()
if not re.fullmatch(r"[a-zA-Z0-9][\w-]*", args.landscape):
    parser.error("Use a simple landscape ID.")
root = args.project.resolve(strict=True)
if not (root / "landscapes" / args.landscape / "bundle.json").is_file():
    parser.error("Select the local T3 project containing the private snapshot.")
name = "org.forma.landscape." + args.landscape
agent = Path.home() / "Library" / "LaunchAgents" / (name + ".plist")
agent.parent.mkdir(exist_ok=True)
if agent.exists():
    parser.error("A job with this name is already installed.")
bins = [shutil.which(cmd) for cmd in ("node", "gh", "t3")]
if not all(bins):
    parser.error("Install node, gh and t3 first.")
if codex := shutil.which("codex"):
    bins.append(codex)
path = ":".join(dict.fromkeys(str(Path(cmd).parent) for cmd in bins)) + ":/usr/bin:/bin"
script = Path(__file__).resolve().with_name("runner.mjs")
log = str(Path.home() / "Library" / "Logs" / (name + ".log"))
settings = dict(Label=name, RunAtLoad=True, StartInterval=60, ProcessType="Background",
                WorkingDirectory=str(root), StandardOutPath=log, StandardErrorPath=log,
                EnvironmentVariables={"PATH": path},
                ProgramArguments=[bins[0], str(script), args.repository, str(root),
                                  args.landscape, args.runner])
with agent.open("xb") as f:
    plistlib.dump(settings, f)
subprocess.run(["launchctl", "bootstrap", f"gui/{os.getuid()}", str(agent)], check=True)
print(agent)
