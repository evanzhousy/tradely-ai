# Tradely

Tradely (`tradely.ai`) shows what options traders are posting on X, Reddit and YouTube, by ticker and by trader, on the website and through a connector for AI assistants. It also has a free bilingual options course and a directory of stock and options tools.

Every lesson and exercise is free, needs no account and saves nothing on the server. The connector needs an account: people sign in when they connect it. Its trader data uses credits, some free every month; Tradely Pro is the paid allowance. Course Pass and Membership sales are permanently retired. Tradely and TradingFlow do not share accounts, billing, databases, or infrastructure; previously promised partner benefits are handled separately through support.

New here? Read the [wiki](wiki/README.md), then the [operational rules](wiki/ops-domain-invariant.md). The [docs index](docs/README.md) lists every contract, plan and past decision.

## Stack

- TanStack Start, React, TypeScript, and TanStack Router
- Neon Auth for Tradely identity
- Stripe Checkout for Tradely Pro and the faster tool review, plus the Customer Portal and recovery for previous purchases
- Neon Postgres with Drizzle
- shadcn/ui Base Luma primitives and Tailwind CSS
- Cloudflare R2 (S3-compatible) storage for course media
- Typed English / Simplified Chinese interface copy with a persisted language preference
- Consent-aware PostHog product analytics, web vitals, and browser error tracking

The schema has four tables: `app_user`, `mcp_credit_account`, `tradely_post` and `tool_submission`. Curriculum structure, lesson ordering, prerequisites, and content versions live in source control.

## Local setup

This repo expects Node 24+ and pnpm 11+.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env
pnpm media:import
pnpm dev:web
```

Open [http://localhost:8250](http://localhost:8250).

`media:import` copies three lesson videos into the public development directory. Private-storage lesson videos and caption tracks go into ignored `apps/web/private-media/` storage and are served through short-lived URLs only when their current edition is enabled. Posters remain public. The import reads the Tradely-owned `videos/tradingflow-academy/` source tree and uses the full 7–8 minute Academy masters, not the 15-second Landing chapter cards.

Media ownership and source/access invariants are checked with `pnpm media:assert`. Use `pnpm media:assert:local` after `pnpm media:import` to require every local Academy/caption source before a media operation. Use `pnpm media:verify` for a read-only checksum/size check against the configured Tradely R2 bucket. `pnpm media:upload` is the explicit mutating command; it uploads only the private assets listed in `scripts/media-manifest.json` and verifies every object after upload.

For the Git/R2/ChatCut boundary, generated-artifact policy, release sequence,
and rollback rules, see [the ops engineer media practice](ops/human/ops-engineer-instruction.md).

Agent procedures are listed in the [agent runbook index](ops/agent/README.md),
including [new-user platform reviews](ops/agent/new-user-review.md) and
[updating the public changelog](ops/cursor/update-changelog.md).

In a Claude Code cloud container, follow [cloud development](ops/agent/cloud-development.md) instead.

## Service configuration

Copy [apps/web/.env.example](apps/web/.env.example) and enable Neon Auth on a dedicated Tradely database branch, the approved Stripe account ID, and Neon database. Tradely currently reuses Stripe account `acct_1LZx3GFrxuhJplqI` by product decision, but keeps its own Products, Prices, and customer-to-Neon Auth mappings. Historical recovery uses the exact `STRIPE_MEMBERSHIP_PRICE_ID` and `STRIPE_COURSE_PASS_PRICE_ID` values. New Course Pass and Membership purchases are permanently disabled in code. Tradely Pro and the faster tool review need only a Stripe key, because their prices are set in code. Learning needs no Stripe configuration.

Authentication setup, environment isolation, and validation are documented in [AUTH.md](docs/AUTH.md).

For production media, configure `MEDIA_S3_*` for the shared Tradely Cloudflare R2 private bucket. Storage objects use these keys:

```text
tradingflow-foundations/03-symbol-drawer.mp4
tradingflow-foundations/captions/03-symbol-drawer.vtt
```

The server issues 30-minute presigned object URLs for published lessons with current media, with no account needed. All lesson videos are currently withheld (`mediaCurrent: false`), so lessons use their animated walkthroughs. `MEDIA_SIGNING_SECRET` plus local private media is a development or long-running Node-host fallback; it is not needed when S3 storage is configured.

## Database

Generate and apply versioned migrations rather than using schema push in production.

```bash
pnpm db:generate
pnpm db:migrate
```

The initial migration is [packages/db/src/migrations/0000_salty_randall.sql](packages/db/src/migrations/0000_salty_randall.sql).

Do not run `pnpm db:migrate` against production before reading the [open conflict about its migration journal](wiki/ops-domain-invariant.md#open-conflicts).

## Verification

```bash
pnpm check-types
pnpm check
pnpm build
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the access, billing, and media contracts.
See [docs/OBSERVABILITY.md](docs/OBSERVABILITY.md) for the consent, identity, event, error, and web-vitals analytics contract.
See [docs/BILLING.md](docs/BILLING.md) for Tradely Pro, tool reviews, and restoring or refunding past purchases.

Billing operators can run `pnpm billing:preflight` for read-only Stripe/config
verification and `pnpm billing:revoke-course-pass` for the dry-run-first manual
refund/dispute revocation path.

## Trust and accessibility surface

The shared shell includes a keyboard-visible skip link, semantic landmarks, a native language selector, reduced-motion support, and a footer linking to the Privacy Policy, Terms of Service, Options Risk Disclosure, and Cookie Policy. Course metadata and all shell controls support English and Simplified Chinese; lesson bodies currently remain English with an explicit language note until a reviewed translation is available.

## License

- Source code: [MIT License](LICENSE).
- Course content (lesson text, films, cases and their translations):
  [CC BY-NC-SA 4.0](LICENSE-CONTENT.md). Credit Tradely, link the lesson, keep
  it non-commercial and share adaptations under the same licence.
- Not covered by either licence: the Tradely and TradingFlow names and logos,
  TradingFlow's videos, third-party posts on the options-traders pages and two
  side projects. [LICENSE-CONTENT.md](LICENSE-CONTENT.md) lists them.
