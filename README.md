<div align="center">

# Dev Agent Skills

**Agent Skills for app development: web, Android, iOS and macOS.**<br>
`SKILL.md` best practices for Claude Code, OpenAI Codex, Cursor, GitHub Copilot and other AI coding agents.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Agent Skills spec](https://img.shields.io/badge/Agent%20Skills-SKILL.md-8A2BE2)](https://agentskills.io/specification)
[![Validate skills](https://github.com/SSujitX/dev-agent-skills/actions/workflows/validate.yml/badge.svg)](https://github.com/SSujitX/dev-agent-skills/actions/workflows/validate.yml)
[![Skills](https://img.shields.io/badge/skills-2-green)](#skills)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[Install](#install) · [Update](#update) · [Skills](#skills) · [How it works](#how-agent-skills-work) · [Contributing](CONTRIBUTING.md)

</div>

---

**Dev Agent Skills** is a collection of [Agent Skills](https://agentskills.io) for building web, Android, iOS and macOS apps. Each skill is a folder with a `SKILL.md` file. Your coding agent reads the skill's description at startup and loads the full instructions only when a task needs them.

- **Agents:** Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, Windsurf and any agent that reads `SKILL.md`
- **Platforms:** websites, web apps, React, Node/Express, Android, iOS and macOS
- **Format:** decision tables, checklists and code samples
- **Checked in CI:** every skill is validated against the [Agent Skills specification](https://agentskills.io/specification)

## Install

### All agents (recommended)

Use the [`skills`](https://github.com/vercel-labs/skills) CLI. It detects your agents and installs into the right folders:

Install every skill in this repo:

```bash
npx skills add SSujitX/dev-agent-skills
```

Or install one skill at a time:

```bash
npx skills add SSujitX/dev-agent-skills --skill auth-best-practices
```

```bash
npx skills add SSujitX/dev-agent-skills --skill clean-git-commits
```

Install globally (all projects) instead of the current project:

```bash
npx skills add SSujitX/dev-agent-skills -g
```

Target specific agents:

```bash
npx skills add SSujitX/dev-agent-skills -a claude-code -a codex -a cursor
```

### Claude Code plugin marketplace

Add the marketplace:

```text
/plugin marketplace add SSujitX/dev-agent-skills
```

Then install a plugin:

```text
/plugin install security-skills@dev-agent-skills
```

```text
/plugin install git-skills@dev-agent-skills
```

### Manual install

Copy a skill folder (for example `skills/security/auth-best-practices`) into your agent's skills directory:

| Agent | Project-level | User-level (global) |
|---|---|---|
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| OpenAI Codex | `.agents/skills/` | `~/.agents/skills/` |
| Cursor | `.agents/skills/` or `.cursor/skills/` | `~/.cursor/skills/` |
| GitHub Copilot | `.github/skills/` or `.agents/skills/` | `~/.copilot/skills/` |
| Gemini CLI | `.agents/skills/` | `~/.gemini/skills/` |
| Windsurf | `.windsurf/skills/` | `~/.codeium/windsurf/skills/` |

Copy the skill folder itself, not its category folder: `~/.claude/skills/auth-best-practices/SKILL.md`.

## Update

### All agents

Update every installed skill to the latest version:

```bash
npx skills update
```

Update globally installed skills only:

```bash
npx skills update -g
```

`update` refreshes skills you already have. To get a skill that was added to the repo later, install it once with `npx skills add SSujitX/dev-agent-skills --skill <skill-name>`.

### Claude Code plugins

Fetch the latest version of the marketplace:

```text
/plugin marketplace update dev-agent-skills
```

Then update each plugin:

```text
/plugin update security-skills@dev-agent-skills
```

```text
/plugin update git-skills@dev-agent-skills
```

Restart Claude Code to load the updated skills. From a terminal, use the same commands with `claude plugin` instead of `/plugin`.

## Skills

### Security

| Skill | What it does | Triggers on |
|---|---|---|
| [**auth-best-practices**](skills/security/auth-best-practices/SKILL.md) | Choose between sessions, JWT, OAuth 2.0 and OpenID Connect, and store tokens safely. Includes decision tables for web, mobile, microservices and "Sign in with Google", a mistakes checklist, and a [browser token storage guide](skills/security/auth-best-practices/references/browser-token-storage.md) with Express + React code for access/refresh tokens, rotation and the Axios 401 interceptor. | login, signup, logout, JWT, localStorage, refresh token, cookies, HttpOnly, SameSite, XSS, CSRF, OAuth, OIDC, PKCE, CORS, MERN |

### Git

| Skill | What it does | Triggers on |
|---|---|---|
| [**clean-git-commits**](skills/git/clean-git-commits/SKILL.md) | Commits and pull requests that read like a developer wrote them: one conventional commit per file, short subjects taken from the real diff, and no AI attribution (no Co-authored-by Claude, Cursor, Codex or Copilot trailers, no "Generated with" footers). Ships a [`commit-msg` hook](skills/git/clean-git-commits/scripts/commit-msg) that strips AI trailers from every commit, whichever tool made it. | commit, split commits, commit message, conventional commits, pull request, Co-authored-by, AI attribution |

Have a skill idea? [Open an issue](https://github.com/SSujitX/dev-agent-skills/issues) or send a PR.

## How Agent Skills work

1. At startup your agent reads only each skill's `name` and `description` (a few dozen tokens each).
2. When your request matches a description ("add Google login to my React app"), the agent loads that skill's full `SKILL.md`.
3. Longer material in `references/` is read only when the task needs it, so skills stay cheap on context.

Skills are plain Markdown, so you can read, fork and edit them.

## Repository structure

```text
dev-agent-skills/
├── skills/
│   └── security/                       # one folder per category
│       └── auth-best-practices/        # one folder per skill (folder name = skill name)
│           ├── SKILL.md                # required: frontmatter + instructions
│           └── references/             # optional: loaded on demand
│               └── browser-token-storage.md
│   └── git/
│       └── clean-git-commits/
│           ├── SKILL.md
│           └── scripts/commit-msg      # optional: helper scripts
├── .claude-plugin/marketplace.json     # Claude Code plugins (one per category)
├── template/SKILL.template.md          # starting point for new skills
├── scripts/validate-skills.mjs         # spec + repo checks, runs in CI
└── .github/workflows/validate.yml
```

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the skill format, naming rules and how to run the validator:

```bash
node scripts/validate-skills.mjs
```

## FAQ

**What is a SKILL.md file?**
A Markdown file with YAML frontmatter (`name`, `description`) that follows the open [Agent Skills specification](https://agentskills.io/specification). Claude, Codex, Cursor, Copilot and many other agents read the same format.

**Do these skills work with Claude Code, Codex and Cursor at the same time?**
Yes. `npx skills add` installs them for every agent it detects, or copy the folders manually using the table above.

**Should I store a JWT in localStorage?**
Usually not. See [auth-best-practices](skills/security/auth-best-practices/SKILL.md) and its [browser token storage guide](skills/security/auth-best-practices/references/browser-token-storage.md) for what to do instead.

**How do I stop AI agents adding Co-authored-by to my commits?**
Install [clean-git-commits](skills/git/clean-git-commits/SKILL.md). It tells the agent not to add attribution, lists the settings for Claude Code and Cursor, and includes a `commit-msg` hook that removes AI trailers no matter which tool adds them.

**Sessions or JWT?**
For most web apps, server-side sessions in a secure cookie. JWT access tokens fit APIs used by mobile apps or multiple services. The skill has a full decision table.

## Credits

The `auth-best-practices` skill is based on two videos by [Time To Program](https://www.youtube.com/@timetoprogram-yt):
[Sessions vs JWT vs OAuth Explained](https://www.youtube.com/watch?v=KKlLRN58Dhw) and
[Stop Storing JWTs in localStorage](https://www.youtube.com/watch?v=7Nn7q5G11jk).

## License

[MIT](LICENSE) © [Sujit Biswas](https://github.com/SSujitX)

---

<sub>Keywords: agent skills, Claude skills, Claude Code skills, Codex skills, Cursor skills, Copilot skills, SKILL.md, AI coding agent, app development, web development, Android, iOS, macOS, authentication, authorization, JWT, OAuth 2.0, OpenID Connect, security best practices, git commits, conventional commits, commit messages, Co-authored-by.</sub>
