/* Written by build/icons.mjs from icons.txt. The drawings are from Tabler Icons 3.62.0, MIT, Copyright Paweł Kuna, see THIRD-PARTY-NOTICES.md. */
import type { IconDrawing } from '../paths';

export const play: IconDrawing<'play'> = { name: 'play', path: 'M7 4v16l13 -8l-13 -8' };
export const pause: IconDrawing<'pause'> = { name: 'pause', path: 'M6 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12M14 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12' };
export const stopPlay: IconDrawing<'stopPlay'> = { name: 'stopPlay', path: 'M5 7a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -10' };
export const record: IconDrawing<'record'> = { name: 'record', path: 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0 -14 0' };
export const camera: IconDrawing<'camera'> = { name: 'camera', path: 'M5 7h1a2 2 0 0 0 2 -2a1 1 0 0 1 1 -1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2M9 13a3 3 0 1 0 6 0a3 3 0 0 0 -6 0' };
export const crop: IconDrawing<'crop'> = { name: 'crop', path: 'M8 5v10a1 1 0 0 0 1 1h10M5 8h10a1 1 0 0 1 1 1v10' };
export const rotate: IconDrawing<'rotate'> = { name: 'rotate', path: 'M4.05 11a8 8 0 1 1 .5 4m-.5 5v-5h5' };
export const zoomIn: IconDrawing<'zoomIn'> = { name: 'zoomIn', path: 'M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M7 10l6 0M10 7l0 6M21 21l-6 -6' };
export const zoomOut: IconDrawing<'zoomOut'> = { name: 'zoomOut', path: 'M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M7 10l6 0M21 21l-6 -6' };
export const fullScreen: IconDrawing<'fullScreen'> = { name: 'fullScreen', path: 'M4 8v-2a2 2 0 0 1 2 -2h2M4 16v2a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v2M16 20h2a2 2 0 0 0 2 -2v-2' };
export const exitFullScreen: IconDrawing<'exitFullScreen'> = { name: 'exitFullScreen', path: 'M15 19v-2a2 2 0 0 1 2 -2h2M15 5v2a2 2 0 0 0 2 2h2M5 15h2a2 2 0 0 1 2 2v2M5 9h2a2 2 0 0 0 2 -2v-2' };
export const move: IconDrawing<'move'> = { name: 'move', path: 'M18 9l3 3l-3 3M15 12h6M6 9l-3 3l3 3M3 12h6M9 18l3 3l3 -3M12 15v6M15 6l-3 -3l-3 3M12 3v6' };
export const undo: IconDrawing<'undo'> = { name: 'undo', path: 'M9 14l-4 -4l4 -4M5 10h11a4 4 0 1 1 0 8h-1', turns: true };
export const redo: IconDrawing<'redo'> = { name: 'redo', path: 'M15 14l4 -4l-4 -4M19 10h-11a4 4 0 1 0 0 8h1', turns: true };
export const save: IconDrawing<'save'> = { name: 'save', path: 'M6 4h10l4 4v10a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2M10 14a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M14 4l0 4l-6 0l0 -4' };
export const clear: IconDrawing<'clear'> = { name: 'clear', path: 'M19 20h-10.5l-4.21 -4.3a1 1 0 0 1 0 -1.41l10 -10a1 1 0 0 1 1.41 0l5 5a1 1 0 0 1 0 1.41l-9.2 9.3M18 13.3l-6.3 -6.3' };
export const brush: IconDrawing<'brush'> = { name: 'brush', path: 'M3 21v-4a4 4 0 1 1 4 4h-4M21 3a16 16 0 0 0 -12.8 10.2M21 3a16 16 0 0 1 -10.2 12.8M10.6 9a9 9 0 0 1 4.4 4.4' };
export const bold: IconDrawing<'bold'> = { name: 'bold', path: 'M7 5h6a3.5 3.5 0 0 1 0 7h-6l0 -7M13 12h1a3.5 3.5 0 0 1 0 7h-7v-7' };
export const italic: IconDrawing<'italic'> = { name: 'italic', path: 'M11 5l6 0M7 19l6 0M14 5l-4 14' };
export const heading: IconDrawing<'heading'> = { name: 'heading', path: 'M7 12h10M7 5v14M17 5v14M15 19h4M15 5h4M5 19h4M5 5h4' };
export const numbered: IconDrawing<'numbered'> = { name: 'numbered', path: 'M11 6h9M11 12h9M12 18h8M4 16a2 2 0 1 1 4 0c0 .591 -.5 1 -1 1.5l-3 2.5h4M6 10v-6l-2 2' };
export const hide: IconDrawing<'hide'> = { name: 'hide', path: 'M10.585 10.587a2 2 0 0 0 2.829 2.828M16.681 16.673a8.717 8.717 0 0 1 -4.681 1.327c-3.6 0 -6.6 -2 -9 -6c1.272 -2.12 2.712 -3.678 4.32 -4.674m2.86 -1.146a9.055 9.055 0 0 1 1.82 -.18c3.6 0 6.6 2 9 6c-.666 1.11 -1.379 2.067 -2.138 2.87M3 3l18 18' };
export const minus: IconDrawing<'minus'> = { name: 'minus', path: 'M5 12l14 0' };
export const grip: IconDrawing<'grip'> = { name: 'grip', path: 'M8 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M8 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M8 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M14 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M14 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M14 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' };
export const sort: IconDrawing<'sort'> = { name: 'sort', path: 'M3 9l4 -4l4 4m-4 -4v14M21 15l-4 4l-4 -4m4 4v-14' };
