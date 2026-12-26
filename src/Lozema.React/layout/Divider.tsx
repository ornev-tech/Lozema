/** @jsxImportSource react */
import type { AnyIcon } from '@lozema/core';
import { Icon } from '../index';
import { classes } from '../shared/styles';

export interface DividerProps {
  /** A word or two on the line, such as "or" between two ways to sign in. */
  label?: string | undefined;
  icon?: AnyIcon | undefined;
  /** Where the words stand on the line. */
  align?: 'start' | 'center' | 'end' | undefined;
  /** Between things that stand side by side. Its height is that of the row. */
  vertical?: boolean | undefined;
  thickness?: 'thin' | 'medium' | 'thick' | undefined;
  /** The color, by its role: `subtle` inside a card, `strong` between parts of a page, `accent` for the one that matters. */
  tone?: 'subtle' | 'default' | 'strong' | 'accent' | undefined;
  /** Room on both sides of the line. */
  spacing?: 'none' | 'near' | 'usual' | 'far' | undefined;
  /** Only for the eye. A screen reader does not hear of the line, but it reads the words. */
  decorative?: boolean | undefined;
}

/** A line between two parts. */
export function Divider({ label, icon, align = 'center', vertical = false, thickness = 'thin', tone = 'default', spacing = 'usual', decorative = false }: DividerProps) {
  const className = classes('lz-divider', vertical && 'lz-divider-vertical', align !== 'center' && `lz-divider-${align}`, thickness !== 'thin' && `lz-divider-${thickness}`, tone !== 'default' && `lz-divider-${tone}`, spacing !== 'usual' && `lz-divider-${spacing}`);
  const isEmpty = !label && !icon;
  if (isEmpty && !decorative) return <hr className={className} aria-orientation={vertical ? 'vertical' : undefined} />;
  /* A separator is read by its name; what stands inside it is not. Without that role the words are read as any others. */
  const role = decorative ? (isEmpty ? { 'aria-hidden': true } : {}) : { role: 'separator', 'aria-orientation': vertical ? 'vertical' as const : undefined, 'aria-label': label };
  return (
    <div className={className} {...role}>
      {isEmpty ? null : <span>{icon ? <Icon name={icon} /> : null}{label ? <bdi>{label}</bdi> : null}</span>}
    </div>
  );
}
