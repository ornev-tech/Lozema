/* The scripts of the site. Every page has one of its own that holds only what the page shows: the page of the button takes the example of the button,
   and what several pages use stands in files that they share. The builder writes these starting points itself, so a new component needs no line here. */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { folders } from './read-groups.mjs';

const exportsOf = file => new Set([...fs.readFileSync(file, 'utf8').matchAll(/^export (?:(?:const|function) (\w+)|\{([^}]*)\})/gm)].flatMap(([, name, list]) => (name ? [name] : list.split(',').map(one => one.trim()).filter(Boolean))));

const isAlone = one => Boolean(one.frame) || Boolean(one.framework);
/** The script of the page of one part. Pages around a frame share one, unless their playground has a rare control. */
export const partEntry = (one, pickers) => (isAlone(one) ? ['framed', ...pickers].join('-') : `part-${one.name}`);

/** `parts` are the pages, `states` their states, `packageOf` says which package a component comes from, `pickersOf` which rare controls the playground of a page has. The answer is the text of each starting point. */
export const entriesOf = ({ here, parts, states, packageOf, pickersOf }) => {
  /* A folder comes before samples.tsx, and that before scenes.tsx. */
  const places = [...folders.toReversed().map(folder => `groups/${folder}/samples.tsx`), 'samples.tsx', 'scenes.tsx'].map(file => ({ file, names: exportsOf(path.join(here, file)) }));
  const plays = exportsOf(path.join(here, 'play.tsx'));
  const placeOf = name => {
    const found = places.find(({ names }) => names.has(name));
    if (!found) throw new Error(`There is no example ${name} in docs/library/site`);
    return found.file;
  };
  const taking = names => ({
    imports: names.map((name, at) => `import { ${name} as sample${at} } from './${placeOf(name)}';`).join('\n'),
    samples: `{ ${names.map((name, at) => `${name}: sample${at}`).join(', ')} }`,
  });
  const picking = names => ({ imports: names.map(name => `import { ${name} as ${name}Control } from '${packageOf.get(name)}';`).join('\n'), pickers: names.length ? `, pickers: { ${names.map(name => `${name}: ${name}Control`).join(', ')} }` : '' });
  const start = (one, show, from) => {
    const { name } = one;
    const drawn = (states[name] ?? []).flatMap(([, , more]) => (more ? [more.draw ?? name] : []));
    const { imports, samples } = taking([...new Set([name, ...drawn])]);
    const isPlayed = plays.has(name);
    const home = packageOf.get(name);
    const picked = picking(show === 'showPart' ? pickersOf(one) : []);
    return `import { ${show} } from './start/${from}';
${imports}
${isPlayed ? `import { ${name} as play } from './play.tsx';` : ''}
${home ? `import { ${name} as component } from '${home}';` : ''}
${picked.imports}
${show}({ samples: ${samples}${isPlayed ? `, plays: { ${name}: play }` : ''}${home ? `, components: { ${name}: component }` : ''}${picked.pickers} });`;
  };
  /* The page with every component opens without the large parts, those with `later` in the catalog. It fetches them as soon as the rest stands there. */
  const ofAll = isLater => taking(parts.filter(one => !isAlone(one) && Boolean(one.later) === isLater).map(({ name }) => name));
  const all = ofAll(false);
  const later = ofAll(true);
  return {
    site: "import './start/shell';",
    guide: "import './start/guide';",
    coverage: "import './start/coverage';",
    'theme-editor': "import './start/theme-editor';",
    /* A whole page stands in a frame, so the page around it needs no example. */
    ...Object.fromEntries(parts.filter(isAlone).map(one => {
      const { imports, pickers } = picking(pickersOf(one));
      return [partEntry(one, pickersOf(one)), `import { showPart } from './start/part';\n${imports}\nshowPart({ samples: {}${pickers} });`];
    })),
    everything: `import { showEverything } from './start/everything';\n${all.imports}\nshowEverything({ samples: ${all.samples} }, () => import('entry:everything-later'));`,
    'everything-later': `${later.imports}\nexport const samples = ${later.samples};`,
    ...Object.fromEntries(parts.filter(one => !isAlone(one)).map(one => [partEntry(one), start(one, 'showPart', 'part')])),
    ...Object.fromEntries(parts.map(one => [`stage-${one.name}`, start(one, 'showStage', 'stage')])),
  };
};

