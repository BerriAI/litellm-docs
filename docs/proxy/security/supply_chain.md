---
title: Supply-Chain Security
sidebar_label: Supply-Chain Security
description: How LiteLLM builds, signs, and attests PyPI packages, Docker images, and Helm charts, what each check proves, and how to verify a release before upgrading.
---

# Supply-Chain Security

{/* keep-version-note */}

This page explains how LiteLLM builds, signs, and publishes releases across PyPI, GHCR, Docker Hub, and Helm, what each verification step proves and does not prove, and how to verify an artifact before deploying or upgrading.

## What each check proves and does not prove

A valid PyPI attestation or cosign signature proves that a specific release workflow published an artifact digest. It does not prove that the source tree or build environment was uncompromised. In the [October 21, 2026 incident](/blog/security-incident-oct-21-2026-attack-chain), LiteLLM's authorized release workflow on `main` built a malicious `1.107.0` release from an attacker-controlled fork, so `1.107.0` carried valid PyPI Trusted Publishing provenance and a valid signature from the then-current cosign key.

Publisher-identity checks (PEP 740 and keyless cosign) block stolen-token uploads outside the release pipeline, which was the [March 2026 attack class](/blog/security-update-march-2026). Comparing wheel contents against an independently reviewed public commit in `BerriAI/litellm` adds a separate source-integrity check targeting October-style poisoned-source builds, subject to the exclusions documented below.

Before upgrading in production, review security advisories, resolve the artifact digest once, verify that exact digest, and pin it in deployment manifests. If verification fails or an expected attestation is missing, stop the upgrade, keep the last approved version in place if safe, preserve the artifact reference, digest, tool version, and verification output, and report suspected tampering through the Vulnerability Disclosure Program below.

## Release architecture

Validation and publishing run in separate repositories. Pull requests and unit tests run in `BerriAI/litellm` in isolated environments without release credentials. Official releases run from a private release repository, `BerriAI/project-releaser`, which checks out the hardcoded `BerriAI/litellm` repository, verifies that the target commit sits on a `BerriAI/litellm` branch with required `main` checks passing, builds the wheels, sdist, container images, and Helm charts, and publishes them using short-lived OIDC identities rather than stored release keys.

Published version tags (`vX.Y.Z`) are intended to remain immutable; rolling container tags such as `latest`, `main-latest`, and `main-stable` are mutable and must not be deployed in production. Pin container images by immutable `@sha256:<digest>`.

