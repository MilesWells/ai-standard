import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const projectRequire = createRequire(join(process.cwd(), 'package.json'));

export async function importFromProject(specifier) {
  const module = await import(pathToFileURL(projectRequire.resolve(specifier)).href);
  return { ...module.default, ...module };
}
