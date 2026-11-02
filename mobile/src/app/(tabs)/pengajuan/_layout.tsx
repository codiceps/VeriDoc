import { Stack } from 'expo-router';

/**
 * Stack di dalam tab Pengajuan (Task 11.1).
 * URL/deep link: /pengajuan (landing) dan /pengajuan/baru (form).
 * Tanpa header — layar punya judul dan tombol kembali sendiri.
 */
export default function PengajuanLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="baru" />
      <Stack.Screen name="sukses" />
    </Stack>
  );
}
