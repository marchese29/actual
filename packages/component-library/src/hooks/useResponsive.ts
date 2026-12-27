import { useSyncExternalStore } from 'react';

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

function isPhoneSize(width: number, height: number) {
  return (
    width < breakpoints.small ||
    (isCoarsePointer && Math.min(width, height) < breakpoints.small)
  );
}

// On a touch device the phone layout is sticky. iOS can report a wrong,
// too-large window for a moment when a home-screen app comes back from the
// app switcher, or when it relaunches after being killed in the background.
// Followed directly, that flashes the desktop layout before the next resize
// puts the phone layout back. So: switching to the phone layout is immediate,
// but switching away from it needs the large size to hold for a second while
// the page is visible, and a relaunch starts from the last layout used.
const STORAGE_KEY = 'actual-touch-phone-layout';
const LEAVE_PHONE_AFTER_MS = 1000;

const touchPhone = (() => {
  if (!isCoarsePointer) {
    return null;
  }

  const listeners = new Set<() => void>();
  let leaveTimer: ReturnType<typeof setTimeout> | null = null;

  const rawPhone = () => isPhoneSize(window.innerWidth, window.innerHeight);

  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); the size alone decides then.
  }
  let phone = rawPhone() || stored === '1';

  const set = (next: boolean) => {
    if (next === phone) {
      return;
    }
    phone = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignore, as above.
    }
    listeners.forEach(listener => listener());
  };

  const cancelLeave = () => {
    if (leaveTimer !== null) {
      clearTimeout(leaveTimer);
      leaveTimer = null;
    }
  };

  const evaluate = () => {
    if (rawPhone()) {
      cancelLeave();
      set(true);
      return;
    }
    if (!phone || leaveTimer !== null) {
      return;
    }
    if (document.visibilityState !== 'visible') {
      return;
    }
    leaveTimer = setTimeout(() => {
      leaveTimer = null;
      if (document.visibilityState === 'visible' && !rawPhone()) {
        set(false);
      } else {
        evaluate();
      }
    }, LEAVE_PHONE_AFTER_MS);
  };

  window.addEventListener('resize', evaluate);
  window.addEventListener('orientationchange', evaluate);
  window.addEventListener('pageshow', evaluate);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') {
      cancelLeave();
    }
    evaluate();
  });

  try {
    window.localStorage.setItem(STORAGE_KEY, phone ? '1' : '0');
  } catch {
    // Ignore, as above.
  }
  evaluate();

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get: () => phone,
  };
})();

const noSubscribe = () => () => {};
const getNull = () => null;

export function useResponsive() {
  const { height, width } = useWindowSize({
    debounceDelay: 250,
  });

  const stickyPhone = useSyncExternalStore<boolean | null>(
    touchPhone ? touchPhone.subscribe : noSubscribe,
    touchPhone ? touchPhone.get : getNull,
    getNull,
  );

  const isPhone = stickyPhone ?? isPhoneSize(width, height);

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
