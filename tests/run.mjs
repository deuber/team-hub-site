// Runs every suite in turn and exits non-zero if any check fails or any suite hangs.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const suites = ['interactions', 'form', 'interest', 'fold', 'video', 'refresh'];
const LIMIT = 3 * 60 * 1000;   // a suite normally takes well under a minute; past this it's treated as hung
const failed = [];
for (const s of suites) {
  const r = spawnSync(process.execPath, [join(here, s + '.mjs')], { stdio: 'inherit', timeout: LIMIT, killSignal: 'SIGTERM' });
  if (r.error?.code === 'ETIMEDOUT' || r.signal) { console.log(`\n${s}: TIMED OUT after ${LIMIT / 60000} minutes (counted as a failure)`); failed.push(s + ' (timed out)'); }
  else if (r.status !== 0) failed.push(s);
}
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : '\nAll suites passed.');
process.exit(failed.length ? 1 : 0);
