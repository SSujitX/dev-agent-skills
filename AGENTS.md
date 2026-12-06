# Agent instructions for this repository

This repo is a collection of Agent Skills (`SKILL.md`), not an application.

- Skills live in `skills/<category>/<skill-name>/SKILL.md`. The folder name must equal the `name` field.
- When adding or renaming a skill, also update `.claude-plugin/marketplace.json` and the skills table and badge count in `README.md`.
- Follow the rules in `CONTRIBUTING.md` (unique names, description under 1024 chars with "Use when ...", SKILL.md under 500 lines, long content in `references/`).
- Run `node scripts/validate-skills.mjs` after every change; it must report 0 errors.
