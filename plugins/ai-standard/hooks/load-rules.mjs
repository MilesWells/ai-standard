import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const pluginRoot = join(import.meta.dirname, '..');
const { hook_event_name: hookEventName } = JSON.parse(readFileSync(0, 'utf8'));
const rules = readFileSync(join(pluginRoot, 'rules/core.md'), 'utf8');
const additionalContext = rules.replaceAll('${CLAUDE_PLUGIN_ROOT}', pluginRoot);

console.log(JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext } }));
