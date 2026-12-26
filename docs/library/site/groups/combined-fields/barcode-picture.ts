/* A drawn barcode in place of a camera, so that the example works without one. */
const LEFT = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const TURNS = ['000000', '001011', '001101', '001110', '010011', '011001', '011100', '010101', '010110', '011010'];
const flip = (stripes: string) => stripes.replace(/./g, one => (one === '1' ? '0' : '1'));

/** The dark and light modules of an EAN-13 number. */
export const modulesOf = (code: string): string => {
  const digits = [...code].map(Number);
  const left = digits.slice(1, 7).map((digit, at) => (TURNS[digits[0]!]![at] === '1' ? [...flip(LEFT[digit]!)].toReversed().join('') : LEFT[digit]!));
  return `101${left.join('')}01010${digits.slice(7).map(digit => flip(LEFT[digit]!)).join('')}101`;
};

/** A picture that is always sent again, as a camera does. */
export const barcodeStream = (code: string): MediaStream => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 360 });
  const context = canvas.getContext('2d')!;
  const draw = () => {
    context.fillStyle = 'white';
    context.fillRect(0, 0, 640, 360);
    context.fillStyle = 'black';
    [...modulesOf(code)].forEach((one, at) => {
      if (one === '1') context.fillRect(130 + at * 4, 80, 4, 200);
    });
  };
  draw();
  const stream = canvas.captureStream(10);
  const timer = setInterval(() => {
    if (stream.getTracks().every(track => track.readyState === 'ended')) clearInterval(timer);
    else draw();
  }, 100);
  return stream;
};
