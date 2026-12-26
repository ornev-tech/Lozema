/* <input id="Year"> */
import { DateYearEditor } from '@serenity-is/corelib';

/* The framework chooses a year. For a month and a year together, use the React component. */
const year = new DateYearEditor({ element: '#Year', minYear: '2020', maxYear: '2027', descending: true });
year.value = '2026';
