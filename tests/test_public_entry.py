from pathlib import Path
import re
import unittest
from urllib.parse import urljoin


class PublicEntry(unittest.TestCase):
    def test_player_links_reach_the_same_tools_as_the_homepage(self):
        root = Path(__file__).resolve().parents[1]
        base = "https://fengie.github.io/Heaven.gg/"
        intro = (root / "README.md").read_text(encoding="utf8").split("```", 1)[0]
        links = set(re.findall(r"\]\((https://[^)]+)\)", intro))
        home = (root / "web/index.html").read_text(encoding="utf8")
        routes = {urljoin(base, href) for href in re.findall(r'href="([^"]+)"', home)}
        self.assertIn(base, links)
        for page in ("game-tools.html", "aion2/profile.html", "aion2/index.html"):
            self.assertIn(base + page, links & routes)
