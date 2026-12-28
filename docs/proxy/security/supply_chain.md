---
title: Supply-Chain Security
sidebar_label: Supply-Chain Security
description: How LiteLLM builds, signs, and attests PyPI packages, Docker images, and Helm charts, and how to verify any release before deploying or upgrading.
---

# Supply-Chain Security

{/* keep-version-note */}

This page describes how LiteLLM builds, signs, and publishes releases across PyPI, GHCR, Docker Hub, and Helm, and gives copy-paste commands to verify any release independently before upgrading.

## Release architecture

Validation and publishing run in separate repositories. Pull requests and unit tests run in `BerriAI/litellm` in isolated environments without release credentials. Official releases are triggered from a private release repository, `BerriAI/project-releaser`, which checks out the release tag, builds the wheels, sdist, container images, and Helm charts, and publishes them using short-lived OIDC identities rather than stored release keys. Release tags are immutable once published.

Release approval is restricted to a dedicated account bound to a physical device in our office. No day-to-day engineering account holds GitHub organization ownership, and organization audit logs stream to Splunk with alerting on owner activity, policy overrides, and credential exposure. See [What we are changing after October 21](/blog/security-changes-after-oct-21-2026) for the full architecture and live commitment tracker.

## Artifact verification summary

| Artifact | Signing / Attestation | Identity bound to | Verification tool |
| --- | --- | --- | --- |
| PyPI wheels and sdist | PEP 740 Trusted Publishing (Sigstore + Rekor) | `BerriAI/project-releaser` (`release.yml`, `pypi-publish`) | `pypi-attestations` |
| GHCR and Docker Hub images | Keyless Cosign (Sigstore + Rekor), Docker Buildx SLSA `provenance: mode=max`, SBOM | `https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main` | `cosign verify` |
| Helm chart (`ghcr.io/berriai/litellm/chart/litellm`) | Keyless Cosign (Sigstore + Rekor) | `https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main` | `cosign verify` |

## Verify PyPI packages

