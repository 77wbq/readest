import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

// Kuromoji.js 0.1.2, pinned with its matching IPADIC files and licenses.
const revision = '71ea8473bd119546977f22c61e4d52da28ac30a6';
const dest = 'public/vendor/kuromoji';
const files = [
  'build/kuromoji.js',
  'LICENSE-2.0.txt',
  'NOTICE.md',
  'dict/base.dat.gz',
  'dict/check.dat.gz',
  'dict/tid.dat.gz',
  'dict/tid_pos.dat.gz',
  'dict/tid_map.dat.gz',
  'dict/cc.dat.gz',
  'dict/unk.dat.gz',
  'dict/unk_pos.dat.gz',
  'dict/unk_map.dat.gz',
  'dict/unk_char.dat.gz',
  'dict/unk_compat.dat.gz',
  'dict/unk_invoke.dat.gz',
];

await mkdir(dest + '/dict', { recursive: true });
for (const file of files) {
  const path = dest + '/' + file.replace(/^build\//, '');
  if ((await readFile(path + '.rev', 'utf8').catch(() => '')) === revision &&
      (await readFile(path).catch(() => null))?.length) continue;
  const url = 'https://raw.githubusercontent.com/takuyaa/kuromoji.js/' + revision + '/' + file;
  const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error(file + ' download failed (' + response.status + ')');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (file.endsWith('.gz')) gunzipSync(bytes);
  await writeFile(path, bytes);
  await writeFile(path + '.rev', revision);
}
