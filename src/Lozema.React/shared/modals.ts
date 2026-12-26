import { onModalChange, topModal } from '@lozema/core';
import { useSyncExternalStore } from 'react';

export const useTopModal = (): HTMLDialogElement | null => useSyncExternalStore(onModalChange, topModal, () => null);
