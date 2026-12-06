import type { TextStyle, ViewStyle } from 'react-native';

export const palette = {
  // Core Stitch Brand & Surface Tokens
  primary: '#011646',
  onPrimary: '#FFFFFF',
  primaryContainer: '#1A2C5B',
  onPrimaryContainer: '#8494CA',
  primaryFixed: '#DBE1FF',
  primaryFixedDim: '#B4C5FD',
  onPrimaryFixed: '#031847',
  onPrimaryFixedVariant: '#344575',
  inversePrimary: '#B4C5FD',

  secondary: '#0051D5',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#316BF3',
  onSecondaryContainer: '#FEFCFF',
  secondaryFixed: '#DBE1FF',
  secondaryFixedDim: '#B4C5FF',
  onSecondaryFixed: '#00174B',
  onSecondaryFixedVariant: '#003EA8',

  tertiary: '#091A2D',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#1F2F43',
  onTertiaryContainer: '#8797AF',
  tertiaryFixed: '#D3E4FE',
  tertiaryFixedDim: '#B7C8E1',
  onTertiaryFixed: '#0B1C30',
  onTertiaryFixedVariant: '#38485D',

  background: '#F7F9FB',
  onBackground: '#191C1E',
  surface: '#F7F9FB',
  surfaceBright: '#F7F9FB',
  surfaceDim: '#D8DADC',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F2F4F6',
  surfaceContainer: '#ECEEF0',
  surfaceContainerHigh: '#E6E8EA',
  surfaceContainerHighest: '#E0E3E5',
  surfaceVariant: '#E0E3E5',
  onSurface: '#191C1E',
  onSurfaceVariant: '#45464F',
  outline: '#757680',
  outlineVariant: '#C5C6D0',
  outlineVariant30: 'rgba(197, 198, 208, 0.3)',
  outlineVariant40: 'rgba(197, 198, 208, 0.4)',
  outlineVariant50: 'rgba(197, 198, 208, 0.5)',
  surfaceTint: '#4C5D8E',
  inverseSurface: '#2D3133',
  inverseOnSurface: '#EFF1F3',

  // Stitch Screen Action & Slate Extensions
  royalBlue: '#0B57D0',
  tabInactive: '#5F6368',
  actionBlue: '#0B65D1',
  actionBluePressed: '#0954B0',
  actionBlueTint: '#E8F1FC',
  noteBubbleBg: '#EFF6FF',
  noteBubbleBorder: '#BFDBFE',
  noteBubblePressed: '#DBEAFE',
  accentBlue: '#2563EB',
  accentBluePressed: '#1D4ED8',
  primaryPressed: '#121F40',
  neutralCanvas: '#F8FAFC',
  popoverPressed: '#F1F5F9',
  borderSubtle: '#E2E8F0',
  borderCheckbox: '#CBD5E1',
  slateDark: '#0F172A',
  slateTitle: '#111827',
  slateSubheading: '#1E293B',
  slateInfo: '#334155',
  slateBody: '#475569',
  slateMuted: '#64748B',
  slateHint: '#94A3B8',

  // Semantic Status Tokens
  success: '#059669',
  successBright: '#16A34A',
  successContainer: '#ECFDF5',
  warning: '#D97706',
  warningContainer: '#FFFBEB',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  errorContainer35: 'rgba(255, 218, 214, 0.35)',
  onErrorContainer: '#93000A',
  errorCritical: '#DC2626',

  // Overlays & Scrims
  scrimOverlay: 'rgba(26, 44, 91, 0.4)',
  dialogScrim: 'rgba(0, 0, 0, 0.5)',
  splashBg: '#000000',
  transparent: 'transparent',

  // Google Brand Multi-Color Emblem
  googleBlue: '#4285F4',
  googleGreen: '#34A853',
  googleYellow: '#FBBC05',
  googleRed: '#EA4335',
} as const;

export type TypographyToken = Pick<
  TextStyle,
  'fontSize' | 'fontWeight' | 'lineHeight' | 'letterSpacing'
> & {
  fontFamily: string;
};

export const typography: Record<
  | 'display'
  | 'headlineLg'
  | 'headlineMd'
  | 'headlineSm'
  | 'bodyLg'
  | 'bodyMd'
  | 'bodySm'
  | 'labelLg'
  | 'labelMd'
  | 'labelSm',
  TypographyToken
> = {
  display: {
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 32,
    fontWeight: '700',
    lineHeight: 40,
    letterSpacing: -0.64,
  },
  headlineLg: {
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 34,
    letterSpacing: -0.39,
  },
  headlineMd: {
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
    letterSpacing: -0.22,
  },
  headlineSm: {
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 24,
    letterSpacing: -0.09,
  },
  bodyLg: {
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 24,
    letterSpacing: 0,
  },
  bodyMd: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
    letterSpacing: 0,
  },
  bodySm: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
    letterSpacing: 0.06,
  },
  labelLg: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    letterSpacing: 0.14,
  },
  labelMd: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
    letterSpacing: 0.12,
  },
  labelSm: {
    fontFamily: 'Inter',
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 14,
    letterSpacing: 0.4,
  },
};

export const spacing = {
  spaceXs: 4,
  spaceSm: 8,
  gutterSm: 12,
  spaceMd: 16,
  gutter: 16,
  margin: 16,
  spaceLg: 24,
  marginTablet: 24,
  spaceXl: 32,
} as const;

export const radii = {
  sm: 4,
  default: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export type ShadowStyle = Pick<
  ViewStyle,
  'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius' | 'elevation'
>;

export const shadows: Record<'level0' | 'level1' | 'level2' | 'level3', ShadowStyle> = {
  level0: {
    shadowColor: palette.transparent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  level1: {
    shadowColor: palette.primaryContainer,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  level2: {
    shadowColor: palette.primaryContainer,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 5,
  },
  level3: {
    shadowColor: palette.primaryContainer,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
};
