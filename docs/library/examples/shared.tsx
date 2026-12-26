/** @jsxImportSource react */
import { formatDate, formatMoney } from '@lozema/core';
import { Icon, useReader } from '@lozema/react';
import type { Example } from './main';

function Figures() {
  const reader = useReader();
  return (
    <p>
      <Icon name="calendar" /> <bdi className="lz-num lz-ltr">{formatDate('2026-12-23', reader)}</bdi> · <bdi className="lz-num">{formatMoney(-1250, 'SAR', reader)}</bdi>
    </p>
  );
}

export const shared: Example = t => (
  <>
    <h1>{t('أساس مشترك', 'Shared base')}</h1>
    <Figures />
    <p>
      {t('التالي', 'Next')} <Icon name="arrow" />
    </p>
  </>
);
