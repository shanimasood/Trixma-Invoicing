import { useEffect, useRef } from 'react';
import {
  Alert,
  Animated,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Avatar, Divider, MD3Theme, Text, useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDrawerStore } from '../store/drawer.store';
import { useAuth } from '../hooks/useAuth';
import { useThemeStore, type ThemeMode } from '../store/theme.store';
import { BiometricToggle } from './BiometricToggle';
import { mediaUrl } from '../utils/media';

interface DrawerItem {
  label: string;
  icon: string;
  href: string;
}

interface DrawerGroup {
  title: string;
  items: DrawerItem[];
}

const GROUPS: DrawerGroup[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Catalog', icon: 'folder-open-outline', href: '/profile/catalog' },
      { label: 'Recurring invoices', icon: 'autorenew', href: '/profile/recurring' },
      { label: 'Auto reminders', icon: 'bell-outline', href: '/profile/reminders' },
      { label: 'Time tracking', icon: 'clock-outline', href: '/profile/time' },
      { label: 'Expenses', icon: 'cash-multiple', href: '/profile/expenses' },
    ],
  },
  {
    title: 'Reporting',
    items: [
      { label: 'Reports', icon: 'chart-line', href: '/profile/reports' },
      { label: 'Data exports', icon: 'download-outline', href: '/profile/exports' },
      { label: 'Audit log', icon: 'history', href: '/profile/audit-log' },
    ],
  },
];

export function CustomDrawer() {
  const theme = useTheme();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const open = useDrawerStore((s) => s.open);
  const setOpen = useDrawerStore((s) => s.setOpen);
  const { width: screenW } = useWindowDimensions();
  const drawerW = Math.min(300, Math.max(260, screenW * 0.82));

  const translate = useRef(new Animated.Value(-drawerW)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translate, {
        toValue: open ? 0 : -drawerW,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(fade, {
        toValue: open ? 1 : 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [open, drawerW, translate, fade]);

  const close = () => setOpen(false);

  const navigate = (href: string) => {
    close();
    router.push(href as never);
  };

  const onSignOut = () => {
    close();
    Alert.alert('Sign out?', 'You will need to log in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const initial = user?.name?.trim().charAt(0).toUpperCase() || '?';
  const logoUri = mediaUrl(user?.logoUrl);

  const backdropOpacity = fade.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.45],
  });

  return (
    <View
      pointerEvents={open ? 'auto' : 'none'}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: backdropOpacity }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
      </Animated.View>

      <Animated.View
        style={[
          styles.drawer,
          {
            width: drawerW,
            backgroundColor: theme.colors.background,
            transform: [{ translateX: translate }],
            paddingTop: StatusBar.currentHeight ?? 0,
          },
        ]}
      >
        <SafeAreaView edges={['top', 'left', 'bottom']} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll}>
            <Pressable
              onPress={() => navigate('/profile/edit')}
              style={[styles.hero, { backgroundColor: theme.colors.surfaceVariant }]}
            >
              {logoUri
                ? <Avatar.Image size={56} source={{ uri: logoUri }} />
                : <Avatar.Text size={56} label={initial} />}
              <View style={styles.heroText}>
                <Text variant="titleMedium" style={styles.heroName} numberOfLines={1}>
                  {user?.name ?? '—'}
                </Text>
                <Text variant="bodySmall" style={styles.dim} numberOfLines={1}>
                  {user?.email ?? '—'}
                </Text>
                <View style={styles.editRow}>
                  <MaterialCommunityIcons
                    name="pencil-outline"
                    size={12}
                    color={theme.colors.primary}
                  />
                  <Text
                    variant="labelSmall"
                    style={[styles.editText, { color: theme.colors.primary }]}
                  >
                    Edit profile
                  </Text>
                </View>
              </View>
            </Pressable>

            <View style={styles.section}>
              <Item
                label="Home"
                icon="home-outline"
                onPress={() => navigate('/dashboard')}
                theme={theme}
              />
            </View>

            <Divider style={styles.divider} />

            {GROUPS.map((group) => (
              <View key={group.title} style={styles.section}>
                <Text
                  variant="labelMedium"
                  style={[
                    styles.sectionTitle,
                    { color: theme.colors.onSurfaceVariant },
                  ]}
                >
                  {group.title.toUpperCase()}
                </Text>
                {group.items.map((item) => (
                  <Item
                    key={item.href}
                    label={item.label}
                    icon={item.icon}
                    onPress={() => navigate(item.href)}
                    theme={theme}
                  />
                ))}
              </View>
            ))}
          </ScrollView>

          <Divider />
          <View style={styles.biometricWrap}>
            <BiometricToggle />
          </View>
          <Divider />
          <AppearanceToggle theme={theme} />
          <Divider />
          <Pressable onPress={onSignOut} style={styles.signOut}>
            <MaterialCommunityIcons
              name="logout"
              size={20}
              color={theme.colors.error}
            />
            <Text
              variant="bodyMedium"
              style={{ color: theme.colors.error, fontWeight: '600' }}
            >
              Sign out
            </Text>
          </Pressable>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

function AppearanceToggle({ theme }: { theme: MD3Theme }) {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);

  const options: Array<{ value: ThemeMode; icon: string; label: string }> = [
    { value: 'light', icon: 'white-balance-sunny', label: 'Light' },
    { value: 'dark', icon: 'moon-waning-crescent', label: 'Dark' },
    { value: 'system', icon: 'theme-light-dark', label: 'Auto' },
  ];

  return (
    <View style={styles.appearance}>
      <Text variant="labelMedium" style={[styles.appearanceLabel, { color: theme.colors.onSurfaceVariant }]}>
        APPEARANCE
      </Text>
      <View style={[styles.appearanceRow, { backgroundColor: theme.colors.surfaceVariant }]}>
        {options.map((opt) => {
          const active = mode === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => setMode(opt.value)}
              style={[
                styles.appearancePill,
                active && { backgroundColor: theme.colors.background },
              ]}
            >
              <MaterialCommunityIcons
                name={opt.icon as never}
                size={16}
                color={active ? theme.colors.primary : theme.colors.onSurfaceVariant}
              />
              <Text
                variant="labelSmall"
                style={{
                  color: active ? theme.colors.primary : theme.colors.onSurfaceVariant,
                  fontWeight: active ? '700' : '500',
                }}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Item({
  label,
  icon,
  onPress,
  theme,
}: {
  label: string;
  icon: string;
  onPress: () => void;
  theme: MD3Theme;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.item,
        pressed && { backgroundColor: theme.colors.surfaceVariant },
      ]}
    >
      <MaterialCommunityIcons
        name={icon as never}
        size={22}
        color={theme.colors.onSurfaceVariant}
      />
      <Text
        variant="bodyMedium"
        style={[styles.itemLabel, { color: theme.colors.onSurface }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    elevation: 16,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 2, height: 0 },
  },
  scroll: { paddingBottom: 16 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: 16,
  },
  heroText: { flex: 1, gap: 2 },
  heroName: { fontWeight: '700' },
  dim: { opacity: 0.7 },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  editText: { fontWeight: '600' },
  divider: { marginVertical: 4 },
  section: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 4 },
  sectionTitle: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    letterSpacing: 0.6,
    fontWeight: '600',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
    marginVertical: 1,
  },
  itemLabel: { flex: 1 },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  biometricWrap: { paddingHorizontal: 20, paddingVertical: 12 },
  appearance: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  appearanceLabel: { letterSpacing: 0.6, fontWeight: '600' },
  appearanceRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  appearancePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 8,
  },
});
