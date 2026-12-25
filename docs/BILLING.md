# Tradely billing operations

**Tradely Pro (December 2026)** is the one offer on sale: $19 a month or $190 a year for 2,000 connector credits a month, on top of 50 free credits a month for every account. One credit covers a post search and its further pages, up to 500 posts; the page cursor is signed for one account and one search, so it can't start another. Prices and credits live in `apps/web/src/domain/mcp-plans.ts`. Checkout uses inline `price_data`, so there is no Price to create in Stripe; a subscription grants Pro when its metadata has `tradely_offer = mcp_pro`. There is no webhook: the server reads the customer's subscriptions from Stripe and caches the paid-until date in `mcp_credit_account`. The live key needs Customers, Checkout Sessions and Customer Portal write, and Subscriptions read.

**Faster tool review (December 2026)** is a one-time $29 card payment from `/tools/submit`, with its price in `apps/web/src/domain/tools.ts`. Sessions carry `tradely_offer = tool_review` and the submission ID. There is no webhook: the server asks Stripe about a pending session when the sender or the reviewer opens their page, and before a decision. Rejecting a paid submission refunds it first, so the live key also needs Charges and Refunds write; without it, the reviewer refunds in the Stripe Dashboard and ticks the box on `/tools/review`. Reviewers have `tools-review` in `app_user.access_overrides.features`.

Course Pass and Membership sales are permanently retired in application code, regardless of old enable flags. `/pricing` keeps authenticated previous-purchase support. Existing grants and customer references remain. `pnpm billing:preflight -- --environment test --stage retired` checks historical configuration and archived Prices; it does not prove subscriptions are canceled. The `billing:retire` script in the web package defaults to an external dry-run inventory and requires an explicitly reviewed manifest for mutations. No production cancellation, refund, or price change is implied by this source change. The previous launch instructions below are historical and must not be used to reopen sales.

Tradely sells two independent offers through Stripe-hosted Checkout:

- **Tradely Membership** is a USD 69.00/month recurring subscription. An active
  or trialing subscription containing `STRIPE_MEMBERSHIP_PRICE_ID` grants member
  access and carries the `tradingflow_membership_1_month` partner-benefit
  metadata for separate TradingFlow fulfillment.
- **Evidence-Led Options Research — Lifetime Course Pass** is a one-time
  payment. A completed, paid Checkout Session containing
  `STRIPE_COURSE_PASS_PRICE_ID` grants permanent access to the current course
  and its revisions. Future distinct courses are excluded.

Stripe remains payment, refund, and dispute truth. `app_user` stores the
verified Course Pass entitlement needed for low-latency lesson access; PostHog
checkout events remain directional product telemetry and never revenue truth.

## Configuration

```text
STRIPE_API_KEY=<test or production restricted key>
STRIPE_ACCOUNT_ID=acct_...
STRIPE_MEMBERSHIP_PRICE_ID=price_...
STRIPE_COURSE_PASS_PRICE_ID=price_...
LIFETIME_CHECKOUT_ENABLED=true
```

Tradely reuses Stripe account `acct_1LZx3GFrxuhJplqI` by product decision. Use
separate test and production Products, Prices, and keys within that account.
Prefer a restricted API key with only the Customer, Product/Price read,
Subscription read, Checkout Session, and Customer Portal permissions required
by the application. Because branding, customers, reporting, and statement
descriptors are account-scoped, changes can affect every product on this shared
account.

Production and non-production must use distinct Neon Auth instances and Neon
branches/databases. `app_user` stores one Stripe Customer reference, and Stripe
test and live Customers are different objects even when their IDs have the same
shape. Sharing one learner row across key modes can replace or strand the
Customer mapping, so environment isolation is a billing invariant rather than
an optional deployment preference.

`LIFETIME_CHECKOUT_ENABLED` controls only the creation and display of new
one-time purchases. Verification, restore, and previously granted access must
continue working when it is false.

Local test checkout and production checkout are enabled as of 2026-09-09.
Keep the local `apps/web/.env` on Stripe test mode and the separate test database.
Changing the production flag requires a new deployment before it affects the
live page; setting it back to `false` and redeploying remains the rollback.

