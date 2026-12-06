// Checks that every skill names only tools Postra's MCP server offers.
//
// The tools are read from the published tools page
// (https://postra.co.uk/docs/mcp/tools/): the first column of its tables.
// Every word in backticks in a SKILL.md must be one of those tools or a
// word listed in scripts/known-terms.txt. A tool that was renamed or
// removed from Postra then fails here instead of breaking a skill quietly.
//
// Run: node scripts/check-tools.mjs   (Node 18 or newer, no dependencies)
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS_PAGE = process.env.TOOLS_PAGE || 'https://postra.co.uk/docs/mcp/tools/';
const root = fileURLToPath(new URL('..', import.meta.url));

const response = await fetch(TOOLS_PAGE);
if (!response.ok) {
  console.error(`Could not read ${TOOLS_PAGE}: HTTP ${response.status}`);
  process.exit(1);
}
const page = await response.text();
// First cell of each table row: <tr><td><code>name</code></td>
const tools = new Set(
  [...page.matchAll(/<tr>\s*<td>\s*<code>([A-Za-z_][A-Za-z0-9_]*)<\/code>\s*<\/td>/g)].map((m) => m[1])
);
// The page lists 16 tools today. Far fewer means the page changed shape and
// this check would let anything through.
if (tools.size < 10) {
  console.error(`Found only ${tools.size} tools on ${TOOLS_PAGE}; has the page changed?`);
  process.exit(1);
}

const known = new Set(
  readFileSync(join(root, 'scripts/known-terms.txt'), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
);
for (const word of known) {
  if (tools.has(word)) {
    console.error(`scripts/known-terms.txt lists ${word}, which is a tool: remove it from the list.`);
    process.exit(1);
  }
}

const problems = [];
const used = new Set();
for (const skill of readdirSync(join(root, 'skills'))) {
  const file = join('skills', skill, 'SKILL.md');
  const lines = readFileSync(join(root, file), 'utf8').split('\n');
  lines.forEach((line, index) => {
    for (const [, word] of line.matchAll(/`([A-Za-z_][A-Za-z0-9_]*)`/g)) {
      if (tools.has(word)) used.add(word);
      else if (!known.has(word)) {
        problems.push(`${file}:${index + 1}: \`${word}\` is not a Postra tool (${TOOLS_PAGE}) and not in scripts/known-terms.txt`);
      }
    }
  });
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
const unused = [...tools].filter((tool) => !used.has(tool)).sort();
console.log(`OK: ${used.size} of ${tools.size} tools named in the skills, all of them on the tools page.`);
if (unused.length) console.log(`Tools no skill names: ${unused.join(', ')}`);
