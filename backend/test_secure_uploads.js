async function main() {
  const baseURL = 'http://localhost:3001';

  // 1. Coba akses via static uploads (Harus gagal 404 karena app.use('/uploads') dihapus)
  const staticRes = await fetch(`${baseURL}/uploads/test.pdf`);
  console.log(`Static access /uploads/test.pdf -> Status: ${staticRes.status}`);
  if (staticRes.status === 404) {
    console.log('✅ Berhasil: Akses static file dilarang (404 Not Found)');
  } else {
    console.log('❌ Gagal: Akses static file masih terbuka!');
  }

  // 2. Coba akses via endpoint API tanpa token (Harus gagal 401)
  const apiRes = await fetch(`${baseURL}/api/applications/some-id/files/test.pdf`);
  console.log(`API access tanpa token -> Status: ${apiRes.status}`);
  if (apiRes.status === 401) {
    console.log('✅ Berhasil: Endpoint API terlindungi JWT (401 Unauthorized)');
  } else {
    console.log('❌ Gagal: Endpoint API tidak terlindungi!');
  }
}
main();
