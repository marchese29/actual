import React, { useCallback, useEffect, useState } from 'react';
import type { ComponentProps, ComponentType, CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
import { animated, config, useSpring } from 'react-spring';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import {
  SvgAdd,
  SvgCog,
  SvgPiggyBank,
  SvgReports,
  SvgWallet,
} from '@actual-app/components/icons/v1';
import { SvgCalendar3 } from '@actual-app/components/icons/v2';
import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { useDrag } from '@use-gesture/react';

import { useIsTestEnv } from '#hooks/useIsTestEnv';
import { useScrollListener } from '#hooks/useScrollListener';
import { setNotificationInset } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';

const COLUMN_COUNT = 3;
const ROW_COUNT = 2;
const PILL_HEIGHT = 15;
const ROW_HEIGHT = 70;
const TOTAL_HEIGHT = ROW_HEIGHT * ROW_COUNT;
const OPEN_FULL_Y = 1;
const OPEN_DEFAULT_Y = TOTAL_HEIGHT - ROW_HEIGHT;
const HIDDEN_Y = TOTAL_HEIGHT;
const NOTIFICATION_GAP = 15;

export const BOTTOM_NAV_HEIGHT = ROW_HEIGHT + PILL_HEIGHT;

// Bottom padding pages keep clear for the nav. A CSS value, not a number: it
// drops to the bottom safe area while the side rail stands in for the bottom
// bar (set on the root element by MobileNavTabs).
const NAV_HEIGHT_VAR = '--mobile-nav-height';
export const MOBILE_NAV_HEIGHT = `var(${NAV_HEIGHT_VAR}, ${BOTTOM_NAV_HEIGHT}px)`;

// Some phones reserve a whole side of the screen (the iPhone Duo's outer
// screen: 84 CSS px for the status pill upright, the camera sideways). When a
// side inset is at least this wide, the tabs go in a column in it instead of
// the bottom bar, starting below the pill/camera.
const RAIL_MIN_INSET = 60;
// Upright the inset is on the right and the pill reaches well down it. While
// media plays, iOS draws a taller pill and puts the clock and the Wi-Fi/battery
// ring under it, down to ~230px, and a page cannot tell when that happens; at
// 160 the ring covered the Budget tab. 240 leaves ~400px for six tabs.
// Sideways it is on the left and the camera sits level with the header, and
// the screen is only ~450px tall, so the column starts just below the header;
// starting at 160 there left ~260px for six tabs and bunched them up.
const RAIL_TOP = { right: 240, left: 56 } as const;

function useSideRail(): 'left' | 'right' | null {
  const [side, setSide] = useState<'left' | 'right' | null>(null);
  useEffect(() => {
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;' +
      'padding-left:env(safe-area-inset-left);' +
      'padding-right:env(safe-area-inset-right)';
    document.body.appendChild(probe);
    const measure = () => {
      const s = getComputedStyle(probe);
      const left = parseFloat(s.paddingLeft) || 0;
      const right = parseFloat(s.paddingRight) || 0;
      setSide(
        right >= RAIL_MIN_INSET && right >= left
          ? 'right'
          : left >= RAIL_MIN_INSET
            ? 'left'
            : null,
      );
    };
    // iOS can update the insets a moment after the resize on rotation.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      measure();
      clearTimeout(timer);
      timer = setTimeout(measure, 300);
    };
    measure();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      probe.remove();
    };
  }, []);
  return side;
}