Production release approval is configured for a dedicated account bound to a physical device, no day-to-day engineering account holds GitHub organization ownership, and organization audit logs stream to Splunk with alerting on owner activity, policy overrides, and credential exposure. Enterprise-level no-bypass rulesets remain tracked as an open milestone on the [post-October 21 commitment tracker](/blog/security-changes-after-oct-21-2026#commitments-and-dates).

## Artifact verification summary

| Artifact | Supported range | Signing / Attestation | Identity enforced by CLI | Verification tool |
| --- | --- | --- | --- | --- |
| PyPI wheels and sdist | Trusted-published releases | PEP 740 attestation (Sigstore + Rekor); PyPI Trusted Publisher binds `release.yml` / `pypi-publish` | Repository `https://github.com/BerriAI/project-releaser` | `pypi-attestations` |
| GHCR and Docker Hub images | `v1.111.0-dev.3` and later (since Nov 15, 2026, including backports such as `v1.108.10+`) | Keyless Cosign signature (Sigstore + Rekor); Docker Buildx attaches `provenance: mode=max` and `sbom: true` | `https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main` | `cosign verify` |
| Helm chart (`ghcr.io/berriai/litellm/chart/litellm`) | Releases published since Nov 15, 2026 | Keyless Cosign signature (Sigstore + Rekor) only; no Buildx provenance or SBOM | `https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main` | `cosign verify` |

## Verify PyPI packages

LiteLLM publishes PyPI wheels and source distributions using [PyPI Trusted Publishing](https://docs.pypi.org/trusted-publishers/) with [PEP 740](https://peps.python.org/pep-0740/) digital attestations. PyPI's Trusted Publisher configuration binds publication to `BerriAI/project-releaser`, workflow `release.yml`, and environment `pypi-publish`, and PyPI serves each file's attestation bundle at `https://pypi.org/integrity/litellm/<version>/<filename>/provenance`.

### Verify PEP 740 publisher provenance

Download the wheel or sdist you intend to install, then verify its attestation with a pinned [`pypi-attestations`](https://github.com/pypi/pypi-attestations) version (requires `uv` / `uvx`, or install the pinned package in CI):

```bash
uvx pypi-attestations==0.0.32 verify pypi \
  --repository https://github.com/BerriAI/project-releaser \
  litellm-1.115.1-cp310-abi3-manylinux_2_28_x86_64.whl
```

A valid artifact prints `OK: <filename>` and exits `0`. Replace the filename with the exact wheel or sdist for your target release (for example `litellm-1.115.1.tar.gz`). Treat a missing or invalid attestation as a hard failure and do not install the file. Note that `--repository` checks the publishing GitHub repository, not a specific workflow filename, commit SHA, or source repository.

### Compare selected wheel files against the public Git tag

Downstream maintainers auditing a release before raising a dependency pin can run the script below to verify PyPI SHA-256 digests and PEP 740 provenance for the sdist and wheels, check wheels for `.pth` startup files, and compare covered wheel source files against the public `BerriAI/litellm` tag.

Before relying on a passing run, note the script's exact scope and exclusions. It verifies SHA-256 and PEP 740 provenance for the sdist and every selected wheel, then walks each wheel against the downloaded GitHub tag tarball (fetched at verification time; pass `--tag` or compare against a locally reviewed commit SHA for higher assurance). It skips and counts four categories that remain unverified by this script: compiled Rust binaries at the exact expected paths (`litellm/rust_bridge/_rust.abi3.so`, `litellm/rust_bridge/_rust.pyd`, and bundled `litellm.libs/libgcc_s-*.so.*` on musllinux), the built Admin UI static export under `litellm/proxy/_experimental/out/`, `.dist-info/` wheel metadata, and sdist contents (the sdist receives SHA-256 and PEP 740 checks only, not a source diff). Any native binary outside those exact paths fails the check.

<details>
<summary>Show verification script (<code>verify_litellm_release.py</code>)</summary>

```python
#!/usr/bin/env python3
"""Verify LiteLLM PyPI PEP 740 provenance and compare covered wheel files with a Git tag.

Prerequisites: Python 3, uv (providing `uvx`).
Usage: python3 verify_litellm_release.py 1.115.1 [--wheel-pattern arm64] [--tag v1.115.1]
"""

import argparse
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile

EXPECTED_PUBLISHER_REPO = "https://github.com/BerriAI/project-releaser"
PYPI_ATTESTATIONS_SPEC = "pypi-attestations==0.0.32"
GITHUB_ARCHIVE_URL = "https://github.com/BerriAI/litellm/archive/refs/tags/{tag}.tar.gz"
ALLOWED_UI_PREFIX = "litellm/proxy/_experimental/out/"
ALLOWED_NATIVE_PATHS = {
    "litellm/rust_bridge/_rust.abi3.so",
    "litellm/rust_bridge/_rust.pyd",
    "litellm/rust_bridge/_native.abi3.so",
    "litellm/rust_bridge/_native.pyd",
}
ALLOWED_MUSL_LIB_RE = re.compile(r"litellm\.libs/libgcc_s-[0-9a-f]+\.so\.\d+")
KNOWN_PATH_MAPPINGS = {
    "litellm_cli/__init__.py": "litellm/cli/__init__.py",
    "litellm_cli/main.py": "litellm/cli/main.py",
}


def github_tag_for_version(version: str) -> str:
    m = re.fullmatch(r"(\d+\.\d+\.\d+)\.?(dev|rc|a|b)(\d+)", version)
    if m:
        return f"v{m.group(1)}-{m.group(2)}.{m.group(3)}"
    return f"v{version}"


def is_expected_native_binary(rel: str) -> bool:
    return rel in ALLOWED_NATIVE_PATHS or bool(ALLOWED_MUSL_LIB_RE.fullmatch(rel))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("version", help="LiteLLM version without leading 'v', e.g. 1.115.1 or 1.115.0rc2")
    parser.add_argument("--tag", help="Override GitHub git tag name (default: derived from version)")
    parser.add_argument("--wheel-pattern", help="Optional substring to filter wheel filenames, e.g. arm64 or win_amd64")
    args = parser.parse_args()

    if not shutil.which("uvx"):
        print("ERROR: `uvx` (from uv) is required to run pinned pypi-attestations.", file=sys.stderr)
        return 1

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
                ["uvx", "--quiet", PYPI_ATTESTATIONS_SPEC, "verify", "pypi", "--repository", EXPECTED_PUBLISHER_REPO, str(dest)],
                capture_output=True,
                text=True,
            )
            if res.returncode != 0:
                raise RuntimeError(f"PEP 740 verification failed for {dest.name}:\n{res.stdout}\n{res.stderr}")
            print(f"[PASS]      {label} PEP 740 + registry SHA-256: {item['filename']}")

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
            matched = native_skipped = ui_skipped = dist_info_skipped = 0
            for p in sorted(whl_dir.rglob("*")):
                if not p.is_file():
                    continue
                rel = p.relative_to(whl_dir).as_posix()
                if ".dist-info/" in rel:
                    dist_info_skipped += 1
                    continue
                if rel.endswith(".pth"):
                    pth_files.append(rel)
                    continue
                if is_expected_native_binary(rel):
                    native_skipped += 1
                    continue
                if rel.startswith(ALLOWED_UI_PREFIX):
                    ui_skipped += 1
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
                print(f"[FAIL]      {wheel['filename']} vs tag {tag}: pth={pth_files} unexpected={unexpected[:10]} diffs={diffs[:10]}")
                return 1
            print(f"[PASS]      {wheel['filename']} vs tag {tag}: {matched} covered files match (CRLF normalized), 0 .pth files")
            print(f"[SKIPPED]   {wheel['filename']}: {native_skipped} expected native bin(s), {ui_skipped} generated UI files, {dist_info_skipped} .dist-info files")
        print("[UNCHECKED] sdist file contents, package completeness, and transitive dependencies")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

</details>

## Verify Docker images and Helm charts

Container images published since `v1.111.0-dev.3` on November 15, 2026 (including backports such as `v1.108.10` and later) are signed with keyless [cosign](https://docs.sigstore.dev/cosign/) and built with Docker Buildx `provenance: mode=max` and `sbom: true`. OCI Helm charts at `ghcr.io/berriai/litellm/chart/litellm` are signed with keyless cosign only and do not carry Buildx provenance or SBOM attachments.

Resolve the image digest once, verify that immutable digest, and deploy the verified digest rather than a tag:

```bash
cosign verify \
  --certificate-identity https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  ghcr.io/berriai/litellm@sha256:<digest>
```

For Helm charts, verify the chart at `ghcr.io/berriai/litellm/chart/litellm` (version tags omit the leading `v`, or pin by `@sha256:<digest>`) and separately verify the container image digest referenced by the chart:

```bash
cosign verify \
  --certificate-identity https://github.com/BerriAI/project-releaser/.github/workflows/release.yml@refs/heads/main \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  ghcr.io/berriai/litellm/chart/litellm:1.115.1
```

Note that `cosign verify` checks the Sigstore signature against the release workflow identity and OIDC issuer; it does not evaluate Buildx provenance predicates or inspect SBOMs, and Buildx `mode=max` alone does not establish a formal SLSA assurance level.

:::warning[Releases published before November 15, 2026]
Older releases use key-based cosign signatures rather than keyless verification. Releases from October 24 to November 15, 2026 use the rotated key from commit `e82a3c6`. Trust signatures from the earlier pre-rotation key (`0112e53`) only on images published before `v1.107.0` on October 21, 2026 at 11:46 UTC. See the [Docker Image Security Guide](../docker_image_security.md) for legacy key fingerprints, Kubernetes Sigstore Policy Controller manifests, and CI/CD admission gates.
:::

## Known compromised releases

Never install or deploy the following releases:

| Release | Channel | Compromised artifacts and notes | Advisory |
| --- | --- | --- | --- |
| `1.82.7`, `1.82.8` | PyPI | Uploaded with stolen maintainer PyPI credentials (`1.82.8` injected `litellm_init.pth`; `1.82.7` modified `proxy_server.py`). | [March 2026 advisory](/blog/security-update-march-2026) |
| `1.107.0` | PyPI, Docker | Built by the authorized release workflow from a lookalike fork; Docker index digest `sha256:1bbcb1443bc962e45f5aad53fe3d2c30600e0379715fb6c664cdd3ac126c339e`. Rolling tags `latest`, `main-latest`, and `main-stable` were also repointed during the exposure window (2026-10-21 11:39 to 14:20 UTC). | [October 21 attack-chain post](/blog/security-incident-oct-21-2026-attack-chain) |

## Hardening program and live status

Following the March and October 2026 incidents, LiteLLM published a 25-item security hardening program covering identity separation, credential controls, organization-level audit alerting, external post-publish verification, and independent application hardening with Trail of Bits. Rather than duplicating statuses that change as milestones close, check the live table in [What we are changing after October 21](/blog/security-changes-after-oct-21-2026#commitments-and-dates) (16 of 25 items marked Complete as of December 27, 2026).

## Vulnerability reporting and security advisories

Report vulnerabilities through the [LiteLLM Vulnerability Disclosure Program](https://security.litellm.ai/vdp/), triaged via HackerOne (no account required). Supply-chain attacks (P0) and unauthenticated proxy access (P1) are eligible for bug bounties; see [SECURITY.md](https://github.com/BerriAI/litellm/blob/main/.github/SECURITY.md) for severity tiers and scope.

To receive best-effort advance notice before public release of fixes for severe vulnerabilities, subscribe to the [LiteLLM security announcements mailing list](https://security.litellm.ai/mailinglist/). For direct security inquiries, contact `security@berri.ai`.

## Further reading

See [Docker Image Security Guide](../docker_image_security.md) for Kubernetes and CI/CD signature enforcement, [CI/CD v2 announcement](/blog/ci-cd-v2-improvements) for the pipeline isolation design, [What we are changing after October 21](/blog/security-changes-after-oct-21-2026) for the live commitment tracker, and [Image signing discussion #48242](https://github.com/BerriAI/litellm/discussions/48242) for historical signing keys.
