import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile, cp } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const source = path => readFile(join(root, path), 'utf8');
const files = {};

async function collect(folder = '') {
  const entries = await readdir(join(root, 'web', folder), { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    if (entry.name.startsWith('.')) continue;
    const name = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) await collect(name);
    else if (entry.isFile()) {
      const data = await readFile(join(root, 'web', name));
      const digest = createHash('sha256').update(data).digest('hex').slice(0, 20);
      files['/' + name] = { etag: `"${digest}"`, data: data.toString('base64') };
    }
  }
}

await collect();
if (!files['/index.html']) throw new Error('Missing web/index.html');
const modules = await Promise.all(['server/room.mjs', 'server/assets.mjs'].map(source));
const worker = modules.join('\n') + '\nexport default createSitesWorker(' + JSON.stringify(files) + ', handleD1Presence);\n';
const target = join(dist, 'server/index.js');
await mkdir(dirname(target), { recursive: true });
await writeFile(target, worker);
await mkdir(join(dist, '.openai'), { recursive: true });
await cp(join(root, '.openai/hosting.json'), join(dist, '.openai/hosting.json'));
await cp(join(root, 'drizzle'), join(dist, '.openai/drizzle'), { recursive: true });
console.log(`Bundled ${Object.keys(files).length} assets into the Sites Worker.`);
