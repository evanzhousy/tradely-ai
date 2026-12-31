# Tradely architecture

What exists on `main` today. Sections about paid lessons, saved progress and AI coaching were removed
on 2026-12-25; read them with `git show 4a44bcf:docs/ARCHITECTURE.md`. The rules that must not break
are in the [operational rules](../wiki/ops-domain-invariant.md).

## Product boundary

Tradely owns its identity, billing, database, media, and customer relationship. The course teaches
platform-agnostic market concepts. TradingFlow is an external partnered practice tool. Outbound links
contain only course-level UTM attribution, never Neon Auth IDs, Stripe IDs, progress, or other
personal data.

## Persistent model

The schema in `packages/db/src/schema/index.ts` defines five PostgreSQL tables:

- `app_user`: Neon Auth user ID, optional Stripe Customer ID, a past Course Pass grant with its Stripe
  Checkout Session, and narrow manual access overrides, such as the tools reviewer role.
- `mcp_credit_account`: the connector credits an account was given and has used, and the cached date
  Tradely Pro is paid until. It holds counts, never what was asked.
- `tradely_post`: one row per public post. Collectors outside this repository write it; the website
  and the connector read it.
- `tradely_post_translation`: a post's AI translation into one of the site's languages, with a hash of the
  words it was made from. The website writes and reads it; the connector does not use it.
- `tool_submission`: submissions to the tools directory and their review and payment state.

Migration `0008_stateless_learning` drops the older learning and coaching tables. What production has
applied differs from this folder: see
[Open conflicts](../wiki/ops-domain-invariant.md#open-conflicts) before running a migration there.

## Access

- **Website and lessons.** Open to everyone. Reading them consults no identity, grant or Stripe state.
- **Connector.** Every `/mcp` request needs a token from Neon Auth. Trader data uses credits. See
  [AUTH.md](AUTH.md#assistants-signing-in-to-the-connector) and [BILLING.md](BILLING.md).
- **Tools review.** `/tools/review` needs `tools-review` in `app_user.access_overrides.features`.
- **Past purchases.** `/pricing` keeps restore and billing management for people who bought a Course
  Pass or a Membership.

## Trader posts

`server/options-traders-store.server.ts` (under `apps/web/src/`) keeps a snapshot of recent posts and
the last good copy, so a failed or suspiciously small read never replaces good data. Older posts,
longer connector periods and paged searches query Neon directly. The home page (`/`) ranks the people
behind the last week of all three sources from that snapshot (`features/options-traders/home-model.ts`).
Each source keeps its own feed page: `/options-traders/x`, `/options-traders/youtube` and
`/options-traders/reddit`.

The snapshot and each language's translations sit in Vercel's Runtime Cache, which bills every 8 KB
written. `server/changed-parts-cache.server.ts` keeps each as one part per day of posts, a few parts for
the rest, and an index that names them. A refresh writes the index and only the parts whose content
changed. The index is written last, so a reader never sees half a save, and an older read never replaces
a newer one. Parts last 14 days; an unchanged one is written again after 7, so it never expires while in
use. An instance that can't find a part notes it in the cache, and the next save, on any instance, writes
that part again. Until then a translation never comes from an older copy of a changed day: an instance
whose own copy is as new as the cache's keeps it, and any other reads the translations from Neon.
If Neon fails too, the missing days show originals and the next visit checks again.

When a collector finishes, it calls `POST /api/options-traders/collected`; the site translates the new posts
and then reads the store, so they usually appear in both languages. An hourly Vercel schedule
(`apps/web/vercel.json`) calls `POST /api/options-traders/translate` for posts that call missed and for older
ones; a visit never starts a translation. `server/post-translations.server.ts` translates new posts of the
last 30 days into the site's other language: all of an X post, the title of a Reddit post or video. Claude
Haiku does it through Vercel's AI Gateway, up to 200 posts a run, newest first. Production does this by
default; `TRANSLATE_POSTS` turns it on or off. Cards show the translation first with "Show original". If the
table, the gateway or one translation is missing, readers see the original.

## Learning

The syllabus is `apps/web/src/content/syllabus.ts`; `course.ts` adds existing IDs and media metadata.
Bilingual explanations, worked examples, synthetic cases and answer keys live in server-only
`content/units/*.server.ts` modules.

Practice is stateless. `server/preview-learning.server.ts` replays the actions the browser sends on
each request, grades them and returns the result. It never trusts a client result and writes nothing.
A case that has been replaced answers `retired`, so the learner restarts with the current one. The
browser remembers only the learner's place and player settings.

## Media

Lesson media lives in the private Tradely Cloudflare R2 bucket, through its S3-compatible API. Test
and production use the same bucket and credentials on purpose, and the credentials stay on the server.
The server returns 30-minute presigned URLs for the exact video and caption objects. Without object
storage, a local Node host serves the files itself through signed, short-lived Tradely addresses with
byte-range support.

A lesson's media is served only while it has `mediaCurrent: true`. The lesson's `mediaDelivery` value
decides between signed and public addresses; price plays no part. Posters are public.

The Git and media boundary for operators is in
[`ops/human/ops-engineer-instruction.md`](../ops/human/ops-engineer-instruction.md).

## Failure behavior

- No Neon Auth configuration: the website and lessons work; sign-in is unavailable, and the connector
  answers without accounts or metering. Production builds stop without it.
- No database or a failed read: trader pages show the last good copy or an honest notice, never
  invented rows. Lessons and practice work.
- Stripe lookup failure: billing state is reported as unavailable, not as unpaid, and the last known
  Pro date stands.
- Media failure: the written lesson stays available and the page says that video could not be issued.
