/** Tells the closed sections and hidden tabs around a field to open. */
export const SHOW = 'lozema:show';
const CONTROLS = 'input:not([type="hidden"]), select, textarea, button, [tabindex]';
const FRAMES = 20;

/** Brings the focus to a field by its id, also when it is in a closed section or a hidden tab. */
export const revealField = (id: string): void => {
  const place = document.getElementById(id);
  if (!place) return;
  place.dispatchEvent(new CustomEvent(SHOW, { bubbles: true }));
  /* What opens is drawn first. That can take more than one frame, and until then nothing in it takes the focus. */
  const arrive = (frames: number) => requestAnimationFrame(() => {
    const control = place.matches(CONTROLS) ? place : (place.querySelector<HTMLElement>('[aria-invalid="true"]') ?? place.querySelector<HTMLElement>(CONTROLS));
    control?.focus();
    if (control && document.activeElement !== control && frames) arrive(frames - 1);
    else control?.scrollIntoView({ block: 'center' });
  });
  arrive(FRAMES);
};
