import { useWindowSize } from 'usehooks-ts';

import { breakpoints } from '#tokens';

// A touch-first device whose shorter side is under the small breakpoint is a
// phone, whichever way it is held. Without this, a phone turned sideways (or a
// phone screen that is wider than it is tall) crosses the 512px width cutoff
// and gets the desktop layout, which does not fit in ~450px of height.
const isCoarsePointer =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: coarse)').matches;

export function useResponsive() {
  const { height, width } = useWindowSize({
    debounceDelay: 250,
  });

  const isPhone =
    width < breakpoints.small ||
    (isCoarsePointer && Math.min(width, height) < breakpoints.small);

  // Possible view modes: narrow, small, medium, wide
  // To check if we're at least small width, check !isNarrowWidth
  return {
    // atLeastMediumWidth is provided to avoid checking (isMediumWidth || isWideWidth)
    atLeastMediumWidth: !isPhone && width >= breakpoints.medium,
    isNarrowWidth: isPhone,
    isSmallWidth: !isPhone && width < breakpoints.medium,
    isMediumWidth:
      !isPhone && width >= breakpoints.medium && width < breakpoints.wide,
    // No atLeastWideWidth because that's identical to isWideWidth
    isWideWidth: !isPhone && width >= breakpoints.wide,
    height,
    width,
  };
}
