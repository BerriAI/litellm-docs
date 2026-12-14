"""Regression tests for the example-pii rule in check-docs.py."""
import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("check_docs", ROOT / "scripts/check-docs.py")
checks = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checks)

TEAM_EMAIL = "jane" + "@" + "berri.ai"
GMAIL = "jane.doe" + "@" + "gmail.com"
REAL_PHONE = "+1 412-" + "612-9992"
REAL_KEY = "sk-" + "tXL0wt5lOOVK" + "9sfY2UacA"


def kinds(line):
    return [kind for kind, _ in checks.example_pii_literals(line)]


class ExamplePiiLineTests(unittest.TestCase):
    def test_team_and_personal_addresses_are_flagged(self):
        self.assertEqual(kinds(f'-d \'{{"user_email": "{TEAM_EMAIL}"}}\''), ["email address"])
        self.assertEqual(kinds(f"contact {GMAIL}"), ["email address"])

    def test_example_domains_and_public_inboxes_pass(self):
        for line in ("alice@example.com", "bob@sub.example.org", "a@team.test", "x@host.invalid", "support@berri.ai"):
            self.assertEqual(kinds(line), [], line)

    def test_git_remotes_noreply_and_connection_strings_pass(self):
        for line in (
            "git clone git@github.com:BerriAI/litellm.git",
            "1+someone@users.noreply.github.com",
            "postgresql://<user>:<password>@db.internal.svc:5432/litellm",
        ):
            self.assertEqual(kinds(line), [], line)

    def test_real_phone_numbers_are_flagged_and_555_numbers_pass(self):
        self.assertEqual(kinds(f"call {REAL_PHONE}"), ["phone number"])
        self.assertEqual(kinds("call +1 202-555-0123 or (202) 555-0199"), [])

    def test_random_looking_keys_are_flagged_and_placeholders_pass(self):
        self.assertEqual(kinds(f'"key": "{REAL_KEY}"'), ["key"])
        for line in ("sk-your-key", "sk-your-virtual-key-here", "sk-test-example-key-123"):
            self.assertEqual(kinds(line), [], line)

    def test_the_marker_skips_the_line(self):
        self.assertEqual(kinds(f"{TEAM_EMAIL} {{/* keep-example-pii */}}"), [])


class ExamplePiiDiffTests(unittest.TestCase):
    def git(self, root, *args):
        subprocess.run(["git", *args], cwd=root, check=True, capture_output=True)

    def test_only_added_lines_are_reported(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            docs = root / "docs"
            docs.mkdir()
            page = docs / "page.md"
            page.write_text(f"# Page\n\nOld {TEAM_EMAIL}\n")
            self.git(root, "init", "-q")
            self.git(root, "add", ".")
            self.git(root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "base")
            page.write_text(f"# Page\n\nOld {TEAM_EMAIL}\nNew {GMAIL}\n")
            (docs / "new.mdx").write_text(f"Key {REAL_KEY}\n")
            errors = checks.example_pii_errors("HEAD", ["docs"], repo_root=str(root))
        self.assertEqual(sorted((e[1], e[2]) for e in errors), [("docs/new.mdx", 1), ("docs/page.md", 4)])


if __name__ == "__main__":
    unittest.main()
