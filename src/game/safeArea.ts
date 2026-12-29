import type { Insets } from '../config/layout';
import { isTurned } from './page';

/** Asks CSS how far notches and home bars reach into the screen. */
export function readSafeArea(): Insets {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;' +
    'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const [top, right, bottom, left] = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map((one) => parseFloat(one) || 0) as [number, number, number, number];
  probe.remove();
  // Turned to the right: the game's top is at the right edge of the screen.
  return isTurned() ? { top: right, right: bottom, bottom: left, left: top } : { top, right, bottom, left };
}
