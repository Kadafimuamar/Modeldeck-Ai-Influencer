$ErrorActionPreference = 'Stop'
$login = Invoke-RestMethod -Uri http://127.0.0.1:8787/api/auth/login -Method Post -ContentType application/json -Body '{"email":"founder@modeldeck.test","password":"modeldeck-dev-pass-1"}'
$T = $login.token
$H = @{ Authorization = 'Bearer ' + $T }

function Rpc($id, $method, $paramsJson) {
  $body = '{"jsonrpc":"2.0","id":' + $id + ',"method":"' + $method + '"'
  if ($paramsJson) { $body += ',"params":' + $paramsJson }
  $body += '}'
  return Invoke-RestMethod -Uri http://127.0.0.1:8787/api/mcp -Method Post -ContentType application/json -Headers $H -Body $body
}

$r = Rpc 2 'tools/list' ''
'tools=' + $r.result.tools.Count
$r = Rpc 3 'tools/call' '{"name":"list_models","arguments":{}}'
'models=' + (($r.result.content[0].text | ConvertFrom-Json).models.Count)
$r = Rpc 4 'tools/call' '{"name":"credit_balance","arguments":{}}'
'balance=' + $r.result.content[0].text
$r = Rpc 5 'tools/call' '{"name":"estimate_cost","arguments":{"modelKey":"flux-2-max"}}'
'cost=' + $r.result.content[0].text
$r = Rpc 6 'resources/list' ''
'resources=' + $r.result.resources.Count
$r = Rpc 7 'resources/read' '{"uri":"modeldeck://credits/balance"}'
'resource-read=' + $r.result.contents[0].text
$r = Rpc 8 'prompts/list' ''
'prompts=' + $r.result.prompts.Count
$r = Rpc 9 'prompts/get' '{"name":"image_shoot","arguments":{"brief":"a lighthouse at dusk"}}'
'prompt-msgs=' + $r.result.messages.Count
$r = Rpc 10 'ping' ''
'ping-ok=' + ($null -ne $r.result)

# unauthenticated must fail with a JSON-RPC error, not HTTP 500
try {
  $u = Invoke-RestMethod -Uri http://127.0.0.1:8787/api/mcp -Method Post -ContentType application/json -Body '{"jsonrpc":"2.0","id":99,"method":"tools/call","params":{"name":"list_models","arguments":{}}}'
  'unauth-code=' + $u.error.code + ' msg=' + $u.error.message
} catch {
  'unauth-HTTP-FAIL=' + $_.Exception.Message
}
