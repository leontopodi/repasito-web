// The app's moving buttons (LiquidSurface.swift): flat jade and one soft light that wanders over it.
// Position and size follow the app; the light is a function of the clip's time like everything else here.

/** The app moves the light 15 times a second; a step of the clip between two of those shows the same picture. */
const STEPS_PER_SECOND = 15;
const GLOW = '92, 198, 160';
const GLOW_OPACITY = 0.38;
const FALLOFF = 3.6;
const STOPS = Array.from({ length: 9 }, (_, index) => {
  const part = index / 8;
  const alpha = (Math.exp(-FALLOFF * part * part) - Math.exp(-FALLOFF)) / (1 - Math.exp(-FALLOFF));
  return `rgba(${GLOW}, ${(alpha * GLOW_OPACITY).toFixed(4)}) ${part * 100}%`;
}).join(', ');

export const lightTick = (time) => Math.floor(time * STEPS_PER_SECOND + 1e-6);

/** Where the light's centre is, as parts of the button's width and height. */
export function lightPosition(time) {
  const seconds = lightTick(time) / STEPS_PER_SECOND;
  return {
    x: 0.5 + 0.39 * Math.sin((seconds / 20) * 2 * Math.PI - 0.48),
    y: 0.5 + 0.275 * Math.sin((seconds / 28) * 2 * Math.PI),
  };
}

export function createLiquid(root) {
  const surfaces = [...root.querySelectorAll('[data-liquid]')];
  return {
    showAt(time) {
      const { x, y } = lightPosition(time);
      for (const surface of surfaces) {
        const { clientWidth: width, clientHeight: height } = surface;
        if (!width) continue; // not on screen
        const reach = (Math.min(width, height) / 2) * 1.25 * 1.75;
        const size = `${Math.max(reach * 1.35, width * 0.36).toFixed(1)}px ${(reach * 1.1).toFixed(1)}px`;
        surface.style.backgroundImage = `radial-gradient(${size} at ${(x * width).toFixed(1)}px ${(y * height).toFixed(1)}px, ${STOPS})`;
      }
    },
  };
}
