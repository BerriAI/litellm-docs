---
title: Python 3.10 Deprecation
description: LiteLLM will stop supporting Python 3.10 on 1st February 2027. All releases published after that date will require Python 3.11 or newer, except patches on the 1.108 LTS line.
---

# Python 3.10 Deprecation {/* keep-python-version */} {/* keep-version-note */}

LiteLLM will stop supporting Python 3.10 on 1st February 2027. All releases published after that date will require Python 3.11 or newer, except patches on the [1.108 LTS line](/docs/enterprise/lts_pilot). {/* keep-python-version */}

## Why

Python 3.10 reached end of life in October 2026 and no longer receives security fixes. A number of LiteLLM dependencies (`tornado`, `dnspython`, `Pillow` and `filelock`) now only provide security fixes for Python 3.11 and above, meaning a Python 3.10 install will remain on versions with known CVEs. {/* keep-python-version */}

## Who is affected

You're affected if you install LiteLLM with `pip` or `uv` into a Python 3.10 environment (whether as an SDK or as the proxy). Check with: {/* keep-python-version */}

```shell
python --version
```

You're not impacted if you're running the LiteLLM Docker image (which comes with its own more up to date Python) or if you're already using Python 3.11 or later. {/* keep-python-version */}

Starting with the first release that has the notice, `import litellm` on Python 3.10 prints a `FutureWarning` with the removal date. Nothing else changes until the removal. {/* keep-python-version */}

## What happens after February 1, 2027

Existing installs keep working. Installers can select only releases that are compatible with your Python version and dependency constraints, so on Python 3.10 `pip install --upgrade litellm` and `uv add litellm` resolve to the last release that still supports Python 3.10. That means no new models, no new features and no security fixes until you upgrade Python, unless you pin the 1.108 LTS line. The 1.108 LTS line will keep Python 3.10 support until its support window ends around February 10, 2027, unless a security issue requires dropping it sooner. {/* keep-python-version */}

## How to migrate

Move the environment to Python {{python_version}} (the version LiteLLM recommends) or to any version 3.11 and above, then reinstall LiteLLM. {/* keep-python-version */}

With uv, recreate the virtual environment on the new interpreter and sync:

```shell
uv venv --python {{python_version}}
uv sync
```

For the proxy installed as a uv tool, reinstall it on the new interpreter:

```shell
uv tool install --python {{python_version}} --force 'litellm[proxy]'
```

With pip, create a new virtual environment from the new interpreter and install into it:

```shell
python{{python_version}} -m venv .venv
source .venv/bin/activate
pip install 'litellm[proxy]'
```

If the proxy is using a database then regenerate the Prisma client in the new environment as per [Upgrading LiteLLM Proxy (uv/venv)](./pip_venv_upgrade.md) as the generated client exists in the old environment.

If you've pinned your project to a specific interpreter then you'll need to update that pin too: `requires-python` in `pyproject.toml`, `.python-version`, the base image in your Dockerfile and the Python version in your CI matrix.

## If you cannot upgrade Python yet

Keep updating to the latest 1.108.x patch while you plan your Python upgrade. Treat this as a temporary measure, because we plan to support 1.108 only until around February 10, 2027, and it gets no further fixes after that. {/* keep-python-version */}
