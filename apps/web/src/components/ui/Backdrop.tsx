/**
 * Soft color glows behind every page.
 *
 * Painted once as static radial gradients: no `filter: blur()` and no animation. Animated,
 * blurred, viewport-sized layers make the GPU recomposite (and re-blur everything with a
 * backdrop filter above them) on every frame, 120 times a second on ProMotion phones, which
 * heats phones up and drains the battery.
 */
export function Backdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_10%_10%,rgba(124,92,255,0.22),transparent_55%),radial-gradient(circle_at_95%_95%,rgba(255,79,163,0.16),transparent_55%),radial-gradient(circle_at_65%_55%,rgba(46,230,214,0.07),transparent_40%)]"
    >
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:24px_24px]" />
    </div>
  );
}
