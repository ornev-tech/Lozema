/* Long text, code, and several people in little room. */
export const groups = [{
  id: 'reading', order: 180, icon: 'text', area: 'content', from: '@lozema/react/reading', ar: 'نصوص وأشخاص', en: 'Text and people', tests: ['reading'], parts: [
    { name: 'ShortText', ar: 'نص يُختصر ويُفتح', en: 'Shortened text', use: { ar: 'نص طويل يظهر منه سطور قليلة، ويُفتح في مكانه.', en: 'Long text that shows a few lines and opens in place.' }, adds: ['LZ-ADD-16'], words: 'truncate clamp more less expand اختصار المزيد قراءة', uses: ['Button'] },
    { name: 'CodeBlock', ar: 'مقطع شيفرة', en: 'Code block', use: { ar: 'شيفرة تُقرأ من اليسار وتُنسخ بضغطة.', en: 'Code that reads from the left and is copied with one press.' }, adds: ['LZ-ADD-15'], words: 'snippet pre code copy json كود نسخ', uses: ['CopyButton'] },
    { name: 'AvatarGroup', ar: 'مجموعة أشخاص', en: 'Avatar group', use: { ar: 'عدة أشخاص في مساحة صغيرة، وأسماؤهم بضغطة.', en: 'Several people in little room, with their names one press away.' }, adds: ['LZ-ADD-17'], words: 'people team members stack faces فريق أعضاء صور', uses: ['Avatar', 'Person', 'PopoverButton'] },
  ],
}];
