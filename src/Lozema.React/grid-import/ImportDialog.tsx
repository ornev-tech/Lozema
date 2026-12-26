/** @jsxImportSource react */
import { formatCount, formatNumber } from '@lozema/core';
import { useRef, useState } from 'react';
import { announce, Button, Callout, Dialog, Field, FileUpload, Select, Spinner, useReader, useTexts, Wizard } from '../index';
import { guessMapping, mappingProblems, type ImportField, type ImportMapping } from './mapping';
import { rowCount, useWords } from './words';

/** What the server found in the file. */
export interface ImportSource {
  /** Names the uploaded file on the server for the next steps. */
  token: string;
  /** The first row of the file. */
  columns: readonly string[];
  /** The first rows, as they are shown beside each column. */
  sample: readonly (readonly string[])[];
  rows: number;
}
export interface ImportProblem {
  /** The number of the row, as Excel shows it. */
  row: number;
  /** The id of the field, when one is to blame. */
  field?: string | undefined;
  message: string;
}
export interface ImportResult {
  added: number;
  updated: number;
  /** Records that already are as the file says, when the server counts them. They are not written again. */
  same?: number | undefined;
  /** How many rows were left out. */
  failed: number;
  /** The first ones are enough. */
  problems: readonly ImportProblem[];
}
export interface ImportDialogProps {
  open: boolean;
  /** "Import products" */
  title: string;
  fields: readonly ImportField[];
  /** Sends the file. The server reads it, and checks its type and size. */
  onRead: (file: File, tools: { signal: AbortSignal; onProgress: (part: number) => void }) => Promise<ImportSource>;
  /** Checks the rows without saving anything, or saves the good ones. An error with a message is shown. */
  onRun: (request: { token: string; mapping: ImportMapping; isTest: boolean }) => Promise<ImportResult>;
  onClose: () => void;
  /** In bytes. */
  maxSize?: number | undefined;
  /** The address of a file with the right columns. */
  template?: string | undefined;
}
const MOST = 100;

/** Brings records in from an Excel or CSV file: the file, its columns, a check of every row, and only then the import. */
export function ImportDialog({ open, ...props }: ImportDialogProps) {
  return open ? <OpenImport {...props} /> : null;
}

