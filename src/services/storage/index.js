// AsyncStorage wrapper: JSON in/out, never throws (returns null on failure).
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function readJSON(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function writeJSON(key, value) {
  return AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}

export function remove(key) {
  return AsyncStorage.removeItem(key).catch(() => {});
}
