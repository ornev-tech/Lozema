import type { ServiceResponse } from '@serenity-is/corelib';

/** InvitationRow of the server. */
export interface Invitation {
  InvitationId: number;
  Email: string;
  DisplayName: string;
  Language: string;
  ExpiresDate: string;
  State: InvitationState;
  /** One on each line. */
  RoleNames?: string;
  InvitedBy?: string;
  LetterState?: LetterState;
}
export type InvitationState = 'pending' | 'expired' | 'accepted' | 'withdrawn';
export type LetterState = 'waiting' | 'sent' | 'failed' | 'cancelled' | 'expired';
/** InvitationLinkResponse of the server. */
export interface InvitationLink extends ServiceResponse { InvitationId: number; Link: string; MailIsOn: boolean }

export const STATES: Record<InvitationState, string> = { pending: 'Pending', expired: 'Expired', accepted: 'Accepted', withdrawn: 'Withdrawn' };
export const LETTERS: Record<LetterState, string> = { waiting: 'LetterWaiting', sent: 'LetterSent', failed: 'LetterFailed', cancelled: 'LetterCancelled', expired: 'LetterExpired' };

/** One whose time is over can be sent again. */
export const isOpen = (invitation: Invitation): boolean => invitation.State === 'pending' || invitation.State === 'expired';

export interface InvitationForm { DisplayName: string; Email: string; Language: string; Roles: number[] }
/** The fields that have to be filled in, with the text that says so. The server checks them again. */
export function missingIn({ DisplayName, Email }: InvitationForm): { field: 'DisplayName' | 'Email'; text: string }[] {
  return [
    ...(DisplayName.trim() ? [] : [{ field: 'DisplayName' as const, text: 'NameNeeded' }]),
    ...(/^\S+@\S+$/.test(Email.trim()) ? [] : [{ field: 'Email' as const, text: 'EmailNeeded' }]),
  ];
}
