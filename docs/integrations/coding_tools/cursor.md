---
title: Cursor
description: Connect the Cursor IDE or CLI to LiteLLM.
hide_table_of_contents: true
---

import { KeyRound, UserRound } from 'lucide-react';
import NavigationCards from '@site/src/components/NavigationCards';

{/* keep-version-note */}

Connect the Cursor IDE or CLI to LiteLLM.

<NavigationCards
  variant="cards"
  items={[
    {
      icon: <KeyRound size={18} aria-hidden="true" />,
      title: "Through the LiteLLM Gateway",
      description: "Connect the Cursor IDE to your gateway with a LiteLLM virtual key.",
      to: "/docs/tutorials/cursor_integration",
    },
    {
      icon: <UserRound size={18} aria-hidden="true" />,
      title: "Use your subscription",
      description: "Sign in to Cursor and send CLI requests through LiteLLM.",
      to: "/docs/tutorials/cursor_cli_subscription",
    },
  ]}
/>
