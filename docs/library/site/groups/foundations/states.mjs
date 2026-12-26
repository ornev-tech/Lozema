/* The values of a property that the still example does not show, see ../../states.mjs. */
export const states = {
  ThemeProvider: [
    ['theme=*', '[data-look=device] .lz-scope[data-lz-theme]', { name: ['كل المظاهر، وما يتبع الجهاز', 'All looks, and the one that follows the device'], draw: 'ThemeProviderLooks' }],
    ['direction=*', '.lz-scope[lang=ar][dir=ltr]', { name: ['الاتجاه بغض النظر عن اللغة', 'Direction, whatever the language'], draw: 'ThemeProviderDirections' }],
    ['digits=*', '[data-digits=arab] .lz-scope', { name: ['أرقام لاتينية وعربية', 'Latin and Arabic digits'], draw: 'ThemeProviderDigits' }],
  ],
};
