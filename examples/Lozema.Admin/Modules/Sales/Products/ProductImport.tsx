/** @jsxImportSource react */
import { ImportDialog } from '@lozema/react/grid-import';
import type { ServiceResponse } from '@serenity-is/corelib';
import { ask, say } from '../../Shared/page.tsx';
import { sendFile } from '../../Shared/sendFile.ts';
import type { ImportColumn } from './products.ts';

/** ImportFile.Largest of the server. */
const LARGEST = 5_000_000;
interface Source extends ServiceResponse { Token: string; Columns: string[]; Sample: string[][]; Rows: number }
interface Result extends ServiceResponse { Added: number; Updated: number; Same: number; Failed: number; Problems: { Row: number; Field?: string; Message: string }[] }

/** Loaded when somebody opens it. */
export default function ProductImport({ fields, onSaved, onClose }: { fields: readonly ImportColumn[]; onSaved: () => void; onClose: () => void }) {
  return (
    <ImportDialog open title={say('Site.Products.Import')} maxSize={LARGEST} template="products/import-sample"
      fields={fields.map(({ Id, Title, Also, Required }) => ({ id: Id, title: Title, also: Also, required: Required }))}
      onRead={async (file, tools) => {
        const { Token, Columns, Sample, Rows } = await sendFile<Source>('Sales/Product/ReadImport', file, file.name, tools, say('Site.Import.NotSent'));
        return { token: Token, columns: Columns, sample: Sample, rows: Rows };
      }}
      onRun={async ({ token, mapping, isTest }) => {
        const { Added, Updated, Same, Failed, Problems } = await ask<Result>('Sales/Product/Import', { Token: token, Mapping: mapping, IsTest: isTest });
        if (!isTest) onSaved();
        return { added: Added, updated: Updated, same: Same, failed: Failed, problems: Problems.map(({ Row, Field, Message }) => ({ row: Row, field: Field, message: Message })) };
      }}
      onClose={onClose} />
  );
}
