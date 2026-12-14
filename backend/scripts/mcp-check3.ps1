$ErrorActionPreference = 'Stop'
$token = (Invoke-RestMethod -Uri http://127.0.0.1:8787/api/auth/login -Method Post -ContentType application/json -Body '{"email":"founder@modeldeck.test","password":"modeldeck-dev-pass-1"}').token
$env:MODELDECK_TOKEN = $token
$env:MODELDECK_URL = 'http://127.0.0.1:8787'
node scripts/stdio-check-auth.cjs
