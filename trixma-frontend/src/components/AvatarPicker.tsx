import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { mediaUrl } from '../utils/media';

const isLocalFileUri = (v: string | null | undefined): boolean =>
  typeof v === 'string' && v.startsWith('file://');

interface AvatarPickerProps {
  value: string;            // '' | local file:// URI | server-relative path
  onChange: (next: string) => void;
  label?: string;
  size?: number;
}

export function AvatarPicker({ value, onChange, label = 'PHOTO', size = 96 }: AvatarPickerProps) {
  const theme = useTheme();

  const displayUri = value
    ? (isLocalFileUri(value) ? value : mediaUrl(value))
    : null;

  const pickFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to pick an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      onChange(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow camera access to take a photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      onChange(result.assets[0].uri);
    }
  };

  const openMenu = () => {
    const buttons: Array<{ text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }> = [
      { text: 'Take photo', onPress: takePhoto },
      { text: 'Choose from library', onPress: pickFromLibrary },
    ];
    if (value) {
      buttons.push({ text: 'Remove photo', style: 'destructive', onPress: () => onChange('') });
    }
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Photo', undefined, buttons);
  };

  return (
    <View style={styles.wrapper}>
      <Text variant="labelMedium" style={styles.label}>{label}</Text>
      <Pressable
        onPress={openMenu}
        style={({ pressed }) => [
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: theme.colors.outline,
            backgroundColor: theme.colors.surfaceVariant,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        {displayUri ? (
          <Image source={{ uri: displayUri }} style={[styles.image, { borderRadius: size / 2 }]} />
        ) : (
          <View style={styles.placeholder}>
            <MaterialCommunityIcons name="camera-plus-outline" size={28} color={theme.colors.onSurfaceVariant} />
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Add photo
            </Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: 8, marginBottom: 8 },
  label: { opacity: 0.7, letterSpacing: 0.5 },
  circle: {
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  placeholder: { alignItems: 'center', gap: 4 },
});
