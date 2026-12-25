# Tradely authentication

Tradely uses Neon's Managed Better Auth with Google OAuth and email verification
codes. Both choices sign in returning learners or create a verified account.
Google OAuth credentials are configured in Neon, never in the browser bundle.
Only verified email identities can access identity-dependent server functions.

## Ownership and request flow

The `@neondatabase/auth` SDK is pinned to `0.5.0-beta`. Its framework-independent
server toolkit is adapted to TanStack Start in `apps/web/src/auth/neon.server.ts`.
The application does not implement session cryptography.

```mermaid
flowchart LR
    Browser -->|Same-origin /api/auth/*|Proxy[Tradely auth proxy]
    Proxy --> Neon[Managed Better Auth]
    Neon --> Google[Google sign-in]
    Google --> Neon
    Neon -->|OAuth verifier|Callback[Tradely /auth/callback]
    Callback -->|SDK challenge exchange|Neon
    Callback -->|Session cookies and clean return URL|Browser
    Browser -->|HttpOnly session cookie|Server[Tradely server function]
    Server -->|Verified session|Neon
    Server --> Data[Billing, credits and tool submissions]
```

- Browser auth API calls go through `/api/auth/*`. OAuth redirects also visit
  Google and Neon to complete the provider handshake.
- Google sign-in sends existing-user, new-user, and error callbacks to the
  same-origin `/auth/callback` endpoint. It uses the SDK's
  `processAuthMiddleware` to validate the browser challenge and exchange the
  verifier before rendering any page. The redirect preserves every SDK session
  and challenge-cleanup cookie. Only sanitized application paths are accepted
  as `returnTo`; cancellation and failure show a fixed retry message.
- Callback responses are `private, no-store` with `Referrer-Policy: no-referrer`.
  OAuth verifiers and provider errors are stripped before page rendering and
  analytics initialization.
- The SDK filters cookies, signs its session-data cache, and rewrites cookies
  with `Secure`, `HttpOnly` where emitted by Neon, and `SameSite=Lax`. Lax keeps
  sign-in available on top-level returns from Stripe and email clients.
- The server rejects auth POST requests whose Origin is not the request's own
  origin, and rejects cross-site fetches before contacting Neon.
- User identity comes from the verified server session, never a submitted ID.
  Anonymous requests do not contact the auth upstream. Authentication outages
  fail closed. The signed session-data cache has a 60-second lifetime.
- Billing and access remain application-owned. Neither a valid login nor a
  client-rendered page grants Tradely Pro. Stripe Customers and Checkout
  metadata reference `user_id` / `tradely_user_id`.
- The app uses server-side Drizzle queries; it does not enable direct browser
  access to the database or change the database's RLS policy.

## Environment configuration

Use the two original branches in Neon project `winter-fire-23212462`:

| Neon branch | Branch ID | Application environment |
| --- | --- | --- |
| `production` (default) | `br-young-night-afo4dv8d` | Vercel Production |
| `test` | `br-muddy-credit-afua0u9c` | Vercel Preview and local development |

Each branch contains both Managed Better Auth's `neon_auth` schema and the
application's `public` tables.
Separate branches for authentication are unnecessary. Enable and verify Auth
on the branch itself; an empty `neon_auth` schema alone does not establish a
working Auth integration. Never connect Preview to the production
database or Stripe live credentials. Preview checkout remains disabled until
dedicated Stripe test credentials are set.

Set these per Vercel environment:

| Variable | Purpose |
| --- | --- |
| `VITE_AUTH_ENABLED=true` | Expose the sign-in interface |
| `NEON_AUTH_BASE_URL` | The branch's Auth URL, ending in `/neondb/auth` for the default database |
| `NEON_AUTH_COOKIE_SECRET` | An independently generated random secret of at least 32 characters |
| `DATABASE_URL` | The matching branch's database connection string |

Set the cookie secret as a sensitive Vercel variable. Never commit it. Local
`.env` values use the `test` branch; production builds reject missing
authentication configuration. `VITE_AUTH_ENABLED=false` is a local public-preview
mode, and hides account controls.

In Neon Auth configuration:

