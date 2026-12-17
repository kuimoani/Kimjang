"""Read-only Kimjang v0.1 validator and feature maturity report."""
import argparse
import json
import os
from pathlib import Path
import sys

import yaml
from jsonschema import Draft202012Validator

VERSION = "0.2.0"
SPEC = "0.1"
LEVELS = ("feature", "rule", "case")
HERE = Path(__file__).resolve().parent
SCHEMA = (HERE if (HERE / "schema").is_dir() else HERE.parents[1]) / "schema" / "kimjang.schema.json"


class Loader(yaml.SafeLoader):
    """Keep source positions and reject ambiguous YAML before conversion."""

    def compose_node(self, parent, index):
        if self.check_event(yaml.AliasEvent):
            raise yaml.YAMLError("Replace the YAML alias with its value.")
        return super().compose_node(parent, index)

    def construct_mapping(self, node, deep=False):
        result = {}
        for key_node, value in node.value:
            key = self.construct_object(key_node)
            if not isinstance(key, str) or key in result:
                reason = "Keys must be strings." if not isinstance(key, str) else f"Duplicate key {key}"
                raise yaml.constructor.ConstructorError(None, None, reason, key_node.start_mark)
            result[key] = self.construct_object(value, deep=deep)
        return result


def index_nodes(node, path, marks):
    marks[path] = node.start_mark
    if isinstance(node, yaml.MappingNode):
        for key, value in node.value:
            index_nodes(value, path + (key.value,), marks)
    elif isinstance(node, yaml.SequenceNode):
        for i, value in enumerate(node.value):
            index_nodes(value, path + (i,), marks)


def parse(text):
    loader = Loader(text)
    marks = {}
    try:
        node = loader.get_single_node()
        if node is None:
            raise yaml.YAMLError("Empty document. Start with a desc field.")
        index_nodes(node, (), marks)
        data = loader.construct_document(node)
        json.dumps(data, allow_nan=False)
        return data, marks
    finally:
        loader.dispose()


def pointer(path):
    return "".join("/" + str(p).replace("~", "~0").replace("/", "~1") for p in path)


def equal(a, b):
    # JSON booleans must not compare equal to 0 and 1.
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(equal(a[k], b[k]) for k in a)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(equal(x, y) for x, y in zip(a, b))
    return a == b


def changes(before, after, path=()):
    """Compare resolved content. Keep order in lists and ignore mapping key order."""
    if isinstance(before, list) and isinstance(after, list):
        before, after = dict(enumerate(before)), dict(enumerate(after))
    if isinstance(before, dict) and isinstance(after, dict):
        for key in dict.fromkeys([*before, *after]):
            field = path + (key,)
            if key not in before:
                yield dict(kind="add", path=pointer(field), after=after[key])
            elif key not in after:
                yield dict(kind="remove", path=pointer(field), before=before[key])
            else:
                yield from changes(before[key], after[key], field)
    elif not equal(before, after):
        yield dict(kind="change", path=pointer(path), before=before, after=after)


def advice_for(body):
    seen = {}
    for i, rule in enumerate(body.get("rules", [])):
        text = rule if isinstance(rule, str) else rule["text"]
        if text in seen:
            yield ("rules", i), "DUPLICATE_RULE", f"Same rule text as rules/{seen[text]}. Review both."
        else:
            seen[text] = i
    examples = body.get("examples", [])
    for i, row in enumerate(examples):
        for j, other in enumerate(examples[:i]):
            if equal(row["input"], other["input"]) and not equal(row["expected"], other["expected"]):
                yield ("examples", i), "CONFLICTING_EXAMPLE", f"Same input as examples/{j} with a different expected result."
                break


