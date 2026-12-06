# Contributing to Dev Agent Skills

Thanks for helping! This repo collects [Agent Skills](https://agentskills.io) for app development (web, Android, iOS, macOS). Every skill must work in Claude Code, Codex, Cursor and any other agent that reads `SKILL.md`.

## Add a skill

1. **Pick a category** under `skills/`: `security`, `git`, `design`, `web`, `android`, `apple`, `backend`, or propose a new one.
2. **Copy the template**:
   ```bash
   mkdir -p skills/<category>/<skill-name>
   cp template/SKILL.template.md skills/<category>/<skill-name>/SKILL.md
   ```
3. **Fill in the frontmatter** and write the instructions.
4. **Register it**:
   - add the skill path to its category plugin in `.claude-plugin/marketplace.json` (create the plugin, e.g. `design-skills`, if the category is new)
   - add a row to the category table in `README.md` and bump the skills badge count
5. **Validate**: `node scripts/validate-skills.mjs` (CI runs the same check).

## Rules

### Naming
- `name` = folder name, lowercase letters, digits and single hyphens, max 64 characters.
- Names must be **unique across all categories**. Agents install skills into one flat folder, so the category disappears after install.
- Platform-specific skills start with the platform: `android-compose-architecture`, `macos-swiftui-menus`, `web-core-web-vitals`. Cross-platform skills need no prefix: `auth-best-practices`.

### Description (most important field)
- Max 1024 characters. The agent decides whether to load your skill from this text alone.
- Say **what it does**, then **"Use when ..."** with the tasks, frameworks and keywords people actually type.
- Don't use `: ` (colon + space) or ` #` inside the value unless you quote it; they break YAML parsers.

### Body
- Keep `SKILL.md` under 500 lines. Put long material (code samples, deep dives) in `references/` and link to it with a relative link.
- Prefer decision tables, checklists and short code over long prose.
- Credit your sources (articles, videos, docs) at the end.
- No secrets, no tracking, no instructions that make the agent run untrusted code.

## Pull requests

- One skill (or one fix) per PR.
- Explain what the skill teaches and how you tested it with at least one agent.
