# Operational rules

Rules that must stay true whatever else changes. Each was confirmed in the code on GitHub `main` at
`4a44bcf` (2026-12-25), or in the contract linked as its evidence. **Live** marks those also seen in
production between 2026-12-23 and that day.

How to use this page: read the section you are about to touch. If a change breaks a rule on purpose,
get the owner's decision first, then update the rule, its evidence and its check in the same change.
If code and this page disagree, trust neither: report it under [Open conflicts](#open-conflicts).

Paths starting with `server/`, `domain/`, `content/`, `analytics/`, `features/`, `auth/` or `seo/`
are under `apps/web/src/`. The repository has no unit tests, so every check is a command or a manual step.

## Trader posts

| ID | Rule | Evidence | Check |
| --- | --- | --- | --- |
| P1 | Neon `tradely_post` is the only store collectors write and the site reads. Notion is a read-only backup | `packages/db/src/schema/index.ts`; `postsStore()` in `server/options-traders-store.server.ts` | `TRADELY_POSTS_STORE` is unset or `neon` in production |
| P2 | One row per post, keyed `x:<id>`, `reddit:<id>` or `youtube:<id>`, written by upsert. **Live** | Schema comment on `tradelyPost` | Compare `source` with the prefix of `post_id`, grouped: three pairs only |
| P3 | Topics are `Fundamentals`, `Technicals`, `Options Flow`. Bias is `Bullish`, `Bearish`, `Neutral`, `Mixed` or empty. **Live** | Same schema; `server/tradely-posts.server.ts` | Select the distinct values of both columns |
| P4 | Full text is stored for X only. Reddit and YouTube leave `text` empty. **Live** | Schema comment on `text` | Count rows with `source <> 'X'` and `text <> ''`: 0 |
| P5 | `hidden` keeps a row off every surface | `hidden` filters in `server/*.server.ts` | Any new query on `tradely_post` filters `hidden = false` |
| P6 | A failed or suspiciously small read never replaces good data. The page keeps the last good copy and says so. With no copy at all, every trader page, ticker pages included, answers 503 | `MIN_X_POSTS` and the header comment in `server/options-traders-store.server.ts` | Break `DATABASE_URL` locally: an honest notice, status 503 on `/` and `/tickers/NVDA`, no invented rows |
| P14 | A refresh writes only the days of posts and translations that changed, plus a small index, because the Runtime Cache bills every 8 KB written. The index is written last, and an older read never replaces a newer one | `server/changed-parts-cache.server.ts`; `toParts()` in `server/options-traders-store.server.ts` | Refresh twice with no new posts: the log says `wrote 0 of` for the snapshot and each language |
| P7 | The X feed opens on the 24 hours ending at the newest post, newest first. Older posts load by themselves as the reader nears the end, back to 90 days; ordered by views, each page waits for "Show older posts", because it reorders what is on screen. Reddit and YouTube show their list, at most 200, 20 at a time the same way | `useNearEnd()` in `features/options-traders/use-near-end.ts`; `LATEST_HOURS` in `features/options-traders/model.ts`; `OLDER_MAX_DAYS` in `feed-model.ts` | Open `/options-traders/x` and scroll to the end |
| P8 | Every post links to its original. The connector's answers state the dates covered and that they are not advice | `coverageOf()` and the tool texts in `server/mcp.server.ts` | Call a trader tool: links, dates and the notice are present |
| P9 | The Reddit and YouTube feed pages stay out of search until the owner decides otherwise | `index: false` entries in `seo/pages.ts` | View source: `noindex, follow` |
| P10 | TradingView's free widgets show US stocks 15 minutes late; only crypto and brokers' index prices stream in real time. Never call a stock price there live, and keep TradingView's credit line. Ask its tags for a US listing (`NASDAQ:NVDA`), never a bare name: bare `SPX` draws a German listing of SpaceX | `components/market-tape.tsx`; `components/tradingview-tag.tsx`; TradingView's [widget data FAQ](https://www.tradingview.com/widget-docs/faq/data/) | Open `/`: delayed quotes in the tape carry a "D" and its credit line shows |
| P11 | The home page never compares reach across sources. Views on X, views on YouTube and upvotes on Reddit are ranked inside their own source, and "All" takes the sources in turn. It covers the 7 days ending at the newest post, lists people with 3 posts on X or 2 on YouTube or Reddit, and says that reach is attention, not accuracy | `features/options-traders/home-model.ts` | Open `/`: the first three rows are number 1 of X, YouTube and Reddit |
| P12 | The browser loads every source picture from Tradely, never from X, Reddit or YouTube. The routes serve only posts and videos Tradely lists, from the sources' own image hosts. A post without a picture shows none, and a video is never embedded or played on Tradely | `server/options-traders-avatar.server.ts`; `media_url` on `tradelyPost` | Open `/`: pictures come from `/api/options-traders/`; an unlisted id answers 404 |
| P13 | A post in another language shows its AI translation into the reader's language first, says so, and keeps the original one click away. Each post is translated once: when its collector reports it saved, or by the hourly job if that was missed. A visit never starts a translation. A collector's report needs no secret and starts work only when Neon holds posts newer than the last read. A translation counts only while the post's words are unchanged, and without one the original shows. A post the model returns unchanged, answers or leaves in its own language is asked for once more, or up to three times more into English when it is saved as another language, and such an answer is never saved; one that is only tickers or names stays as written. Only production pays for new translations | `server/post-translations.server.ts`; `collectedResponse()` and `translateResponse()` in `server/options-traders-store.server.ts`; `server/translate-post.server.ts`; `server/translation-check.ts`; `apps/web/vercel.json`; `features/options-traders/translated-text.tsx` | Open `/options-traders/x` in 中文: a translated card says "由 AI 从英语翻译" and "显示原文" brings the original back |

## Connector, credits and Pro

| ID | Rule | Evidence | Check |
| --- | --- | --- | --- |
| C1 | People sign in when they connect. Every `/mcp` request without a valid token gets HTTP 401 with a `WWW-Authenticate` header. Only a local setup without Neon Auth is open, and it meters nothing. **Live** | `handleMcpRequest()` in `server/mcp.server.ts`; `signInRequired()` in `server/mcp-auth.server.ts` | Send `initialize` to `/mcp` with no token: 401 |
| C2 | One credit is one answered trader-data request. A failed or empty request gives its credit back. The daily preview, lessons and plans use none | `metered()` in `server/mcp.server.ts` | Ask for an unknown ticker: the balance does not change |
| C3 | Prices and allowances have one source, `domain/mcp-plans.ts`. Never retype the numbers elsewhere | That file's header comment | Search for the price before adding copy |
| C4 | A subscription grants Pro only when it is active or trialing and carries `tradely_offer = mcp_pro` | `subscriptionGrantsPro()` in `domain/mcp-plans.ts` | Test-mode checkout, then `/pricing` |
| C5 | Tokens count only if issued by this environment's Neon Auth for this site's `/mcp` address | `accountFromRequest()` in `server/mcp-auth.server.ts` | `/.well-known/oauth-protected-resource/mcp` names the right resource. **Live** |
| C6 | The lesson view must work in an assistant's sandbox: no form submits, no other origins, no `eval` | [SDE runbook](../ops/agent/team/sde.md#hazards-you-must-know) | The strict host in the [QA runbook](../ops/agent/team/qa.md#environments) |
| C7 | One credit covers a post search and its next pages, up to `postsPerCredit` posts. A page cursor is signed for one account and one search and lasts a day, so it cannot start another search | `server/mcp-cursor.server.ts`; `get_trader_posts` in `server/mcp.server.ts` | Ask for the next page: it says no credit was used. Change a character of the cursor: refused |
| C8 | Free and Pro allowances both start again on the first of the month (UTC) and nothing carries over. Pro credits are used before free ones | `balanceOf()` and `takeCredit()` in `server/mcp-credits.server.ts` | `show_plans` gives the balance and the reset date |
| C9 | The connector's one in-chat page is the lesson view. It holds no prices or plans, and stays under 2 MB counted once for each tool that opens it: Claude's directory rejected the December 24, 2026 edit over in-chat pages. Plans are plain text with a link | `show_plans` in `server/mcp.server.ts`; `mcp-app/main.tsx` | After a build, `mcp-app/dist/index.html` is under 2 MB and contains no "Billing period" |

## Money

| ID | Rule | Evidence | Check |
| --- | --- | --- | --- |
| M1 | Stripe is the truth for payment. A return address or an analytics event never proves one | `proPaidUntil()` in `server/mcp-billing.server.ts`; `settlePayment()` in `server/tools.server.ts` | Open the success address without paying: nothing is granted |
| M2 | There are no webhooks. State updates only when the server asks Stripe, so a paid tool review can still show as unpaid | Same functions | Open `/tools/submit` or `/tools/review` to refresh it |
| M3 | Two things are on sale: Tradely Pro and the faster tool review. Course Pass and Membership sales are permanently retired, whatever old flags say | `sales_retired` in `server/billing.server.ts`; `BILLING_CONTRACT` in `domain/billing.ts` | `/pricing` offers neither |
| M4 | Buyers of retired offers keep restore and billing management | `server/billing.server.ts` | `/pricing` signed in as a past buyer |
| M5 | Test and live Stripe never share a database branch | [AUTH.md](../docs/AUTH.md) | Compare the environment's key mode with its Neon branch |

## Tools directory

| ID | Rule | Evidence | Check |
| --- | --- | --- | --- |
| T1 | Listings are in name order. Payment never changes it | `allTools()` in `server/tools.server.ts` | Open `/tools` |
| T2 | Every submission is reviewed by a person who has `tools-review` in `access_overrides.features` | `requireReviewer()` in `server/tools.server.ts` | Open `/tools/review` with another account: refused |
| T3 | The paid review buys speed only. A rejected one is refunded before the rejection is saved | `decideToolImpl()` in `server/tools.server.ts` | Test-mode rejection of a paid submission |
| T4 | A paid review is labelled, and its link is marked `sponsored` | `linkRel()` in `features/tools/tool-page.tsx` | Inspect the link on such a page |
| T5 | "Not confirmed" means the vendor's pages did not say. Never turn it into "no", and change `CHECKED` only after rechecking every listing | `domain/tools.ts`; `content/tools.server.ts` | Review the diff |

## Learning

| ID | Rule | Evidence | Check |
| --- | --- | --- | --- |
| L1 | Every lesson and exercise is free, with no account | `server/lesson.server.ts` has no access check | Open a lesson signed out |
| L2 | Learning is stateless. Practice is graded per request from the browser's actions, and the server saves nothing. The browser keeps only the learner's place and player settings | `server/preview-learning.server.ts`; migration `0008_stateless_learning` | Practise signed in: no database row is written |
| L3 | The server never trusts a result sent by the browser, and the answer keys of graded cases stay in `*.server.ts` files | Same file; `content/units/` | Search the client bundle for an answer key |
| L4 | English and Simplified Chinese change together | `apps/web/scripts/check-i18n.ts` | `pnpm -C apps/web check-i18n` |
| L5 | Lesson counts come from the syllabus, not from prose | `content/syllabus.ts` | `pnpm -C apps/web check-concepts` prints the count |

## Identity, privacy and media

| ID | Rule | Evidence | Check |
| --- | --- | --- | --- |
| I1 | Identity comes from the verified server session, never from an ID in a request | `server/auth.server.ts`; [AUTH.md](../docs/AUTH.md) | Code review of each new server function |
| I2 | Auth POST requests from another origin are rejected | `auth/neon.server.ts` | Send one with a foreign `Origin`: 403 |
| I3 | Before consent, the only analytics signal is one anonymous, cookieless page view. Everything else needs an explicit yes | `analytics/route-analytics.tsx`; `analytics/client.ts` | Fresh browser, network tab, before choosing |
| I4 | Anonymous page views and consented visitors are separate streams. Never add them together | `visit_count = "anonymous"` in `analytics/client.ts` | Every traffic report shows them apart |
| I5 | Only events declared in `analytics/events.ts` are sent, without personal data or learner text | `analytics/events.ts`; `analytics/redaction.ts` | Review the diff |
| I6 | Lesson media stays private in R2, every file is in the manifest, and media not marked current is withheld | `scripts/media-manifest.json`; `server/media.server.ts` | `pnpm media:assert` |
| I7 | Nothing is shared with TradingFlow except non-personal link attribution | [ARCHITECTURE.md](../docs/ARCHITECTURE.md) | Inspect the parameters of outbound links |

## Release

| ID | Rule | Evidence | Check |
| --- | --- | --- | --- |
| R1 | A push to `main` deploys production. Push, deploy or change an outside service only when the owner asks | [AGENTS.md](../AGENTS.md) | Before pushing, name the commit |
| R2 | Production builds stop when Neon Auth, PostHog or source-map settings are missing | `apps/web/vite.config.ts` | Never bypass the error; fix the setting |
| R3 | Preview deployments are never indexed and never use the production database | `seo/pages.ts`; [AUTH.md](../docs/AUTH.md) | View source on a preview: `noindex` |
| R4 | Check what production has applied before running migrations there (see conflict 1) | `packages/db/src/migrations/` | Compare Drizzle's journal table with the folder |

## Open conflicts

These need an owner decision or a separate change. Do not settle them by guessing.

1. **Production migrations.** On 2026-12-25 production's Drizzle journal held 4 entries while the
   repository had 13 migrations. Later tables and columns were created directly, `0013`'s picture
   columns and `0014`'s translations table included (2026-12-27). `lesson_progress` and
   `lesson_attempt` still exist there, although migration `0008` drops them. So `pnpm db:migrate` on
   production would try to replay old migrations, including that drop. Do not run it there until the
   journal is reconciled.
2. **Acceptance cases.** The [E2E test cases](../ops/agent/e2e-testing/e2e-test-cases.md) cover the
   feed, connector, Pro and tools directory since 2026-12-25, but nobody has run those cases yet. The
   older groups still need a rewrite; the page's opening note lists the retired ones.
