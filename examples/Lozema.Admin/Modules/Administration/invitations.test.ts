import { expect, test } from 'vitest';
import { isOpen, missingIn, type Invitation } from './invitations.ts';

test('an invitation whose time is over can still be sent again', () => {
  const states = (['pending', 'expired', 'accepted', 'withdrawn'] as const).map(State => isOpen({ State } as Invitation));
  expect(states).toEqual([true, true, false, false]);
});

test('a name and an address are asked for before anything is sent', () => {
  const form = { DisplayName: ' ', Email: 'sara', Language: 'ar', Roles: [] };
  expect(missingIn(form).map(one => one.field)).toEqual(['DisplayName', 'Email']);
  expect(missingIn({ ...form, DisplayName: 'سارة', Email: ' sara@example.com ' })).toEqual([]);
});
