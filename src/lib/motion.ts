import { spring } from "animejs";

/** Settles without overshoot. For anything the shopper did not throw. */
export const settle = spring({ bounce: 0, duration: 380 });
/** A little swing, for tickets on the rail and flicked sheets. */
export const swing = spring({ bounce: 0.38, duration: 620 });

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
