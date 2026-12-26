/* A dialog for longer work, in a file of its own. */
export const groups = [{
  id: 'work-dialog', order: 189, icon: 'cards', area: 'dialogs', from: '@lozema/react/work-dialog', ar: 'نافذة العمل', en: 'Work dialog', tests: ['work-dialog'], parts: [
    { name: 'WorkDialog', later: true, ar: 'نافذة العمل', en: 'Work dialog', use: { ar: 'نافذة لعمل أطول: يحركها الشخص ليرى ما خلفها، ويغير حجمها، ويملأ بها الشاشة. وعلى الهاتف هي نافذة عادية.', en: 'A dialog for longer work. People move it to see what is behind it, resize it and fill the screen with it. On a phone it is an ordinary dialog.' }, adds: ['LZ-ADD-31'], words: 'modal popup window move drag resize maximize fullscreen نافذة تحريك سحب حجم تكبير ملء الشاشة', uses: ['Dialog', 'IconButton'] },
  ],
}];
