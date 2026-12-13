"""Compare the skills in a Git commit with LiteLLM Skills Hub. Python 3.10+."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess
import sys
import time
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
import zipfile

MIB = 1024 * 1024


class SyncError(Exception):
    pass


def git(*args):
    return subprocess.check_output(["git", *args])


def check_manifest(name, raw):
    # Match the four-line example without a YAML dependency.
    lines = raw.decode("utf-8").splitlines()
    if (len(raw) > MIB or len(lines) < 4 or lines[0] != "---"
            or lines[1] != f"name: {name}" or lines[3] != "---"
            or not re.fullmatch(r"description: [^\s][^\r\n]{0,1023}", lines[2])
            or ": " in lines[2][13:] or " #" in lines[2]):
        raise SyncError(f"{name}: use the four-line SKILL.md header from the example")


def packages():
    """Use only tracked, regular files whose bytes match the commit."""
    if git("rev-parse", "--show-prefix").rstrip(b"\n"):
        raise SyncError("Run from the repository root")
    entries = {}
    for row in git("ls-tree", "-rz", "-l", "HEAD", "--", "skills").split(b"\0"):
        if not row:
            continue
        attrs, path = row.decode("utf-8").split("\t", 1)
        mode, kind, oid, size = attrs.split()
        parts = path.split("/")
        if (len(parts) < 3 or kind != "blob" or mode not in ("100644", "100755")
                or any(not re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_. -]*", p)
                       or p == "__MACOSX" for p in parts[1:])):
            raise SyncError(f"Unexpected path, link or submodule in skills/: {path!r}")
        name = parts[1]
        if (len(name) > 64
                or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name)):
            raise SyncError(f"Invalid skill folder name: {name!r}")
        entries.setdefault(name, []).append((path, oid, int(size), int(mode, 8)))
    for name, files in sorted(entries.items()):
        if len(files) > 999 or sum(f[2] for f in files) > 50 * MIB - 1024:
            raise SyncError(f"{name}: too many files or too large when unpacked")
        out = io.BytesIO()
        with zipfile.ZipFile(out, "w") as archive:
            for path, oid, size, mode in files:
                file = Path(path)
                if (size > 10 * MIB or not file.is_file() or file.resolve() != file.absolute()
                        or file.stat().st_size != size):
                    raise SyncError(f"{path}: missing, modified, linked or larger than 10 MiB")
                data = file.read_bytes()
                if data != git("cat-file", "blob", oid) or data.startswith(b"version https://git-lfs.github.com/spec/"):
                    raise SyncError(f"{path}: expected committed bytes without Git filters or LFS")
                relative = path.split("/", 2)[2]
                if relative == "SKILL.md":
                    check_manifest(name, data)
                info = zipfile.ZipInfo(relative)
                info.create_system = 3
                info.external_attr = mode << 16
                archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
            if "SKILL.md" not in archive.namelist():
                raise SyncError(f"{name}: missing SKILL.md")
        if out.tell() > 10 * MIB:
            raise SyncError(f"{name}: ZIP exceeds 10 MiB")
        yield name, out.getvalue()


def contents(data):
    """Compare files, not compression, archive timestamps or member order."""
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        files = archive.infolist()
        if len(files) > 1000 or sum(f.file_size for f in files) > 50 * MIB:
            raise SyncError("Archive exceeds expected limits")
        result = {}
        for f in files:
            if f.is_dir():
                continue
            mode = f.external_attr >> 16
            if f.filename in result or stat.S_IFMT(mode) not in (0, stat.S_IFREG):
                raise SyncError("Unexpected archive member")
            result[f.filename] = (mode & 0o111, hashlib.sha256(archive.read(f)).digest())
        return result


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None  # Never forward the LiteLLM credential to another location.


class Hub:
    def __init__(self):
        url = os.getenv("LITELLM_URL", "").rstrip("/")
        parts = urlsplit(url)
        if (parts.scheme != "https" or not parts.hostname or parts.username is not None
                or parts.query or parts.fragment):
            raise SyncError("Set LITELLM_URL to the HTTPS proxy base, without /v1, credentials or query")
        self.base = url + "/skill-hub/"
        self.key = os.getenv("LITELLM_API_KEY")
        if not self.key:
            raise SyncError("Missing LITELLM_API_KEY in the deployment environment")
        self.client = build_opener(NoRedirect())

    def request(self, path, *, method="GET", data=None, mime=None, missing_ok=False, binary=False):
        headers = {"Authorization": "Bearer " + self.key}
        if mime:
            headers["Content-Type"] = mime
        req = Request(self.base + path, data=data, headers=headers, method=method)
        for attempt in range(3):
            try:
                with self.client.open(req, timeout=60) as response:
                    raw = response.read(16 * MIB + 1)
                    if len(raw) > 16 * MIB:
                        raise SyncError("API response exceeds 16 MiB")
                    if binary:
                        return raw
                    obj = json.loads(raw)
                    if not isinstance(obj, dict):
                        raise SyncError("Expected a JSON object from LiteLLM")
                    return obj
            except HTTPError as error:
                error.close()
                if error.code == 404 and missing_ok:
                    return None
                if error.code == 429 and attempt < 2:
                    wait = error.headers.get("Retry-After", "60")
                    seconds = min(300, max(1, int(wait))) if wait.isdecimal() else 60
                    print(f"Rate limited. Waiting {seconds}s.", flush=True)
                    time.sleep(seconds)
                    continue
                raise SyncError(f"{method} {path} returned HTTP {error.code}") from None

    def pending(self):
        names = set()
        offset = 0
        while True:
            page = self.request(f"submissions?status=pending_review&limit=20&offset={offset}")
            rows = page["submissions"]
            # Older gateways omit can_edit and return members only their own proposals.
            names.update(row["skill_name"] for row in rows if row.get("can_edit", True))
            if not page["has_more"]:
                return names
            if not rows:
                raise SyncError("Inconsistent submissions page")
            offset += len(rows)

    def send(self, name, data, timestamp):
        boundary = secrets.token_hex(24)
        body = bytearray()
        if timestamp is not None:
            body.extend((f'--{boundary}\r\nContent-Disposition: form-data; name="expected_updated_at"'
                         f'\r\n\r\n{timestamp}\r\n').encode())
        body.extend((f'--{boundary}\r\nContent-Disposition: form-data; name="file"; '
                     f'filename="{name}.zip"\r\nContent-Type: application/zip\r\n\r\n').encode())
        body.extend(data)
        body.extend(f"\r\n--{boundary}--\r\n".encode())
        path = f"skills/{name}/upload" if timestamp is not None else "skills/upload"
        return self.request(path, method="PUT" if timestamp is not None else "POST",
                            data=bytes(body), mime=f"multipart/form-data; boundary={boundary}")


def sync(mode, *, admin_publish=False):
    checked = {name: hashlib.sha256(data).digest() for name, data in packages()}
    print(f"CHECKED {len(checked)} skill(s) at {git('rev-parse', '--short', 'HEAD').decode().strip()}")
    if mode == "check" or not checked:
        return
    hub = Hub()
    # Only members submit proposals. Admins can see everyone's queue.
    pending = set() if admin_publish else hub.pending()
    for name, data in packages():
        if hashlib.sha256(data).digest() != checked[name]:
            raise SyncError(f"{name}: checkout changed during sync")
        if name in pending:
            print("PENDING", name, "(review the existing proposal first)")
            continue
        path = "skills/" + name
        current = hub.request(path, missing_ok=True)
        timestamp = None
        if current is not None:
            if current.get("name") != name or not current.get("content_url") or not current.get("updated_at"):
                raise SyncError(f"{name}: expected a managed skill with a current timestamp")
            timestamp = current["updated_at"]
            if contents(data) == contents(hub.request(path + "/archive", binary=True)):
                print("UNCHANGED", name)
                continue
        verb = "UPDATE" if timestamp else "CREATE"
        if mode == "plan":
            print("WOULD", verb, name)
            continue
        result = hub.send(name, data, timestamp)
        if result.get("status") == "pending_review":
            print("SUBMITTED", name, "for LiteLLM approval, ID", result["submission_id"])
        elif result.get("name") == name and result.get("version"):
            print("PUBLISHED", name, result["version"], result["visibility"])
        else:
            raise SyncError(f"{name}: unexpected upload response. Check LiteLLM before retrying.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["check", "plan", "apply"], nargs="?", default="check")
    parser.add_argument("--admin-publish", action="store_true",
                        help="Skip the proposal queue when using a proxy administrator key")
    args = parser.parse_args()
    try:
        sync(args.mode, admin_publish=args.admin_publish)
    except (SyncError, OSError, ValueError, KeyError, subprocess.CalledProcessError, zipfile.BadZipFile) as exc:
        sys.exit(f"Sync stopped: {exc}")
