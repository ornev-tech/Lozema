/* Reads the properties of every component from its types and its code, so that a page of the library cannot say something else than the component does. */
import path from 'node:path';
import { SyntaxKind } from 'typescript/ast';
import { API } from 'typescript/sync';

/** Attributes of HTML that change how a component is used. The others are named together below the table. */
const fromHtml = new Set(['disabled', 'readOnly', 'maxLength', 'placeholder']);

/** What the playground can offer for a property: a switch, a list of values, a field, or nothing. */
const kindOf = (project, checker, type, text, node) => {
  const found = checker.getNonNullableType(type);
  const every = found.isUnionType() ? found.getTypes() : [found];
  /* An icon can also be a drawing. The playground offers those with a name. */
  const all = /\b(AnyIcon|IconName)\b/.test(text) ? every.filter(one => one.isStringLiteralType()) : every;
  if (all.every(one => one.isBooleanLiteralType()) || text === 'boolean') return { kind: 'boolean' };
  if (all.every(one => one.isStringLiteralType() || one.isNumberLiteralType())) {
    /* In the order of the source, which goes from the usual one to the others. */
    const source = found.getAliasSymbol()?.declarations[0]?.resolve(project)?.getText() ?? node?.type?.getText() ?? '';
    const place = value => source.indexOf(typeof value === 'string' ? `'${value}'` : String(value));
    return { kind: 'choice', values: all.map(one => one.value).toSorted((a, b) => place(a) - place(b)) };
  }
  if (text === 'string' || text === 'number') return { kind: text };
  if (text === 'ReactNode') return { kind: 'node' };
  return { kind: found.getCallSignatures().length > 0 ? 'event' : 'other' };
};

const plain = text => text.replace(/\bReact\.(?=\w)/g, '').replace(/\bNoInfer<(\w+)>/g, '$1').replace(/\s*\|\s*undefined\b/g, '').replace(/^\((.*)\)$/, (all, inner) => (/^[^()]*(\([^()]*\)[^()]*)*$/.test(inner) && !inner.startsWith(')') ? inner : all));

/** The words that TypeScript wrote for a type, or those of the source when they are shorter to read. */
const wordsOf = (checker, type, node) => {
  const written = node?.type?.getText?.();
  return plain((written && written.length < 200 ? written : checker.typeToString(type)).replace(/\s+/g, ' '));
};

/** The value that a property has when nobody gives it, from `({ size = 'md' })`. */
const defaultsOf = (project, signature) => {
  const [parameter] = signature.declaration?.resolve(project)?.parameters ?? [];
  const found = {};
  if (parameter?.name?.kind !== SyntaxKind.ObjectBindingPattern) return found;
  for (const one of parameter.name.elements) if (one.initializer) found[(one.propertyName ?? one.name).getText()] = one.initializer.getText();
  return found;
};

