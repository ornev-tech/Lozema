import { markFilm, wordFilm } from './film';

/** Plays the owner's animation once and leaves the still logo. It does nothing for people who ask for less motion, or while it already plays. */
export const playLogo = (logo: Element): void => {
  if (logo.querySelector('svg') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const film = logo.matches('.lz-logo-header') || matchMedia('(max-width: 1199px)').matches ? markFilm : wordFilm;
  logo.insertAdjacentHTML('beforeend', film.svg);
  const svg = logo.lastElementChild;
  setTimeout(() => svg?.remove(), film.milliseconds);
};

const KEY = 'lozema-logo';
const isNewPlace = (place: string): boolean => {
  try {
    if (sessionStorage.getItem(KEY) === place) return false;
    sessionStorage.setItem(KEY, place);
  } catch {
    return false; // storage is off: a still logo is better than one that moves on every page
  }
  return true;
};

/**
 * Plays the logo when the application opens, after signing in, and when the pointer comes to it. Never on every page and never in a loop.
 * Returns a function that ends it.
 */
export const startLogo = (logo: Element, place: 'app' | 'sign-in' = 'app'): (() => void) => {
  const play = () => playLogo(logo);
  if (isNewPlace(place)) play();
  logo.addEventListener('pointerenter', play);
  return () => logo.removeEventListener('pointerenter', play);
};
