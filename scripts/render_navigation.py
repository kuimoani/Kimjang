"""Render every static language edition from one set of templates and catalogs."""
import json
from html import escape, unescape
from pathlib import Path
import re
from translations import LANGUAGES, TOKEN, catalog

ROOT = Path(__file__).resolve().parents[1]
PUBLIC_SITE = "https://kuimoani.github.io/Kimjang/"
SOCIAL_LOCALES = {
    "en": "en_US", "ko": "ko_KR", "zh-CN": "zh_CN", "ja": "ja_JP",
    "pt-BR": "pt_BR", "es": "es_ES", "ru": "ru_RU", "fr": "fr_FR", "de": "de_DE",
}
SPEC_VERSION = (ROOT / "SPEC.md").read_text(encoding="utf-8").splitlines()[0].split()[-1]


def release_version(changelog):
    """Use the newest dated release, ignoring any unreleased section."""
    match = re.search(r"^## (v\d+\.\d+(?:\.\d+)?) · \d{4}-\d{2}-\d{2}\b", changelog, re.M)
    if not match:
        raise ValueError("Expected a dated Kimjang release in CHANGELOG.md")
    return match[1]


RELEASE = release_version((ROOT / "CHANGELOG.md").read_text(encoding="utf-8"))

# A topic can be a whole document or a section within a longer document.
GROUPS = [
    ("Getting Started", [
        ("introduction", "Introduction"), ("installation", "Installation"), ("quickstart", "Quickstart"),
    ]),
    ("Concepts", []),  # Populated from chapter headings in reading order.
    ("Examples", [
        ("examples", "nav05"), ("tasks", "nav06"), ("pomodoro", "Pomodoro Timer"),
        ("pixel", "nav07"), ("sky", "Flappy Cat"), ("bricks", "brickName"), ("grove", "nav08"),
    ]),
    ("Guides", [
        ("outputs", "nav09"),
        ("guides#compare", "nav10"),
        ("guides#existing", "nav11"),
        ("guides#handoff", "nav12"),
    ]),
    ("Specification", [
        ("spec#structure", "nav13"), ("spec#requirements", "nav14"),
        ("spec#yaml-fields", "nav15"), ("spec#files", "nav16"), ("spec#history", "specHistory"),
    ]),
    ("Tools", [
        ("tools#lint", "kjlint"), ("tools#schema", "JSON Schema"), ("kjlint", "CLI Reference"),
    ]),
    ("Resources", [("faq", "FAQs")]),
]
ICONS = {
    "Getting Started": "M3 5q4-2 9 1 5-3 9-1v15q-4-2-9 0-5-2-9 0ZM12 6v14",
    "Concepts": "M9 17h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9Zm1 4h4",
    "Examples": "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    "Guides": "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-5-4-2 6-6 2 2-6Z",
    "Specification": "M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6M9 16h4",
    "Tools": "M2 4h20v16H2zM6 9l3 3-3 3m6 0h5",
    "Resources": "M4 3v18M8 3v18M12 5l5-1 4 16-5 1Z",
}
TITLES = {"concepts": "Concepts", "guides": "Guides", "spec": "Specification", "tools": "Tools"}


def link(dest, label, current=False):
    active = ' aria-current="page"' if current else ''
    return f'<a href="{dest}"{active}>{escape(label)}</a>'


def header(current, examples, messages, locale, prefix):
    section = current if current in ("index", "installation") else (
        "examples" if current in examples else "introduction")
    items = [("index", "Home"), ("introduction", "Documentation"),
             ("installation", "Install"), ("examples", "Examples")]
    nav = "".join(link(name + ".html", label, name == section) for name, label in items)
    options = ''.join(
        f'<option value="{lang}" lang="{lang}" data-page="{prefix}{lang}/{current}.html"'
        + (' selected' if locale == lang else '') + f'>{name}</option>'
        for lang, name in LANGUAGES.items())
    return ('<header><div class="frame bar"><div class="wordmark"><a class="brand" href="index.html">'
            '<img src="assets/mark.svg" width="36" height="36" alt="">Kimjang</a>'
            '<a class="edition" href="https://github.com/kuimoani/Kimjang/blob/main/CHANGELOG.md" '
            f'target="_blank" rel="noopener noreferrer" aria-label="Kimjang {RELEASE} · Changelog">{RELEASE}</a></div>'
            f'<nav aria-label="{escape(messages["nav02"])}">{nav}</nav>'
            '<label class="locale"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/>'
            '<ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>'
            f'<select id="locale" aria-label="{escape(messages["nav01"])}">{options}</select></label>'
            '</div><div id="meter"></div></header>')


