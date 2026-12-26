declare module 'react' {
  interface CSSProperties {
    /** Sizes and counts that a page passes to a shared part. The design rules list the names and refuse colors. */
    [name: `--lz-${string}`]: string | number | undefined;
  }
}

/** Joins class names and leaves out what is not set. */
export const classes = (...names: (string | false | null | undefined)[]): string => names.filter(Boolean).join(' ');
