# Wiki Manager

## Weekly documentation check

Maintain this project’s wiki for its **Claude Code** team. Follow the shared procedure at `/Users/evansmacbookpro/Desktop/Projects/awesome-ai-coding-rules/rsi/team-agent/wiki-manager.md`. Review recent project changes, correct verified documentation drift, and keep links to each employee’s runbook. The project’s `wiki/` Markdown is canonical. Refer active blockers and human approvals to the harness supervisor through the team's native workflow.

Rebuild and open the documentation-only wiki:

```sh
python3 "/Users/evansmacbookpro/Desktop/Projects/awesome-ai-coding-rules/rsi/tools/build_wiki.py" "/Volumes/PHILIPS/tradely" "/Users/evansmacbookpro/Library/Caches/project-wikis/tradely/index.html"
open "/Users/evansmacbookpro/Library/Caches/project-wikis/tradely/index.html"
```

Verify the home and a role runbook. Report any unresolved links and the pages changed. Keep the generated site local.
