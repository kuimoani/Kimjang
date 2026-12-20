"""Record CLI transcripts for Tools from the packaged sample, checking both runtimes."""
from html import escape
import os
import re
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
RUNS = [
    ("all", [], 0),
    ("feature", ["--feature", "Score"], 0),
    ("invalid", [], 1),
    ("compare", ["--compare", "outputs/001-cat/project.yml"], 0),
]


def record(site, scripts):
    results = {}
    entry = site / "project.yml"
    original = entry.read_text(encoding="utf-8")
    invalid = original.replace('kimjang: "0.5"', 'kimjang: 0.5', 1)
    if invalid == original:
        raise ValueError("Update the invalid header example for the current specification.")
    for key, options, expected in RUNS:
        entry.write_text(invalid if key == "invalid" else original, encoding="utf-8")
        args = ["project.yml", *options]
        outputs = []
        commands = [(sys.executable, ROOT / "cli/python/kjlint.py"),
                    ("node", ROOT / "cli/node/kjlint.js"), ("node", scripts / "kjlint.mjs"),
                    (sys.executable, scripts / "kjlint.py")]
        for runtime, script in commands:
            proc = subprocess.run(
                [runtime, script, *args, "--color", "always"],
                cwd=site, capture_output=True, text=True,
                encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8"}
            )
            if proc.returncode != expected or proc.stderr:
                raise RuntimeError(f"{key}: {proc.stdout}{proc.stderr}")
            outputs.append(proc.stdout.rstrip())
        if not outputs[0] or len(set(outputs)) != 1:
            raise ValueError(f"CLI implementations disagree on {key}: {outputs}")
        results[key] = dict(args=" ".join(args), output=outputs[0], exit=expected)
    return results


def render_terminal(output):
    """Translate only the bold ANSI colors emitted by kjlint."""
    text = re.sub(r"\x1b\[1;(3[12356])m(.*?)\x1b\[0m",
                  r'<span class="ansi-\1">\2</span>', escape(output, quote=False))
    if "\x1b" in text:
        raise ValueError("Unexpected terminal escape sequence.")
    return text


def refresh():
    """Regenerate shared transcripts after a tool or example change."""
    templates = ROOT / "website/templates"
    page = templates / "kjlint.html"
    tools = templates / "tools.html"
    scripts = Path(".agents/skills/kimjang/scripts")
    with TemporaryDirectory() as tmp, ZipFile(ROOT / "kits/kimjang-codex.zip") as kit:
        project = Path(tmp)
        kit.extractall(project / ".agents/skills")
        (project / "project.yml").write_bytes((ROOT / "examples/sky/project.yml").read_bytes())
        snapshot = project / "outputs/001-cat/project.yml"
        snapshot.parent.mkdir(parents=True)
        current = (project / "project.yml").read_text(encoding="utf-8")
        previous = current.replace("Click the game or press Space", "Click the game")
        if previous == current:
            raise ValueError("Update the Lift snapshot to match the current example.")
        snapshot.write_text(previous, encoding="utf-8")
        runs = record(project, scripts)

    text = page.read_text(encoding="utf-8")
    for run in runs.values():
        command = re.escape(f"python {scripts.as_posix()}/kjlint.py " + run["args"])
        pattern = (rf'(<pre>{command}</pre><div class="out">[^<]*'
                   rf'<span class="[^"]+">exit {run["exit"]}</span></div><pre class="out">).*?(</pre>)')
        text, count = re.subn(pattern, lambda m: m[1] + render_terminal(run["output"]) + m[2],
                              text, flags=re.S)
        if count != 1:
            raise ValueError(f"Check the command and exit code in {page}: {run['args']}")
    preview = '<pre class="out">' + render_terminal(runs["all"]["output"]) + '</pre>'
    summary, count = re.subn(r'(<!-- lint-preview -->).*?(<!-- /lint-preview -->)',
                             lambda m: m[1] + preview + m[2], tools.read_text(encoding="utf-8"), flags=re.S)
    if count != 1:
        raise ValueError(f"Expected one lint preview in {tools}")
    for path, data in ((page, text), (tools, summary)):
        if path.read_text(encoding="utf-8") != data:
            path.write_text(data, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    refresh()
