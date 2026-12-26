/* <input id="Email" type="email"> */
import { EmailAddressEditor } from '@serenity-is/corelib';

const email = new EmailAddressEditor({ element: '#Email' });
email.value = 'sara@example.com';
