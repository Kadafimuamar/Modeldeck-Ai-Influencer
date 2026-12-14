$ErrorActionPreference = 'Stop'
$t = (Invoke-RestMethod -Uri http://127.0.0.1:8787/api/auth/login -Method Post -ContentType application/json -Body '{"email":"founder@modeldeck.test","password":"modeldeck-dev-pass-1"}').token
$H = @{ Authorization = 'Bearer ' + $t }
$r = Invoke-RestMethod -Uri http://127.0.0.1:8787/api/mcp -Method Post -ContentType application/json -Headers $H -Body '{"jsonrpc":"2.0","id":11,"method":"tools/call","params":{"name":"generate","arguments":{"modelKey":"nope-not-a-model","prompt":"x"}}}'
'bad-model-err=' + $r.error.code + ' msg=' + $r.error.message
$r = Invoke-RestMethod -Uri http://127.0.0.1:8787/api/mcp -Method Post -ContentType application/json -Headers $H -Body '{"jsonrpc":"2.0","id":12,"method":"tools/call","params":{"name":"list_templates","arguments":{}}}'
'templates=' + (($r.result.content[0].text | ConvertFrom-Json).templates.Count)
$r = Invoke-RestMethod -Uri http://127.0.0.1:8787/api/mcp -Method Post -ContentType application/json -Headers $H -Body '{"jsonrpc":"2.0","id":13,"method":"tools/call","params":{"name":"list_agent_skills","arguments":{}}}'
'skills=' + (($r.result.content[0].text | ConvertFrom-Json).skills.Count)
