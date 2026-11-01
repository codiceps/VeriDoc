import { client, refreshAccessToken } from '@/api/client';
import { clearTokens, setAccessToken, setRefreshToken } from '@/auth/tokenStorage';

export type User = {
  id: string;
  email: string;
  name: string;
  role: 'mahasiswa' | 'baak' | 'kaprodi';
  token_version: number;
  created_at: string;
  updated_at: string;
};

export type LoginResult = {
  accessToken: string;
  refreshToken: string;
  user: User;
};

/** POST /auth/login — hanya untuk mobile, backend mengembalikan refreshToken di body. */
export async function login(email: string, password: string): Promise<LoginResult> {
  const response = await client.post('/auth/login', { email, password });
  const data: Partial<LoginResult> | undefined = response.data?.data;

  if (!data?.accessToken || !data?.refreshToken || !data?.user) {
    throw new Error('Respons login tidak lengkap (accessToken/refreshToken/user)');
  }

  setAccessToken(data.accessToken);
  await setRefreshToken(data.refreshToken);

  return data as LoginResult;
}

/**
 * POST /auth/refresh — memakai refresh token yang sama (backend tidak memutar token).
 * Dipakai juga oleh interceptor 401 di client.ts lewat refreshAccessToken().
 */
export async function refresh(): Promise<string> {
  return refreshAccessToken();
}

/** POST /auth/logout — perlu Bearer; token lokal dihapus apa pun hasilnya. */
export async function logout(): Promise<void> {
  try {
    await client.post('/auth/logout');
  } finally {
    await clearTokens();
  }
}

/** GET /auth/me — perlu Bearer. */
export async function me(): Promise<User> {
  const response = await client.get('/auth/me');
  const user: User | undefined = response.data?.data?.user;
  if (!user) {
    throw new Error('Respons /auth/me tidak berisi user');
  }
  return user;
}
