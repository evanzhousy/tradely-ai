# Scheduled task runbooks

One runbook for each scheduled task in the Tradely project. The runbook is the only source of truth for
its task: goal, schedule, steps, limits, when to alert Evan and the report format. Evan set these rules
on 2026-12-31.

| Scheduled task | Runs (Pacific time) | Works in |
| --- | --- | --- |
| [Tradely collector and site check](tradely-collector-and-site-check.md) | Every day 10:03 AM, 10:03 PM | A new thread each run |
| [Tradely Reddit: Gemini inbox to Neon](tradely-reddit-gemini-inbox-to-neon.md) | Weekdays 7:28 AM, 1:28 PM, 7:28 PM | A new thread each run |
| [Tradely YouTube collector, incremental runs (Neon)](tradely-youtube-collector-incremental-runs-neon.md) | Weekdays 1:47 AM, 7:47 AM, 7:47 PM | A new thread each run |
| [Tradely YouTube collector, daily digest run (Neon)](tradely-youtube-collector-daily-digest-run-neon.md) | Weekdays 1:47 PM | A new thread each run |
| [Tradely YouTube: copy Gemini's summaries to Neon](tradely-youtube-copy-gemini-summaries-to-neon.md) | Weekdays 9:30 AM, 3:30 PM, 9:30 PM | A new thread each run |
| [Tradely tool submissions check](tradely-tool-submissions-check.md) | Every day 4:17 PM | A new thread each run |
| [Tradely weekly report](tradely-weekly-report.md) | Mondays 9:20 AM | A new thread each run |

## Rules

- **The scheduled prompt only points here.** Its whole text is: "Fetch the latest main of
  evanzhousy/tradely-ai, read wiki/schedule/&lt;task-name&gt;.md in full, and follow it. That runbook is the
  only source of truth for this task. If the file is not on main, tell me and stop."
- **Each runbook stands alone.** The two YouTube collector runbooks repeat the same collecting rules on
  purpose, so that a run reads one page. When a fix applies to both, open one pull request for each.
- **Runs close their own thread** when nothing needs Evan, and leave it open when something does. A run
  never closes a thread that also holds unfinished one-time work.
- **Fixes are small pull requests** that change only that runbook. Evan merges them.
- **New tasks, schedules, permissions or access** need Evan's yes first. A new task gets its runbook on
  `main` before its prompt points to it. Paused tasks stay paused.
- **The project's Library holds a copy of this wiki**, made one way from `main` and marked as a copy. Never
  edit the copy. Refresh it after a wiki change is merged.
- Passwords, keys, customer data and private identifiers (such as Notion collection or Neon project IDs)
  never go in a runbook. The repository is public. Runbooks name a source, and a run looks up the name in
  the private file `private/schedule-sources.md` in the project's Library.

The collecting rules are in Chinese, word for word from the prompts they replace, so that nothing was
lost in translation.

## Schedules that are not in the Scheduled tasks tab

They have no runbook here, and these rules don't change them.

- The X collector: a scheduled job on Evan's Mac.
- The Reddit and YouTube schedules inside the Gemini app on Evan's Mac.
- The hourly translation job at :40, run by Vercel from `apps/web/vercel.json`.
- One-time reminders that a thread sets for itself. They end after one run and belong to that thread's work.
