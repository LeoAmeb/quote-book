// Animations. All of them are skipped when the phone asks for reduced motion
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(.2, .8, .2, 1)';

export function animate(element, frames, duration, options = {}) {
  if (calm.matches || !element.animate) return;
  element.animate(frames, { duration, easing: EASE, ...options });
}

export const slideIn = (element, direction) =>
  animate(
    element,
    [
      { opacity: 0, transform: `translateX(${direction * 36}px)` },
      { opacity: 1, transform: 'none' },
    ],
    320,
  );

export const rise = (element, delay = 0) =>
  animate(
    element,
    [
      { opacity: 0, transform: 'translateY(14px)' },
      { opacity: 1, transform: 'none' },
    ],
    360,
    {
      delay,
      fill: 'backwards',
    },
  );

export const pop = (element) =>
  animate(element, [{ transform: 'scale(.94)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], 360);
