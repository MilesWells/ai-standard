import { parseArgs } from 'node:util';
import { importFromProject } from './import-from-project.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { slot: { type: 'string' }, 'slot-props': { type: 'string', default: '{}' } },
});
const [options, props = {}] = positionals.map((json) => JSON.parse(json));
const { slot } = values;
const slotProps = JSON.parse(values['slot-props']);
const { tv } = await importFromProject('tailwind-variants');

const classesIn = (text) => (text ?? '').split(/\s+/).filter(Boolean);
const call = (recipe) => (slot ? recipe(props)[slot](slotProps) : recipe(props));

const merged = classesIn(call(tv(options)));
const unmerged = classesIn(call(tv(options, { twMerge: false })));

const remaining = [...merged];
const lines = unmerged.reduceRight((traced, className) => {
  const keptAt = remaining.lastIndexOf(className);
  if (keptAt !== -1) remaining.splice(keptAt, 1);
  return [`${keptAt === -1 ? 'removed' : 'kept   '}  ${className}`, ...traced];
}, []);

console.log(lines.join('\n'));
console.log(`\nresult: ${merged.join(' ')}`);
