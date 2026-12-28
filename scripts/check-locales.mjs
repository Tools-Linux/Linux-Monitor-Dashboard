import { readdirSync, readFileSync } from 'node:fs';

const REFERENCE = 'fr';
const folder = new URL('../src/locales/', import.meta.url);

// Le nombre de formes du pluriel dépend de la langue : « count_one » et « count_few » sont une même clé
const PLURAL = /_(zero|one|two|few|many|other)$/;

function read(file) {
  const messages = new Map();
  for (const [section, texts] of Object.entries(JSON.parse(readFileSync(new URL(file, folder), 'utf8')))) {
    for (const [name, text] of Object.entries(texts)) {
      const key = `${section}.${name.replace(PLURAL, '')}`;
      const variables = messages.get(key) ?? new Set();
      if (text) for (const [variable] of text.matchAll(/\{\w+\}|<\/?\w+>/g)) variables.add(variable);
      if (text) messages.set(key, variables);
    }
  }
  return messages;
}

const list = (variables) => [...variables].sort().join(' ') || '(none)';
const reference = read(`${REFERENCE}.json`);
let failed = false;

for (const file of readdirSync(folder).filter((name) => name.endsWith('.json') && name !== `${REFERENCE}.json`)) {
  const messages = read(file);
  const problems = [];
  for (const [key, variables] of reference) {
    const translated = messages.get(key);
    if (!translated) problems.push(`missing: ${key}`);
    else if (list(translated) !== list(variables)) {
      problems.push(`different variables: ${key} expects ${list(variables)}, found ${list(translated)}`);
    }
  }
  for (const key of messages.keys()) if (!reference.has(key)) problems.push(`unknown: ${key}`);

  console.log(problems.length ? `${file}: ${problems.length} problem(s)` : `${file}: complete`);
  problems.forEach((problem) => console.log(`  ${problem}`));
  failed ||= problems.length > 0;
}

process.exitCode = failed ? 1 : 0;
