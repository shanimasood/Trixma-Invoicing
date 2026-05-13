import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

// Brand palette extracted from the Trixma logo gradients.
// Deep navy through bright blue to soft sky — a "trustworthy fintech blue"
// vibe that matches the wordmark.
export const brand = {
  navy: '#283E7A',       // deepest tone in the logo
  deep: '#003CB7',       // primary deep brand
  blue: '#1770FF',       // signature bright brand
  bright: '#0087FF',     // accent bright
  light: '#48AFFF',      // light brand
  sky: '#90E0FF',        // soft sky
  cyan: '#2CB5DA',       // teal accent
  cyanLight: '#7DD4FF',
};

// Gradient stops chosen for hero surfaces — diagonal "deep blue → cyan" so
// the brand reads even with the wordmark sitting on top.
export const heroGradient = ['#003CB7', '#1770FF', '#48AFFF'] as const;
export const softGradient = ['#E8F1FF', '#D8E5FF', '#CDE7FF'] as const; // very subtle for dashboard hero
export const softDarkGradient = ['#142847', '#0F1F3D', '#0B1A35'] as const;

// MD3 light theme overridden with brand colors. Containers stay light tinted
// so cards/chips read as "branded" without screaming.
export const trixmaLightTheme: MD3Theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: brand.blue,
    onPrimary: '#FFFFFF',
    primaryContainer: '#D8E5FF',
    onPrimaryContainer: '#001A4D',

    secondary: brand.bright,
    onSecondary: '#FFFFFF',
    secondaryContainer: '#CDE5FF',
    onSecondaryContainer: '#001E2F',

    tertiary: brand.cyan,
    onTertiary: '#FFFFFF',
    tertiaryContainer: '#B9EAFF',
    onTertiaryContainer: '#001F2A',

    background: '#FBFCFF',
    onBackground: '#1A1B1F',
    surface: '#FBFCFF',
    onSurface: '#1A1B1F',
    surfaceVariant: '#E2E7F1',
    onSurfaceVariant: '#44464F',
    inverseSurface: '#2F3036',
    inverseOnSurface: '#F2F0F4',
    inversePrimary: '#AEC8FF',

    outline: '#74777F',
    outlineVariant: '#CDD2DC',

    error: '#BA1A1A',
    onError: '#FFFFFF',
    errorContainer: '#FFDAD6',
    onErrorContainer: '#410002',

    backdrop: 'rgba(20, 28, 51, 0.4)',
  },
};

// MD3 dark theme overridden so brand reads as soft blue on near-black.
export const trixmaDarkTheme: MD3Theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#AEC8FF',
    onPrimary: '#002C70',
    primaryContainer: '#003FA5',
    onPrimaryContainer: '#D8E5FF',

    secondary: '#9CCBFF',
    onSecondary: '#003253',
    secondaryContainer: '#004B73',
    onSecondaryContainer: '#CDE5FF',

    tertiary: '#5DD5FF',
    onTertiary: '#003547',
    tertiaryContainer: '#004D65',
    onTertiaryContainer: '#B9EAFF',

    background: '#0F1217',
    onBackground: '#E2E2E9',
    surface: '#0F1217',
    onSurface: '#E2E2E9',
    surfaceVariant: '#3E4150',
    onSurfaceVariant: '#C4C6D0',
    inverseSurface: '#E2E2E9',
    inverseOnSurface: '#2F3036',
    inversePrimary: brand.blue,

    outline: '#8E9099',
    outlineVariant: '#44464F',

    error: '#FFB4AB',
    onError: '#690005',
    errorContainer: '#93000A',
    onErrorContainer: '#FFDAD6',

    backdrop: 'rgba(0, 0, 0, 0.55)',
  },
};