1. Enable the email OTP plugin with six-digit codes and sign-up enabled.
2. Require email verification and enable verification emails on both sign-up
   and sign-in. Hosted returning-user OTP delivery was verified with both
   settings enabled. The application independently rejects unverified
   identities on every identity-dependent server call.
3. Configure a custom SMTP sender for production email delivery. Neon's shared
   sender is for development/testing and is rate-limited.
4. Allow only the applicable origins. Production requires `https://tradely.ai`
   and `https://www.tradely.ai`; preview origins belong to Preview's branch.
5. Disable localhost access on `production`. Allow it on `test`.
6. Set the user-facing application name to Tradely.

See [Neon production configuration](https://neon.com/docs/auth/production-checklist)
and the SDK's `BUILDING-AN-ADAPTER.md`. Managed Better Auth is currently beta;
review the SDK changelog before upgrading the pinned server toolkit.

## Assistants signing in to the connector

`/mcp` needs an account for every request, so people sign in when they connect. Lessons, the plans and
`get_daily_preview` then use no credits. A request without a valid token gets a 401 that points to
`/.well-known/oauth-protected-resource/mcp`, and the assistant then signs the user in
through the Neon Auth OAuth server. On the production branch that server must be enabled with login
page `https://www.tradely.ai/connect/authorize`, consent page `https://www.tradely.ai/connect/consent`
and MCP resource `https://www.tradely.ai/mcp`. Tokens are checked for issuer and audience in
`apps/web/src/server/mcp-auth.server.ts`.

## Google OAuth configuration

Google's shared testing provider is enabled on both `production` and `test`,
so Google's consent screen names Neon, not Tradely. Showing Tradely needs custom
Google OAuth clients and consent-screen branding in Google Cloud.

For custom clients, use the **Web application** client type and register the
matching provider redirect URI:

| Neon branch | Google authorized redirect URI |
| --- | --- |
| `production` | `https://ep-quiet-rain-afp8bmfg.neonauth.c-2.us-west-2.aws.neon.tech/neondb/auth/callback/google` |
| `test` | `https://ep-wandering-field-afm7brbp.neonauth.c-2.us-west-2.aws.neon.tech/neondb/auth/callback/google` |

These are Google's callbacks to Neon. The application's `/auth/callback` is the
subsequent return from Neon to Tradely. Keep application origins in the matching
Neon branch's trusted domains. Enter each Client ID and Client Secret in that
branch's Auth configuration; no additional Vercel Google secret is needed.

See [Neon's OAuth setup guide](https://neon.com/docs/auth/guides/setup-oauth).
The button uses Google's official
[G asset](https://developers.google.com/static/identity/images/g-logo.png),
served locally as `/google-g.png`.

## Release checks

The repository has no unit tests. Run `pnpm check-types`, `pnpm check` and `pnpm build` under Node 24,
then verify in a real browser against the configured Preview Neon branch:

- Email code delivery, invalid and expired codes, resend cooldown, and a successful code that returns
  to the page the person came from.
- Google sign-in, a cancelled Google sign-in, and a return address on another site, which is ignored.
- The session survives a reload and a return from checkout. Logout removes account details.
- A new account has no Pro. Restoring a past purchase requires the exact Customer, Checkout Session,
  configured Price and entitlement.
- An auth POST from another origin gets a 403.
- Auth responses are never cached by intermediaries. Email addresses, codes, cookies and upstream
  errors do not enter analytics.

A successful build is not proof of email delivery or live authentication.

## Manual Vercel releases

Git-triggered builds receive `VERCEL_GIT_COMMIT_SHA`. CLI releases must supply
the release identifier explicitly for the existing PostHog build gate and
matching runtime diagnostics. Run from the isolated, committed release checkout:

```bash
release="$(git rev-parse HEAD)"
vercel deploy --prod --build-env "VITE_APP_RELEASE=$release" --env "VITE_APP_RELEASE=$release"
```

Use a new production build with Production environment variables. Promoting a
Preview build would retain its Preview database and authentication configuration.

## Earlier rollouts

The September 2026 cutover, branch consolidation and Google sign-in release records, and the one-time
prelaunch database reset, are in Git: `git show 4a44bcf:docs/AUTH.md`.
