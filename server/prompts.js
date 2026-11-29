'use strict';

// Loads LLM prompts from /prompts/*.md so every agent (the app, the content
// generator scripts, and the humans/AIs editing them) shares one source.
// Placeholders look like {{name}} and are filled from `vars`; an unknown
// placeholder is an error, so typos fail loudly instead of reaching the LLM.

const fs = require('fs');
const path = require('path');

const PROMPTS_DIR = path.join(__dirname, '..', 'prompts');
const cache = new Map();

function readPrompt(name) {
  if (!cache.has(name)) {
    const file = path.join(PROMPTS_DIR, `${name}.md`);
    cache.set(name, fs.readFileSync(file, 'utf8'));
  }
  return cache.get(name);
}

function loadPrompt(name, vars = {}) {
  return readPrompt(name).replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in vars)) throw new Error(`prompt "${name}" needs {{${key}}}`);
    return vars[key];
  });
}

module.exports = { loadPrompt, PROMPTS_DIR };
