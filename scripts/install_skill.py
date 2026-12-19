"""Build a standalone Kimjang skill from the repository sources."""
import argparse
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]


AGENTS = {item["id"]: item for item in json.loads(
    (ROOT / "skills/registry.json").read_text(encoding="utf-8")
) if item["kind"] == "Skill"}


def skill_files(agent):
    """Return the same source files for a local install and a downloadable Skill."""
    source = ROOT / "skills" / AGENTS[agent]["source"]
    paths = {"SKILL.md": source / "SKILL.md"}
    for name in ("generate", "outputs", "specification", "review", "verify", "repair"):
        key = f"references/{name}.md"
        paths[key] = source / key
    if agent == "codex":
        paths["agents/openai.yaml"] = source / "agents/openai.yaml"
    for name in ("kjlint.py", "requirements.txt"):
        paths[f"scripts/{name}"] = ROOT / "cli/python" / name
    for name in ("kjlint.js", "package.json", "package-lock.json"):
        paths[f"scripts/node/{name}"] = ROOT / "cli/node" / name
    paths["scripts/schema/kimjang.schema.json"] = ROOT / "schema/kimjang.schema.json"
    return {key: path.read_bytes() for key, path in paths.items()}


def install(home, agent="codex"):
    target = home / "skills" / "kimjang"
    if target.exists() or target.is_symlink():
        raise FileExistsError(f"Skill already exists: {target}")
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as temp:
        stage = Path(temp) / "kimjang"
        for name, data in skill_files(agent).items():
            path = stage / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        stage.rename(target)
    return target


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--agent", choices=AGENTS, default="codex")
    args = parser.parse_args()
    agent = AGENTS[args.agent]
    home = Path(os.getenv(agent["env"]) or Path.home() / agent["home"])
    print(install(home, args.agent))
