/* Drawings of furniture for the examples with images: original work, copied by the build from ../pictures to the assets of the site. */
const at = (name: string) => new URL(`pictures/${name}.svg`, import.meta.url).href;

export const pictures = { chairFront: at('chair-front'), chairSide: at('chair-side'), chairBack: at('chair-back'), desk: at('desk'), lamp: at('lamp') };
