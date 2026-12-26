/* What the markup of a module can do without a script of its own, and what its scripts get.

   <form data-action="save" data-after="reload">   sends its fields to the action "save" of the module
   <button data-action="delete" data-values='{"id":5}' data-confirm="Delete it?" data-after="~/list">
   data-after: "reload" opens the page again, "~/<page>?x=y" opens a page of the module, and without it nothing more happens.

   A script in web/ exports a function: export default ({ root, call, language, direction, digits }) => { … }
   It can import the components of the application from a folder kit beside it, see docs/modules/react.md.

   A module that nobody trusts shows its pages in a closed frame, which reaches neither the application nor any server. This file runs on both sides
   then: in the frame it does the same as above, but asks the page around it for every action and every other page. */
const inFrame = 'inFrame' in document.documentElement.dataset;
const cookie = name => document.cookie.split('; ').find(part => part.startsWith(`${name}=`))?.slice(name.length + 1);

/** What the module or the application says to the person. `field` is the name of the field that is wrong. */
class Problem extends Error {
  constructor(message, field) { super(message); this.field = field; }
}

/* At most one field is wrong at a time, because the server names one. */
const PROBLEM = 'module-problem';

/** Fields as an object: a check box is true or false, several with one name are a list, and everything else is text. */
const valuesOf = form => {
  const values = {};
  for (const field of form.elements) {
    if (!field.name || field.disabled || field.type === 'submit' || field.type === 'button') continue;
    if (field.type === 'checkbox') {
      if (form.querySelectorAll(`[type=checkbox][name="${CSS.escape(field.name)}"]`).length === 1) values[field.name] = field.checked;
      else { values[field.name] ??= []; if (field.checked) values[field.name].push(field.value); }
    } else if (field.type === 'radio') {
      if (field.checked) values[field.name] = field.value;
    } else values[field.name] = field.value;
  }
  return values;
};

