/* <button type="button" id="Pictures" class="btn btn-default"></button><div id="Viewer"></div> */
/** @jsxImportSource react */
import { LozemaProvider } from '@lozema/react';
import { ImageViewer } from '@lozema/react/advanced-records';
import { createRoot } from 'react-dom/client';

/* The viewer of the library on a page of the framework, with `lozema-advanced-data.css`. An address is that of an upload field: "/upload/" and the name of the file. */
const title = 'كرسي مكتب' /* Office chair */;
const images = [
  { id: 'front', src: '/upload/Product/chair-front.jpg', text: 'الكرسي من الأمام' /* The chair from the front */ },
  { id: 'side', src: '/upload/Product/chair-side.jpg', text: 'الكرسي من الجانب' /* The chair from the side */ },
];
const language = 'ar' /* en */;
const root = createRoot(document.getElementById('Viewer')!);
const show = (open: string | null) => root.render(
  <LozemaProvider language={language}>
    <ImageViewer title={title} images={images} open={open} onOpen={show} />
  </LozemaProvider>,
);

const button = document.getElementById('Pictures')!;
button.textContent = 'عرض الصور' /* Show the pictures */;
button.addEventListener('click', () => show('front'));
