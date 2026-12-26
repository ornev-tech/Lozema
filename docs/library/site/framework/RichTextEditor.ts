/* <textarea id="Description"></textarea> */
import { HtmlContentEditor } from '@serenity-is/corelib';

/* The editor cleans what it shows. The server must clean the text once more before it saves it, because a request can hold anything. */
const description = new HtmlContentEditor({ element: '#Description', editorProvider: 'tiptap', rows: 6 });
description.value = '<p>كرسي <strong>بظهر شبكي</strong></p>' /* <p>A chair with a <strong>mesh back</strong></p> */;
