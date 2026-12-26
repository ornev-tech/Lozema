/* The free style sheets and scripts of the admin framework, as the application serves them at /Serenity.Assets/ and so on.
   They come from the NuGet packages, are checked against the hashes below and are never committed. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './source-files.mjs';

export const FRAMEWORK_VERSION = '10.19.0';
/* SHA-256 of each .nupkg. Change them together with the version in Directory.Packages.props. */
const PACKAGES = {
  'Serenity.Assets': '964b49ef2f425c2262bd99b6190266b48daa111b54f674a6011f6c8e16da58b7',
  'Serenity.Corelib': 'b52fb3cd8d5efff09ac847a4ab7e56350b7ea1d191513e0166d1750cb5339a57',
  'Serenity.Extensions': 'c30932d76b52d67cd8cbe8cc78902e5fb80452c52d3c17f7dfada4be4aff587a',
  'Serenity.SleekGrid': '48ee313a8ce123186cce2d8634813bdbcd1dea4725d649eb27e3494cd2c2aa3d',
};
const CACHE = path.join(ROOT, 'node_modules/.cache/framework', FRAMEWORK_VERSION);

async function download(name) {
  const id = name.toLowerCase();
  const file = `${id}.${FRAMEWORK_VERSION}.nupkg`;
  const restored = path.join(process.env.NUGET_PACKAGES ?? path.join(os.homedir(), '.nuget/packages'), id, FRAMEWORK_VERSION, file);
  if (fs.existsSync(restored)) return fs.readFileSync(restored);
  const url = `https://api.nuget.org/v3-flatcontainer/${id}/${FRAMEWORK_VERSION}/${file}`;
  /* curl, because it follows the proxy settings of the machine */
  return execFileSync('curl', ['-sSfL', '--retry', '3', url], { maxBuffer: 1 << 28 });
}

async function unpack(name) {
  const folder = path.join(CACHE, name);
  if (fs.existsSync(folder)) return;
  const bytes = await download(name);
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hash !== PACKAGES[name]) throw new Error(`${name} ${FRAMEWORK_VERSION} has the hash ${hash}, expected ${PACKAGES[name]}`);
  fs.mkdirSync(CACHE, { recursive: true });
  /* Unpacked beside its place and moved when complete, because several test files may start at once. */
  const work = fs.mkdtempSync(path.join(CACHE, `${name}-`));
  fs.writeFileSync(path.join(work, 'package.zip'), bytes);
  execFileSync('unzip', ['-qo', 'package.zip', 'staticwebassets/*'], { cwd: work });
  try {
    fs.renameSync(path.join(work, 'staticwebassets'), folder);
  } catch (error) {
    if (!fs.existsSync(folder)) throw error;
  }
  fs.rmSync(work, { recursive: true, force: true });
}

/** What the pages of the bridge need, as web address to folder: the framework, and the built files of the checkout in `root`. */
export async function bridgeFolders(root) {
  const bridge = path.join(root, 'src/Lozema.Bridge');
  if (!fs.existsSync(path.join(bridge, 'dist'))) return {};
  await Promise.all(Object.keys(PACKAGES).map(unpack));
  return {
    ...Object.fromEntries(Object.keys(PACKAGES).map(name => [`/${name}/`, path.join(CACHE, name)])),
    '/_content/Lozema.Bridge/': path.join(bridge, 'dist'),
    '/_content/flatpickr/': path.join(bridge, 'node_modules/flatpickr/dist'),
  };
}