const callHere = root => async (action, body = {}) => {
  let answer;
  let said;
  try {
    answer = await fetch(`${root.dataset.module}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': decodeURIComponent(cookie('CSRF-TOKEN') ?? '') }, body: JSON.stringify(body) });
    said = await answer.json();
  } catch (error) {
    throw new Problem(root.dataset.failed, undefined, { cause: error });
  }
  if (!answer.ok) throw new Problem(said.problem ?? root.dataset.failed, said.field);
  return said.data;
};

const waiting = new Map();
/* Only pages of this application may show the frame. */
const tell = message => parent.postMessage(message, '*');
let asked = 0;
const callOutside = () => (action, body = {}) => new Promise((resolve, reject) => {
  waiting.set(++asked, { resolve, reject });
  tell({ kind: 'call', id: asked, action, body: JSON.stringify(body) });
});
const callTo = inFrame ? callOutside : callHere;
const goTo = address => {
  if (inFrame) tell({ kind: 'go', to: address });
  else if (address === null) location.reload();
  else location.assign(address);
};

const clear = root => {
  for (const old of root.querySelectorAll('[data-module-problem]')) old.remove();
  for (const field of root.querySelectorAll('[aria-invalid]')) {
    field.removeAttribute('aria-invalid');
    /* The hint of the field stays its description. */
    const left = (field.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id && id !== PROBLEM);
    if (left.length) field.setAttribute('aria-describedby', left.join(' '));
    else field.removeAttribute('aria-describedby');
  }
};
/** Below the field when the module named one, and above everything else otherwise. */
const show = (root, from, problem) => {
  const field = problem.field && from.elements?.namedItem(problem.field);
  const text = document.createElement(field ? 'span' : 'p');
  text.textContent = problem.message;
  if (field instanceof Element) {
    text.className = 'lz-field-error';
    text.id = PROBLEM;
    text.dataset.moduleProblem = '';
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', `${PROBLEM} ${field.getAttribute('aria-describedby') ?? ''}`.trim());
    (field.closest('.lz-field') ?? field.parentElement).append(text);
    field.focus();
    return;
  }
  const box = document.createElement('div');
  box.className = 'lz-callout lz-callout-danger';
  box.dataset.moduleProblem = '';
  text.setAttribute('role', 'alert');
  box.append(text);
  from.before(box);
};

const start = async root => {
  const call = callTo(root);
  const run = async (from, body, submitter) => {
    clear(root);
    submitter?.setAttribute('aria-disabled', 'true');
    from.setAttribute('aria-busy', 'true');
    try {
      const data = await call(from.dataset.action, body);
      const { after } = from.dataset;
      if (after === 'reload') goTo(null);
      else if (after?.startsWith('~/')) goTo(root.dataset.module + after.slice(1).replace(/^\/(\?|$)/, '$1'));
      from.dispatchEvent(new CustomEvent('module:done', { bubbles: true, detail: data }));
    } catch (error) {
      show(root, from, error);
    } finally {
      submitter?.removeAttribute('aria-disabled');
      from.removeAttribute('aria-busy');
    }
  };
  root.addEventListener('submit', event => {
    const form = event.target.closest('form[data-action]');
    if (!form) return;
    event.preventDefault();
    if (form.getAttribute('aria-busy') !== 'true') run(form, valuesOf(form), event.submitter);
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button || button.getAttribute('aria-busy') === 'true') return;
    if (button.dataset.confirm && button.dataset.asked === undefined) {
      /* The second press does it. A window of the browser would not be in the language of the page. */
      button.dataset.asked = button.textContent;
      button.textContent = button.dataset.confirm;
      button.addEventListener('blur', () => { button.textContent = button.dataset.asked ?? button.textContent; delete button.dataset.asked; }, { once: true });
      return;
    }
    run(button, JSON.parse(button.dataset.values ?? '{}'), button);
  });
  for (const address of (root.dataset.styles ?? '').split(' ').filter(Boolean)) {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = address;
    document.head.append(style);
  }
  for (const address of (root.dataset.scripts ?? '').split(' ').filter(Boolean)) {
    const { default: begin } = await import(new URL(address, location.href));
    begin?.({ root, call, language: document.documentElement.lang, direction: document.documentElement.dir, digits: document.documentElement.dataset.digits });
  }
};

/* The frame: tells the page around it how tall it is, what stands in its heading, and which link somebody chose. */
const startInFrame = () => {
  const sayHeight = () => tell({ kind: 'height', height: document.body.offsetHeight });
  const sayReady = () => { tell({ kind: 'ready', title: document.querySelector('[data-module]').dataset.title }); sayHeight(); };
  addEventListener('message', ({ source, data }) => {
    if (source !== parent) return;
    if (data.kind === 'hello') sayReady();
    if (data.kind === 'theme') document.documentElement.dataset.lzTheme = data.theme;
    const call = waiting.get(data.id);
    if (data.kind !== 'answer' || !call) return;
    waiting.delete(data.id);
    if (data.problem === undefined) call.resolve(data.data);
    else call.reject(new Problem(data.problem, data.field));
  });
  addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || link.getAttribute('href').startsWith('#')) return;
    event.preventDefault();
    goTo(link.getAttribute('href'));
  });
  sayReady();
  new ResizeObserver(sayHeight).observe(document.body);
};

const TALLEST = 20_000;
const MOST_CALLS = 8;
/** The page around a frame. Everything that comes from the frame is somebody else's: it can start actions of its own module, open its pages, and nothing more. */
const connect = frame => {
  const { moduleFrame: address, failed } = frame.dataset;
  const call = callHere({ dataset: { module: address, failed } });
  const answer = message => frame.contentWindow?.postMessage(message, '*');
  const showTheme = () => answer({ kind: 'theme', theme: document.documentElement.dataset.lzTheme });
  let calls = 0;
  addEventListener('message', async ({ source, data }) => {
    if (source !== frame.contentWindow || typeof data !== 'object' || data === null) return;
    if (data.kind === 'height' && Number.isFinite(data.height)) frame.height = Math.ceil(Math.min(Math.max(data.height, 0), TALLEST));
    if (data.kind === 'ready') {
      showTheme();
      const heading = frame.parentElement.querySelector('h1, h2');
      if (typeof data.title === 'string' && data.title && heading) {
        const title = data.title.slice(0, 200);
        if (heading.localName === 'h1') document.title = document.title.replace(heading.textContent, () => title);
        heading.textContent = title;
        frame.title = title;
      }
    }
    if (data.kind === 'go') {
      if (data.to === null) location.reload();
      const to = typeof data.to === 'string' && URL.canParse(data.to, location.href) && new URL(data.to, location.href);
      if (to && to.origin === location.origin && (to.pathname === address || to.pathname.startsWith(`${address}/`))) location.assign(to);
    }
    if (data.kind === 'call' && /^[a-z0-9-]+$/.test(data.action) && typeof data.body === 'string') {
      const { id } = data;
      try {
        if (calls >= MOST_CALLS) throw new Problem(failed);
        calls++;
        try {
          answer({ kind: 'answer', id, data: await call(data.action, JSON.parse(data.body)) });
        } finally {
          calls--;
        }
      } catch (error) {
        answer({ kind: 'answer', id, problem: error.message, field: error.field });
      }
    }
  });
  new MutationObserver(showTheme).observe(document.documentElement, { attributeFilter: ['data-lz-theme'] });
  /* It may have been ready before this ran. */
  answer({ kind: 'hello' });
};

const begin = within => {
  for (const root of within.querySelectorAll('[data-module]')) start(root);
  for (const frame of within.querySelectorAll('iframe[data-module-frame]')) connect(frame);
};

begin(document);
if (inFrame) startInFrame();
for (const place of document.querySelectorAll('[data-module-parts]')) {
  /* The page of the application comes first. */
  fetch(place.dataset.moduleParts).then(async answer => {
    /* When the session ended, the answer is the page to sign in. */
    if (!answer.ok || answer.redirected) return;
    /* Written by this server and by modules that it trusts. Others are in frames. */
    place.innerHTML = await answer.text();
    begin(place);
  }, () => {});
}
