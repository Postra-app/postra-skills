// Writes plugins/postra/skills from skills/: the version of the plugin made
// for Claude's directory.
//
// It works with the Postra connector listed in that directory, which has no
// tools that make images or video. So two skills that are about those tools
// are left out, and the sentences about them are taken out of the others.
// Everything else is the same text, kept in one place: skills/.
//
// Run:   node scripts/build-directory-plugin.mjs
// Check: node scripts/build-directory-plugin.mjs --check   (CI; writes nothing)
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const target = join(root, 'plugins/postra/skills');
const LEFT_OUT = ['branded-post', 'promo-video'];

// A tool, or a sentence, that must not be in this version.
const NOT_HERE =
  /generateImage|generateVideo|createBranded|assembleVideo|triggerTool|ask_postra|aiAllowance|\bAI (?:image|video|graphic)|allowance|full Postra server|from the Claude directory/i;

// Each `from` must be found, or the skill has changed and this list with it.
const RULES = [
  [
    / When `integrationSchema` lists a tool under `tools` \(for example `boards` for Pinterest\), call `triggerTool` .*$/m,
    ' When `integrationSchema` lists a tool under `tools`, call that tool with the channel `id` (for example `listPinterestBoards`), show the user the names it returns, and use the `id` of the one they pick. A name is not an id.',
  ],
  [/, `generateImageTool` or `createBrandedDraft`\./, '.'],
  [/`mediaListTool`, `uploadFromUrlTool`\./, '`mediaListTool` or `uploadFromUrlTool`.'],
  [/^- \*\*AI images use the plan's monthly AI allowance\.\*\*.*\n/m, ''],
  [
    /^(- \*\*Moving and deleting need the user's yes\.\*\*).*$/m,
    '$1 `reschedulePost` (takes the post `id`) and `deletePost` (takes the post `group`) act at once: first name the post, its channel and its date, and wait for a yes in the chat.',
  ],
];
const SKILLS = {
  'blog-to-posts': [
    [/, with an optional branded graphic/, ''],
    [
      /^6\. \*\*Graphic \(optional\)\.\*\*.*$/m,
      '6. **Picture (optional).** Ask whether to add one: a file from the library (`mediaListTool`) or a public link (`uploadFromUrlTool`).',
    ],
  ],
  'daily-post': [
    [/, a public link \(`uploadFromUrlTool`\), or an AI graphic \([^)]*\)/, ' or a public link (`uploadFromUrlTool`)'],
  ],
  'plan-week': [
    [/, a link \(`uploadFromUrlTool`\) or an AI graphic \(`createBrandedDraft`\)/, ' or a link (`uploadFromUrlTool`)'],
  ],
  'repurpose-post': [
    [/, or offer a new graphic \([^)]*\)/, ', or ask for another file from the library or a public link (`uploadFromUrlTool`)'],
  ],
  'video-post': [
    [
      /^description: .*$/m,
      'description: Post a video the user already has with Postra, with the right cover and settings for each platform. Use when the user asks for a video post, a reel, a short or a TikTok for their channels with Postra.',
    ],
    [/^ {3}- \*\*Make one with AI:\*\*.*\n/m, ''],
    [/^2\. \*\*Call `generateVideoOptions`[\s\S]*?(?=^5\. )/m, ''],
    [/ \(from the library, a link, or an AI graphic\)/, ' (from the library or a link)'],
  ],
  'calendar-check': [
    [
      / They work in one of two ways, and the tool's own description says which:\n[\s\S]*$/,
      ' Both act at once: first name the post, its channel and its date, and wait for a yes in the chat.\n',
    ],
  ],
  'fix-failed-posts': [
    [/ If the tool shows a confirmation card, point the user to it; see "Moving/, ' See "Moving'],
    [/the list the channel's helper returns/, "the list the channel's tool returns"],
  ],
  'channel-report': [],
};

/** The numbered steps from 1 again, after some were taken out. */
const renumber = (text) => {
  let n = 0;
  let inSteps = false;
  return text
    .split('\n')
    .map((line) => {
      if (line.startsWith('## ')) inSteps = line === '## Steps';
      return inSteps ? line.replace(/^\d+\. /, () => `${(n += 1)}. `) : line;
    })
    .join('\n');
};

const problems = [];
const build = (skill) => {
  let text = readFileSync(join(root, 'skills', skill, 'SKILL.md'), 'utf8');
  const rules = text.includes('## Rules for every Postra tool call') ? RULES : [];
  for (const [from, to] of [...(SKILLS[skill] ?? []), ...rules]) {
    if (!from.test(text)) problems.push(`${skill}: nothing matches ${from}`);
    text = text.replace(from, to);
  }
  text = text.replace('(see the README of this repository)', '(the plugin brings the connector; they sign in once)');
  if (!SKILLS[skill]) problems.push(`${skill}: new skill, say in this script whether the directory version has it`);
  for (const line of renumber(text).split('\n')) {
    if (NOT_HERE.test(line)) problems.push(`${skill}: still says "${line.trim().slice(0, 120)}"`);
  }
  return renumber(text);
};

const built = new Map(
  readdirSync(join(root, 'skills'))
    .filter((skill) => !LEFT_OUT.includes(skill))
    .map((skill) => [skill, build(skill)])
);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

if (process.argv.includes('--check')) {
  const there = existsSync(target) ? readdirSync(target) : [];
  const stale = [...new Set([...there, ...built.keys()])].filter((skill) => {
    const file = join(target, skill, 'SKILL.md');
    return !built.has(skill) || !existsSync(file) || readFileSync(file, 'utf8') !== built.get(skill);
  });
  if (stale.length) {
    console.error(`Out of date: ${stale.join(', ')}. Run node scripts/build-directory-plugin.mjs`);
    process.exit(1);
  }
} else {
  rmSync(target, { recursive: true, force: true });
  for (const [skill, text] of built) {
    mkdirSync(join(target, skill), { recursive: true });
    writeFileSync(join(target, skill, 'SKILL.md'), text);
  }
}
console.log(`OK: ${built.size} skills in the directory version.`);
