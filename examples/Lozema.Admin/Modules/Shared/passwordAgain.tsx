/** @jsxImportSource react */
import { Button, Callout, Dialog, Field, PasswordInput } from '@lozema/react';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { ask, Refusal, say } from './page.tsx';

const NEEDED = 'RequiresElevation';

/**
 * Some services want the password again. `withPassword` runs a step, and when the server asks for the password it shows a
 * dialog and runs the same step once more, so nothing typed on the page is lost. Put `dialog` anywhere in the page.
 */
export function usePasswordAgain(): { withPassword: <Result>(step: () => Promise<Result>) => Promise<Result>; dialog: ReactNode } {
  const [isOpen, setOpen] = useState(false);
  const answer = useRef<(isGiven: boolean) => void>(undefined);
  const close = (isGiven: boolean) => { setOpen(false); answer.current?.(isGiven); };
  const withPassword = useCallback(async <Result,>(step: () => Promise<Result>): Promise<Result> => {
    try {
      return await step();
    } catch (error) {
      if (!(error instanceof Refusal) || error.code !== NEEDED) throw error;
      const isGiven = await new Promise<boolean>(resolve => { answer.current = resolve; setOpen(true); });
      if (!isGiven) throw new Refusal(say('Site.People.PasswordNotGiven'), NEEDED);
      return await step();
    }
  }, []);
  return { withPassword, dialog: isOpen ? <AskPassword onClose={close} /> : null };
}

function AskPassword({ onClose }: { onClose: (isGiven: boolean) => void }) {
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      await ask('Administration/PasswordAgain/Confirm', { Password: password });
      onClose(true);
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open size="sm" title={say('Site.People.AskPassword')} onClose={() => onClose(false)} onSubmit={confirm}
      footer={<><Button variant="main" type="submit" busy={isBusy}>{say('Site.People.Continue')}</Button><Button onClick={() => onClose(false)}>{say('Site.People.NotNow')}</Button></>}>
      <p>{say('Site.People.AskPasswordHelp')}</p>
      {problem ? <Callout tone="danger" title={problem} announce /> : null}
      <Field label={say('Site.People.Password')} required><PasswordInput autoComplete="current-password" value={password} onChange={setPassword} /></Field>
    </Dialog>
  );
}
