param([string]$Profile=(Join-Path $env:APPDATA 'Tecmilenio Designer'),[string]$Node)
$ErrorActionPreference='Stop'
$taskRoot=Split-Path $PSScriptRoot -Parent
$taskHome=if($env:CODEX_HOME){$env:CODEX_HOME}else{Join-Path $env:USERPROFILE '.codex'}
if(-not [IO.Path]::IsPathRooted($Profile)){throw 'Profile debe ser absoluto.'}
if(-not $Node){$taskBundled=Join-Path $env:LOCALAPPDATA 'Programs\Tecmilenio Designer\resources\runtime\node.exe'; $Node=if(Test-Path -LiteralPath $taskBundled){$taskBundled}else{(Get-Command node -ErrorAction Stop).Source}}
$taskMajor=& $Node -p 'Number(process.versions.node.split(".")[0])'
if($LASTEXITCODE -ne 0 -or [int]$taskMajor -lt 24){throw 'Se requiere Node 24 o posterior.'}
Get-Command codex -ErrorAction Stop | Out-Null
if(-not(Test-Path -LiteralPath (Join-Path $taskRoot 'mcp\node_modules\@modelcontextprotocol\server\package.json'))){throw 'Ejecuta npm ci --prefix mcp antes de configurar.'}
$taskSkills=Join-Path $taskHome 'skills'
New-Item -ItemType Directory -Path $taskSkills -Force | Out-Null
foreach($taskName in @('tecmi-designer','tecmi-designer-biblioteca','tecmi-designer-mcp')){
 Copy-Item -LiteralPath (Join-Path $taskRoot ('skills\'+$taskName)) -Destination $taskSkills -Recurse -Force
}
$taskConfig=Join-Path $taskHome 'config.toml'
if(Test-Path -LiteralPath $taskConfig){Copy-Item -LiteralPath $taskConfig -Destination ($taskConfig+'.tecmi-backup-'+(Get-Date -Format 'yyyyMMddHHmmss'))}
& codex mcp add tecmi-designer -- $Node (Join-Path $taskRoot 'mcp\server.mjs') --desktop-profile $Profile
if($LASTEXITCODE -ne 0){throw 'No se pudo registrar el MCP en Codex.'}
Write-Output 'Tres skills instaladas y MCP tecmi-designer registrado. Comprueba unes_status en una conexión nueva.'
