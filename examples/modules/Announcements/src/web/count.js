/* Shows how many characters are left. The words are on the server, in both languages, so this script has none. */
export default ({ root }) => {
  const field = root.querySelector('textarea[maxlength]');
  const shown = root.querySelector('[data-left]');
  if (!field || !shown) return;
  const show = () => { shown.textContent = shown.dataset.left.replace('{0}', field.maxLength - field.value.length); };
  field.addEventListener('input', show);
  show();
};
