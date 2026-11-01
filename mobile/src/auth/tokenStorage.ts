import * as SecureStore from 'expo-secure-store';

const REFRESH_TOKEN_KEY = 'veridoc_refresh_token';

/**
 * Access token hanya hidup di memori proses. Tidak pernah ditulis ke SecureStore,
 * AsyncStorage, maupun storage lain — hilang saat aplikasi ditutup/refresh.
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}

export async function getRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setRefreshToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

export async function clearRefreshToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  } catch {
    // abaikan: token memang sudah tidak ada / storage tidak tersedia
  }
}

export async function clearTokens(): Promise<void> {
  clearAccessToken();
  await clearRefreshToken();
}
