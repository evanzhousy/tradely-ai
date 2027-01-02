# Tradely agent team

Tradely is run by a producer session and the nested sessions it starts in the Claude desktop app.
Each nested session gets one runbook from this folder as its system prompt. The owner makes every
decision that changes something outside this Mac.

This setup runs on the owner's Mac. Coding and checks now run
[in the cloud](../cloud-development.md) by default, so use it only when the owner asks for it.

## Roster

| Role | Session name | Runbook | Works in | When |
|---|---|---|---|---|
| Producer (lead) | the main session | this README | shared checkout | now |
| Software engineer | `tradely-sde` | [sde.md](sde.md) | its own worktree | now |
| QA engineer | `tradely-qa` | [qa.md](qa.md) | its own worktree, never edits product code | now |
| Growth analyst | `tradely-growth` | written when started, from the [PostHog analysis runbook](../../../docs/runbook/posthog-analysis.md) | read-only | when a release is live and the owner wants its reach measured |
| Film designer | `tradely-film` | written when started, from the [SVG animation runbook](../../../docs/runbook/create-svg-animation.md) | its own worktree | when the owner picks the next film work |

The producer starts the later roles at their trigger. Session ids and ticket status live on the
board, never in this file: the repository is public.

Release management stays with the producer and the SDE: the SDE prepares the candidate, QA accepts
it, and the producer pushes it on the owner's word. Add a separate release role only if releases
become frequent enough to need one.

## Coordination

The team uses the desktop app's nested sessions. Claude Code Agent Teams (`TeamCreate`, a shared
task list) is not enabled here, so it does not use them, and it has no Vercel Board.

- The producer starts each role with `start_session` and messages it by its `local_…` session id.
- A nested session's turn ends with a report, which reaches the producer as a note.
- The board `.team/BOARD.md` in the shared checkout is the shared task list. It is local only:
  `/.team/` is in `.git/info/exclude`. Only the producer writes it.

```text
owner ──decisions──▶ producer ──tickets──▶ tradely-sde ──local commit──▶ tradely-qa (accepts the SHA)
                       ▲                                                   │
                       └────────── verdict, findings QA-<n> ◀──────────────┘
producer ──integrates into local main ──▶ push on the owner's go ──▶ Vercel deploy ──▶ tradely-qa checks live
```

1. **The producer gives out every ticket.** Tickets are numbered `T<n>` on the board. Sessions
   report to the producer and never assign work to each other.
2. **Findings get ids.** QA numbers its findings `QA-<n>`. The producer turns a finding into a
   ticket.
3. **The SDE commits locally on its own branch.** QA tests that exact SHA on its own and gives a
   verdict. Then the producer brings it into local `main`. Only the producer moves local `main`.
4. **The owner's go names one exact SHA and covers that push only.** The producer pushes from its
   own session, because the permission check refuses an approval that reaches a session
   second-hand. A push to `main` deploys on Vercel.
5. **After a deploy,** the producer confirms the new build is live and QA checks it, including
   inside real Claude when the change touches the lesson view.

## What the producer does

- Keeps the board current: tickets, who holds the browser, what waits on the owner.
- Writes each brief with the goal, files, limits and what "done" means. Names the runbook as the
  session's system prompt, and gives the notes folder and the current browser holder.
- Relays the owner's decisions word for word, and puts decisions to the owner with a recommendation.
- Checks every report before telling the owner something is done: the files, the diff, the live
  state.
- Starts the later roles at their trigger and keeps the roster above current.

## Shared files

| What | Where |
|---|---|
| Repository and shared checkout | `/Volumes/PHILIPS/tradely`, origin `github.com/evanzhousy/tradely-ai` (public) |
| Hard project rules (override everything) | [`AGENTS.md`](../../../AGENTS.md) |
| Operational rules, with evidence and checks | [`wiki/ops-domain-invariant.md`](../../../wiki/ops-domain-invariant.md) |
| Board | `.team/BOARD.md` in the shared checkout (local only) |
| Reports from worktree sessions | `~/Library/Application Support/Claude/side-session-notes/<producer session id>/`, named in each brief |
| GIFs, captures and run reports | `/Volumes/PHILIPS/tradely-team-evidence/<YYYY-MM-DD>/<ticket>/`, outside the repository and on the external drive, because the Mac's own disk is nearly full |
| Project memory | `~/.claude/projects/-Volumes-PHILIPS-tradely/memory/MEMORY.md` |
| Existing procedures | [agent runbooks](../README.md) (browser E2E, new-user review, PostHog) and [`docs/runbook/`](../../../docs/runbook/README.md) (films) |

The options-traders pages read Neon when they are served; no post data is kept in the repository and
no task needs to push it. `origin/main` can still move between releases, so fetch it and compare
before you prepare one.

## Team rules (every role follows these)

1. `AGENTS.md` overrides every default:
   - Never add, restore or run unit tests.
   - Read the wiki rules for the area you are changing before you start.
   - Drafts, plans and reports go in `docs/`. Only confirmed, lasting rules go in `wiki/`.
   - A behaviour change updates its wiki rule and acceptance cases in the same change.
   - Commit after each implementation, one commit per part, staged by explicit path, with
     unrelated changes kept out.
   - Commits stay local.
   - After a browser check, give GIF evidence kept outside the repository.
2. Nothing leaves this Mac without the owner's explicit go for that exact action. That covers:
   - pushes (a push to `main` deploys) and Vercel
   - Neon, R2 media uploads, PostHog settings and Stripe
   - the Claude directory portal and Search Console requests
   - emails, messages and scheduled tasks

   A role title is not a go.
3. Never move the shared checkout's branch or HEAD, and never edit, stash or reset files there.
   Work in your own worktree.
4. Browser work uses the `ego-browser` skill, where the owner is signed in to claude.ai.
   - One session holds the browser at a time, and the producer hands it over.
   - Use your own tab. Never sign out, never close another session's tab, and never change account
     settings.
   - Decline non-essential cookies. Restore the locale and consent you changed.
5. Use Node 24: `export PATH=$HOME/.nvm/versions/node/v24.22.1/bin:$PATH` (the default `node` is
   22).
   - Run your own dev server on your own port. Never use or stop the owner's server on 8250.
   - Stop only the processes you started.
   - Run one film-audit command at a time per output folder.
6. Never print or store keys, OTPs, passwords, or learners' emails or ids. Link `.env`; never copy
   it.
7. Every turn ends with a report. Its first line is `STATUS: …`, under 300 characters, because the
   producer's note shows only the start. Full detail goes in a report file in the notes folder.

## Starting a session from a runbook

Start a fresh session with the runbook as its brief:

> Your system prompt is `ops/agent/team/<role>.md` in `/Volumes/PHILIPS/tradely`. Read it,
> `ops/agent/team/README.md` and `AGENTS.md`, then do ticket T<n>: …

Include the notes folder path and the current browser holder. A fresh session knows nothing else.
