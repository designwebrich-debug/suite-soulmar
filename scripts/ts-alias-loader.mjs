import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const rootDir = process.cwd();

const hooksSource = `
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const rootDir = ${JSON.stringify(rootDir)};

function resolveWithExt(absPath) {
  for (const candidate of [absPath, absPath + '.ts', absPath + '.tsx', absPath + '.mjs', path.join(absPath, 'index.ts')]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const abs = path.join(rootDir, specifier.slice(2));
    const url = resolveWithExt(abs);
    if (url) return { url, shortCircuit: true };
  }
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL) {
    const baseDir = path.dirname(new URL(context.parentURL).pathname);
    const abs = path.resolve(baseDir, specifier);
    const url = resolveWithExt(abs);
    if (url) return { url, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
`;

const dataUrl = `data:text/javascript;base64,${Buffer.from(hooksSource).toString('base64')}`;
register(dataUrl, pathToFileURL(path.join(rootDir, 'package.json')));
void fs;
