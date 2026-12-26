/* On every page: the header, the menu and the search. */
import { startShell } from '@lozema/core';
import { finder } from '../find';
import { language } from './page';

startShell({ search: finder(language, new URL('./', import.meta.url).href) });
