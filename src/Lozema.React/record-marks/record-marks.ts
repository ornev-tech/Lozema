/* What stands beside the name of a record: ready marks, the flag and star of a person, and the states of a module.
   A file of its own: `import { RecordMark, MarkToggle, defineStatuses } from '@lozema/react/record-marks'`.
   Its styles are in `lozema-record-marks.css`, or `@lozema/core/record-marks.css`. */
export { RecordMark, type RecordMarkKind, type RecordMarkProps } from './RecordMark';
export { MarkToggle, type MarkToggleKind, type MarkToggleProps } from './MarkToggle';
export { StatusMark, type StatusMarkProps } from './StatusMark';
export { defineStatuses, type StatusDefinition, type Statuses } from './statuses';
