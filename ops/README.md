# Operations runbooks

Read the repository [agent instructions](../AGENTS.md) and the selected runbook's
handoff before execution.

| Task | Canonical runbook |
| --- | --- |
| Investigate errors reported by PostHog | [PostHog error analysis](posthog-error-analysis.md) |
| Analyze web traffic and learner behavior with PostHog | [PostHog analysis](../docs/runbook/posthog-analysis.md) |

This index owns root-level operational runbooks. Keep one canonical procedure
per task and update this index when a root runbook is added, moved, or removed.
Existing subdirectory runbooks retain their own indexes. Runbooks of scheduled tasks live in
[wiki/schedule](../wiki/schedule/README.md).

## Indexed workflows

- [Agent runbooks](agent/README.md): choose the procedure for the requested review or maintenance task.
- [New-user platform review](agent/new-user-review.md): conduct a blind, adversarial @Browser review of every discoverable page and demonstrate learning only from visible platform resources.
- [Browser E2E testing](agent/e2e-testing/README.md): refresh coverage from Git history, execute one @Browser case per goal round, and report findings with GIF evidence.
- [Agent team](agent/team/README.md): the producer session, its nested software engineer and QA sessions, and how tickets, commits and releases move between them.