/* A built package is one file, so a page with a button would load the calendar too. And whoever takes a part from the list of a package gets the files of all its parts.
   So every import goes straight to the source file of the part: `import * as L from '@lozema/react'` with `<L.Button>` becomes an import from actions/Button.tsx alone. */
const straight = root => {
  const home = path.join(root, 'src/Lozema.React');
  const { exports: packages } = JSON.parse(fs.readFileSync(path.join(home, 'package.json'), 'utf8'));
  const lists = new Map(Object.entries(packages).map(([name, { types }]) => {
    const file = path.join(home, types);
    const parts = [...fs.readFileSync(file, 'utf8').matchAll(/^export \{([^}]*)\} from '([^']+)'/gm)].flatMap(([, names, from]) => names.split(',').map(one => one.trim()).filter(one => one && !one.startsWith('type ')).map(one => {
      const [own, shown = own] = one.split(' as ');
      return [shown, { own, file: path.join(path.dirname(file), from) }];
    }));
    return [path.posix.join('@lozema/react', name), { file: file.replace(/\.ts$/, ''), parts: new Map(parts) }];
  }));
  const listOf = (from, folder) => lists.get(from) ?? (from.startsWith('.') ? [...lists.values()].find(({ file }) => file === path.resolve(folder, from)) : undefined);
  const take = ({ own, file }, name) => `import { ${own} as ${name} } from ${JSON.stringify(file)};`;
  return (text, folder) => {
    const more = [];
    const changed = text.replace(/^import \{([^}]*)\} from ['"]([^'"]+)['"];$/gm, (line, names, from) => {
      const list = listOf(from, folder);
      if (!list) return line;
      return names.split(',').map(one => one.trim()).filter(one => one && !one.startsWith('type ')).map(one => {
        const [name, here = name] = one.split(' as ');
        return list.parts.has(name) ? take(list.parts.get(name), here) : `import { ${one} } from ${JSON.stringify(from)};`;
      }).join(' ');
    });
    let all = changed;
    for (const [line, short, from] of changed.matchAll(/^import \* as (\w+) from ['"]([^'"]+)['"];$/gm)) {
      const list = listOf(from, folder);
      if (!list) continue;
      const used = new Set();
      /* Not after a dot, where it is a property. Three dots spread it. */
      all = all.replace(line, '').replace(new RegExp(`(?<![\\w$]|(?<!\\.\\.)\\.)${short}\\.(\\w+)`, 'g'), (whole, name) => {
        if (!list.parts.has(name)) return whole;
        used.add(name);
        return `${short}_${name}`;
      });
      more.push(...[...used].map(name => take(list.parts.get(name), `${short}_${name}`)));
    }
    return all + more.map(line => `\n${line}`).join('');
  };
};

/** Makes the scripts, in two steps. The builder divides whole files among the pages: whatever one example in samples.tsx takes, every page with another example of that file would load.
    So the first step cuts out for each page the examples that it shows, and the second one shares what is left. */
