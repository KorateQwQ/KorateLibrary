param([ValidateRange(1,65535)][int]$Port = 8776, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$url = "http://127.0.0.1:$Port/"
function Test-PlaqueListener {
    $properties = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
    return $properties.GetActiveTcpListeners().Port -contains $Port
}
if (-not (Test-PlaqueListener)) {
    $node = (Get-Command node -ErrorAction Stop).Source
    $out = Join-Path $root '.vissandbox/rune-plaque-balance'
    New-Item -ItemType Directory -Force -Path $out | Out-Null
    $log = Join-Path $out "$Port.error.log"
    $process = Start-Process -FilePath $node -ArgumentList @('server.mjs', $Port) -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardError $log -RedirectStandardOutput (Join-Path $out "$Port.log")
    for ($i = 0; $i -lt 50 -and -not (Test-PlaqueListener); $i++) {
        if ($process.HasExited) { throw (Get-Content -Raw -LiteralPath $log) }
        Start-Sleep -Milliseconds 100
    }
}
$info = Invoke-RestMethod -Uri "${url}api/info" -TimeoutSec 3
if ($info.tool -ne 'kl-rune-plaque-balance' -or $info.root.TrimEnd('\','/') -ne $root) {
    throw "端口 $Port 已占用，请用 -Port 指定其他端口。"
}
Write-Output $url
if (-not $NoBrowser) { Start-Process -FilePath $url }
