// The drawn-over layer: one numbered label with an arrow per step, and the touch mark.
// Positions come from the target's place on screen, so they hold for every language.

// Where each step's label sits: beside the thing to tap, over a part of the screen that does not matter for the step.
const PLACE = {
  // Under the pill, over the second tile's picture: it covers no song title and no control.
  home: { target: 'pill', side: 'below', gap: 34 },
  // Under the link, in the empty space above the pinned button.
  plans: { target: 'have-code', side: 'below', gap: 44 },
  // Under the card, to the right of its Cancel button, so the arrow passes beside that word.
  code: { target: 'apply', side: 'below', gap: 88, shift: 96 },
  // On the yearly row's top edge, in the gap to the row above. No arrow: the label touches what it names.
  deal: { target: 'deal', side: 'edge' },
};
const MARGIN = 14;   // label to screen edge
const HEAD = 11;     // arrowhead size

export function createOverlay(root, texts, steps) {
  const phone = root.querySelector('#phone');
  const label = root.querySelector('#callout');
  const arrows = root.querySelector('#arrows');
  const tapMark = root.querySelector('#tap');
  const frame = () => phone.getBoundingClientRect();
  const rectOf = (target) => {
    const node = [...root.querySelectorAll(`[data-target="${target}"]`)].find((candidate) => candidate.getClientRects().length > 0);
    if (!node) throw new Error(`Nothing on screen is marked "${target}".`);
    const rect = node.getBoundingClientRect();
    const origin = frame();
    return { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height };
  };

  function showCallout(callout) {
    if (!callout || phone.dataset.variant !== 'arrows') { label.style.display = 'none'; arrows.innerHTML = ''; return; }
    const { step, opacity } = callout;
    label.style.display = '';
    label.firstElementChild.textContent = String(steps.indexOf(step) + 1);
    label.lastElementChild.textContent = texts[step];
    const place = PLACE[step];
    const target = rectOf(place.target);
    const width = label.offsetWidth;
    const height = label.offsetHeight;
    const centre = target.left + target.width / 2 + (place.shift ?? 0);
    const left = Math.min(Math.max(centre - width / 2, MARGIN), phone.clientWidth - MARGIN - width);
    label.style.left = `${left}px`;
    label.style.opacity = String(opacity);
    if (place.side === 'edge') {
      label.style.top = `${target.top - 5 - height / 2}px`;
      arrows.innerHTML = '';
      return;
    }
    const above = place.side === 'above';
    const top = above ? target.top - place.gap - height : target.top + target.height + place.gap;
    label.style.top = `${top}px`;

    // From the label's edge to just outside the target, slightly bowed so it reads as drawn by hand.
    const from = { x: left + width / 2, y: above ? top + height + 4 : top - 4 };
    const to = { x: centre, y: above ? target.top - 8 : target.top + target.height + 8 };
    const bend = { x: (from.x + to.x) / 2 + 14, y: (from.y + to.y) / 2 };
    const angle = Math.atan2(to.y - bend.y, to.x - bend.x);
    const wing = (turn) => `${(to.x - HEAD * Math.cos(angle + turn)).toFixed(1)},${(to.y - HEAD * Math.sin(angle + turn)).toFixed(1)}`;
    const path = `M${from.x.toFixed(1)},${from.y.toFixed(1)} Q${bend.x.toFixed(1)},${bend.y.toFixed(1)} ${to.x.toFixed(1)},${to.y.toFixed(1)}`;
    const head = `M${wing(0.5)} L${to.x.toFixed(1)},${to.y.toFixed(1)} L${wing(-0.5)}`;
    const stroke = (colour, width) => `<path d="${path}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/><path d="${head}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    arrows.innerHTML = `<g opacity="${opacity}">${stroke('rgba(255,253,247,0.9)', 7)}${stroke('#16110E', 3.5)}</g>`;
  }

  function showTap(tap) {
    if (!tap || phone.dataset.variant !== 'arrows') { tapMark.style.display = 'none'; return; }
    const target = rectOf(tap.target);
    tapMark.style.display = '';
    tapMark.style.left = `${target.left + target.width / 2}px`;
    tapMark.style.top = `${target.top + target.height / 2}px`;
    tapMark.style.transform = `scale(${(0.55 + 0.45 * tap.progress).toFixed(3)})`;
    tapMark.style.opacity = String(Math.min(1, (1 - tap.progress) * 2.2));
  }

  return { showCallout, showTap };
}