Preview Checkout sessions return to the current Vercel deployment using the
platform-provided `VERCEL_URL`. Production and local callbacks continue to use
the configured `APP_URL`; Preview rejects any callback host outside
`*.vercel.app`.

## Billing preflight

Run the read-only preflight before accepting a test result, deploying disabled
production code, or enabling production Checkout:

```text
pnpm billing:preflight -- \
  --environment test \
  --stage acceptance \
  --checkout-session-id cs_test_...
```

The preflight retrieves the configured Stripe account, both exact Prices and
Products, and the supplied Checkout Session. It verifies account ID, key mode,
canonical amounts, currency, interval, Product names and metadata, feature-flag
posture, APP_URL, Session Price, and captured Checkout display name without
printing the API key.

Production supports two separate gates:

```text
--environment production --stage deploy-disabled
--environment production --stage launch --checkout-session-id cs_live_...
```

Production checks require injected configuration, a restricted live key, live
Prices, the canonical Tradely origin, an activated account, and the appropriate
disabled or enabled flag. Launch additionally requires a live-mode Session
proof. Creating or paying a live Session remains a separately approved
operation; the preflight itself is read-only.

## Fulfillment invariant

The browser query string is never proof of purchase. The server retrieves the
Checkout Session and grants access only when all of these conditions hold:

1. Session mode is `payment`, status is `complete`, and payment status is `paid`.
2. Session Customer matches the signed-in user's stored Stripe Customer.
3. `client_reference_id` matches the signed-in Neon Auth user.
4. A line item contains the exact Course Pass Price ID.
5. Session metadata contains the exact Course Pass entitlement code.

The unique Checkout Session column makes repeated return callbacks idempotent.

## Restore purchase

If payment succeeded but the browser never returned, a signed-in learner can
run **Restore purchase**. The server paginates through Checkout Sessions for
that Stripe Customer and applies the same verification contract. No
browser-supplied Customer or Price ID is accepted. Recovery remains available
when new Course Pass sales are disabled.

## Refunds and disputes

There is no Stripe webhook in the current minimal-table architecture. A refund
or dispute therefore requires two operator actions:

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
cannot reactivate a refunded purchase. A later new paid Session can establish a
new grant. That revocation state also advances the Checkout idempotency
generation, so the next purchase cannot reuse the completed revoked Session.

## Test-mode acceptance matrix

- Membership checkout creates a subscription Session with the membership Price.
- Course Pass checkout creates a payment Session with the Course Pass Price.
- Wrong user, Customer, Price, entitlement metadata, incomplete Session, and
  unpaid Session never grant access.
- Repeating a verified callback remains successful without duplicating state.
- Restore purchase repairs a missed callback.
- Course Pass access works when Stripe subscription lookup is unavailable.
- Existing membership, preview, and manual-grant behavior remains unchanged.
- Disabling new checkout keeps existing Course Pass access active.

### Recorded acceptance evidence

On 2026-08-31, Vercel Preview deployment
`dpl_C1pbLcYKvB6w2LFgN2VuuT3EHmVg` completed the Course Pass flow with
Stripe's documented interactive test card:

- Stripe reported `livemode=false`, `mode=payment`, `status=complete`,
  `payment_status=paid`, and a succeeded PaymentIntent for USD 49.00.
- The Session contained exactly one line item with the configured Course Pass
  Price and returned to the deployment-specific Preview origin.
- The clean `/pricing` route showed **Lifetime access active** without Checkout
  query parameters, proving the entitlement persisted beyond the return page.
- Every paid lesson rendered as **Unlocked**, including its video, written
  lesson, TradingFlow practice link, and completion action.
- Production aliases were not promoted and production Course Pass checkout
  remained disabled.

This is test-environment acceptance evidence, not production payment proof.

Preview deployment `dpl_VTykmaZiwdjaj6H1PScL99QZBP2U` then verified the
shared Checkout branding contract. A fresh unpaid Session captured
`branding_settings.display_name=Tradely.ai`, used the exact Course Pass Price,
and passed the automated test preflight. Initial browser evidence still showed
`TradingMap AI` in the tab title and Link copy because those surfaces inherited
the account-level public name. After the user selected account reuse, the
account public name, website, owl icon, brand colors, and statement descriptors
were changed to Tradely. A final unpaid Session rendered `Tradely.ai` in its tab
title, header, and Link copy. Both proof Sessions were cancelled and granted no
access. These shared-account settings can affect every product on the account.