class Lint:
    def __init__(self, entry):
        self.entry = Path(entry).resolve()
        self.root = self.entry.parent
        schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
        self.project = Draft202012Validator(schema)
        self.detail = Draft202012Validator({"$defs": schema["$defs"], "$ref": "#/$defs/detail"})
        self.marks = {}
        self.features = []
        self.errors = []
        self.cache = {}
        self.resolved = {}
        self.advice = []

    def location(self, file, path):
        mark = self.marks.get(file, {}).get(path)
        return dict(file=file.relative_to(self.root).as_posix(), path=pointer(path),
                    line=mark.line + 1 if mark else 1, column=mark.column + 1 if mark else 1)

    def error(self, code, message, file, path=(), mark=None):
        loc = self.location(file, path)
        if mark:
            loc.update(line=mark.line + 1, column=mark.column + 1)
        self.errors.append(dict(code=code, message=message, **loc))

    def read(self, file, validator):
        if file in self.cache:
            return self.cache[file]
        self.cache[file] = None
        try:
            data, self.marks[file] = parse(file.read_text(encoding="utf-8-sig"))
        except OSError as e:
            self.error("IO", f"Cannot read file (errno {e.errno}).", file)
            return None
        except (yaml.YAMLError, UnicodeError, TypeError, ValueError, OverflowError, RecursionError) as e:
            self.error("YAML", str(getattr(e, "problem", None) or e), file,
                       mark=getattr(e, "problem_mark", None))
            return None
        problems = list(validator.iter_errors(data))
        for e in problems:
            path = tuple(e.absolute_path)
            message = e.message
            if e.validator == "additionalProperties":
                unknown = sorted(set(e.instance) - set(e.schema["properties"]))
                path += (unknown[0],)
                message = "Unknown key " + ", ".join(unknown)
            elif e.validator == "required":
                message = "Missing field. " + e.message
            elif e.validator == "pattern":
                message = "Use a relative .yml path." if path[-1:] == ("file",) else "Enter nonblank text."
            self.error("SCHEMA", message, file, path)
        if problems:
            return None
        self.cache[file] = data
        return data

    def walk(self, file, doc, base=(), names=(), stack=(), advise=False):
        resolved = {k: v for k, v in doc.items() if k not in ("features", "file")}
        if advise:
            for suffix, code, message in advice_for(doc):
                self.advice.append(dict(code=code, message=message, **self.location(file, base + suffix)))
        if "features" in doc:
            resolved["features"] = []
        for i, feature in enumerate(doc.get("features", [])):
            p = base + ("features", i)
            label = names + (feature["name"],)
            src, body, key = file, feature, p
            if "file" in feature:
                try:
                    src = (file.parent / feature["file"]).resolve()
                    if not src.is_relative_to(self.root):
                        raise ValueError("Reference points outside the project directory.")
                    if src in stack or src == file:
                        raise ValueError("Circular reference.")
                    if not src.is_file():
                        raise ValueError("Detail file not found.")
                except (ValueError, OSError, RuntimeError) as e:
                    self.error("REF", f"{feature['file']} — {e}", file, p + ("file",))
                    continue
                body = self.read(src, self.detail)
                if body is None:
                    continue
                key = ()
            rules = len(body.get("rules", []))
            cases = body.get("cases", [])
            complete = sum(all(k in c for k in ("given", "when", "then")) for c in cases)
            evidence = complete + len(body.get("examples", []))
            level = 0 if not rules else (2 if evidence else 1)
            self.features.append(dict(
                name=feature["name"], id=feature.get("id"), hierarchy=list(label),
                level=level, stage=LEVELS[level], rules=rules, evidence=evidence,
                incomplete=len(cases) - complete, **self.location(file, p),
                definition=self.location(src, key)))
            child = self.walk(src, body, key, label, stack + (file,), advise)
            if "file" in feature:
                child = {**{k: v for k, v in feature.items() if k != "file"}, **child}
            resolved["features"].append(child)
        return resolved

    def run(self, target=None, selector=None, compare=None, advise=False):
        doc = self.read(self.entry, self.project)
        if doc is not None:
            self.resolved = self.walk(self.entry, doc, advise=advise)
        extra = {}
        if advise:
            extra["advice"] = self.advice
        valid = not self.errors
        rows = self.features
        if not self.errors and selector is not None:
            rows = [f for f in rows if selector in (f["id"], f["name"], "/".join(f["hierarchy"]))]
            if len(rows) != 1:
                self.error("SELECT", "Select one feature by name, parent/child path or id.", self.entry)
        if not self.errors and target is not None:
            goal = LEVELS.index(target)
            if not rows:
                self.error("TARGET", "Add a named feature to features.", self.entry)
            for f in rows:
                if f["level"] >= goal:
                    continue
                tips = []
                if not f["rules"]:
                    tips.append("Add an agreed behavior to rules.")
                if goal == 2 and not f["evidence"]:
                    tips.append("Complete given, when and then or add an input/expected pair to examples.")
                self.errors.append(dict(code="TARGET", message="/".join(f["hierarchy"]) + " — " + " ".join(tips),
                                        **f["definition"]))
        if compare is not None:
            old = Lint(compare)
            previous = old.run()
            for problem in previous["diagnostics"]:
                self.errors.append(dict(problem, source="baseline", message="Baseline: " + problem["message"]))
            extra["changes"] = list(changes(old.resolved, self.resolved)) if valid and previous["ok"] else None
        return dict(version=VERSION, spec=SPEC, ok=not self.errors, target=target,
                    features=rows, diagnostics=self.errors,
                    files=[f.relative_to(self.root).as_posix() for f in self.cache], **extra)


