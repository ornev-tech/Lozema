/* Parts that few pages need: a score, a signature, images one after another, a map, and the line at the foot of a page.
   A file of its own: `import { Rating } from '@lozema/react/extras'`. Its styles are in `lozema-extras.css`, or `@lozema/core/extras.css`. */
export { Footer, type FooterProps } from './Footer';
export { ImageCarousel, type CarouselImage, type ImageCarouselProps } from './ImageCarousel';
export { MapView, type MapPlace, type MapProvider, type MapRegion, type MapViewProps } from './MapView';
export { Rating, type RatingProps } from './Rating';
export { signatureSvg, type Signature } from './signature';
export { SignaturePad, type SignaturePadProps } from './SignaturePad';
