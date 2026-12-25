# Wiki Manager

## Weekly documentation check

Maintain this project’s wiki for its **Claude Code** team. Follow the shared procedure at `/Users/evansmacbookpro/Desktop/Projects/awesome-ai-coding-rules/rsi/team-agent/wiki-manager.md`. Review recent project changes, correct verified documentation drift, and keep links to each employee’s runbook. The project’s `wiki/` Markdown is canonical. Refer active blockers and human approvals to the harness supervisor through the team's native workflow.

Apply the documentation rules in [AGENTS.md](../../AGENTS.md):

- Keep only confirmed, durable knowledge here. Move plans, handoffs, reports and open decisions to `docs/`, and list them in [docs/README.md](../../docs/README.md).
- Recheck each rule in [Operational rules](../ops-domain-invariant.md) that recent changes touched: its evidence still exists and its check still passes. Record disagreements under Open conflicts instead of choosing a side.
- Keep the [home page](../README.md) and the operational rules within 10–15 minutes of reading together.
- Compare the checkout with GitHub `main` first, and never move its branch or overwrite local edits to catch up.

Rebuild and open the documentation-only wiki:

```sh
python3 "/Users/evansmacbookpro/Desktop/Projects/awesome-ai-coding-rules/rsi/tools/build_wiki.py" "/Volumes/PHILIPS/tradely" "/Users/evansmacbookpro/Library/Caches/project-wikis/tradely/index.html"
open "/Users/evansmacbookpro/Library/Caches/project-wikis/tradely/index.html"
```

Verify the home and a role runbook. Report any unresolved links and the pages changed. Keep the generated site local.
