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
REAL_PHONE = "+1 147-263-9084"
REAL_KEY = "sk-" + "Qm7tRx2VbN9kLc4WzP8hJd"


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
            "redis://default:s3cret@cache.internal.net:6379",
            "DATABASE_URL=postgresql://user:pass@db.internal.svc:5432/litellm",
            "export REDIS_URL=redis://default:s3cret@cache.internal.net:6379",
            "  - DATABASE_URL=postgresql://user:pass@db.internal.svc:5432/litellm",
            "litellm --database_url=postgresql://user:pass@db.internal.svc:5432/litellm",
        ):
            self.assertEqual(kinds(line), [], line)

    def test_addresses_in_a_url_path_or_query_are_flagged(self):
        self.assertEqual(kinds(f"https://dashboard.example.com/users/{TEAM_EMAIL}"), ["email address"])
        self.assertEqual(kinds(f"https://app.example.com/invite?email={GMAIL}"), ["email address"])

    def test_real_phone_numbers_are_flagged_and_555_numbers_pass(self):
        for line in (f"call {REAL_PHONE}", "call +11472639084", "call 1-147-263-9084", "call (147)263-9084"):
            self.assertEqual(kinds(line), ["phone number"], line)
        self.assertEqual(kinds("call +1 202-555-0123 or (202) 555-0199"), [])
        self.assertEqual(kinds("call 555-123-4567 or (555) 987-6543"), [])
        self.assertEqual(kinds("call 1-800-555-0199 or +12025550123"), [])

    def test_random_looking_keys_are_flagged_and_placeholders_pass(self):
        for line in (
            f'"key": "{REAL_KEY}"',
            "sk-" + "QmTRxVbNkLcWzPhJdGfSaY",
            "sk-lf-" + "7c1e9a42-5b3d-4f86-a0e2-9d6b8c3f1a57",
        ):
            self.assertEqual(kinds(line), ["key"], line)
        for line in (
            "sk-your-key",
            "sk-your-virtual-key-here",
            "sk-test-example-key-123",
            "sk-ant-api03-YOUR-KEY-HERE",
            "sk-proj-XXXXXXXXXXXXXXXX1a",
            "sk-test-proxy-key-123",
            "sk-9876543210abcdef",
        ):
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

    def test_added_lines_starting_with_plus_signs_are_checked(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            docs = root / "docs"
            docs.mkdir()
            page = docs / "page.md"
            page.write_text("# Page\n")
            self.git(root, "init", "-q")
            self.git(root, "add", ".")
            self.git(root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "base")
            page.write_text(f"# Page\n++ {GMAIL}\nNew {TEAM_EMAIL}\n")
            errors = checks.example_pii_errors("HEAD", ["docs"], repo_root=str(root))
        self.assertEqual(sorted((e[1], e[2]) for e in errors), [("docs/page.md", 2), ("docs/page.md", 3)])

    def test_diff_prefix_settings_do_not_hide_added_lines(self):
        for setting in ("diff.noprefix", "diff.mnemonicPrefix"):
            with self.subTest(setting), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                docs = root / "docs"
                docs.mkdir()
                page = docs / "page.md"
                page.write_text("# Page\n")
                self.git(root, "init", "-q")
                self.git(root, "config", setting, "true")
                self.git(root, "add", ".")
                self.git(root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "base")
                page.write_text(f"# Page\nNew {GMAIL}\n")
                errors = checks.example_pii_errors("HEAD", ["docs"], repo_root=str(root))
            self.assertEqual([(e[1], e[2]) for e in errors], [("docs/page.md", 2)])

    def test_filenames_with_spaces_accents_and_tabs_are_checked(self):
        names = ["with space.md", "caf\u00e9.md", "tab\there.md", 'quote"name.md']
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            docs = root / "docs"
            docs.mkdir()
            for name in names:
                (docs / name).write_text("# Page\n")
            self.git(root, "init", "-q")
            self.git(root, "add", ".")
            self.git(root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "base")
            for name in names:
                (docs / name).write_text(f"# Page\nNew {GMAIL}\n")
                (docs / f"new {name}").write_text(f"New {GMAIL}\n")
            errors = checks.example_pii_errors("HEAD", ["docs"], repo_root=str(root))
        expected = sorted([(f"docs/{n}", 2) for n in names] + [(f"docs/new {n}", 1) for n in names])
        self.assertEqual(sorted((e[1], e[2]) for e in errors), expected)

    def test_javascript_files_are_checked(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            components = root / "src" / "components"
            components.mkdir(parents=True)
            self.git(root, "init", "-q")
            self.git(root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "base", "--allow-empty")
            (components / "content.js").write_text(f'export const actor = "{GMAIL}";\n')
            (components / "Card.tsx").write_text(f"<a>{TEAM_EMAIL}</a>\n")
            errors = checks.example_pii_errors("HEAD", ["src"], repo_root=str(root))
        self.assertEqual(sorted((e[1], e[2]) for e in errors), [("src/components/Card.tsx", 1), ("src/components/content.js", 1)])

    def test_unusual_line_breaks_do_not_hide_added_lines(self):
        content = f"Lone\r{GMAIL}\nSeparator\u2028{TEAM_EMAIL}\nPlus\u2028+ fragment\nNext {GMAIL}\n"
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            docs = root / "docs"
            docs.mkdir()
            page = docs / "page.md"
            page.write_text("# Page\n", newline="")
            self.git(root, "init", "-q")
            self.git(root, "add", ".")
            self.git(root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "base")
            page.write_text("# Page\n" + content, newline="")
            (docs / "new.md").write_text(content, newline="")
            errors = checks.example_pii_errors("HEAD", ["docs"], repo_root=str(root))
        expected = [("docs/new.md", 1), ("docs/new.md", 2), ("docs/new.md", 4), ("docs/page.md", 2), ("docs/page.md", 3), ("docs/page.md", 5)]
        self.assertEqual(sorted((e[1], e[2]) for e in errors), expected)

    def test_messages_do_not_repeat_the_flagged_value(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "docs").mkdir()
            self.git(root, "init", "-q")
            self.git(root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "base", "--allow-empty")
            (root / "docs" / "page.md").write_text(f"{TEAM_EMAIL} {REAL_PHONE} {REAL_KEY}\n")
            errors = checks.example_pii_errors("HEAD", ["docs"], repo_root=str(root))
        self.assertEqual(len(errors), 3)
        for value in (TEAM_EMAIL, REAL_PHONE, REAL_KEY, REAL_KEY[3:]):
            self.assertFalse(any(value in e[3] for e in errors), value)


if __name__ == "__main__":
    unittest.main()
