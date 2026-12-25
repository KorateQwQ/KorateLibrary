param([string]$Tml = 'D:/Steam/steamapps/common/tModLoader')
$ErrorActionPreference = 'Stop'
$Tml = (Resolve-Path -LiteralPath $Tml).Path
$work = Join-Path ([IO.Path]::GetTempPath()) ('KL-VanillaCombat-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
Copy-Item -LiteralPath "$PSScriptRoot/Arena.csproj.txt" -Destination "$work/Arena.csproj"
Copy-Item -LiteralPath "$PSScriptRoot/Program.cs.txt" -Destination "$work/Program.cs"
Push-Location -LiteralPath $work
try {
    dotnet build Arena.csproj -c Release "-p:Tml=$Tml"
    if ($LASTEXITCODE) { throw "构建失败，退出码 $LASTEXITCODE" }
    dotnet ./bin/Release/net8.0/Arena.dll $Tml raw.json
    if ($LASTEXITCODE) { throw "采样失败，退出码 $LASTEXITCODE" }
    node "$PSScriptRoot/pack.mjs" raw.json
    if ($LASTEXITCODE) { throw "整理样本失败，退出码 $LASTEXITCODE" }
    Write-Output "原始记录保存在 $work/raw.json"
} finally {
    Pop-Location
}
