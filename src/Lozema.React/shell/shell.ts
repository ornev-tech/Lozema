/* The frame of a whole application, its look, and links. A file of its own: `import { AppShell } from '@lozema/react/shell'`.
   The styles stand in `lozema-core.css`, or `@lozema/core/styles.css`. */
export { ThemeProvider, type ThemeProviderProps, type Density, type Look } from './ThemeProvider';
export { AppShell, type AppShellProps, type ShellNotice, type ShellPage, type ShellPerson, type ShellSection } from './AppShell';
export { Link, type LinkProps } from './Link';
