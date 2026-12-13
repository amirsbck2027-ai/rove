import { Platform } from 'react-native';

export const colors = {
  canvas: '#070B12',
  surface: '#0E141F',
  surfaceRaised: '#151D2B',
  surfaceMuted: 'rgba(255,255,255,0.06)',
  accent: '#7CC4FF',
  accentSoft: 'rgba(124,196,255,0.14)',
  textPrimary: '#F5F8FC',
  textSecondary: 'rgba(220,230,245,0.68)',
  textTertiary: 'rgba(180,195,215,0.46)',
  success: '#34D399',
  wait: '#FBBF24',
  danger: '#FF6B6B',
  hairline: 'rgba(255,255,255,0.09)',
  scrim: 'rgba(4,7,12,0.58)',
} as const;

export const glass = {
  blurTint: 'dark' as const,
  blurIntensity: 38,
  sheetBlurIntensity: 56,
  highlightFrom: 'rgba(255,255,255,0.08)',
  highlightTo: 'rgba(255,255,255,0.00)',
  border: 'rgba(255,255,255,0.12)',
  fill: 'rgba(15,21,31,0.72)',
  darkFill: 'rgba(10,15,24,0.86)',
  iceFill: 'rgba(124,196,255,0.22)',
  iceBorder: 'rgba(124,196,255,0.45)',
  iceGlow: 'rgba(124,196,255,0.22)',
} as const;

/** Strict 8pt spacing scale (4pt half-step only for tight icon/label gaps). */
export const space = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48,
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

/** Unified UI-thread Reanimated spring presets. */
export const spring = { damping: 18, stiffness: 220, mass: 0.9 } as const;
export const sheetSpring = { damping: 24, stiffness: 260, mass: 0.9 } as const;
export const pressScale = 0.96;

export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOpacity: 0.28,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
    },
    default: {},
  }),
  ice: Platform.select({
    ios: {
      shadowColor: colors.accent,
      shadowOpacity: 0.24,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 2 },
    },
    default: {},
  }),
};

export const type = {
  largeTitle: { fontSize: 30, lineHeight: 36, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' as const, letterSpacing: -0.3 },
  headline: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const, letterSpacing: -0.15 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' as const },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '500' as const },
  subhead: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.9 },
  tabular: { fontVariant: ['tabular-nums'] as const },
};

export const layout = {
  screenX: space.md,
  sheetX: 20,
  headerTopGap: 6,
  maxContentWidth: 460,
  maxSheetWidth: 440,
} as const;

export const TAB_BAR_HEIGHT = 58;
export const TAB_BAR_BOTTOM_GAP = 10;
