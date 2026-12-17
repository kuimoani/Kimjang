"""Update only changed Kimjang messages. No network access or API keys required."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1] / "website" / "locales"
LANGUAGES = {
    "en": "English", "ko": "한국어", "zh-CN": "简体中文", "ja": "日本語",
    "pt-BR": "Português (Brasil)", "es": "Español", "ru": "Русский",
    "fr": "Français", "de": "Deutsch",
}
MARKS = re.compile(r'<[^<>]+>|\{[a-z]+\}')
TOKEN = re.compile(r'{{([a-zA-Z0-9]+)}}')


def read(path):
    def unique(entries):
        result = {}
        for key, value in entries:
            if key in result:
                raise ValueError(f"Duplicate key {key} in {path}")
            result[key] = value
        return result
    return json.loads(path.read_text(encoding="utf-8-sig"), object_pairs_hook=unique)


def stamp(text):
    return sha256(text.encode()).hexdigest()[:16]


def problems(original, translation):
    if not isinstance(translation, str) or not translation.strip():
        return "empty"
    if re.search('[가-힣]', translation.replace('김장', '')):
        return "untranslated"
    if MARKS.findall(original.replace('<br>', '')) != MARKS.findall(translation.replace('<br>', '')):
        return "markup or placeholders changed"
    if '{{' in translation or '}}' in translation or re.search(r'<(?![^<>]+>)', translation):
        return "malformed markup"
    if any(code not in translation for code in re.findall(r'<code>[^<]+</code>', original) if not re.search('[가-힣]', code)):
        return "code changed"
    if any(original.count(term) != translation.count(term) for term in ("$kimjang", "/kimjang")):
        return "Skill invocation changed"
    if Counter(re.findall(r'Level [012]', original)) != Counter(re.findall(r'Level [012]', translation)):
        return "maturity labels changed"
    return ""


def load(lang, root=ROOT):
    source = read(root / "ko.json")
    if lang == 'ko':
        return source, {}, {}
    path = root / f"{lang}.json"
    translations = read(path) if path.exists() else {}
    issues = {}
    for key, original in source.items():
        record = translations.get(key)
        if not record:
            issues[key] = 'missing'
        elif record['source'] != stamp(original):
            issues[key] = 'stale'
        else:
            error = problems(original, record['text'])
            if error:
                issues[key] = error
    for key in translations.keys() - source.keys():
        issues[key] = "retired"
    return source, translations, issues


def catalog(lang, root=ROOT):
    source, translations, issues = load(lang, root)
    if issues:
        details = ', '.join(f'{k} ({v})' for k, v in list(issues.items())[:8])
        raise ValueError(f"{lang}: {len(issues)} translation issues: {details}. Run translations.py pending {lang}")
    return source if lang == 'ko' else {k: record["text"] for k, record in translations.items()}


def submit(lang, updates, root=ROOT):
    if lang == 'ko':
        raise ValueError("Edit ko.json directly.")
    source, existing, _ = load(lang, root)
    for key, row in updates.items():
        if row["source"] != stamp(source[key]):
            raise ValueError(f"{key}: source changed while translating. Export again.")
        error = problems(source[key], row["text"])
        if error:
            raise ValueError(f"{lang} {key}: {error}")
        existing[key] = dict(source=row["source"], text=row["text"])
    content = {k: existing[k] for k in source if k in existing}
    path = root / f'{lang}.json'
    path.write_text(json.dumps(content,ensure_ascii=False,indent=2) + '\n',encoding='utf-8',newline='\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['pending', 'apply', 'check'])
    parser.add_argument('language', choices=LANGUAGES.keys()-{'ko'}, nargs='?')
    parser.add_argument('file', type=Path, nargs='?')
    args = parser.parse_args()
    if args.action != 'check' and not args.language:
        parser.error("Choose a target language.")
    if args.action == 'apply':
        if not args.file:
            parser.error("Specify a reviewed JSON file.")
        submit(args.language, read(args.file))
        return
    failed = False
    for lang in ([args.language] if args.language else LANGUAGES):
        source, translations, issues = load(lang)
        if args.action == 'pending':
            queue = {k: dict(source=stamp(s), original=s, text=translations.get(k,{}).get('text',''))
                     for k,s in source.items() if k in issues}
            data = json.dumps(queue, ensure_ascii=False, indent=2) + '\n'
            if args.file:
                args.file.write_text(data,encoding="utf-8",newline="\n")
            else:
                sys.stdout.buffer.write(data.encode('utf-8'))
            return
        print(lang, dict(Counter(issues.values())) if issues else f"{len(source)} current")
        failed |= bool(issues)
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
