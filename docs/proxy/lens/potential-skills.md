---
title: Potential Skills
description: Find a workflow people repeat across agent sessions, check the traces behind it, and download a skill your team can reuse.
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Potential Skills

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

When Sales and Customer Success both prepare for a customer call, their agents may spend tokens finding the same open tickets and usage report. Lens looks for repeated instructions across sessions and drafts a `SKILL.md` so the next person can reuse those steps.

## Find and review a skill

Open **Potential Skills** in the company usage workspace and choose a date (UTC). Lens looks at traces from the preceding seven days. If you have access to organization-wide usage, choose **Everyone** to look across teams, or narrow the search to a team or person.

Under **Supporting traces**, select **View trace** to read the original request. Open **Preview SKILL.md** to check that the suggested steps match what people asked for. The 30-day estimate shows how token usage could change if loading the skill replaces each repeated explanation.

<LensScreenshot src="/img/lens/potential-skills-demo.png" alt="Lens suggests Prepare a customer call brief. The supporting traces ask for open blockers first, then seven-day usage." caption="Sample data. Lens found the call-prep workflow in 12 traces across three teams." maxWidth="min(94%, 960px)" />

If the tab is locked, a workspace admin can open **Overview** and select **Set up models**. If Lens shows **No skill suggested for this day**, try another date or audience.

## Use the skill

Select **Download SKILL.md**. For Codex, save the file under `.agents/skills/` in your repository, in a folder matching the file’s `name` field. The example above goes in `.agents/skills/customer-call-prep/SKILL.md`.

Open a new Codex session in that repository and type `$` to select the skill. Ask “Prepare a brief for my next customer call” and check that the brief lists open blockers before the usage figures. [Codex skills guide](https://developers.openai.com/codex/skills/)
