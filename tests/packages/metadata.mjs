/* What stands in the packages: complete data for a registry, no missing file, no undeclared package, nothing of the application or of the private repository. */
import fs from 'node:fs';
import path from 'node:path';

const NAMES = ['core', 'react', 'bridge'];
/** The only packages that an application gets with Lozema, or has to bring. A new one is a decision, not an accident. */
const NEEDS = {
  core: { dependencies: [], peerDependencies: [] },
  react: { dependencies: ['@lozema/core'], peerDependencies: ['react', 'react-dom'] },
  bridge: { dependencies: ['@lozema/core'], peerDependencies: ['@lozema/react', '@serenity-is/corelib', '@serenity-is/sleekgrid', 'react', 'react-dom'] },
};
const FOREIGN = /Lozema\.Admin|lozema-enterprise|console\.lozema|License(Server|Key)|Npgsql|ConnectionString/i;

export function checkMetadata(place) {
  const wrong = [];
  for (const name of NAMES) {
    const folder = path.join(place, 'node_modules/@lozema', name);
    const about = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
    const has = file => fs.existsSync(path.join(folder, file));
    for (const field of ['description', 'keywords', 'homepage', 'bugs', 'repository', 'author']) if (!about[field]?.length && typeof about[field] !== 'object') wrong.push(`${name}: ${field} is missing`);
    if (about.license !== 'MIT') wrong.push(`${name}: the license is ${about.license}`);
    if (about.private !== true) wrong.push(`${name}: "private" is gone, so npm could publish it. That is the owner's decision`);
    for (const file of ['README.md', 'LICENSE', 'THIRD-PARTY-NOTICES.md']) if (!has(file)) wrong.push(`${name}: ${file} is missing`);
    for (const [entry, one] of Object.entries(about.exports)) for (const file of typeof one === 'string' ? [one] : Object.values(one)) if (!has(file)) wrong.push(`${name}: ${entry} names ${file}, which is not in the package`);
    for (const kind of ['dependencies', 'peerDependencies']) {
      const now = Object.keys(about[kind] ?? {}).toSorted();
      if (now.join() !== NEEDS[name][kind].join()) wrong.push(`${name}: ${kind} are ${now.join(', ') || 'none'}, expected ${NEEDS[name][kind].join(', ') || 'none'}`);
    }
    const declared = new Set([about.name, ...NEEDS[name].dependencies, ...NEEDS[name].peerDependencies]);
    for (const file of fs.readdirSync(folder, { recursive: true }).filter(one => /\.(js|css|ts|txt)$/.test(one) && !one.startsWith('node_modules'))) {
      const text = fs.readFileSync(path.join(folder, file), 'utf8');
      const found = FOREIGN.exec(text);
      if (found) wrong.push(`${name}: ${file} names ${found[0]}`);
      if (file.endsWith('.css') || file.endsWith('.txt')) continue;
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '');
      for (const [, from] of code.matchAll(/\b(?:from|import)\s*\(?\s*["'](@?[a-z][\w./-]*)["']/g)) {
        const wanted = from.split('/').slice(0, from.startsWith('@') ? 2 : 1).join('/');
        if (!declared.has(wanted)) wrong.push(`${name}: ${file} needs ${wanted}, which the package does not declare`);
      }
    }
  }
  if (wrong.length) throw new Error(`The packages are not right:\n${wrong.join('\n')}`);
  return 'data, files and needed packages are right';
}
