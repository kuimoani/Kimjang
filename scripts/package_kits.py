"""Package each Skill for direct installation and as a local plugin ZIP."""
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

import yaml

from install_skill import AGENTS, skill_files

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "scripts/kits"
OUT = ROOT / "kits"


def archive(path, files):
    with ZipFile(path, "w") as output:
        for name, body in sorted(files.items()):
            item = ZipInfo(name)
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            output.writestr(item, body, compress_type=ZIP_DEFLATED)
    print(f"{path.name}: {len(files)} files")


def plugin_files(agent, skill):
    """Wrap the released Skill tree unchanged in the host's plugin format."""
    front = yaml.safe_load(skill["kimjang/SKILL.md"].decode().split("---", 2)[1])
    version = front["metadata"]["version"]
    manifest = {
        "name": front["name"],
        "version": version + ".0" if version.count(".") == 1 else version,
        "description": front["description"],
        "author": {"name": "Kimjang contributors"},
        "license": "MIT",
    }
    if agent == "codex":
        path = "plugin.json"
        manifest["$schema"] = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json"
    elif agent == "claude-code":
        path = ".claude-plugin/plugin.json"
    else:
        raise ValueError(f"Unknown plugin format for {agent}")
    files = {"skills/" + key: data for key, data in skill.items()}
    files[path] = json.dumps(manifest, indent=2) + "\n"
    files["README.md"] = (BUILD / "plugin-readme.md").read_bytes()
    files["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    return files


def build(out=OUT):
    plugins = out / "plugins"
    plugins.mkdir(parents=True, exist_ok=True)
    lint = subprocess.check_output(["node", BUILD / "bundle.mjs"], cwd=ROOT)
    schema = (ROOT / "schema/kimjang.schema.json").read_bytes()
    for agent in AGENTS:
        files = skill_files(agent)
        # The portable CLI reads the schema next to its executable.
        files["scripts/kjlint.mjs"] = lint
        files["scripts/kimjang.schema.json"] = schema
        skill = {"kimjang/" + name: data for name, data in files.items()}
        archive(out / f"kimjang-{agent}.zip", skill)
        archive(plugins / f"kimjang-{agent}-plugin.zip", plugin_files(agent, skill))


if __name__ == "__main__":
    build()
