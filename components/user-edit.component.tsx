import { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  View,
  TextInput,
  Text,
  StyleSheet,
} from 'react-native';

type Props = {
  user: { id?: number; name?: string };
  onChange: (user: { name: string }) => Promise<unknown>;
  saving?: boolean;
};

/**
 * Edit an account display name, save only valid changes and display save failures.
 *
 * @param props - Component properties.
 * @param props.user - Account profile whose display name is being edited.
 * @param props.onChange - Asynchronous callback saving the new display name.
 * @param [props.saving=false] - Whether an external profile save is running.
 * @returns The display-name editor.
 */
export default function UserEdit({ user, onChange, saving = false }: Props) {
  const [name, setName] = useState(user.name || '');
  const [error, setError] = useState('');
  useEffect(() => {
    setName(user.name || '');
  }, [user.name]);
  const changed = name.trim() !== (user.name || '');
  const canSave = changed && Boolean(name.trim()) && !saving;

  /**
   * Save a valid changed display name and display recoverable failures in the editor.
   *
   * @returns A promise that resolves after the operation completes.
   */
  const save = async () => {
    if (!canSave) return;
    setError('');
    try {
      await onChange({ name: name.trim() });
    } catch {
      setError('Your name could not be saved. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Display name</Text>
      <TextInput
        accessibilityLabel="Display name"
        style={styles.input}
        value={name}
        onChangeText={setName}
        onSubmitEditing={save}
        editable={!saving}
        maxLength={64}
        placeholder="Choose a name"
        placeholderTextColor="#94a3b8"
        returnKeyType="done"
      />
      <Text style={styles.hint}>
        This is how you appear in contacts and conversations.
      </Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={!canSave}
        onPress={save}
        style={[styles.button, !canSave && styles.disabled]}
      >
        {saving ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.buttonText}>Save changes</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 10 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569' },
  input: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#172b4d',
  },
  hint: { fontSize: 12, lineHeight: 18, color: '#8492a6' },
  button: {
    marginTop: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    borderRadius: 14,
  },
  disabled: { backgroundColor: '#e8edf4' },
  buttonText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
  error: { color: '#b91c1c', fontSize: 13 },
});
