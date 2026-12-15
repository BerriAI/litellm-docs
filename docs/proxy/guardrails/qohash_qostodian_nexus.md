---
title: "Qohash Qostodian Nexus Guardrails on LiteLLM"
sidebar_label: "Qostodian Nexus by Qohash"
description: "Inspect prompts and model output for sensitive data with Qohash Qostodian Nexus on the LiteLLM AI Gateway."
---

# Qostodian Nexus by Qohash

[Qohash](https://qohash.com/) is a pioneer of zero-copy data security, the only model designed to secure petabytes of unstructured data in large enterprises. Enterprises run dozens of AI models, copilots, and autonomous agents, all hungry for data. Qostodian Nexus is the single control layer that governs every interaction. It knows your data. It enforces your policies. It scales from prompt inspection to LLM output data governance, interrogating all agentic, human, SaaS and API interactions with one control plane and a consistent set of policies.

:::info
Qostodian Nexus is not a public offering. To inquire about access, visit [qohash.com](https://qohash.com).
:::

## Security Guidance

Qostodian Nexus operates on a **zero-copy, data-sovereign processing model**: content is analyzed in-memory and never persisted or transmitted to Qohash. Only metadata (detection outcomes, policy decisions, identifiers) is reported, and prompt and response content stays within your infrastructure at all times.

- **Use a secure connection** between LiteLLM and Qostodian Nexus in production environments
- **Deploy Qostodian Nexus in customer-controlled infrastructure** (on-premises or cloud tenant) to ensure data stays within your security boundary

For everything on the Qostodian Nexus side, including deployment, policies, recommended LiteLLM settings and supported versions, refer to the documentation Qohash provides to customers, or contact [Qohash support](https://support.qohash.com).