export const bundleEntries = async ({ root, here, entries, bundle, plugins, ...options }) => {
  const entryPoints = Object.fromEntries(Object.keys(entries).map(name => [name, `entry:${name}`]));
  const start = build => build.onResolve({ filter: /^entry:/ }, ({ path: name }) => ({ path: name.slice('entry:'.length), namespace: 'entry' }));
  const isOfExamples = /library\/site\/(groups\/[\w-]+\/)?(samples|play|scenes)\.tsx$/;
  const { outputFiles } = await bundle({ entryPoints, outdir: here, write: false, format: 'esm', jsx: 'automatic', charset: 'utf8', banner: {}, plugins: [{ name: 'cut', setup: build => {
    build.onResolve({ filter: /^entry:/ }, ({ path: name, kind }) => (kind === 'dynamic-import' ? { path: name, external: true } : null));
    start(build);
    build.onLoad({ filter: /.*/, namespace: 'entry' }, ({ path: name }) => ({ contents: entries[name], resolveDir: here, loader: 'js' }));
    build.onResolve({ filter: /.*/ }, ({ path: asked, resolveDir, importer }) => {
      const isNear = asked.startsWith('.');
      const file = isNear ? path.join(resolveDir, asked) : asked;
      /* The styles are files of their own, see make.mjs. */
      if (file.endsWith('.css')) return { path: 'none', namespace: 'no-styles' };
      if (isOfExamples.test(file)) return { path: file };
      /* The playground can change the properties of a component inside an example, see tried.tsx. */
      if (asked === 'react/jsx-runtime' && isOfExamples.test(importer)) return { path: path.join(here, 'tried'), external: true };
      /* What a file of examples takes from another one does nothing until it is used. The scripts in start/ do. */
      return { path: file, external: true, sideEffects: !isOfExamples.test(importer) };
    });
    build.onLoad({ filter: /.*/, namespace: 'no-styles' }, () => ({ contents: '' }));
    /* `export const ListPattern = inFrame(ListPage)` does nothing for a page that shows another example. */
    build.onLoad({ filter: isOfExamples }, ({ path: file }) => ({ contents: fs.readFileSync(file, 'utf8').replaceAll(/^(export const \w+(?:: \w+)? = )(?=\w+\()/gm, '$1/* @__PURE__ */ '), loader: 'tsx' }));
  } }] });
  const cut = new Map(outputFiles.map(file => [path.basename(file.path, '.js'), file.text]));
  const straighten = straight(root);
  const make = (names, splitting) => bundle({ entryPoints: Object.fromEntries(names.map(name => [name, `entry:${name}`])), splitting, entryNames: '[name]-[hash]', chunkNames: 'shared-[hash]', banner: {}, format: 'esm', jsx: 'automatic', charset: 'utf8', plugins: [{ name: 'entries', setup: build => {
    start(build);
    build.onLoad({ filter: /.*/, namespace: 'entry' }, ({ path: name }) => ({ contents: straighten(cut.get(name), here), resolveDir: here, loader: 'js' }));
    build.onLoad({ filter: /\.tsx?$/ }, ({ path: file }) => (file.includes('node_modules') ? null : { contents: straighten(fs.readFileSync(file, 'utf8'), path.dirname(file)), loader: file.endsWith('x') ? 'tsx' : 'ts' }));
    build.onResolve({ filter: /^@lozema\/react(\/|$)/ }, ({ importer }) => ({ errors: [{ text: `${path.relative(root, importer)} takes something from this package that its list does not name` }] }));
    build.onResolve({ filter: /\.css$/ }, () => ({ path: 'none', namespace: 'no-styles' }));
    build.onLoad({ filter: /.*/, namespace: 'no-styles' }, () => ({ contents: '' }));
  } }, ...plugins], ...options });
  /* The page with every component would load a hundred small files, which takes a phone longer than one large file. So it shares nothing with the others, and is divided only into what it opens with and what comes later. */
  const built = await Promise.all([make(Object.keys(entries).filter(name => !name.startsWith('everything')), true), make(['everything'], true)]);
  return { outputs: Object.assign({}, ...built.map(({ metafile }) => metafile.outputs)) };
};

/** What a page has to load for each starting point: its script, and what that one imports at once. `isWhole` counts what it loads a moment later too. */
export const filesOf = ({ outputs: made }, root, out) => {
  const outputs = Object.fromEntries(Object.entries(made).map(([file, output]) => [path.relative(path.join(out, 'assets'), path.resolve(root, file)), output]));
  const nameOf = file => path.relative(path.join(out, 'assets'), path.resolve(root, file));
  const found = new Map(Object.entries(outputs).flatMap(([file, { entryPoint }]) => (entryPoint?.startsWith('entry:') ? [[entryPoint.slice('entry:'.length), file]] : [])));
  return (name, isWhole = false) => {
    const script = found.get(name);
    if (!script) throw new Error(`The build made no script for ${name}`);
    const seen = new Set([script]);
    for (const file of seen) for (const one of outputs[file]?.imports ?? []) {
      if (one.external ? one.kind === 'import-statement' : one.kind === 'import-statement' || isWhole) seen.add(one.external ? path.basename(one.path) : nameOf(one.path));
    }
    return { script, before: [...seen].filter(file => file !== script) };
  };
};

export const hashOf = (...texts) => {
  const hash = createHash('sha256');
  for (const text of texts) hash.update(text);
  /* The host keeps a file for good that ends like this, see LozemaStaticFiles.cs. */
  return hash.digest('hex').slice(0, 8).toUpperCase();
};
