/* <div id="Conditions"></div> */
import { FilterPanel, FilterStore, type PropertyItem } from '@serenity-is/corelib';

const fields: PropertyItem[] = [
  { name: 'Name', title: 'الاسم' /* Name */, filteringType: 'String' },
  { name: 'Price', title: 'السعر' /* Price */, filteringType: 'Decimal' },
  { name: 'DueDate', title: 'تاريخ التسليم' /* Delivery date */, filteringType: 'Date' },
];

const conditions = new FilterPanel({ element: '#Conditions' });
conditions.set_store(new FilterStore(fields));
conditions.showInitialLine = true;
/* The list service takes what the person builds. */
conditions.get_store().add_changed(store => console.log(store.get_activeCriteria()));
