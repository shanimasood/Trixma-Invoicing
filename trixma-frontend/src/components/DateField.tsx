import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { HelperText, IconButton, TextInput } from 'react-native-paper';
import DateTimePicker from '@react-native-community/datetimepicker';

interface DateFieldProps {
  value: string;          // 'YYYY-MM-DD' (use '' for "not set")
  onChange: (next: string) => void;
  label: string;
  // When true, shows a small × that clears the date back to ''.
  clearable?: boolean;
  error?: string;
  disabled?: boolean;
}

const isoToDate = (iso: string): Date => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return new Date(`${iso}T00:00:00`);
  return new Date();
};
const dateToIso = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// Wraps Paper's TextInput with a native date picker. Tap the field → calendar.
// Stores values as ISO date strings so it slots into existing form schemas
// without changing types.
export function DateField({ value, onChange, label, clearable, error, disabled }: DateFieldProps) {
  const [open, setOpen] = useState(false);

  const handlePickerChange = (
    _evt: { type?: string },
    selected?: Date,
  ) => {
    // Android: tapping outside or "Cancel" fires onChange with type='dismissed'.
    // iOS: fires repeatedly while spinning the wheel — treat each as the latest.
    setOpen(Platform.OS === 'ios');
    if (_evt.type === 'set' && selected) {
      onChange(dateToIso(selected));
    } else if (Platform.OS === 'ios' && selected) {
      onChange(dateToIso(selected));
    }
  };

  return (
    <View>
      <Pressable disabled={disabled} onPress={() => !disabled && setOpen(true)}>
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            label={label}
            value={value}
            placeholder="YYYY-MM-DD"
            editable={false}
            error={!!error}
            right={
              clearable && value ? (
                <TextInput.Icon
                  icon="close"
                  forceTextInputFocus={false}
                  onPress={() => onChange('')}
                />
              ) : undefined
            }
          />
        </View>
      </Pressable>
      {error ? <HelperText type="error" visible>{error}</HelperText> : null}
      {open && (
        <DateTimePicker
          value={isoToDate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={handlePickerChange}
        />
      )}
      {Platform.OS === 'ios' && open && (
        // iOS inline picker doesn't auto-dismiss; provide a small explicit close.
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <IconButton icon="check" onPress={() => setOpen(false)} />
        </View>
      )}
    </View>
  );
}
