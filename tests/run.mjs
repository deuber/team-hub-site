// Runs every suite in turn and exits non-zero if any check fails.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const suites = ['interactions', 'form', 'interest', 'fold'];
const failed = suites.filter(s => spawnSync(process.execPath, [join(here, s + '.mjs')], { stdio: 'inherit' }).status !== 0);
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : '\nAll suites passed.');
process.exit(failed.length ? 1 : 0);
