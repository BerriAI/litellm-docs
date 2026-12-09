---
title: Evals
description: Register an agent endpoint, run a saved dataset against it, and compare results when you change the model or deploy a new version.
slug: /proxy/lens/evals
---

# Evals

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

An eval runs your agent against a fixed dataset. Use the same cases to compare two model configurations or catch a regression before you ship. The Lens service can call your agent's HTTP endpoint directly. You can also [run the agent in your project or CI](#create-an-eval)

## Run an eval against an agent endpoint

Start with a saved [dataset](./datasets.md) and a deployed agent that the Lens service can reach. Open Lens from your [connected LiteLLM dashboard](./deployment/litellm.md) or at its own URL. Sign in as a Lens admin and make an analysis model available under **Settings > Models & analysis**. The LLM judge uses it. Evals run only while **Settings > Background analysis > Run analysis for** is set to **Agent development only** or **Both experiences**. See [Background analysis](./index.md#background-analysis)

If **Evals** has no **Register agent endpoint** button, check that you're in a writable workspace as an admin and that your Lens service includes [endpoint registration](https://github.com/BerriAI/lens/pull/258). It was added after Lens 0.8.0

### Register the endpoint

Open **Evals** and click **Register agent endpoint**. Paste the full URL your agent receives requests at, including the path, such as `https://agent.example.com/invoke`. Give it a name you'll recognize in the eval picker, such as **Baseline support**

If you have an OpenAPI 3 or Swagger 2 file, choose **Import OpenAPI or Swagger file** to fill in the form. Select the JSON or YAML file, then choose the POST operation if the file has several. Lens reads the file in your browser and suggests the URL, name, and request and reply fields. Enter the full deployment URL if the file uses a relative address. Review any ambiguous fields under **Advanced configuration**

Lens sends a JSON POST with the question in `input` and a `request_id`. It reads the answer from `output` in the HTTP 200 JSON response. If your agent uses these fields, leave **Advanced configuration** closed

For a custom JSON format, open **Advanced configuration**. For example, if the agent accepts `{"ticket":{"question":"Where is my refund?"}}` and returns `{"reply":{"text":"Your refund was issued"}}`, set **Input field in request** to `/ticket/question` and **Output field in response** to `/reply/text`. Clear **Include request_id in the JSON body** if the agent accepts only the ticket

<div style={{maxWidth: 512, margin: '1rem auto'}}>

![Register agent endpoint after importing a support API file, with nested request and reply fields and a sample refund question](./assets/eval-register-endpoint.png)

</div>

Click **Test and register**. Lens calls the endpoint once and shows the **Sample question** and **Agent reply**. Check that the reply contains the text you want Lens to score

<details>
<summary>Private endpoints, authentication, and APIs that return a job ID</summary>

The Lens server needs network access to the endpoint. For a private endpoint or one that requires bearer authentication, ask your Lens operator to set `LENS_AGENT_ENDPOINTS` on the Lens service before registration. Use the exact URL and reference the token by environment variable name

```dotenv
LENS_AGENT_ENDPOINTS='[{"url":"https://agent.example.com/invoke","bearer_token_env":"SUPPORT_AGENT_TOKEN"}]'
```

Supply `SUPPORT_AGENT_TOKEN` through the deployment's secret configuration. For a private endpoint that needs no token, omit `bearer_token_env`

The registration flow expects a completed answer in the POST response. For an API that returns a job ID, choose **New eval > Advanced setup > HTTP API**, configure its polling path and completion states, then use **Run from CLI**

File import reads JSON POST operations with an HTTP 200 JSON response. Bundle referenced schemas into the same file. For a request that needs fixed fields in addition to the question and request ID, use **Advanced setup** to enter a request JSON template

</details>

### Run the dataset

From **Endpoint registered**, click **New eval**. Select the **Dataset** and **Agent**, check the revision and case count, then click **Run eval**. Lens sends one question per case and opens the run. The judge scores each reply against the case's expected answer

<div style={{maxWidth: 512, margin: '1rem auto'}}>

![New eval with the Refund tickets dataset, Baseline support agent, and two cases in revision 1](./assets/eval-select-dataset-agent.png)

</div>

### Compare a model or deployment

Run your current deployment first. Register the endpoint serving the other model or build under a second name, such as **Candidate support**. Open the saved eval, select that deployment, and click **Invoke agent endpoint**. Both runs use the same dataset revision. The model each endpoint calls is set in the agent

Open a failed case to see the reply that changed. In this sample, the baseline passed both refund cases. The candidate passed one. On the other, it said the $42 refund was pending when the expected answer said it had already been issued

![Candidate support run with one regression and the selected agent reply saying the refund is pending](./assets/eval-endpoint-regression.png)

Lens grades the HTTP reply even when the agent sends no traces. If the agent already exports traces to this Lens workspace, return its OpenTelemetry trace ID in a top-level `trace_id` field to link the case to the recorded run

## Create an eval

For an eval you run in your project or CI, you need a [dataset](./datasets.md), permission to create evals, and an agent you can run in your own environment. An LLM judge also needs a model configured in **Settings > Models & analysis**. Deterministic scorers do not need a judge

Open **Evals > New eval**. If you see the dataset and endpoint picker, choose **Advanced setup**. Name the eval, choose the dataset and agent, then select **Scorers** and **Pass criteria**. Choose **Create eval**. The eval uses the dataset's latest revision each time it runs

Saving the definition does not run your agent. The **No runs yet** screen provides a Python test for this eval and a **Connect GitHub** option for CI

## Run it in your project

Install the [Lens SDK](https://github.com/BerriAI/lens/tree/main/src/sdk#install) in the agent project. The current Python test API is a source preview, so use a matching source build rather than assuming an older wheel contains it. Your environment also needs the agent's dependencies, model credentials, and tool access

Set `LENS_BASE_URL` to the Lens or connected gateway origin reachable from that environment. Set `LENS_API_KEY` to a credential that can read the dataset and write eval runs. Keep both in your environment or secret manager

Open **Python test: tests/test_lens_eval.py** in the saved eval and copy it into that path in your project. Replace the example agent import and call with your real entry point. Record its actual output and trace ID, then run from your project directory:

```sh
python -m pytest tests/test_lens_eval.py -v
```

Return to the eval in Lens. The run should appear with a verdict and one result for every case and trial. For CI, use **Connect GitHub** to prepare the repository's test workflow and credentials

## Read a failed run

Open a run, then a failing case. Compare its input, actual output, expected response, and scorer results. If a trace is linked, open it to inspect the agent's steps

![An eval run showing its verdict, case results, and the recorded conversation for a selected case](/img/lens/evals-demo.png)

*Demo data from the Lens UI preview*

A compatible baseline lets Lens show which cases improved or regressed. Run the baseline and candidate against the same dataset revision and scoring rules. A missing baseline is not a measured improvement

If no run appears, check the test's Lens address, credential, and saved eval name. If a trace-based scorer cannot find evidence, check that tracing records the eval's agent name, version, and `deployment.environment=eval`. See the [SDK test guide](https://github.com/BerriAI/lens/tree/main/src/sdk#python-agent-tests) for those requirements
