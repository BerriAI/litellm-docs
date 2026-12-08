---
title: GitHub Copilot
description: Choose how to connect VS Code chat or GitHub Copilot to LiteLLM.
hide_table_of_contents: true
---

import { KeyRound, UserRound } from 'lucide-react';
import NavigationCards from '@site/src/components/NavigationCards';

{/* keep-version-note */}

Choose how to connect VS Code chat or GitHub Copilot to LiteLLM.

<NavigationCards
  variant="cards"
  items={[
    {
      icon: <KeyRound size={18} aria-hidden="true" />,
      title: "Through the LiteLLM Gateway",
      description: "Use the LiteLLM extension to pick gateway models in VS Code chat.",
      to: "/docs/tutorials/github_copilot_integration#option-1-litellm-extension-for-vs-code",
    },
    {
      icon: <UserRound size={18} aria-hidden="true" />,
      title: "Use your subscription",
      description: "Keep the GitHub Copilot model picker and route requests through LiteLLM.",
      to: "/docs/tutorials/github_copilot_integration#option-2-route-github-copilot-through-litellm",
    },
  ]}
/>
