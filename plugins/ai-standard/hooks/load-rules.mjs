import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const { hook_event_name: hookEventName } = JSON.parse(readFileSync(0, 'utf8'));
const additionalContext = readFileSync(join(import.meta.dirname, '../rules/core.md'), 'utf8');

console.log(JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext } }));
