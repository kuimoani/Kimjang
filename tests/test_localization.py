"""Exercise the static editions and incremental translation workflow offline."""
import json
from html import unescape
from struct import unpack
from functools import lru_cache
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
import unittest
from urllib.parse import urlsplit
from xml.etree import ElementTree

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import translations as tr
import render_navigation


class TranslationTests(unittest.TestCase):
    def test_one_change_invalidates_only_the_matching_message(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            path = root / "ko.json"
            source = {'greeting': '안녕하세요', 'action': '저장'}
            path.write_text(json.dumps(source), encoding='utf8')
            self.assertEqual(tr.load("en", root)[2], dict(greeting="missing", action="missing"))
            batch = {k: dict(source=tr.stamp(s),text=t) for (k,s),t in
                     zip(source.items(), ['Hello', 'Save'])}
            tr.submit('en', batch, root)
            self.assertEqual(tr.catalog('en', root), dict(greeting='Hello', action='Save'))
            source["greeting"] = "환영합니다"
            path.write_text(json.dumps(source), encoding='utf8')
            self.assertEqual(tr.load("en", root)[2], dict(greeting="stale"))
            with self.assertRaisesRegex(ValueError, "stale"):
                tr.catalog('en', root)
            with self.assertRaisesRegex(ValueError, "source changed"):
                tr.submit('en', batch, root)
            tr.submit('en', {'greeting': dict(source=tr.stamp(source['greeting']), text='Welcome')}, root)
            self.assertEqual(tr.catalog('en', root), dict(greeting='Welcome', action='Save'))

    def test_invalid_translation(self):
        for broken in ('', '   ', '저장', 'Edit', '<b>Save</b>', 'Save {item}'):
            self.assertTrue(tr.problems('저장 {name}', broken),broken)
        self.assertTrue(tr.problems('<code>project.yml</code>', '<code>project.yaml</code>'))
        self.assertTrue(tr.problems('Level 1', 'L1'))
        self.assertTrue(tr.problems('<a href="url">링크</a>', '<a href="other">Link</a>'))

    def test_social_previews(self):
        site = ROOT / "docs"
        base = "https://kuimoani.github.io/Kimjang/"
        image = (site / "assets/kimjang.png").read_bytes()
        self.assertTrue(image.startswith(b"\x89PNG\r\n\x1a\n"))
        self.assertLess(len(image), 1_000_000)
        self.assertEqual(unpack(">II", image[16:24]), (1280, 640))
        for path in site.rglob("*.html"):
            with self.subTest(page=path):
                page = path.read_text(encoding="utf8")
                pairs = re.findall(r'<meta (?:name|property)="([^"]+)" content="([^"]*)">', page)
                tags = {key: unescape(value) for key, value in pairs}
                self.assertEqual(len(pairs), len(tags))
                self.assertEqual(tags["og:url"], base + path.relative_to(site).as_posix().removesuffix("index.html"))
                self.assertEqual(tags["og:title"], unescape(re.search(r"<title>(.*?)</title>", page)[1]))
                self.assertEqual(tags["og:description"], tags["description"])
                self.assertEqual(tags["og:image"], base + "assets/kimjang.png")
                self.assertEqual((tags["og:image:width"], tags["og:image:height"]), ("1280", "640"))
                self.assertTrue(tags["og:image:alt"])
                self.assertEqual(tags["twitter:card"], "summary_large_image")
                for key in ("title", "description", "image", "image:alt"):
                    self.assertEqual(tags["twitter:" + key], tags["og:" + key])

    def test_localized_site(self):
        site = ROOT / "docs"
        resolve = lru_cache(None)(Path.resolve)
        render_navigation.render(site, check=True)
        self.assertEqual(set(tr.LANGUAGES), {'en','ko','zh-CN','ja','pt-BR','es','ru','fr','de'})
        pages = {p.resolve(): p.read_text(encoding="utf8") for p in site.rglob('*.html')}
        names = {p.name for p in site.glob('*.html')}
        for lang in [''] + list(tr.LANGUAGES):
            folder = site/lang
            self.assertEqual(names,{p.name for p in folder.glob('*.html')})
            messages = tr.catalog(lang or "en")
            for name in names:
                path = (folder/name).resolve()
                with self.subTest(page=path):
                    html = pages[path]
                    self.assertIn(f'<html lang="{lang or "en"}">',html)
                    self.assertEqual(re.findall(r'<option value="([^"]+)"',html),list(tr.LANGUAGES))
                    self.assertEqual(re.findall(r'<option value="([^"]+)"[^>]* selected>',html),[lang or 'en'])
                    self.assertEqual(len(re.findall('rel="alternate"', html)),10)
                    self.assertNotRegex(html, r"{{\w+}}")
                    if lang!='ko':
                        self.assertNotRegex(html.replace("김장","").replace("한국어",""), "[가-힣]")
                    for url in re.findall(r'(?:src|href|data-page)="([^"]+)"', html):
                        parts = urlsplit(url)
                        if parts.scheme or parts.netloc:
                            continue
                        dest = resolve(folder / parts.path) if parts.path else path
                        self.assertTrue(dest.is_relative_to(resolve(site)),url)
                        self.assertTrue(dest.is_file(),url)
                        if parts.fragment:
                            self.assertIn(f'id="{parts.fragment}"',pages[dest],(path,url))
                    if name == 'installation.html':
                        self.assertIn('GPT 6 Sol (low)',html)
                        self.assertIn('Sonnet 5.5 (low)',html)
                        for agent in ['codex','claude-code']:
                            self.assertIn(f'assets/kimjang-{agent}.zip',html)
                    if name=='spec.html':
                        full=yaml.safe_load(re.search(r'<pre id="full">(.*?)</pre>',html,re.S)[1])
                        self.assertEqual(len(full["features"]),3)
                        self.assertEqual(full["kimjang"], "0.5")
                        self.assertTrue(full["project"].strip())
                        test, = full["features"][0]["rules"][0]["tests"]
                        self.assertEqual(test["expected"], 3)
                        self.assertEqual(len(test["input"]), test["expected"])
                        self.assertIn(" ", test["input"])
                    if name in ('quickstart.html', 'installation.html'):
                        prompt=re.search(r'class="agent-prompt"><blockquote>([^<]+)</blockquote>',html)[1]
                        self.assertEqual(prompt,messages['installation15'])
            for script in (folder/'assets').glob('*.js'):
                text=script.read_text(encoding='utf8')
                self.assertNotRegex(text,r'{{\w+}}')
                if lang!='ko':
                    self.assertNotRegex(text,'[가-힣]')
            for picture in (folder/'assets').glob('*.svg'):
                ElementTree.parse(picture)


if __name__=='__main__':
    unittest.main()
