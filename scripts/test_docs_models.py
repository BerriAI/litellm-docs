"""Regression tests for model-default linting; no model API calls required."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("check_docs", ROOT / "scripts/check-docs.py")
checks = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checks)


class ModelDefaultsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.site = checks.Site()

    def errors(self, text):
        with tempfile.TemporaryDirectory(dir=ROOT) as directory:
            path = Path(directory) / "example.md"
            path.write_text(text)
            return checks.check_page(checks.Page(str(path)), self.site, {})

    def test_old_chatgpt_examples_are_rejected(self):
        for model in ("gpt-5.4", "gpt-5.4-pro", "gpt-5.3-codex",
                      "gpt-5.3-codex-spark", "gpt-5.3-instant", "gpt-5.3-chat-latest"):
            with self.subTest(model=model):
                errors = self.errors(f'```python\nmodel = "chatgpt/{model}"\n```\n')
                self.assertEqual([e[0] for e in errors], ["model-literal"])
                self.assertIn(f"chatgpt/{model}", errors[0][3])

    def test_chatgpt_literal_in_prose_is_rejected(self):
        errors = self.errors('Call `chatgpt/gpt-5.4` for this.\n')
        self.assertEqual([e[0] for e in errors], ["model-literal"])
        self.assertIn("chatgpt/gpt-5.4", errors[0][3])
        self.assertEqual(self.errors('Call `chatgpt/{{chatgpt}}` for this.\n'), [])
        self.assertEqual(self.errors('Call `chatgpt/gpt-5.4` for this. {/* keep-model-ids */}\n'), [])

    def test_unknown_chatgpt_literal_is_rejected_without_history(self):
        errors = self.errors('```yaml\nmodel: chatgpt/future-model\n```\n')
        self.assertEqual([e[0] for e in errors], ["model-literal"])

    def test_openai_api_examples_of_a_chatgpt_default_follow_the_openai_roles(self):
        for role in ("chatgpt", "chatgpt_small"):
            with self.subTest(role=role):
                model = checks.ROLE_TO_ID[role]
                errors = self.errors(f'```yaml\nmodel: openai/{model}\n```\n')
                expected = ["model-literal"] if model in checks.MODEL_ROLES else []
                self.assertEqual([e[0] for e in errors], expected)
                self.assertFalse(any("{{chatgpt" in e[3] for e in errors))

    def test_prefixed_chatgpt_literals_are_rejected(self):
        for prefix in ("litellm_proxy/", "litellm/", "openai/"):
            with self.subTest(prefix=prefix):
                errors = self.errors(f'```python\nmodel = "{prefix}chatgpt/gpt-5.4"\n```\n')
                self.assertEqual([e[0] for e in errors], ["model-literal"])
                self.assertIn(f"{prefix}chatgpt/gpt-5.4", errors[0][3])
                self.assertIn("chatgpt/{{chatgpt}}", errors[0][3])
                self.assertEqual(self.errors(f'```python\nmodel = "{prefix}chatgpt/{{{{chatgpt}}}}"\n```\n'), [])

    def test_token_file_paths_are_not_models(self):
        for path in ("/tokens/chatgpt/auth.json", "$HOME/.config/litellm/chatgpt/auth.json", "chatgpt/auth.json"):
            with self.subTest(path=path):
                self.assertEqual(self.errors(f'```bash\ncp {path} /destination/auth.json\n```\n'), [])

    def test_source_paths_are_not_models(self):
        for path in ("litellm/llms/chatgpt/responses/transformation.py", "chatgpt/responses/transformation.py",
                     "chatgpt/common_utils.py"):
            with self.subTest(path=path):
                self.assertEqual(self.errors(f'See `{path}` for the request shape.\n'), [])

    def test_historical_default_is_rejected(self):
        self.assertNotIn("gpt-5.4-mini", checks.ROLE_TO_ID.values())
        errors = self.errors('```json\n{"model": "openai/gpt-5.4-mini"}\n```\n')
        self.assertEqual([e[0] for e in errors], ["model-literal"])
        self.assertIn("{{openai_small}}", errors[0][3])

    def test_current_default_is_rejected(self):
        model = checks.ROLE_TO_ID["openai_small"]
        self.assertEqual(self.errors(f'```toml\nmodel = "{model}"\n```\n')[0][0], "model-literal")

    def test_placeholders_and_prompt_templates_pass(self):
        self.assertEqual(self.errors('```python\nmodel = "chatgpt/{{chatgpt}}"\nprompt = "{{user_input}}"\n```\n'), [])
        self.assertEqual(self.errors('```yaml\nmodel: chatgpt/{{chatgpt_small}}\n```\n'), [])

    def test_unknown_chatgpt_role_is_rejected(self):
        self.assertEqual(self.errors('```yaml\nmodel: chatgpt/{{chatgpt_smal}}\n```\n')[0][0], "model-role-unknown")

    def test_explicit_pins_and_nolint_remain_supported(self):
        for meta in ("keep-model-ids", "nolint"):
            with self.subTest(meta=meta):
                self.assertEqual(self.errors(f'```yaml {meta}\nmodel: chatgpt/gpt-5.4\n```\n'), [])

    def test_alias_and_snapshot_boundaries_remain_supported(self):
        for model in ("my-gpt-5.4-mini", "gpt-5.4-mini-custom", "gpt-5.4-mini-2026-01-01"):
            with self.subTest(model=model):
                self.assertEqual(self.errors(f'```yaml\nmodel: {model}\n```\n'), [])

    def test_provider_facts_outside_fences_stay_literal(self):
        self.assertEqual(self.errors('| Model |\n| --- |\n| `gpt-5.4-mini` |\n'), [])

    def test_sampling_params_on_openai_placeholders_are_rejected(self):
        for role in ("openai_small", "openai_large", "chatgpt", "chatgpt_small"):
            for line in ("temperature=0.7,", '"temperature": 0', "temperature: 0.2", "--temperature 0.9",
                         "lite models update <model-id> -p temperature=0.7", '"top_p": 0.9',
                         "presence_penalty=0.5", "frequency_penalty: -0.5", '"temperature": "0.7"', "temperature=.7",
                         "logit_bias={12481: 100},", '"prediction": {"type": "content"},', 'stop=["\\n"],',
                         "stop: ['END']"):
                with self.subTest(role=role, line=line):
                    errors = self.errors(f'```text\nmodel = "{{{{{role}}}}}"\n{line}\n```\n')
                    self.assertEqual([(e[0], e[2]) for e in errors], [("sampling-param", 3)])

    def test_sampling_params_reasoning_models_accept_pass(self):
        for block in (
            '```python\nchat = ChatOpenAI(model="{{openai_small}}", temperature=1)\n```\n',
            '```python\nchat = ChatOpenAI(model="{{openai_small}}", reasoning_effort="low")\n```\n',
            '```python\nmodel = "{{openai_small}}"\nweather = json.dumps({"temperature": "72"})\n```\n',
            '```python\nmodel = "{{openai_small}}"\nresult = {"temperature": 15, "condition": "sunny"}\n```\n',
            '```python\nmodel = "{{openai_small}}"\nstop=None\n```\n',
            '```json\n{"model": "{{openai_small}}", "finish_reason": "stop"}\n```\n',
            '```python\nmodel = "{{openai_small}}"\nstop_sequences=["END"]\n```\n',
            '```yaml\nmodel: ollama/mistral\ntemperature: 0.2\n```\n',
            '```yaml keep-model-ids\n- model: {{openai_small}}\n- model: gpt-5.4-mini\n  temperature: 0.2\n```\n',
        ):
            with self.subTest(block=block):
                self.assertEqual(self.errors(block), [])

    def test_sampling_params_on_anthropic_placeholders_are_rejected(self):
        for role in ("anthropic", "anthropic_large"):
            for line in ("temperature=0.7,", '"temperature": 0', "temperature: 0.2", "--temperature 0.9",
                         '"top_p": 0.9', "top_p=1", "presence_penalty=0.5", "frequency_penalty: -0.5",
                         '"temperature": "0.7"', "temperature=.7", '"topP": 0.9', "top_k=1", '"topK": 40'):
                with self.subTest(role=role, line=line):
                    errors = self.errors(f'```text\nmodel = "bedrock/us.anthropic.{{{{{role}}}}}"\n{line}\n```\n')
                    self.assertEqual([(e[0], e[2]) for e in errors], [("sampling-param", 3)])

    def test_params_claude_models_accept_pass_on_anthropic_placeholders(self):
        for block in (
            '```python\nchat = ChatLiteLLM(model="{{anthropic}}", temperature=1)\n```\n',
            '```python\nmodel = "{{anthropic}}"\nresult = {"temperature": 15, "condition": "sunny"}\n```\n',
            '```python\nmodel = "{{anthropic_large}}"\nstop=["\\n"],\n```\n',
            '```json\n{"model": "bedrock/us.anthropic.{{anthropic}}", "retrieval_config": {"top_k": 5}}\n```\n',
            '```yaml keep-model-ids\n- model: {{anthropic}}\n- model: claude-haiku-4-5\n  temperature: 0.2\n```\n',
        ):
            with self.subTest(block=block):
                self.assertEqual(self.errors(block), [])

    def test_sampling_params_sent_through_a_page_alias_are_rejected(self):
        config = '```yaml\nmodel_list:\n  - model_name: my-claude\n    litellm_params:\n      model: anthropic/{{anthropic}}\n```\n'
        for lang, call in (("python", 'client.chat.completions.create(model="my-claude", temperature=0.7)'),
                           ("bash", "curl http://0.0.0.0:4000/bedrock/model/my-claude/converse -d '{\"inferenceConfig\": {\"topP\": 0.9}}'")):
            with self.subTest(call=call):
                errors = self.errors(config + f'\n```{lang}\n{call}\n```\n')
                self.assertEqual([(e[0], e[2]) for e in errors], [("sampling-param", 9)])
                self.assertIn("`my-claude`", errors[0][3])

    def test_alias_named_outside_a_model_field_is_not_a_call(self):
        config = '```yaml\nmodel_list:\n  - model_name: chat\n    litellm_params:\n      model: anthropic/{{anthropic}}\n```\n'
        errors = self.errors(config + '\n```python\nchat = ChatLiteLLM(model="ollama/llama3", temperature=0.7)\n```\n')
        self.assertEqual(errors, [])

    def test_openai_only_params_follow_an_alias_to_an_openai_placeholder(self):
        config = '```yaml\nmodel_list:\n  - model_name: gpt\n    litellm_params:\n      model: openai/{{openai_small}}\n```\n'
        errors = self.errors(config + '\n```python\nclient.chat.completions.create(model="gpt", stop=["END"])\n```\n')
        self.assertEqual([(e[0], e[2]) for e in errors], [("sampling-param", 9)])

    def test_a_rag_retrieval_top_k_exempts_only_top_k(self):
        block = ('```json\n{"model": "bedrock/us.anthropic.{{anthropic}}", "topP": 0.9,\n'
                 ' "retrieval_config": {"top_k": 5}}\n```\n')
        self.assertEqual([(e[0], e[2]) for e in self.errors(block)], [("sampling-param", 2)])

    def test_inline_code_in_prose_is_checked(self):
        for line in ('Try `completion(model="anthropic/{{anthropic}}", temperature=0.7)` first.\n',
                     'Set `model="{{anthropic}}"` and `temperature=0.7` in the call.\n'):
            with self.subTest(line=line):
                self.assertEqual([(e[0], e[2]) for e in self.errors(line)], [("sampling-param", 1)])

    def test_a_model_name_written_as_a_placeholder_ends_the_entry_above_it(self):
        config = ('```yaml\nmodel_list:\n  - model_name: grok\n    litellm_params:\n      model: xai/grok-3\n'
                  '  - model_name: {{anthropic}}\n    litellm_params:\n      model: anthropic/{{anthropic}}\n```\n')
        errors = self.errors(config + '\n```python\nclient.chat.completions.create(model="grok", temperature=0.7)\n```\n')
        self.assertEqual(errors, [])

    def test_gateway_routes_that_take_sampling_params_on_claude_pass(self):
        for route in ("openrouter/anthropic/", "aiml/anthropic/"):
            with self.subTest(route=route):
                block = f'```python\ncompletion(model="{route}{{{{anthropic}}}}", temperature=0.7, top_p=0.9)\n```\n'
                self.assertEqual(self.errors(block), [])

    def test_a_param_in_a_block_with_both_placeholder_families_is_reported_once(self):
        block = '```yaml\n- model: openai/{{openai_small}}\n- model: anthropic/{{anthropic}}\n  temperature: 0.2\n```\n'
        errors = self.errors(block)
        self.assertEqual([(e[0], e[2]) for e in errors], [("sampling-param", 4)])
        self.assertIn("OpenAI or Anthropic", errors[0][3])

    def test_legacy_langchain_chat_openai_on_anthropic_placeholders_is_rejected(self):
        errors = self.errors(
            '```python\nfrom langchain.chat_models import ChatOpenAI\n'
            'chat = ChatOpenAI(model="anthropic/{{anthropic}}")\n```\n'
        )
        self.assertEqual([(e[0], e[2]) for e in errors], [("sampling-param", 2)])

    def test_legacy_langchain_chat_openai_on_openai_placeholders_is_rejected(self):
        for imp in ("from langchain.chat_models import ChatOpenAI",
                    "from langchain_community.chat_models import ChatOpenAI",
                    "from langchain.chat_models.openai import ChatOpenAI"):
            with self.subTest(imp=imp):
                errors = self.errors(f'```python\n{imp}\nchat = ChatOpenAI(model="{{{{openai_small}}}}")\n```\n')
                self.assertEqual([(e[0], e[2]) for e in errors], [("sampling-param", 2)])
        for block in (
            '```python\nfrom langchain_openai import ChatOpenAI\nchat = ChatOpenAI(model="{{openai_small}}")\n```\n',
            '```python\nfrom langchain.chat_models import ChatOpenAI\nchat = ChatOpenAI(model="llama3")\n```\n',
        ):
            with self.subTest(block=block):
                self.assertEqual(self.errors(block), [])

    def test_substitution_uses_defaults_not_history(self):
        self.assertEqual(checks.substitute_models("chatgpt/{{chatgpt}}"), "chatgpt/" + checks.ROLE_TO_ID["chatgpt"])
        self.assertEqual(checks.substitute_models("gpt-5.4-mini {{user_input}}"), "gpt-5.4-mini {{user_input}}")

    def test_bump_requires_recording_new_default(self):
        bumped = dict(checks.ROLE_TO_ID, openai_small="future-default")
        real_open = open

        def read_bumped(path, *args, **kwargs):
            if Path(path) == ROOT / "docs-models.json":
                import io
                return io.StringIO(json.dumps(bumped))
            return real_open(path, *args, **kwargs)

        with patch("builtins.open", side_effect=read_bumped):
            with self.assertRaisesRegex(SystemExit, "Record future-default"):
                spec.loader.exec_module(importlib.util.module_from_spec(spec))


if __name__ == "__main__":
    unittest.main()
