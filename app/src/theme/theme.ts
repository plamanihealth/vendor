import { palette, radii, shadows, spacing, typography } from './tokens';

export type AvatarTone = 'secondary' | 'tertiary' | 'primary' | 'action' | 'neutral';

export interface AvatarColors {
  background: string;
  foreground: string;
}

export const avatarToneMap: Record<AvatarTone, AvatarColors> = {
  secondary: {
    background: palette.secondaryFixed,
    foreground: palette.onSecondaryFixed,
  },
  tertiary: {
    background: palette.tertiaryFixed,
    foreground: palette.onTertiaryFixed,
  },
  primary: {
    background: palette.primaryFixed,
    foreground: palette.onPrimaryFixed,
  },
  action: {
    background: palette.actionBlue,
    foreground: palette.onSecondary,
  },
  neutral: {
    background: palette.surfaceContainer,
    foreground: palette.primary,
  },
};

export const theme = {
  colors: {
    // Primary & Brand
    primary: palette.primary,
    onPrimary: palette.onPrimary,
    primaryContainer: palette.primaryContainer,
    onPrimaryContainer: palette.onPrimaryContainer,
    primaryPressed: palette.primaryPressed,
    primaryFixed: palette.primaryFixed,
    onPrimaryFixed: palette.onPrimaryFixed,

    // Secondary & Action Blue
    secondary: palette.secondary,
    onSecondary: palette.onSecondary,
    secondaryContainer: palette.secondaryContainer,
    secondaryFixed: palette.secondaryFixed,
    onSecondaryFixed: palette.onSecondaryFixed,
    royalBlue: palette.royalBlue,
    tabInactive: palette.tabInactive,
    actionBlue: palette.actionBlue,
    actionBluePressed: palette.actionBluePressed,
    actionBlueTint: palette.actionBlueTint,
    noteBubbleBg: palette.noteBubbleBg,
    noteBubbleBorder: palette.noteBubbleBorder,
    noteBubblePressed: palette.noteBubblePressed,
    accentBlue: palette.accentBlue,

    // Tertiary
    tertiary: palette.tertiary,
    tertiaryFixed: palette.tertiaryFixed,
    onTertiaryFixed: palette.onTertiaryFixed,

    // Surfaces & Backgrounds
    background: palette.background,
    surface: palette.surface,
    surfaceCard: palette.surfaceContainerLowest,
    surfaceSubtle: palette.surfaceContainerLow,
    surfaceElevated: palette.surfaceContainer,
    surfaceHigh: palette.surfaceContainerHigh,
    surfaceHighest: palette.surfaceContainerHighest,
    neutralCanvas: palette.neutralCanvas,
    popoverPressed: palette.popoverPressed,
    surfaceTimeline: palette.popoverPressed,
    splashBackground: palette.primary,
    splashBackdrop: palette.splashBg,

    // Text
    textPrimary: palette.onSurface,
    textHeading: palette.slateDark,
    textTitle: palette.slateTitle,
    textSubheading: palette.slateSubheading,
    textSecondary: palette.onSurfaceVariant,
    textBody: palette.slateBody,
    textInfo: palette.slateInfo,
    textMuted: palette.slateMuted,
    textOutline: palette.outline,
    textHint: palette.slateHint,
    inverseSurface: palette.inverseSurface,
    inverseOnSurface: palette.inverseOnSurface,

    // Borders & Scrims
    border: palette.borderSubtle,
    borderVariant: palette.outlineVariant,
    borderVariant30: palette.outlineVariant30,
    borderVariant40: palette.outlineVariant40,
    borderVariant50: palette.outlineVariant50,
    scrimOverlay: palette.scrimOverlay,
    dialogScrim: palette.dialogScrim,

    // Status
    success: palette.success,
    successBright: palette.successBright,
    successContainer: palette.successContainer,
    warning: palette.warning,
    warningContainer: palette.warningContainer,
    danger: palette.error,
    onDanger: palette.onError,
    dangerContainer: palette.errorContainer,
    dangerContainerSoft: palette.errorContainer35,
    onDangerContainer: palette.onErrorContainer,
    dangerCritical: palette.errorCritical,

    // Brand Accents
    googleBlue: palette.googleBlue,
    googleGreen: palette.googleGreen,
    googleYellow: palette.googleYellow,
    googleRed: palette.googleRed,
    transparent: palette.transparent,
  },
  typography,
  spacing,
  radii,
  shadows,
} as const;

export type AppTheme = typeof theme;