function OpenImport({ title, fields, onRead, onRun, onClose, maxSize, template }: Omit<ImportDialogProps, 'open'>) {
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const [step, setStep] = useState(0);
  const [source, setSource] = useState<ImportSource | null>(null);
  const [mapping, setMapping] = useState<ImportMapping>({});
  const [isAsked, setAsked] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [isSaving, setSaving] = useState(false);
  /* An answer for older columns must not count. */
  const run = useRef(0);
  const problems = mappingProblems(fields, mapping);
  const hasProblems = Object.keys(problems).length > 0;
  const good = result ? result.added + result.updated : 0;
  /* Every row was fine, and none of them says anything new. */
  const nothing = result?.same && !result.failed ? words.nothingNew : words.nothing;
  const count = (number: number) => formatCount(number, rowCount, reader);

  const forget = () => {
    run.current += 1;
    setResult(null);
    setFailed(null);
  };
  const ask = async (isTest: boolean): Promise<ImportResult | null> => {
    if (!source) return null;
    const mine = ++run.current;
    setFailed(null);
    try {
      const answer = await onRun({ token: source.token, mapping, isTest });
      return mine === run.current ? answer : null;
    } catch (reason) {
      if (mine === run.current) setFailed(reason instanceof Error && reason.message ? reason.message : words.failed);
      return null;
    }
  };
  const check = async () => {
    setResult(null);
    const answer = await ask(true);
    if (answer) setResult(answer);
  };
  const next = (index: number): boolean => {
    if (index === 0) {
      setFileError(!source ? words.needFile : source.rows ? null : words.noRows);
      return Boolean(source?.rows);
    }
    setAsked(true);
    return !hasProblems;
  };
  const go = (index: number) => {
    /* A step that was done opens from the list of steps too. */
    const to = index > 0 && !source?.rows ? 0 : index > 1 && hasProblems ? 1 : index;
    setStep(to);
    if (to === 1 && index > 1) setAsked(true);
    if (to === 2 && !result) void check();
  };
  const save = async () => {
    if (!result) return;
    if (!good) {
      announce(nothing);
      return;
    }
    setSaving(true);
    const answer = await ask(false);
    setSaving(false);
    if (answer) setDone(answer);
  };

  const numbers = (list: readonly (readonly [string, number])[]) => <dl className="lz-import-numbers">{list.map(([name, number]) => <div key={name}><dt>{name}</dt><dd><bdi className="lz-num">{formatNumber(number, reader)}</bdi></dd></div>)}</dl>;
  if (done)
    return (
      <Dialog open title={title} size="lg" onClose={onClose} footer={<Button variant="main" onClick={onClose}>{words.close}</Button>}>
        <Callout tone="success" title={words.done} announce>{[done.added, done.updated, done.failed].reduce((text, number) => text.replace('#', formatNumber(number, reader)), words.doneText)}{done.same ? ` ${words.doneSame.replace('#', formatNumber(done.same, reader))}` : null}</Callout>
      </Dialog>
    );
  return (
    <Dialog open title={title} size="lg" dirty={source !== null && !isSaving} closeOnEscape={!isSaving} onClose={() => {
      if (!isSaving) onClose();
    }}>
      <Wizard label={title} current={step} onStep={go} onNext={next} onFinish={save} finishText={words.run.replace('#', good ? count(good) : '').trim()} steps={[
        { id: 'file', title: words.file, content: (
          <Field label={words.file} hint={words.fileHint} error={fileError} group>
            <FileUpload<ImportSource> accept=".xlsx,.csv" maxSize={maxSize} upload={onRead} onChange={files => {
              const read = files.find(file => file.state === 'done')?.result ?? null;
              forget();
              setSource(read);
              setFileError(null);
              setAsked(false);
              setMapping(read ? guessMapping(fields, read.columns) : {});
            }} />
            {template ? <a href={template} download>{words.template}</a> : null}
          </Field>
        ) },
        { id: 'columns', title: words.columns, content: source ? (
          <>
            <p>{words.columnsText}</p>
            <div className="lz-import-columns">
              {fields.map(field => {
                const at = mapping[field.id] ?? null;
                const examples = at === null ? [] : source.sample.map(row => row[at]?.trim() ?? '').filter(Boolean).slice(0, 3);
                const problem = problems[field.id];
                return (
                  <Field key={field.id} label={field.title} required={field.required} error={isAsked && problem ? words[problem] : undefined}
                    hint={examples.length ? <>{words.sample} {examples.map((one, index) => <span key={index}>{index ? ' · ' : null}<bdi>{one}</bdi></span>)}</> : undefined}
                  >
                    <Select value={at === null ? '' : String(at)} items={[{ value: '', text: words.none }, ...source.columns.map((name, index) => ({ value: String(index), text: name || `${words.columns} ${formatNumber(index + 1, reader)}` }))]} onChange={value => {
                      forget();
                      setMapping({ ...mapping, [field.id]: value ? Number(value) : null });
                    }} />
                  </Field>
                );
              })}
            </div>
          </>
        ) : null },
        { id: 'check', title: words.check, content: step === 2 ? (
          <div className="lz-import-check">
            {failed ? <Callout tone="danger" title={failed} announce>{result ? null : <Button size="sm" onClick={() => void check()}>{words.again}</Button>}</Callout> : null}
            {result ? (
              <>
                {numbers([[words.added, result.added], [words.updated, result.updated], ...(result.same === undefined ? [] : [[words.same, result.same] as const]), [words.wrong, result.failed]])}
                <Callout tone={result.failed ? 'warning' : good ? 'success' : 'info'} title={!good ? nothing : result.failed ? words.wrongText : words.allRight} announce />
                {result.problems.length ? (
                  // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a long table is scrolled with the keys
                  <section className="lz-import-errors" tabIndex={0} aria-label={words.errors}>
                    <table>
                      <thead><tr><th scope="col">{words.row}</th><th scope="col">{words.field}</th><th scope="col">{words.problem}</th></tr></thead>
                      <tbody>
                        {result.problems.slice(0, MOST).map((problem, index) => (
                          <tr key={index}><td><bdi className="lz-num">{formatNumber(problem.row, reader)}</bdi></td><td>{fields.find(field => field.id === problem.field)?.title}</td><td><bdi>{problem.message}</bdi></td></tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                ) : null}
                {result.failed > result.problems.length || result.problems.length > MOST ? <p className="lz-muted">{words.firstOnly.replace('#', formatNumber(Math.min(result.problems.length, MOST), reader))}</p> : null}
              </>
            ) : failed ? null : <Spinner label={words.checking} />}
          </div>
        ) : null },
      ]} />
      {source && !isSaving ? <output className="lz-sr">{`${texts.uploaded}: ${count(source.rows)}`}</output> : null}
    </Dialog>
  );
}
