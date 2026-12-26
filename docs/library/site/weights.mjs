/* What a component adds to a page: itself and the parts of Lozema that it needs, packed alone and compressed. React and @lozema/core are not counted. */
import path from 'node:path';
import { gzipSync } from 'node:zlib';

/** The bytes of each named component. `files` are the entries of the package, `wanted` the names with their package. */
export const weigh = async ({ root, bundle, files, wanted }) => {
  const dir = path.join(root, 'src/Lozema.React');
  const one = async ({ name, from }) => {
    const { outputFiles } = await bundle({
      stdin: { contents: `export { ${name} } from '${files[from.replace('@lozema/react', '.')].types}';`, resolveDir: dir, loader: 'ts' },
      write: false, minify: true, format: 'esm', jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime', '@lozema/core'], banner: {},
    });
    return [name, gzipSync(outputFiles[0].contents).length];
  };
  return new Map(await Promise.all(wanted.map(one)));
};

const inKilobytes = (bytes, language) => new Intl.NumberFormat(language === 'ar' ? 'ar-u-nu-latn' : 'en', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(bytes / 1024);

/** The weight in a sentence. */
export const weightText = (bytes, language) => (language === 'ar'
  ? `يضيف وحده إلى الصفحة ${inKilobytes(bytes, language)} كيلوبايت مضغوطة، ومعها أجزاء تشترك فيها بقية المكونات فلا تُحمَّل مرتين.`
  : `Alone it adds ${inKilobytes(bytes, language)} KB to a page, compressed. That includes parts that other components share, which are loaded only once.`);
