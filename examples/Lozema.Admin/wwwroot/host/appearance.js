/* The page "Appearance" shows and saves each choice at once. Without this file every choice has a button that saves it. */
import { chooseTheme } from '../_content/Lozema/lozema-core.js';

const words = document.querySelector('[data-saved]').dataset;
const forms = new Map([...document.querySelectorAll('[data-choice]')].map(form => [form.dataset.choice, form]));
const inputs = name => [...forms.get(name).elements].filter(input => input.name === name && input.type !== 'hidden');
const chosen = name => {
  const [first] = inputs(name);
  return first.type === 'checkbox' ? first.checked : inputs(name).find(input => input.checked)?.value;
};
const show = (name, value) => {
  for (const input of inputs(name)) input.checked = input.type === 'checkbox' ? value : input.value === value;
};

const waiting = new Set();
for (const [name, form] of forms) {
  const button = form.querySelector('[type="submit"]');
  button.hidden = true;
  form.addEventListener('change', () => {
    waiting.add(name);
    form.querySelector('[role="status"]').textContent = '';
    if (name === 'GridDensity' || name === 'RecordLayout' || name === 'Digits') {
      document.documentElement.dataset[name[0].toLowerCase() + name.slice(1)] = chosen(name);
      document.dispatchEvent(new CustomEvent('host:choose', { detail: { [name]: chosen(name) } }));
    } else {
      /* Read by shell.js while it answers the event of chooseTheme. */
      document.body.dataset.choosing = name;
      chooseTheme({ theme: chosen('Theme'), device: chosen('DarkWithDevice'), contrast: chosen('HighContrast') });
      delete document.body.dataset.choosing;
    }
  });
}

/* shell.js saves the choices and answers here. When that fails, the button comes back to try again. */
document.addEventListener('host:saved', ({ detail }) => {
  for (const name of detail.names) {
    if (!waiting.delete(name)) continue;
    const form = forms.get(name);
    form.querySelector('[role="status"]').textContent = detail.ok ? words.saved : words.notSaved;
    form.querySelector('[type="submit"]').hidden = detail.ok;
  }
});

/* The list of themes in the header changes the same choices. */
document.addEventListener('lozema:theme', ({ detail }) => {
  show('Theme', detail.theme);
  show('DarkWithDevice', detail.device === true);
  show('HighContrast', detail.contrast === true);
});
