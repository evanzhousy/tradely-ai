# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Tradely serves option traders who want to know what other traders are saying about a stock, and who is worth following. It also serves people learning options. Neither needs an account to use the website, and either may or may not also be a TradingFlow customer.

## Product Purpose

Tradely collects public posts from options traders on X, Reddit and YouTube and shows them by ticker, topic and trader, each linked to its original. The same trader data is available inside AI assistants through the Tradely connector. This has been the main product since December 2026.

Two things sit beside it. The free options course teaches the concepts: each lesson opens with a visual walkthrough and ends with an optional Check yourself section, a guided case with feedback and then an independent case. The tools directory lists AI, data and research tools for US stocks and options.

Success means a reader quickly sees what traders think about a ticker and can check the source. For the course, it means a learner can explain a concept, judge from evidence, and apply it to a different case.

## Positioning

Tradely shows real traders' views with their sources, not signals or advice. The course supports that: lessons do not stop at definitions, and selected ones add a bounded "Practice with TradingFlow" task with a deep link to the appropriate TradingFlow surface.

## Operating Context

- Canonical production domain: `tradely.ai`.
- Tradely and TradingFlow are independent products with separate domains, customers, authentication, billing, databases, and infrastructure.
- TradingFlow is a design reference and official partnered practice tool, not a shared account system.
- Course videos and source lesson material are available in `/Users/evansmacbookpro/Desktop/Projects/tradingflow-web-landingpage` under the partnership.
- TradingFlow application and design-system source are available in `/Users/evansmacbookpro/Desktop/Projects/tradingflow-webapp-fullstack` for authorized reference.

## Capabilities and Constraints

- Full-stack framework: TanStack Start with React and TypeScript.
- Identity: a dedicated Tradely Neon Auth application.
- Billing: Stripe Checkout for Tradely Pro (connector credits) and the faster tool review, checked live with Stripe. Course Pass and Membership sales are retired.
- Persistence: a dedicated Neon PostgreSQL database accessed through Drizzle.
- The schema has `app_user`, `mcp_credit_account`, `tradely_post` and `tool_submission`. Learning is stateless: no progress, attempts or answers are stored.
- Courses, modules, lessons, ordering, and prerequisites are version-controlled content, not database tables.
- Numeric and choice answers are checked deterministically on the server. Written work is for self-review.
- Every lesson is free and open. The connector needs an account, checked on the server for every request.
- Tradely does not exchange Neon Auth IDs, Stripe Customers, database records, or private user data with TradingFlow.
- TradingFlow outbound links carry only non-PII course attribution.
- TradingFlow accounts or subscriptions may be required separately and must be described honestly.

## Brand Commitments

- Product name: Tradely.
- Domain: `tradely.ai`.
- Tradely has its own logo and primary identity.
- The application adapts TradingFlow's authorized base-luma component language, semantic token architecture, typography discipline, borderless elevated surfaces, data-encoding colors, and critically damped motion.
- TradingFlow branding appears only in explicit partner/practice contexts, never as Tradely's main identity.

## Evidence on Hand

- TradingFlow design contract: `/Users/evansmacbookpro/Desktop/Projects/tradingflow-webapp-fullstack/DESIGN.md`.
- TradingFlow theme tokens and primitives: `/Users/evansmacbookpro/Desktop/Projects/tradingflow-webapp-fullstack/src/index.css` and `src/components/ui/`.
- Existing English and Chinese tutorial series: `/Users/evansmacbookpro/Desktop/Projects/tradingflow-web-landingpage/content/series/tradingflow-docs/`.
- Existing videos, chapter cards, posters, app captures, and illustrations: `/Users/evansmacbookpro/Desktop/Projects/tradingflow-web-landingpage/public/` and `video/`.
- No Tradely customer testimonials, outcome claims, pricing, or deployment evidence has been supplied. The product must not fabricate them.

## Product Principles

1. Show the source. Every post links to its original, and dates covered are stated.
2. Teach a decision workflow, not isolated terminology.
3. Use synthetic cases to teach and check concepts; keep live market analysis on partnered tools such as TradingFlow.
4. Keep identity, billing, persistence, and partner boundaries explicit.
5. Minimize persistent concepts and derive curriculum state from version-controlled content.
6. Preserve evidence, uncertainty, and risk language. Posts are opinions, not investment advice.

## Accessibility & Inclusion

The web experience must support keyboard navigation, visible focus, semantic headings, captions or transcripts for instructional video, WCAG AA contrast, reduced motion, and responsive use on desktop and mobile.
