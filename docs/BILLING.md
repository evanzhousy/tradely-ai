# Tradely billing operations

**Tradely Pro (December 2026)** is the one offer on sale: $19 a month or $190 a year for 2,000 connector credits a month, on top of 50 free credits a month for every account. One credit covers a post search and its further pages, up to 500 posts; the page cursor is signed for one account and one search, so it can't start another. Prices and credits live in `apps/web/src/domain/mcp-plans.ts`. Checkout uses inline `price_data`, so there is no Price to create in Stripe; a subscription grants Pro when its metadata has `tradely_offer = mcp_pro`. There is no webhook: the server reads the customer's subscriptions from Stripe and caches the paid-until date in `mcp_credit_account`. The live key needs Customers, Checkout Sessions and Customer Portal write, and Subscriptions read.

**Faster tool review (December 2026)** is a one-time $29 card payment from `/tools/submit`, with its price in `apps/web/src/domain/tools.ts`. Sessions carry `tradely_offer = tool_review` and the submission ID. There is no webhook: the server asks Stripe about a pending session when the sender or the reviewer opens their page, and before a decision. Rejecting a paid submission refunds it first, so the live key also needs Charges and Refunds write; without it, the reviewer refunds in the Stripe Dashboard and ticks the box on `/tools/review`. Reviewers have `tools-review` in `app_user.access_overrides.features`.

Course Pass and Membership sales are permanently retired in application code, regardless of old enable flags. `/pricing` keeps authenticated previous-purchase support. Existing grants and customer references remain. `pnpm billing:preflight -- --environment test --stage retired` checks historical configuration and archived Prices; it does not prove subscriptions are canceled. The `billing:retire` script in the web package defaults to an external dry-run inventory and requires an explicitly reviewed manifest for mutations. No production cancellation, refund, or price change is implied by this source change.

The retired offers' launch steps, activation records and acceptance evidence are in Git:
`git show 4a44bcf:docs/BILLING.md`. They must not be used to reopen sales.

## Truth

Stripe remains payment, subscription, refund and dispute truth. `app_user` keeps past Course Pass
grants, `mcp_credit_account` caches the date Pro is paid until, and PostHog checkout events are
directional product telemetry, never revenue truth. If Stripe can't be reached, the state is shown as
unavailable, not as unpaid.

## Configuration

```text
STRIPE_API_KEY=<test or production restricted key>
STRIPE_ACCOUNT_ID=acct_...
STRIPE_MEMBERSHIP_PRICE_ID=price_...    # past members only
STRIPE_COURSE_PASS_PRICE_ID=price_...   # Restore purchase only
```

Tradely reuses Stripe account `acct_1LZx3GFrxuhJplqI` by product decision. Branding, customers,
reporting and statement descriptors are account-scoped, so a change can affect every product on this
shared account. Prefer a restricted key with only the permissions named above.

Production and non-production must use distinct Neon Auth instances and Neon branches. `app_user`
stores one Stripe Customer reference, and Stripe test and live Customers are different objects even
when their IDs look alike, so sharing one row across key modes can replace or strand the mapping.

Preview Checkout sessions return to the current Vercel deployment through the platform's `VERCEL_URL`,
and any host outside `*.vercel.app` is rejected. Production and local callbacks use `APP_URL`.

## What proves a Course Pass

The browser query string is never proof of purchase. The server retrieves the Checkout Session and
grants access only when all of these hold:

1. Session mode is `payment`, status is `complete`, and payment status is `paid`.
2. Session Customer matches the signed-in user's stored Stripe Customer.
3. `client_reference_id` and the `tradely_user_id` metadata match the signed-in Neon Auth user.
4. A line item contains the exact Course Pass Price ID.
5. Session metadata contains the exact Course Pass entitlement code.

The unique Checkout Session column makes repeated return callbacks idempotent.

## Restore purchase

A signed-in person whose Course Pass payment was never recorded can run
**Restore purchase** on `/pricing`. The server paginates through Checkout Sessions for
that Stripe Customer and applies the same verification contract. No
browser-supplied Customer or Price ID is accepted.

## Refunds and disputes

This section is about past Course Pass purchases. There is no Stripe webhook, so a
refund or dispute requires two operator actions:

1. Process or confirm the refund/dispute in Stripe.
2. Dry-run and then apply the bounded revocation command for the exact Neon Auth
   user and Checkout Session.

```text
pnpm billing:revoke-course-pass -- \
  --environment test \
  --user-id user_... \
  --checkout-session-id cs_test_... \
  --reason refund \
  --reference re_...
```

The command's JSON result uses identifier hashes/suffixes and makes no change by
default. Shell history and pnpm's command preamble can still contain the raw
arguments, so treat the complete operator transcript as customer-sensitive.
After verifying the JSON result against Stripe and the support record, repeat
the command with both `--apply` and an exact duplicate confirmation:

```text
  --apply --confirm-session-id cs_test_...
```

Use `--environment production` only with a `cs_live_...` Session and with the
approved production `DATABASE_URL` injected into the operator environment. The
command refuses cross-environment Session IDs, mismatched stored Sessions, and
changes that race after the dry-run. Keep its JSON output with the Stripe or
support reference.

Revocation keeps the original Checkout Session reference so Restore purchase
cannot reactivate a refunded purchase.
