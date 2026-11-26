param([string]$Package = (Join-Path $PSScriptRoot '../../../../Mods/KL.tmod'))
$ErrorActionPreference = 'Stop'
$reader = [IO.BinaryReader]::new([IO.File]::OpenRead((Resolve-Path -LiteralPath $Package).Path))
if ([Text.Encoding]::ASCII.GetString($reader.ReadBytes(4)) -ne 'TMOD') { throw 'Invalid tmod header.' }
$version = $reader.ReadString()
[void]$reader.ReadBytes(20 + 256)
[void]$reader.ReadInt32()
$name = $reader.ReadString()
[void]$reader.ReadString()
$count = $reader.ReadInt32()
$files = [Collections.Generic.List[string]]::new()
for ($i = 0; $i -lt $count; $i++) {
    $files.Add($reader.ReadString())
    [void]$reader.ReadInt32()
    [void]$reader.ReadInt32()
}
$reader.Dispose()
if ($name -ne 'KL') { throw 'Wrong mod package.' }
foreach ($file in $files) {
    if ($file -match '^(Tools|\.vissandbox)/') { throw "Packaged development file: $file" }
}
$labels = @($files | Where-Object { $_ -like 'Localization/*DebugDps.hjson' })
if ($labels.Count -ne 4) { throw "Expected four DPS localization files, found $($labels.Count)." }
if (-not $files.Contains('KL.dll')) { throw 'KL.dll missing from package.' }
Write-Output "PASS: KL package ($version), four DPS localization files present, Tools and .vissandbox excluded."
