---
title: Claude Code
description: Connect Claude Code to LiteLLM with gateway-managed models or your Claude subscription.
hide_table_of_contents: true
---

import { KeyRound, UserRound } from 'lucide-react';
import NavigationCards from '@site/src/components/NavigationCards';

{/* keep-version-note */}

Connect Claude Code to LiteLLM with gateway-managed models or your Claude subscription.

<NavigationCards
  variant="cards"
  items={[
    {
      icon: <KeyRound size={18} aria-hidden="true" />,
      title: "Through the LiteLLM Gateway",
      description: "Use a LiteLLM virtual key with the models your gateway provides.",
      to: "/docs/proxy/client_setup/claude_code",
    },
    {
      icon: <UserRound size={18} aria-hidden="true" />,
      title: "Use your subscription",
      description: "Sign in with your Claude account and use your plan through LiteLLM.",
      to: "/docs/tutorials/claude_code_max_subscription",
    },
  ]}
/>
