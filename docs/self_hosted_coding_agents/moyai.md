---
title: Moyai
sidebar_label: Overview
description: Give a self-hosted coding agent a task, run commands in an isolated workspace, and review its files or pull request.
hide_table_of_contents: true
---

import styles from '@site/src/components/Moyai/styles.module.css';

Moyai is a self-hosted coding agent. Give it a task in the browser or from a connected Slack workspace. For example, ask it to fix a failing test. It can check out a connected repository, edit the code, run the test in a sandbox, and open a pull request for you to review.

{/* Keep gateway setup bookmarks from earlier versions of this page. */}
<span id="how-moyai-uses-litellm" />
<span id="step-1-add-the-models" />
<span id="step-2-create-a-virtual-key-for-moyai" />
<span id="step-3-set-the-gateway-in-moyai" />
<span id="step-4-do-a-test-of-the-connection" />
<span id="troubleshooting" />
<span id="prerequisites" />

[Run your first task with Docker](./moyai/setup.md) · [See how Moyai runs a task](./moyai/architecture.md)

## Choose your infrastructure

Modal is the default computer provider for the Docker quickstart. For computers inside your EKS cluster, use the [signed Helm release with isolated Kubernetes Jobs](./moyai/aws.md#eks-with-kubernetes-computers). A fresh EKS installation does not require Modal credentials or Lambda MicroVM resources. [Lambda MicroVMs](./moyai/aws.md#ec2-with-lambda-microvm-computers) are a separate AWS option.

Application hosting, computer execution, storage, Temporal, and model routing are separate installation choices. See the [AWS architecture and component options](./moyai/aws.md#choose-the-supporting-services) for an AWS-only target and the parts that still need qualification.

<figure className={styles.figure}>
  <img src="/img/moyai/composer.png" alt="Moyai chat composer with a request to create, run, and save a Python file." width="1100" height="675" />
  <figcaption>A first task in a fresh Moyai workspace. You can try it before connecting a repository.</figcaption>
</figure>

## Hosting and costs {#see-agent-spend}

You host the Moyai app and worker. The worker calls models through your LiteLLM gateway and sends shell commands to an isolated computer. Closing the browser leaves the task running as long as the worker is online.

<span id="track-spend" />

You pay for model calls, sandbox compute, and storage. Administrators can check recorded model charges in **Settings → Spend & usage**. [How Moyai accounts for model costs](./moyai/architecture.md#cost-accounting)

<span id="more-information" />

For a shared installation, choose [Docker Compose, Kubernetes, or AWS](./moyai/deployment.md). Moyai is in [Beta](../development_stages.md#beta).
