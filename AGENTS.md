# Agent instructions

## Instruction files

- AGENTS.md files are the only agent-instruction files in this repository: this
  file, plus nested AGENTS.md files that add rules for their own folder (for
  example `videos/*/AGENTS.md`). Do not create CLAUDE.md or other tool-specific
  copies; add new rules to the relevant AGENTS.md instead.
- Nested files and the runbooks in `ops/` and `docs/runbook/` add detail. They
  never relax the documentation, testing, Git or evidence rules below.

## Before you start

- Read [wiki/README.md](wiki/README.md), then the section of
  [wiki/ops-domain-invariant.md](wiki/ops-domain-invariant.md) that covers what
  you are about to change.
- If a task would break a rule there, stop and ask the owner. If the code already
  disagrees with a rule, report the conflict; do not pick a side silently.
- Exception: the blind [new-user review](ops/agent/new-user-review.md) must not
  read the wiki, the docs or the source first.

## Where work runs

- Write code and run checks in a Claude Code cloud container by default, not on
  the owner's Mac, which is short of memory. Follow
  [cloud development](ops/agent/cloud-development.md).
- Use the Mac only for a check the cloud cannot do, and ask the owner first.
- The X collector and the Gemini app's schedules stay on the Mac. Development
  work never starts, stops or reschedules them.

## Documentation

- **`docs/` is the default for written work.** When a task needs a plan, draft,
  handoff, report or decision note on file, put it in `docs/` and list it in
  [docs/README.md](docs/README.md). Do not add files nobody needs: a plan asked
  for in conversation can stay there.
- **`wiki/` holds durable knowledge only.** Promote something from `docs/` once
  the owner or the shipped code confirms it, and it will still matter in later
  work. Never put plans, handoffs, reports, dated status or open decisions there.
- **`wiki/schedule/` holds one runbook for each scheduled task**, the only source of truth for that task.
  Read its [rules](wiki/schedule/README.md) before you create, change or run one. The owner merges
  changes to these runbooks.
- **Update knowledge with the implementation.** A change that alters a rule,
  contract or user-visible behaviour also updates, in the same change, the wiki
  rule with its evidence and check, the affected contract in `docs/`, and the
  matching [acceptance cases](ops/agent/e2e-testing/e2e-test-cases.md). See
  Testing for what counts as a test here.
- Keep `wiki/README.md` and the pages it calls essential within 10–15 minutes of
  reading. Shorten or move text before adding more.
- One subject has one owner page. Link to it instead of copying it, and repair
  links when you move or delete a file. Check `scripts/` and source comments for
  paths into `docs/` before moving anything.
- This repository is public. Keep out customer data, revenue or traffic figures,
  secrets and private plans.

## Testing

- Do not add, restore, or run unit tests in this repository. Do not introduce
unit-test files, runners, configuration, or unit-test-only dependencies. Validate
changes with type checks, builds, lint/static checks, and user-observable/browser
acceptance checks where relevant.
- "Tests" in this repository means those static checks and the written acceptance
  cases. When behaviour changes, update the cases; never add a unit test instead.

## Git workflow

- Commit after each implementation. As soon as a change is implemented and its
  relevant validation passes, commit it before starting the next change or
  reporting back. When a task has several parts, make one commit per completed
  part rather than a single commit at the end.
- Apply this workflow to every implementation task automatically; do not wait
  for a separate user request or confirmation to commit.
- Keep unrelated user changes out of the commit.
- Commits stay local. Push or deploy only when the user asks. This also covers
  `npm run publish` in the `videos/` projects. In a cloud container, whose disk is
  temporary, push finished work to your own branch and open a pull request.

## Browser verification evidence

- After browser verification, provide GIF evidence showing the verified UI and
  interactions. Record the actual application or its local component preview,
  identify which environment was captured, and include the GIF in the final
  response with a link to the file.
- Do not generate browser E2E reports or store run reports, screenshots, GIFs,
  raw captures, or other test artifacts inside the repository. Keep them in an
  external temporary/output directory and link to the files from the final
  response. Do not commit those reports or artifacts.
