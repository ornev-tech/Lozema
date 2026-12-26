import type { Language } from '@lozema/core';
import { Button, Dialog, FormSection } from '@lozema/react';
import { Arrange } from '@lozema/react/arrange';
import { ComparisonViewer } from '@lozema/react/comparison';
import { Heatmap } from '@lozema/react/heatmap';
import { emptyRule, isRuleComplete, RecurrenceEditor, RuleBuilder, toRRule, type Recurrence, type Rule, type RuleAction } from '@lozema/react/rules';
import { useState } from 'react';

const hours = ['9', '12', '15', '18'];
const visits = [[12, 40, 31, 55], [9, 38, 35, 61], [14, 33, 29, 48]];

/** What happens by itself, when it comes again, and what people look at first. */
export function Planning({ language }: { language: Language }) {
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const [rule, setRule] = useState<Rule>(emptyRule);
  const [isAsked, setAsked] = useState(false);
  const [count, setCount] = useState<Recurrence>({ start: '2026-12-27', every: 1, unit: 'month' });
  const [saved, setSaved] = useState('');
  const [parts, setParts] = useState(['busy', 'offers', 'rules']);
  const [isOpen, setOpen] = useState(false);
  const names: Record<string, string> = { busy: t('ساعات الذروة', 'Busy hours'), offers: t('العروض', 'Offers'), rules: t('القواعد', 'Rules') };
  const actions: RuleAction[] = [{ id: 'mail', text: t('أرسل بريدًا', 'send an email'), inputs: [{ name: 'to', label: t('إلى', 'To'), type: 'text' }] }];

  return (
    <>
      <Arrange label={t('أقسام الصفحة', 'Parts of the page')} items={parts.map(id => ({ id, label: names[id]! }))} onChange={setParts} />
      <Heatmap
        title={t('الزيارات حسب اليوم والساعة', 'Visits by day and hour')}
        rows={[t('الأحد', 'Sunday'), t('الاثنين', 'Monday'), t('الثلاثاء', 'Tuesday')].map(text => ({ id: text, text }))}
        columns={hours.map(hour => ({ id: hour, text: hour }))}
        values={visits}
      />
      <Button onClick={() => setOpen(true)}>{t('مقارنة العرضين', 'Compare the two offers')}</Button>
      <Dialog title={t('مقارنة العرضين', 'Compare the two offers')} open={isOpen} onClose={() => setOpen(false)}>
        <ComparisonViewer
          label={t('عرضا الشحن', 'Offers for shipping')}
          records={[{ id: 'a', title: t('الحالي', 'Present') }, { id: 'b', title: t('الجديد', 'New') }]}
          fields={[{ id: 'price', label: t('السعر', 'Price'), values: [25, 22] }, { id: 'days', label: t('الأيام', 'Days'), values: [3, 3] }]}
        />
      </Dialog>
      <FormSection title={t('قاعدة جديدة', 'New rule')}>
        <RuleBuilder value={rule} onChange={setRule} showProblems={isAsked} events={[{ id: 'low', text: t('قلّ المخزون', 'stock is low') }]} actions={actions} />
        <Button onClick={() => setAsked(!isRuleComplete(rule, actions))}>{t('اعتماد القاعدة', 'Use the rule')}</Button>
      </FormSection>
      <FormSection title={t('جرد المخزن', 'Stock count')}>
        <RecurrenceEditor value={count} onChange={(next, problem) => { setCount(next); setSaved(problem ? '' : toRRule(next)); }} />
        <output className="lz-ltr">{saved}</output>
      </FormSection>
    </>
  );
}
