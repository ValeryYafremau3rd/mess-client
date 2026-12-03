import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TextInput, View } from 'react-native';

/**
 * Render a search field that forwards text changes to its caller.
 *
 * @param props - Component properties.
 * @param props.searchTerm - Callback receiving each change to the search text.
 * @param [props.placeholder='Search users...'] - Text displayed while the input is empty.
 * @returns The search input.
 */
export default function Search({
  searchTerm,
  placeholder = 'Search users...',
}: {
  searchTerm: (text: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={styles.inputContainer}>
      <Ionicons name="search-outline" size={20} color="#8492a6" />
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor="#8492a6"
        onChangeText={searchTerm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  inputContainer: {
    marginHorizontal: 24,
    marginVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 16,
  },
  input: {
    flex: 1,
    height: 46,
    paddingHorizontal: 10,
    fontSize: 15,
    color: '#172b4d',
  },
});
