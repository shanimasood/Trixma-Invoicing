import { Redirect } from 'expo-router';

// The auth gate in app/_layout.tsx will bounce to /login if there's no token.
export default function Index() {
  return <Redirect href="/dashboard" />;
}
