/* A walk through a page for people who see it for the first time. */
export const groups = [{
  id: 'tour', order: 185, icon: 'star', area: 'dialogs', from: '@lozema/react/tour', ar: 'الجولة التعريفية', en: 'Tour', tests: ['tour'], parts: [
    { name: 'ProductTour', ar: 'الجولة التعريفية', en: 'Product tour', use: { ar: 'يعرّف الناس بصفحة جديدة: شيء بعد شيء في الضوء، ومعه كلمات قليلة.', en: 'Shows people a new page: one thing after the other in the light, with a few words beside it.' }, adds: ['LZ-ADD-24'], words: 'onboarding coach marks walkthrough intro spotlight help جولة تعريف إرشاد مساعدة بداية', uses: ['Button'],
      controls: [{ name: 'steps', kind: 'choice', values: [1, 2, 3], start: 3, still: false, words: ['عدد الخطوات', 'Number of steps'] }] },
  ],
}];
