// Wording helpers shared by the extractor, the renderer and the drawn page (which imports this file as is).

/** Turns the app's format string ("%@ per year", "%2$lld of %1$lld") into "{0} per year". */
export function toTemplate(format) {
  let next = 0;
  return format.replace(/%(?:(\d+)\$)?(?:@|lld|d|ld)/g, (_, position) => `{${position ? Number(position) - 1 : next++}}`);
}

/** Fills "{0}" and "{1}" in a template. A blank it has no value for is a bug, so it throws. */
export function fill(template, ...values) {
  return template.replace(/\{(\d+)\}/g, (_, index) => {
    if (values[index] === undefined) throw new Error(`No value for {${index}} in "${template}"`);
    return String(values[index]);
  });
}

/** What the app shows under a price: the price sentence without the price ("per month", "月額"). */
export function billingQualifier(template, price) {
  return fill(template, price).replace(price, '').trim();
}

/** "20%", "20 %": the percent as the language writes it. */
export function percent(language, value) {
  return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(value / 100);
}
