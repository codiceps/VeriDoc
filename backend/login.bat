@echo off
curl.exe -s -X POST http://localhost:3001/api/auth/login -H "Content-Type: application/json" -d @payload.json
