---
title: OpenCode
description: Connect OpenCode to the LiteLLM Gateway or use OpenCode Go as your upstream provider.
hide_table_of_contents: true
---

import { KeyRound, UserRound } from 'lucide-react';
import NavigationCards from '@site/src/components/NavigationCards';

{/* keep-version-note */}

Connect OpenCode to the LiteLLM Gateway or use OpenCode Go as your upstream provider.

<NavigationCards
  variant="cards"
  items={[
    {
      icon: <KeyRound size={18} aria-hidden="true" />,
      title: "Through the LiteLLM Gateway",
      description: "Use OpenCode with the models your LiteLLM gateway provides.",
      to: "/docs/tutorials/opencode_integration",
    },
    {
      icon: <UserRound size={18} aria-hidden="true" />,
      title: "Use your subscription",
      description: "Connect an OpenCode Go or Go Plus API key to LiteLLM.",
      to: "/docs/providers/opencode_go",
    },
  ]}
/>
