# Troubleshoot a config.yaml change

Use this page when a `config.yaml` edit does not do what you expect: you changed a setting and restarted but the proxy still behaves the old way, an Admin UI edit is refused or never takes effect, or behavior changed after an upgrade even though your file did not. These reports almost always resolve to one of four questions, and each one can be answered from the running deployment without reading LiteLLM source code: which file the proxy loaded, whether the file or the database owns the key, whether the setting exists in the version you run, and what the upgrade itself changed.

## Step 1: Confirm which file the proxy loaded

The file you edited and the file the proxy loaded are often not the same file. A container deployment mounts the config from a volume, a secret, or an image layer, and the path comes from the `--config` flag or [`CONFIG_FILE_PATH`](../proxy/configs#use-config_file_path-for-proxy-easier-azure-container-deployment), so a change committed to your repository does nothing until the mounted copy is updated and the proxy restarts. Read the config from inside the running container rather than from your repository, and compare the two.

Also check what the file pulls in from elsewhere. [`include`](../proxy/config_management) merges external YAML files into the config, so the effective value can live in a file you did not edit. `os.environ/` references resolve [from environment variables](../proxy/configs#load-api-keys--config-values-from-environment) at load time, so the value can change between environments with no change to the YAML.

To watch the load itself, start the proxy with detailed debug logs:

```shell
litellm --config /path/to/config.yaml --detailed_debug
```

## Step 2: Check whether the file or the database owns the key

This is the most common cause. The proxy has two sources for `general_settings`, `router_settings`, `litellm_settings`, and `environment_variables`: your `config.yaml`, and settings the Admin UI or the `/config/update` API saved into the `LiteLLM_Config` table once `store_model_in_db` is enabled. Since v1.103.0 the rule is per key: a key your file declares is owned by the file and always runs with the file's value, and a key the file leaves out is owned by the database. A runtime write to a config-owned key is refused with a 400 that names the key and the file to edit, and a value already stored in the database for that key is ignored, with a warning at startup. See [config.yaml vs database settings](../proxy/configs#configyaml-vs-database-settings) for the full behavior.

So when a YAML edit seems ignored, or a UI edit refuses to stick, ask the proxy who owns the key instead of guessing:

```shell
curl -s http://localhost:4000/config/list \
  -H "Authorization: Bearer sk-your-key"
```

`GET /config/list` and `GET /config/field/info` report each field's `source` (`db` or `config.yaml`) and whether it is `editable` at runtime. In the Admin UI a config-owned field renders read-only. To change a config-owned key, edit the file and restart; to let the UI manage a key, remove it from the file, after which the stored database value takes effect.

Two version caveats. Before v1.103.0 the precedence was the reverse: the database value won on any key that existed in both places, so on older versions editing that key in the YAML and restarting did not change the running value. And `model_list` is not part of this rule at all: a model added through the UI is stored in `LiteLLM_ProxyModelTable` and becomes an additional deployment that load balances alongside a same-named YAML entry rather than replacing it. See [model management](../proxy/model_management).

## Step 3: Confirm the setting exists in the version you run

The docs describe the latest release, and a setting can be newer than your deployment. Get the running version from the image tag or from `litellm_version` in `GET /health/readiness/details`, then check the setting in the [settings reference](../proxy/config_settings); pages mark version-gated behavior with a "Since" badge, and the [release notes](/release_notes) say when a setting was added or changed. A misspelled key or a setting newer than your version produces the same symptom as an ignored setting, so rule this out before debugging further.

## Step 4: Before an upgrade, check what changes

An upgrade can change what your existing config does and can rewrite data, with no edit to your file. Read the release notes for every version you cross, not just the target; breaking changes are called out at the top of each note. An upgrade also applies every database migration in range, and migrations touch live data such as budgets, keys, and spend, so take a database backup before rollout and run migrations as a separate job that must succeed before the new version receives traffic. The [upgrade guide](../proxy/upgrade_guide) covers the rollout sequence and the [database migrations guide](../proxy/database_migrations) covers preparing, testing, and recovering from schema changes.

## Run the check with an agent

The [`upgrade-risk`](https://github.com/BerriAI/litellm-skills/tree/main/upgrade-risk) skill in [litellm-skills](https://github.com/BerriAI/litellm-skills) automates steps 2 through 4 against your live deployment. It profiles the running proxy (models, callbacks, guardrails, router, cache, and general settings, each with its `db` or `config.yaml` source), checks a proposed config change against the docs and the code of the version you actually run, and for an upgrade reads every release note and database migration between your version and the target, then reports what breaks, what changes behavior, and what it could not see. It answers "what changes if I set this in my config" and "is it safe to upgrade to X" for your deployment specifically.

```shell
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm-skills/main/install.sh | sh
```

It installs into `~/.claude/skills` and needs your gateway URL and a proxy admin key. The assessment is read-only; it writes a migrated config copy only after you approve a previewed edit.

## Related

- [YAML configuration](../proxy/configs)
- [All settings reference](../proxy/config_settings)
- [File management with `include`](../proxy/config_management)
- [Upgrade guide](../proxy/upgrade_guide)
- [Database migrations](../proxy/database_migrations)
- [Safe rollback](./rollback)
