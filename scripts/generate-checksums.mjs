#!/usr/bin/env node
/**
 * Generates SHA-256 checksums for REAL release artifacts.
 * Fails loudly if a required file is missing or empty — no placeholder files are ever accepted.
 * Usage: node scripts/generate-checksums.mjs [outputFile] [artifact ...]
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';

const REQUIRED = [
  'NoInfoAssistant-Setup-1.0.0.exe',
  'NoInfoAssistant-Portable-1.0.0.exe',
  'NoInfoAssistant-1.0.0.apk',
  'NoInfoAssistant-1.0.0.aab',
];

const args = process.argv.slice(2);
const output = args[0] ?? 'release-assets/checksums.txt';
const files = args.length > 1 ? args.slice(1) : REQUIRED.map(name => path.join('release-assets', name));

const lines = ['# SHA-256 checksums — NoInfoAssistant 1.0.0', '# Generated from real build artifacts', ''];
const missing = [];

for (const file of files) {
  if (!existsSync(file) || statSync(file).size === 0) {
    missing.push(file);
    continue;
  }
  const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
  lines.push(`${hash}  ${path.basename(file)}`);
  console.log(`${hash}  ${file}`);
}

if (missing.length) {
  console.error(`ERROR: missing or empty artifacts:\n${missing.join('\n')}`);
  console.error('No checksums file was written. Build the real artifacts first.');
  process.exit(1);
}

writeFileSync(output, `${lines.join('\n')}\n`, 'utf8');
console.log(`\nWrote ${output}`);
