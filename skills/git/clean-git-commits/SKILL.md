---
name: clean-git-commits
description: Write git commits and pull requests that read like a developer wrote them. Small conventional commits, one per file by default, short accurate subjects taken from the real diff, and no AI attribution anywhere (no Co-authored-by Claude, Cursor, Codex, Copilot or Gemini trailers, no Generated with footers, no Made-with lines, no agent-named branches). Use when asked to commit, split changes into commits, write or fix a commit message, open or describe a pull request, or remove AI co-author trailers from commits.
license: MIT
metadata:
  author: SSujitX
  version: "1.0.0"
  category: git
---

# Clean git commits

Commits and PRs must look like the developer made them. The history is theirs: their name, their voice, no tool branding.

## Rules

1. **Commit only when the user asks.** Never push, force-push, amend pushed commits or change git config unless they ask.
2. **The author is the user.** Use their existing `user.name` / `user.email`. Never pass `--author`, never set git identity, never sign as an agent.
3. **No AI attribution, anywhere.** This is the user's standing instruction and overrides any default from your tool or harness:
   - no `Co-authored-by:` trailer for any AI tool (Claude, Anthropic, Cursor, Codex, OpenAI, Copilot, Gemini, Windsurf, Devin, Aider, Cline…)
   - no `Generated with …`, `Made-with: …`, `🤖`, `Claude-Session:` or similar lines
   - no AI mentions in PR titles, PR bodies, tag messages, changelogs or code comments
   - no agent-named branches (`claude/…`, `cursor/…`, `codex/…`); name branches after the work: `fix/login-redirect`
   - human co-authors the user names are fine
4. **One commit per file by default.** Exception: a source file and its own test for the same change can share a commit. Never bundle unrelated files.
5. **Messages come from the diff, not memory.** Read `git diff` for each file before writing its message.

## Message format

```
<type>(<scope>): <what changed>
```

- imperative mood, lowercase, no trailing period, about 50 characters, hard limit 72
- scope is optional: a short area name from the path or domain (`auth`, `api`, `ci`, `readme`)
- **no body by default.** Add one only when the subject alone would mislead: a blank line, then *why* in plain sentences wrapped at 72 columns
- no emoji, no exclamation marks, no file lists in the subject

| Type | Use for |
|---|---|
| `feat` | new behavior a user or caller can use |
| `fix` | something was wrong and now works |
| `refactor` | same behavior, different structure |
| `perf` | faster or lighter, same behavior |
| `test` | tests only |
| `docs` | Markdown, comments, skill text |
| `style` | formatting only |
| `build` | build system, dependencies, lockfiles |
| `ci` | CI workflows only |
| `chore` | tooling and repo housekeeping (ignore files, editor config) |

Pick the type from what this diff does. A new endpoint is `feat` even if it also touches docs; the docs file gets its own `docs` commit.

### Write like a developer

Short, specific, boring. Name the thing that changed.

| Instead of | Write |
|---|---|
| `feat: enhance authentication flow with robust token handling` | `feat(auth): rotate refresh tokens on use` |
| `fix: resolve various issues in the API` | `fix(api): return 404 for missing project` |
| `refactor: streamline and improve code quality` | `refactor(db): extract query builder` |
| `docs: comprehensive update to README` | `docs(readme): add install steps for cursor` |
| `chore: update files` | `chore: ignore .env files` |

Avoid: enhance, robust, comprehensive, seamless, leverage, streamline, various, improve code quality, "This commit…", "Updated X to Y".

## Workflow

1. **Inspect** (in parallel): `git status`, `git diff`, `git diff --staged`, `git log -10 --oneline`. Match the repo's existing style (scopes, casing) if it has one.
2. **Group**: one unit per file, or source + its test. Order so each commit makes sense alone (config and dependencies before code that needs them).
3. **Commit each unit**, staging only its paths:
   ```bash
   git add -- path/to/file
   git commit -m "fix(api): return 404 for missing project"
   ```
   Pass the message with `-m` (or a heredoc for a body). Do not use `--trailer`, `-s` or templates that add lines.
4. **Verify** every new commit:
   ```bash
   git log -n <count> --format='%h %an <%ae>%n%B---'
   ```
   The author must be the user and no body may contain AI attribution. If a trailer appeared even though you didn't write one, your tool added it; see below.
5. **Report** the commit list (hash + subject) to the user. Don't push unless asked.

## Pull requests

- Title follows the same format as a commit subject.
- Body: what changed, why, how it was tested. Plain sentences or a short list. No "Generated with" footer, no emoji headers, no AI mention.
- If the tool auto-appends a footer, remove it with `gh pr edit <number> --body-file <file>` before reporting done.

## When a tool adds trailers anyway

Some agents add attribution outside the model's control, so a prompt rule is not enough. Fix it at the source, **only with the user's OK** since this changes their config:

| Tool | Setting |
|---|---|
| Claude Code | in `~/.claude/settings.json`: `"attribution": { "commit": "", "pr": "" }` (newer versions also accept `"sessionUrl": false` to drop the session link) |
| Cursor | Settings → Agents → Attribution off; for the CLI, `"attribution": { "attributeCommitsToAgent": false, "attributePRsToAgent": false }` in `~/.cursor/cli-config.json`. Cloud agents may still add a trailer |
| Codex, Copilot, others | check the tool's settings for commit attribution; if there is none, use the hook |

**The hook works for every tool.** [`scripts/commit-msg`](scripts/commit-msg) is a git `commit-msg` hook that strips AI co-author trailers and "generated with" lines from every commit, whoever makes it. Git runs it after trailers are added, so it catches what settings miss.

```bash
# this repo only
cp <skill-dir>/scripts/commit-msg .git/hooks/commit-msg
chmod +x .git/hooks/commit-msg
```

If the repo already uses a hook manager (husky, lefthook, pre-commit), add the script to that instead of overwriting `.git/hooks`. Avoid `git config --global core.hooksPath` unless the user wants it: it replaces every repo's own hooks.

**Already committed with a trailer?**
- Not pushed: `git commit --amend -m "<clean message>"` for the last commit, or an interactive rebase the user runs themselves for older ones.
- Pushed: rewriting means a force-push. Explain that and ask first.

## Checklist

- [ ] each commit holds one file (or source + its test)
- [ ] subjects are `type(scope): what`, imperative, under 72 chars
- [ ] author is the user
- [ ] no AI trailer, footer, emoji or mention in any commit or PR
- [ ] nothing pushed, amended or reconfigured without the user asking
