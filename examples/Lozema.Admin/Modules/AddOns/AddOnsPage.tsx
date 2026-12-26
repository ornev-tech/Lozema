/** @jsxImportSource react */
import { Badge, Button, Callout, ConfirmDialog, Dialog, EmptyState, Field, FileUpload, RelativeTime, showToast, Skeleton, StatusDot, Toasts } from '@lozema/react';
import { KeyValueList } from '@lozema/react/content';
import { getCookie, resolveUrl, stringFormat, type ServiceError, type ServiceResponse } from '@serenity-is/corelib';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ask, inPage, momentText, pageData, Refusal, say } from '../Shared/page.tsx';
import { usePasswordAgain } from '../Shared/passwordAgain.tsx';

interface Access {
  IsInside: boolean; AsksForInside: boolean; IsNew: boolean; Approval: string;
  Servers: { Name: string; Reason: string; IsNew: boolean }[]; Events: { Name: string; IsNew: boolean }[];
}
interface AddOn {
  Id: string;
  Name: string;
  About: string;
  Version: string;
  Publisher: string;
  SignedBy?: string;
  License: string;
  Homepage?: string;
  Core: string;
  Dependencies: string[];
  Rights: string[];
  HasFeatures: boolean;
  Access?: Access;
}
interface Waiting extends AddOn { Obstacles: string[] }
interface Newer { Version: string; Channel: Channel; Notes?: string; Obstacles: string[]; WaitsForApproval: boolean }
type Channel = 'Stable' | 'Beta' | 'Development';
interface Installed extends AddOn {
  IsActive: boolean; InstalledDate: string; Problem?: string; Stopped?: string; Address?: string;
  Step?: string; Channel: Channel; IsAutomatic: boolean; Withdrawn?: string; Newer?: Newer; Older: string[];
}
interface Past { Id: number; Name: string; From?: string; To: string; Status: 'Running' | 'Done' | 'Unchanged' | 'Recovered' | 'Stuck'; Problem?: string; Started: string; By?: string; IsAutomatic: boolean }
interface Done { Kind: string; Detail: string; Count: number; Milliseconds?: number; Last: string; IsBad: boolean }
type Features = ServiceResponse & {
  Lines: { Key: string; Name: string; Value: string; Source: string; IsDisabled: boolean }[];
  Management?: { Publisher: string; Checked?: string; Expires?: string; History: { Version: number; Received: string; Notes?: string; Restores?: number }[] };
};
type Answer = ServiceResponse & {
  Installed: Installed[]; Waiting: Waiting[]; Core?: { Version: string; Notes?: string; Unfit: string[] };
  History: Past[]; HasSource: boolean; Looked?: string; SourceProblems: string[];
};

const STEP_MS = 700;
const CHANNELS: Channel[] = ['Stable', 'Beta', 'Development'];

const { IsOn: isOn, AllowsUnsigned: allowsUnsigned, LargestFile: largestFile } = pageData<{ IsOn: boolean; AllowsUnsigned: boolean; LargestFile: number }>();
const text = (key: string) => say(`Site.AddOns.${key}`);

async function send(file: File, signal: AbortSignal): Promise<void> {
  const form = new FormData();
  form.append('file', file, file.name);
  let answer: ServiceResponse & { Error?: ServiceError };
  try {
    const got = await fetch(resolveUrl('~/Services/AddOns/Upload'), { method: 'POST', body: form, signal, headers: { Accept: 'application/json', 'X-CSRF-TOKEN': String(getCookie('CSRF-TOKEN') ?? '') } });
    answer = await got.json() as typeof answer;
    if (got.ok) return;
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error(text('UploadFailed'), { cause: error });
  }
  throw new Refusal(answer.Error?.Message ?? text('UploadFailed'), answer.Error?.Code);
}

