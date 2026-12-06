#!/usr/bin/env node
// Validates every skill in skills/ against the Agent Skills spec (agentskills.io/specification)
// plus this repo's own rules. No dependencies. Usage: node scripts/validate-skills.mjs
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, dirname, basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = join(root, "skills");
const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${relative(root, file).replaceAll("\\", "/")}: ${msg}`);
const warn = (file, msg) => warnings.push(`${relative(root, file).replaceAll("\\", "/")}: ${msg}`);

// Find SKILL.md files the same way `npx skills` does: skills/<name>, skills/<cat>/<name>, skills/<cat>/<cat>/<name>
function findSkills(dir, depth = 1) {
  const found = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (!statSync(full).isDirectory()) continue;
    if (existsSync(join(full, "SKILL.md"))) found.push(full);
    else if (depth < 3) found.push(...findSkills(full, depth + 1));
  }
  return found;
}

// Minimal frontmatter parser: top-level `key: value` pairs and one level of nested maps.
function parseFrontmatter(text, file) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!m) return err(file, "missing YAML frontmatter (--- ... --- at the top)"), null;
  const data = {};
  let parent = null;
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const nested = line.match(/^\s+([\w-]+):\s*(.*)$/);
    const top = line.match(/^([\w-]+):\s*(.*)$/);
    if (top) {
      const [, key, raw] = top;
      if (raw === "") { data[key] = {}; parent = key; continue; }
      parent = null;
      const quoted = /^(["']).*\1$/.test(raw);
      if (!quoted && /: |\s#/.test(raw)) err(file, `frontmatter "${key}" contains ": " or " #"; quote the value or reword it so YAML parsers can read it`);
      data[key] = quoted ? raw.slice(1, -1) : raw;
    } else if (nested && parent) {
      data[parent][nested[1]] = nested[2].replace(/^(["'])(.*)\1$/, "$2");
    } else {
      err(file, `cannot parse frontmatter line: ${line}`);
    }
  }
  return { data, body: text.slice(m[0].length) };
}

if (!existsSync(skillsDir)) { console.error("skills/ directory not found"); process.exit(1); }
const skills = findSkills(skillsDir);
if (skills.length === 0) err(skillsDir, "no skills found");

const names = new Map();
const readme = existsSync(join(root, "README.md")) ? readFileSync(join(root, "README.md"), "utf8") : "";

for (const dir of skills) {
  const file = join(dir, "SKILL.md");
  const text = readFileSync(file, "utf8");
  const parsed = parseFrontmatter(text, file);
  if (!parsed) continue;
  const { data, body } = parsed;
  const folder = basename(dir);

  // name
  const name = data.name;
  if (!name) err(file, "missing required field: name");
  else {
    if (name.length > 64) err(file, `name is ${name.length} chars (max 64)`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) err(file, `name "${name}" must be lowercase a-z, 0-9 and single hyphens, no leading/trailing hyphen`);
    if (name !== folder) err(file, `name "${name}" must match its folder name "${folder}"`);
    if (names.has(name)) err(file, `duplicate skill name "${name}" (also in ${names.get(name)}); installed skills share one flat folder`);
    names.set(name, relative(root, dir));
    if (readme && !readme.includes(name)) err(file, `skill "${name}" is not listed in README.md`);
  }

  // description
  const desc = data.description;
  if (!desc) err(file, "missing required field: description");
  else {
    if (desc.length > 1024) err(file, `description is ${desc.length} chars (max 1024)`);
    if (!/use when/i.test(desc)) warn(file, 'description should say when to use the skill ("Use when ...")');
  }
  if (data.compatibility && data.compatibility.length > 500) err(file, "compatibility is over 500 chars");

  // body
  const lines = text.split(/\r?\n/).length;
  if (lines > 500) err(file, `SKILL.md is ${lines} lines (keep under 500; move detail to references/)`);
  if (!body.trim()) err(file, "SKILL.md body is empty");

  // relative links must resolve
  for (const [, target] of body.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    if (/^[a-z]+:/i.test(target)) continue;
    if (!existsSync(join(dir, target))) err(file, `broken link: ${target}`);
  }
  if (/\[\[[^\]]+\]\]/.test(body)) err(file, "uses [[wiki-links]]; use normal relative markdown links");

  // links inside references/
  const refDir = join(dir, "references");
  if (existsSync(refDir)) {
    for (const ref of readdirSync(refDir).filter((f) => f.endsWith(".md"))) {
      const refFile = join(refDir, ref);
      const refText = readFileSync(refFile, "utf8");
      for (const [, target] of refText.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
        if (/^[a-z]+:/i.test(target)) continue;
        if (!existsSync(join(refDir, target))) err(refFile, `broken link: ${target}`);
      }
    }
  }
}

// Claude Code plugin marketplace must point at real skills, and every skill should be in a plugin
const mpFile = join(root, ".claude-plugin", "marketplace.json");
if (existsSync(mpFile)) {
  let mp;
  try { mp = JSON.parse(readFileSync(mpFile, "utf8")); } catch (e) { err(mpFile, `invalid JSON: ${e.message}`); }
  if (mp) {
    const listed = new Set();
    for (const plugin of mp.plugins ?? []) {
      for (const p of plugin.skills ?? []) {
        const abs = join(root, plugin.source ?? "./", p);
        if (!existsSync(join(abs, "SKILL.md"))) err(mpFile, `plugin "${plugin.name}" lists ${p}, which has no SKILL.md`);
        listed.add(resolve(abs));
      }
    }
    for (const dir of skills) if (!listed.has(resolve(dir))) err(mpFile, `skill ${relative(root, dir).replaceAll("\\", "/")} is not in any plugin`);
  }
}

for (const w of warnings) console.warn(`warning  ${w}`);
for (const e of errors) console.error(`error    ${e}`);
console.log(`\n${skills.length} skill(s) checked, ${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
