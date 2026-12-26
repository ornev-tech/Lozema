export const code = {
  Footer: {
    html: lang => {
      const [owner, terms, privacy, version, links] = lang === 'ar' ? ['© 2026 شركة النور', 'الشروط', 'الخصوصية', 'الإصدار', 'روابط الصفحة'] : ['© 2026 Al Noor Company', 'Terms', 'Privacy', 'Version', 'Links of the page'];
      return `<footer class="lz-footer lz-small lz-muted">\n  <span>${owner}</span>\n  <nav aria-label="${links}">\n    <a href="/terms"><bdi>${terms}</bdi></a>\n    <a href="/privacy"><bdi>${privacy}</bdi></a>\n  </nav>\n  <span>${version} <bdi class="lz-num lz-ltr">2.4.0</bdi></span>\n</footer>\n`;
    },
  },
};
