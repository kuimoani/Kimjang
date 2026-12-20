"""Build the complete offline site using only files from this repository."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from render_navigation import render

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
ASSETS = ROOT / "website/assets"


def inventory(folder):
    """Reject linked files before copying or comparing generated trees."""
    if folder.resolve() != folder.absolute():
        raise ValueError(f"Unexpected link: {folder}")
    files = {}
    for path in sorted(folder.rglob("*")):
        if path.resolve() != path.absolute():
            raise ValueError(f"Unexpected link: {path}")
        if path.is_file():
            files[path.relative_to(folder).as_posix()] = sha256(path.read_bytes()).hexdigest()
    return files


def generate(site, refresh=False, *, preview=None):
    """Build into an empty scratch directory. Keep translations and source assets separate."""
    if refresh:
        from package_kits import build
        from record_lint_examples import refresh as record
        build()
        record()

    render(site, preview=preview)
    (site / ".nojekyll").touch()
    sources = {
        "SPEC.md": ROOT / "SPEC.md",
        "assets/LICENSE.txt": ROOT / "LICENSE",
        "assets/kimjang.schema.json": ROOT / "schema/kimjang.schema.json",
    }
    for name in inventory(ASSETS):
        sources["assets/" + name] = ASSETS / name
    for spec in (ROOT / "examples").glob("*/project.yml"):
        if not (site / f"{spec.parent.name}.html").is_file():
            raise ValueError(f"Missing walkthrough for {spec}")
        sources[spec.relative_to(ROOT).as_posix()] = spec
    agents = json.loads((ROOT / "skills/registry.json").read_text(encoding="utf-8"))
    for agent in agents:
        if agent["kind"] == "Skill":
            name = f"kimjang-{agent['id']}.zip"
            if not preview:
                sources["assets/" + name] = ROOT / "kits" / name
    for name, src in sources.items():
        dest = site / name
        if dest.exists() or not src.resolve().is_relative_to(ROOT) or not dest.resolve().is_relative_to(site):
            raise ValueError(f"Invalid or conflicting site asset: {name}")
        dest.parent.mkdir(parents=True, exist_ok=True)
        if name == "SPEC.md":
            # The published Markdown lives beside the offline CLI guide and assets.
            spec = src.read_text(encoding="utf-8")
            spec = spec.replace("](schema/kimjang.schema.json)", "](assets/kimjang.schema.json)")
            dest.write_text(spec.replace("](README.md)", "](kjlint.html)"), encoding="utf-8", newline="\n")
        else:
            shutil.copyfile(src, dest)


def sync(source, destination, check=False):
    """Keep unrelated files safe. Never silently remove a file outside the build."""
    expected = inventory(source)
    actual = inventory(destination)
    extra = sorted(actual.keys() - expected.keys())
    if extra:
        raise SystemExit(f"Unexpected files in {destination}. Review before removing: {extra[:5]}")
    changes = [k for k in expected if expected[k] != actual.get(k)]
    if check and changes:
        raise SystemExit(f"Stale build in {destination}: {changes[:5]}")
    for key in changes:
        path = destination / key
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / key, path)
    if changes and inventory(destination) != expected:
        raise SystemExit(f"Build verification failed: {destination}")
    print(f"Verified {len(expected)} files in {destination} ({len(changes)} updated).")
    return expected


def build_site(check=False, refresh=False):
    if refresh and check:
        raise ValueError("Use --check separately after refreshing tools.")
    with TemporaryDirectory() as directory:
        site = Path(directory).resolve()
        generate(site, refresh)
        sync(site, DOCS, check)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--refresh-tools", action="store_true", help="Rebuild Skill ZIPs, plugins and CLI transcripts")
    modes.add_argument("--check", action="store_true", help="Compare with a clean build without changing the checkout")
    args = parser.parse_args()
    build_site(args.check, args.refresh_tools)
