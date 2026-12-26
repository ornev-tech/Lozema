/* Periods that are kept as rules. A file of its own: `import { DynamicDateRange } from '@lozema/react/dynamic-dates'`.
   It needs no style sheet of its own. The server reads the same rules with `DateRule` of the C# package. */
export { DynamicDateRange, useDateRule, type DateOffer, type DynamicDateRangeProps } from './DynamicDateRange';
export { readDateRule, resolveRange, type DateRule, type DateUnit } from './read';
export { describeRange, describeRule } from './rules';
