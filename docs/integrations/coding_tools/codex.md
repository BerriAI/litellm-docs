---
title: Codex
description: Connect the Codex CLI to LiteLLM with gateway-managed models or your ChatGPT subscription.
hide_table_of_contents: true
---

import { KeyRound, UserRound } from 'lucide-react';
import NavigationCards from '@site/src/components/NavigationCards';

{/* keep-version-note */}

Connect the Codex CLI to LiteLLM with gateway-managed models or your ChatGPT subscription.

<NavigationCards
  variant="cards"
  items={[
    {
      icon: <KeyRound size={18} aria-hidden="true" />,
      title: "Through the LiteLLM Gateway",
      description: "Configure the Codex CLI to use a LiteLLM virtual key.",
      to: "/docs/proxy/client_setup/codex_cli",
    },
    {
      icon: <UserRound size={18} aria-hidden="true" />,
      title: "Use your subscription",
      description: "Sign in with ChatGPT and use your plan through LiteLLM.",
      to: "/docs/tutorials/openai_codex_byok",
    },
  ]}
/>