def contents(groups, current, messages):
    rows = [f'<aside class="doc-menu" aria-label="{escape(messages["nav04"])}">']
    for heading, items in groups:
        expanded = any(entry.split("#")[0] == current for entry, _ in items)
        icon = f'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="{ICONS[heading]}"/></svg>'
        rows.append(f'<details{" open" if expanded else ""}><summary>{icon}{heading}</summary><div>')
        for entry, title in items:
            name, _, anchor = entry.partition("#")
            dest = name + ".html"
            if anchor:
                dest = ("" if current == name else dest) + "#" + anchor
            rows.append(link(dest, title, current == name and not anchor))
        rows.append("</div></details>")
    return "\n".join(rows + ["</aside>"])


def navigation(pages, messages, locale, prefix):
    chapters = re.findall(r'<section class="unit" id="([^"]+)" data-toc="([^"]+)">',
                          pages["concepts"])
    if not chapters or len({anchor for anchor, _ in chapters}) != len(chapters):
        raise ValueError("Concepts requires chapter headings with unique anchors")
    groups = [(label, [(entry, messages.get(title, title)) for entry, title in items] if label != "Concepts" else [
        (f"concepts#{key}", title) for key, title in chapters
    ]) for label, items in GROUPS]
    examples = {key for key, _ in dict(groups)["Examples"]}
    titles = {"index": "Home"}
    for _, items in groups:
        for entry, label in items:
            name = entry.split("#")[0]
            titles.setdefault(name, TITLES.get(name, label))
    order = list(titles)
    if set(pages) != set(order):
        raise ValueError("Each page needs an entry in the documentation navigation")
    for i, name in enumerate(order):
        text = pages[name]
        regions = {"header": header(name, examples, messages, locale, prefix)}
        if i:
            before = order[i-1]
            after = order[(i+1) % len(order)]
            back = link(before + ".html", "← " + titles[before])
            forward = link(after + ".html", titles[after] + " →")
            regions.update(menu=contents(groups, name, messages), pager=f'<div class="next">{back}{forward}</div>')
        for key, markup in regions.items():
            start, end = f"<!-- {key} -->", f"<!-- /{key} -->"
            if text.count(start) != 1 or text.count(end) != 1:
                raise ValueError(f"Expected exactly one {key} in {name}")
            text = text[:text.index(start)+len(start)] + "\n" + markup + "\n" + text[text.index(end):]
        yield name, text


TEMPLATES = ROOT / 'website' / 'templates'


def substitute(text, messages, kind):
    def replace(match):
        value = messages[match[1]]
        if kind == '.js':
            # All message slots in JS are inside single-quoted strings.
            return (value.replace('\\', '\\\\').replace("'", "\\'")
                    .replace('\n', '\\n').replace('\r', '\\r'))
        if text[match.start() - 2:match.start()] == '="':
            return escape(value)
        tags = re.split(r'(<[^<>]+>)', value)
        return ''.join(token if i % 2 else escape(token, quote=False) for i, token in enumerate(tags))
    return TOKEN.sub(replace, text)


