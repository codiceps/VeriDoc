@echo off
set TOKEN=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjYyOGM3NGVjLTg4ZDItNDkxNi1hYTdlLWVkYzdiMWE3YzRlMiIsImVtYWlsIjoibWFoYXNpc3dhQHRlc3QuY29tIiwicm9sZSI6Im1haGFzaXN3YSIsInRva2VuX3ZlcnNpb24iOjIsImlhdCI6MTc4NDExMjY4MSwiZXhwIjoxNzg0MTEzNTgxfQ.ey8nOSTqVYoKo7mhQedYQwmJ6XdCdlx3zSBK9jewZCg
curl.exe -s -X POST "http://localhost:3002/api/applications" ^
  -H "Authorization: Bearer %TOKEN%" ^
  -F "jenis_surat=surat_aktif_kuliah" ^
  -F "data_fields={\"nama_lengkap\":\"Budi\",\"nim\":\"123\",\"program_studi\":\"Informatika\",\"semester\":\"6\",\"tahun_akademik\":\"2025/2026\",\"tujuan\":\"test\"}" ^
  -F "syarat=@test.exe;type=application/x-msdownload"
