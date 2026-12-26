/* <button id="Archive" type="button"></button> */
import { Tooltip } from '@serenity-is/corelib';

const button = document.querySelector<HTMLElement>('#Archive')!;
export const why = new Tooltip(button, { title: 'يبقى السجل ويختفي من القوائم' /* The record stays and leaves the lists */ });
