/**
 * Konfigurasi dinamis (Task 13.2). Membungkus app.json statis dan hanya
 * menambah cleartext untuk build EAS profil "preview" (demo sidang): backend
 * di laptop diakses HP lewat hotspot, HTTP cleartext.
 *
 * Sumber EAS_BUILD_PROFILE: dokumentasi resmi EAS — "EAS Build Runtime
 * Environment" (https://docs.expo.dev/build-reference/environment-variables/):
 * environment build cloud menyediakan EAS_BUILD_PROFILE di antara variabel
 * lain (EAS_BUILD_PLATFORM, EAS_BUILD_ID, ...). Di luar EAS (expo start,
 * export lokal) variabel itu tidak ada → tanpa cleartext, config persis
 * seperti app.json → profil development tidak berubah.
 */
const STATIC_CONFIG = require('./app.json').expo;

module.exports = (() => {
  const isPreviewBuild = process.env.EAS_BUILD_PROFILE === 'preview';

  if (!isPreviewBuild) {
    return STATIC_CONFIG;
  }

  return {
    ...STATIC_CONFIG,
    plugins: [
      ...STATIC_CONFIG.plugins,
      [
        'expo-build-properties',
        {
          android: {
            usesCleartextTraffic: true,
          },
        },
      ],
    ],
  };
})();
