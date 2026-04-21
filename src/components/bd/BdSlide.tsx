import { forwardRef, useEffect, useRef, useState } from 'react';

export const SLIDE_WIDTH = 1280;
export const SLIDE_HEIGHT = 720;

interface Props {
  children: React.ReactNode;
  background?: string;
}

/**
 * The slide is rendered at its intrinsic 1280px design width and scaled down via
 * `transform: scale(...)` to fit the viewport. The height is dynamic:
 *
 *   - baseline = 720px (16:9), enforced via `min-height`
 *   - grows beyond 720 when content (e.g. a long notes block) needs more room,
 *     so everything stays visible and the exported screenshot still captures
 *     the full content (width stays 1280, height grows).
 *
 * The wrapper's displayed height follows the inner slide's intrinsic height
 * times the current scale factor so the surrounding page flows correctly.
 */
const BdSlide = forwardRef<HTMLDivElement, Props>(function BdSlide(
  { children, background }, ref,
) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [innerHeight, setInnerHeight] = useState(SLIDE_HEIGHT);

  // Merge the forwarded ref with our internal one so the parent (screenshot
  // button) can grab the same element we measure.
  const setInnerRef = (node: HTMLDivElement | null) => {
    innerRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
  };

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const inner = innerRef.current;
    if (!wrapper || !inner) return;
    const update = () => {
      const w = wrapper.clientWidth;
      setScale(Math.min(1, w / SLIDE_WIDTH));
      setInnerHeight(inner.offsetHeight);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(wrapper);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const slideStyle: React.CSSProperties = {
    width: `${SLIDE_WIDTH}px`,
    minHeight: `${SLIDE_HEIGHT}px`,
  };
  if (background) slideStyle.backgroundColor = background;

  return (
    <div
      ref={wrapperRef}
      className="w-full mx-auto"
      style={{
        maxWidth: `${SLIDE_WIDTH}px`,
        height: `${innerHeight * scale}px`,
        position: 'relative',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: `${SLIDE_WIDTH}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <div
          ref={setInnerRef}
          className={`border border-themed rounded-2xl flex flex-col gap-3 p-4 ${
            background ? '' : 'bg-themed-surface'
          }`}
          style={slideStyle}
        >
          {children}
        </div>
      </div>
    </div>
  );
});

export default BdSlide;
