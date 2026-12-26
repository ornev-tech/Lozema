/** @jsxImportSource react */
import { iconClass, iconPath, type AnyIcon } from '@lozema/core';

export interface IconProps {
  name: AnyIcon;
  /** In pixels. Without it the icon is as large as the text beside it. */
  size?: 16 | 20 | 24 | undefined;
  /** Only for an icon that stands alone and says something. Beside a text, or in a button with a name, it stays decoration. */
  label?: string | undefined;
}
/** A line icon. */
export function Icon({ name, size, label }: IconProps) {
  return (
    <svg className={iconClass(name) + (size ? ` lz-icon-${size}` : '')} viewBox="0 0 24 24" role={label && 'img'} aria-label={label} aria-hidden={!label || undefined}>
      <path d={iconPath(name)} />
    </svg>
  );
}