def print_report(report, mode):
    color = mode == "always" or (mode == "auto" and sys.stdout.isatty()
                                 and not os.getenv("NO_COLOR") and os.getenv("TERM") != "dumb")

    def paint(text, code):
        return f"\033[1;{code}m{text}\033[0m" if color else text

    for f in report["features"]:
        level = f["level"]
        label = paint(f"Level {level} {f['stage']}", (36, 33, 35)[level])
        padding = " " * (7 - len(f["stage"]))
        print(f"{label}{padding} {' / '.join(f['hierarchy'])}"
              f"  rules={f['rules']} examples+cases={f['evidence']} incomplete={f['incomplete']}")
    for d in report.get("advice", []):
        print(f"{d['file']}:{d['line']}:{d['column']} {paint(d['code'], 33)} {d['path']} {d['message']}")
    if report.get("changes") is not None:
        count = len(report["changes"])
        print(f"Spec Diff: {count} change{'s' if count != 1 else ''}")
        for item in report["changes"]:
            values = [json.dumps(item[k], ensure_ascii=False, separators=(',', ':'))
                      for k in ("before", "after") if k in item]
            print(item["kind"].upper(), item["path"], " -> ".join(values))
    for d in report["diagnostics"]:
        print(f"{d['file']}:{d['line']}:{d['column']} {paint(d['code'], 31)} {d['path']} {d['message']}")
    result = paint("PASS", 32) if report["ok"] else paint("FAIL", 31)
    print(result, f"({len(report['features'])} features)")


def main():
    parser = argparse.ArgumentParser(description="Validate Kimjang YAML and report feature maturity.")
    parser.add_argument("file", nargs="?", default="project.yml")
    parser.add_argument("--target", choices=LEVELS)
    parser.add_argument("--feature", help="Name, parent/child path or id")
    parser.add_argument("--json", action="store_true", help="Print a JSON report")
    parser.add_argument("--compare", metavar="SNAPSHOT", help="Compare the complete snapshot to the current specification")
    parser.add_argument("--advice", action="store_true", help="Report repeated rules and conflicting examples without failing")
    parser.add_argument("--color", choices=("auto", "always", "never"), default="auto",
                        help="Color text reports (default: auto on terminals)")
    parser.add_argument("--version", action="version", version=f"kjlint {VERSION}")
    args = parser.parse_args()
    report = Lint(args.file).run(args.target, args.feature, args.compare, args.advice)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print_report(report, args.color)
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")
    sys.exit(main())
