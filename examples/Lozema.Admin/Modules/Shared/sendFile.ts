import { getCookie, resolveUrl, type ServiceError, type ServiceResponse } from '@serenity-is/corelib';
import { Refusal } from './page.tsx';

/** Sends one file to a service and says how far it is, which the calls of the framework cannot. `failed` is said when no answer comes. */
export const sendFile = <Response extends ServiceResponse>(service: string, file: Blob, name: string, { signal, onProgress }: { signal: AbortSignal; onProgress: (part: number) => void }, failed: string) =>
  new Promise<Response>((done, fail) => {
    const request = new XMLHttpRequest();
    const form = new FormData();
    form.append('file', file, name);
    request.open('POST', resolveUrl(`~/Services/${service}`));
    request.setRequestHeader('X-CSRF-TOKEN', String(getCookie('CSRF-TOKEN') ?? ''));
    request.setRequestHeader('Accept', 'application/json');
    request.responseType = 'json';
    request.upload.addEventListener('progress', event => { if (event.lengthComputable) onProgress(event.loaded / event.total); });
    request.addEventListener('load', () => {
      const answer = request.response as (Response & { Error?: ServiceError }) | null;
      if (request.status === 200 && answer && !answer.Error) done(answer);
      else fail(new Refusal(answer?.Error?.Message ?? failed, answer?.Error?.Code));
    });
    request.addEventListener('error', () => fail(new Error(failed)));
    request.addEventListener('abort', () => fail(new DOMException('Stopped', 'AbortError')));
    signal.addEventListener('abort', () => request.abort());
    request.send(form);
  });
