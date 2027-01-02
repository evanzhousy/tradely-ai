# Cloud development

Coding and checks run in a Claude Code cloud container by default, not on the owner's Mac. Use this
page to set one up. [`AGENTS.md`](../../AGENTS.md) overrides it.

## Before you start

- Work only in the container: no Remote Control, dev server, build or test browser on the Mac. If a
  check truly needs the Mac, name it, say why, and ask the owner first.
- The container's disk is temporary, so push finished work to your own branch and open a pull
  request. A push to `main` deploys, so it stays with the owner's instructions.
- Keep evidence outside the repository, in the folder the project gives you for files.

## Code checks

Cloud containers start on Node 22, and the repository needs 24:

```bash
export PATH="$(dirname "$(npx -y -p node@24 which node)"):$PATH"
HUSKY=0 pnpm install --frozen-lockfile
pnpm check-types
pnpm check
pnpm build
```

Add `pnpm -C apps/web check-i18n`, `check-concepts`, `check-titles` or `check-translation` when the
change touches them. Don't start several `npx pnpm` commands at once: they overwrite each other's
download and fail with errors that look like real ones.

## Run the site with posts

```bash
bash scripts/cloud-dev/start.sh 8250
```

It creates a throwaway Postgres in the container, applies the repository's migrations, copies in the
posts that `www.tradely.ai` already shows publicly, and starts the dev server. It uses no production
credential and cannot write to production. Stopping it stops the database too. Then check the pages
with the container's own Playwright and Chromium.

The public copy has no avatars, pictures, translations or YouTube channel ids, so the trader list is
shorter than on the live site.

## What the cloud cannot check

| Check | Why | Instead |
| --- | --- | --- |
| Sign-in, saved accounts | No Neon Auth keys | Needs a test branch and its keys |
| Checkout and refunds | No Stripe test keys | Needs test-mode keys |
| Private lesson media | No R2 keys | `pnpm media:assert` covers the manifest |
| The lesson view inside real Claude | Needs the owner's claude.ai sign-in | The owner, after a deploy |
| The `@Browser` acceptance runs | That browser isn't in the container | Report a Playwright check as such, not as a runbook pass |

Ask the owner for missing test keys; never ask for production ones, and never copy the Mac's `.env`.

## What stays on the Mac

The X collector and the Gemini app's schedules run there. Development work does not start, stop,
edit or reschedule them.
