// Lets TS treat `import Logo from './logo.svg'` as a React component
// after react-native-svg-transformer rewrites it.
declare module '*.svg' {
  import type { FC } from 'react';
  import type { SvgProps } from 'react-native-svg';
  const content: FC<SvgProps>;
  export default content;
}
