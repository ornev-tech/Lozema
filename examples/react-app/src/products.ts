export interface Product {
  id: number;
  ar: string;
  en: string;
  price: number;
  stock: number;
  added: string;
}

const names = [
  ['كرسي مكتب', 'Office chair'], ['طاولة اجتماعات', 'Meeting table'], ['مصباح مكتب', 'Desk lamp'], ['خزانة ملفات', 'Filing cabinet'],
  ['أريكة انتظار', 'Waiting sofa'], ['لوح كتابة', 'Whiteboard'], ['حامل شاشة', 'Screen stand'], ['رف كتب', 'Bookshelf'],
] as const;

/** Invented records, the same ones each time. */
export const products: Product[] = Array.from({ length: 400 }, (_, i) => {
  const [ar, en] = names[i % names.length]!;
  return { id: i + 1, ar: `${ar} ${i + 1}`, en: `${en} ${i + 1}`, price: 45 + ((i * 137) % 900) + 0.5, stock: (i * 53) % 240, added: `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}` };
});
