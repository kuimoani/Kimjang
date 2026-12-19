"""Read-only validator for Kimjang Specification v0.3 and feature maturity report."""
import argparse
from copy import deepcopy
import json
import os
from pathlib import Path
import stat
import sys

import yaml
from jsonschema import Draft202012Validator

VERSION = "0.5.0"
SPEC = "0.3"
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


def changes(before, after, path=(), old_path=()):
    """Align sibling features by name. All other arrays retain their order."""
    if (isinstance(before, list) and isinstance(after, list) and len(path) % 2
            and all(k == "features" for k in path[::2])):
        old = {item["name"]: (i, item) for i, item in enumerate(before)}
        for i, item in enumerate(after):
            previous = old.pop(item["name"], None)
            field = path + (i,)
            if previous is None:
                yield dict(kind="add", path=pointer(field), after=item)
            else:
                yield from changes(previous[1], item, field, old_path + (previous[0],))
        for i, item in old.values():
            yield dict(kind="remove", path=pointer(old_path + (i,)), before=item)
        return
    if isinstance(before, list) and isinstance(after, list):
        before, after = dict(enumerate(before)), dict(enumerate(after))
    if isinstance(before, dict) and isinstance(after, dict):
        for key in dict.fromkeys([*before, *after]):
            field = path + (key,)
            if key not in before:
                yield dict(kind="add", path=pointer(field), after=after[key])
            elif key not in after:
                yield dict(kind="remove", path=pointer(old_path + (key,)), before=before[key])
            else:
                yield from changes(before[key], after[key], field, old_path + (key,))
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
    def __init__(self, entry, baseline=False):
        self.entry = Path(entry).resolve()
        self.root = self.entry.parent
        schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
        self.baseline = baseline
        self.legacy = False
        defs = schema["$defs"]
        self.feature = Draft202012Validator({"$defs": defs, "$ref": "#/$defs/feature"})
        self.history = Draft202012Validator({"$defs": defs, "$ref": "#/$defs/historyFile"})
        if baseline:
            # Only --compare may load the previous format. Keep it out of the authoring schema.
            defs = schema["$defs"] = deepcopy(defs)
            feature = defs["feature"]
            content = {k: feature["properties"][k] for k in ("features", "rules", "cases", "examples")}
            feature["properties"]["file"] = {"type": "string", "pattern": r"^(?!/)(?!.*[:\\])[^\r\n]+\.yml$"}
            feature["if"] = {"required": ["file"]}
            feature["then"] = {"properties": dict.fromkeys(content, False)}
            self.detail = Draft202012Validator({"$defs": defs, "type": "object", "minProperties": 1,
                                                 "additionalProperties": False, "properties": content})
        self.project = Draft202012Validator(schema)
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
                if unknown == ["file"]:
                    message = "Move the complete named feature into features/ and remove file."
            elif e.validator == "minProperties" and validator is self.project and "history" in data:
                message = "Add project information or requirements alongside history."
            elif path == ("history",) and e.validator in ("type", "minItems"):
                message = "Use a nonempty list of changes or omit history."
            elif path[:-1] == ("history",) and e.validator in ("type", "pattern"):
                message = "Write each change as nonblank text."
            elif e.validator == "required":
                message = "Missing field. " + e.message
            elif path[-1:] == ("stack",) and e.validator in ("type", "minItems"):
                message = "Use a nonempty list of technologies or omit stack."
            elif path[-2:-1] == ("stack",) and e.validator in ("type", "pattern"):
                message = "Write each technology as nonblank text, optionally including its use."
            elif path[-1:] == ("styles",) and e.validator in ("type", "minItems"):
                message = "Use a nonempty list of visual requirements or omit styles."
            elif path[-2:-1] == ("styles",) and e.validator in ("type", "pattern"):
                message = "Write each style as nonblank text."
            elif e.validator == "pattern":
                message = "Use a relative .yml path." if path[-1:] == ("file",) else "Enter nonblank text."
            self.error("SCHEMA", message, file, path)
        if problems:
            return None
        self.cache[file] = data
        return data

    def sibling(self, name):
        path = self.root / name
        try:
            return path.lstat()
        except FileNotFoundError:
            return None
        except OSError:
            self.error("IO", "Cannot inspect path.", path)
            return None

    def project_files(self, doc):
        """Validate metadata separately and choose a single discovery root."""
        history = self.root / "history.yml"
        info = self.sibling(history.name)
        if info:
            if not stat.S_ISREG(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
                self.error("IO", "Use a regular history.yml without links.", history)
            elif "history" in doc:
                self.error("HISTORY", "Keep history inline or in history.yml, not both.", self.entry, ("history",))
            else:
                self.read(history, self.history)
        if self.legacy:
            return None
        current, previous = self.sibling("features"), self.sibling("specs")
        if current and previous:
            self.error("DIR", "Resolve features/ and specs/ before continuing.", self.entry)
            return None
        if current or previous:
            return self.root / ("features" if current else "specs")
        return None

    def directory(self, folder):
        """Yield named feature files and their matching child directories. Never follow links."""
        if folder is None:
            return
        try:
            info = folder.lstat()
            if not stat.S_ISDIR(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
                self.error("DIR", "Use a regular feature directory without links.", folder)
                return
            paths = sorted(folder.iterdir(), key=lambda p: p.name)
        except OSError:
            self.error("IO", "Cannot read feature directory.", folder)
            return
        files, dirs = {}, {}
        for path in paths:
            try:
                info = path.lstat()
            except OSError:
                self.error("IO", "Cannot inspect path.", path)
                continue
            if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
                self.error("DIR", "Links are not allowed in feature directories.", path)
            elif stat.S_ISDIR(info.st_mode):
                dirs[path.name] = path
            elif path.name.endswith(".yml"):
                if stat.S_ISREG(info.st_mode) and len(path.name) > 4:
                    files[path.name[:-4]] = path
                else:
                    self.error("DIR", "Use a named regular .yml file.", path)
        for stem, path in dirs.items():
            if stem not in files:
                self.error("DIR", f"Missing sibling {stem}.yml for this folder.", path)
        for stem, path in files.items():
            body = self.read(path, self.feature)
            if body is not None:
                yield path, (), body, dirs.get(stem)

    def walk(self, source, doc, base=(), names=(), stack=(), advise=False, folder=None):
        resolved = {k: v for k, v in doc.items() if k not in ("features", "file")}
        if advise:
            for suffix, code, message in advice_for(doc):
                self.advice.append(dict(code=code, message=message, **self.location(source, base + suffix)))
        children = [(source, base + ("features", i), f, None) for i, f in enumerate(doc.get("features", []))]
        children.extend(self.directory(folder))
        seen = set()
        for file, p, feature, subdir in children:
            label = names + (feature["name"],)
            if feature["name"] in seen:
                self.error("DUPLICATE", "Duplicate sibling feature " + feature["name"] +
                           ". Rename it or move it under another parent.", file, p + ("name",))
                continue
            seen.add(feature["name"])
            src, body, key = file, feature, p
            if "file" in feature and not self.legacy:
                self.error("SCHEMA", "Move the complete named feature into features/ and remove file.", file, p + ("file",))
                continue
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
            child = self.walk(src, body, key, label, stack + (file,), advise, subdir)
            if "file" in feature:
                child = {**{k: v for k, v in feature.items() if k != "file"}, **child}
            resolved.setdefault("features", []).append(child)
        return resolved

    def run(self, target=None, selector=None, compare=None, advise=False):
        doc = self.read(self.entry, self.project)
        if doc is not None:
            def has_links(node):
                return any("file" in f or has_links(f) for f in node.get("features", []))

            self.legacy = self.baseline and has_links(doc)
            folder = self.project_files(doc) if self.entry.name == "project.yml" else None
            doc = {key: value for key, value in doc.items() if key != "history"}
            self.resolved = self.walk(self.entry, doc, advise=advise, folder=folder)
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
            old = Lint(compare, baseline=True)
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
