# Kimjang website

The website is a set of static HTML pages. Readers need no translation API, network connection or server. The default language is English. An explicit language directory always wins, even on a shared link. The root homepage remembers a previous selection when browser storage is available. Page links within an edition are relative, so they work in a GitHub Pages project subdirectory and from local files.

## Source of truth

- Edit Korean copy in [locales/ko.json](locales/ko.json). Keys are stable IDs. Keep an ID when wording changes. Add a new ID for a new meaning, even when two messages happen to share the same words.
- Edit HTML, localized SVGs and interactive scripts in [templates](templates). Use `{{messageId}}` for a message. For JavaScript use a single-quoted string, including inside string concatenation. Shared style sheets and illustrations live in [assets/](assets/). The four [example projects](../examples/) supply the YAML previews. Each `<!-- example:NAME -->` slot reads `examples/NAME/project.yml` at build time. The CLI page shares the Flappy Cat example. The build copies only the standalone Skill downloads to Pages.
- Each target JSON stores text and a short SHA-256 fingerprint of its Korean source. The source language is independent of the default display language. Changes to the layout do not invalidate unchanged messages.
- Keep the top navigation, example project identifiers, terminal transcripts, command names, paths and YAML keys stable. For each translation, preserve the source's inline markup, links, placeholders and maturity labels. Keep examples consistent with the code, including times, numerical inputs and expected values.

## Release labels

The header shows the first dated release in `CHANGELOG.md` (for example, `## v0.2 · 2026-12-18 (KST)`). Keep the README badge in sync with that heading. The installation page takes its Skill version from `skills/kimjang/SKILL.md`. The Specification page fills `{specversion}` from `design/SPEC.md`. Changing the Kimjang release requires no translation edits.

## Update one language

Run these commands from the repository root. Replace `fr` with the desired locale.

```sh
python scripts/translations.py check
python scripts/translations.py pending fr review-fr.json
```

The review file contains only missing or outdated messages and any invalid entries. It keeps previous text for context. Ask a translator or coding agent to update only the `text` field of each entry, using `original` as the source. Do not edit `source`. Empty results mean nothing needs translating. To update only part of a batch, omit untouched entries. The importer rejects a batch if the source changed since export. Retired IDs are pruned on import.

```sh
python scripts/translations.py apply fr review-fr.json
python scripts/translations.py check
python scripts/build_site.py
python scripts/build_site.py --check
python -m unittest discover -s tests -p "test_localization.py"
```

Repeat the export and import for each affected language before rendering. A missing, stale or invalid translation stops the build. The renderer writes every language edition and the English entry points in the site root. Do not hand-edit generated pages. Keep working review files out of the release.

## Review

Open the localized home page, switch languages on a deep link, and try the notepad and four demos. Review the writing and diagrams in context. Automated checks cover stale messages, markup, protected code, local links and generated content. A valid catalog can still contain a mistranslation.

For an optional desktop browser check, run `node tests/locale-smoke.cjs` from the repository root with Playwright and Chromium installed. Set `CHROMIUM_EXECUTABLE_PATH` to use a local Chromium executable. This exercises language preferences, deep links, agent selection, illustrations, layout and the interactive examples in all nine editions.
