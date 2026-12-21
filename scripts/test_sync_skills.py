"""Exercise the downloadable example against real commits and a fake HTTP transport."""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "static/examples/skills-gateway/sync_skills.py"
spec = importlib.util.spec_from_file_location("sync_skills", SCRIPT)
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)


class SyncTests(unittest.TestCase):
    def setUp(self):
        repo = tempfile.TemporaryDirectory()
        self.addCleanup(repo.cleanup)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(repo.name)
        sync.git("init", "-q")
        Path("README.md").touch()

    def commit(self, text="First version"):
        for name in ("archive", "summary"):
            path = Path("skills", name, "SKILL.md")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(f"---\nname: {name}\ndescription: Test skill\n---\n{text}\n")
        self.save()

    def save(self):
        sync.git("add", "-A")
        sync.git("-c", "user.name=Test", "-c", "user.email=test@example.org",
                 "commit", "-qm", "Test skills")

    def run_sync(self, *responses, admin=False, mode="apply"):
        output = io.StringIO()
        with patch.dict(os.environ, LITELLM_URL="https://example.org", LITELLM_API_KEY="test"), \
                patch.object(sync, "build_opener") as opener, contextlib.redirect_stdout(output):
            transport = opener.return_value.open
            transport.side_effect = [
                io.BytesIO(item if isinstance(item, bytes) else json.dumps(item).encode())
                for item in responses
            ]
            sync.sync(mode, admin_publish=admin)
        calls = [(c.args[0].get_method(), c.args[0].selector) for c in transport.call_args_list]
        return output.getvalue(), calls

    def test_admin_does_not_read_anyones_queue_and_compares_archive_as_zip(self):
        self.commit()
        responses = []
        for name, data in sync.packages():
            responses.extend([dict(name=name, content_url="content", updated_at="now"), data])
        output, calls = self.run_sync(*responses, admin=True)
        self.assertEqual(calls, [
            ("GET", "/skill-hub/skills/archive"), ("GET", "/skill-hub/skills/archive/archive"),
            ("GET", "/skill-hub/skills/summary"), ("GET", "/skill-hub/skills/summary/archive"),
        ])
        self.assertEqual(output.count("UNCHANGED"), 2)

    def test_admin_previews_and_publishes_updates_without_checking_submissions(self):
        self.commit()
        previous = dict(sync.packages())
        self.commit("Revised instructions")
        for mode in ("plan", "apply"):
            with self.subTest(mode=mode):
                responses = []
                for name, archive in previous.items():
                    responses.extend([dict(name=name, content_url="content", updated_at="now"), archive])
                    if mode == "apply":
                        responses.append(dict(name=name, version="1.0.1", visibility="public"))
                output, calls = self.run_sync(*responses, admin=True, mode=mode)
                self.assertFalse(any("/submissions" in path for _, path in calls))
                writes = [path for method, path in calls if method == "PUT"]
                if mode == "plan":
                    self.assertEqual(writes, [])
                    self.assertIn("WOULD UPDATE archive", output)
                else:
                    self.assertEqual(writes, [f"/skill-hub/skills/{name}/upload" for name in previous])
                    self.assertIn("PUBLISHED archive 1.0.1", output)

    def test_other_users_proposal_does_not_hide_an_archive_update(self):
        self.commit()
        previous = dict(sync.packages())
        self.commit("Revised instructions")
        output, calls = self.run_sync(
            dict(submissions=[dict(skill_name="archive", can_edit=False),
                              dict(skill_name="summary", can_edit=True)], has_more=False),
            dict(name="archive", content_url="content", updated_at="now"),
            previous["archive"], dict(name="archive", version="1.0.1", visibility="public"),
        )
        self.assertEqual(calls[-1], ("PUT", "/skill-hub/skills/archive/upload"))
        self.assertIn("PUBLISHED archive 1.0.1", output)
        self.assertIn("PENDING summary", output)

    def test_member_skips_own_pending_submissions_including_older_responses(self):
        self.commit()
        output, calls = self.run_sync(
            dict(submissions=[dict(skill_name="archive", can_edit=True)], has_more=True),
            dict(submissions=[dict(skill_name="summary")], has_more=False),
        )
        self.assertEqual(len(calls), 2)
        self.assertEqual(output.count("PENDING"), 2)

    def test_last_deletion_needs_no_gateway_and_does_not_unpublish(self):
        self.commit()
        sync.git("rm", "-qr", "skills")
        self.save()
        for mode in ("check", "plan", "apply"):
            with self.subTest(mode=mode), patch.object(sync, "Hub") as hub:
                output, calls = self.run_sync(mode=mode)
                hub.assert_not_called()
                self.assertEqual(calls, [])
                self.assertIn("CHECKED 0 skill(s)", output)

    def test_wrong_directory_and_malformed_skills_are_not_empty_commits(self):
        self.commit()
        os.chdir("skills")
        with self.assertRaisesRegex(sync.SyncError, "repository root"):
            list(sync.packages())
        os.chdir("..")
        Path("skills/archive/SKILL.md").rename("skills/archive/notes.txt")
        self.save()
        with self.assertRaisesRegex(sync.SyncError, "missing SKILL.md"):
            list(sync.packages())


if __name__ == "__main__":
    unittest.main()
