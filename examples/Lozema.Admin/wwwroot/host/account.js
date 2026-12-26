/* Small helps on the sign-in and account pages. The pages work without them, so each button shows only when this file runs. */
for (const button of document.querySelectorAll('[data-show-password]')) {
  const input = document.getElementById(button.dataset.showPassword);
  button.hidden = false;
  button.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(show));
  });
  /* A password that is sent as plain text would be kept by the browser as an ordinary field. */
  input.form.addEventListener('submit', () => { input.type = 'password'; });
}

for (const button of document.querySelectorAll('[data-copy]')) {
  if (!navigator.clipboard) break;
  button.hidden = false;
  button.addEventListener('click', async () => {
    const codes = [...document.querySelectorAll(`#${button.dataset.copy} code`)].map(code => code.textContent.trim());
    await navigator.clipboard.writeText(codes.join('\n'));
    button.querySelector('span').textContent = button.dataset.copied;
  });
}

/* The server knows only UTC. The day and the hour of the reader follow the same order. */
const clock = new Intl.DateTimeFormat(`en-GB-u-nu-${document.documentElement.dataset.digits ?? 'latn'}`, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
for (const time of document.querySelectorAll('time[data-local]')) time.textContent = clock.format(new Date(time.dateTime)).replace(',', '');