/** All that a module can reach. Whoever agrees must be able to read it without knowing how a module is built. */
function Reach({ access, isAsked = false }: { access: Access; isAsked?: boolean }) {
  const fresh = (isNew: boolean) => (isAsked && isNew ? <> <Badge tone="warning">{text('NewAccess')}</Badge></> : null);
  return (
    <div>
      <h3>{text('Access')}</h3>
      <p>{text(access.IsInside ? 'Inside' : 'Isolated')}{access.IsInside ? fresh(access.AsksForInside) : null}</p>
      {access.Servers.length ? <>
        <h4>{text('Servers')}</h4>
        <ul>{access.Servers.map(one => <li key={one.Name}><bdi dir="ltr">{one.Name}</bdi>: {one.Reason}{fresh(one.IsNew)}</li>)}</ul>
      </> : access.IsInside ? null : <p>{text('NoServers')}</p>}
      {access.Events.length ? <>
        <h4>{text('Events')}</h4>
        <ul>{access.Events.map(one => <li key={one.Name}><bdi dir="ltr"><code>{one.Name}</code></bdi>{fresh(one.IsNew)}</li>)}</ul>
      </> : null}
    </div>
  );
}

/** In a dialog: what is new, and a box that has to be ticked when anything is. */
function Agreement({ access, isFirst = false, isAgreed, onChange }: { access: Access; isFirst?: boolean; isAgreed: boolean; onChange: (isAgreed: boolean) => void }) {
  if (!access.IsNew) return <p>{text('AsksForNothing')}</p>;
  return (
    <>
      <Reach access={access} isAsked={!isFirst} />
      <label className="lz-check">
        <input type="checkbox" className="lz-check-box" checked={isAgreed} onChange={event => onChange(event.target.checked)} />
        <span className="lz-check-text">{text('Agree')}</span>
      </label>
    </>
  );
}

