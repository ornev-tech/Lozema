/** The six themes. The id is what is stored and written to `data-lz-theme`; it never changes, even when a name does. */
export const themes = [
  { id: 'azure-accessible', dark: false, name: { ar: 'هالي بلو', en: 'Haly Blue' } },
  { id: 'haly', dark: false, name: { ar: 'هالي تيل', en: 'Haly Teal' } },
  { id: 'haly-red', dark: false, name: { ar: 'هالي ريد', en: 'Haly Red' } },
  { id: 'lozema-white', dark: false, name: { ar: 'هالي وايت', en: 'Haly White' } },
  { id: 'azure-classic', dark: false, name: { ar: 'هالي بلو كلاسيك', en: 'Haly Blue Classic' } },
  { id: 'azure-dark', dark: true, name: { ar: 'هالي بلو دارك', en: 'Haly Blue Dark' } },
] as const;

export type ThemeId = (typeof themes)[number]['id'];

/** High contrast is a mode a person turns on over any theme, not a seventh theme. */
export const highContrast = 'contrast';

export const defaultTheme: ThemeId = 'azure-accessible';

export const isThemeId = (value: unknown): value is ThemeId => themes.some(t => t.id === value);

/** What a person has chosen, as it is saved. */
export type ThemeChoice = {
  theme: ThemeId;
  /** High contrast, on top of the chosen theme. */
  contrast?: boolean;
  /** Follow the device: Haly Blue Dark while the device is dark. */
  device?: boolean;
};

/** The value of `data-lz-theme` for a choice. High contrast comes first, then the device, then the named theme. */
export const shownTheme = ({ theme, contrast, device }: ThemeChoice, deviceIsDark = false): ThemeId | typeof highContrast => {
  if (contrast) return highContrast;
  return device && deviceIsDark ? 'azure-dark' : theme;
};