def write(path, text, check):
    if path.is_file() and path.read_text(encoding='utf-8') == text:
        return
    if check:
        raise SystemExit(f"Stale generated file: {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8', newline='\n')


def example(name):
    spec = ROOT / "examples" / name / "project.yml"
    return escape(spec.read_text(encoding="utf-8").rstrip(), quote=False)


def timer_examples(templates):
    """Render complete files for each stage from the shared 50-minute example."""
    shared = example("pomodoro")
    designs = {"orbit": "Show time left as an orange ring.",
               "bar": "Show time left as a green horizontal bar."}

    def render_timer(match):
        kind, minutes = match.groups()
        text = shared.replace("50 minutes", minutes + " minutes").replace("50:00", minutes + ":00")
        if kind == "root":
            return text
        return text + (
            "\n  - name: Break\n    rules:\n      - A break lasts 5 minutes."
            "\nstack: [HTML, CSS, JavaScript]"
            "\nstyles:\n  - " + designs[kind]
            + ("\nhistory:\n  - Extended focus sessions to 50 minutes." if kind == "orbit" and minutes == "50" else ""))

    page = Path("pomodoro.html")
    templates[page] = re.sub(r"<!-- timer:(root|orbit|bar):(25|50) -->", render_timer, templates[page])


def split_example(templates):
    """Use the final game spec for both the inline and the file previews."""
    folder = ROOT / "examples/grove/refactored"
    root = (folder / "project.yml").read_text(encoding="utf-8").rstrip()
    inline = [root, "features:"]
    blocks = []
    for name in ("survival", "upgrades", "gems", "pause"):
        filename = f"features/{name}.yml"
        content = (folder / filename).read_text(encoding="utf-8").rstrip()
        lines = content.splitlines()
        inline.append("  - " + lines[0])
        inline.extend("    " + line for line in lines[1:])
        blocks.append(f'<div class="code"><div>{filename}</div><pre data-yaml>{escape(content)}</pre></div>')
    page = Path("grove.html")
    templates[page] = templates[page].replace('<pre id="updated"></pre>',
        '<pre id="updated">' + escape("\n".join(inline)) + '</pre>').replace(
        "<!-- split:grove -->", f'<div class="code"><div>project.yml</div><pre data-yaml>{escape(root)}</pre></div>'
        + "\n".join(blocks))


def social_tags(page, folder, name, lang, illustration):
    """Expose the localized page to crawlers that do not run JavaScript."""
    title = unescape(re.search(r'<title>(.*?)</title>', page)[1])
    description = unescape(re.search(r'<meta name="description" content="([^"]+)">', page)[1])
    url = PUBLIC_SITE + (folder + "/" if folder else "") + ("" if name == "index" else name + ".html")
    shared = {
        "title": title,
        "description": description,
        "image": PUBLIC_SITE + "assets/kimjang.png",
        "image:alt": f"Kimjang — If AI is the compiler, what’s our source code? · {illustration}",
    }
    og = {
        "type": "website", "site_name": "Kimjang", "url": url, "locale": SOCIAL_LOCALES[lang],
        **shared, "image:type": "image/png", "image:width": "1280", "image:height": "640",
    }
    card = {"card": "summary_large_image", **shared}
    return [f'<meta property="og:{key}" content="{escape(value)}">' for key, value in og.items()] + [
        f'<meta name="twitter:{key}" content="{escape(value)}">' for key, value in card.items()
    ]


def render(site, check=False, *, preview=None):
    # A source-language review must never publish stale translations.
    languages = ['ko'] if preview else LANGUAGES
    catalogs = {lang: catalog(lang) for lang in languages}
    write(site / "assets/return-language.js",
          "try {\n  const lang = localStorage.getItem('kimjang.lang');\n"
          f"  if ({json.dumps(list(LANGUAGES))}.includes(lang)) {{\n"
          "    location.replace(lang + '/index.html' + location.search + location.hash);\n"
          "  }\n} catch {}\n", check)
    templates = {path.relative_to(TEMPLATES): path.read_text(encoding='utf-8')
                 for path in TEMPLATES.rglob('*') if path.is_file()}
    # The product, Skill and YAML specification have independent versions.
    for messages in catalogs.values():
        messages["nav03"] = messages["nav03"].replace("{specversion}", SPEC_VERSION)
    skill = (ROOT / "skills/kimjang/SKILL.md").read_text(encoding="utf-8")
    skill_title = re.search(r"^# (Kimjang Skill v\S+)$", skill, re.M)[1]
    install = Path("installation.html")
    templates[install] = templates[install].replace("<!-- skill-title -->", escape(skill_title))
    split_example(templates)
    timer_examples(templates)
    # Inject the public example once, before locale substitution. A literal
    # slot in the HTML keeps generated YAML out of the editable templates.
    for path, text in templates.items():
        if path.suffix == ".html":
            templates[path] = re.sub(r"<!-- example:([a-z0-9-]+) -->",
                                     lambda m: example(m[1]), text)
    local = {p.as_posix() for p in templates}
    required = set().union(*(TOKEN.findall(text) for text in templates.values()))
    required.update(f'nav{i:02}' for i in range(1, 19))
    if required != set(catalogs['ko']):
        raise ValueError(f"Unmatched template or message keys: {required ^ set(catalogs['ko'])}")
    # Keep the original entry points usable. Explicit /en/ links always win
    # over the optional saved language of a visitor returning to the root.
    for folder in ([''] if preview else ['', *LANGUAGES]):
        lang = folder or ('ko' if preview else 'en')
        messages = catalogs[lang]
        prefix = '../' if folder else ''
        target = site / folder
        pages = {}
        for path, text in templates.items():
            body = substitute(text, messages, path.suffix)
            if path.suffix == '.html':
                pages[path.stem] = body.replace('<html lang="ko">', f'<html lang="{lang}">')
            else:
                if path.suffix == '.svg':
                    body = body.replace('lang="ko"', f'lang="{lang}"')
                write(target / path, body, check)
        for name, text in navigation(pages, messages, lang, prefix):
            links = [f'<link rel="alternate" hreflang="{key}" href="{prefix}{key}/{name}.html">'
                     for key in LANGUAGES]
            links.append(f'<link rel="alternate" hreflang="x-default" href="{prefix}en/{name}.html">')
            if preview:
                links = []
                text = re.sub(r'<a class="edition".*?</a>',
                              f'<span class="edition">{escape(preview)}</span>', text, count=1)
                text = re.sub(r'<label class="locale">.*?</label>',
                              '<span class="preview-label">한국어 미리보기</span>', text, count=1)
            else:
                links.extend(social_tags(text, folder, name, lang, messages["index02"]))
            if name == 'index' and not folder and not preview:
                links.append('<script src="assets/return-language.js"></script>')
            text = text.replace('</head>', '\n'.join(links) + '\n</head>')
            if folder:
                text = re.sub(r'((?:src|href)=")(assets/[^"]+)"',
                              lambda m: m[1] + ('' if m[2] in local else prefix) + m[2] + '"', text)
            write(target / (name + '.html'), text, check)
    print(f"{len(languages)} languages, {len(pages)} pages each.")
