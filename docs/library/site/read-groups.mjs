/* Groups of pages that live in folders of their own: groups/<folder>/. A folder is found by itself, no list has to be changed for it.
   See groups/README.md for what a folder may hold. */
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const home = path.join(path.dirname(fileURLToPath(import.meta.url)), 'groups');

export const folders = fs.readdirSync(home, { withFileTypes: true }).filter(one => one.isDirectory() && fs.existsSync(path.join(home, one.name, 'catalog.mjs'))).map(one => one.name).toSorted();

/** What the file `file` of every folder exports under `name`. A folder may do without the file. */
export const fromGroups = async (file, name) => {
  const found = [];
  for (const folder of folders) {
    const address = path.join(home, folder, file);
    if (!fs.existsSync(address)) continue;
    const { [name]: value } = await import(pathToFileURL(address).href);
    if (value === undefined) throw new Error(`docs/library/site/groups/${folder}/${file} does not export ${name}`);
    found.push({ folder, value });
  }
  return found;
};

/** Adds the entries of the folders to a list of names. Two pages of the same name are a mistake. */
export const joined = async (own, file, name) => {
  const all = { ...own };
  for (const { folder, value } of await fromGroups(file, name))
    for (const [key, one] of Object.entries(value)) {
      if (Object.hasOwn(all, key)) throw new Error(`docs/library/site/groups/${folder}/${file}: ${key} stands in another place already`);
      all[key] = one;
    }
  return all;
};