LiteLLM publishes PyPI wheels and source distributions using [PyPI Trusted Publishing](https://docs.pypi.org/trusted-publishers/) with [PEP 740](https://peps.python.org/pep-0740/) digital attestations. Each release run receives a short-lived GitHub OIDC token, Sigstore signs an attestation binding the publisher identity to each file's SHA-256 digest and records it in the public Rekor transparency log, and PyPI serves the bundle at `https://pypi.org/integrity/litellm/<version>/<filename>/provenance`.

### Verify PEP 740 provenance

Download the wheel or sdist you intend to install, then verify its attestation with [`pypi-attestations`](https://github.com/trailofbits/pypi-attestations) (run directly with `uvx` or installed in CI):

```bash
uvx pypi-attestations verify pypi \
  --repository https://github.com/BerriAI/project-releaser \
  litellm-1.115.1-cp310-abi3-manylinux_2_28_x86_64.whl
```

A valid artifact prints `OK: <filename>` and exits `0`. Replace the filename with the exact wheel or sdist for your target release.

### Verify wheel contents against the GitHub tag

PEP 740 proves that a file was published by `BerriAI/project-releaser`, while diffing the wheel against the public `BerriAI/litellm` git tag proves that the published Python source matches the public tag and contains no injected `.pth` startup files. Downstream maintainers auditing a new release before raising a dependency pin can run both checks in one script:

```python
#!/usr/bin/env python3
"""Verify a LiteLLM PyPI release against PEP 740 provenance and its GitHub tag.

Usage: python3 verify_litellm_release.py 1.115.1
"""

import argparse
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile

EXPECTED_PUBLISHER_REPO = "https://github.com/BerriAI/project-releaser"
GITHUB_ARCHIVE_URL = "https://github.com/BerriAI/litellm/archive/refs/tags/{tag}.tar.gz"
ALLOWED_COMPILED_PREFIXES = ("litellm/proxy/_experimental/out/",)
ALLOWED_COMPILED_SUFFIXES = (".so", ".pyd", ".dylib", ".dll")
KNOWN_PATH_MAPPINGS = {
    "litellm_cli/__init__.py": "litellm/cli/__init__.py",
    "litellm_cli/main.py": "litellm/cli/main.py",
}


def github_tag_for_version(version: str) -> str:
    m = re.fullmatch(r"(\d+\.\d+\.\d+)\.?(dev|rc|a|b)(\d+)", version)
    if m:
        return f"v{m.group(1)}-{m.group(2)}.{m.group(3)}"
    return f"v{version}"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("version", help="LiteLLM version without leading 'v', e.g. 1.115.1 or 1.115.0rc2")
    parser.add_argument("--tag", help="Override GitHub git tag name (default: derived from version)")
    parser.add_argument("--wheel-pattern", help="Optional substring to filter wheel filenames, e.g. arm64 or win_amd64")
    args = parser.parse_args()
    version = args.version.lstrip("v")
    tag = args.tag or github_tag_for_version(version)

    with urllib.request.urlopen(f"https://pypi.org/pypi/litellm/{version}/json", timeout=20) as resp:
        urls = json.loads(resp.read().decode("utf-8")).get("urls", [])

    sdist = next((u for u in urls if u["packagetype"] == "sdist"), None)
    wheels = [u for u in urls if u["packagetype"] == "bdist_wheel"]
    if args.wheel_pattern:
        wheels = [u for u in wheels if args.wheel_pattern in u["filename"]]
    if not sdist or not wheels:
        print(f"ERROR: Could not locate sdist and matching wheel(s) for litellm=={version}", file=sys.stderr)
        return 1

    with tempfile.TemporaryDirectory() as tmp:
        tp = pathlib.Path(tmp)
        for label, item in [("sdist", sdist)] + [("wheel", w) for w in wheels]:
            dest = tp / item["filename"]
            urllib.request.urlretrieve(item["url"], dest)
            actual = hashlib.sha256(dest.read_bytes()).hexdigest()
            if actual != item["digests"]["sha256"]:
                raise RuntimeError(f"SHA-256 mismatch for {dest.name}")
            res = subprocess.run(
                ["uvx", "--quiet", "pypi-attestations", "verify", "pypi", "--repository", EXPECTED_PUBLISHER_REPO, str(dest)],
                capture_output=True,
                text=True,
            )
            if res.returncode != 0:
                raise RuntimeError(f"PEP 740 verification failed for {dest.name}:\n{res.stdout}\n{res.stderr}")
            print(f"[PASS] {label} PEP 740 + SHA-256: {item['filename']}")

        tag_tar = tp / f"{tag}.tar.gz"
        urllib.request.urlretrieve(GITHUB_ARCHIVE_URL.format(tag=tag), tag_tar)
        git_dir = tp / "git"
        with tarfile.open(tag_tar) as tf:
            tf.extractall(git_dir, filter="data")
        git_root = next(git_dir.iterdir())

        for idx, wheel in enumerate(wheels):
            whl_dir = tp / f"whl_{idx}"
            with zipfile.ZipFile(tp / wheel["filename"]) as zf:
                zf.extractall(whl_dir)

            pth_files, unexpected, diffs = [], [], []
            matched = compiled = 0
            for p in sorted(whl_dir.rglob("*")):
                if not p.is_file():
                    continue
                rel = p.relative_to(whl_dir).as_posix()
                if ".dist-info/" in rel:
                    continue
                if rel.endswith(".pth"):
                    pth_files.append(rel)
                    continue
                if rel.startswith(ALLOWED_COMPILED_PREFIXES) or rel.endswith(ALLOWED_COMPILED_SUFFIXES) or (rel.startswith("litellm.libs/") and ".so." in rel):
                    compiled += 1
                    continue
                gpath = git_root / rel
                if not gpath.exists() and rel in KNOWN_PATH_MAPPINGS:
                    gpath = git_root / KNOWN_PATH_MAPPINGS[rel]
                if not gpath.exists():
                    unexpected.append(rel)
                elif p.read_bytes().replace(b"\r\n", b"\n") != gpath.read_bytes().replace(b"\r\n", b"\n"):
                    diffs.append(rel)
                else:
                    matched += 1

            if pth_files or unexpected or diffs:
                print(f"[FAIL] {wheel['filename']} vs tag {tag}: pth={pth_files} unexpected={unexpected[:10]} diffs={diffs[:10]}")
                return 1
            print(f"[PASS] {wheel['filename']} vs tag {tag}: {matched} source files identical, 0 .pth files ({compiled} built UI/Rust artifacts skipped)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

Compiled and generated artifacts inside the wheel (`litellm/rust_bridge/_rust.abi3.so` and the built Admin UI static export under `litellm/proxy/_experimental/out/`) are counted and skipped because they are compiled during the release build rather than checked into git.

## Verify Docker images and Helm charts

Every container image and Helm chart published since `v1.111.0-dev.3` on November 15, 2026 is signed with keyless [cosign](https://docs.sigstore.dev/cosign/) and built with Docker Buildx SLSA provenance (`provenance: mode=max`) and SBOMs (`sbom: true`).

```bash
cosign verify \
  --certificate-identity https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  ghcr.io/berriai/litellm:v1.115.1
```

For Helm charts, verify `ghcr.io/berriai/litellm/chart/litellm:<version>` (without the leading `v`) with the same certificate identity and OIDC issuer. For Kubernetes Sigstore Policy Controller manifests, CI/CD admission gates, digest pinning, and verification of older key-signed releases published before November 15, 2026, see the [Docker Image Security Guide](../docker_image_security.md).

## Hardening program and live status

Following the March and October 2026 incidents, LiteLLM published a 25-item security hardening program covering identity separation, credential controls, organization-level audit alerting, external post-publish verification, and independent code hardening with Trail of Bits. The status table in [What we are changing after October 21](/blog/security-changes-after-oct-21-2026#commitments-and-dates) is updated in place as items complete.

Completed controls include dedicated non-human GitHub owner accounts, physical-device release approval, Okta SSO with phishing-resistant MFA across internal systems, secret scanning with push protection and ticketed revocation, GitHub audit-log streaming to Splunk with alerting, organization restrictions on third-party OAuth apps and fine-grained PATs, the managed HackerOne vulnerability disclosure program, and the first round of Trail of Bits application hardening. Remaining tracked milestones include enterprise-level rulesets with no bypass actors, an external post-publish verifier with automatic yank on mismatch, anomaly detection, Chainguard Libraries and Catalog adoption, and moving Actions secrets into protected-branch environments.

## Vulnerability reporting and security advisories

Report vulnerabilities through the [LiteLLM Vulnerability Disclosure Program](https://security.litellm.ai/vdp/), triaged via HackerOne (no account required). Supply-chain attacks (P0) and unauthenticated proxy access (P1) are eligible for bug bounties; see [SECURITY.md](https://github.com/BerriAI/litellm/blob/main/.github/SECURITY.md) for severity tiers and scope.

To receive advance notice before public release of fixes for severe vulnerabilities, subscribe to the [LiteLLM security announcements mailing list](https://security.litellm.ai/mailinglist/). For direct security inquiries, contact `security@berri.ai`.

## Further reading

See [Docker Image Security Guide](../docker_image_security.md) for Kubernetes and CI/CD signature enforcement, [CI/CD v2 announcement](/blog/ci-cd-v2-improvements) for the pipeline isolation design, [What we are changing after October 21](/blog/security-changes-after-oct-21-2026) for the full commitment tracker, and [Image signing discussion #48242](https://github.com/BerriAI/litellm/discussions/48242) for historical signing keys.
