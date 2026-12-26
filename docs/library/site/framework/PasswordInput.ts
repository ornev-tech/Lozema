/* <input id="Password" type="password"> */
import { PasswordEditor } from '@serenity-is/corelib';

const password = new PasswordEditor({ element: '#Password' });
password.domNode.autocomplete = 'new-password';
