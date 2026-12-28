// Arithmetic on prices written the way Apple writes them ("CHF 74.00", "69,99 €", "¥7,200", "$99.999").
// The drawn page imports this file as is, so it has no imports of its own.

const NUMBER = /\d(?:[\d.,\s\u00a0\u202f']*\d)?/;

/** The number inside a written price and how it is written: decimal places and grouping separator. */
export function readPrice(price) {
  const match = NUMBER.exec(price);
  if (!match) throw new Error(`No number in the price "${price}".`);
  const run = match[0];
  // A separator followed by exactly two digits at the end is the decimal one. Three digits after the last
  // separator are a group, as in "$99.999" (Chilean pesos) or "999.999đ".
  const decimal = /([.,])(\d{2})$/.exec(run);
  const whole = decimal ? run.slice(0, -3) : run;
  const group = /[^\d]/.exec(whole)?.[0] ?? null;
  const digits = (decimal ? whole + decimal[2] : whole).replace(/\D/g, '');
  const places = decimal ? 2 : 0;
  return { value: Number(digits) / 10 ** places, places, decimalMark: decimal?.[1] ?? null, group, run, index: match.index };
}

/** Rounds half to even at `places`, as a currency format does. */
function roundHalfEven(value, places) {
  const scaled = value * 10 ** places;
  const floor = Math.floor(scaled);
  const rest = scaled - floor;
  const epsilon = 1e-9;
  const rounded = rest > 0.5 + epsilon ? floor + 1 : rest < 0.5 - epsilon ? floor : (floor % 2 === 0 ? floor : floor + 1);
  return rounded / 10 ** places;
}

/** The price divided, written like the original: "CHF 74.00" / 12 is "CHF 6.17", "¥7,200" / 12 is "¥600". */
export function dividePrice(price, divisor) {
  const { value, places, decimalMark, group, run, index } = readPrice(price);
  const result = roundHalfEven(value / divisor, places);
  const [integer, fraction = ''] = result.toFixed(places).split('.');
  const grouped = group ? integer.replace(/\B(?=(\d{3})+(?!\d))/g, group) : integer;
  const written = places ? `${grouped}${decimalMark}${fraction}` : grouped;
  return price.slice(0, index) + written + price.slice(index + run.length);
}
