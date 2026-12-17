import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = join(root, 'cli/node');
const read = name => readFileSync(name, 'utf8').replaceAll('\r\n', '\n');
const lock = JSON.parse(read(join(source, 'package-lock.json')));
const notices = [read(join(root, 'LICENSE'))];
for (const [name, pkg] of Object.entries(lock.packages)) {
  if (!name) continue;
  const license = name.endsWith('/require-from-string') ? 'license' : 'LICENSE';
  notices.push(name.slice('node_modules/'.length) + ' ' + pkg.version + '\n' + read(join(source, name, license)));
}

const result = await build({
  absWorkingDir: root,
  entryPoints: ['cli/node/kjlint.js'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  define: { KJLINT_BUNDLE_VERSION: JSON.stringify(lock.version) },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  footer: { js: '/*\n' + notices.join('\n').replaceAll('*/', '* /') + '\n*/' },
  minify: true,
  write: false
});
process.stdout.write(result.outputFiles[0].contents);
