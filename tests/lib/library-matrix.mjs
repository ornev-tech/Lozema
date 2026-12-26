/* What is looked at on every page of the library before a change can be merged. The tests run exactly this list, and the
   dashboard of the library counts from it, so the two cannot say different things. Staging gets nothing that did not pass. */
export const pageChecks = {
  languages: ['ar', 'en'],
  widths: [320, 390, 768, 1024, 1280, 1440, 1920],
  themes: ['haly', 'haly-red', 'lozema-white', 'azure-accessible', 'azure-classic', 'azure-dark'],
  accessibility: true,
};