/** `@deprecated` and `@since` as they stand in the comment of a property. No tag means that nothing is known, and then nothing is said. */
const tagsOf = node => Object.fromEntries([...(node?.getFullText?.().match(/\/\*\*[\s\S]*?\*\//)?.[0] ?? '').matchAll(/@(deprecated|since)\s+([^\n*@]+)/g)].map(([, tag, text]) => [tag, text.trim()]));

const literal = node => {
  if (!node) return { value: true };
  const one = node.kind === SyntaxKind.JsxExpression ? node.expression : node;
  if (one.kind === SyntaxKind.StringLiteral) return { value: one.text };
  if (one.kind === SyntaxKind.NumericLiteral) return { value: Number(one.text) };
  if (one.kind === SyntaxKind.TrueKeyword) return { value: true };
  if (one.kind === SyntaxKind.FalseKeyword) return { value: false };
  return { bound: true };
};

/** Opens the source with the compiler. Call `close` when done. */
export const openTypes = root => {
  const api = new API({ cwd: root });
  const settings = path.join(root, 'tsconfig.json');
  const project = api.createSnapshot({ openProjects: [settings] }).getConfiguredProject(settings);
  const { checker } = project;

  const read = signature => {
    const [parameter] = signature.getParameters();
    if (!parameter) return { props: [], html: false };
    const defaults = defaultsOf(project, signature);
    let html = false;
    const props = [];
    const all = checker.getPropertiesOfType(checker.getTypeOfSymbol(parameter));
    const isBox = all.some(one => one.name === 'checked');
    for (const symbol of all) {
      const node = symbol.declarations[0]?.resolve(project);
      const isOwn = node && !node.getSourceFile().fileName.includes('/node_modules/');
      if (!isOwn) html = true;
      if (!isOwn && (isBox ? symbol.name !== 'disabled' : !fromHtml.has(symbol.name))) continue;
      const type = checker.getNonMissingTypeOfSymbol(symbol);
      const text = isOwn ? wordsOf(checker, type, node) : plain(checker.typeToString(checker.getNonNullableType(type)));
      const initial = defaults[symbol.name];
      const isOptional = Boolean(node?.questionToken ?? node?.postfixToken) || initial !== undefined;
      const kind = kindOf(project, checker, type, text, node);
      /* What a handler is given, by the names in the type. */
      const [call] = kind.kind === 'event' ? checker.getNonNullableType(type).getCallSignatures() : [];
      const gives = call?.getParameters().map(one => ({ name: one.name, type: plain((one.declarations[0]?.resolve(project)?.type?.getText() ?? checker.typeToString(checker.getTypeOfSymbol(one))).replace(/\s+/g, ' ')) }));
      const doc = isOwn ? symbol.getDocumentationComment(checker).replace(/\s+/g, ' ').trim() : '';
      /* A default that is worked out from other values says nothing to the reader. */
      props.push({ name: symbol.name, type: text, ...kind, ...(gives ? { gives, returns: checker.typeToString(checker.getReturnTypeOfSignature(call)) } : {}), ...(isOwn ? tagsOf(node) : {}), required: !isOptional, initial: initial && /^['\d[\]a-z,/ -]+'?$/i.test(initial) ? initial : undefined, doc });
    }
    /* First what must be given, then what changes the look, then what it reports. */
    const rank = one => (one.required ? 0 : 1) + (one.kind === 'event' ? 2 : 0);
    return { props: props.toSorted((a, b) => rank(a) - rank(b)), html };
  };

  /** @returns the components of a file with their properties. */
  const componentsOf = file => {
    const found = {};
    for (const symbol of checker.getExportsOfModule(checker.getSymbolOfSourceFile(path.join(root, file)))) {
      if (!/^[A-Z]/.test(symbol.name)) continue;
      const [signature] = checker.getTypeOfSymbol(symbol).getCallSignatures();
      if (signature) found[symbol.name] = read(signature);
    }
    return found;
  };

  /** Where the first `<Name ...>` stands in a piece of code, with its attributes, so that the playground can write them anew. */
  const tagOf = (code, name) => {
    const { sourceFile } = api.createSourceFile('/sample.tsx', code);
    let tag = null;
    const look = node => {
      if (tag) return;
      if ((node.kind === SyntaxKind.JsxOpeningElement || node.kind === SyntaxKind.JsxSelfClosingElement) && node.tagName.getText(sourceFile) === name) {
        tag = node;
        return;
      }
      node.forEachChild(look);
    };
    look(sourceFile);
    if (!tag) return null;
    const attributes = tag.attributes.properties.map(one => ({ name: one.name.getText(sourceFile), from: one.getStart(sourceFile), to: one.end, ...literal(one.initializer) }));
    const words = tag.kind === SyntaxKind.JsxOpeningElement && tag.parent.children.length === 1 && tag.parent.children[0].kind === SyntaxKind.JsxText ? tag.parent.children[0] : null;
    const hasContent = tag.kind === SyntaxKind.JsxOpeningElement;
    return { end: attributes.at(-1)?.to ?? tag.tagName.end, attributes, ...(hasContent ? { children: words ? { from: words.pos, to: words.end, value: words.text } : { bound: true } } : {}) };
  };

  /** Every attribute of `<name>` in a piece of code as it is written there. */
  const writtenIn = (code, name) => {
    const { sourceFile } = api.createSourceFile('/sample.tsx', code);
    const found = [];
    const look = node => {
      if ((node.kind === SyntaxKind.JsxOpeningElement || node.kind === SyntaxKind.JsxSelfClosingElement) && node.tagName.getText(sourceFile) === name) {
        for (const one of node.attributes.properties) if (one.name) found.push({ name: one.name.getText(sourceFile), text: one.getText(sourceFile).replace(/\s+/g, ' ') });
      }
      node.forEachChild(look);
    };
    look(sourceFile);
    return found;
  };

  return { componentsOf, tagOf, writtenIn, close: () => api.close() };
};
