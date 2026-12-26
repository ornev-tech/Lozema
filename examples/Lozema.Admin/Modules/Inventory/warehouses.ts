import { pageData, reader, say } from '../Shared/page.tsx';

export interface Warehouse { WarehouseId: number; Code: string; ArabicName: string; EnglishName?: string; IsDefault: boolean; IsActive: number; OnHand: number; Reserved: number; Version: number }

export const page = pageData<{ MayEdit: boolean }>();
export const text = (key: string) => say(`Site.Inventory.${key}`);
export const name = (field: string) => say(`Db.Inventory.Warehouse.${field}`);
export const nameOf = (one: Warehouse) => (reader.language === 'en' ? one.EnglishName : undefined) ?? one.ArabicName;
