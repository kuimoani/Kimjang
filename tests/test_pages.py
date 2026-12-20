"""Check site navigation, Skill instructions and external links."""
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit
from xml.etree import ElementTree

import yaml


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.external = []

    def handle_starttag(self, tag, attrs):
        if tag != "a":
            return
        link = dict(attrs)
        url = link.get("href") or ""
        parts = urlsplit(url)
        if parts.netloc and parts.scheme in ("", "http", "https"):
            self.external.append((self.getpos()[0], url, link.get("target")))


class PagesTests(unittest.TestCase):
    def test_home_and_introduction_explain_the_compiler_analogy(self):
        site = Path(__file__).resolve().parents[1] / "docs/ko"
        home = (site / "index.html").read_text(encoding="utf-8").split("<main ", 1)[1]
        title = re.search(r"<h1>(.*?)</h1>", home, re.S)[1]
        self.assertEqual(re.sub(r"<[^>]+>", "", title.replace("<br>", " ")),
                         "AI가 Compiler라면, 우리의 Source Code는 무엇일까요?")
        self.assertIn('href="introduction.html"', home)
        self.assertIn('src="assets/kimjang-loop.svg"', home)
        diagram = ElementTree.parse(site / "assets/kimjang-loop.svg")
        labels = " ".join("".join(element.itertext()) for element in diagram.findall(".//{*}text"))
        for concept in ["Incremental Development", "SDD", "SSOT", "AI Coding",
                        "Multiple Outputs", "Lint & Test", "Capture"]:
            self.assertIn(concept, labels)
        intro = (site / "introduction.html").read_text(encoding="utf-8")
        article = intro.split("<article ", 1)[1].split("</article>", 1)[0]
        for term in ("Source Code", "Compiler", "프롬프트", "YAML", "outputs/"):
            self.assertIn(term, article)
        for sketch in ("compiler", "review"):
            self.assertIn(f'src="../assets/intro/{sketch}.webp"', article)
        for old in ("<pre", "kjlint", "<input", "agent-prompt"):
            self.assertNotIn(old, article)

    def test_introduction_opens_with_the_credited_comparison(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        intro = (site / "introduction.html").read_text(encoding="utf-8")
        opening = intro.split('<div class="intro">', 1)[1].split('<section id="compiler">', 1)[0]
        figure = re.search(r'<figure class="house-comparison">(.*?)</figure>', opening, re.S)[1]
        self.assertNotIn("<p>", figure)
        self.assertIn('src="assets/intro/development-approaches.png"', figure)
        self.assertRegex(figure, r'alt="[^"]*Waterfall[^"]*Agile[^"]*AI[^"]*"')
        credit = re.search(r"<figcaption>(.*?)</figcaption>", figure, re.S)[1]
        self.assertIn('href="https://www.linkedin.com/feed/update/urn:li:activity:7538631887972401153/"', credit)
        self.assertIn('target="_blank"', credit)

    def test_project_inspiration_closes_introduction(self):
        site = Path(__file__).resolve().parents[1] / "docs/ko"
        intro = (site / "introduction.html").read_text(encoding="utf-8")
        closing = intro.split("</article>", 1)[0].rsplit("</section>", 1)[1]
        self.assertIn('role="note"', closing)
        self.assertNotIn("감사의 글", closing)
        self.assertRegex(closing, r'</svg>\s*<p>Kimjang은')
        for name, url in [("Cucumber", "https://cucumber.io/docs/"),
                          ("Gherkin", "https://cucumber.io/docs/gherkin/reference/")]:
            self.assertRegex(closing, rf'<a href="{re.escape(url)}"[^>]*>{name}</a>')
        concepts = (site / "concepts.html").read_text(encoding="utf-8")
        comparison = concepts.split('id="markdown-and-yaml"', 1)[1].split("</section>", 1)[0]
        self.assertNotRegex(comparison, r"Cucumber|Gherkin|<dt>(Given|When|Then)</dt>")
        self.assertIn('href="spec.html#yaml-fields"', comparison)

    def test_version_next_to_brand_on_every_page(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        log = (site.parent / "CHANGELOG.md").read_text(encoding="utf-8")
        release = re.search(r"^## (v[0-9.]+) · [0-9]{4}-", log, re.M)[1]
        for page in site.rglob("*.html"):
            with self.subTest(page=page.relative_to(site)):
                html = page.read_text(encoding="utf-8")
                header = html.split("<header>", 1)[1].split("</header>", 1)[0]
                self.assertEqual(header.count(f">{release}</a>"), 1)
                self.assertRegex(header, rf'Kimjang</a><a class="edition" href="[^"]+/CHANGELOG\.md"[^>]*>{re.escape(release)}</a></div><nav')
                self.assertNotIn("SPEC", header)

    def test_documentation_navigation(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        for retired in ("terminology.html", "contributing.html"):
            self.assertFalse((site / retired).exists())
        chapters = re.findall(r'<section class="unit" id="([^"]+)" data-toc="([^"]+)">',
                              (site / "concepts.html").read_text(encoding="utf-8"))
        self.assertEqual(len(chapters), 4)
        for page in site.glob("*.html"):
            with self.subTest(page=page.name):
                html = page.read_text(encoding="utf-8")
                nav = html.split("<nav ", 1)[1].split("</nav>", 1)[0]
                self.assertEqual(re.findall(r'<a href="([^"]+)"[^>]*>([^<]+)</a>', nav), [
                    ("index.html", "Home"), ("introduction.html", "Documentation"),
                    ("installation.html", "Install"), ("examples.html", "Examples")])
                self.assertEqual(nav.count('aria-current="page"'), 1)
                if page.stem == "installation":
                    self.assertIn('href="installation.html" aria-current="page"', nav)
                if page.stem == "index":
                    self.assertNotIn("<aside", html)
                    self.assertNotIn('class="unit"', html)
                    continue
                menu = html.split("<aside ", 1)[1].split("</aside>", 1)[0]
                self.assertEqual(re.findall(r'</svg>([^<]+)</summary>', menu), [
                    "Getting Started", "Concepts", "Examples", "Guides",
                    "Specification", "Tools", "Resources"])
                self.assertEqual(menu.count("<details open>"), 1)
                resources = menu.split("Resources</summary>", 1)[1].split("</details>", 1)[0]
                self.assertEqual(re.findall(r'<a href="([^"]+)"[^>]*>([^<]+)</a>', resources),
                                 [("faq.html", "FAQs")])
                self.assertNotIn("<details", html.replace(menu, ""))
                prefix = "" if page.stem == "concepts" else "concepts.html"
                for anchor, label in chapters:
                    self.assertIn(f'href="{prefix}#{anchor}">{label}</a>', menu)

    def test_concepts_keeps_direct_links_to_merged_sections(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        html = (site / "concepts.html").read_text(encoding="utf-8")
        chapters = dict(re.findall(
            r'<section class="unit" id="([^"]+)"[^>]*>(.*?)</section>', html, re.S))
        self.assertEqual(list(chapters), ["context", "iteration", "markdown-and-yaml", "checks"])
        for chapter, targets in {"context": ["source"], "iteration": ["workflow", "decisions"],
                                 "checks": ["verification"]}.items():
            for target in targets:
                self.assertIn(f'id="{target}"', chapters[chapter])
        self.assertIn('src="assets/requirements.svg"', chapters["context"])
        self.assertIn('src="assets/cycle.svg"', chapters["iteration"])
        self.assertIn('class="pair samples"', chapters["markdown-and-yaml"])
        for label in ("kjlint", "PASS", "FAIL"):
            self.assertIn(label, chapters["checks"])

    def test_local_references(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        pages = {p: p.read_text(encoding="utf-8") for p in site.glob("*.html")}
        for page, html in pages.items():
            ids = re.findall(r'\bid="([^"]+)"', html)
            self.assertEqual(len(ids), len(set(ids)), page)
            for url in re.findall(r'(?:src|href)="([^"]+)"', html):
                parts = urlsplit(url)
                if parts.scheme or parts.netloc:
                    continue
                target = site / parts.path if parts.path else page
                self.assertTrue(target.is_file(), (page, url))
                if parts.fragment:
                    self.assertIn(f'id="{parts.fragment}"', pages[target], (page, url))

    def test_skill_examples_and_recommendations(self):
        site = Path(__file__).resolve().parents[1] / "docs/ko"
        installation = (site / "installation.html").read_text(encoding="utf-8")
        quickstart = (site / "quickstart.html").read_text(encoding="utf-8")
        for agent, model in [("Codex", "GPT 6 Sol (low)"), ("Claude Code", "Sonnet 5.5 (low)")]:
            card = installation.split(f"<h3>{agent}</h3>", 1)[1].split("</strong>", 1)[0]
            self.assertIn(model + " 이상", card)
        first = re.search(r'<div class="agent-prompt"><blockquote>.+?</blockquote>', installation)[0]
        self.assertIn("메모장", first)
        self.assertEqual(first, re.search(r'<div class="agent-prompt"><blockquote>.+?</blockquote>', quickstart)[0])
        for name in ["quickstart", "tasks", "sky", "pixel", "grove", "bricks", "pomodoro", "spec", "kjlint"]:
            html = (site / f"{name}.html").read_text(encoding="utf-8")
            self.assertIn('href="installation.html#skills"', html)
            self.assertIn('class="agent-prompt"', html)

    def test_course_order_and_pager(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        order = ["tasks", "pomodoro", "pixel", "sky", "bricks", "grove"]
        for hub in site.rglob("examples.html"):
            html = hub.read_text(encoding="utf-8")
            self.assertEqual(re.findall(r'<a class="card[^"]*" href="(\w+).html"', html), order)
            self.assertEqual(re.findall(r'<th scope="row"><a href="(\w+).html"', html), order)
            for i, slug in enumerate(order):
                article = (hub.parent / (slug + ".html")).read_text(encoding="utf-8")
                expected = (order + ["outputs"])[i+1]
                pager = article.split("<!-- pager -->", 1)[1].split("<!-- /pager -->", 1)[0]
                self.assertIn(f'href="{expected}.html"', pager)
                tag = re.search(r'<article.*?<div class="tag">(.*?)</div>', article, re.S)[1]
                self.assertIn(f"{i+1:02}", tag)

    def test_examples_start_with_requirements(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        for name in ("quickstart", "tasks", "sky", "pixel", "grove", "bricks", "pomodoro"):
            html = (site / f"{name}.html").read_text(encoding="utf-8")
            first = re.search(r"<section\b.*?</section>", html, re.S)[0]
            self.assertIn("Requirements", first)
            self.assertIn('href="installation.html#skills"', first)
            self.assertIn('href="installation.html#runtime"', first)
            self.assertLess(html.index(first), html.index('class="agent-prompt"'))

    def test_tutorials_close_with_a_usable_result_and_recap(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        for name in ("tasks", "sky", "pixel", "grove", "bricks", "pomodoro"):
            html = (site / f"{name}.html").read_text(encoding="utf-8")
            last = html.split("</article>")[0].rsplit("<section", 1)[1]
            self.assertIn('class="finish"', last)
            self.assertLess(last.index("<button"), last.index('class="recap"'))
            self.assertIn('class="takeaway"', last)
            self.assertEqual(last.count("<dt>"), 2)

    def test_selective_merge_guide(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        for page in site.rglob("guides.html"):
            with self.subTest(guide=page):
                html = page.read_text(encoding="utf-8")
                self.assertEqual(html.count('id="selective-merge"'), 1)
                section = html.split('id="selective-merge"', 1)[1].split('</section>', 1)[0]
                self.assertEqual(section.count('class="agent-prompt"'), 2)
                self.assertIn("Selective Merge", section)
                self.assertIn('class="capture-reply"', section)
                self.assertIn("project.yml", section)

    def test_reverse_capture_guide(self):
        import yaml
        site = Path(__file__).resolve().parents[1] / "docs"
        for page in site.rglob("guides.html"):
            with self.subTest(guide=page):
                html = page.read_text(encoding="utf-8")
                section = html.split('id="reverse-capture"', 1)[1].split("</section>", 1)[0]
                self.assertEqual(section.count('class="agent-prompt"'), 3)
                preview = yaml.safe_load(section.split('<pre id="base">')[1].split('</pre>')[0])
                feature, = preview["features"]
                self.assertEqual(feature["name"], "Selection")
                check, = feature["tests"]
                self.assertTrue(check["name"])
                self.assertEqual(check["input"], ["A", "B", "C", "B"])
                self.assertEqual(check["expected"], ["A", "C"])
                self.assertIn('guides.html#reverse-capture', page.with_name("installation.html").read_text(encoding="utf-8"))

    def test_outputs_guide_is_reachable_from_concepts_and_introduction(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        for name in ("introduction", "concepts"):
            html = (site / f"{name}.html").read_text(encoding="utf-8")
            article = html.split("<article ", 1)[1].split("</article>", 1)[0]
            self.assertIn('href="outputs.html"', article)
        guide = (site / "outputs.html").read_text(encoding="utf-8")
        self.assertIn('href="outputs.html" aria-current="page"', guide)
        self.assertIn('<code>project.yml</code>', guide)
        tree = guide.split("<b>outputs/</b>", 1)[1].split("</pre>", 1)[0]
        self.assertIn("001-bar/", tree)
        self.assertIn("002-ring/", tree)
        self.assertEqual(tree.count("project.yml"), 2)
        self.assertEqual(tree.count("app/index.html"), 2)
        self.assertIn("outputs/003-large-bar/", guide)
        self.assertIn('href="guides.html#checkpoint"', guide)
        self.assertIn('href="spec.html#history"', guide)

    def test_notepad_quickstart(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        guide = (site / "quickstart.html").read_text(encoding="utf-8")
        self.assertEqual(re.findall(r'<section id="([^"]+)"', guide), [
            "requirements", "generate", "design", "compare", "capture", "continue"])
        self.assertEqual(guide.count("<section"), guide.count("</section>"))
        intro, *steps = guide.split('<div class="sketch-step">')
        self.assertEqual(len(steps), 3)
        for area, sketch in zip([intro] + steps, ("vision", "generate", "compare", "capture")):
            image = f"assets/notepad/{sketch}.webp"
            self.assertRegex(area, rf'<img [^>]*src="{re.escape(image)}"[^>]*alt="[^"]+"')
            self.assertTrue((site / image).is_file())
        self.assertEqual(guide.count("<textarea"), 6)
        self.assertEqual(re.findall(r'data-design="(\w+)"', guide), ["Paper", "Night"] * 2)
        self.assertIn('id="verify"', guide)
        self.assertEqual(re.findall(r'data-policy="([^"]+)"', guide), ["manual", "auto", "open"])
        self.assertIn('src="assets/notepad.js"', guide)
        self.assertIn('src="assets/tutorial.js"', guide)

    def test_user_prompts_use_informal_korean(self):
        site = Path(__file__).resolve().parents[1] / "docs/ko"
        for page in site.glob("*.html"):
            html = page.read_text(encoding="utf-8")
            for text in re.findall(r'<div class="agent-prompt"><blockquote[^>]*>(.+?)</blockquote>', html):
                self.assertNotRegex(text, r"(?:세요|습니다|니다|해요|돼요|할게요|싶어요|나요)[.?!\s]", page.name)

    def test_examples_stay_local_to_their_page(self):
        site = Path(__file__).resolve().parents[1] / "docs/ko"
        for page in site.glob("*.html"):
            html = page.read_text(encoding="utf-8")
            self.assertNotRegex(html, r"읽기 목록|reading-list|기술 글을 모아|Kimjang과 Git|Pocket Ledger|달빛 배달", page.name)
            # The shared menu links to every live example. Check only each article.
            body = html.split("<!-- /menu -->")[-1].split("<!-- pager -->")[0]
            if page.stem not in {"tasks", "examples"}:
                self.assertNotRegex(body, r"오늘 할 일|완료한 일|메일 답장|할 일 앱", page.name)
            if page.stem not in {"sky", "examples"} and "Flappy Cat" in body:
                self.assertIn('href="sky.html#first-spec"', body)
            if page.stem == "concepts":
                self.assertNotIn("kjlint", body.split('id="checks"')[0])
                self.assertIn("kjlint", body.split('id="checks"')[1].split("</section>")[0])

    def test_specification_examples_within_one_page(self):
        site = Path(__file__).resolve().parents[1] / "docs/ko"
        html = (site / "spec.html").read_text(encoding="utf-8")
        complete = yaml.safe_load(re.search(r'<pre id="full">(.*?)</pre>', html, re.S)[1])
        counter, reset, alert = complete["features"]
        self.assertIsInstance(reset, str)
        self.assertIsInstance(alert, str)
        example, = counter["rules"][0]["tests"]
        self.assertEqual(len(example["input"]), example["expected"])
        self.assertNotEqual(len(example["input"].replace(" ", "")), example["expected"])
        fragments = [yaml.safe_load(block) for block in re.findall(r"<pre>(.*?)</pre>", html, re.S)
                     if block.startswith(("kimjang:", "name:"))]
        child = next(block for block in fragments if "name" in block)
        self.assertEqual(child, counter)
        clear = next(block["features"][0] for block in fragments
                     if block.get("features") and isinstance(block["features"][0], dict)
                     and block["features"][0]["name"] == reset)
        self.assertEqual(len(clear["rules"][0]["rules"]), 2)
        self.assertIn(example["input"], clear["tests"][0]["input"])
        self.assertIn("0", clear["tests"][0]["expected"])

    def test_external_references_open_in_new_tabs(self):
        site = Path(__file__).resolve().parents[1] / "docs"
        references = 0
        for page in site.rglob("*.html"):
            links = Links()
            links.feed(page.read_text(encoding="utf-8"))
            links.close()
            for line, url, target in links.external:
                references += 1
                with self.subTest(page=page.name, line=line, url=url):
                    self.assertEqual(target, "_blank")
        self.assertGreater(references, 0, "Expected external technical references on Pages")
