/* All messages of a page in one place. A file of its own: `import { MessageCenter, useMessages } from '@lozema/react/messages'`.
   Its styles are in `lozema-messages.css`, or `@lozema/core/messages.css`. */
export { MessageCenter, type MessageCenterProps } from './MessageCenter';
export { fieldMessage, type PageMessage } from './list';
export { useMessages, type Messages } from './useMessages';
