/** @jsxImportSource react */
import { defaultTheme, directionOf, shownTheme, type Direction, type ThemeChoice, type ThemeId } from '@lozema/core';
import { createContext, useInsertionEffect, useSyncExternalStore } from 'react';
import { LozemaProvider, type LozemaProviderProps } from '../index';

export type Density = 'regular' | 'compact' | 'touch';
/** One of the themes, high contrast, or the dark theme while the device is dark. */
export type Look = ThemeId | 'contrast' | 'device';

export const lookOf = ({ theme, contrast, device }: ThemeChoice): Look => (contrast ? 'contrast' : device ? 'device' : theme);
/** The look that the application asks for. Without one, the frame shows what the person chose on this device. */
export const LookContext = createContext<Look | undefined>(undefined);

export interface ThemeProviderProps extends LozemaProviderProps {
  /** The theme of the page. Leave it out to keep what the page or the frame shows. */
  theme?: Look | undefined;
  /** The size of buttons and fields. Without it a finger gets larger ones and a mouse the regular ones. */
  density?: Density | undefined;
  /** Only for a page that must not follow its language. */
  direction?: Direction | undefined;
  /** Draws a box with a look of its own, instead of changing the whole page. */
  part?: boolean | undefined;
}

const dark = '(prefers-color-scheme: dark)';
const follow = (tell: () => void) => {
  const query = matchMedia(dark);
  query.addEventListener('change', tell);
  return () => query.removeEventListener('change', tell);
};

/** Sets language, direction, theme and density for the whole page, or for a part of it, and everything of `LozemaProvider` with them. */
export function ThemeProvider({ theme, density, direction, part, language, children, ...rest }: ThemeProviderProps) {
  const isDark = useSyncExternalStore(follow, () => matchMedia(dark).matches, () => false);
  const shown = theme && (theme === 'contrast' || theme === 'device' ? shownTheme({ theme: defaultTheme, [theme]: true }, isDark) : theme);
  const dir = direction ?? directionOf(language);
  /* Before the effects of the parts inside, because a grid reads the direction of the page when it starts. */
  useInsertionEffect(() => {
    if (part) return undefined;
    const { documentElement: root } = document;
    root.lang = language;
    root.dir = dir;
    if (shown) root.dataset['lzTheme'] = shown;
    if (!density) return undefined;
    root.dataset['density'] = density;
    return () => { delete root.dataset['density']; };
  }, [part, language, dir, shown, density]);
  return (
    <LookContext value={theme}>
      <LozemaProvider language={language} {...rest}>
        {part ? <div className="lz-scope" lang={language} dir={dir} data-lz-theme={shown} data-density={density}>{children}</div> : children}
      </LozemaProvider>
    </LookContext>
  );
}
