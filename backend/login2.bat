@echo off
curl.exe -s -X POST http://localhost:3002/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"mahasiswa2@test.com\",\"password\":\"password123\"}"
