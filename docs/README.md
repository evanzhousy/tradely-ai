# Docs index

`docs/` holds contracts, plans, drafts, handoffs, reports and past decisions. Confirmed rules live in
the [wiki](../wiki/README.md); if a page here disagrees with it, see
[Open conflicts](../wiki/ops-domain-invariant.md#open-conflicts). Reviewed 2026-12-25.

Put new plans, drafts, handoffs and reports here and add a line below. Keep out private figures,
customer data and browser captures: the repository is public.

## Contracts

| Page | Covers | Trust |
| --- | --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Boundaries, data model, media, failure behaviour | The two opening notes, Product boundary and the R2 parts of Media. Progress, attempts, paid access, table counts and coaching are historical |
| [AUTH.md](AUTH.md) | Sign-in, branches, connector sign-in, release checks | Current down to Release checks. Its mentions of tests, saved progress and paid content, and every dated "Verified" section, are historical |
| [BILLING.md](BILLING.md) | Tradely Pro, tool review, past purchases | The three opening paragraphs, Restore purchase, Refunds and disputes. Launch and pricing sections for Membership and Course Pass must not be used to reopen sales |
| [OBSERVABILITY.md](OBSERVABILITY.md) | Consent, identity, events, errors | Rules are current. "Live validation" figures are old snapshots |
| [ANALYTICS-SCENARIOS.md](ANALYTICS-SCENARIOS.md) | Event list and when each fires | Check against `apps/web/src/analytics/events.ts` first |
| [POSTHOG-REPLAY.md](POSTHOG-REPLAY.md) | Replay and heatmap privacy | Current. Its test counts are historical |
| [SEO.md](SEO.md) | Metadata, sitemap, guides | Current. The dated verification record is historical |

## Procedures

[Runbooks](runbook/README.md) for traffic analysis and lesson films. The rest are in
[ops](../ops/README.md).

## Reference

- [21st-components.md](21st-components.md) and [third-party-ui-licenses.md](third-party-ui-licenses.md): where borrowed interface parts come from. Source comments and the content licence point to them.
- [animata-platform-widgets.md](animata-platform-widgets.md): design sources for the landing page widgets.

## Plans, reports and past decisions

| Page | Status |
| --- | --- |
| [BUSINESS-STRATEGY.md](BUSINESS-STRATEGY.md) | September 2026 strategy, superseded on December 20, 2026 |
| [free-course-strategy.md](free-course-strategy.md) | Partly superseded: lessons are free, but nothing is saved |
| [interactive-course-plan.md](interactive-course-plan.md) | September 2026 course plan, historical |
| [POSTHOG-SETUP.md](POSTHOG-SETUP.md) | Setup report from September 8, 2026. Replay was turned on the next day |