export function MobileNavTabs() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const isTestEnv = useIsTestEnv();
  const dispatch = useDispatch();
  const [navbarState, setNavbarState] = useState<'default' | 'open' | 'hidden'>(
    'default',
  );
  const railSide = useSideRail();
  const isRail = isNarrowWidth && railSide !== null;

  useEffect(() => {
    if (!isRail) {
      return;
    }
    const root = document.documentElement;
    root.style.setProperty(NAV_HEIGHT_VAR, 'env(safe-area-inset-bottom)');
    return () => {
      root.style.removeProperty(NAV_HEIGHT_VAR);
    };
  }, [isRail]);

  const navTabStyle = {
    flex: `1 1 ${100 / COLUMN_COUNT}%`,
    height: ROW_HEIGHT,
    padding: 10,
    maxWidth: `${100 / COLUMN_COUNT}%`,
  };

  const [{ y }, api] = useSpring(() => ({ from: { y: OPEN_DEFAULT_Y } }), []);

  const openFull = useCallback(
    ({ canceled }: { canceled?: boolean }) => {
      // when cancel is true, it means that the user passed the upwards threshold
      // so we change the spring config to create a nice wobbly effect
      setNavbarState('open');
      void api.start({
        to: { y: OPEN_FULL_Y },
        immediate: isTestEnv,
        config: canceled ? config.wobbly : config.stiff,
      });
    },
    [api, isTestEnv],
  );

  const openDefault = useCallback(
    (velocity = 0) => {
      setNavbarState('default');
      void api.start({
        to: { y: OPEN_DEFAULT_Y },
        immediate: isTestEnv,
        config: { ...config.stiff, velocity },
      });
    },
    [api, isTestEnv],
  );

  const hide = useCallback(
    (velocity = 0) => {
      setNavbarState('hidden');
      void api.start({
        to: { y: HIDDEN_Y },
        immediate: isTestEnv,
        config: { ...config.stiff, velocity },
      });
    },
    [api, isTestEnv],
  );

  // The same route element serves every settings page (/settings/*), so the
  // navbar isn't remounted when navigating between them. Reset it on every
  // route change so a navbar hidden by scrolling doesn't stay hidden.
  const { pathname } = useLocation();
  useEffect(() => {
    openDefault();
  }, [pathname, openDefault]);

  useEffect(() => {
    if (!isNarrowWidth) {
      return;
    }

    const navHeight = isRail
      ? 0
      : navbarState === 'open'
        ? TOTAL_HEIGHT + PILL_HEIGHT
        : navbarState === 'hidden'
          ? PILL_HEIGHT
          : BOTTOM_NAV_HEIGHT;

    dispatch(
      setNotificationInset({
        inset: { bottom: navHeight + NOTIFICATION_GAP },
      }),
    );

    return () => {
      dispatch(setNotificationInset(null));
    };
  }, [dispatch, isNarrowWidth, isRail, navbarState]);

  const navTabs = [
    {
      name: t('Budget'),
      path: '/budget',
      style: navTabStyle,
      Icon: SvgWallet,
    },
    {
      name: t('Transaction'),
      path: '/transactions/new',
      style: navTabStyle,
      Icon: SvgAdd,
    },
    {
      name: t('Accounts'),
      path: '/accounts',
      style: navTabStyle,
      Icon: SvgPiggyBank,
    },
    {
      name: t('Reports'),
      path: '/reports',
      style: navTabStyle,
      Icon: SvgReports,
    },
    {
      name: t('Schedules'),
      path: '/schedules',
      style: navTabStyle,
      Icon: SvgCalendar3,
    },
    {
      name: t('Settings'),
      path: '/settings',
      style: navTabStyle,
      Icon: SvgCog,
    },
  ].map(tab =>
    isRail ? (
      <NavTab
        key={tab.path}
        onClick={() => openDefault()}
        {...tab}
        style={{
          padding: '4px 2px',
          fontSize: 10,
          lineHeight: 1.2,
          gap: 2,
        }}
        activeColor={theme.mobileHeaderText}
        inactiveColor={theme.mobileHeaderTextSubdued}
      />
    ) : (
      <NavTab key={tab.path} onClick={() => openDefault()} {...tab} />
    ),
  );

  useScrollListener(
    useCallback(
      ({ isScrolling, hasScrolledToEnd }) => {
        if (isScrolling('down') && !hasScrolledToEnd('up')) {
          hide();
        } else if (isScrolling('up') && !hasScrolledToEnd('down')) {
          openDefault();
        }
      },
      [hide, openDefault],
    ),
  );

  const bind = useDrag(
    ({
      last,
      velocity: [, vy],
      direction: [, dy],
      offset: [, oy],
      cancel,
      canceled,
    }) => {
      // if the user drags up passed a threshold, then we cancel
      // the drag so that the sheet resets to its open position
      if (oy < 0) {
        cancel();
      }

      // when the user releases the sheet, we check whether it passed
      // the threshold for it to close, or if we reset it to its open position
      if (last) {
        if (oy > ROW_HEIGHT * 0.5 || (vy > 0.5 && dy > 0)) {
          openDefault(vy);
        } else {
          openFull({ canceled });
        }
      } else {
        // when the user keeps dragging, we just move the sheet according to
        // the cursor position
        void api.start({ to: { y: oy }, immediate: true });
      }
    },
    {
      from: () => [0, y.get()],
      filterTaps: true,
      bounds: { top: -TOTAL_HEIGHT, bottom: TOTAL_HEIGHT - ROW_HEIGHT },
      axis: 'y',
      rubberband: true,
    },
  );

  if (isRail && railSide) {
    return (
      <nav
        data-navbar-state="rail"
        style={{
          position: 'fixed',
          top: RAIL_TOP[railSide],
          bottom: 'env(safe-area-inset-bottom)',
          ...(railSide === 'right' ? { right: 0 } : { left: 0 }),
          width: `env(safe-area-inset-${railSide})`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-evenly',
          // Above the purple SafeAreaStrips in FinancesApp it sits on.
          zIndex: 1002,
        }}
      >
        {navTabs}
      </nav>
    );
  }

  return (
    <animated.div
      role="navigation"
      {...bind()}
      style={{
        y,
        touchAction: 'pan-x',
        backgroundColor: theme.mobileNavBackground,
        borderTop: `1px solid ${theme.menuBorder}`,
        ...styles.shadow,
        height: TOTAL_HEIGHT + PILL_HEIGHT,
        // Pinned inside the side safe areas, not width 100%: with no left set,
        // a fixed box starts where the pane's padding ends and runs off the
        // other side. It stops where the content above it stops; the
        // SafeAreaStrips in FinancesApp fill the insets.
        left: 'env(safe-area-inset-left)',
        right: 'env(safe-area-inset-right)',
        position: 'fixed',
        zIndex: 100,
        bottom: 0,
        ...(!isNarrowWidth && { display: 'none' }),
      }}
      data-navbar-state={navbarState}
    >
      <View>
        <div
          style={{
            backgroundColor: theme.pillBorder,
            borderRadius: 10,
            width: 30,
            marginTop: 5,
            marginBottom: 5,
            padding: 2,
            alignSelf: 'center',
          }}
        />
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            height: TOTAL_HEIGHT,
            width: '100%',
          }}
        >
          {navTabs}
        </View>
      </View>
    </animated.div>
  );
}

type NavTabIconProps = {
  width: number;
  height: number;
  style?: CSSProperties;
};

type NavTabProps = {
  name: string;
  path: string;
  Icon: ComponentType<NavTabIconProps>;
  style?: CSSProperties;
  onClick: ComponentProps<typeof NavLink>['onClick'];
  activeColor?: string;
  inactiveColor?: string;
};

function NavTab({
  Icon: TabIcon,
  name,
  path,
  style,
  onClick,
  activeColor = theme.mobileNavItemSelected,
  inactiveColor = theme.mobileNavItem,
}: NavTabProps) {
  return (
    <NavLink
      to={path}
      style={({ isActive }) => ({
        ...styles.noTapHighlight,
        alignItems: 'center',
        color: isActive ? activeColor : inactiveColor,
        display: 'flex',
        flexDirection: 'column',
        textDecoration: 'none',
        textAlign: 'center',
        textWrap: 'balance',
        userSelect: 'none',
        ...style,
      })}
      onClick={onClick}
    >
      <TabIcon width={22} height={22} style={{ minHeight: '22px' }} />
      {name}
    </NavLink>
  );
}
