import LogoLightHorizontal from '../../assets/logo-light-Horizontal.svg';
import LogoLightVertical from '../../assets/logo-light-verticle.svg';
import LogoDarkHorizontal from '../../assets/logo-dark-Horizontal.svg';
import LogoDarkVertical from '../../assets/logo-dark-verticle.svg';
import { useThemeStore } from '../store/theme.store';

type Variant = 'horizontal' | 'vertical';
type ThemeMode = 'light' | 'dark';

interface LogoProps {
  // Horizontal (3.7:1) for headers and inline brand bars; vertical (1:1) for
  // splash/lock/auth surfaces where the logo is the focus.
  variant?: Variant;
  // Force a specific variant. Default 'auto' follows the app theme — light
  // theme renders the dark-ink logo (intended for light bg), dark theme
  // renders the white-out logo (intended for dark bg).
  theme?: ThemeMode | 'auto';
  // Pixel HEIGHT — width auto-derives from the SVG's intrinsic aspect ratio.
  height?: number;
}

const ASPECT: Record<Variant, number> = {
  horizontal: 402 / 109,
  vertical: 260 / 266,
};

const COMPONENTS: Record<Variant, Record<ThemeMode, React.FC<{ width: number; height: number }>>> = {
  horizontal: { light: LogoLightHorizontal, dark: LogoDarkHorizontal },
  vertical: { light: LogoLightVertical, dark: LogoDarkVertical },
};

export function Logo({
  variant = 'horizontal',
  theme = 'auto',
  height = variant === 'horizontal' ? 36 : 96,
}: LogoProps) {
  const resolved = useThemeStore((s) => s.resolved);
  // 'light' logo is dark-ink (for light surfaces); 'dark' logo is white-out
  // (for dark surfaces). So in dark mode we want the dark-variant logo.
  const effective: ThemeMode = theme === 'auto' ? resolved : theme;
  const Component = COMPONENTS[variant][effective];
  const width = Math.round(height * ASPECT[variant]);
  return <Component width={width} height={height} />;
}
