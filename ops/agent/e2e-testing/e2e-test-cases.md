# Tradely E2E test cases

Execution procedure: [Browser E2E runbook](browser-e2e-runbook.md). Refresh this inventory from Git history before running; execute one concrete case per goal round and retain outcomes in the run report.

> **Which cases are current (2026-12-25).** `FEED`, `CONN`, `PRO` and `TOOLS` were written from `main` at `b0bea72`. The older groups still date from 2026-09-14:
>
> - **Retired, do not run:** `NAV-003`, `ACCESS-002`–`ACCESS-008`, `BILL-001`–`BILL-005`, `BILL-008`, `BILL-010`–`BILL-011`, `BILL-015`–`BILL-024`, `LEARN-005`–`LEARN-008`, `LEARN-011`, `LEARN-013`–`LEARN-019`, `LEARN-021` and all of `COACH`. They test paid lessons, course sales, saved work and AI coaching, which no longer exist. `PRO` replaces the payment cases.
> - **Read with care:** the other old rows still apply, but ignore any mention of saved progress, paid lessons, new course purchases or coaching in them, and check lesson counts against the syllabus. The [current product rules](browser-e2e-runbook.md#current-product-and-inventory-reconciliation) win.

Source inventory date for the older groups: 2026-09-14. Baseline commit: `bb426208433a4d9d299ad98b051137c54525fd78`.

This is the source-derived acceptance inventory for the current Tradely application. It contains a browser E2E matrix, a per-lesson sweep, and a route inventory. Unit-test declarations are intentionally not maintained in this repository. **Execution status: NOT RUN for every case in this document.** Creating this inventory does not establish local, Preview, production, or provider success.

## Scope and execution contract

- Browser cases below are acceptance scenarios to execute, not an existing browser automation suite. The repository has no browser E2E command; execute these cases through the documented Browser workflow.
- Use current source as the oracle. Every lesson is free. Media is withheld when `mediaCurrent` is false.
- Record environment URL, commit/deployment, browser/version, viewport, locale, identity/access fixture, relevant feature flags (no secrets), timestamp, case ID, expected result, actual result and PASS/FAIL/BLOCKED/NOT APPLICABLE. Explain every blocked or inapplicable case.
- Browser evidence must include a GIF of the actual application or local component preview, identifying the environment, with a file link in the run report. Redact identity, learner text, tokens, payment details and signed media URLs. A component preview proves only its own UI boundary.
- For account, billing and learning writes, verify visible UI plus authorized server/persistence state. For provider-dependent cases, separately record real-provider evidence versus mocks. Never infer payment from query parameters, analytics, or an unlocked-looking component.
- Use isolated non-production users/databases and Stripe test mode for mutations. Production charges, refunds, grants, revocations, uploads and configuration changes require explicit scope authorization. The inventory itself authorizes no execution.

## Fixtures and test matrix

| Fixture | Required state |
| --- | --- |
| Anonymous | Fresh browser storage, no session; repeat with analytics accepted/rejected |
| Learner A / B | Distinct verified accounts, no paid access; independent progress |
| Member | Exact configured membership Price, active or trialing; separate inactive and wrong-Price variants |
| Pass owner | Verified non-revoked Course Pass; separate revoked variant |
| Manual access | Valid grant and a grant at/after expiry |
| Failure fixtures | Auth, database, billing, media or coach unavailable, injected in an isolated environment |
| Learning versions | Current active/submitted attempt, stale tab revision, retired active version and archived submitted version |
| Coaching | Disabled baseline; enabled eligible cohort and budgets only in approved provider test environment |

Run the critical journey on desktop Chromium and mobile-sized Chromium. Repeat navigation, auth return, learning input, focus, media and responsive cases on Safari/WebKit and Firefox where available. Use 1440×900 and 390×844 as baseline viewports; check narrow 320px and 200% zoom for overflow. Repeat localized controls in English and Simplified Chinese, keyboard-only input, reduced motion, and unavailable WebGL. Report unsupported browser infrastructure as a coverage gap.

P0 = access, identity, payments, privacy or saved-work integrity release gate. P1 = core functional acceptance. P2 = secondary presentation/operational coverage. Conditional features must be marked NOT APPLICABLE with the actual flag/content evidence when disabled; do not enable them solely to claim a pass.

## Browser and integrated acceptance cases

Account and billing coverage: returning sign-in (`AUTH-001`–`AUTH-011`), first registration (`AUTH-012`–`AUTH-015`), connector sign-in (`CONN-001`–`CONN-003`), Tradely Pro (`PRO-001`–`PRO-008`) and past purchases (`BILL-006`–`BILL-007`, `BILL-009`, `BILL-012`–`BILL-014`, `BILL-025`). All remain NOT RUN until evidenced in a named environment.

Each row supplies setup/action and expected observable outcome. Server-negative cases require a controlled request or fixture in addition to browser inspection.

### NAV — Discovery, navigation and content

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| NAV-001 | P1 | Open `/`, choose Learn in the navigation. | Arrive at the beginner foundation entry; free research previews are separately discoverable. |
| NAV-002 | P1 | Open `/courses/tradingflow-foundations`; inspect all modules and lessons. | All 36 lessons in eight modules follow current syllabus order and metadata; current interactive lab additions must remain attached to their lesson without changing syllabus identity. |
| NAV-003 | P0 | Filter the catalog to free lessons. | Exactly the seven explicit free IDs appear, including late-course previews; ordering does not move access. |
| NAV-004 | P1 | Search by English and Chinese title; combine free/completion filters. | Results match localized metadata and all active filters; unknown/retired progress cannot create phantom lessons. |
| NAV-005 | P1 | Search for no matches, clear filters and search. | An understandable empty state appears; clearing restores the full catalog. |
| NAV-006 | P1 | Open a lesson from catalog, use next/previous navigation, browser back and reload. | Correct lesson and URL render; current access is enforced on each load. |
| NAV-007 | P1 | Open every legal/footer link and `/changelog`. | Correct content and navigation render; no dead links or overlapping controls. |
| NAV-008 | P1 | Open `/guides/`, every published guide, and its interactive examples. | Guide content, examples and course destinations match the guide registry; synthetic examples are labeled. |
| NAV-009 | P1 | Open unknown lesson, guide and page URLs. | A useful not-found outcome appears without protected content or a blank crash. |
| NAV-010 | P0 | Inspect TradingFlow practice and community outbound URLs. | Destinations match source; attribution contains no identity, Stripe identifiers, learner work or credentials; account separation is clear. |
| NAV-011 | P1 | Reload deep links directly and navigate between public and paid pages. | Server rendering and hydration agree; no stale protected content flashes. |

### FEED — Trader posts and ticker pages

Rules: [Trader posts](../../../wiki/ops-domain-invariant.md#trader-posts).

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| FEED-001 | P0 | Open `/options-traders/x` signed out. | X posts from the 24 hours that end at the newest post show newest first, in the first HTML, without sign-in. Each links to its original on X. |
| FEED-002 | P1 | Choose a topic, ticker, kind of trade and language, one at a time and together; clear them. | Every shown post matches all active filters, counts agree with the grid, and clearing restores the first view. |
| FEED-003 | P1 | On `/options-traders/x`, scroll to the end repeatedly without choosing anything. Then sort by views and scroll to the end. Separately, jump to the bottom of the page in one move, and use "How this list is built" at the top. | Older posts load before the end is reached, in order with no duplicates, keep the active filters, and stop at 90 days with a clear end. By views, each page waits for "Show older posts". After the jump to the bottom, older posts fill in where the reader is. The link lands on its section and loads nothing. |
| FEED-004 | P1 | While older posts load, change a filter. Separately, make the request fail. | A late answer for the old filter is dropped. A failure shows a message and a retry, and loaded posts stay. |
| FEED-005 | P1 | Rest the mouse on a card, and separately open "Show full post" by touch and by keyboard. Press Escape. Also click it as soon as the mouse arrives, then move the mouse away. Repeat with X blocked. | X's own post opens over the card without moving the grid, and Escape closes it. A clicked post stays open when the mouse leaves. With X blocked, the full text opens for touch, keyboard and click. |
| FEED-006 | P0 | In an isolated environment, make the store unreadable, first with a good copy cached and then with none. Open `/`, `/options-traders/x`, a ticker page and the Reddit, YouTube and traders pages. | The last good posts stay with their date. With none, each page shows an honest notice and answers 503. No posts are invented. |
| FEED-007 | P0 | Set `hidden` on a post in the test database and wait for the next read. Check the home page, the feed, its ticker page and older posts. | The post is gone from every surface. |
| FEED-008 | P1 | Open `/options-traders/reddit`, `/options-traders/youtube` and `/options-traders/traders`. | Posts, videos and traders link to their originals. The Reddit and YouTube pages have `noindex, follow`. |
| FEED-009 | P1 | Open `/tickers/nvda`, then a ticker nobody posted about. | The first redirects to `/tickers/NVDA` and shows dates covered, counts, stated views and linked posts. The second says that nobody posted, with a way back, and has `noindex`. |
| FEED-010 | P1 | On a ticker page, block TradingView's quote, then its chart, then both. | Each missing widget gets its own notice, both together get one, and the TradingView link still works. |
| FEED-011 | P1 | Open `/`, `/tools` and `/pricing`, rest the mouse on a ticker in the tape above the header and use its button. Then open `/auth/sign-in` and a lesson. Repeat with reduced motion. | TradingView's tape runs above the header with S&P 500, Nasdaq 100, VIX and Bitcoin first, then the tickers the posts name most, and no error slot. The button opens Tradely's page for the ticker. Sign-in and lessons have no tape. With reduced motion it stands still. |
| FEED-012 | P1 | In the header search type `N`, then `S`. Choose with the arrow keys and Enter, and separately by clicking a tag. Repeat in the phone menu. | Stocks and funds show TradingView's logo, symbol and day's move; SPX, NDX, NQ and ES stay plain. Both ways open the ticker's page. |
| FEED-013 | P1 | Block `*.tradingview.com` and `*.tradingview-widget.com`, then open `/tools` and search. Separately, block only TradingView's quote connection. | The tape's strip closes, at once or within 10 seconds, and search keeps plain names. |
| FEED-014 | P0 | Open `/` signed out. | Traders from X, YouTube and Reddit are in the first HTML, one source after another, each with its rank inside its own source, its reach in views or upvotes, and the tickers it names. The posts below come from all three sources and link to their originals. |
| FEED-015 | P1 | On `/`, choose X, YouTube and Reddit, then each sort. | The list, the ticker shares and the posts keep to the chosen source. Reach orders by views (Reddit: upvotes), Posts by number, Latest by time. Ranks do not change with the sort. |
| FEED-016 | P1 | On `/`, pick a trader, then one of their tickers, then a ticker outside the panel's eight. Close each. Repeat by keyboard and on a phone. | A trader opens their week and their posts. A ticker filters the list, opens who named it by source, and shows its posts. On a phone a picked trader's card scrolls into view. Closing returns to the full list. |
| FEED-017 | P1 | On `/`, make the request for a pick fail, then retry. | A message and a retry replace the posts; the list and the panel stay. |
| FEED-018 | P1 | Open `/` and `/options-traders/youtube` on a desktop and a phone. Then make one thumbnail request fail. | Every video shows its own thumbnail without black bars, and clicking it opens the video. Channels show their pictures. The card with the failed thumbnail closes the gap and keeps its title and link. |
| FEED-019 | P1 | Open `/options-traders/x` and `/options-traders/reddit` on a desktop and a phone, then load older X posts. Then make one picture request fail. | A post with a picture shows it, a long screenshot shows its top, and clicking it opens the post. A text-only post has no gap. Resting the mouse on an X card still opens X's embed. The card with the failed picture closes the gap. |
| FEED-020 | P1 | In 中文, open `/`, the X, Reddit and YouTube feeds, a ticker page and a trader's posts. On a translated card choose "显示原文", then "显示译文". Repeat in English with a Chinese post. | Posts in another language show their translation first, in the first HTML, with a line that says it is by AI and from which language. The button switches that card only. Prices, tickers and links match the original. |
| FEED-021 | P1 | On a translated X card, rest the mouse on the text, then choose "Show full post". Switch to the original and rest the mouse on it. | The translation stays readable under the mouse and opens whole. On the original, X's own post opens as in FEED-005. |
| FEED-022 | P1 | Change the site language on a feed page and with a trader open on the traders page. Then show older posts. | Translations follow the new language without a reload by hand. Older posts include those translated into it. |
| FEED-023 | P0 | In an isolated environment, remove `tradely_post_translation`, and separately make the AI gateway fail. Then change a translated post's words. | Every page answers 200 with originals. Saved translations stay when only the gateway fails. A changed post shows its original until it is translated again. |
| FEED-024 | P1 | In an isolated environment with translation on, save a new English post, then `POST /api/options-traders/collected` twice without opening a page. Repeat once the run has ended. | The first call answers 202 and the second 503 with `Retry-After`. The post gets a translation with no visit, and later calls answer 200 `up_to_date`. |
| FEED-025 | P1 | In an isolated environment with translation on, delete one post's translation, open the feed after its data is 15 minutes old, then `POST /api/options-traders/translate`. | The visit shows the original and starts no translation. The job answers 202, and the translation is back. |
| FEED-026 | P1 | On `/options-traders/reddit` and `/options-traders/youtube`, on a desktop and a phone, scroll to the end. Then change a filter. | 20 more show each time the end nears, without a click, until every listed post is shown; the sections below can then be reached. A new filter starts again at 20. |
| FEED-026 | P1 | Run `pnpm check-translation` in `apps/web`. With translation on in an isolated environment, save a Chinese post that mixes in English trading terms, a post that ends with a link and a full stop, and one that is only tickers, then run the job. | The check passes. The first two show translations with their links intact. The ticker post shows as written, with no translation line. |
| FEED-027 | P1 | Run `pnpm check-translation` in `apps/web`. With translation on in an isolated environment, save a Reddit title that is a question ("Should I buy Nvidia now?") and a Spanish post, then run the job | The question is shown translated as a question, never answered. No saved translation speaks about translating or is left in the post's own language; where the model does so twice, the original shows |
| FEED-028 | P1 | In an isolated Vercel environment, open a feed twice, 15 minutes apart, with no new posts between. Then add, edit and hide one post, change one translation, and open it again after 15 minutes each time. Read the function log. | Every page shows the current posts and "synced" time. With nothing new, the log says 0 parts were written for the snapshot and each language. After a change it names a few parts, never all of them. |
| FEED-029 | P1 | In an isolated Vercel environment, purge the Runtime Cache, then open two feeds at once from cold instances. Repeat with the database unreachable while the cache is full. | After the purge both pages show every post once the read ends. With the database down, the last good posts stay with the honest notice, and they come back updated when it recovers. |

### CONN — Connector, sign-in and credits

Rules: [Connector, credits and Pro](../../../wiki/ops-domain-invariant.md#connector-credits-and-pro). Use a test
account in the test environment. Real assistants reach only a deployed address, so record which client was used.

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| CONN-001 | P0 | Send `initialize` to `/mcp` with no token, a malformed one, and one from another environment. | Each gets HTTP 401 with a `WWW-Authenticate` header that names `/.well-known/oauth-protected-resource/mcp`, and no data. |
| CONN-002 | P0 | Add the connector in an assistant while signed out; sign in and choose Allow. | The approval page shows the account, the app and where it returns. The assistant then lists the tools without asking again. |
| CONN-003 | P0 | Repeat and choose the option to refuse. Then open `/connect/approve` with a broken request, and inside another site's frame. | Refusing connects nothing. A broken request explains itself and links to `/connector`. The page can't be framed. |
| CONN-004 | P0 | Note the balance, then call `get_ticker_sentiment` for an active ticker. | The answer gives the dates covered, linked posts and a not-advice line, says 1 credit was used, and the balance drops by exactly 1. |
| CONN-005 | P0 | Ask about an unknown ticker, and separately make the data unavailable. | No credit is used in either case, and the answer to the first says so. |
| CONN-006 | P1 | Call `get_daily_preview`, `list_lessons`, `show_lesson` and `show_plans`. | All answer, and the balance does not change. The preview names up to three tickers and no index ticker. |
| CONN-007 | P0 | Search posts for a busy day with `from` and `to`, then follow each cursor to the end. | No post repeats or is missing against the stated total. Further pages say they used no credit until 500 posts are covered; the next page after that uses one. |
| CONN-008 | P0 | Change one character of a cursor, use it from another account, and use it after a day. | Each is refused with an explanation and uses no credit. |
| CONN-009 | P1 | Search with a start after the end, a start in the future, a period older than 90 days, and an unreadable date. | Each gets a plain explanation and uses no credit. |
| CONN-010 | P0 | With 1 free credit left in the test database, send two requests at once, then a third. | Only one is answered. The others say the credits are used up, when they renew and what Pro costs. The balance never goes below 0. |
| CONN-011 | P0 | Set the counted month to last month in the test database, then make a request. | The full monthly allowance is back, less this request. Nothing carries over. |
| CONN-012 | P1 | Run `show_lesson` in the strict host and in a real assistant; play, answer and reset. | The film and practice work without form submits or outside requests. |

### PRO — Tradely Pro and retired sales

Stripe test mode only. A real charge needs the owner's approval.

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| PRO-001 | P1 | Open `/pricing` signed out, on the free plan and on Pro, in both languages. | Prices and allowances match `domain/mcp-plans.ts`. Signed-in readers see their credits and reset date. Course Pass and Membership are not for sale. |
| PRO-002 | P0 | Buy the monthly plan in test mode, then repeat with another account for the yearly plan. | Checkout shows the chosen price. On return the page confirms Pro and its credits, and the connector uses them. |
| PRO-003 | P0 | Open `/pricing?checkout=pro-success` without paying. | No Pro is granted, and the page does not say that Pro is active. |
| PRO-004 | P1 | Cancel Checkout, and separately use a declined test card. | No Pro is granted, the page says so plainly, and trying again works. |
| PRO-005 | P0 | Start Checkout from an account that already has Pro. | No second subscription can start; the page offers billing management. |
| PRO-006 | P0 | Cancel in the Stripe portal at period end, then advance the test subscription past it. | Pro lasts until the paid date, then the account is back on its free credits. Lessons are unaffected. |
| PRO-007 | P0 | Give an account Pro and free credits, use the last Pro credit, then ask again. | Pro credits are used first, then the free ones. |
| PRO-008 | P0 | Make Stripe unreachable for a Pro account and for a free one. | Paid time already known still counts, nobody is told that they did not pay, and learning works. |
| PRO-009 | P0 | Call both old course checkout entry points, with the old flags on. | Each answers `sales_retired`, and no Stripe session is created. |

### TOOLS — Tools directory and reviews

Rules: [Tools directory](../../../wiki/ops-domain-invariant.md#tools-directory). Use test accounts and Stripe test mode.

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| TOOLS-001 | P1 | Open `/tools`, each category and several tool pages. | Listings are in name order. "Not confirmed" is never shown as "No". Tradely's own listing says whose it is. |
| TOOLS-002 | P1 | Search, combine filters, reach no results, then clear. | Results match the search and every filter, the empty state offers a way out, and clearing restores the list. |
| TOOLS-003 | P1 | Open `/tools/submit` signed out, then signed in; send an incomplete form, an `http://` address and a listed tool's address. | Sign-in is asked for. Each mistake is explained beside its field, answers are kept, and the listed tool is linked. |
| TOOLS-004 | P0 | Send a valid tool, the same one again, then others until five are waiting, then one more. | The first waits for review and is not public. The repeat and the sixth are refused with a reason. |
| TOOLS-005 | P0 | Open `/tools/review` signed out, as an ordinary account, and as a reviewer. | Only the reviewer sees submissions and email addresses. The page has `noindex`. |
| TOOLS-006 | P0 | As reviewer, approve one free submission and reject another with a note. | The approved tool appears in name order. The sender sees both decisions and the note on `/tools/submit`. |
| TOOLS-007 | P0 | Pay for the faster review in test mode, and double-click the button first. Then open `?checkout=success` without paying on another tool. | One payment is taken, the due time is shown, and the tool moves to the top of the reviewer's list. The unpaid one stays free. |
| TOOLS-008 | P0 | Approve a paid submission and inspect its page. | The paid review is labelled, its link carries `sponsored`, and its place in the list is still by name. |
| TOOLS-009 | P0 | Reject a paid submission. Repeat with a key that may not refund. | The refund appears in Stripe before the rejection is saved. When the refund fails, nothing is decided and the page explains the manual route. |
| TOOLS-010 | P1 | Remove an approved listing, then open its old address. | The confirmation is asked for first, the tool leaves the list, and the address shows a not-found page. |
| TOOLS-011 | P1 | Open `/tools`, `/options-traders/traders`, a curated tool, a tool approved from a submission, `/tools/no-such-tool` and `/no-such-page`. For each, compare the title in the server's HTML with the browser's title 3 seconds after loading. Then go from `/tools` to a tool and back by link, and switch the language on a tool page and on `/tools/no-such-tool`. | Each real page answers 200 and keeps its own title, description and share tags after loading; a tool's title names the tool. Both missing addresses answer 404 with `noindex`, and both titles say the page was not found, in the chosen language. |

### AUTH — Authentication and account isolation

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| AUTH-001 | P0 | Sign in with a valid email OTP, starting from a lesson return URL. | Verified account session is established and the local destination is restored. |
| AUTH-002 | P1 | Enter invalid email, wrong/expired OTP; resend after cooldown. | Safe recoverable errors, 30-second resend cooldown and no false signed-in state. |
| AUTH-003 | P1 | Change the email during OTP flow and retry. | The selected email is used; pending requests cannot start competing operations. |
| AUTH-004 | P0 | Complete Google sign-in from a lesson or pricing return. | Same-origin callback exchanges the verifier and establishes server-verified identity before return. |
| AUTH-005 | P1 | Cancel Google or simulate provider failure, then choose email. | Safe retry copy appears and email remains usable without leaking provider query details. |
| AUTH-006 | P0 | Use external, protocol-relative, malformed and encoded hostile return paths. | Redirect stays on an allowed local path. |
| AUTH-007 | P0 | Replay callback without initiating challenge, invalid/expired verifier, or forged cached cookie. | No authenticated server identity is granted; safe recovery is available. |
| AUTH-008 | P0 | Sign out, reload, then revisit saved/paid routes with cached cookies. | Session is invalid; account-specific work and protected content are no longer available. |
| AUTH-009 | P0 | Switch A to B while learning/coaching requests are pending. | UI clears A state and ignores late A responses; B cannot access A attempts/results. |
| AUTH-010 | P0 | Simulate auth outage and missing auth configuration separately. | Outage is not represented as an anonymous success; configured-disabled identity actions are unavailable while public content works. |
| AUTH-011 | P0 | Send cross-origin/cross-site auth requests and invalid auth paths. | Requests fail closed; same-origin valid auth responses are not cached and only auth cookies are forwarded. |
| AUTH-012 | P0 | Use a never-registered email in the shared sign-in/sign-up OTP flow; verify the code and return to a free lesson. | With provider sign-up enabled, a new verified Tradely identity is established; account-backed learning can save, and no paid entitlement is invented. There is no separate sign-up page in the current route set. |
| AUTH-013 | P0 | Register with a new Google identity, then sign out and sign in again with the same provider. | First successful callback establishes the account; subsequent sign-in returns the same identity and its saved work without creating a duplicate learner. |
| AUTH-014 | P0 | Start registration but abandon verification or enter wrong/expired codes; attempt saved progress and paid access. | Unverified registration does not grant server identity, saved progress, or paid access; valid verification can subsequently recover the flow. |
| AUTH-015 | P0 | Return with an existing email OTP account, then exercise the same-email Google flow in a controlled provider fixture. | Existing email sign-in preserves identity and progress. Record the configured provider linking policy; Google either links through verified provider rules or presents a safe explicit conflict/recovery, never an unverified account merge or transfer of another account's entitlement. |

### ACCESS — Authorization

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| ACCESS-001 | P0 | Open all free lessons anonymously and as an unpaid account. | Public explanations and anonymous practice work; persistence requires verified sign-in. |
| ACCESS-002 | P0 | Deep-link to every paid lesson anonymously and as unpaid A; inspect response/network. | Protected body, teaching data, answers and media are withheld; appropriate sign-in/purchase UI appears. |
| ACCESS-003 | P0 | Open paid content with exact-Price active/trialing membership. | Server grants access for both statuses. |
| ACCESS-004 | P0 | Repeat with inactive subscription or active subscription for another Price. | No member access is granted from an unrelated status/Price. |
| ACCESS-005 | P0 | Use a valid Course Pass while Stripe lookup fails. | Durable grant still unlocks the course without requiring subscription lookup. |
| ACCESS-006 | P0 | Use revoked pass or expired manual grant without valid membership. | Paid access is denied; unexpired manual grant works until its boundary. |
| ACCESS-007 | P0 | Fail Stripe lookup for a learner with no durable grant. | UI reports billing unavailable and offers recovery rather than asserting unpaid. |
| ACCESS-008 | P0 | Revoke access while a paid lesson is open; submit progress/learning/coaching requests. | Every server request rechecks access; cached UI cannot save or generate unauthorized work. |

### BILL — Pricing, checkout and recovery

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| BILL-001 | P1 | Open `/pricing` as anonymous, unpaid, member and pass owner. | Actions reflect identity and entitlement; current contract displays USD 69/month membership and USD 49 one-time Course Pass. |
| BILL-002 | P0 | Start each offer in Stripe test mode and inspect the created Session. | Membership uses subscription mode and exact membership Price; pass uses payment mode and exact pass Price; branding and account match preflight. |
| BILL-003 | P0 | Double-click/retry checkout and customer creation. | Stable idempotency prevents duplicate customer/session creation within the intended retry generation. |
| BILL-004 | P0 | Try buying the same offer while already entitled. | Existing member/pass-owner actions do not create duplicate same-offer purchases. |
| BILL-005 | P0 | Complete a test Course Pass purchase and return, then reload clean `/pricing`. | Server verifies the paid Session and durable access survives removal of return query parameters. |
| BILL-006 | P0 | Forge success query parameters without a paid Session. | No entitlement is granted. |
| BILL-007 | P0 | Vary Session user, metadata user, customer, Price, entitlement, mode, status or paid state independently; add a second Price. | Every mismatch fails the exact verification contract and leaves access unchanged. |
| BILL-008 | P0 | Repeat the successful return callback. | Existing grant remains correct and no duplicate fulfillment occurs. |
| BILL-009 | P0 | Miss the payment return, then Restore purchase; include older paginated Sessions. | Server finds and verifies the owned purchase and persists the grant. |
| BILL-010 | P1 | Cancel checkout or return with invalid/missing Session ID. | No false purchase success; clear retry/recovery remains available. |
| BILL-011 | P0 | Disable new Course Pass checkout and repeat pricing, direct creation, paid return and restore. | New sales are blocked; verification, restore and existing grants continue working. |
| BILL-012 | P0 | Start checkout in local/production-config fixture and trusted Preview; inject an untrusted Preview host. | Callbacks use the correct trusted environment origin; untrusted host is rejected. |
| BILL-013 | P1 | Open Customer Portal for the mapped test customer and return. | Correct customer portal opens; refreshed access reflects authoritative subscription state. |
| BILL-014 | P0 | Refund/revoke a test pass via the documented dry-run/apply process, then restore. | Revocation retains original Session identity and restore cannot reactivate it; later new purchase uses a new generation. |
| BILL-015 | P1 | Inspect membership partner-benefit copy and Session metadata. | Separate fulfillment is described; metadata does not imply automatic TradingFlow account creation or shared access. |
| BILL-016 | P0 | As a newly registered unpaid learner, finish membership Checkout with a successful Stripe test payment; return and reload clean pricing and a paid lesson. | Stripe shows the correct customer, exact membership Price and successful payment/subscription state; the server sees active membership and unlocks paid content. Access survives reload and sign-out/sign-in; a success query alone is insufficient. |
| BILL-017 | P0 | For each offer, use a declined test payment and an authentication-required payment; fail/cancel authentication, then retry successfully. | Failed/incomplete payment grants no new access or false success. Successful authentication and payment grant only the selected offer after its authoritative checks, without duplicate successful purchases from retries. |
| BILL-018 | P0 | As a member without a pass/manual grant, open Manage billing and confirm subscription cancellation in the Stripe Customer Portal. | The correct customer's exact membership subscription is selected; confirmation and Stripe state agree. Record whether the configured portal cancels at period end or immediately. Portal opening alone does not satisfy this case; unavailable cancellation is a blocked acceptance gap. |
| BILL-019 | P0 | With period-end cancellation configured, schedule cancellation and return before the effective end; reload a paid lesson. | Stripe records scheduled cancellation while the subscription remains active/trialing; current server rules retain access until the subscription actually leaves those statuses. No duplicate subscription is created. |
| BILL-020 | P0 | Advance an isolated test subscription through its scheduled end, or use a supported test fixture; refresh pricing and request paid content/progress from an already-open tab. | Stripe confirms canceled/non-active status; without another valid grant, fresh requests deny paid content and writes. Historical learner work is retained, free lessons remain available, and no post-cancellation renewal is collected for that subscription. |
| BILL-021 | P0 | If the configured portal supports immediate cancellation, confirm it and refresh Tradely. | Once Stripe status is no longer active/trialing, paid access is denied absent another valid grant. Record actual refund/proration behavior from the configured test policy; do not assume cancellation produces a refund. |
| BILL-022 | P1 | Open cancellation but abandon before confirmation; separately resume a scheduled cancellation before its end when the portal supports it. | Abandoning leaves the subscription unchanged. Successful resumption clears the scheduled cancellation on the same subscription, retains access and does not create a second subscription. Unsupported resumption is explicitly recorded. |
| BILL-023 | P0 | Cancel membership for a learner who also owns a valid Course Pass, then let membership end. | Recurring membership ends while Course Pass access to its covered course remains active; cancellation does not revoke the independent one-time grant. |
| BILL-024 | P0 | After membership cancellation becomes effective, purchase membership again in test mode. | Exactly one new intended active membership is established on the correct mapped customer; paid access returns and earlier saved learning remains associated with the same user. |
| BILL-025 | P0 | Start Manage billing anonymously, as another account, with no mapped customer, and during a portal/provider error. | Server-owned identity selects the customer; another account cannot manage or cancel the original member's subscription. Missing mapping or provider failure yields safe recovery and does not change membership state. |

### LEARN — Practice, grading and saved progress

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| LEARN-001 | P1 | For each lesson, read explanation and complete guided and independent cases. | Stage order and approved evidence are correct; controls advance only after required actions. |
| LEARN-002 | P0 | Inspect initial page/client data and attempt to request future case or answer-key data. | Server-only keys and withheld future evidence are not exposed. |
| LEARN-003 | P1 | Change lab controls during explanation, then start independent practice. | Exploration remains local; independent evidence and grading are not changed by demo settings. |
| LEARN-004 | P0 | Enter numeric values including zero, boundaries, decimals, missing, NaN/nonfinite and wrong units. | Server parsing/tolerance and completeness match the unit contract; invalid input does not save a forged result. |
| LEARN-005 | P0 | Save a choice/text answer, reload and resume as the same account. | Saved state, evidence, hints and revision restore exactly. |
| LEARN-006 | P0 | Interrupt a successful save response, retry with the same command ID. | The decision is applied exactly once and the current server state is returned. |
| LEARN-007 | P0 | Start the same lesson simultaneously in two tabs. | Only one active attempt is created. |
| LEARN-008 | P0 | Submit competing answers from two tabs at the same expected revision. | One update wins; stale tab must load current state without overwriting the winner. |
| LEARN-009 | P0 | Attempt submission with unanswered requirements or unsaved text drafts. | Submission is blocked; no completion or mastery is fabricated. |
| LEARN-010 | P0 | Submit correct checkable independent work without hint; repeat with hint or prose criteria. | Only fully checkable, satisfied, unhinted work earns demonstrated; other completed work is practiced with written review distinguished. |
| LEARN-011 | P0 | Reload a submitted result after rubric changes and try to edit it. | Stored assessment is immutable and remains tied to original submitted evidence/version. |
| LEARN-012 | P1 | Retry practice after submission. | Alternate independent variant is selected; source-work snapshots retain their required variant. |
| LEARN-013 | P0 | Open retired active content and a cached earlier-version tab. | Explicit restart is required and preserves history; stale mutations cannot update retired work. |
| LEARN-014 | P0 | Open an archived submitted scenario after current lesson update. | Stored assessment remains visible with archive labeling; it does not certify the new version. |
| LEARN-015 | P0 | Create research packet → recap → audit as A; then inspect as B. | Same-user submitted source and exact variant are copied immutably; cross-account source access is denied. |
| LEARN-016 | P1 | Download submitted work as Markdown. | Export contains submitted worksheet and missing observations without unrelated account data. |
| LEARN-017 | P0 | Complete a lesson and reload catalog; simulate save failure and post-save refresh failure separately. | Completion requires server confirmation; save failure is not success, while a confirmed save survives a later refresh error. |
| LEARN-018 | P1 | Save video position for matching and changed content versions. | Only matching-version position resumes; stale timestamps do not seek into replacement content. |
| LEARN-019 | P0 | Open two lessons for one account and exercise both. | Attempts and progress remain independent; course completion is distinct from assessment status. |
| LEARN-020 | P1 | Practice anonymously and reload; then sign in. | Anonymous work is explicitly nonpersistent; no automatic migration or saved completion is implied. |
| LEARN-021 | P1 | Simulate database failure during load/save and recover. | Clear unavailable/retry state; no invented progress or silent loss represented as success. |

### LAB — Interactive graphics and replay

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| LAB-001 | P1 | On every lesson lab, change each input/selection and use reset. | Diagram/table/copy agree with teaching data; reset restores that lab’s baseline. |
| LAB-002 | P1 | Use keyboard controls and English/Chinese labels for each lab. | Named native inputs remain operable; concepts do not rely solely on color or animation. |
| LAB-003 | P0 | Inject missing, mismatched or unauthorized teaching data. | Lab withholds invalid calculations/content; missing values do not become zero or invented conclusions. |
| LAB-004 | P1 | Play a lab demonstration and edit a control mid-play. | Manual input interrupts playback and updates visible values consistently. |
| LAB-005 | P1 | Replay contract map/session flow at each supported speed; seek, pause and reach close. | One monotonic clock synchronizes values and visuals; 2× is initial rate and final assessment snapshot is unchanged. |
| LAB-006 | P1 | Hide tab or scroll replay offscreen; return and use reduced motion. | Playback pauses appropriately; reduced motion disables autoplay and manual replay uses discrete checkpoints. |
| LAB-007 | P0 | Inspect network/analytics while replay runs. | No per-frame attempt writes or analytics; presentation never changes grading. |
| LAB-008 | P1 | Select/filter in 2D contract map then switch to 3D, save answer and force WebGL failure. | Selection/snapshot are shared; saving does not reset camera; 2D fallback retains selection. |
| LAB-009 | P1 | Inspect GEX table/3D distribution and change snapshot/slice. | Common scale, signed values and explicit missing observations agree across views. |
| LAB-010 | P0 | Compare OI dates/scopes and missing model values during session-flow replay. | Only cumulative volume changes; incompatible OI differences and missing modeled values stay unavailable. |

### MEDIA — Conditional media and delivery

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| MEDIA-001 | P1 | Open every current-edition lesson with `mediaCurrent: false`. | Older video is withheld; current notes and interactive instruction remain available. |
| MEDIA-002 | P1 | With an explicitly activated media fixture, play, pause, seek, toggle captions and resume. | Video/caption identity matches the lesson and position saves only under authorized current-version rules. |
| MEDIA-003 | P0 | Request paid video/captions anonymously or via public asset paths. | Private paid media is unavailable; public posters do not reveal protected lesson bodies. |
| MEDIA-004 | P0 | With local signed-endpoint fixture, change user, asset, lesson, token or expiry; issue valid byte ranges. | Invalid requests fail closed; valid authorized range playback works. |
| MEDIA-005 | P0 | With R2 fixture, inspect authorized URL scope/expiry and direct private-object access. | Only exact authorized objects get bounded presigned URLs; unsigned object access fails. Presigned bearer URLs remain usable until expiry, not per-request identity checked. |
| MEDIA-006 | P1 | Fail media issuance/playback/caption loading. | Visible media recovery/error state; authorized written learning remains usable. |

### COACH — Optional AI formative coaching

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| COACH-001 | P1 | Load practice with coaching disabled or learner outside enabled cohort. | Normal learning works; no generation is started. |
| COACH-002 | P0 | Start coaching on eligible saved work and complete two rounds. | Bounded feedback persists and resumes without altering deterministic lesson assessment. |
| COACH-003 | P0 | Double-submit or start concurrently from multiple tabs. | Database reservation/deduplication prevents duplicate provider execution and enforces shared quota. |
| COACH-004 | P0 | Exhaust account quota or global admission budget; cross midnight after reserving revision. | New admissions are blocked before provider call; reserved revision follows the documented reservation contract. |
| COACH-005 | P0 | Submit stale draft, unchanged revision, competing rationale or future independent case. | Invalid request is rejected without generation or assessment changes. |
| COACH-006 | P0 | Revoke access or switch accounts before coaching operation/retrieval. | Ownership and current access are enforced; no cross-account feedback/text exposure. |
| COACH-007 | P1 | Disable generation after results exist; retrieve and delete owned feedback. | Retrieval/deletion continue; deletion does not replenish quota. |
| COACH-008 | P0 | Delete while generation is running and deliver a late provider response. | Deleted text is not resurrected. |
| COACH-009 | P0 | Inject timeout, unknown provider outcome, crashed lease, invalid references or missing usage. | No blind automatic duplicate generation; indeterminate state is durable, missing usage is not zero cost, invalid feedback is rejected. |
| COACH-010 | P0 | Inspect consent/UI, telemetry and error logs during coaching. | Required consent/eligibility gates apply; learner prose, prompts, evidence and provider secrets are absent from telemetry. |

### PRIV — Analytics, privacy and observability

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| PRIV-001 | P0 | Fresh visit, reject analytics, browse and interact. | Nonessential analytics/replay do not collect before consent or after rejection. |
| PRIV-002 | P0 | Accept consent, reload, revoke consent and reload again. | Preference persists; collection follows current consent and stops after withdrawal. |
| PRIV-003 | P0 | Sign in/out and switch accounts under accepted consent. | Identity association/reset follows verified session; no previous-user carryover. |
| PRIV-004 | P1 | Navigate through public/course/lesson pages and use success/failure actions. | Allowlisted events fire at correct boundaries without duplicate pageviews or premature completion. |
| PRIV-005 | P0 | Trigger a controlled browser/server error and inspect sanitized payload. | Useful bounded diagnostics contain no raw learner answers, email, auth verifier, tokens or signed media query. |
| PRIV-006 | P0 | Enable approved replay fixture and type in auth, learning and coaching inputs. | Sensitive text is masked/excluded; replay loading remains consent/config gated. |
| PRIV-007 | P1 | Fail/block analytics SDK or ingestion and continue learning. | Primary application actions continue; no analytics-induced crash. |
| PRIV-008 | P1 | Verify an approved event in the configured Tradely PostHog project. | Delivery and environment/release attribution are proven at the provider; empty dashboards alone are not health evidence. |

### UX — Accessibility, localization and secondary surfaces

| ID | Priority | Setup and action | Expected result |
| --- | --- | --- | --- |
| UX-001 | P1 | Keyboard through shell, skip link, menus, catalog, lesson and dialogs. | Visible focus, semantic names/landmarks and logical order; no focus trap or inaccessible essential control. |
| UX-002 | P1 | Switch English/Chinese, navigate and reload. | Preference persists and translated controls/metadata render; untranslated lesson prose has an explicit language note. |
| UX-003 | P1 | Repeat core pages on narrow viewports and at 200% zoom. | No clipped essential controls or unintended page overflow; readable layout and usable touch targets. |
| UX-004 | P1 | Set reduced motion and disable WebGL. | Core learning remains usable via nonanimated/2D paths; graphics failure never blocks access or grading. |
| UX-005 | P2 | Open `/house`; use views, layers, sunlight, quality, zoom/reset and interior navigation. | Visible controls change the intended model state; loading/busy state prevents conflicting actions. |
| UX-006 | P2 | Force house model/context load failure then Retry; leave and re-enter route. | Clear failure/retry state; fresh renderer recovers and prior resources/listeners are disposed. |
| UX-007 | P2 | Inspect homepage trading-hall background on desktop/mobile and reduced motion. | Background does not block content, input or primary navigation; fallback remains usable. |
| UX-008 | P1 | Inspect title/canonical/description/social tags, robots and sitemap for every public route. | Metadata matches current route registry; private dynamic lesson data is absent and sitemap URLs are canonical. |
| UX-009 | P1 | Open an address that no route answers, such as `/no-such-page`, in English and Chinese, then switch the language. | Status 404, `noindex, follow`, and the not-found title in the page source and after loading. The title follows the language switch. |

## Per-lesson acceptance sweep

Execute L01–L07 for **each** row below, recording the lesson ID and variant in the result (for example `LESSON-option-contracts-L03-A`). These are parameterized acceptance checks, not claims that every lab has identical controls.

| Check | Action | Expected result |
| --- | --- | --- |
| L01 | Open anonymously/unpaid and with valid entitlement | Free/paid boundary matches metadata, including payload and direct requests |
| L02 | Read explanation, worked example and available lab | Content matches lesson concept, units and current authorized teaching data |
| L03 | Operate every lab control, reset and repeat in Chinese/keyboard/reduced motion | Visual and accessible representations agree; no grading side effects |
| L04 | Complete guided then independent variant A, including one invalid response | Required steps and validation work; evidence/answers are not revealed early |
| L05 | Save/reload/submit; compare numerical criteria and written-review status | Server result is accurate and durable; prose is not automatic mastery |
| L06 | Retry variant B, preserving any source-work binding | Alternative case or immutable source-bound variant follows server contract |
| L07 | Inspect completion, download, next lesson and locked state after access change | Progress is independent of mastery; exports and subsequent requests preserve ownership/access |

| # | Lesson ID / `/learn/` slug | Module | Title | Access |
| --- | --- | --- | --- | --- |
| 1 | `option-contracts` | contracts | What an option contract describes | Free |
| 2 | `option-rights` | contracts | Buyers, writers, rights and obligations | Free |
| 3 | `premium-payoff` | contracts | Price, premium, payoff and profit | Free |
| 4 | `expiration-settlement` | contracts | Expiration, exercise and settlement | Free |
| 5 | `quotes-orders-trades` | execution | A quote, an order and a trade | Paid |
| 6 | `execution-counterparties` | execution | Who buys and who sells in one execution? | Paid |
| 7 | `execution-side` | execution | Read execution side against a reliable quote | Paid |
| 8 | `flow-sentiment` | execution | How flow gets a bullish or bearish label | Paid |
| 9 | `validate-option-print` | execution | Validate one execution from its evidence | Paid |
| 10 | `session-flow-vs-structure` | flow | Why volume and open interest move differently | Paid |
| 11 | `trade-records` | flow | What a tape row represents | Paid |
| 12 | `unusual-activity` | flow | When activity is actually unusual | Paid |
| 13 | `option-strategies` | flow | One leg can belong to many strategies | Paid |
| 14 | `symbol-drawer` | flow | Read each source on its own clock | Paid |
| 15 | `delta` | exposure | Delta: a local price sensitivity | Paid |
| 16 | `gamma` | exposure | Gamma: how delta changes | Paid |
| 17 | `theta-vega-rho` | exposure | Time, volatility and rates | Paid |
| 18 | `implied-realized-volatility` | exposure | Implied and realized volatility | Paid |
| 19 | `volatility-surface` | exposure | Smile, skew and term structure | Paid |
| 20 | `iv-rank-percentile` | exposure | IV rank and percentile can disagree | Paid |
| 21 | `dex-dei-gex` | exposure | From delta equivalents to DEX and DEI | Paid |
| 22 | `gamma-exposure` | structure | Build and interpret a GEX snapshot | Paid |
| 23 | `gamma-regimes` | structure | Gamma regimes and the zero-gamma boundary | Paid |
| 24 | `structural-levels` | structure | Walls, concentration, max pain and distance | Paid |
| 25 | `charm-vanna` | structure | Exposure changes without a new trade | Paid |
| 26 | `audited-boundary` | research | Write a question the evidence can answer | Free |
| 27 | `symbol-universe` | research | Define who belongs in the comparison | Free |
| 28 | `rank-symbols` | research | Rank observations without inventing a prediction | Free |
| 29 | `rank-contracts` | research | Read a contract neighborhood | Paid |
| 30 | `point-in-time-research` | research | Test a pattern without hindsight | Paid |
| 31 | `cookbook-research-packet` | production | Build a reproducible research packet | Paid |
| 32 | `market-recap` | production | Write a supported recap | Paid |
| 33 | `audit-market-recap` | production | Audit and repair an unfamiliar recap | Paid |
| 34 | `portfolio-pnl` | portfolio | Positions, cost, cash and P&L | Paid |
| 35 | `portfolio-performance` | portfolio | Evaluate performance rather than balance growth | Paid |
| 36 | `portfolio-exposure` | portfolio | Aggregate portfolio exposure and its limits | Paid |

## Route source inventory

Every current route module is listed, including metadata endpoints and server-only boundaries. Dynamic lesson and guide paths must be expanded from their registries during execution.

- [[.]well-known.oauth-protected-resource.ts](../../../apps/web/src/routes/[.]well-known.oauth-protected-resource.ts)
- [[.]well-known.oauth-protected-resource_.mcp.ts](../../../apps/web/src/routes/[.]well-known.oauth-protected-resource_.mcp.ts)
- [__root.tsx](../../../apps/web/src/routes/__root.tsx)
- [api.auth.$.ts](../../../apps/web/src/routes/api.auth.$.ts)
- [api.lesson-media.$lessonSlug.$asset.ts](../../../apps/web/src/routes/api.lesson-media.$lessonSlug.$asset.ts)
- [api.options-traders.ts](../../../apps/web/src/routes/api.options-traders.ts)
- [api.options-traders_.avatar.x.$handle.ts](../../../apps/web/src/routes/api.options-traders_.avatar.x.$handle.ts)
- [api.options-traders_.avatar.youtube.$channel.ts](../../../apps/web/src/routes/api.options-traders_.avatar.youtube.$channel.ts)
- [api.reddit-options.ts](../../../apps/web/src/routes/api.reddit-options.ts)
- [api.tools.icon.$slug.ts](../../../apps/web/src/routes/api.tools.icon.$slug.ts)
- [api.youtube-options.ts](../../../apps/web/src/routes/api.youtube-options.ts)
- [auth.callback.ts](../../../apps/web/src/routes/auth.callback.ts)
- [auth.sign-in.tsx](../../../apps/web/src/routes/auth.sign-in.tsx)
- [blog.$postSlug.tsx](../../../apps/web/src/routes/blog.$postSlug.tsx)
- [blog.index.tsx](../../../apps/web/src/routes/blog.index.tsx)
- [changelog.tsx](../../../apps/web/src/routes/changelog.tsx)
- [connect.approve.tsx](../../../apps/web/src/routes/connect.approve.tsx)
- [connect.authorize.ts](../../../apps/web/src/routes/connect.authorize.ts)
- [connect.consent.ts](../../../apps/web/src/routes/connect.consent.ts)
- [connector.tsx](../../../apps/web/src/routes/connector.tsx)
- [cookies.tsx](../../../apps/web/src/routes/cookies.tsx)
- [courses.tradingflow-foundations.tsx](../../../apps/web/src/routes/courses.tradingflow-foundations.tsx)
- [guides.$guideSlug.tsx](../../../apps/web/src/routes/guides.$guideSlug.tsx)
- [guides.index.tsx](../../../apps/web/src/routes/guides.index.tsx)
- [house.tsx](../../../apps/web/src/routes/house.tsx)
- [index.tsx](../../../apps/web/src/routes/index.tsx)
- [learn.$lessonSlug.tsx](../../../apps/web/src/routes/learn.$lessonSlug.tsx)
- [learn.index.tsx](../../../apps/web/src/routes/learn.index.tsx)
- [llms[.]txt.ts](../../../apps/web/src/routes/llms[.]txt.ts)
- [mcp.ts](../../../apps/web/src/routes/mcp.ts)
- [options-traders.tsx](../../../apps/web/src/routes/options-traders.tsx)
- [options-traders_.reddit.tsx](../../../apps/web/src/routes/options-traders_.reddit.tsx)
- [options-traders_.traders.tsx](../../../apps/web/src/routes/options-traders_.traders.tsx)
- [options-traders_.x.tsx](../../../apps/web/src/routes/options-traders_.x.tsx)
- [options-traders_.youtube.tsx](../../../apps/web/src/routes/options-traders_.youtube.tsx)
- [pricing.tsx](../../../apps/web/src/routes/pricing.tsx)
- [privacy.tsx](../../../apps/web/src/routes/privacy.tsx)
- [risk-disclosure.tsx](../../../apps/web/src/routes/risk-disclosure.tsx)
- [robots[.]txt.ts](../../../apps/web/src/routes/robots[.]txt.ts)
- [sitemap[.]xml.ts](../../../apps/web/src/routes/sitemap[.]xml.ts)
- [terms.tsx](../../../apps/web/src/routes/terms.tsx)
- [tickers.$symbol.tsx](../../../apps/web/src/routes/tickers.$symbol.tsx)
- [tools.$slug.tsx](../../../apps/web/src/routes/tools.$slug.tsx)
- [tools.category.$category.tsx](../../../apps/web/src/routes/tools.category.$category.tsx)
- [tools.index.tsx](../../../apps/web/src/routes/tools.index.tsx)
- [tools.review.tsx](../../../apps/web/src/routes/tools.review.tsx)
- [tools.submit.tsx](../../../apps/web/src/routes/tools.submit.tsx)

## Maintenance and coverage gaps

- Reconcile this inventory when route modules, syllabus entries, access IDs, flags or acceptance behavior change. Preserve stable acceptance IDs; add new IDs instead of renumbering recorded runs.
- No browser automation was added or run while writing this document. No provider flow, payment, deployment or media delivery was executed for this inventory.
- There is no current browser-runner configuration to execute these rows automatically. Retain Browser GIFs and domain-state evidence for actual acceptance.
- Feature flags, hosted migrations, real OAuth/email delivery, Stripe transactions, R2 playback and analytics ingestion must be established in the named execution environment. Local mocks are explicitly insufficient for those claims.
- The current withheld-media state is a valid baseline case; activated-path acceptance cases require explicit fixtures and must not be reported passing from the disabled UI.