## Production gate

### 2026-09-09 activation

The owner authorized enabling lifetime checkout locally and in production.
The offer remains USD 49.00 once for this course and its revisions, alongside
USD 69.00/month membership. The membership includes one month of TradingFlow
membership, redeemed and fulfilled separately by the TradingFlow partner.
Future distinct courses are excluded from the pass.

- Local `apps/web/.env` already had the flag enabled. The running pricing page
  displayed both offers; the test database schema and all 32 test preflight
  checks passed with a fresh unpaid Checkout Session, which was expired.
- Vercel Production now has `LIFETIME_CHECKOUT_ENABLED=true`. Production's
  sensitive Stripe key stayed inside Vercel during verification.
- The initial production preflight found one mismatch: the live Product was
  named `Lifetime Course Pass`. Its name was corrected to the canonical
  `Evidence-Led Options Research — Lifetime Course Pass`. The existing
  USD 49.00 Price, IDs, and entitlement metadata were retained.
- All 32 production launch checks passed in verification deployment
  `dpl_CsESwL3vB8wR2MYRBixoHbu1L9Vc`. The Course Pass database columns were
  present, and the production database branch differed from local test.
  The live-mode probe Session had USD 49.00, Tradely.ai branding, and
  `payment_status=unpaid`; it was expired without a charge or entitlement grant.
- The final release `dpl_M2PkaTRbij55NXDoCa9Yysd3wYdV` reused the source of the
  previously live deployment `dpl_5vY9u1wFhynbGN7gp5zfgUY4EUVU`, keeping unrelated
  local edits out of production. Its build explicitly used that source's
  recorded revision `4106599121b22f407d687df6e640700056e4a8d6` for
  `VITE_APP_RELEASE`; 113 PostHog symbol chunks uploaded successfully.
- The temporary server-only launch-probe configuration was removed before the
  final build. The Vercel project's default build-command setting remains
  unchanged. Candidate pricing verified both amounts and the lifetime purchase
  link before the deployment was promoted to production.
- After promotion, `https://www.tradely.ai/pricing` served the final deployment
  and displayed USD 49.00 one-time beside the membership offer. The lifetime purchase
  link opened sign-in with `/pricing` retained as the return destination. The
  immediate deployment-scoped error-log scan returned zero records.
- Forty-three focused billing/access tests passed. This activation verifies
  live checkout creation and pricing, not a completed live payment or refund.

Before enabling production Checkout:

1. Confirm Product names, prices, refund terms, and Course Pass scope.
2. Confirm the reused Stripe account ID, public business name, owl icon,
   black/yellow colors, and statement descriptors remain Tradely-specific. This
   shared-account decision applies those customer-facing settings to all
   products using the account.
3. Confirm applicable sales-tax or VAT registrations. Do not assume enabling
   Stripe Tax creates a registration.
4. Install production Price IDs and a sensitive, least-privilege Vercel key.
5. Apply the versioned database migration before deploying application code.
6. Run the `deploy-disabled` billing preflight.
7. Deploy with `LIFETIME_CHECKOUT_ENABLED=false` and smoke-test membership.
8. Run the `launch` billing preflight against an approved unpaid Session proof.
9. Enable Course Pass checkout only after a real production verification plan
   is approved. Never create an unapproved real charge for testing.

Rollback is `LIFETIME_CHECKOUT_ENABLED=false`. Do not delete the Product/Price,
clear entitlement columns, or revoke existing purchasers during rollback.

## Optional coaching pilot

The AI coaching pilot uses current course access and a separate server-side invited cohort. Free-access users can start one complete two-round coaching session per UTC day; full-course users can start three. No new Stripe product or price is created. These are temporary pilot allowances and do not extend the Lifetime Course Pass into a promise of unlimited lifetime AI. Existing reservations may finish after the daily admission reset, subject to current access and the global service switch. See [AI-COACH.md](AI-COACH.md).
