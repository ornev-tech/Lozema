import { childrenOf } from '@lozema/bridge/list-local';
import { pageData, reader, say } from '../../Shared/page.tsx';

export interface Category { CategoryId: number; ArabicName: string; EnglishName?: string; ParentId?: number; Products: number; Version: number }

export const page = pageData<{ MayEdit: boolean; MostLevels: number }>();
export const text = (key: string) => say(`Site.Categories.${key}`);
export const name = (field: string) => say(`Db.Sales.Category.${field}`);
export const nameOf = (one: Category) => (reader.language === 'en' ? one.EnglishName : undefined) ?? one.ArabicName;
export const treeOf = (rows: readonly Category[]) => childrenOf(rows, one => one.CategoryId, one => one.ParentId);