/** What it did, as the application counted it. */
function Activity({ addOn, onClose }: { addOn: Installed; onClose: () => void }) {
  const [lines, setLines] = useState<Done[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { void ask<ServiceResponse & { Lines: Done[] }>('AddOns/Activity', { Id: addOn.Id }).then(answer => setLines(answer.Lines), (error: Error) => setProblem(error.message)); }, [addOn.Id]);
  return (
    <Dialog open size="lg" title={stringFormat(text('ActivityOf'), addOn.Name)} onClose={onClose}>
      <p>{text('ActivityHelp')}</p>
      {problem ? <Callout tone="danger" title={text('ReadFailed')} announce>{problem}</Callout> : lines === null ? <Skeleton /> : lines.length === 0 ? <p>{text('ActivityNone')}</p> : (
        <div className="host-scroll">
          <table className="host-changes">
            <thead><tr>{['What', 'Detail', 'Count', 'Average', 'Last'].map(one => <th key={one} scope="col">{text(one === 'What' ? 'Activity' : one)}</th>)}</tr></thead>
            <tbody>{lines.map(one => (
              <tr key={`${one.Kind} ${one.Detail}`}>
                <th scope="row"><StatusDot tone={one.IsBad ? 'danger' : 'neutral'}>{one.Kind}</StatusDot></th>
                <td><bdi>{one.Detail}</bdi></td><td className="lz-num">{one.Count}</td><td className="lz-num">{one.Milliseconds}</td><td>{momentText(one.Last)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Dialog>
  );
}

/** What the publisher can switch, and what it did. */
function FeatureList({ addOn, onClose }: { addOn: Installed; onClose: () => void }) {
  const [found, setFound] = useState<Features | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { void ask<Features>('AddOns/Features', { Id: addOn.Id }).then(setFound, (error: Error) => setProblem(error.message)); }, [addOn.Id]);
  const by = found?.Management;
  return (
    <Dialog open size="lg" title={stringFormat(text('FeaturesOf'), addOn.Name)} onClose={onClose}>
      {problem ? <Callout tone="danger" title={text('ReadFailed')} announce>{problem}</Callout> : found === null ? <Skeleton /> : (
        <div className="host-fields">
          <p>{text(by ? 'FeaturesHelp' : 'FeaturesUnmanaged')}</p>
          <Rows heads={['Feature', 'FeatureValue', 'FeatureSource']} rows={found.Lines.map(one => ({ key: one.Key, cells: [one.Name, <bdi key="value">{one.Value}</bdi>, one.IsDisabled ? <StatusDot key="source" tone="danger">{one.Source}</StatusDot> : one.Source] }))} />
          {by ? <>
            <KeyValueList layout="grid" items={[
              { label: text('ManagedBy'), value: <bdi>{by.Publisher}</bdi> },
              { label: text('LastLook'), value: by.Checked ? <RelativeTime value={by.Checked} /> : text('Never') },
              ...by.Expires ? [{ label: text('ConfigurationExpires'), value: momentText(by.Expires) }] : [],
            ]} />
            <h3>{text('ConfigurationHistory')}</h3>
            {by.History.length ? <Rows heads={['Version', 'ConfigurationReceived', 'ConfigurationNotes']} rows={by.History.map(one => ({
              key: String(one.Version), cells: [one.Version, momentText(one.Received), <>{one.Restores ? `${stringFormat(text('Restores'), one.Restores)} ` : ''}{one.Notes}</>],
            }))} /> : <p>{text('ConfigurationNone')}</p>}
          </> : null}
        </div>
      )}
    </Dialog>
  );
}

function Rows({ heads, rows }: { heads: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <div className="host-scroll">
      <table className="host-changes">
        <thead><tr>{heads.map(one => <th key={one} scope="col">{text(one)}</th>)}</tr></thead>
        <tbody>{rows.map(({ key, cells: [first, ...others] }) => <tr key={key}><th scope="row">{first}</th>{others.map((one, at) => <td key={heads[at + 1]}>{one}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** Everything that the manifest says, before and after the installation. */
function Facts({ addOn, isReachShown = true, more = [] }: { addOn: AddOn; isReachShown?: boolean; more?: { label: string; value: ReactNode }[] }) {
  return (
    <>
      <KeyValueList layout="grid" items={[
        { label: text('Version'), value: <bdi className="lz-num">{addOn.Version}</bdi> },
        { label: text('Publisher'), value: <bdi>{addOn.Publisher}</bdi> },
        { label: text('SignedBy'), value: addOn.SignedBy ? <bdi>{addOn.SignedBy}</bdi> : <Badge tone="warning">{text('NotSigned')}</Badge> },
        { label: text('License'), value: <bdi>{addOn.License}</bdi> },
        { label: text('Core'), value: <span dir="ltr">{addOn.Core}</span> },
        ...addOn.Dependencies.length ? [{ label: text('Dependencies'), value: <span dir="ltr">{addOn.Dependencies.join(', ')}</span> }] : [],
        ...addOn.Homepage ? [{ label: text('Homepage'), value: <a href={addOn.Homepage} rel="noreferrer" dir="ltr">{new URL(addOn.Homepage).host}</a> }] : [],
        ...more,
      ]} />
      {addOn.Access && isReachShown ? <Reach access={addOn.Access} /> : null}
      <div>
        <h3>{text('Rights')}</h3>
        {addOn.Rights.length ? <ul>{addOn.Rights.map(right => <li key={right}>{right}</li>)}</ul> : <p>{text('NoRights')}</p>}
      </div>
    </>
  );
}

/** What a publisher wrote: headings with ##, lines of a list, and paragraphs. Everything else stays as it was written. */
function Notes({ children }: { children: string | undefined }) {
  if (!children) return null;
  const parts: ReactNode[] = [];
  let lines: string[] = [];
  const endList = () => { if (lines.length) parts.push(<ul key={parts.length}>{lines.map((line, i) => <li key={i} dir="auto">{line}</li>)}</ul>); lines = []; };
  for (const line of children.split('\n').map(one => one.trim()).filter(Boolean)) {
    const item = /^[-*] (.*)$/.exec(line);
    if (item) { lines.push(item[1]!); continue; }
    endList();
    /* A version has no letters, so by itself it would stand on the left in Arabic too. */
    parts.push(line.startsWith('#') ? <p key={parts.length}><bdi>{line.replace(/^#+ /, '')}</bdi></p> : <p key={parts.length} dir="auto">{line}</p>);
  }
  endList();
  return <div><h4>{text('Changes')}</h4>{parts}</div>;
}

/** Asks again and again how far it is, as long as the change of the version runs. */
function Progress({ id }: { id: string }) {
  const [step, setStep] = useState<string | undefined>();
  useEffect(() => {
    const timer = setInterval(() => void ask<ServiceResponse & { Step?: string }>('AddOns/Step', { Id: id }).then(answer => setStep(answer.Step), () => undefined), STEP_MS);
    return () => clearInterval(timer);
  }, [id]);
  return <output>{step ?? text('StepCheck')}</output>;
}

/** Which releases are offered, and whether the server installs them itself. */
function Following({ addOn, onSave }: { addOn: Installed; onSave: (channel: Channel, isAutomatic: boolean) => Promise<void> }) {
  const id = `channel-${addOn.Id}`;
  return (
    <div className="host-chosen">
      <Field id={id} label={text('Channel')} hint={text('ChannelHelp')}>
        <select className="lz-input" id={id} aria-describedby={`${id}-hint`} value={addOn.Channel} onChange={event => void onSave(event.target.value as Channel, addOn.IsAutomatic)}>
          {CHANNELS.map(one => <option key={one} value={one}>{text(one)}</option>)}
        </select>
      </Field>
      <label className="lz-check">
        <input type="checkbox" className="lz-check-box" checked={addOn.IsAutomatic} onChange={event => void onSave(addOn.Channel, event.target.checked)} />
        <span className="lz-check-text">{text('Automatic')}</span>
      </label>
    </div>
  );
}

const TONES = { Running: 'info', Done: 'success', Unchanged: 'warning', Recovered: 'warning', Stuck: 'danger' } as const;

function History({ past }: { past: Past[] }) {
  return (
    <div className="host-scroll">
      <table className="host-changes host-runs" aria-labelledby="history">
        <thead><tr>{['When', 'What', 'Versions', 'By', 'Result'].map(one => <th key={one} scope="col">{text(one)}</th>)}</tr></thead>
        <tbody>{past.map(one => (
          <tr key={one.Id}>
            <td><RelativeTime value={one.Started} /></td>
            <th scope="row">{one.Name}</th>
            <td><span dir="ltr">{one.From ? `${one.From} → ${one.To}` : one.To}</span></td>
            <td>{one.IsAutomatic ? text('ByItself') : one.By ? <bdi>{one.By}</bdi> : text('ByServer')}</td>
            <td><StatusDot tone={TONES[one.Status]}>{text(one.Status)}</StatusDot>{one.Problem ? <p>{one.Problem}</p> : null}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Card({ addOn, state, actions, children }: { addOn: AddOn; state?: ReactNode; actions: ReactNode; children: ReactNode }) {
  return (
    <section className="host-card host-fields" aria-label={addOn.Name}>
      <div className="host-record-head">
        <div><h3>{addOn.Name}</h3><p>{addOn.About}</p></div>
        <div className="host-chosen">{state}{actions}</div>
      </div>
      {children}
    </section>
  );
}

type Asked = { step: 'Install'; addOn: Waiting; access: Access } | { step: 'Update' | 'GoBack' | 'Approve'; addOn: Installed; to: string; access: Access } | { step: 'Remove' | 'StopNow' | 'Activity' | 'Features'; addOn: Installed };

function AddOns() {
  const [found, setFound] = useState<Answer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [isErasing, setErasing] = useState(false);
  const [isAgreed, setAgreed] = useState(false);
  /* Another one empties the list of sent files. */
  const [uploads, setUploads] = useState(0);
  const { withPassword, dialog } = usePasswordAgain();
  const read = useCallback(() => ask<Answer>('AddOns/List', {}).then(answer => { setFound(answer); setProblem(null); }, (error: Error) => setProblem(error.message)), []);
  useEffect(() => { void read(); }, [read]);

  const run = async (step: string, addOn: AddOn, done?: string, more = {}) => {
    await withPassword(() => ask(`AddOns/${step}`, { Id: addOn.Id, Version: addOn.Version, ...more }));
    /* The side menu comes from the server, so it changes with the page. */
    if (done) showToast(stringFormat(text(done), addOn.Name), { tone: 'success' });
    await read();
  };
  /** For a button on the page. A dialog shows the error itself. */
  const press = async (step: string, addOn: AddOn, done?: string) => {
    setBusy(addOn.Id + addOn.Version);
    try {
      await run(step, addOn, done);
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
    setBusy(null);
  };
  const look = async () => {
    setBusy('look');
    try {
      await ask('AddOns/Look', {});
      showToast(text('Looked'), { tone: 'success' });
      await read();
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
    setBusy(null);
  };
  const follow = async (addOn: Installed, Channel: Channel, IsAutomatic: boolean) => {
    try {
      await run('Follow', addOn, undefined, { Channel, IsAutomatic });
      showToast(text('Saved'), { tone: 'success' });
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
  };
  const close = () => { setAsked(null); setErasing(false); setAgreed(false); };
  /** Fetches the version, so that the dialog can say what it needs before anything changes. */
  const review = async (step: 'Update' | 'GoBack' | 'Approve', addOn: Installed, to: string) => {
    setBusy(addOn.Id + step + to);
    try {
      const { Access: access } = await withPassword(() => ask<ServiceResponse & { Access: Access }>('AddOns/Access', { Id: addOn.Id, Version: to }));
      setAsked({ step, addOn, to, access });
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
    setBusy(null);
  };
  /** What goes to the server with a step that somebody has to agree to. */
  const approval = (access: Access) => {
    if (access.IsNew && !isAgreed) throw new Error(text('AgreeFirst'));
    return access.IsNew ? { Approval: access.Approval } : {};
  };

  return (
    <>
      <header className="host-record-head"><div><h1 className="lz-in-content">{text('Title')}</h1><p>{text('Help')}</p></div></header>
      {isOn ? <Callout tone="warning" title={text('Trust')}>{text(allowsUnsigned ? 'UnsignedHelp' : 'TrustHelp')}</Callout> : <Callout tone="info" title={text('SwitchedOff')} />}
      {problem ? <Callout tone="danger" title={text('ReadFailed')} announce actions={<Button size="sm" onClick={read}>{text('Again')}</Button>}>{problem}</Callout> : null}
      {found?.Core ? (
        <Callout tone="info" title={stringFormat(text('CoreAvailable'), found.Core.Version)}>
          <p>{text('CoreHelp')}</p>
          {found.Core.Unfit.length ? <p>{stringFormat(text('CoreUnfit'), found.Core.Unfit.join(', '))}</p> : null}
          <Notes>{found.Core.Notes}</Notes>
        </Callout>
      ) : null}
      {found ? (
        <section className="host-fields" aria-labelledby="installed">
          <h2 id="installed">{text('Installed')}</h2>
          {found.Installed.length ? found.Installed.map(addOn => (
            <Card key={addOn.Id} addOn={addOn}
              state={<>{addOn.Access ? <Badge>{text(addOn.Access.IsInside ? 'InsideShort' : 'IsolatedShort')}</Badge> : null}{addOn.Step ? <StatusDot tone="info">{addOn.Step}</StatusDot> : addOn.Problem ? <StatusDot tone="danger">{text('Broken')}</StatusDot> : <StatusDot tone={addOn.IsActive ? 'success' : 'neutral'}>{text(addOn.IsActive ? 'On' : 'Off')}</StatusDot>}</>}
              actions={<>
                {addOn.Address ? <a className="lz-btn" href={resolveUrl(addOn.Address)}>{text('Open')}</a> : null}
                {addOn.IsActive ? <>
                  <Button busy={busy === addOn.Id + addOn.Version} onClick={() => press('TurnOff', addOn, 'TurnedOff')}>{text('TurnOff')}</Button>
                  <Button variant="danger" onClick={() => setAsked({ step: 'StopNow', addOn })}>{text('StopNow')}</Button>
                </> : <>
                  <Button variant="main" busy={busy === addOn.Id + addOn.Version} onClick={() => press('TurnOn', addOn, 'TurnedOn')}>{text('TurnOn')}</Button>
                  <Button variant="danger" onClick={() => setAsked({ step: 'Remove', addOn })}>{text('Remove')}</Button>
                </>}
              </>}>
              {addOn.Problem ? <Callout tone="danger" title={text('Broken')}>{addOn.Problem}</Callout> : null}
              {addOn.Stopped ? <Callout tone="danger" title={text('WasStopped')}>{addOn.Stopped}</Callout> : null}
              {addOn.Access?.IsNew ? <Callout tone="warning" title={text('NeedsApproval')} actions={<Button size="sm" variant="main" busy={busy === `${addOn.Id}Approve${addOn.Version}`} onClick={() => review('Approve', addOn, addOn.Version)}>{text('Approve')}</Button>}>{text('NeedsApprovalHelp')}</Callout> : null}
              {addOn.Withdrawn ? <Callout tone="danger" title={text('Withdrawn')}>{addOn.Withdrawn}</Callout> : null}
              {addOn.Newer ? (
                <Callout tone={addOn.Newer.Obstacles.length ? 'warning' : 'info'} title={stringFormat(text(addOn.Newer.Obstacles.length ? 'CannotUpdate' : 'Available'), addOn.Newer.Version)}
                  actions={addOn.Newer.Obstacles.length ? undefined : <Button size="sm" variant="main" busy={busy === `${addOn.Id}Update${addOn.Newer.Version}`} onClick={() => review('Update', addOn, addOn.Newer!.Version)}>{stringFormat(text('Update'), addOn.Newer.Version)}</Button>}>
                  {addOn.Newer.WaitsForApproval ? <p>{text('AutomaticWaits')}</p> : null}
                  {addOn.Newer.Obstacles.map(obstacle => <p key={obstacle}>{obstacle}</p>)}
                  {addOn.Newer.Channel === 'Stable' ? null : <Badge tone="warning">{text(addOn.Newer.Channel)}</Badge>}
                  <Notes>{addOn.Newer.Notes}</Notes>
                </Callout>
              ) : null}
              <Facts addOn={addOn} more={[{ label: text('InstalledDate'), value: <RelativeTime value={addOn.InstalledDate} /> }]} />
              {found.HasSource ? <Following addOn={addOn} onSave={(channel, isAutomatic) => follow(addOn, channel, isAutomatic)} /> : null}
              <div className="host-actions">
                <Button size="sm" onClick={() => setAsked({ step: 'Activity', addOn })}>{text('Activity')}</Button>
                {addOn.HasFeatures ? <Button size="sm" onClick={() => setAsked({ step: 'Features', addOn })}>{text('FeaturesTitle')}</Button> : null}
                {addOn.Older.map(to => <Button key={to} size="sm" busy={busy === `${addOn.Id}GoBack${to}`} onClick={() => review('GoBack', addOn, to)}>{stringFormat(text('GoBack'), to)}</Button>)}
              </div>
            </Card>
          )) : <EmptyState kind="noData" title={text('None')} text={text('NoneHelp')} level={3} />}
        </section>
      ) : problem ? null : <Skeleton />}
      {found?.Waiting.length ? (
        <section className="host-fields" aria-labelledby="waiting">
          <h2 id="waiting">{text('Waiting')}</h2>
          {found.Waiting.map(addOn => (
            <Card key={`${addOn.Id} ${addOn.Version}`} addOn={addOn} actions={<>
              <Button variant="main" disabled={addOn.Obstacles.length > 0 || !addOn.Access} onClick={() => setAsked({ step: 'Install', addOn, access: addOn.Access! })}>{text('Install')}</Button>
              <Button busy={busy === addOn.Id + addOn.Version} onClick={() => press('Discard', addOn)}>{text('Discard')}</Button>
            </>}>
              {addOn.Obstacles.length ? <Callout tone="warning" title={text('CannotInstall')}>{addOn.Obstacles.map(obstacle => <p key={obstacle}>{obstacle}</p>)}</Callout> : null}
              <Facts addOn={addOn} />
            </Card>
          ))}
        </section>
      ) : null}
      {isOn ? (
        <section className="host-card host-fields" aria-label={text('Upload')}>
          <Field label={text('Upload')} hint={text('UploadHelp')}>
            <FileUpload key={uploads} accept=".lzmod" maxSize={largestFile} upload={(file, { signal }) => withPassword(() => send(file, signal))}
              onChange={files => { if (files.length && files.every(file => file.state === 'done')) { setUploads(old => old + 1); void read(); } }} />
          </Field>
        </section>
      ) : null}
      {found && isOn ? (
        <section className="host-card host-fields" aria-labelledby="updates">
          <div className="host-record-head">
            <h2 id="updates">{text('Updates')}</h2>
            {found.HasSource ? <div className="host-chosen"><span>{text('LastLook')}: {found.Looked ? <RelativeTime value={found.Looked} /> : text('Never')}</span><Button busy={busy === 'look'} onClick={look}>{text('Look')}</Button></div> : null}
          </div>
          {found.HasSource ? null : <p>{text('NoSource')}</p>}
          {found.SourceProblems.length ? <Callout tone="warning" title={text('SourcesFailed')}>{found.SourceProblems.map(one => <p key={one}>{one}</p>)}</Callout> : null}
          <h3 id="history">{text('History')}</h3>
          {found.History.length ? <History past={found.History} /> : <p>{text('HistoryNone')}</p>}
        </section>
      ) : null}
      {asked?.step === 'Update' ? (
        <ConfirmDialog open title={stringFormat(text('UpdateAsk'), asked.addOn.Name, asked.to)} confirmText={stringFormat(text('Update'), asked.to)} onCancel={close}
          onConfirm={async () => {
            setBusy('version');
            try {
              await run('Update', { ...asked.addOn, Version: asked.to }, 'Updated', approval(asked.access));
              close();
            } finally {
              setBusy(null);
              /* Also after a failure, which stands in the history now. */
              void read();
            }
          }}>
          <div className="host-fields">
            <p>{text('UpdateHelp')}</p>
            {busy === 'version' ? <Progress id={asked.addOn.Id} /> : null}
            {asked.access.IsNew ? <Callout tone="warning" title={text('AsksForMore')} /> : null}
            <Agreement access={asked.access} isAgreed={isAgreed} onChange={setAgreed} />
            <Notes>{asked.addOn.Newer?.Notes}</Notes>
          </div>
        </ConfirmDialog>
      ) : null}
      {asked?.step === 'GoBack' ? (
        <ConfirmDialog open title={stringFormat(text('GoBackAsk'), asked.addOn.Name, asked.to)} confirmText={stringFormat(text('GoBack'), asked.to)} onCancel={close}
          onConfirm={async () => {
            setBusy('version');
            try {
              await run('GoBack', { ...asked.addOn, Version: asked.to }, 'WentBack', approval(asked.access));
              close();
            } finally {
              setBusy(null);
              void read();
            }
          }}>
          <div className="host-fields">
            <p>{text('GoBackHelp')}</p>
            {busy === 'version' ? <Progress id={asked.addOn.Id} /> : null}
            <Agreement access={asked.access} isAgreed={isAgreed} onChange={setAgreed} />
          </div>
        </ConfirmDialog>
      ) : null}
      {asked?.step === 'Install' ? (
        <ConfirmDialog open title={stringFormat(text('InstallAsk'), asked.addOn.Name)} confirmText={text('Install')} onCancel={close}
          onConfirm={async () => {
            /* The server compares what was seen with what the package holds, also when it asks for nothing. */
            await run('Install', asked.addOn, 'InstalledNow', { ...approval(asked.access), Approval: asked.access.Approval });
            close();
          }}>
          <div className="host-fields">
            <Agreement access={asked.access} isFirst isAgreed={isAgreed} onChange={setAgreed} />
            <p>{text('InstallHelp')}</p>
            <Facts addOn={asked.addOn} isReachShown={false} />
          </div>
        </ConfirmDialog>
      ) : null}
      {asked?.step === 'Approve' ? (
        <ConfirmDialog open title={stringFormat(text('ApproveAsk'), asked.addOn.Name)} confirmText={text('Agree')} onCancel={close}
          onConfirm={async () => { await run('Approve', asked.addOn, 'Approved', { Approval: asked.access.Approval }); close(); }}>
          <Reach access={asked.access} isAsked />
        </ConfirmDialog>
      ) : null}
      {asked?.step === 'StopNow' ? (
        <ConfirmDialog open danger title={stringFormat(text('StopNowAsk'), asked.addOn.Name)} confirmText={text('StopNow')} onCancel={close}
          onConfirm={async () => { await run('StopNow', asked.addOn, 'StoppedNow'); close(); }}>
          <p>{text('StopNowHelp')}</p>
        </ConfirmDialog>
      ) : null}
      {asked?.step === 'Features' ? <FeatureList addOn={asked.addOn} onClose={close} /> : null}
      {asked?.step === 'Activity' ? <Activity addOn={asked.addOn} onClose={close} /> : null}
      {asked?.step === 'Remove' ? (
        <ConfirmDialog open danger title={stringFormat(text('RemoveAsk'), asked.addOn.Name)} confirmText={text(isErasing ? 'RemoveAndErase' : 'Remove')} onCancel={close}
          onConfirm={async () => { await run('Remove', asked.addOn, 'Removed', { EraseData: isErasing }); close(); }}>
          <p>{text('RemoveHelp')}</p>
          {/* Without the component: with this page a fourth folder would use it, and every page would load all choice controls. */}
          <label className="lz-check">
            <input type="checkbox" className="lz-check-box" checked={isErasing} onChange={event => setErasing(event.target.checked)} aria-describedby="erase-help" />
            <span className="lz-check-text">{text('Erase')}<small className="lz-field-hint" id="erase-help">{text('EraseHelp')}</small></span>
          </label>
        </ConfirmDialog>
      ) : null}
      {dialog}
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('add-ons')!).render(inPage(<AddOns />));
