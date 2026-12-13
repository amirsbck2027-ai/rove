import { Platform } from 'react-native';

export const colors = {
  canvas: '#070B12',
  surface: '#0F1622',
  surfaceRaised: '#141C27',
  surfaceMuted: 'rgba(255,255,255,0.06)',
  accent: '#7CC4FF',
  accentSoft: 'rgba(124,196,255,0.14)',
  textPrimary: '#F5F8FC',
  textSecondary: 'rgba(220,230,245,0.68)',
  textTertiary: 'rgba(180,195,215,0.48)',
  success: '#34D399',
  wait: '#FBBF24',
  danger: '#FF6B6B',
  hairline: 'rgba(255,255,255,0.10)',
  scrim: 'rgba(6,10,16,0.52)',
} as const;

export const glass = {
  blurTint: 'systemUltraThinMaterialDark' as const,
  blurIntensity: 45,
  sheetBlurIntensity: 64,
  highlightFrom: 'rgba(255,255,255,0.16)',
  highlightTo: 'rgba(255,255,255,0.02)',
  border: 'rgba(255,255,255,0.20)',
  fill: 'rgba(20,28,40,0.48)',
  darkFill: 'rgba(8,13,21,0.68)',
  iceFill: 'rgba(110,185,255,0.26)',
  iceBorder: 'rgba(155,215,255,0.55)',
  iceGlow: 'rgba(124,196,255,0.26)',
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
  largeTitle: { fontSize: 32, lineHeight: 38, fontWeight: '700' as const, letterSpacing: -0.4 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.2 },
  headline: { fontSize: 20, lineHeight: 26, fontWeight: '600' as const, letterSpacing: -0.1 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' as const },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '500' as const },
  subhead: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 1.0 },
  tabular: { fontVariant: ['tabular-nums'] as const },
};

export const layout = {
  screenX: space.md,
  sheetX: space.lg,
  headerTopGap: space.sm,
  maxContentWidth: 480,
  maxSheetWidth: 460,
} as const;

export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_BOTTOM_GAP = 8;
