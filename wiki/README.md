# Tradely wiki

Start here. The wiki holds durable knowledge only: what Tradely is, how it is put together, and the
rules that must stay true. Reading this page and the [operational rules](ops-domain-invariant.md)
takes about 12 minutes.

Last reviewed 2026-12-25 against GitHub `main` at `4a44bcf`. If your checkout is older, some paths
named here are missing until you pull.

## Read before you work

| You are about to | Read |
| --- | --- |
| Do anything in this repository | [AGENTS.md](../AGENTS.md), then this page |
| Change behaviour, data, billing, sign-in, analytics or media | The matching section of [Operational rules](ops-domain-invariant.md) |
| Run a review, a browser check, an analysis or a changelog update | [Operations runbooks](../ops/README.md) |
| Create, change or run a scheduled task | [Scheduled task runbooks](schedule/README.md) |
| Look up a contract, a plan or an old decision | [Docs index](../docs/README.md), which says what is current |
| Change how things look | [DESIGN.md](../DESIGN.md) |
| Maintain this wiki | [Wiki Manager](team/wiki-manager.md) |

## What Tradely is

Tradely shows what options traders are posting on X, Reddit and YouTube, by ticker and by trader. It
has two surfaces: the website and a connector for AI assistants (an MCP server at `/mcp`). This has
been the main product since December 2026.

Around it:

- **Free options course.** Bilingual visual lessons with practice. The server saves nothing about
  a learner; the browser remembers their place.
- **Tools directory.** AI, data and research tools for US stocks and options, at `/tools`.
- **Tradely Pro.** A paid monthly credit allowance for trader data in the connector, on top of the
  free monthly one every account gets.

TradingFlow is a separate partner product. The two share no accounts, billing, database or user data.

## How it fits together

```text
collectors (outside this repo) --upsert--> Neon: tradely_post
                                               |
                      15-minute snapshot, last good copy kept
                                               |
              website pages <------------------+------------------> /mcp connector
                                                                   (sign-in and credits)
```

| Part | Where |
| --- | --- |
| Website and server | `apps/web`, TanStack Start on Vercel. A push to `main` deploys production |
| Trader posts | `apps/web/src/server/options-traders-store.server.ts`, `trader-data.server.ts` |
| Connector | `apps/web/src/server/mcp.server.ts`; its lesson view is in `apps/web/mcp-app` |
| Database | `packages/db`: `app_user`, `mcp_credit_account`, `tradely_post`, `tradely_post_translation`, `tool_submission` |
| Sign-in | Neon Auth, through `/api/auth/*` |
| Payments | Stripe, asked directly. There are no webhooks |
| Course content | `apps/web/src/content` |
| Lesson media | Private Cloudflare R2 bucket, listed in `scripts/media-manifest.json` |
| Analytics | PostHog and Google Analytics, consent-gated, in `apps/web/src/analytics` |

The collectors that fill `tradely_post` run outside this repository. The scheduled ones that Claude runs
follow the [runbooks](schedule/README.md) here. Their row format is a contract:
see [Trader posts](ops-domain-invariant.md#trader-posts).

## Checks

The repository has no unit tests, on purpose. Use Node 24 and run what your change touches:

```bash
pnpm check-types
pnpm check                        # lint, credential scan, media boundary
pnpm -C apps/web check-concepts   # lesson content changed
pnpm -C apps/web check-i18n       # any interface or lesson text changed
pnpm -C apps/web check-titles     # a page was added, or its title or route changed
```

Then check the change in a browser. The acceptance cases are in
[E2E test cases](../ops/agent/e2e-testing/e2e-test-cases.md).

## What belongs where

| Kind | Place |
| --- | --- |
| Confirmed rules and stable orientation | `wiki/` |
| Drafts, plans, handoffs, reports, decisions still open | `docs/` |
| Runbooks of the scheduled tasks | `wiki/schedule/` |
| Other step-by-step procedures | `ops/` and `docs/runbook/` |
| Screenshots, GIFs, raw captures, browser run reports | Outside the repository |
| Customer data, revenue or traffic figures, secrets | Never here. The repository is public |
