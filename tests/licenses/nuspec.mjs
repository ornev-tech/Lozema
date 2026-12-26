/* Packages that name their license by a file or an old address. Each was read by a person; a new version is checked by name. */
const READ = new Map([
  ['FastMember', 'Apache-2.0'],
  ['NUglify', 'BSD-2-Clause'],
]);

export const licenseOf = (name, nuspec) => nuspec.match(/<license type="expression">([^<]+)</)?.[1] ?? READ.get(name) ?? 'unknown';
